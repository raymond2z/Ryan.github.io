import { applyWeight, changePan, fmt, num, positions, range, reading, scaleResult, signed, sum } from './math.js'
import { $, animate, button, esc, go, icon, pick, tool, undoReset } from './ui.js'

function initial(m) {
  return { pans: [[...m.left], [...m.right]], moves: [], open: false }
}
function init(m) {
  return { board: initial(m), past: [], side: m.mystery ? 0 : m.side, remove: !!m.remove }
}
const canChoosePan = c => c.free || c.m.side === 'both'
const palettes = [
  ['#a3edff', '#5ac1f8', '#2289d8', '#123e7c'],
  ['#ffeb9e', '#ffc54d', '#e58d2e', '#81400f'],
  ['#bfadff', '#ac91ff', '#7752da', '#402089'],
  ['#a5ffe2', '#65e2c9', '#23a6a6', '#0d5260'],
  ['#ffccae', '#ff9b82', '#e26562', '#7b2b26']
]
function weight(n, x, y, width, height, mystery = false, sketch = false) {
  const [light, fill, bottom, ink] = palettes[mystery ? 2 : (n - 1) % palettes.length]
  const r = Math.min(10, width / 4)
  const tone = sketch ? '#e5efff' : fill
  return `<g transform="translate(${x} ${y})">
    <rect y="4" width="${width}" height="${height}" rx="${r}" fill="${sketch ? '#93adcb' : bottom}"/>
    <rect width="${width}" height="${height}" rx="${r}" fill="${tone}" stroke="${sketch ? '#fff' : light}" stroke-width="2"/>
    <path d="M7 6H${width - 7}" stroke="#fff" stroke-opacity=".54" stroke-width="3" stroke-linecap="round"/>
    <text x="${width / 2}" y="${height * .5 + 1}" text-anchor="middle" dominant-baseline="central" font-size="${Math.min(33, height * .72, width * .64)}" font-weight="600" fill="${sketch ? '#182854' : ink}">${mystery ? '?' : n}</text>
  </g>`
}
function payload(c, side) {
  const { m, s, view } = c
  const list = s.board.pans[side]
  if (side === 0 && m.box && !s.board.open) {
    return `<g transform="translate(-59 43)">
      <rect x="0" y="0" width="118" height="61" rx="9" fill="#ad85fc" stroke="#e5cfff" stroke-width="3"/>
      <path d="M0 15H118M59 0V60" stroke="#7650ce" stroke-width="6"/>
      <rect x="20" y="19" width="78" height="35" rx="9" fill="#fff"/>
      <text x="59" y="45" fill="#4e339a" font-size="25" font-weight="600" text-anchor="middle">${fmt(list)}</text></g>`
  }
  const rows = Math.ceil(list.length / 4), height = rows === 1 ? 52 : rows === 2 ? 38 : 27
  return list.map((n, i) => {
    const row = Math.floor(i / 4)
    const cols = Math.min(4, list.length - row * 4)
    const wide = Math.min(66, (row === 0 ? 186 : 157) / cols - 6)
    const x = ((i % 4) - cols / 2) * (wide + 6) + 3
    const hidden = m.mystery && !side && !i && !c.last?.won
    return weight(n, x, 102 - (row + 1) * (height + 6), wide, height, hidden, view === 1)
  }).join('')
}
function masses(c) {
  const { m, s } = c
  const [a, b] = s.board.pans
  let left = m.mystery && !c.last?.won ? ['?', ...a.slice(1)].join(' + ') : fmt(a)
  let right = fmt(b)
  if (m.box && !s.board.open) left = `(${left})`
  if (m.source) left = m.reference.expression
  if (m.rebuild) right = fmt([m.firstStop, ...s.board.moves.map(x => x.amount)])
  return [left, right]
}
const tilt = board => Math.max(-9, Math.min(9, (sum(board.pans[1]) - sum(board.pans[0])) * 3.3))
const direction = ({ a, b }) => a === b ? '=' : a > b ? '>' : '<'
function scaleStage(c, result) {
  const { s } = c
  const secret = c.view > 0 && !c.last
  const angle = tilt(s.board)
  const [left, right] = masses(c)
  const relation = secret ? '?' : direction(result)
  if (c.view === 2) return `<div class="symbol-field"><div class="formula">${esc(left)} <span class="symbol-goal">${esc(relation)}</span> ${esc(right)}</div>
    <div class="stage-sub">${secret ? 'Predict which side will be heavier.' : result.equal ? 'Both sides have the same value.' : 'The values are different.'}</div></div>`
  const pans = [-1, 1].map((sign, i) => {
    const dx = Math.cos(angle * Math.PI / 180) * sign * 222
    const dy = Math.sin(angle * Math.PI / 180) * sign * 222
    const active = s.side === i || s.side === 'both'
    const target = canChoosePan(c) ? `data-pan="${i}"` : ''
    return `<g class="hanging-pan" ${target} style="transform: translate(${360 + dx}px, ${79 + dy}px)">
      ${target ? '<rect x="-124" y="-8" width="248" height="165" fill="transparent"/>' : ''}
      <path d="M-113 106 0 0 113 106" stroke="#9adeda" stroke-width="4" stroke-linejoin="round"/>
      <circle r="10" stroke="#fffbd9" stroke-width="3" fill="#f4ae45"/>
      ${payload(c, i)}
      <path d="M-120 104H120Q111 132 74 132H-74Q-111 132-120 104Z" fill="#e08824" stroke="#805025" stroke-width="2"/>
      <path d="M-120 104H120Q106 125 80 125H-80Q-106 125-120 104Z" fill="url(#pan)"/>
      <rect x="-123" y="100" width="246" height="10" rx="5" fill="#fff5b5"/>
      ${active ? '<path d="M-42 149H42" stroke="#81ffeb" stroke-width="7" stroke-linecap="round"/>' : ''}
    </g>`
  }).join('')
  return `<div class="scale-wrap">
    <svg class="balance-model" viewBox="0 0 720 276" aria-label="${esc(`Left pan ${left}, right pan ${right}. ${result.equal ? 'Level' : result.a > result.b ? 'Left lower' : 'Right lower'}`)}" role="img" fill="none">
      <defs>
        <linearGradient id="pan" x2="0" y2="1"><stop stop-color="#fff494"/><stop offset="1" stop-color="#ffb22f"/></linearGradient>
        <linearGradient id="pillar"><stop stop-color="#57cdd7"/><stop offset=".45" stop-color="#aefff0"/><stop offset=".6" stop-color="#75ead9"/><stop offset="1" stop-color="#27aeba"/></linearGradient>
      </defs>
      <ellipse cx="360" cy="254" rx="120" ry="14" fill="#15163a" opacity=".36"/>
      <rect x="339" y="55" width="42" height="190" rx="21" fill="url(#pillar)" stroke="#112950" stroke-width="4"/>
      <path d="M332 218Q360 190 388 218L414 242H306Z" fill="#49c6c6" stroke="#163b64" stroke-width="4"/>
      <rect x="276" y="233" width="168" height="22" rx="11" fill="#37a6ba" stroke="#162f56" stroke-width="4"/>
      <rect x="283" y="232" width="154" height="12" rx="6" fill="#88f3d8"/>
      <g class="balance-beam" style="transform:rotate(${angle}deg)">
        <rect x="122" y="66" width="476" height="26" rx="13" fill="#1591a9" stroke="#142e53" stroke-width="4"/>
        <rect x="124" y="67" width="472" height="15" rx="7" fill="#83f4e8"/>
        <path stroke="white" stroke-width="3" stroke-linecap="round" opacity=".65" d="M142 71H553"/>
      </g>
      ${pans}
      <circle cx="360" cy="79" r="40" fill="#162e5b" stroke="#91ffff" stroke-width="6"/>
      <text x="360" y="82" font-size="54" fill="${secret ? '#fff' : result.equal ? '#72ffe0' : '#ffe49b'}" dominant-baseline="central" font-weight="600" text-anchor="middle">${esc(relation)}</text>
    </svg></div>`
}

export function weighing(m, state, side, amount) {
  const board = state.board
  const next = applyWeight(board.pans, side, amount)
  if (!next) return null
  // The sealed box always stays on the left. A subtraction cannot take it off
  // or break it up, even when the loose weights happen to have the same value.
  if (m.mystery && (side === 0 || side === 'both')) {
    const loose = changePan(board.pans[0].slice(1), amount)
    if (!loose) return null
    next[0] = [m.left[0], ...loose]
  }
  return { ...board, pans: next, moves: [...board.moves, { side, amount }] }
}

function render(c) {
  const { m, s } = c, b = s.board
  const r = scaleResult(m, b)
  const [left, right] = masses(c)
  const relation = c.view > 0 && !c.last ? '?' : direction(r)
  const extended = c.free || (m.count && sum(m.left) > 10) || m.rebuild?.some(n => Math.abs(n) > 5)
  const keys = extended ? range(1, 10) : [1, 2, 3, 4, 5, 10]
  const buttons = keys.map(n => button('weight', `<span>${s.remove ? '−' : '+'}${n}</span>`, `tile block-key ${s.remove ? 'minus' : 'plus'}`,
    { value: n, label: `${s.remove ? 'Take' : 'Add'} ${n}` })).join('')
  const sideName = s.side === 0 ? 'Left pan' : s.side === 1 ? 'Right pan' : 'Both pans'
  const sides = canChoosePan(c) ? pick('pan', [[0, 'Left'], ['both', 'Both'], [1, 'Right']], s.side, 'Choose a pan') :
    `<span class="pan-label">${icon('Scale', 21)} ${sideName}</span>`
  const operation = pick('operation', [['add', 'Add'], ['take', 'Take']], s.remove ? 'take' : 'add', 'Change weight')
  const rebuild = m.rebuild ? `<div class="flex rebuild"><span>Follow these stops</span><span class="math">${positions([m.firstStop, ...m.rebuild]).map(num).join(' → ')}</span></div>` : ''
  const expression = `<div class="formula scale-expression"><span>${esc(left)}</span><b class="relation ${relation === '=' ? 'balanced' : ''}">${esc(relation)}</b><span>${esc(right)}</span></div>`
  const controls = `<div class="flex pan-settings">${sides}${operation}${m.box && !b.open ? tool('unpack', 'PackageOpen', 'Unpack', { cls: 'soft' }) : ''}${undoReset(s.past.length)}</div>`
  const check = go(c.free ? 'Record' : 'Check', !s.past.length, 'run', 'Scale')
  const guide = c.free ? 'Choose a pan and change its weight.' : m.mystery ? 'The sealed box stays. Change one pan at a time, or both together.' :
    m.rebuild ? 'Add to move right. Take to move left.' :
      m.side === 'both' ? 'Try changing just one side, then both. What keeps the beam level?' :
        `${s.remove ? 'Take weight from' : 'Add weight to'} the ${sideName.toLowerCase()}.`
  return { prompt: c.free ? 'Can you tip the scale and level it again?' : m.task,
    stage: scaleStage(c, r),
    deck: rebuild + expression + controls + `<div class="controls mass-controls ${extended ? 'extended' : ''}">${buttons}${check}</div>`,
    guide }
}

export function explainScale(m, r) {
  if (r.won) {
    if (m.mystery) return `The box weighs ${r.a}. The same amount came off both sides.`
    if (m.rebuild) return `Both routes weigh ${r.a}, even with different stops!`
    return `Balanced! Both sides are worth ${r.a}.`
  }
  if (r.reason === 'rebuild') return 'The totals match! Can you make the same stops as the second route?'
  if (r.reason === 'count') return `It balances. Can you do it with exactly ${m.count} weights?`
  if (r.reason === 'box') return 'It balances. Open the parcel to show what is inside.'
  if (r.reason === 'one-side') return 'One side changed. What could you do on the other pan to balance again?'
  if (r.reason === 'total') return m.mystery ? 'Still balanced. Can you leave the box on its own?' : `Level! Try making ${m.total} on each side.`
  return `The ${r.a > r.b ? 'left' : 'right'} side is heavier. What could you change?`
}
function change(c, next, label, message = '') {
  const before = tilt(c.s.board)
  c.s.past = [...c.s.past, c.s.board].slice(-40)
  c.s.board = next
  c.edit(label, message)
  c.sound('click')
  const after = tilt(next)
  if (!c.view && before !== after) {
    const frames = [before, after + Math.sign(after - before) * 1.4, after]
    animate($('.balance-beam'), frames.map(n => ({ transform: `rotate(${n}deg)` })), 420)
    for (const [i, pan] of document.querySelectorAll('.hanging-pan').entries()) {
      const sign = i === 0 ? -1 : 1
      animate(pan, frames.map(n => ({
        transform: `translate(${360 + Math.cos(n * Math.PI / 180) * sign * 222}px, ${79 + Math.sin(n * Math.PI / 180) * sign * 222}px)`
      })), 420)
    }
  }
}
function action(c, act, val) {
  const { m, s } = c
  if (act === 'operation') {
    s.remove = val === 'take'
    c.flash = ''
    return c.render()
  }
  if (act === 'pan' && canChoosePan(c)) {
    s.side = val === 'both' ? 'both' : +val
    c.flash = ''
    return c.render()
  }
  if (act === 'weight') {
    const amount = s.remove ? -Number(val) : Number(val)
    const next = weighing(m, s, s.side, amount)
    if (!next) {
      c.last = null
      return c.say(amount > 0 ? 'This pan holds up to 12 blocks and 60 units.' :
        m.mystery ? 'The box stays sealed. Take only loose weights.' : 'There is not that much weight to take off.')
    }
    if (next.moves.length > 36) return c.say('Try a fresh scale with Reset.')
    const part = s.board.pans.some((p, i) => (s.side === 'both' || s.side === i) &&
      !(m.mystery && !i ? p.slice(1) : p).includes(-amount))
    const message = amount < 0 && part ? `Took off ${-amount}. A weight can split into smaller pieces.` : ''
    return change(c, next, `${s.side === 'both' ? 'Both' : s.side ? 'Right' : 'Left'} ${signed(amount)}`, message)
  }
  if (act === 'unpack') return change(c, { ...s.board, open: true }, 'Unpacked the box')
  if (act === 'undo' && s.past.length) {
    s.board = s.past.pop()
    return c.edit('Undo weight')
  }
  if (act === 'toLine' && c.last) return c.line(c.last.sample, c.last.other)
  if (act === 'run') {
    const b = s.board, r = scaleResult(m, b)
    const left = m.reference || reading(b.pans[0])
    const right = m.rebuild ? reading([m.firstStop, ...b.moves.map(x => x.amount)]) : reading(b.pans[1])
    const [a, d] = masses(c)
    const detail = `${r.won ? left.expression : a} ${direction(r)} ${d}`
    const message = c.free ? `${a} ${direction(r)} ${d}. ${r.equal ? 'Level!' : 'Try changing just one side.'}` : explainScale(m, r)
    c.submit({ ...r, input: b.moves.map(x => [x.side, x.amount]).concat(b.open ? ['open'] : []),
      signature: JSON.stringify([b.pans, m.rebuild ? b.moves : null, b.open]),
      target: m.total ?? sum(m.side === 0 ? m.right : m.left), sample: left, other: right, detail, message })
  }
}
function hints({ m }) {
  if (m.rebuild) return ['Start at the first stop. Find the distance to the second.', 'A step to a smaller number means taking weight off.', 'Undo all moves and follow one jump at a time.']
  if (m.mystery) return ['What else is beside the box?', 'Take the loose weight off both pans together.', 'When the box is alone, the other pan shows its weight.']
  if (m.side === 'both') return ['How far is each side from your target?', 'The same move on both pans keeps the beam level.', 'Take weight off if both totals are too large.']
  return ['Look for the lower pan. It carries more.', 'Add to the lighter side, or take from the heavier side.', 'Count up from the smaller total to the larger one.']
}
export const balance = { init, render, action, hints, views: ['Moving scale', 'Unlabelled scale', 'Equation'] }
