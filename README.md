# SafePath AI

SafePath AI is an academic prototype for comparing road routes and coordinating rides between a passenger and a driver. The web app includes a separate interactive presentation that runs without an account.

## Render exam deployment

See [the deployment guide](deploy/README.md) for the production image, secret configuration, database isolation, health checks and verification. The instructions below start the local development stack.

## Run the web app

Install Docker with Compose and Node.js 22.12 or newer. Start Docker and run these commands in the project root.

```sh
node scripts/setup-local.mjs
docker compose up -d --build
```

The setup script generates three local keys in an ignored `.env` file and preserves an existing file. Keep that file across restarts so existing sessions and observation fingerprints remain consistent.

| Page | What to try |
| --- | --- |
| [Presentation](http://127.0.0.1:5173/ride-demo) | Choose a route, run automatic playback or enter the sample pickup code shown on screen. |
| [Route planner](http://127.0.0.1:5173/map) | Select Bengaluru, calculate routes and compare distance, travel time and available safety evidence. |
| [Sign in](http://127.0.0.1:5173/login) | Open separate browser profiles for the passenger and driver. |
| [Driver dashboard](http://127.0.0.1:5173/driver) | Use a verified driver account to go online and accept a request. |

A new database starts without the original accounts or ride history. Two-account booking requires a passenger and a verified driver in the local database. Use the passenger's current pickup code to start an accepted ride. Development controls can simulate movement. No taxi provider or payment processor is connected.

Road routes and base maps depend on external OSRM and OpenStreetMap services. Coverage varies by location. An unavailable score means there is insufficient evidence to assess the route. Some overlays use sample data, and the dynamic crime heatmap renderer is incomplete. Use the presentation page for simulated SOS and guardian demonstrations.

Use `docker compose stop` to stop the stack and `docker compose start` to bring it back. MongoDB and Redis use named volumes.

## Development

The React and Vite web app lives in `src/`. The Express and Socket.IO backend lives in `backend/`, the Python service in `ai-service/`, and the separate Expo prototype in `mobile/`. The root Compose file runs the web stack.

```sh
npm ci
npm run build
npm ci --prefix backend
npm run build --prefix backend
npm test --prefix backend -- --runInBand modules/rides
```

The standalone backend loads `backend/.env` when run from that folder. To persist standalone development sessions, supply JWT_SECRET, JWT_REFRESH_SECRET and OBSERVATION_FINGERPRINT_SECRET. Without them, standalone development generates temporary keys. Docker Compose uses the root settings generated above.

## Offline presentation and browser checks

After installing the web dependencies, run `node exam-checks/offline.mjs` from the root and open `outputs/SafePath-Offline-Presentation.html` in a browser. The file includes the simulated city and controls.

The optional browser rehearsals use Playwright Core and Microsoft Edge on Windows. Install Playwright Core locally with `npm install --no-save --package-lock=false playwright-core`. Run `node exam-checks/demo.cjs` with the web app running. Screenshots stay in the ignored `checks/` directory. The ride and edge-case scripts also require a private test login file and create local test rides.
