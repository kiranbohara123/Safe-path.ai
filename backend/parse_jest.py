import json
import codecs

with codecs.open("jest_output.json", "r", encoding="utf-16le") as f:
    content = f.read().lstrip('\ufeff')
    data = json.loads(content)

print(f"Total Suites: {data['numTotalTestSuites']}")
print(f"Total Tests: {data['numTotalTests']}")
print(f"Total Passed: {data['numPassedTests']}")
print(f"Total Failed: {data['numFailedTests']}")
print(f"Total Skipped: {data['numPendingTests']}")

print("\n--- 30-SUITE RECONCILIATION TABLE ---\n")

def get_phase(filepath):
    if "safety-profile" in filepath or "achievements" in filepath or "auth" in filepath: return "Phase 1/2"
    if "simulate" in filepath or "heatmap" in filepath or "navigation" in filepath: return "Phase 3/4"
    if "safety-intelligence" in filepath or "incidents" in filepath or "trust" in filepath: return "Phase 5"
    if "night-safety" in filepath or "safety.engine" in filepath or "route-deviation" in filepath or "predictive" in filepath or "ai" in filepath: return "Phase 4/5"
    if "sos" in filepath or "safe-places" in filepath or "guardians" in filepath or "analytics" in filepath or "trips" in filepath or "settings" in filepath or "users" in filepath or "notifications" in filepath or "saved-locations" in filepath or "safety.test" in filepath: return "Phase 2/3"
    return "Phase 1"

for suite in data["testResults"]:
    rel_path = suite["name"].split("backend\\\\")[1].replace("\\", "/")
    tests = suite["assertionResults"]
    test_count = len(tests)
    passed = sum(1 for t in tests if t["status"] == "passed")
    failed = sum(1 for t in tests if t["status"] == "failed")
    skipped = sum(1 for t in tests if t["status"] == "pending")
    phase = get_phase(rel_path)
    
    test_type = "Integration" if "integration" in rel_path else ("E2E" if "simulate" in rel_path else "Unit")

    print(f"| `{rel_path}` | {phase} | {test_type} | {test_count} | {passed} | {failed} | {skipped} | {'PASS' if failed == 0 else 'FAIL'} |")
