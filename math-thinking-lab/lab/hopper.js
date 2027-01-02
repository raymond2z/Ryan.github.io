import { commands, num, signed, route, solutions } from './math.js'
import { hopperPrompt } from './challenges.js'
import { pathsFor } from './evidence.js'
import { relayCode } from './bridges.js'
import { $, art, button, esc, go, icon, named, reducedMotion, sleep, tool, undoReset } from './ui.js'

function init() {
  return { input: [], selected: -1, cursor: 0, played: false, preview: false, ghost: false, prediction: null }
}
const previous = c => c.past().findLast(r => r.path && (!c.s.played || r.signature !== JSON.stringify(c.s.input)))
const full = c => c.s.input.length === c.m.hops
const ready = c => full(c) || ((c.m.max || c.free) && c.s.input.length > 0)
const pct = n => n + '%'

function routeRange(c, run, ghost) {
  const { m, s } = c
  const fixed = [0, 10, m.start, m.goal, m.key, m.wall, m.portal, m.portal != null ? m.portal + m.boost : null]
  const lo = Math.min(...fixed.filter(Number.isInteger)), hi = Math.max(...fixed.filter(Number.isInteger))
  const points = [...(s.preview || s.played || s.cursor || c.busy ? run.path : []), ...(ghost || []), s.prediction].filter(Number.isInteger)
  const min = Math.min(lo, ...points), max = Math.max(hi, ...points)
  const x = n => 100 * (n - min) / (max - min)
  return { min, max, x }
}

function trace(path, x, { ghost = false, forecast = false } = {}) {
  if (!path || path.length < 2) return ''
  const segments = path.slice(1).map((n, i) => {
    const a = x(path[i]) * 10, b = x(n) * 10
    const h = (ghost ? 100 : 52) + Math.min(55, Math.abs(b - a) / 4) + (i % 2) * 20
    const arrow = b > a ? 1 : -1
    return `<g data-hop="${i}" class="${b < a ? 'back' : 'forward'}">
      <path class="arc" d="M${a} 176 Q${(a + b) / 2} ${176 - 2 * h} ${b} 176"/>
      <path class="direction" d="M-7 -6 6 0 -7 6" transform="translate(${(a + b) / 2} ${176 - h}) scale(${arrow} 1)"/>
    </g>`
  }).join('')
  return `<svg class="trace ${ghost ? 'shadow-path' : forecast ? 'forecast' : 'flown'}" aria-hidden="true" viewBox="0 0 1000 180" preserveAspectRatio="none">${segments}</svg>`
}

function landscape(c) {
  const { m, s, view } = c
  const run = route(m, s.input)
  const shadow = s.ghost && previous(c)?.path
  const { min, max, x } = routeRange(c, run, shadow)
  const at = run.path[s.cursor] ?? m.start
  const won = !c.free && s.played && run.won && s.cursor === run.steps.length
  const projected = s.preview && !s.played && !s.cursor
  const current = projected ? run.path : run.path.slice(0, s.cursor + 1)
  const dots = []
  for (let n = min; n <= max; n++) {
    const tags = [n === m.goal && 'goal', n === m.start && 'start', n === at && 'here', n === s.prediction && 'marked',
      (n === m.key || n === m.portal || n === m.wall) && 'has-item'].filter(Boolean).join(' ')
    const info = [n === m.goal && 'star', n === m.start && 'start', n === at && 'Pip', n === m.key && 'key',
      n === m.wall && 'rock', n === m.portal && 'portal'].filter(Boolean).join(', ')
    const step = Math.ceil((max - min) / 12)
    const near = [m.start, m.goal, at, m.wall, m.key, m.portal, s.prediction].some(k =>
      k != null && Math.abs(k - n) < step)
    const hide = max - min > 12 && !tags && (near || n % step)
    const canFlag = !s.played && !s.preview && !s.cursor
    dots.push(`<button type="button" style="left:${pct(x(n))};--interval:${100 / (max - min)}%" class="tick ${tags} ${hide ? 'minor' : ''}" data-act="predict" data-val="${n}" ${named(`${n}${info ? ', ' + info : ''}${canFlag ? '. Mark a prediction' : ''}`)} aria-pressed="${n === s.prediction}" ${canFlag ? '' : 'disabled'}>
      <span class="pad"></span><span class="digit">${num(n)}</span>
      ${s.prediction === n ? `<span class="mark-flag">${icon('Flag', 18)}</span>` : ''}
    </button>`)
  }
  const item = (position, name, glyph, picked) => position == null ? '' :
    `<span class="obstacle ${name} ${picked ? 'collected' : ''}" style="left:${pct(x(position))}">${icon(glyph, 30)}</span>`
  const device = m.flip ? ['FlipHorizontal2', 'Flip every hop'] : m.repeat ? ['Repeat2', 'Whole box × 2'] :
    m.portal != null ? ['Orbit', 'Lift ' + signed(m.boost)] : m.max ? ['Zap', `Up to ${m.hops} hops`] : null
  const flag = device ? `<div class="device">${icon(device[0], 17)} ${device[1]}</div>` : ''
  if (view === 2 && !c.busy) {
    return `<div class="symbol-field"><div class="symbol-goal">${art('star')} Goal ${num(m.goal)}</div>
      <div class="formula">${esc(s.input.length ? run.sample.expression : num(m.start) + ' …')}
      = ${projected || s.played ? num(run.end) : '?'}</div>
      <div class="stage-sub">${s.played || projected ? esc(current.map(num).join('  →  ')) : 'Build the route in your head.'}</div>
    </div>`
  }
  const ghostHint = shadow ? `<span class="shadow-label">${icon('Ghost', 16)} ${shadow.map(num).join(' · ')}</span>` : ''
  return `<div class="hopper-field ${view === 1 ? 'line-only' : ''}">${flag}${ghostHint}
    <div class="track ${max - min > 12 ? 'dense' : ''}" data-min="${min}" data-max="${max}">
      <div class="rail"></div>
      ${trace(shadow, x, { ghost: true })}
      ${s.played && s.hideTrail ? '' : trace(current, x, { forecast: projected })}
      ${dots.join('')}
      ${item(m.key, 'key', 'KeyRound', run.path.slice(1, s.cursor + 1).includes(m.key))}
      ${item(m.wall, 'rock', 'Gem', false)}
      ${item(m.portal, 'portal', 'Orbit', run.path.slice(1, s.cursor + 1).includes(m.portal))}
      <div class="prize ${at === m.goal ? 'caught' : ''}" style="left:${pct(x(m.goal))}">
        <i></i>${art('star')}<i></i>
      </div>
      ${projected && s.input.length ? `<span style="left:${pct(x(run.end))}" class="preview-dot">${num(run.end)}</span>` : ''}
      <div class="pip" role="img" aria-label="Pip at ${at}" style="left:${pct(x(at))}">${art('pip')}<span></span></div>
      ${won ? '<div class="confetti" aria-hidden="true" style="left:' + pct(x(m.goal)) + '">' + Array.from({ length: 12 }, (_, i) => `<i style="--i:${i}"></i>`).join('') + '</div>' : ''}
    </div>
  </div>`
}

function equation(c) {
  const { m, s } = c
  const run = route(m, s.input)
  const visible = s.played || s.preview || s.cursor === run.steps.length
  const lift = run.steps.find(step => step.kind === 'portal')
  const slotCount = s.played && (c.free || m.max) ? s.input.length : m.hops
  const slots = Array.from({ length: slotCount }, (_, i) => {
    const n = s.input[i]
    return button('slot', n == null ? '<span class="dots">···</span>' : (m.flip && i === 0 ? num(n) : signed(n)),
      `slot ${n ? n > 0 ? 'filled pos' : 'filled neg' : ''} ${i === s.selected ? 'selected' : ''}`,
      { label: n ? `Hop ${i + 1}, ${signed(n)}. Change hop` : `Hop ${i + 1}, empty`, value: i, active: i === s.selected,
        attrs: `data-slot="${i}"${n ? ' draggable="true"' : ''}` }) +
      (visible && lift?.i === i ? `<span class="purple" aria-label="Lift ${signed(m.boost)}">${signed(m.boost)}</span>` : '')
  }).join('')
  const end = visible && slotCount === s.input.length && s.input.length ? num(run.end) : '?'
  const group = m.flip ? '− (' : m.repeat ? '+ 2 × (' : ''
  return `<div class="equation route-input ${m.hops > 2 ? 'many' : ''}" role="group" aria-label="Your route">
    <span>${num(m.start)}</span>${group ? `<span class="purple">${group}</span>` : ''}
    ${slots}${group ? '<span class="purple">)</span>' : ''}
    <span class="equals">=</span><span class="${end === '?' ? 'unknown' : 'result'}">${end}</span>
  </div>`
}

function controls(c) {
  const { m, s } = c
  const keys = commands(m).map(n => button('hop',
    (n < 0 ? icon('ArrowLeft', 24) : '') + `<span>${signed(n)}</span>` + (n > 0 ? icon('ArrowRight', 24) : ''),
    `tile hop-tile ${n < 0 ? 'minus' : 'plus'}`,
    { value: n, label: `${n < 0 ? 'Left' : 'Right'} ${Math.abs(n)} (${signed(n)})`, attrs: 'draggable="true" data-tile' })).join('')
  const action = c.busy ? go(s.paused ? 'Play' : 'Pause', false, 'pause', s.paused ? 'Play' : 'Pause') :
    go(s.played ? 'Replay' : 'Go!', !ready(c), 'run', s.played ? 'RotateCcw' : 'Play')
  const showing = s.played ? !s.hideTrail : s.preview
  const pathButton = tool('preview', showing ? 'EyeOff' : 'Eye', showing ? 'Hide path' : 'Show path',
    { cls: 'preview-btn', active: showing })
  const expanded = m.flip || m.repeat || m.hops > 2 || m.portal != null
  const source = m.reference ? `<div class="flex rebuild">${icon(m.source === 'balance' ? 'Scale' : 'ArrowLeftRight', 18)}
    <span>Match this value</span><span class="math">${esc(m.reference.expression)}</span></div>` : ''
  return `${source}<div class="deck-row ${expanded ? 'big' : ''}">
    <div class="deck-left">${pathButton}</div>${equation(c)}
    <div class="deck-right">${undoReset(s.input.length, s.input.length || s.prediction != null)}</div>
  </div>
  <div class="controls command-bar"><div class="hop-keys">${keys}</div>${action}</div>`
}

function playback(c) {
  const { s, m } = c
  const run = route(m, s.input)
  const step = run.steps[s.cursor - 1]
  if (!s.input.length) return ''
  const explanation = step ? `${num(step.from)} ${signed(step.amount)} = ${num(step.to)}` :
    `Start at ${num(m.start)}`
  return `<div class="playback">
    ${tool('backStep', 'StepBack', 'Back one step', { compact: true, off: !s.cursor, cls: 'soft' })}
    <span class="step-text">${explanation}${step?.kind === 'portal' ? ' · Lift' : step?.kind === 'repeat' ? ' · Repeat' : ''}</span>
    ${tool('step', 'StepForward', 'Next step', { compact: true, off: s.cursor >= run.steps.length, cls: 'soft' })}
  </div>`
}

function guidance(c) {
  const { s, m } = c
  const n = m.hops - s.input.length
  if (s.selected >= 0) return `Pick a new arrow for hop ${s.selected + 1}.`
  if (s.preview && !s.input.length) return 'Tap an arrow to see where it takes you.'
  if (c.busy) return s.paused ? 'Paused. Press Play to keep hopping.' : 'Watch Pip follow your route.'
  if (s.played) return 'Change one hop or replay your route.'
  if (s.prediction != null) return `Your flag is at ${num(s.prediction)}. Try your route.`
  if (m.portal != null && s.input.length) return 'The lift adds its own move after you land.'
  if (ready(c)) return 'Press Go! Tap a number to mark a guess, or a hop to change it.'
  if (s.input.length) return `Choose ${n} more hop${n === 1 ? '' : 's'}.`
  return 'Tap the arrows to build your route.'
}

function render(c) {
  const { s, m } = c
  const past = previous(c)
  const showStep = s.cursor || s.played || c.busy || (c.free && s.input.length)
  return {
    prompt: c.free ? 'Try a route. What changes when you flip it?' : hopperPrompt(m),
    stage: landscape(c), deck: controls(c), guide: guidance(c),
    extra: (showStep ? playback(c) : '') + (past ? tool('ghost', 'Ghost', s.ghost ? 'Hide shadow' : 'Last route', { active: s.ghost, cls: 'soft' }) : ''),
    trail: routeShelf(c)
  }
}

function routeShelf(c) {
  const solved = pathsFor(c.book.data.runs, c.id, !c.free)
  if (!solved.length) return ''
  const cards = solved.slice(0, 5).map((r, i) => button('load', esc(r.sample.expression), 'soft saved-path', {
    value: i, label: `Try ${r.sample.expression}`
  })).join('')
  const expression = solved[0].sample
  const partner = solved.slice(1).find(r => r.sample.value === expression.value)
  const relay = partner ? relayCode(partner.sample, expression) || relayCode(expression, partner.sample) : ''
  return `<div class="strip stack compact">
    <div class="split"><h3>${c.free ? 'My experiments' : 'My routes'} <span class="tag">${solved.length}</span></h3>
    <div class="flex">
      ${solved.length > 1 ? tool('race', 'ArrowLeftRight', 'Compare routes', { cls: 'soft' }) : ''}
      ${relay ? tool('relay', 'Puzzle', 'Pass the puzzle', { cls: 'primary', value: relay }) : ''}
      ${!c.last?.won && expression.value >= 0 && expression.value <= 60 ? tool('balanceRoute', 'Scale', 'Try on the scale', { cls: 'soft' }) : ''}
    </div></div><div class="flex left">${cards}</div>
  </div>`
}

function resultText(m, r, s) {
  const detail = `${r.sample.expression} = ${num(r.end)}`
  if (m.max && r.won) {
    const shorter = solutions({ ...m, hops: s.input.length - 1 }, 1).length
    return shorter ? `Star caught in ${s.input.length} hops! Can you use fewer?` : `A shortest route! ${detail}`
  }
  if (r.won) return `Star caught!  ${detail}`
  const notes = {
    wall: `A rock blocks that route at ${m.wall}. Try another stop.`,
    key: `Pip needs the key at ${m.key} before the star.`,
    portal: `Land on the lift at ${m.portal} first.`,
    early: 'You touched the star, then hopped away. Try finishing there.',
    flip: 'The gate turned every arrow around. Try changing direction.'
  }
  return notes[r.reason] || `Pip reached ${num(r.end)}. The star is to the ${r.end < m.goal ? 'right' : 'left'}.`
}

async function play(c) {
  const { m, s } = c
  if (!ready(c)) return
  const run = route(m, s.input)
  const replay = s.played
  s.cursor = 0
  s.played = false
  s.hideTrail = false
  s.paused = false
  s.selected = -1
  c.busy = true
  c.render()
  for (const step of run.steps) {
    if (!c.active()) return
    while (s.paused && c.active()) await sleep(70)
    if (!c.active()) return
    const bot = $('.pip'), track = $('.track')
    const distance = (+track.dataset.max - +track.dataset.min)
    const x = n => pct((n - +track.dataset.min) / distance * 100)
    const height = Math.min(track.clientWidth * .11, 73) + 5 * Math.abs(step.amount)
    c.sound(step.kind === 'portal' ? 'collect' : 'hop')
    if (bot.animate && !reducedMotion()) {
      s.motion = bot.animate([0, .125, .25, .375, .5, .625, .75, .875, 1].map(t => ({
        left: x(step.from + step.amount * t),
        transform: `translate(-50%, ${-4 * height * t * (1 - t)}px) rotate(${(step.kind === 'portal' ? 360 * t : Math.sign(step.amount) * 13 * Math.sin(2 * Math.PI * t))}deg)`
      })), { duration: 490 + 55 * Math.min(Math.abs(step.amount), 4), easing: 'ease-in-out', fill: 'forwards' })
      await s.motion.finished.catch(() => {})
      s.motion = null
    }
    if (!c.active()) return
    s.cursor++
    c.render()
    await sleep(150)
  }
  if (!c.active()) return
  c.busy = false
  s.played = true
  if (replay) { c.render(); return }
  let message = c.free ? `${run.sample.expression} = ${num(run.end)}. Try changing one arrow.` : resultText(m, run, s)
  if (!c.free && run.won && !m.max && run.end >= 0 && run.end <= 60) {
    const ways = new Set(pathsFor(c.book.data.runs, c.id).map(r => r.sample.expression))
    if (ways.size && !ways.has(run.sample.expression)) {
      message = `${ways.size + 1} ways to reach ${num(run.end)}! Can you make them balance?`
    }
  }
  if (s.prediction != null) message += ` Flag ${num(s.prediction)} · landed at ${num(run.end)}.`
  c.submit({ input: s.input, sample: run.sample, path: run.path, won: run.won, reason: run.reason, target: m.goal,
    prediction: s.prediction, detail: run.path.map(num).join(' → '), message })
}

function setHop(c, n, index = -1) {
  const { m, s } = c
  if (!commands(m).includes(n)) return
  const wasFull = full(c)
  const i = index >= 0 ? index : s.selected >= 0 ? s.selected : wasFull ? m.hops - 1 : s.input.length
  const at = Math.min(i, s.input.length)
  const old = s.input[at]
  s.input[at] = n
  c.sound(n < 0 ? 'left' : 'right')
  clearFlight(c, `Hop ${at + 1}: ${old ? signed(old) + ' to ' : ''}${signed(n)}`)
}
function clearFlight(c, edit) {
  Object.assign(c.s, { cursor: 0, played: false, selected: -1 })
  if (c.s.preview) c.tool('preview')
  if (c.s.ghost) c.tool('shadow')
  c.edit(edit)
}

function action(c, act, val) {
  const { s, m } = c, n = Number(val)
  if (act === 'pause') {
    s.paused = !s.paused
    if (s.motion && s.paused) s.motion.pause()
    else if (s.motion) s.motion.play()
    const b = $('[data-act="pause"]')
    if (b) b.innerHTML = icon(s.paused ? 'Play' : 'Pause', 23) + (s.paused ? 'Play' : 'Pause')
    return
  }
  if (act === 'hop') return setHop(c, n)
  if (act === 'drop') {
    const [slot, move, from] = val.split(':').map(Number)
    if (from >= 0 && slot < s.input.length) {
      const swap = s.input[slot]
      s.input[slot] = s.input[from]
      s.input[from] = swap
      return clearFlight(c, `Swap hops ${from + 1} and ${slot + 1}`)
    }
    if (from < 0) return setHop(c, move, slot)
    return
  }
  if (act === 'slot') {
    s.selected = s.selected === n ? -1 : Math.min(n, s.input.length)
    c.render()
  }
  if (act === 'run') return play(c)
  if (act === 'undo') {
    s.input.pop()
    clearFlight(c, 'Undo hop')
  }
  if (act === 'preview') {
    if (s.played) {
      s.hideTrail = !s.hideTrail
      return c.render()
    }
    s.preview = !s.preview
    if (s.preview) c.tool('preview')
    c.render()
  }
  if (act === 'predict') {
    if (s.played || s.preview || s.cursor) return
    s.prediction = s.prediction === n ? null : n
    c.tool('prediction')
    c.render()
  }
  if (act === 'step' || act === 'backStep') {
    const run = route(m, s.input)
    s.cursor = Math.max(0, Math.min(run.steps.length, s.cursor + (act === 'step' ? 1 : -1)))
    if (!s.played) c.tool('preview')
    c.render()
  }
  if (act === 'ghost') {
    s.ghost = !s.ghost
    if (s.ghost) c.tool('shadow')
    c.render()
  }
  const known = pathsFor(c.book.data.runs, c.id, !c.free)
  if (act === 'relay') return c.relay(val)
  if (act === 'load' && known[n]) {
    s.input = [...known[n].input]
    c.tool('solution')
    clearFlight(c, 'Reused a route')
  }
  if (act === 'race' && known.length > 1) c.compare(known[1].sample, known[0].sample)
  if (act === 'balanceRoute' && known.length) {
    const sample = c.last?.won ? c.last.sample : known[0].sample
    const peer = known.find(r => r.sample.value === sample.value && r.sample.expression !== sample.expression)
    c.weigh(peer?.sample || sample, peer ? sample : null)
  }
}

function hints(c) {
  const m = c.m
  const hint = m.key != null ? `Where must you land before reaching ${m.goal}? Plan a stop at ${m.key}.` :
    m.wall != null ? `Keep every stop on the same side of ${m.wall} as Pip.` :
    m.flip ? 'Imagine turning every arrow around before Pip hops.' :
    m.repeat ? 'The whole box runs twice. How far should the first run take you?' :
    m.portal != null ? `How far is the lift from ${m.start}? The lift moves Pip again for free.` :
    `Point from ${num(m.start)} to ${num(m.goal)}. Which way should Pip travel overall?`
  const first = solutions(m, 1)[0]
  return [hint, 'Tap a number to plant your flag. Show the path and check the first landing.',
    first && m.hops > 1 ? `Try ${signed(first[0])} in the first box. Now plan the rest.` : 'Count the spaces, starting just after Pip’s feet.']
}
export const hopper = { init, render, action, hints }
