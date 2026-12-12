# Airflow Lab update log

## 12 December 2026 · Derby comparison

- Added a second activity at `#derby` inside Airflow Lab. Switching activities pauses the other experiment and retains its state. The original guided experiment, free exploration, WebGPU, Rust and JavaScript engines remain available.
- Added side-by-side previews and a matched experiment for rear drop, nose height, length, body height, wheel size, axle spacing, clearance or any two of the 15 presets. The drawings use a common scale for car tests. Height tests use a flat roof. The default rear test reproduces the square and sloped profiles from the prototype.
- Both lanes use independent workers and the same Rust/WASM solver, with a common JavaScript fallback. Display advances only when both reach the same 100-step boundary. Returning to the tunnel or hiding the tab suspends further requests. A bounded replay stores 40 fields per lane. No precomputed animation or student data is uploaded.
- Replaced single-frame judgements in this activity with 200 samples at 10-step intervals from 2,010 to 4,000. The chart shows mean model drag over four 500-step periods. Flag close readings (under 1%, a teaching prompt) and changes in rank. A separate wake measure counts cells with horizontal velocity below 80% of inlet speed, including backflow. All three stations use the same reference height for the pair. Students can save a local text report.
- Reuse the GPU field raster on tracer-only repaints in the main classroom view. Corrected the aircraft description to match its current side view.
- Local checks: 116 previous regression tests plus six Derby tests passed with Node 24. Default rear comparison gave 7.83% less model drag for B on Fast and 6.76% less on Detailed. Tested stop, switch, resume, replay, changing the measuring line, equal shapes and clearing stale results using a DOM harness and real workers.
- Limits: open 2D flow with fixed silhouettes. No road or spinning wheels. Sketch dimensions do not calibrate the solver. Do not copy relative forces into Derby Lab as CdA. No physical device FPS claim.

Run the simulation checks from this directory with `node --test *.test.mjs`.
