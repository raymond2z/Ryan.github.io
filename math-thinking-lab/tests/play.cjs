// Browser regression test. Run from math-thinking-lab with Playwright installed.
// LAB_URL may point to the deployed index. All records live in a fresh context.
const { chromium, firefox, webkit } = require('playwright')
const assert = require('node:assert/strict')
const http = require('node:http')
const path = require('node:path')
const fs = require('node:fs')
const { once } = require('node:events')

async function serve() {
  if (process.env.LAB_URL) return { origin: process.env.LAB_URL, close() {} }
  const root = path.resolve(__dirname, '..')
  const types = { '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.html':'text/html', '.woff2':'font/woff2' }
  const server = http.createServer((req, res) => {
    const loc = new URL(req.url, 'http://localhost').pathname
    const file = path.resolve(root, '.' + (loc === '/' ? '/index.html' : loc))
    const type = types[path.extname(file)]
    if (!file.startsWith(root + path.sep) || !type || !fs.existsSync(file)) {
      res.writeHead(404); res.end(); return
    }
    res.writeHead(200, { 'Content-Type': type })
    fs.createReadStream(file).pipe(res)
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  return { origin: 'http://127.0.0.1:' + server.address().port + '/', close: () => server.close() }
}

async function check() {
  const { missions, worlds } = await import('../lab/challenges.js')
  const { solutions } = await import('../lab/math.js')
  const { weights, multipliers, transforms, counterActions, machines, experiments } = await import('./examples.mjs')
  const site = await serve()
  const errors = []
  const engine = { chromium, firefox, webkit }[process.env.BROWSER || 'chromium']
  const executablePath = process.env.BROWSER_PATH || (engine === chromium ?
    process.env.CHROMIUM || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined) : undefined)
  let browser
  try {
    browser = await engine.launch({ executablePath })
    const page = await browser.newPage({ reducedMotion:'reduce', viewport:{width:1280,height:920} })
    page.setDefaultTimeout(4500)
    page.on('pageerror', e => { console.error(e); errors.push(String(e)) })
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url() + ' ' + r.status()) })
    const btn = (act, val) => page.locator('button[data-act="' + act + '"]' + (val == null ? '' : '[data-val="' + val + '"]')).first()
    const click = (action, value) => btn(action, value).click()
    const choose = (action, key, value) => page.locator('select[data-change="' + action + '"][data-key="' + key + '"]').selectOption(String(value))
    const result = page.locator('.result-panel')
    const run = async (win = true) => {
      await click('run')
      await result.waitFor()
      if (win) assert.ok(await result.evaluate(el => el.classList.contains('won')), await result.innerText())
    }
    const openWorld = async w => {
      if (!['hopper','balance'].includes(w)) await click('worlds')
      await click('world', w)
      await page.locator('.board.lab-' + w).waitFor()
    }
    const mission = async i => { await click('missions'); await click('mission', i) }
    const resize = (width, height = 850) => page.setViewportSize({ width, height })
    const data = () => page.evaluate(() => JSON.parse(localStorage.getItem('ryan.thinking.v3')))
    const checkUI = async label => {
      const failure = await page.evaluate(() => {
        const issues = []
        if (document.body.scrollWidth > innerWidth + 1) issues.push('horizontal page scroll')
        const root = document.querySelector('dialog[open]') || document
        for (const el of root.querySelectorAll('button,select,dialog,.deck,.stage,.entry-card,.panel,.config')) {
          const r = el.getBoundingClientRect()
          if (!r.width || !r.height) continue
          if (r.left < -1 || r.right > innerWidth + 1) issues.push(el.className + ' outside ' + Math.ceil(r.left) + '–' + Math.ceil(r.right))
          if (el.matches('button:not(.tick)') && !el.textContent.trim() && !el.getAttribute('aria-label')) issues.push('unlabelled control')
        }
        for (const el of root.querySelectorAll('svg.icon')) if (!el.children.length) issues.push('missing icon ' + el.parentElement.outerHTML.slice(0, 90))
        return issues
      })
      assert.deepEqual(failure, [], label + ' / ' + failure.join(', '))
      assert.deepEqual(errors, [], label)
    }
    await page.goto(site.origin)
    await page.evaluate(() => document.fonts.ready)
    await btn('hop', 1).waitFor()
    await checkUI('Landing page')
    assert.deepEqual(await page.locator('#external a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
      ['../cube-lab/', '../multiplication-playground/?view=line', '../neon_math_sound.html'])
    await click('sound')
    const playMission = async (w, i, m) => {
      if (w === 'hopper') {
        for (const tile of solutions(m, 1)[0]) await click('hop', tile)
      } else if (w === 'balance') {
        if (m.side === 'both') await click('pan', 'both')
        for (const n of weights[i]) {
          if (n === 'open') await click('unpack')
          else await click('weight', Math.abs(n))
        }
      } else if (w === 'geometry') {
        for (const n of multipliers[i]) await click('multiply', n)
      } else if (w === 'xray') {
        for (const [operation, ...indices] of transforms[i]) {
          for (const index of indices) await click('term', index)
          await click('rewrite', operation)
        }
      } else if (w === 'zero') {
        for (const op of counterActions[i]) await click('chargeOp', op)
      } else if (w === 'reverse') {
        for (const [j, n] of machines[i].entries()) if (m.parts[j] == null) await choose('number', j, n)
      } else if (w === 'debug') {
        if (m.trueRule) await run(false)
        for (const [j, n] of experiments[i].entries()) if (m.params[j] !== n) await choose('number', j, n)
        if (m.trueRule) {
          await run(false); await click('explain')
          assert.ok(await btn('run').isDisabled())
          await click('adjust', '2:1')
        }
      }
    }
    for (const w of Object.keys(worlds)) {
      await openWorld(w)
      for (const [i, m] of missions[w].entries()) {
        const desc = w + ' / ' + m.title
        await resize([320, 390, 768, 1280][i % 4])
        await mission(i)
        await checkUI(desc + ' before')
        try {
          await playMission(w, i, m)
          await run()
          await checkUI(desc + ' after')
          const last = (await data()).runs.at(-1)
          assert.ok(last.won && last.id === w + '-' + i, desc)
          if (w === 'debug' && m.rule === 'brackets') {
            await click('repair'); await click('adjust', '2:1'); await run()
            assert.ok((await data()).runs.at(-1).repair)
          }
        } catch (e) {
          console.error(desc, await page.locator('#game').innerText()); throw e
        }
      }
      console.log('Played through ' + missions[w].length + ' ' + worlds[w].name + ' missions')
    }
    assert.equal(Object.keys((await data()).discoveries).length, 79)
    await page.reload()
    await click('book')
    assert.equal(await page.locator('#dialog .entry-card').count(), 79)
    await click('close')
    await checkUI('All discoveries after reload')
    for (const w of Object.keys(worlds)) {
      await openWorld(w)
      for (const kind of ['explore', 'create']) {
        await click('mode', kind)
        for (const width of [320, 390, 820, 1280]) { await resize(width); await checkUI(w + ' ' + kind) }
      }
      await click('makeSave')
      await click('testPuzzle')
      await checkUI(w + ' custom')
      assert.match(await page.locator('.stage-head').innerText(), /Challenge/)
    }
    assert.equal((await data()).puzzles.length, Object.keys(worlds).length)
    console.log('All Explore and Create modes, saved puzzles and retained discoveries passed')
    await click('teacher')
    await click('language')
    await checkUI('Chinese overview')
    await click('teacherTab','timeline')
    await choose('teacherWorld', 0, 'geometry')
    assert.equal(await page.locator('#dialog article').count(), 8)
    await click('teacherTab','archive')
    assert.equal(await page.locator('#dialog a').count(), 3)
    await click('teacherTab','overview')
    const [file] = await Promise.all([page.waitForEvent('download'), click('export')])
    assert.equal(Object.keys(JSON.parse(fs.readFileSync(await file.path(), 'utf8')).discoveries).length, 79)
    await click('clear'); await click('eraseBook')
    assert.equal((await data()).runs.length, 0)
    console.log('Teacher filters, archive, export and new-player flow passed')
    await resize(390)
    await click('hop', 1); await click('hop', 2); await run(false)
    await click('slot', 0); await click('hop', 3); await run()
    assert.ok((await data()).runs.at(-1).afterMiss)
    await click('retry'); await click('hop', 2); await click('hop', 3); await run()
    assert.ok((await data()).runs.at(-1).alternative)
    await click('race'); await click('seqStart'); await click('seqNext')
    await choose('compareView', 0, 'pieces')
    await choose('comparePair', 0, 4)
    await choose('comparePair', 0, -1)
    await checkUI('Compare routes')
    await click('close')
    await click('relay'); await click('playCode')
    await click('weight',2); await click('weight',3); await run()
    await click('compareLatest')
    assert.match(await page.locator('.compare-summary').innerText(), /3 \+ 3 \+ 2 = 3 \+ 2 \+ 3/)
    await click('close')
    await click('saveNote')
    await click('ink', 1)
    const pad = page.locator('.sketch.writable')
    await pad.scrollIntoViewIfNeeded()
    const pos = await pad.boundingBox()
    await page.mouse.move(pos.x + 14, pos.y + 55)
    await page.mouse.down()
    await page.mouse.move(pos.x + 66, pos.y + 25, {steps: 8})
    await page.mouse.move(pos.x + 117, pos.y + 55, {steps: 8})
    await page.mouse.up()
    await page.locator('#idea').fill('I can change the stop <inside> & still get 8.')
    await click('commitNote')
    assert.match(await page.locator('.note-text').innerText(), /<inside> & still get 8/)
    assert.equal(await page.locator('.sketch path').count(), 1)
    await click('editNote', 0); await click('eraseStroke')
    assert.equal(await page.locator('.sketch path').count(), 0)
    await click('commitNote')
    await click('paper')
    for (const w of Object.keys(worlds)) {
      await choose('paperChoice', 0, w)
      assert.equal(await page.locator('.sheet .draw-space').count(), 2)
      assert.ok((await page.locator('.sheet').innerText()).includes(worlds[w].name))
      await checkUI('Paper ' + w)
    }
    await click('close')
    await click('toLine')
    await click('hop',2); await click('hop',3); await run()
    assert.equal((await data()).runs.at(-1).transfer, 'balance')
    await page.goto(site.origin + '#relay/10,-3,2/10,-2,1')
    await page.locator('.rebuild').first().waitFor()
    await click('operation','take'); await click('weight',2)
    await click('operation','add'); await click('weight',1)
    await run()
    assert.equal((await data()).runs.at(-1).detail, '10 − 3 + 2 = 10 − 2 + 1')
    console.log('Revision, alternative route, relay, compare, notes and reverse transfer passed')
    await openWorld('hopper'); await mission(2)
    await click('predict',2); await click('hop',-3); await click('preview'); await click('preview')
    await run(); await click('similar'); await click('hop',3); await run()
    assert.ok((await data()).runs.at(-1).followUp)
    await mission(1)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await click('hop',2); await click('run'); await click('pause')
    await page.waitForFunction(() => document.querySelector('[data-act=pause]')?.textContent === 'Play')
    await click('pause'); await result.waitFor()
    const length = (await data()).runs.length
    await click('run'); await result.waitFor()
    assert.equal((await data()).runs.length, length)
    await click('run'); await openWorld('balance')
    await checkUI('Interrupted animation')
    console.log('Hints, follow-up, real animation, pause, replay and switching labs mid-hop passed')
    await page.goto(site.origin + '#lab/hopper/6')
    await page.locator('.board.lab-hopper').waitFor()
    assert.equal((await data()).current.index, 5)
    await click('missions')
    assert.equal(await btn('copyCode').getAttribute('data-val'), '#lab/hopper/6')
    await click('close')
    await page.goto(site.origin + '#lab/balance/8')
    await page.locator('.board.lab-balance').waitFor()
    assert.equal((await data()).current.index, 7)
    await click('pan',0); await click('weight',2); await run(false)
    assert.equal((await data()).runs.at(-1).reason, 'one-side')
    await click('pan',1); await click('weight',2); await run()
    console.log('Drawing and editing, printable tasks, mission links and moving pans independently passed')
    const restricted = await browser.newPage()
    restricted.on('pageerror', e => errors.push(String(e)))
    await restricted.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw Error('disabled') } }))
    await restricted.goto(site.origin)
    await restricted.locator('button[data-act=book]').click({timeout:4500})
    assert.match(await restricted.locator('#dialog').innerText(), /Session only/)
    assert.deepEqual(errors, [])
    console.log('Storage unavailable fallback passed')
  } finally {
    if (browser) await browser.close()
    site.close()
  }
}
check().catch(error => { console.error(error); process.exitCode = 1 })
