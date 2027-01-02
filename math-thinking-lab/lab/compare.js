import { canWeigh, fmt, num, positions, range, reading } from './math.js'
import { esc, select, tool } from './ui.js'
import { validReading } from './evidence.js'
import { fitsLine } from './bridges.js'

const pairs = [
  ['Two landings', reading([3, 2, 3]), reading([3, 3, 2])],
  ['Flip the group', reading([10, -3, 2], '10 − (3 − 2)'), reading([10, -3, 2])],
  ['A sign changes', reading([10, -3, 2], '10 − (3 − 2)'), reading([10, -3, -2])],
  ['Turn an array', reading([0, 4, 4, 4], '3 × 4'), reading([0, 3, 3, 3, 3], '4 × 3')],
  ['Equal jumps', reading([2, 2, 2]), reading([0, 2, 2, 2], '3 × 2')],
  ['Different pieces', reading([3, 5]), reading([4, 4])],
  ['The same gap', reading([37, -18]), reading([40, -21])],
  ['A discount', reading([50, -18, 7], '50 − (18 − 7)'), reading([50, -11], '50 − 11')]
]

function showPath(r, step, extent, index) {
  const path = positions(r.terms).slice(0, step + 1)
  const [min, max] = extent, x = n => 22 + (n - min) / Math.max(1, max - min) * 306
  const endpoint = path.at(-1)
  const interval = Math.max(1, Math.ceil((max - min) / 8))
  const selected = [...new Set([endpoint, path[0]])]
  const marks = range(min, max).map(n => {
    const near = selected.some(k => k !== n && Math.abs(x(k) - x(n)) < 25)
    if (near && n !== endpoint || !selected.includes(n) && n % interval !== 0) return ''
    return `<path d="M${x(n)} 83v10" stroke="#9099bc" stroke-width="2"/>
      <text x="${x(n)}" y="112" font-size="15" text-anchor="middle" fill="${n === endpoint ? '#4524ab' : '#53587d'}">${num(n)}</text>`
  }).join('')
  const arcs = path.map((n, i) => {
    if (!i || n === path[i - 1]) return ''
    const from = x(path[i - 1]), to = x(n), half = (from + to) / 2
    const high = 24 + (i % 3) * 14
    const color = to > from ? '#1979bd' : '#cf5c2c'
    return `<g stroke="${color}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
      <path d="M${from} 86 Q${half} ${86 - high * 2} ${to} 86"/>
      <path d="M-5-4 2 0-5 4" transform="translate(${half} ${86 - high}) scale(${to > from ? 1 : -1} 1)"/>
      </g>`
  }).join('')
  return `<svg class="mini-route" viewBox="0 0 350 122" role="img" aria-label="${esc('Path ' + path.join(' to '))}">
    <path d="M12 88H338" stroke="#b2b8d9" stroke-width="3" stroke-linecap="round"/>
    ${marks}${arcs}
    <circle cx="${x(path[0])}" cy="87" r="6" fill="#fff" stroke="#6957d6" stroke-width="3"/>
    <circle cx="${x(endpoint)}" cy="87" r="9" fill="${index ? '#138578' : '#6849de'}" stroke="#fff" stroke-width="2"/>
    </svg>`
}

function blocks(r, step) {
  const pieces = r.terms.slice(0, step + 1)
  const groups = pieces.filter(n => n !== 0)
  if (!groups.length) return '<span class="math">0</span>'
  return `<div class="mini-blocks">${groups.map(n => `<span class="${n > 0 ? 'positive' : 'negative'}">${
    Math.abs(n) <= 12 ? '<i></i>'.repeat(Math.abs(n)) : '× ' + Math.abs(n)
  }<b>${n > 0 ? '+' : '−'}${Math.abs(n)}</b></span>`).join('')}</div>`
}

function mini(r, step, extent, index, view) {
  if (view === 'path') return showPath(r, step, extent, index)
  if (view === 'pieces') return blocks(r, step)
  const text = step >= r.terms.length - 1 ? r.expression : fmt(r.terms.slice(0, step + 1))
  return `<span class="math">${esc(text)}</span>`
}

function sampleList(app) {
  const options = [...app.book.data.runs].reverse().flatMap(r => [r.sample, r.other]).filter(validReading)
  return [...new Map([...options, ...pairs.flatMap(p => p.slice(1))].map(r => [r.expression, r])).values()]
}

function draw(app) {
  const state = app.comparison
  const { readings, views, step } = state
  const length = Math.max(...readings.map(r => r.terms.length)) - 1
  const finished = step >= length
  const ends = readings.map(r => positions(r.terms.slice(0, step + 1)).at(-1))
  const numbers = readings.flatMap(r => positions(r.terms))
  const extent = [Math.min(...numbers) - 1, Math.max(...numbers) + 1]
  const options = [...new Map([...readings, ...sampleList(app)].map(r => [r.expression, r])).values()]
  state.options = options
  const cards = readings.map((r, i) => {
    const key = options.findIndex(v => v.expression === r.expression)
    return `<article class="comparison-card">
      <div class="compare-fields">
        ${select('compareSource', i ? 'Second idea' : 'First idea', options.map((_, j) => j), key, i, options.map(v => v.expression))}
        ${select('compareView', 'Show as', ['path', 'pieces', 'equation'], views[i], i, ['Path', 'Pieces', 'Equation'])}
      </div>
      <div class="mini">${mini(r, step, extent, i, views[i])}</div>
      <div class="mini-value">${finished ? 'Value' : 'Now'} <b>${num(ends[i])}</b></div>
    </article>`
  }).join('')
  const [a, b] = readings
  const equal = a.value === b.value
  const line = fitsLine(a)
  const summary = finished ? `${a.expression} ${equal ? '=' : a.value > b.value ? '>' : '<'} ${b.expression}` :
    `Move ${step} of ${length}`
  const reason = finished ? equal ? 'Same value. What was different along the way?' :
    `The gap is ${Math.abs(a.value - b.value)}. Which change would close it?` : 'Step through both paths. A shorter path waits at its end.'
  app.show('Compare', 'ArrowLeftRight', `<div class="split compare-top">
    ${select('comparePair', 'Try a pair', [-1, ...pairs.map((_, i) => i)], state.pair, 0, ['My choices', ...pairs.map(p => p[0])])}
    <div class="controls">
      ${tool('seqStart', 'RotateCcw', 'Start', { cls: 'soft', off: !step })}
      ${tool('seqBack', 'StepBack', 'Back', { cls: 'soft', off: !step })}
      ${tool('seqNext', 'StepForward', 'Step', { cls: 'soft', off: finished })}
    </div></div>
    <div class="compare-grid">${cards}</div>
    <div class="stack compact compare-summary" aria-live="polite"><div class="formula">${esc(summary)}</div><p>${esc(reason)}</p></div>
    <div class="controls">
      ${canWeigh(a) ? tool('pairScale', 'Scale', equal ? 'Build on a scale' : 'Weigh the first idea', { cls: 'primary' }) : ''}
      ${line ? tool('pairLine', 'Route', 'Build on the line', { cls: 'soft' }) : ''}
      ${tool('swapSides', 'ArrowLeftRight', 'Swap sides', { cls: 'soft' })}
    </div>
    <p class="subtle">Choose your own experiments in either menu. The path shows changes in value. Orange pieces take away. A physical scale only takes non-negative totals.</p>`, 'wide')
}

export function compare(app, first, second) {
  const a = first || sampleList(app)[0]
  const b = second || sampleList(app).find(r => r.expression !== a.expression && r.value === a.value) || pairs[0][1]
  app.comparison = { readings: [a, b], own: [a, b], views: ['path', 'path'], pair: -1, step: Math.max(a.terms.length, b.terms.length) - 1 }
  draw(app)
}

export function comparisonAction(app, action, val, el) {
  const state = app.comparison
  if (!state) return false
  const i = Number(el?.dataset.key)
  if (action === 'compareSource') {
    state.readings[i] = state.options[+val]
    state.pair = -1
  } else if (action === 'compareView') state.views[i] = val
  else if (action === 'comparePair') {
    state.readings = +val >= 0 ? pairs[+val].slice(1) : [...state.own]
    state.pair = +val
  } else if (action === 'seqStart') state.step = 0
  else if (action === 'seqNext') state.step++
  else if (action === 'seqBack') state.step--
  else if (action === 'swapSides') { state.readings.reverse(); state.pair = -1 }
  else if (action === 'pairScale') { app.playScale(...state.readings, 'comparison'); return true }
  else if (action === 'pairLine') { app.playLine(...state.readings, 'comparison'); return true }
  else return false
  if (['compareSource', 'comparePair'].includes(action)) state.step = Math.max(...state.readings.map(r => r.terms.length)) - 1
  if (state.pair === -1) state.own = [...state.readings]
  draw(app)
  return true
}
