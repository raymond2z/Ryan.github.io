# Math Thinking Lab

[Open the lab](https://raymond2z.github.io/Ryan.github.io/math-thinking-lab/)

Seven maths playgrounds share a Discovery Book. There is no entry test, timer or required sequence. The interface for children is in English. Teacher notes can be read in English or Traditional Chinese.

## Try a five-minute investigation

1. Open [Star Hopper, mission 6](https://raymond2z.github.io/Ryan.github.io/math-thinking-lab/#lab/hopper/6). Start at 10 and land on 9. Try −3 and +2.
2. Choose **Another way**. Try −2 and +1. Compare the stops with the shadow of the first attempt.
3. Choose **Compare routes**. Step through the two paths. Try showing one as pieces and the other as an equation.
4. Choose **Pass the puzzle**. A partner can [rebuild the second path on a scale](https://raymond2z.github.io/Ryan.github.io/math-thinking-lab/#relay/10,-3,2/10,-2,1) by taking away 2 and adding 1. Ask what changed and what stayed equal.
5. Keep a drawing or an explanation under **My idea**. Use **Discovery Book → Paper challenges** for a fresh version away from the screen.

## What to explore

| Lab | Missions | A question to ask |
| --- | ---: | --- |
| [Star Hopper](https://raymond2z.github.io/Ryan.github.io/math-thinking-lab/#lab/hopper) | 28 | Which hop could you change? |
| [Balance Lab](https://raymond2z.github.io/Ryan.github.io/math-thinking-lab/#lab/balance) | 12 | What can we do to both sides to keep them equal? |
| Geometry Lab | 8 | Which move changes only the direction? |
| X-Ray | 8 | Which signs travel with the pieces inside the box? |
| Zero Lab | 8 | How can you add counters without changing the total? |
| Time Machine | 7 | Which two gears can change together? |
| Bug Lab | 8 | Would one exception be enough to change your mind? |

**Explore** allows variations and open experiments. **Create** checks that the challenge is playable before enabling a share link. Challenge and mission links carry only the parameters or mission number. The three independent experiments and the older activities have their own storage and code.

## Interpreting observations

- The book keeps the latest 240 submissions, the first completed example of each built-in mission, up to 60 ideas and 30 puzzles. Each submission may include the last 40 lab edits, a flagged landing, tools used, final inputs and the result.
- The initial picture can simplify after first-try success on two or three different missions of the same kind. Learners can always restore the picture. Recent difficulty or help brings back detail.
- A suggestion about a repeated pattern requires matching unaided observations on at least two distinct tasks and targets. A reattempt after a hint in the same round still counts as supported. A fresh task after support is recorded separately.
- A successful demonstration, a matching example or a single changed input cannot establish understanding on its own. Ask the child to show what they were trying to do. The observation rules are design choices for classroom use and have not been validated as an assessment.

Progress lives in `localStorage` under `ryan.thinking.v3`. The lab has no accounts, analytics or remote submission service. Anyone using the same browser profile can see the book. Before switching players, export any needed records and use **Teacher notes → New player**. Clearing affects this version only. If storage is unavailable, export before closing the page. A teacher export includes notes and drawings. Treat it as private. Read-aloud uses the browser's speech engine, which may depend on the device and network.

## Development

Serve the repository root over HTTP with `python3 -m http.server 8000`. Open `/math-thinking-lab/`. Native ES modules, local fonts and SVG artwork require no build step. The numeric models and proof checks are in `lab/math.js` and `lab/claims.js`. Missions and validation live in `lab/challenges.js`. Model transfers are in `lab/bridges.js` and observations are in `lab/evidence.js`.

From this directory with Node.js 22.12 or newer, run the following commands.

```sh
node --test tests/*.test.mjs
node tests/play.cjs
```

The second command requires Playwright and a browser. It starts an ephemeral loopback server and a fresh browser profile. It plays all 79 missions and checks the tools, layouts, challenge links, local book, exports, animations and storage fallback. Use `BROWSER=webkit` or `BROWSER=firefox` to select another installed engine. `BROWSER_PATH` can specify a local browser executable. To repeat against a deployed build, set `LAB_URL` to the full lab URL with a trailing slash.

Fredoka and Nunito are bundled under the SIL Open Font License. Lucide icons are used under their bundled licence. See `assets/fonts/` and `assets/lucide-LICENSE.txt`.
