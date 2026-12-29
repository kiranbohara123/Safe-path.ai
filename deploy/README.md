# SafePath AI on Render

Use one Singapore web service on the free plan, built from the repository root with `Dockerfile.render` on `main`. Keep automatic deployment off during rehearsal. If the service exists, deploy the latest commit there. The root `render.yaml` is an alternative for a new deployment. Do not create a second copy.

Render terminates TLS. Node listens on the supplied `PORT`, serves the compiled Vite assets, handles React deep links and provides `/api/v1` and `/socket.io` on the same origin. The browser uses HTTPS and WSS on Render. Only Node is exposed. The Python process listens on the container loopback interface and receives no database or signing secrets. Its prototype predictions are illustrative. The route scoring formulas are unchanged.

## Environment

Use the service's Environment page. Keep all credentials out of Git, frontend variables and build arguments.

| Setting | Value |
| --- | --- |
| MONGODB_URI | Atlas SRV URI for SafePathExam using a dedicated account with readWrite on safepath_exam only. URL-encode username and password. Set the database path to /safepath_exam and use the Atlas authentication database. |
| REDIS_URL | Internal connection URL from safepath-ai-exam-cache in the same Singapore workspace. |
| JWT_SECRET, JWT_REFRESH_SECRET, OBSERVATION_FINGERPRINT_SECRET | Three distinct random secrets, each at least 32 characters. Keep them stable across deploys. |
| FRONTEND_URL | Omit to use RENDER_EXTERNAL_URL. For a custom domain supply its exact HTTPS origin. |
| ROUTING_PROVIDER | Keep `osrm` until GraphHopper route comparisons and a live account are verified. Set `graphhopper` to activate the server-side adapter. |
| GRAPHHOPPER_API_KEY | Server-side GraphHopper credential. Do not expose it through the map-config endpoint or frontend build. Custom models need an account with flexible-mode support. |
| GRAPHHOPPER_BASE_URL | Optional HTTPS API origin; defaults to the official GraphHopper API. |
| MAPBOX_SATELLITE_ENABLED | Defaults to false; enable only on a verified satellite-capable account and approved usage budget. |
| MAPBOX_PUBLIC_TOKEN | Restricted Mapbox public token. The server returns it at `/api/v1/map-config` so the Docker frontend can switch maps without a rebuild-time secret. Restrict its allowed origins in Mapbox. |

Allow the service's listed outbound IP ranges in Atlas. Keep the database access list restricted. The production connection explicitly selects `safepath_exam`. No account migration, seed or local database export runs at startup. A fresh database needs new test accounts and a separately verified driver for live booking.

The image sets production mode, the production environmental provider, database-backed safe places and an HTTPS OSRM endpoint. The GraphHopper and Mapbox settings above are optional until both accounts and a usage budget are ready. Third-party SMTP, Cloudinary and notification credentials are separate from database setup. Do not depend on emergency delivery or persistent uploaded files for the exam. Local files on the free service are temporary.

## Verification

1. Save the environment and deploy the tested commit. Check `/health` for HTTP 200 and an ok status. This checks MongoDB, Redis and the private Python process. Missing configuration stops startup.
2. Open `/ride-demo`, then refresh `/map`. Verify the Bengaluru preset, street tiles and route options. Simulated playback belongs in the presentation. Production driver telemetry rejects simulation.
3. Sign into distinct browser profiles for ride testing. Check the authenticated WebSocket on the same host. Test only with consent and test accounts. Real GPS, alert delivery and third-party integrations require separate validation.
4. A free service can sleep after inactivity. Open the site ahead of the exam and keep the offline presentation available.

For a local rehearsal build with `docker build -f Dockerfile.render -t safepath-exam:production .`. Set CHECK_ACCESS, CHECK_REFRESH and CHECK_FINGERPRINT to different disposable random values of at least 32 characters in the test shell. Then run the following from the repository root with project dependencies installed.

```sh
docker compose -f deploy/compose.check.yaml up -d
node deploy/check.mjs
docker compose -f deploy/compose.check.yaml down
```

Wait for the health check at http://127.0.0.1:18137/health before running the script. The check creates one synthetic account in a temporary MongoDB instance. The isolated stack uses temporary filesystems and its own project name.

## Permanent private demo and safe-haven enrollment

Set EXAM_RIDE_NO_EXPIRY=true only for the explicitly configured original EXAM_RIDE_PASSENGER_ID and EXAM_RIDE_DRIVER_ID. Never expose these account credentials publicly. The independent EXAM_RIDE_TEST_* pair still requires a future expiry. Unset the flag to restore expiry enforcement. This enables isolated simulated ride and exam recording features, not real dispatch.

Representatives can submit private applications at /safe-haven-enrollment. An existing database administrator can independently verify authority and consent, review, or revoke. Applicants can withdraw their own requests. Approval does not add a facility to the public map or activate alert delivery; contact onboarding, delivery consent, recipient verification, and acknowledged alerts are separate future work. No administrator is created or promoted automatically.
