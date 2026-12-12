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

## 12 December 2026 · Follow-up after the live classroom test

- On the published page, ran the full rear-drop test, replayed it, moved the line to two heights and switched activities. The result was preserved. The view needed clearer flow direction and the tunnel startup notice was covering the comparison prompt.
- Added optional direction arrows from sampled horizontal and vertical velocities. Positions are shared by both lanes. The colour scale now preserves weak reverse flow. Only sparse velocity samples are stored. No second solve is needed to toggle arrows.
- Kept the upper nose profile continuous as it rises, removing an unintended dip at large nose heights. Added a regression test for this geometry and checked the arrow vectors against the fluid mask and backflow colours.
- Kept controls nearby on shorter and narrower screens, hid unrelated wind tunnel notifications in comparison mode and moved the drag finding up next to replay.
- Rechecked the GitHub-built WASM binary. The two default car comparisons still match the recorded baseline. Separate Fast-grid checks at gentle and strong wind showed the same direction of change. This does not establish a universal vehicle design rule.

## 12 December 2026 · Moving surfaces in the solver

- Added optional moving wall velocities for the Derby experiment. Each fluid link reflects with a velocity correction and a compensating rest population to conserve local mass. Only the car contributes to the force reading. The road has its own mask value.
- Added a native test for uniform flow above a road moving at wind speed. Existing experiments omit this field and retain stationary boundaries.

## 12 December 2026 · Road, wheel rotation and smoke

- Open air retains the previous comparison. Road tests keep the car stationary and move the ground at inlet speed. Choose **Wheel rotation** to test the same sloped body with fixed wheels in A and rolling wheels in B. The two designs share the same grid, outline, road and measurement positions.
- For ground clearance, choose **Road · centre slice** to let air travel between the wheels. A 2D side view traps air between the tyres and cannot reproduce flow around the car. The road starts at the same height in both lanes. Its cells contribute neither wake counts nor car force.
- Both solvers use the same projected velocities at fluid links. The rolling surface uses angular speed U/r and the underside moves with the road. Only exposed wheel cells move. The car and tyre shapes are stair-stepped on the grid. Wheels and road use smoothed motion between saves unless reduced motion is requested.
- Smoke connects particles from ten inlet positions, sampled every 10 steps and moved by bilinear velocity interpolation and midpoint integration. Breaks prevent long strokes across gaps and solids. The overlay is optional and passive. The 40 snapshots retain smoke, flow arrows, fields and all three measurement lines for replay.
- WebGL2 maps one-byte field codes through the same palette as the Canvas fallback. The field is reused when only the overlay changes. Rendering is separate from Rust/WASM or JavaScript calculations. The original tunnel retains its own WebGPU mode.
- Tested nine pairs through 4,000 steps including both grids, three wind settings, three road views, wheel size, clearance, height and rear drop. At normal wind the 18 mm centre gap gave about 2.15% lower mean model drag than 8 mm on Fast. On Detailed the difference was only 0.33% and the ranking varied by period. These runs do not establish an optimum. The result now calls out a changing lead beside replay.
- Tested shader compilation and orientation with a small OpenGL ES field, including codes on both sides of the slow threshold. This checks the rendering maths without claiming a hardware speed-up.
- All 128 Node regression checks passed. A separate interface test ran both lanes through the original test, switching activities, replay, changing the measurement line, clearance testing and wheel rotation.
