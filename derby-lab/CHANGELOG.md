# Derby Lab update log

Add a dated entry for each update. Record what changed, why, and how it was checked.

## 2026-12-13 · Field tests, teaching materials and reports

- Added an English classroom entry page with a prediction, an offline replay and four design tasks. The upper-right language button switches to Traditional Chinese. An explicit language link carries the choice between pages. Shared devices start in English when opened without a language parameter.
- Added a constrained 1 mm design challenge. A stays at 14 mm as students revise B. The lab rechecks gaps below 2 mm, and the badge requires at least 1 mm at all five calculation steps. Saved comparisons, field trials, explanations and final decisions feed four progress badges. Teachers assess the reasoning.
- Added up to three timed releases and a matching-conditions check to each saved run. The straight-slope calibration fits only rolling resistance using two timings and checks the estimate against a third. Students can compare working copies without rewriting the test.
- Added bilingual student reports with standalone HTML download and print support. Student-authored text remains verbatim. Mobile notebook cards expose both actions at small widths.
- Added a class dashboard with filtered counts, group histories, two CSV exports and a separate fictional sample class. The teacher kit includes an 80-minute plan, rubric, a printable worksheet and an editable calibration example. Each language has its own A4 downloads.
- Corrected browser timer binding and retry handling. Starting a new student session now clears the previous notebook, pending delivery and local teacher connection. Reconnect deliberately for the next student.
- Checked the numerical model, legacy files, classroom controls, two-language navigation, downloads and delivery logic locally. Verified the desktop and narrow-screen layouts in a browser. Physical release observations and timing examples are fictional. No live collection or hardware validation was performed.

## 2026-12-13 · Guided challenges and two-car playback

- Added three classroom challenges for rolling resistance, ground clearance and body length. The prompts compare the actual designs. Reloading a challenge through a shortcut protects the current predictions and comparison.
- Added Traditional Chinese and English controls to the lab, student guide and teacher review. Switching languages preserves the current playback position, student writing and imported records. The new guide includes an 80-minute investigation.
- Added a two-lane race with a saved reference, a shared clock and a finish margin. The slower car finishes its own run. Changing track clears the reference and different track tilts suppress the head-to-head comparison.
- Added independent axle rotation, live force and energy readings, frame controls and a close-up with a 5 mm scale. Slow playback ends on the measured frame. The A/B view uses the original recorded samples and keeps a stopped car in its last pose.
- Added **Cancel test** for both background and local calculations. Local files run the same solver in batches to keep the controls available. Cancelling drops the partial result and leaves earlier cards and the student's prediction intact.
- Included an offline demonstration of the 14 mm and 18 mm cars. It opens without running a new test or inserting an experiment into the notebook. The model tests compare all recorded frames with a fresh simulation.
- Checked the three challenges in a browser and verified the layout at widths from 320 to 1280 pixels. The [test instructions](TESTING.md) cover the offline example, notebook and teacher view. The numerical results still need physical calibration.

## 2026-12-13 · Checked clearances and paired experiments

- Unified the active lab across the guide, in-page buttons, notebook selector and restored designs. The guide opens a repeatable bend example with 40 mm wheels, 100 mm wheelbase, 140 mm body and 14 mm ground clearance. Named reference setups stay available.
- Separated the starting preview from a tested result. Added prediction, explicit Run test, A/B cards, single-setting undo, whole-track position, slow replay at the critical point and an optional measurement table. Opening energy or static details leaves the comparison visible.
- Retained the original 0.2 ms trajectory and 0.20 mm stop tolerance. Contact or a finish below 1 mm triggers a five-step check. Conflicting outcomes and overlap at a finish now read **Too close**. Invalid or incomplete simulations cannot earn a clear result.
- Standardised the bounded-angle arithmetic after finding that a tiny difference in the initial angle changed later wheel impulses between operating environments. The browser and Node now reproduce the reference readings. Added a worker for full calculations and deferred the static wheelbase sweep until its drawer opens.
- Saved test inputs, predictions, contact or closest locations, raw measurements and observations together. Added optional observations from up to three physical releases per design. The teacher view can filter explicit pairs with missing explanations and export summary counts. Old entries without a gap show **Not recorded**.
- Checked the original 25 combinations, both challenge designs, straight slope, record round trips, teacher import/filter/CSV, and 390 × 844 and 1024 × 768 layouts. See [verification steps](TESTING.md). Physical calibration and in-class outcomes still need real tests.

## 2026-11-27 · Controls beside the simulation and student guide

- Placed Balance Lab playback and inspection results beside the car design controls on wide screens. Narrow screens place the view above the controls, and Race Lab puts tuning before the detailed results.
- Added an English student guide with one-variable investigations, collision inspection, and notebook instructions.

## 2026-11-27 · Inspect the tightest gap

- Added **Inspect tightest gap** in Balance Lab. It jumps to the exact simulation step with the smallest gap, highlights the location in blue, and identifies the part of the chassis and the track surface. Collisions retain their red marker.
- Added the closest approach time and location to pitch report exports. The playback timeline now includes that frame.
- Verified both track profiles at five clearance settings. Finish times, collision results, and minimum gaps matched the previous model. With 40 mm wheels, a 100 mm wheelbase, a 140 mm body, and 18 mm clearance, the original track's tightest gap was 0.93 mm at 0.8844 s at the front overhang above the center guide, around 1.615 m along the track. All 15 experiment-review tests passed.

## 2026-11-27 · Ground clearance and chassis contact

- Expanded ground clearance from 8–10 mm to 8–25 mm in 0.5 mm steps. Added ground clearance and body length sliders to Direct car design. The side view previews the dimensions and marks the distance from level ground to the underside.
- Added a red dot at the first detected chassis collision. Inspect chassis contact jumps to that moment and identifies the body region, road or center guide, and track position. The model stops when overlap exceeds its existing 0.20 mm tolerance.
- Added the minimum clearance across integration steps and included it with collision details in pitch report exports. Earlier playback samples missed the tightest gap.
- Verified both track profiles using 40 mm wheels, a 100 mm wheelbase and a 140 mm body. On the original track, 16.5 mm clearance hits the center guide near 1.615 m. At 18 mm the model finishes in 0.947 s with a 0.93 mm minimum gap. On the straight slope, that setup finishes with a 14.27 mm minimum gap.
- Checked setup import and export at both the old default and the new maximum. All 15 experiment-review tests passed.

## 2026-11-27 · Track profiles

- Added a straight slope with the same horizontal span and start-to-finish drop as the original track. Both labs, saved setups and experiment records support track selection.
- Added wheel diameter adjustment and a live preview to Direct car design.
