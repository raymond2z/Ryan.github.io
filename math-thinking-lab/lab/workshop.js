import { $, animate, button, esc, go, icon, select, tiles, tool, undoReset } from './ui.js'
import { counterMove, expand, fmt, num, range, reading, same, signed, sum, transform, writeTerms, zeroResult } from './math.js'

const ops = [
  ['unpack', 'PackageOpen', 'Unpack'], ['pack', 'Box', 'Pack'], ['flip', 'FlipHorizontal2', 'Flip box'],
  ['swap', 'ArrowLeftRight', 'Swap'], ['split', 'Split', 'Split'], ['combine', 'Combine', 'Combine'], ['cancel', 'X', 'Cancel']
]
const instructions = {
  unpack: 'Choose one box. Its outside sign acts on every piece.',
  pack: 'Choose two neighbouring loose pieces to put into one box.',
  flip: 'Choose one box to reverse its outside sign and every sign inside.',
  swap: 'Choose any two pieces. Their signs travel with them.',
  split: 'Choose one loose number and a different, nonzero first part.',
  combine: 'Choose two pieces to add together.',
  cancel: 'Choose two opposite amounts. Their sum must be zero.'
}
const xInit = m => ({ terms: m.start, selected: [], past: [], split: 1, lens: false })
function termTile(term, i, selected, sketch) {
  const group = typeof term !== 'number'
  const neg = group ? term.sign < 0 : term < 0
  const symbol = neg ? '−' : i ? '+' : ''
  const content = group ? `${symbol} (${fmt(term.items)})` : symbol + Math.abs(term)
  return button('term', `${group && !sketch ? icon('Box', 25) : ''}${esc(content)}`,
    `algebra-piece ${group ? 'grouped' : neg ? 'negative' : 'positive'}`,
    { value: i, active: selected, label: `Piece ${i + 1}, ${content}` })
}
function lens(c) {
  const { s } = c
  const group = s.terms[s.selected.find(i => typeof s.terms[i] !== 'number')] ||
    s.terms.find(t => typeof t !== 'number')
  if (!group) return `<div class="panel">Each loose piece carries its sign. Pack two together to see a multiplier.</div>`
  const k = group.sign < 0 ? '(−1)' : '(+1)'
  const factors = group.items.map(n => `${k} × (${signed(n)})`).join(' + ')
  return `<div class="panel lens stack compact"><b>Look inside this box</b><div class="formula">${k} × (${fmt(group.items)}) = ${factors}</div>
    <p>The outside multiplier reaches every piece. What will each sign become?</p></div>`
}
function xRender(c) {
  const { s, m, free } = c
  const goal = writeTerms(m.finish)
  const selected = s.selected
  const current = s.terms.map((n, i) => termTile(n, i, selected.includes(i), c.view > 0)).join('')
  const operations = ops.map(([key, glyph, label]) => tool('rewrite', glyph, label, { value: key, cls: 'soft rewrite' })).join('')
  const split = select('splitNumber', 'First part', [...range(-9, -1), ...range(1, 9)], s.split, 0)
  const history = [...s.past, s.terms]
  const total = sum(expand(s.terms))
  const target = free ? 'Keep the same value' : `Build   ${goal}`
  return {
    prompt: free ? 'How many ways can you write the same value?' : 'Change the pieces to match the target.',
    stage: `<div class="x-board"><div class="target-shape">${icon('Target', 22)} ${esc(target)}</div>
      <div class="algebra-set" role="group" aria-label="Expression pieces">${current}</div>
      <div class="stage-sub">${selected.length ? `${selected.length} selected · Tap again to let go.` : 'Choose one or two pieces.'}</div></div>`,
    deck: `<div class="controls rewrite-strip">${operations}</div>
      <div class="flex work-controls">${selected.length === 1 && typeof s.terms[selected[0]] === 'number' ? split : ''}
        ${tool('lens', 'ScanLine', 'See inside', { cls: 'preview-btn', active: s.lens })}${undoReset(s.past.length, s.past.length || selected.length)}
        ${go(free ? 'Record' : 'Check', !s.past.length, 'run', 'Check')}
      </div>${s.lens ? lens(c) : ''}`,
    guide: s.past.length ? `Value kept at ${num(total)}. Does the shape match?` : 'Touch a box to unpack it or two pieces to swap them.',
    trail: s.past.length ? `<div class="strip stack compact"><h3>My rewrites</h3>
      <div class="flex left history-steps">${history.map(v => `<span>${esc(writeTerms(v))}</span>`).join('<b>=</b>')}</div></div>` : ''
  }
}
function xAction(c, act, val) {
  const { s, m } = c
  if (act === 'term') {
    if (s.selected.includes(+val)) s.selected = s.selected.filter(n => n !== +val)
    else s.selected = s.selected.length === 2 ? [+val] : [...s.selected, +val]
    c.flash = ''
    if (s.selected.length === 1) {
      const n = s.terms[s.selected[0]]
      s.split = typeof n === 'number' ? n === 1 ? -1 : n === -1 ? 1 : n < 0 ? -1 : 1 : 1
    }
    return c.render()
  }
  if (act === 'splitNumber') { s.split = +val; return }
  if (act === 'lens') {
    s.lens = !s.lens
    if (s.lens) c.tool('preview')
    return c.render()
  }
  if (act === 'undo' && s.past.length) {
    s.terms = s.past.pop()
    s.selected = []
    return c.edit('Undo rewrite')
  }
  if (act === 'rewrite') {
    const [i, j] = s.selected
    const one = ['split', 'flip', 'unpack'].includes(val)
    const next = one === (s.selected.length === 1) ? transform(s.terms, val, i, j, s.split) : null
    c.last = null
    if (!next) {
      const note = s.terms.length >= 9 && ['split', 'unpack'].includes(val) ? 'Combine or cancel some pieces to make room.' : instructions[val]
      return c.say(note)
    }
    if (s.lens) c.tool('preview')
    s.past = [...s.past, s.terms].slice(-20)
    s.terms = next
    s.selected = []
    c.sound('collect')
    c.edit(`${val}: ${writeTerms(next)}`, val === 'unpack' ? 'Each piece received the outside sign.' :
      val === 'flip' ? 'Both the outside and the inside signs changed.' : '')
    animate($('.algebra-set'), [{ opacity: .35, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], 260)
  }
  if (act === 'run') {
    const won = same(m.finish, s.terms)
    const sample = reading(expand(s.terms), writeTerms(s.terms))
    const original = reading(expand(m.start), writeTerms(m.start))
    const detail = `${original.expression} = ${sample.expression}`
    if (s.lens) c.tool('preview')
    c.submit({ input: s.terms, sample, other: original, won, target: writeTerms(m.finish), detail,
      message: c.free ? detail : won ? `Same value, new shape! ${detail}` :
        `The value is still ${num(sample.value)}. Check the order, signs and boxes.` })
  }
}
export const xray = {
  init: xInit, render: xRender, action: xAction,
  hints: c => ['Which pieces need to move? Look at the brackets first.',
    c.m.finish.some(t => typeof t !== 'number') ? 'Pack two neighbouring pieces. Flip the whole box to change its outside sign.' :
      'Open a box to give each piece its own sign. Use See inside for a closer look.',
    'Choose two pieces to swap them with their signs. You can always undo a change.'],
  views: ['Boxes', 'Signed tiles', 'Expression']
}

function zInit(m) {
  return { board: { plus: m.plus, minus: m.minus, flips: 0, cancelled: 0 }, past: [], selected: null, proof: false }
}
function chargeRow(n, sign, selected, view) {
  const isPlus = sign > 0
  const glyph = isPlus ? '+' : '−'
  return `<div class="charge-row ${isPlus ? 'positive' : 'negative'}">
    <span class="charge-count">${n ? glyph : ''}${n}</span>
    <div class="charge-stack">
    ${n ? range(0, n - 1).map(i => button('charge', glyph, `counter ${view ? 'sketched' : ''}`,
      { value: `${sign}:${i}`, active: selected === `${sign}:${i}`, label: `${isPlus ? 'Positive' : 'Negative'} counter ${i + 1}` })).join('') : '<span class="empty-stack"></span>'}
    </div></div>`
}
function proof(n) {
  return `<div class="panel stack compact zero-proof"><h3>Why does a double negative turn positive?</h3>
    <p>Start with a pair that makes zero. Turning the whole pair around still gives zero.</p>
    <div class="formula">(−1) × [${n} + (−${n})] = 0</div>
    <p>Give both pieces the same multiplier. The first one becomes −${n}.</p>
    <div class="formula">−${n} + (−1) × (−${n}) = 0</div>
    <p>Only +${n} cancels −${n}. That tells us what the second product must be.</p>
    <div class="formula">(−1) × (−${n}) = +${n}</div></div>`
}
function zRender(c) {
  const { s, m } = c
  const b = s.board, count = Math.min(b.plus, b.minus)
  const formula = `${b.plus} + ${b.minus ? '(−' + b.minus + ')' : '0'} = ${c.view > 0 && !c.last ? '?' : num(b.plus - b.minus)}`
  const rows = chargeRow(b.plus, 1, s.selected, c.view) + chargeRow(b.minus, -1, s.selected, c.view)
  const tools = tool('chargeOp', 'Magnet', 'Pair off', { value: 'pair', cls: 'soft', off: !count }) +
    tool('chargeOp', 'Eraser', 'Clear pairs', { value: 'all', cls: 'soft', off: count < 2 }) +
    tool('chargeOp', 'FlipHorizontal2', 'Flip all', { value: 'flip', cls: 'soft', off: !b.plus && !b.minus })
  const how = m.goal === 'missing' && !c.free ? `−${m.minus} + □ = 0` : 'A blue +1 and an orange −1 make a pair.'
  return { prompt: c.free ? 'What changes if you flip every charge?' : m.task,
    stage: c.view === 2 ? `<div class="symbol-field"><div class="formula">${formula}</div><span class="stage-sub">${how}</span></div>` :
      `<div class="charge-board">${rows}</div>`,
    deck: `<div class="flex">${c.view !== 2 ? `<div class="formula">${formula}</div>` : ''}${undoReset(s.past.length)}</div>
      <div class="controls counter-controls">${tools}</div>
      <div class="controls add-charges">${tiles('chargeOp', [-3, -1, 1, 3])}
      ${go(c.free ? 'Record' : 'Check', !s.past.length, 'run', 'Check')}</div>`,
    guide: s.selected ? 'Now tap an opposite charge to cancel the pair.' : 'Tap one of each colour to pair them off.',
    extra: c.last?.won || c.free ? tool('proof', 'BookOpen', s.proof ? 'Close proof' : 'Why two negatives?', { cls: 'soft', active: s.proof }) : '',
    trail: s.proof ? proof(m.minus || b.minus || 3) : ''
  }
}

function zAction(c, act, val) {
  const { s, m } = c
  if (act === 'charge') {
    if (!s.selected || s.selected.split(':')[0] === val.split(':')[0]) {
      s.selected = s.selected === val ? null : val
      return c.render()
    }
    val = 'pair'
    act = 'chargeOp'
  }
  if (act === 'chargeOp') {
    const next = counterMove(s.board, val)
    c.last = null
    if (!next) return c.say('Make some space by clearing pairs first.')
    s.past = [...s.past, s.board].slice(-40)
    s.board = next
    s.selected = null
    s.proof = false
    const text = `${next.plus} + ${next.minus ? '(−' + next.minus + ')' : '0'}`
    const msg = val === 'flip' ? 'Every + became a −. Every − became a +.' : ['pair', 'all'].includes(val) ? 'A zero pair leaves the total unchanged.' : ''
    c.sound(msg ? 'collect' : 'click')
    c.edit(`${val}: ${text}`, msg)
    if (val === 'flip') animate($('.charge-board'), [{ transform: 'rotateX(-90deg)' }, { transform: 'rotateX(0)' }], 410)
  }
  if (act === 'proof') { s.proof = !s.proof; c.render() }
  if (act === 'undo' && s.past.length) {
    s.board = s.past.pop()
    s.selected = null
    s.proof = false
    c.edit('Undo change')
  }
  if (act === 'run') {
    const b = s.board
    const sample = reading([b.plus, -b.minus], `${b.plus} + ${b.minus ? '(−' + b.minus + ')' : '0'}`)
    const won = zeroResult(m, b)
    const tips = {
      clear: 'First make equal rows, then take the pairs away.',
      build: 'Look at the number of charges of each colour.',
      flip: 'Make a zero, then turn the whole board around.',
      keep: 'Try adding the same number of both colours.',
      missing: 'Keep the orange row. Add just enough blue to match it.'
    }
    const detail = `${sample.expression} = ${num(sample.value)} · ${b.cancelled} paired · ${b.flips} flips`
    c.submit({ won, input: [b.plus, b.minus, b.cancelled, b.flips], sample, detail,
      message: c.free ? detail : won ? `${m.goal === 'keep' ? 'The total stayed the same!' : 'Zero found!'} ${detail}` : tips[m.goal] })
  }
}
export const zero = {
  init: zInit, render: zRender, action: zAction,
  hints: () => ['Two opposite charges make zero.', 'Pair off one blue and one orange. Which row still has extras?', 'Adding or removing a pair keeps the same total.'],
  views: ['Counters', 'Marks', 'Equation']
}
