# Derby Lab verification

Open [the student guide](student-guide.html) and choose **Try Balance Lab**. For the full worker path, serve the parent directory (the one containing both `derby-lab` and `experiment-review`) with a static HTTP server. For example, run `python -m http.server 8831 --bind 127.0.0.1` from that directory and open [the local guide](http://127.0.0.1:8831/derby-lab/student-guide.html). Local files run the solver in small batches on the main thread. Keep both folders together.

## Repeatable numerical tests

From the repository root, use Node 24 or another current Node version.

```sh
node --test derby-lab/*.test.cjs experiment-review/*.test.cjs
```

The classroom investigation uses the original track, 40 mm wheel diameter, 100 mm wheelbase, 140 mm body, and otherwise default settings. The main playback step is 0.2 ms. The table lists the minimum clearance in millimetres for finishes. Contact means the solver stopped after exceeding its 0.20 mm overlap limit.

| Ground clearance | 0.4 ms | 0.2 ms | 0.1 ms | 0.05 ms | 0.025 ms | Interpretation |
| --- | --- | --- | --- | --- | --- | --- |
| 14 mm | Contact | Contact | Contact | Contact | Contact | Contact |
| 16.5 mm | 0.004 | Contact | Contact | 0.175 | 0.382 | Too close, disagreement |
| 17 mm | 0.504 | −0.074 | 0.206 | 0.675 | 0.882 | Too close, overlap |
| 18 mm | 1.504 | 0.926 | 1.206 | 1.675 | 1.882 | Clear |
| 20 mm | 3.504 | 2.926 | 3.206 | 3.675 | 3.882 | Clear |

The UI only requests four extra calculations after contact or a finish with a gap under 1 mm. The tests run all 25 cases. An incomplete calculation, a stall or an invalid run cannot yield a clear verdict. Neither the recheck threshold nor the solver's stop tolerance describes manufacturing accuracy. The checks do not measure the probability that a physical car will finish.

The wheel solver is sensitive to rounding at facet boundaries. The static pose and dynamic calculation share bounded-angle functions in [model-math.js](model-math.js), adapted from the [fdlibm sources](https://netlib.org/fdlibm/). They fix the order of arithmetic used for pitch, wheel support, sine and cosine. Native drawing functions remain independent of the solver.

## Optional integration tests

The live website needs no packages. The additional classroom tests load the HTML and scripts in jsdom, use a real model with an in-memory worker adapter, and keep all notebook data in memory. In a clean checkout run the following commands from the repository root.

```sh
npm install --no-save --no-package-lock --ignore-scripts jsdom@26.1.0
node --test derby-lab/*.test.cjs experiment-review/*.test.cjs derby-lab/tests/classroom.cjs
```

For visual checks use the browser itself. Test a 390 × 844 portrait viewport and a 1024 × 768 landscape viewport.

1. Enter from the guide. Look for **Balance Lab** in the notebook and a 14 mm preview. Neither test card should have a result. Open and close the energy section and check that both cards stay visible.
2. Predict and run A. Watch the front overhang touch the guide at about 1.611 m. The supported static gap is about 3.23 mm. Replay the bend and check the red marker.
3. Change only the clearance to 18 mm and run B. Inspect the closest gap at about 1.615 m. Expect a blue marker and 0.93 mm. Replaying B must keep A.
4. Change two inputs, undo one, then drag to a third clearance without testing. Save both tests. The saved values should still be 14 and 18 mm. Repeated saves should keep the same two entries.
5. Add an observation and up to three real releases to a test. Export the notebook, load it in a fresh session and check the saved comparison, values and locations. The last saved design should load without re-running physics.
6. Open [Teacher review](../experiment-review/index.html), import a pair with no explanation, and enable the missing-explanation filter. A later file containing the explanation should replace the earlier version. A record without gap fields should read **Not recorded**.
7. Switch labs, restore a saved race, then restore a saved balance design. Check that the notebook mode and the displayed controls match. Check that the original track and straight slope both work.

## Classroom challenges and playback

- Open the [offline demo](index.html?demo=1&lang=zh-Hant#pitch-heading). Choose the B marker. The shared clock reads 0.8844 s. A stays at its contact frame at 0.8836 s, and B shows 0.93 mm. Step back and forward to return to the same reading. Close the demo and confirm the working prediction and notebook are unchanged.
- Choose [Clear the bend](index.html?lesson=bend&lang=en#pitch-heading). Run A at 14 mm, then use the prompt to change only clearance to 18 mm. Run B. Watch both cars together, inspect the front overhang and switch to the force view in the single-car player. Slow playback must stop directly at the mark. The 5 mm scale follows the zoom. Arrows show directions and cap long vectors. Read the numerical values for comparisons.
- Choose [Shorter nose](index.html?lesson=nose&lang=en#pitch-heading). Keep 18 mm ground clearance and 100 mm wheelbase. At 155 mm body length, A touches the guide near horizontal position 1.603 m. At 140 mm, B passes with the same result as the 18 mm clearance challenge. Try changing a second setting. The task should withhold completion.
- Choose [Wheel resistance](index.html?lesson=race&lang=en#race-activity). Set A at 0.012 and B at 0.040. On the straight slope the reference finishes at 1.103 s and B at 1.147 s. Match the tilt for both cars, then vary it for B. The head-to-head margin should disappear. Record A and B separately in the notebook if you need both race results.
- Switch languages with a prediction in progress. Student-entered words such as “Clear” must remain unchanged. Check the demo and race player at 320, 390, 1024 and 1280 pixels. With reduced motion enabled the demonstration waits for a manual start.
- While a second test is calculating, choose **Cancel test**. The A card and the B prediction should remain. Re-run B to complete the comparison. Try this from a local file and over HTTP. The batch test compares every sample and the full set of five checks against a single uninterrupted run.
- In a local file viewer with storage blocked, export the notebook before navigating away. Re-import it in the teacher page and verify that the values and comparison history survive. Keep the two project folders together when copying the site.

The demo generator records 886 frames for A and 950 for B. Run `node derby-lab/make-demo.cjs` after changing the model or lesson. Compare the generated changes and repeat the test commands above. The replay tests check each stored value within the precision declared by the generator. The recording contains no student identifiers.

## Data model

Classroom record version 1 remains readable by the existing collector. A run keeps the original model stop code and time. Checked Balance results add the verdict, reason, minimum and static gaps in millimetres, all requested step readings and the contact or closest point. Point coordinates and gaps are in metres, times and step sizes are in seconds. The displayed position is horizontal x, not path length. A comparison references two existing run IDs. The second test carries the observation. Physical trials are optional and stored separately on each test. Replays do not create new IDs. The downloaded pitch report also contains the playback samples.

The teacher filter checks explicit saved A/B pairs. It treats a written observation on B or a final-design reason for either test as an explanation. It flags missing text only. The teacher still evaluates the reasoning. Google Sheets submission requires the existing deployment and class configuration. Offline classroom testing should use JSON download and import.
