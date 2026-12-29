# SafePath Phase 5 implementation plan

## Decisions

- **One integrated ride experience:** GraphHopper calculates the route and alternatives. Mapbox displays those exact routes with the pickup, destination, driver position, trip progress, and SafePath safety evidence in one coherent interface. A provider result must never be redrawn as an invented route or given a safety claim without supporting data.
- **Routing: GraphHopper.** Add it behind the existing backend routing-provider interface. The existing OSRM service supports walking only, so use it as an outage fallback for walking requests; vehicle and cycling requests must report the GraphHopper failure until a same-mode backup exists. Compare geometry, travel time, alternative-route quality, and failures on the same city journeys. Do not replace the existing safety scoring formula merely by changing providers.
- **Map presentation: Mapbox Standard Satellite.** Target real aerial imagery with restrained 3D buildings and lighting, crisp road labels, and a high-contrast route overlay. Use a clear navigation view during an active trip so imagery does not obscure turns or safety information. Keep pickup/destination controls, vehicle choices, route alternatives, live ride status, and accessible safety information in a quiet map-first layout. The current Leaflet map stays active until a Mapbox token, usage budget, and complete visual migration are ready. A routing-engine change does not require a map-provider change.
- **Safety truthfulness.** Show evidence coverage and confidence with route scores. Label sample, cached, and simulated data. A verified safe haven is not assumed to be staffed or available for emergency response.
- **Engaging journey design.** Let route and vehicle selection visibly respond to touch, keep the selected option prominent, animate driver movement smoothly, and transition from planning to pickup to journey to completion. Use motion to explain progress, with reduced-motion support. Preserve quick access to SOS and honest status labels.

## Delivery gates

| Gate | Work | Acceptance evidence | State |
| --- | --- | --- | --- |
| 5D | Temporal decay and independent confidence | Existing 5D tests and contract review | Engine implemented; 115 focused 5D/baseline intelligence tests passed; final acceptance review pending |
| 5E | Aggregate validated evidence into cells | Contributor-aware privacy, trust and decay weighting, no unverified safety claims | Published metadata and legacy penalty input now use approved, deduplicated reports; approved report changes expire nearby derived cells; end-to-end invalidation acceptance pending |
| 5F | Connect cell intelligence to route scoring | Deterministic route comparison with uncertainty and no formula drift | Route aggregates suppress scores if any cell is not publishable; full cell-snapshot ranking and comparison pending |
| 5G–5H | Add bounded viewport API/cache and frontend intelligence state | Freshness, privacy boundaries, loading/error state | Bounded authenticated API and on-demand Mapbox cells UI implemented locally; cache invalidation and live browser acceptance pending |
| 5I–5J | Integrated Mapbox ride map and cell information UI | GraphHopper route geometry appears on Mapbox with pickup, destination, driver movement, trip state, accessible legend, uncertainty, and freshness on mobile and desktop | Live GraphHopper/Mapbox Standard routes verified in both cities; cell UI added locally; satellite and narrow-screen acceptance pending |
| 5K | Realtime intelligence | Authorized updates reach active journeys without cross-account leakage | Authenticated versioned refresh hints every 30 seconds and 60-second client recovery poll implemented locally; affected-viewport event acceptance pending |
| 5L–5N | Security, privacy, regression, forensic review, final acceptance | All gates pass against isolated and production-like environments | Partial focused tests and type checks pass; complete acceptance pending |
| Routing integration | GraphHopper provider, configuration, timeout/fallback, normalized route contract | Side-by-side Bengaluru and Manhattan routes, outage tests, production credentials and usage review | Deployed and visually verified for driving in both target cities; safety-area custom models blocked by current plan |

## Critical path and release slices

**Slice A — trustworthy intelligence (5D–5H).** Finish the data pipeline before using safety evidence to steer anyone's journey.

1. Reverify 5D's decay/confidence contracts against admitted 5C evidence and Phase 4 day/night state. Preserve the locked trust and scoring formulas. Record the clock and input version used for each calculation.
2. Build 5E aggregation from admitted, deduplicated observations. Persist per-cell score, confidence, freshness, coverage, true distinct-contributor count, and sensitive/temporal-sparsity flags. Recompute deterministically on updates and expiry. The current publication baseline incorrectly uses report count as a proxy for contributors; replace that before publishing new cells.
3. In 5F, give the existing route evaluator a versioned, server-owned cell snapshot. Keep score, confidence, and coverage separate. When coverage is inadequate, return **unassessed** rather than an implied safe route. Compare route choices against the current evaluator on fixed fixtures before enabling new ranking.
4. In 5G–5H, expose bounded viewport cells through the existing privacy filter, cache only the published representation, invalidate on accepted updates, and distinguish loading, stale, unavailable, and privacy-restricted states in the client. Never send raw incident locations or contributor identities in map payloads.

**Slice B — one integrated journey (GraphHopper, 5I–5J).** Make routing and the map agree at every ride state.

5. Finish the GraphHopper adapter and provider selection: validate request/response, compare Bengaluru and Manhattan corridors with OSRM, record distance/time/geometry and latency, and test timeouts, no-route, quota, and malformed replies. Existing OSRM fallback is walking-only; a vehicle request must fail honestly until a same-mode backup is available. Keep keys on the server.
6. Introduce GraphHopper safety-area penalties **only after** 5E–5F publish reliable, fresh areas. Bound the penalty and detour; compare each proposed route with the unmodified route and reject excessive deviation. GraphHopper custom models require flexible mode, which the hosted free plan does not provide; confirm account capability and cost before enabling this gate. Route scoring remains server-owned and explainable.
7. Replace Leaflet on the ride map with Mapbox GL JS v3 behind a single map component. Use Standard Satellite for journey discovery and a legible navigation style during active rides. Draw the exact provider geometry, selected and alternate routes, pickup/destination, driver heading, and trip state. Add a low-motion option and a usable 2D fallback for weak devices or WebGL failure. Never imply satellite imagery or 3D buildings are available everywhere.
8. Build the 5J cell detail panel from published cells only: score where allowed, confidence, evidence coverage, freshness, and a plain-language explanation. Opening a cell must not reveal raw incident timing or a contributor's identity.

**Slice C — live operation and acceptance (5K–5N).** Make state changes safe and measurable.

9. Send versioned, authorized cell-invalidation events to affected viewport subscribers. Fetch the new published cell state instead of pushing raw evidence. Preserve ride/account isolation and recover after disconnect or missed events.
10. Review roles, access, retention, map-token restrictions, provider-key storage, rate limits, geolocation consent, and logging. Redact secrets and sensitive positions from diagnostics. Verify a user's deletion or revocation takes effect in cached and live views.
11. Run contract, property, integration, browser, accessibility, and outage checks. Compare both target cities on desktop and narrow mobile screens. Record baseline versus new route choices, evidence provenance, failure behavior, map usability, and cost/load estimates. A reviewer signs off against the acceptance matrix before declaring 5N complete.

## Acceptance matrix

| Area | Must be demonstrated |
| --- | --- |
| Safety truthfulness | No unassessed route is labeled safest; low coverage, stale data, and privacy suppression are visible and stable across refresh. |
| Privacy | Repeated reports from one contributor cannot satisfy the distinct-contributor threshold; sensitive sparse cells remain suppressed across API, cache, and realtime. |
| Routing | GraphHopper geometry, timing, and alternatives are valid; bounded safety penalties do not create excessive detours; outages never silently switch travel mode. |
| Ride experience | Selected route, vehicle, pickup code, driver movement, and trip status stay synchronized across passenger and driver screens; controls work on mobile, keyboard, and reduced-motion settings. |
| Operations | Provider quotas, Mapbox map loads, latency, errors, and fallback rates are observable without logging private location histories. |

## External prerequisites and rollout

- A server-side GraphHopper key and an account tier that supports custom-model flexible mode are needed for the safety-penalty gate. The adapter and contract tests can run without a paid account; live routing and custom-model acceptance cannot.
- A restricted Mapbox public token, approved usage budget, and tested map-load estimate are needed for the Mapbox gate. Mapbox GL JS v3 is billed by map loads; style changes within one initialized map do not trigger another load. Avoid remounting the map during trip-state changes.
- On 29 Dec the owner created both accounts and authorized using their existing credentials. The GraphHopper key and Mapbox public token are configured in Render, with no key values in source control. The live app uses GraphHopper and Mapbox Standard vector tiles. The current Free/demo account capabilities do not enable custom-model flexible mode or satellite tiles; no paid upgrade was made.
- Enable new routing and map providers behind configuration in a test environment, compare fixed city journeys, then increase exposure after monitoring the acceptance signals. Keep the working map and provider available for rollback. Do not change production configuration or buy a paid plan just to satisfy a checklist.

Phase 5 is complete only when every 5E–5N gate and the routing/map acceptance matrix passes. The earlier 5D-only prompt limited that task's scope; it did not complete the rest of Phase 5.

References: [GraphHopper routing](https://docs.graphhopper.com/openapi/routing), [GraphHopper custom models](https://docs.graphhopper.com/guides/custom-model), [Mapbox Standard styles](https://docs.mapbox.com/map-styles/guides/standard-styles/), [Mapbox GL JS map-load billing](https://docs.mapbox.com/mapbox-gl-js/guides/pricing/).


## 29 December local provider verification and remaining gates

- Hosted GraphHopper free account returned genuine geometry and instructions for all six fixed walking/driving/cycling combinations in Bengaluru and Manhattan. Initial rapid requests hit HTTP 429; later isolated retries succeeded. Real alternatives vary: Bengaluru walking 1, car 2, bicycle 1; Manhattan walking/car/bicycle 3 each. Never invent extra routes. The adapter now handles quota exhaustion with a same-mode walking fallback; driving and cycling still fail explicitly. Provider name is preserved in route responses, and fallback/cached routes cannot be silently mixed with a different provider's alternatives.
- Mapbox demo token returned HTTP 200 for Standard, Standard Satellite, Streets and Satellite Streets style APIs. The integrated browser map failed to render tiles in the initial test. An independent headless Edge check confirmed 8 satellite-tile HTTP 429 responses while styles, base tiles and terrain returned HTTP 200. The new fallback automatically restored Leaflet; no paid usage was enabled. A bounded startup/style-change watchdog, WebGL support check, authorization/rate-limit fallback and reduced-motion-compatible fit now preserve the working basic map instead of leaving a blank panel. The rebuilt frontend has been verified to show a genuine Bengaluru route after falling back, with unavailable safety data rather than an invented score in the isolated harness. Actual satellite rendering remains a separate acceptance gate.
- Focused backend checks: 40 tests pass across GraphHopper, cell evidence aggregation and intelligence service; two additional route-safety-label/provenance tests pass. No unassessed route is labeled safest. Final frontend and backend builds both passed after the latest edits. Temporary provider test processes were stopped and no keys were committed.
- No live rollout, no real ride/emergency dispatch, no paid account, and no change to Render. The GraphHopper free tier does not support safety-area flexible mode. Mapbox demo token cannot be URL-restricted or rotated until standard access is enabled. Treat these as external gates, keep the live OSRM/Leaflet configuration unchanged, and do not mark Phase 5 complete.


### Free-tier map recovery update (29 December, later checkpoint)

- Identified an independent layout defect: the lazily loaded Mapbox CSS overrode the map host positioning, yielding a 0 px high host. Corrected CSS specificity and added a ResizeObserver. Verified the actual map host and canvas are 824 x 616 CSS pixels in the desktop test browser.
- Added MAPBOX_SATELLITE_ENABLED, default false. Demo accounts now open the Mapbox Standard vector navigation map with reduced initial raster concurrency, no unnecessary initial camera fit to sample routes, and an explicit basic-map switch. Satellite mode is never activated for a trial by default. No attempt to circumvent provider quota.
- Verified the real Mapbox streets and actual GraphHopper route overlays in Bengaluru (one genuine walking route) and Manhattan (three genuine walking alternatives) using the isolated route-only harness. The basic map switch retains the Manhattan route, distance, duration and unavailable safety state. Test-only route responses do not assert calibrated safety. No new provider key or billing method was created.
- Mapbox official demo-access documentation indicates raster tiles are unavailable on trial and standard access is required for production token controls. Keep the public site on its current supported config until the owner chooses production access or a separately licensed map source. The vector-map local fix does not certify satellite mode or full Phase 5 acceptance.

### 29 December deployment and route aggregation check

- Deployed the gated foundation at commit `baea4ae` after a 502 on the previous Render instance. The new deployment reports live; `/health` returns OK and `/map` loads on the existing Leaflet/OSRM configuration. `/api/v1/map-config` reports no Mapbox token until provider credentials are added to Render.
- Route intelligence now fails closed when any published cell is stale or unassessed. Non-finite route coordinates are rejected before geohash encoding. The focused intelligence suite passes 34 tests and the backend build passes. This correction is local until the next deployment.
- The owner has signed in to both provider dashboards and authorized their use. Both provider credentials are saved as Render environment variables without entering them in chat or source control. The Mapbox account is on demo access and GraphHopper is on its Free plan, so satellite imagery and custom-model safety penalties remain unverified external gates.

### Live provider rollout and free-instance behavior

- Render deployment `1ac1e0d` became live with `ROUTING_PROVIDER=graphhopper`, the Mapbox public token, and satellite mode off. The live Bengaluru walking request returned three genuine GraphHopper alternatives and displayed their exact route overlays on a loaded Mapbox Standard vector map. The selected route exposed distance, ETA, provider source and partial evidence state. No real ride was requested.
- The subsequent Manhattan request reached a Render 502 HTML page after the free instance spun down. The old client attempted to parse that page as JSON and reintroduced unrelated Bengaluru sample routes. The client now checks HTTP status/content type, clears route selection on failure and shows a persistent retry message. This fix builds locally but awaits deployment.
- A free Render instance can spin down, and repeated `/health` checks returned 502 without a new startup event during the observed window. Live reliability and the Manhattan acceptance test remain open. Do not label a cold-start failure as a GraphHopper routing failure.
- Found and corrected a mode mismatch: the passenger ride screen previously omitted `travelMode`, causing the backend default walking profile to feed vehicle selection and fares. New passenger ride requests explicitly use driving; this needs live Bengaluru and Manhattan verification after deployment.
- Removed precise pickup and destination coordinates from the route request log. Provider requests still use the coordinates, but routine application logs now record only the requested travel mode.

### Live driving-route acceptance checkpoint

- Deployment `9b21cf9` is live. The passenger map requested GraphHopper **driving** routes for Cubbon Park → MG Road Metro, Bengaluru and City Hall → Union Square, Manhattan. Bengaluru returned two genuine alternatives (selected 2.4 km, about 8 minutes); Manhattan returned three (selected 3.9 km, about 11 minutes). The server response and map panel identified GraphHopper as the route source.
- Mapbox Standard vector tiles loaded in the production browser for both cities. The rendered route geometry, alternate lines, pickup and destination markers, distance and ETA were visually checked. The map keeps satellite mode off because the account has demo access.
- The broader Phase 5 acceptance is still open: satellite imagery, safety-cell viewport display, realtime intelligence, custom-model safety areas, sustained availability, and narrow-screen browser acceptance have not been verified. Render's free instance returned 502 after sleeping; the route UI now shows a retry state instead of unrelated sample routes. Manhattan route pricing still uses the prototype's INR estimate and is not market-specific.
- The live basic-map switch preserved the Manhattan GraphHopper route, 3.9 km distance and 11-minute ETA. The return control also passed live browser verification without discarding the route.

### Additional Phase 5 work awaiting live verification

- Score penalties and publication thresholds now use the same admitted, deduplicated reports. Stale, invalid, or unassessed cells publish no numeric score or confidence. A cell computation version forces legacy cached scores to recompute; approved report creation and moderation expire nearby derived cells.
- The authenticated, bounded viewport response now includes only aggregated cell bounds after privacy filtering. The Mapbox client can optionally draw these cells and show their partial score, confidence, evidence quality and freshness. It refreshes an opened layer every 30 seconds and on map movement. This is polling, not the versioned push required by gate 5K.
- Mapbox Standard now starts with a pitched 3D view, with a 2D control and day/night lighting tied to the ride map. Satellite remains disabled on the demo account. The user can switch between Mapbox and the basic map without losing their route.
- Focused safety service, aggregation and invalidation tests pass (44 total); frontend and backend TypeScript checks and the Vite production build pass. Live viewport/UI, mobile, realtime push, custom safety routing and satellite acceptance remain open.
- Render deployed `dab601d` and `add6575`. The live authenticated viewport API returned 0 published and 2 privacy-suppressed cells in the tested Manhattan bounds, with `PRIVACY_RESTRICTED` status and no leaked scores. Mapbox Standard loaded with 3D and day/night controls; a live Manhattan driving route still returned three GraphHopper alternatives (selected 3.9 km, 11 minutes). A narrow 390 px browser check exposed overlapping map panels, and a compact mobile layout fix is pending deployment verification.
- Deployment `d1aede6` is live. A 390 px browser check confirmed the compact route card and cell panel no longer overlap. The active layer now subscribes to authenticated, fixed-cadence, versioned socket hints. Hints contain no cell IDs, raw reports or coordinates; the browser refetches the same privacy-filtered viewport. A 60-second poll covers missed socket events. Socket unit tests and both TypeScript checks pass; production socket acceptance remains pending.
- Deployment `fea3d92` is live. An authenticated socket regression on the deployed service received a versioned refresh hint within its 30-second cadence and verified the payload contains only type, version, contract version and generation time. The event does not disclose cell IDs, coordinates or evidence. It is a fixed-cadence refetch signal; affected-viewport-only invalidation is still a separate acceptance item.
- The owner chose to keep Mapbox demo and GraphHopper Free. This preserves current quotas and avoids new charges. Standard vector 3D remains the live map; satellite tiles and GraphHopper custom-model safety areas cannot pass live acceptance on these plans. Do not label Phase 5 complete against the original acceptance matrix.
- Partial public-evidence routes now keep a neutral `fastest` or `balanced` type rather than a `safest` type; a booked route with unavailable evidence also keeps a neutral type. The six focused GraphHopper, intelligence, invalidation, socket and navigation suites pass (53 tests). The revised labels still require a live browser check after deployment.
- Deployment `85ec2c3` is live. A live Manhattan driving route returned three GraphHopper alternatives with `LIMITED_DATA`, and each route had a neutral `fastest` or `balanced` type. No route was labeled `safest`. This verifies the deployed route response; a separate visual label check remains open.
- An isolated MongoDB integration test now creates three independently reported, approved observations within the 15-minute decay window, checks published cell bounds and suppressed internal fields, removes one observation, invalidates nearby cells, and verifies the route becomes unassessed. The test passes. Reports several hours old correctly decay below the configured publication weight threshold, so the fixture uses recent timestamps.
- With the owner keeping Mapbox demo and GraphHopper Free, Phase 5 cannot meet its original 5I satellite and 5F safety-area custom-model gates. Affected-viewport-only realtime updates and full production-like acceptance also remain open. The live Standard vector map and conventional GraphHopper route alternatives are the supported free-plan result.
- Route evaluation no longer exposes an internal incident-density or stale-cell flag when any cell on the route fails publication rules. The isolated database test and route service suite pass (39 tests), and the backend TypeScript check passes. This privacy fix still needs deployment and live verification.
