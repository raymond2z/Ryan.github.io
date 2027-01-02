import { button, go, tool, art, esc, icon, stepper, select, undoReset } from './ui.js'
import { num, range, reading, machineText, machineRule, machineValue, same, signed } from './math.js'
import { testClaim, limits } from './claims.js'

function trials(c, label) {
  const runs = c.past().slice(-8).reverse()
  if (!runs.length) return ''
  return `<div class="strip stack compact">
    <div class="split"><h3>${label}</h3><span class="subtle">Choose a test to change it.</span></div>
    <div class="stack compact tests">${runs.map((r, i) => button('restoreTest',
      `<span>${esc(r.detail)}</span>${r.won ? icon('Sparkles', 18) : ''}`, 'test-readout', { value: i })).join('')}</div>
  </div>`
}

function changeNumber(c, act, val, el, bounds) {
  const s = c.s
  if (act === 'undo') {
    if (s.past.length) s.params = s.past.pop()
    return c.edit('Undo change')
  }
  let next = [...s.params]
  if (act === 'restoreTest') {
    const r = c.past().slice(-8).reverse()[+val]
    if (!r || !Array.isArray(r.input)) return
    next = r.input.slice(0, s.params.length)
    c.tool('reused test')
  } else if (act === 'adjust' || act === 'number') {
    const index = act === 'adjust' ? Number(val.split(':')[0]) : Number(el.dataset.key)
    const [min, max] = bounds(index)
    const v = act === 'adjust' ? Math.max(min, Math.min(max, (s.params[index] ?? 0) + Number(val.split(':')[1]))) :
      val === 'x' ? 'x' : +val
    if (v !== 'x' && (!Number.isInteger(v) || v < min || v > max)) return
    next[index] = v
    c.sound('click')
  } else return
  s.past = [...s.past, s.params].slice(-32)
  s.params = next
  c.edit(`Set ${next.map(n => n ?? '□').join(', ')}`)
}

const rInit = m => ({ params: [...m.parts], past: [], x: 4 })
function reverseRender(c) {
  const { m, s } = c
  const outputs = s.params.map(n => n == null ? '□' : num(n))
  const cells = outputs.map((label, i) =>
    m.parts[i] == null ? `<span class="gear ${s.params[i] == null ? 'empty' : ''}">${label}</span>` : `<span class="fixed">${label}</span>`)
  const controls = m.parts.map((v, i) => v == null ? stepper(['Start', 'Take', 'Return'][i], s.params[i], i, 0, 20, { variable: m.variable }) : '').join('')
  const result = c.last?.sample?.value
  const ready = s.params.every(n => n != null)
  const label = s.params.includes('x') ? 'Test input x' : 'Preview input x'
  const variable = m.variable ? select('xvalue', label, range(0, 20), s.x, 0) : ''
  const preview = machineText(outputs)
  const display = c.view === 2 ? `<div class="formula">${preview} = ${result ?? '?'}</div>` :
    `<div class="machine-sum">${cells[0]} − <span class="box-group">( ${cells[1]} − ${cells[2]} )</span> = <span class="out">${result ?? '?'}</span></div>`
  const count = new Set(c.past().filter(t => t.won).map(t => t.signature)).size
  return { prompt: c.free ? 'Try one change at a time. What stays the same?' : m.task,
    stage: `<div class="machine-scene">
      <div class="target-shape">${icon('Target', 22)} Target ${m.goal}${m.variable ? ' for any x' : ''}</div>
      ${display}
      ${c.view === 0 ? `<div class="stage-sub">${m.story ? 'Card balance − (fare − discount)' : 'Start − (take − return)'}</div>` : ''}
    </div>`,
    deck: `<div class="entry machine-inputs">${controls}${variable}</div>
      <div class="controls">${undoReset(s.past.length)}${go('Test', !ready, 'run', 'Play')}</div>`,
    guide: m.variable ? 'Choose x in two of the menus. The machine should work for any x.' :
      count ? `${count} different ${count === 1 ? 'solution' : 'solutions'} saved. Can you find another?` : 'Set each empty gear, then test the machine.',
    trail: trials(c, 'My machines')
  }
}
function reverseAction(c, act, val, el) {
  const { m, s } = c
  if (act === 'xvalue') { s.x = +val; return c.edit('Input x = ' + val) }
  if (act !== 'run') return changeNumber(c, act, val, el, () => [0, 20])
  if (s.params.some(n => n == null)) return
  const parts = s.params.map(n => n === 'x' ? s.x : n)
  const [a, b, d] = parts, value = machineValue(parts)
  const rule = machineRule(s.params, m.goal)
  const won = m.variable ? rule.won : value === m.goal
  const sample = reading([a, -b, d], machineText(parts))
  const detail = `${machineText(s.params)} = ${num(value)}${m.variable ? ' when x = ' + s.x : ''}`
  const message = c.free ? detail : won ? (m.variable ? `Always ${m.goal}! The two x terms cancel because they have opposite signs.` :
    `It works! ${detail}`) : m.variable && value === m.goal ? 'It works here. Try using x twice so the changing parts cancel.' :
    `The output is ${num(value)}. Can you make it ${value > m.goal ? 'smaller' : 'bigger'}?`
  c.submit({ input: m.variable ? [...s.params, s.x] : s.params, signature: JSON.stringify(s.params), won, sample,
    detail, message, reason: a - b - d === m.goal && d ? 'sign' : 'output' })
}
export const reverse = {
  init: rInit, render: reverseRender, action: reverseAction,
  hints: c => c.m.variable ? ['Which gear brings an amount back?', 'Try the same letter in two places.', 'If x is added once and taken away once, what is left?'] :
    ['Start at the target. How much must the machine take away in all?', 'The last gear gives some back. Try changing that gear only.', 'Try increasing both gears inside the box by one.'],
  views: ['Machine', 'Gears', 'Equation']
}

const dInit = m => ({ params: [...m.params], past: [], repaired: null, shiftFrom: null })
function garden(w, h) {
  return `<div class="garden"><div style="grid-template-columns:repeat(${w},var(--square,12px))">${'<i></i>'.repeat(w * h)}</div>
    <b>${w} × ${h} = ${w * h} squares</b></div>`
}
function claimIllustration(c) {
  const { m, s } = c
  if (s.shiftFrom != null) return gapDiagram(s.params)
  const r = testClaim(s.repaired ? 'repaired' : m.rule, s.params)
  const [a, b, d, e] = s.params
  if (m.rule === 'area' && !c.view) return `<div class="gardens">${garden(a, b)}${garden(d, e)}</div>`
  const show = n => esc(n.expression) + (c.last ? ` <strong>= ${num(n.value)}</strong>` : '')
  const labels = m.rule === 'area' ? ['Fence A', 'Fence B'] : m.rule === 'brackets' ? ['With brackets', s.repaired ? 'Repaired rule' : 'Pip’s version'] :
    m.rule === 'equal' ? ['Left', 'Right'] : ['Before', 'After']
  return `<div class="claim-pair">${[r.sample, r.other].map((v, i) => `<div><span>${labels[i]}</span><b>${show(v)}</b></div>`).join('')}</div>`
}
// Both rows share a fixed unit. A negative difference points to the left.
function gapDiagram([a, b, shift]) {
  const lo = Math.min(a, b) - 9, hi = Math.max(a, b) + 9
  const x = v => 26 + (v - lo) / (hi - lo) * 428
  const row = (c, y, color) => {
    const from = x(b + c), to = x(a + c)
    const sign = Math.sign(a - b)
    const head = Math.min(10, Math.abs(from - to) * .6)
    return `<path d="M18 ${y}H462" stroke="#bad7f6" stroke-width="2" opacity=".6"/>
      <path d="M${from} ${y}H${to}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="${from}" cy="${y}" r="6" fill="${color}"/>
      ${sign ? `<path d="M${-sign * head} -8 0 0 ${-sign * head} 8" transform="translate(${to} ${y})" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>` : ''}
      <text x="${from}" y="${y + 23}">${num(b + c)}</text><text x="${to}" y="${y - 14}">${num(a + c)}</text>`
  }
  return `<div class="moving-gap"><svg viewBox="0 0 480 136" role="img" aria-label="From ${b} to ${a}, then from ${b + shift} to ${a + shift}.">
    ${[a,b].map(v => `<path d="M${x(v)} 34L${x(v + shift)} 104" stroke="#d4d9ff" stroke-width="2" stroke-dasharray="4 5" opacity=".6"/>`).join('')}
    ${row(0, 34, '#ffdc75')}${row(shift, 104, '#85ffec')}</svg>
    <span>Shift ${signed(shift)} · Difference ${num(a - b)}</span></div>`
}

function evidence(c) {
  const r = c.last
  const { m, s } = c
  if (s.repaired) {
    return `<div class="panel stack compact repair"><h3>Test the repair</h3>
      <div class="formula">a − (b − c) = a − b + c</div>
      <p>${r?.repair ? esc(testClaim('repaired', s.params).reason) : 'Change a number. Do both expressions give the same value now?'}</p></div>`
  }
  if (!r) return ''
  const ready = m.trueRule && new Set(c.past().filter(t => !t.demonstration).map(x => x.signature)).size >= 2
  const lab = testClaim(m.rule, s.params)
  if (m.rule === 'brackets' && r.counterexample) {
    const [a, b, d] = s.params
    return `<div class="panel stack compact repair"><h3>Repair Pip’s last sign</h3>
      <div class="flex math">${num(a)} − (${num(b)}) ${button('repair', '−', 'soft', { label: 'Flip the last sign' })} (${num(d)})</div>
      <p>Tap the last sign to reverse the second move. Try the new rule on another example.</p></div>`
  }
  if (ready && s.shiftFrom == null) return `<div class="panel stack compact"><p>Two examples can agree by chance. What happens to the gap when both points move together?</p>${tool('explain', 'Ruler', 'Move the gap', { cls: 'soft' })}</div>`
  if (!r.counterexample && !r.demonstration) return ''
  const proof = m.trueRule ? `<div class="formula">(a + c) − (b + c) = a − b + c − c = a − b</div>` : ''
  return `<div class="panel stack compact repair"><h3>${m.trueRule ? 'Why it always works' : 'A rule to try'}</h3>${proof}<p>${esc(lab.reason)}</p></div>`
}
function dRender(c) {
  const { s, m } = c
  const shifting = s.shiftFrom != null
  const controls = s.params.map((value, i) => shifting && i < 2 ? '' : stepper(m.labels[i], value, i, ...limits(m, i))).join('')
  const pending = shifting && s.shiftFrom === s.params[2] || s.repaired && same(s.params, s.repaired)
  const claim = s.repaired ? '“This time I’ll turn both signs around.”' : m.claim
  return {
    prompt: shifting ? 'Move both points. What stays the same?' : s.repaired ? 'Try the repaired rule.' :
      c.free ? 'Experiment with Pip’s rule.' : 'Does Pip’s rule always work?',
    stage: `<div class="bug-board">
      ${shifting ? '' : `<div class="speech">${c.view ? '' : art('pip')}<span>${esc(claim)}</span></div>`}
      ${claimIllustration(c)}</div>`,
    deck: `<div class="entry bug-controls">${controls}</div><div class="controls">${undoReset(s.past.length, s.past.length || shifting || s.repaired)}${go('Test it', pending, 'run', 'Play')}</div>${evidence(c)}`,
    guide: shifting ? 'Change the shift. Watch both ends of the arrow.' : s.repaired ? 'Try another example.' :
      'Choose your own numbers. Look for a case that breaks the rule.',
    trail: trials(c, 'My test bench')
  }
}

function dAction(c, act, val, el) {
  const { m, s } = c
  if (act === 'repair') {
    s.repaired = [...s.params]
    c.tool('rule repair')
    return c.edit('Reversed the last sign')
  }
  if (act === 'explain') {
    s.shiftFrom = s.params[2]
    s.past = []
    c.tool('guided model')
    return c.edit('Opened the moving gap')
  }
  if (act !== 'run') return changeNumber(c, act, val, el, i => limits(m, i))
  const r = testClaim(s.repaired ? 'repaired' : m.rule, s.params)
  const demonstration = m.trueRule && s.shiftFrom != null && s.shiftFrom !== s.params[2]
  const repair = !!s.repaired && !same(s.params, s.repaired)
  const won = r.broke || demonstration || repair
  const detail = `${r.sample.expression} = ${num(r.sample.value)}  ·  ${r.other.expression} = ${num(r.other.value)}`
  const message = demonstration ? 'The arrows stay the same length and point the same way. The shifts cancel for every number.' :
    repair ? `The two versions agree. ${detail}` :
    r.broke ? `You found a counterexample! ${detail}` : r.match
  c.submit({ input: s.params, won, sample: r.sample, other: r.other, detail, message, repair, demonstration: !!demonstration,
    signature: JSON.stringify([s.params, repair, !!demonstration]),
    counterexample: r.broke, reason: r.eligible ? 'agrees' : 'precondition' })
}
export const debug = {
  init: dInit, render: dRender, action: dAction,
  hints: c => ['Try changing just one number. What changes in the two pictures?',
    ({ brackets: 'A zero can hide a mistake. Try a different last number.', area: 'Try to make 12 squares in two different shapes.',
      minus: 'Can you subtract zero or a negative number?', times: 'What if the second number is one?',
      equal: 'Build the number on the left with the two pieces on the right.', trueGap: 'Move both endpoints left. Does the gap change?' })[c.m.rule] || 'Move both numbers the same distance.',
    'One exception breaks an “always” rule. Many matches are clues, not a proof.'],
  views: ['Pip’s claim', 'Side by side', 'Expressions']
}
