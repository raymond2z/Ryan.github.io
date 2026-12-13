# Experiment records and optional automatic delivery

Derby Lab's notebook records deliberate tests independently of animation replay, slider recalculation, automatic search, and the older 12-item comparison list. Each setup snapshot contains race parameters, geometry, balance settings, search options, model version, and results. Students choose a final test and explain why.

`/experiment-review/` accepts multiple downloaded JSON files locally, deduplicates sessions, skips older copies, displays histories and final choices, and exports a spreadsheet-safe CSV summary. It does not upload or persist imported files. Student codes are self-entered rather than verified identities. Different sessions are shown separately.

## Local classroom use

Keep `experiment-review` and `derby-lab` beside each other. The review page loads its language controls from `../derby-lab/locale.js` and `../derby-lab/zh-Hant.js`. Opening `index.html?lang=zh-Hant` selects Traditional Chinese. The language button switches to English without discarding the loaded files or filtering state. The notebook stays at version 1. Both CSV exports use English column names. Student writing is displayed verbatim.

The [classroom verification guide](../derby-lab/TESTING.md) covers the local file workflow and the optional DOM tests. The included demonstration in the lab plays a recording. It creates no notebook entries.

## Class dashboard

Open the [sample class](index.html?practice=1) for a walkthrough. The three groups and physical observations are fictional. Returning to the imported class restores its records. A sample report is labelled as practice and sample CSV files have a separate filename and practice column.

- **Export class summary CSV** writes one row per visible session with experiment, design, comparison, observation, calibration and badge counts.
- **Export measurements CSV** writes one row per test with real-car entries. It includes trial outcomes, locations, observed times, predicted time, signed differences and validation errors when available. Unavailable comparisons are left blank. Negative numeric errors and gaps stay numeric. Free-text cells are quoted and formula-like strings are escaped.
- **View history** shows the actual test pairs and saved evidence. The report can be printed or downloaded as a self-contained HTML file. Keep reports and CSV exports private. Use the JSON record to resume work.
- Teachers assess the explanation using the [rubric](../derby-lab/lesson.html#rubric). Activity completion and badges do not assign marks.

## Field comparison rules

A matched time requires comparable car, track, release and timing points, a grounded finish and no reported body contact. Balance Lab also needs a clear verdict. Old single measurements remain visible. The optional `times` array contains up to three positive values in seconds. The legacy `measured` field is their mean. `matched` records the student's confirmation. The relative difference is (mean minus prediction) divided by prediction.

Only a straight Race Lab release from rest is fitted. The solver must reproduce the saved baseline. The first two measurements set the target. A search over the existing 0.000 to 0.080 rolling-resistance range in 0.001 steps selects the nearest prediction. The third timing checks absolute error. Other losses can affect this estimate. A single check cannot validate a real car. The dashboard reports the stored fit, and the lab recomputes it before trying the coefficient on a working copy.

## Automatic Google Sheets delivery

Deploy `collector.gs` in the teacher's Google account, following `setup.html`. `initializeTeacher_` can create a private spreadsheet and class submission code. Setup generates a student link; students explicitly connect before sending. The connection stays on that browser until disconnection or a new student session. Starting a new session also drops unsent records from the local queue. A request already received by the server cannot be recalled. No endpoint or class code is published in this repository.

The notebook sends saved versions through a form POST to the configured Apps Script endpoint. The server's HTML response returns a correlated receipt using postMessage, after writing the record. Google framing/login restrictions can prevent this path; manual file submission remains available. A form load alone never counts as successful delivery. The receiver restricts acknowledgement target origins to the published GitHub Pages origin.

The queue coalesces changes, permits one in-flight request, validates receipt origin/request IDs, retries at most three times, and retains the browser notebook. Reopening the page, reconnecting, or explicitly retrying queues the latest local version again. There is no service-worker or closed-page background delivery.

Private Sheet tabs:
- Latest students: newest session count, final choice, explanation and complete final setup. Older snapshots do not overwrite newer versions.
- Receipts: content-hash deduplicated acknowledgements.
- Record data: complete snapshots in chunks under the cell size limit.

The collector exposes no public student-data read operation. The shared class code is a write gate rather than student authentication. Keep the spreadsheet private and test school-account access before class use. File submissions are limited to 500 KB. Local notebooks accept up to 5 MB.

## Validation

Run `node --test experiment-review/*.test.cjs` for the record, calibration and delivery tests.

Browser QA completed: student record, final selection, download, teacher file import, count/final reason display, CSV download, and student-link generation. The queue and receiver are covered by deterministic tests, including server-write failure, duplicate retry, older-version rejection, acknowledgement matching, and retry limits.

**Not yet verified:** real Google Apps Script deployment, school login/iframe behavior, and live writes to the teacher's Google Sheet. No Google backend is deployed or configured by the repository commit alone.

Race and Balance use different timing intervals. Compare times within the same activity and track. Use the full notebook export to retain balance settings and experimental history.
