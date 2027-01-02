import { arrowResult, factor, factors, num, range, reading, scaleArrow } from './math.js'
import { $, animate, button, esc, go, icon, undoReset } from './ui.js'

const init = () => ({ moves: [] })
const expression = (start, moves) => [num(start), ...moves.map(factor)].join(' × ')
const maxMoves = 8

export function arrowReading(start, moves) {
  const path = scaleArrow(start, moves)
  const terms = [start, ...path.slice(1).map((n, i) => n - path[i])]
  return reading(terms, expression(start, moves))
}
function shape(value) {
  const width = Math.abs(value) * 26
  if (!width) return ''
  const head = Math.min(24, width * .55)
  return `M0 -8H${width - head}V-21L${width} 0 ${width - head} 21V8H0Z`
}
function diagram(c, value) {
  const { m, view } = c
  const simple = view === 1
  const grid = [2, 4, 6, 8, 10, 12].map(r => `<circle r="${r * 26}" stroke="white" opacity=".13" stroke-width="2"/>`).join('')
  const ticks = range(-12, 12).map(n => `<g transform="translate(${n * 26} 0)">
    <path d="M0 -5V7" stroke="#acdcff" stroke-width="2"/>
    ${n % 2 === 0 || n === m.goal || n === value ? `<text y="44" font-size="18" text-anchor="middle" fill="${n === value ? '#8fffee' : n === m.goal ? '#ffe280' : '#e0e8ff'}">${num(n)}</text>` : ''}
  </g>`).join('')
  const shadow = m.goal ? `<path d="${shape(m.goal)}" transform="rotate(${m.goal < 0 ? 180 : 0}) scale(1 1.32)" stroke="#ffe26d" stroke-width="4" stroke-dasharray="7 6" fill="#ffdf5222" stroke-linejoin="round"/>` :
    '<circle r="18" stroke="#ffde7a" stroke-width="4" stroke-dasharray="6 4"/>'
  return `<div class="vector-wrap"><svg class="vector-plane" viewBox="-352 -106 704 212" fill="none" role="img" aria-label="Arrow at ${value}. Shadow at ${m.goal}.">
    <defs><linearGradient id="arrow-color"><stop stop-color="#70b0ff"/><stop offset="1" stop-color="#57ffde"/></linearGradient></defs>
    <g class="vector-camera">
    ${simple ? '' : grid}
    <path d="M-333 0H333M0-110V110" stroke="#a9cfff" stroke-width="2" opacity=".57"/>
    ${ticks}${shadow}
    <g class="arrow-spin" style="transform:rotate(${value < 0 ? 180 : 0}deg)">
      <path class="arrow-shape" d="${shape(value)}" fill="url(#arrow-color)" stroke="#d3fff5" stroke-width="2.5" stroke-linejoin="round"/>
    </g>
    <circle r="8" fill="#fff" stroke="#5888df" stroke-width="3"/>
    </g>
  </svg>
  <div class="vector-key"><span>${icon('MoveHorizontal', 18)} Arrow ${num(value)}</span>
  <span>${icon('Target', 18)} Shadow ${num(m.goal)}</span></div></div>`
}
function render(c) {
  const { m, s } = c
  const path = scaleArrow(m.start, s.moves), value = path.at(-1)
  const equation = expression(m.start, s.moves)
  const detail = `<div class="formula">${esc(equation)}${s.moves.length ? ' = ' + num(value) : ''}</div>`
  const keys = factors.map(n => button('multiply', '× ' + factor(n), `tile factor ${n > 0 ? 'plus' : n < 0 ? 'minus' : 'violet'}`,
    { value: n, off: s.moves.length >= maxMoves, label: `Multiply by ${n}` })).join('')
  const stage = c.view === 2 ? `<div class="symbol-field">${detail}<span class="symbol-goal">Target ${num(m.goal)}</span></div>` : diagram(c, value)
  const moves = s.moves.map((f, i) => `<span>${num(path[i])} × ${factor(f)} = ${num(path[i + 1])}</span>`)
  return {
    prompt: c.free ? 'Build a machine of turns and stretches.' : m.task, stage,
    deck: `<div class="flex">${c.view === 2 ? '<b>Choose a multiplier</b>' : detail}${undoReset(s.moves.length)}</div>
      <div class="controls factors">${keys}${go(c.free ? 'Record' : 'Check', !s.moves.length, 'run', 'Check')}</div>`,
    guide: s.moves.length >= maxMoves ? 'Eight moves on the machine. Check, undo or reset.' : 'Tap a multiplier to change the arrow.',
    trail: moves.length > 1 ? `<div class="strip"><div class="flex left"><h3>My machine</h3>
      ${moves.map(v => `<span class="tag">${v}</span>`).join('')}</div></div>` : ''
  }
}
async function multiply(c, f) {
  const { s, m } = c
  if (s.moves.length >= maxMoves || !factors.includes(f)) return
  const path = scaleArrow(m.start, [...s.moves, f])
  c.last = null
  if (!path) return c.say(f === .5 ? 'This ruler uses whole numbers. Try halving an even length.' : 'The ruler ends at 12 on each side. Try a shorter arrow.')
  const before = path.at(-2), after = path.at(-1)
  c.busy = true
  c.flash = f < 0 ? 'Turn half a circle.' : f === 0 ? 'Shrink to the centre.' : 'Keep the direction. Change the length.'
  c.render()
  c.sound(f < 0 ? 'left' : 'right')
  const rotation = before < 0 ? 180 : 0
  const spin = $('.arrow-spin')
  if (spin && before && f < 0) {
    // Zoom the entire ruler, including the target. A long arrow then stays
    // in view throughout the turn without changing length relative to the grid.
    const camera = $('.vector-camera')
    const zoom = Math.min(1, 94 / (Math.abs(before) * 26))
    if (zoom < 1) {
      await animate(camera, [{ transform: 'scale(1)' }, { transform: `scale(${zoom})` }], 180)
      if (!c.active()) return
      camera.style.transform = `scale(${zoom})`
    }
    await animate(spin, [{ transform: `rotate(${rotation}deg)` }, { transform: `rotate(${rotation + 180}deg)` }], 520)
    if (!c.active()) return
    spin.style.transform = `rotate(${rotation + 180}deg)`
    if (zoom < 1) {
      await animate(camera, [{ transform: `scale(${zoom})` }, { transform: 'scale(1)' }], 180)
      if (!c.active()) return
      camera.style.transform = ''
    }
  }
  if (spin && before && Math.abs(f) !== 1) {
    const caption = $('.caption>span')
    if (caption && f < 0) caption.textContent = `Now multiply the length by ${Math.abs(f)}.`
    await animate($('.arrow-shape'), [{ transform: 'scaleX(1)' }, { transform: `scaleX(${Math.abs(f)})` }], 400)
    if (!c.active()) return
  }
  c.busy = false
  s.moves.push(f)
  const message = !after ? 'At zero there is no direction. Undo to get the arrow back.' :
    `${f < 0 ? 'Half turn. ' : 'Same direction. '}Length ${Math.abs(before)} to ${Math.abs(after)}.`
  c.edit('Multiply by ' + f, message)
}
function action(c, act, val) {
  const { s, m } = c
  if (act === 'multiply') return multiply(c, +val)
  if (act === 'undo' && s.moves.length) { s.moves.pop(); c.edit('Undo turn') }
  if (act === 'run' && s.moves.length) {
    const path = scaleArrow(m.start, s.moves)
    const end = path.at(-1), won = arrowResult(m, s.moves)
    const sample = arrowReading(m.start, s.moves)
    const detail = `${sample.expression} = ${num(end)}`
    const message = c.free ? detail : won ? `A perfect fit! ${detail}` :
      end === m.goal ? 'Right place. Check how many turns the machine asks for.' :
        !end ? 'Zero stays at the centre. Undo to try a new move.' :
          Math.abs(end) === Math.abs(m.goal) ? 'The length matches. Look at the direction.' :
            'Compare the tip of your arrow with the dotted tip.'
    c.submit({ input: s.moves, sample, path, won, reason: end === -m.goal && end ? 'turns' : 'length', detail, message })
  }
}
const hints = ({ m }) => [
  'Check the direction first, then the length.',
  m.goal === 0 ? 'Which multiplier makes a length disappear?' : 'A negative multiplier turns an arrow halfway around.',
  m.rule === 'double' ? 'Use two turns without stretching.' : 'Try × (−1) to change direction without changing length.'
]
export const geometry = { init, render, action, hints, views: ['Turning arrow', 'Ruler', 'Equation'] }
