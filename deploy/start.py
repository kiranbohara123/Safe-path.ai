"""Supervise the public Node server and a loopback-only Python worker."""
import os
import signal
import subprocess
import sys
import time


def stop(*_):
    raise SystemExit(0)


signal.signal(signal.SIGTERM, stop)
signal.signal(signal.SIGINT, stop)
children = []
try:
    # Only Node receives the database, cache and signing credentials.
    children.append(subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1",
         "--port", "8000", "--no-access-log", "--no-proxy-headers"],
        cwd="ai", env={"PATH": os.environ["PATH"], "PYTHONDONTWRITEBYTECODE": "1",
                       "SAFEPATH_PRIVATE_AI": "1"},
    ))
    children.append(subprocess.Popen(
        ["node", "dist/server.js"],
        env={**os.environ, "AI_MICROSERVICE_URL": "http://127.0.0.1:8000/api/v1"},
    ))
    while all(child.poll() is None for child in children):
        time.sleep(0.5)
    raise SystemExit(1)
finally:
    for child in children:
        if child.poll() is None:
            child.terminate()
    for child in children:
        try:
            child.wait(timeout=10)
        except subprocess.TimeoutExpired:
            child.kill()
            child.wait()
