import { worlds, missions, editors, defaultParams, customMission, describe, nextSimilar, parseCode, linkCode, missionLink } from './challenges.js'
import { openBook, startingView, byMission, helped } from './evidence.js'
import { canWeigh, solutions } from './math.js'
import { $, button, icon, tool, esc, sky, select, worldIcon, hintButton, defaultViews, playTone, speak } from './ui.js'
import { hopper } from './hopper.js'
import { balance } from './balance.js'
import { bridgeScale, bridgeLine, fitsLine } from './bridges.js'
import { xray, zero } from './workshop.js'
import { geometry } from './geometry.js'
import { reverse, debug } from './inquiry.js'
import { openNotebook, openTeacher, compare, modalAction } from './notebook.js'

const labs = { hopper, balance, xray, zero, geometry, reverse, debug }
const book = openBook()
const params = Object.fromEntries(Object.keys(worlds).map(w => [w, defaultParams(w)]))
const memory = new Map()
const indices = {}
let current, toastTimer, drag, serial = 0
let mode = 'adventure'
const dialog = $('#dialog')
const sound = id => playTone(id, book.data.sound)

function notify(text) {
  const t = $('#toast')
  t.textContent = text
  t.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { t.hidden = true }, 2600)
}

function show(title, glyph, html, size = '') {
  const keep = dialog.open && $('#dialog-title')?.textContent === title
  const prev = keep ? dialog.scrollTop : 0
  const focus = dialog.contains(document.activeElement) && document.activeElement.dataset
  dialog.className = size
  $('#panel').innerHTML = `<div class="row dialog-head"><h2 id="dialog-title">${icon(glyph, 26)}${esc(title)}</h2>
    ${tool('close', 'X', 'Close', { compact: true, cls: 'round soft' })}</div>
    <div class="dialog-body stack">${html}</div>`
  if (!dialog.open) dialog.showModal()
  else {
    const target = keep && focus && (focus.act || focus.change) && [...dialog.querySelectorAll('button, select')].find(el =>
      !el.disabled && ['act', 'val', 'change', 'key'].every(k => el.dataset[k] === focus[k]))
    ;(target || $('#dialog [data-act="close"]')).focus({ preventScroll: true })
  }
  dialog.scrollTop = prev
}
const close = () => { if (dialog.open) dialog.close() }

function utilities() {
  $('#utilities').innerHTML = tool('book', 'BookOpen', 'Discovery Book', { size: 22 }) +
    tool('teacher', 'GraduationCap', 'Teacher notes', { size: 23 }) +
    tool('sound', book.data.sound ? 'Volume2' : 'VolumeX', book.data.sound ? 'Mute sounds' : 'Turn sounds on',
      { cls: 'sound', compact: true, size: 21, active: book.data.sound })
}
function navigation(world) {
  const tabs = ['hopper', 'balance'].map(key => button('world', worldIcon(key) + worlds[key].name, 'world',
    { value: key, active: world === key })).join('')
  const more = !['hopper', 'balance'].includes(world)
  const grid = '<span class="quad" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'
  const moreBtn = button('worlds', (more ? worldIcon(world) + worlds[world].name : grid + 'More labs') + icon('ChevronDown', 17),
    'world more', { active: more, label: more ? worlds[world].name + ', choose a lab' : 'More labs', attrs: 'aria-haspopup="dialog"' })
  const modes = [['adventure', 'Map', 'Adventure'], ['explore', 'Compass', 'Explore'], ['create', 'PencilRuler', 'Create']]
    .map(([key, glyph, label]) => tool('mode', glyph, label, { value: key, cls: 'seg', size: 18, active: key === mode })).join('')
  $('#navigation').innerHTML = `<div class="nav-row"><nav class="worlds" aria-label="Math labs">${tabs}${moreBtn}</nav>
    <div class="segments modes" role="group" aria-label="How to play">${modes}</div></div>`
}

function allWorlds() {
  const cards = Object.entries(worlds).map(([key, w]) => button('world',
    `${worldIcon(key)}<span><b>${w.name}</b><small>${w.intro}</small></span>`, 'lab-card', { value: key, active: key === current.world })).join('')
  show('Choose a lab', 'Shapes', `<div class="card-list">${cards}
    ${button('compare', `<span class="world-icon lilac">${icon('ArrowLeftRight', 25)}</span><span><b>Compare</b><small>Put two ideas side by side.</small></span>`, 'lab-card')}</div>`)
}

function missionPicker(c) {
  const list = missions[c.world].map((m, i) => {
    const found = book.data.discoveries[c.world + '-' + i]
    return button('mission', `<span class="badge ${found ? 'solved' : ''}">${found ? icon('Check', 19) : i + 1}</span>
      <span><b>${esc(m.title)}</b><small>${esc(m.skill)}</small></span>`, 'mission',
    { value: i, active: c.index === i && c.mode === 'adventure', label: `${i + 1}. ${m.title}${found ? ', explored' : ''}` })
  }).join('')
  const copy = c.mode === 'adventure' ? tool('copyCode', 'Link2', 'Copy link to mission ' + (c.index + 1),
    { cls: 'soft', value: `#lab/${c.world}/${c.index + 1}` }) : ''
  show(worlds[c.world].name + ' missions', 'Map', `<div class="split"><p class="muted">Choose any mission.</p>${copy}</div>
    <div class="copied" role="status"></div><div class="mission-list">${list}</div>`)
}

function editParams(world, create = false) {
  const p = params[world]
  const fields = editors[world].map(([label, values, , names], i) => {
    if (world === 'hopper' && i === 4 && ![2, 3].includes(p[3])) return ''
    return select('config', label, values, p[i], i, names)
  }).join('')
  const config = `<div class="flex">${fields}</div>`
  if (create) return `<div class="config">${config}</div>`
  return `<div class="config">${config}${tool('random', 'Dices', 'Surprise me', { cls: 'soft' })}</div>`
}

function createPanel(c) {
  const w = c.world, p = params[w], m = customMission(w, p), preview = customMission(w, p, true)
  const intro = w === 'debug' ? 'Choose a claim for a friend to investigate.' : 'Build a puzzle. Trade places with a friend to play it.'
  const details = w === 'hopper' ? 'Try moving the star, changing the number of hops or removing the device.' :
    w === 'geometry' ? 'Try a shadow you can reach by flipping, halving, doubling or tripling.' :
      w === 'balance' ? 'The pans are already level. Change a weight to make a puzzle.' : 'Place a few charges first.'
  const saved = m && book.data.puzzles.includes(linkCode(w, p))
  $('#game').innerHTML = `<div class="board make">
    <h2>Make a ${worlds[w].name} challenge</h2><p class="muted">${intro}</p>${editParams(w, true)}
    <div class="stamp">${worldIcon(w)}<h3>${worlds[w].name}</h3><div class="formula">${esc(describe(w, preview))}</div>
    <p>${m ? 'Ready to play' : esc(details)}</p></div>
    <div class="flex">
      ${tool('random', 'Shuffle', 'Mix it up', { cls: 'soft' })}
      ${tool('makeSave', saved ? 'Check' : 'BookOpen', saved ? 'Saved to book' : 'Save to book', { cls: 'soft', off: !m || saved })}
      ${tool('sharePuzzle', 'Link2', 'Copy link', { cls: 'soft', off: !m })}
      ${tool('testPuzzle', 'Play', 'Play challenge', { cls: 'primary', off: !m })}
    </div><p class="subtle">The link contains only the puzzle settings. No notes or player records are shared.</p></div>`
  $('#trail').replaceChildren()
}

function resultBar(c) {
  const r = c.last
  if (!r || c.busy) return ''
  const win = r.won && !c.free
  const options = []
  if (win && (c.world === 'hopper' || c.world === 'balance')) {
    if (c.world === 'hopper' && canWeigh(r.sample)) {
      options.push(tool('balanceRoute', 'Scale', 'Balance it', { cls: 'soft' }))
    }
    if (c.world === 'balance' && fitsLine(r.sample)) options.push(tool('toLine', 'Route', 'Build on the line', { cls: 'soft' }))
  }
  if (win || c.free) {
    if (c.world === 'xray' && r.other && canWeigh(r.sample)) options.push(tool('weighRewrite', 'Scale', 'Balance it', { cls: 'soft' }))
    if (!r.transfer && r.other && c.world !== 'balance') options.push(tool('compareLatest', 'ArrowLeftRight', 'Compare', { cls: 'soft' }))
    if (r.sample) options.push(tool('saveNote', 'PencilLine', 'My idea', { cls: 'soft' }))
    if (c.world === 'hopper' && win && solutions(c.m, 2).length > 1) options.push(tool('retry', 'Shuffle', 'Another way', { cls: 'soft' }))
    if (win && c.mode === 'adventure') {
      const near = (helped(r) || r.carried) && missions[c.world][nextSimilar(c.world, c.index)]?.skill === c.m.skill
      options.push(tool(near ? 'similar' : 'next', 'Sparkles', near ? 'Try a similar one' : 'Next mission', { cls: 'success' }))
    } else if (win) options.push(tool('return', 'Map', 'Back to play', { cls: 'success' }))
  }
  if (r.transfer && win) options.push(tool('compareLatest', 'ArrowLeftRight', 'Compare', { cls: 'soft' }))
  return `<div class="result-panel ${win ? 'won' : ''}"><div class="result-text">${icon(win ? 'Sparkles' : 'FlaskConical', 22)}
    <p>${esc(r.message)}</p></div>${options.length ? `<div class="flex">${options.join('')}</div>` : ''}</div>`
}

function stageHead(c, prompt) {
  let label = `Mission ${c.index + 1}`
  if (c.mode === 'explore') label = 'Free play'
  if (c.mode === 'puzzle') label = 'Challenge'
  if (c.mode === 'bridge') label = 'My puzzle'
  const title = esc(prompt).replace(/(\d+ hops?!|[+−]?\d+[.!]$)/, '<strong>$1</strong>')
  return `<div class="stage-head">
    ${tool('missions', 'Map', label, { cls: 'glass chip', size: 18, label: label + ', choose a mission', attrs: 'aria-haspopup="dialog"' }).replace('</button>', icon('ChevronDown', 16) + '</button>')}
    <div class="stage-title"><h2 class="${prompt.length > 38 ? 'long' : ''}">${title}</h2>
      ${window.speechSynthesis ? tool('listen', 'Volume2', 'Read the mission aloud', { compact: true, cls: 'listen', size: 21 }) : ''}
    </div>
    <div class="stage-actions">${tool('views', ['Image', 'Ruler', 'SquareFunction'][c.view], 'Change view', { compact: true, cls: 'round glass', attrs: 'aria-haspopup="dialog"' })}
    ${tool('next', 'SkipForward', 'Next mission', { compact: true, cls: 'round glass', size: 19 })}</div></div>`
}

function viewPicker(c) {
  const labels = c.lab.views || defaultViews
  const copy = ['Use the full model and all its details.', 'Keep just the main marks and shapes.', 'Use the maths without the picture.']
  const cards = labels.map((label, i) => button('view', icon(['Image', 'Ruler', 'SquareFunction'][i], 24) +
    `<span><b>${esc(label)}</b><small>${copy[i]}</small></span>`, 'lab-card', { active: c.view === i, value: i })).join('')
  show('Choose a view', 'Eye', `<div class="stack">${cards}</div><p class="subtle">Sometimes the next mission starts with fewer clues. You can bring the picture back at any time.</p>`, 'narrow')
}

function help(c) {
  if (!c.tip) return ''
  const hints = c.lab.hints(c)
  return `<div class="help" role="status">${icon('Lightbulb', 22)}<p>${esc(hints[Math.min(c.tip, hints.length) - 1])}</p>
    ${c.tip < hints.length ? button('hint', 'One more', 'plain') : c.view ? button('restorePicture', 'Show picture', 'plain') : ''}
    ${tool('hideHint', 'X', 'Hide hint', { compact: true, cls: 'tip-close' })}</div>`
}

function render(c) {
  if (!c.active()) return
  const focused = document.activeElement
  const { act, val, change, key } = focused?.dataset || {}
  const retain = $('#game').contains(focused)
  if (mode === 'create') createPanel(c)
  else {
    const v = c.lab.render(c)
    c.prompt = v.prompt
    const tip = !c.tip && !c.last?.won && !c.busy && !c.free
    const guidance = c.flash || v.guide || ''
    const info = !c.flash && ((c.last && !c.busy) || c.tip) ? '' : `<span>${esc(guidance)}</span>`
    const offer = c.misses >= 2 && !c.tip && !c.last?.won && c.view > 0
    $('#game').innerHTML = `${mode === 'explore' ? editParams(c.world) : ''}
      <div class="board lab-${c.world}" data-view="${c.view}">
        <div class="stage">${sky()}${stageHead(c, v.prompt)}${v.stage}</div>
        <div class="deck">${v.deck}
          ${v.extra ? `<div class="flex extra">${v.extra}</div>` : ''}
          ${resultBar(c)}
          ${info || tip || offer ? `<div class="caption">${info}${tip ? hintButton() : ''}${offer ? button('restorePicture', 'Bring the picture back', 'soft') : ''}</div>` : ''}
          ${help(c)}
        </div>
      </div>`
    $('#trail').innerHTML = v.trail || ''
    if (c.last && c.world !== 'hopper' && !c.busy) {
      const check = $('#game [data-act="run"]')
      if (check) check.disabled = true
    }
    if (c.busy) for (const el of $('#game').querySelectorAll('button,select')) {
      if (!['pause', 'listen', 'next', 'missions'].includes(el.dataset.act)) el.disabled = true
    }
  }
  if (retain && (act || change)) {
    const el = [...$('#game').querySelectorAll('button, select')].find(b =>
      b.dataset.act === act && b.dataset.val === val && b.dataset.change === change && b.dataset.key === key)
    if (el && !el.disabled) el.focus({ preventScroll: true })
  }
}

function makeSession(world, index, m, kind, id) {
  const lab = labs[world]
  const c = {
    lab, world, index, m, id, mode: kind, free: kind === 'explore', s: lab.init(m, kind),
    view: kind === 'adventure' ? startingView(book.data.runs, m.skill, id) : 0,
    tools: new Set(), edits: [], tip: 0, hint: 0, misses: 0, last: null, busy: false, flash: '',
    round: `${Date.now()}-${++serial}`, book, sound, notify,
    active: () => current === c,
    render: () => render(c),
    past: () => byMission(book.data.runs, id),
    tool: name => c.tools.add(name),
    edit: (label, message = '') => {
      if (label) c.edits = [...c.edits, label].slice(-40)
      c.last = null
      c.flash = message
      c.render()
    },
    say: message => {
      c.flash = message
      $('#announce').textContent = message
      c.render()
    },
    submit: record => {
      const entry = {
        time: Date.now(), world, skill: m.skill, title: m.title, mode: kind, free: c.free,
        id, round: c.round, hint: c.hint, tools: [...c.tools], edits: [...c.edits], view: c.view,
        transfer: m.source || '', signature: JSON.stringify(record.input), target: m.goal ?? id,
        ...record, won: !c.free && !!record.won
      }
      c.last = book.record(structuredClone(entry))
      c.flash = ''
      c.misses = c.last.won || c.free ? 0 : c.misses + 1
      c.edits = []
      c.tools.clear()
      c.hint = 0
      c.tip = 0
      sound(c.last.won ? 'win' : 'land')
      $('#announce').textContent = entry.message
      c.render()
    },
    weigh: (a, b) => playScale(a, b),
    line: (a, b) => playLine(a, b),
    compare: (a, b) => compare(app, a, b),
    relay: code => {
      if (!parseCode(code)) return
      book.make(code)
      show('Pass the puzzle', 'Puzzle', `<p>Your two routes are now a balance puzzle. Your partner will see the stops and choose what to put on the scale.</p>
        <p class="subtle">Saved in My puzzles. A link shares only the numbers from the two routes.</p>
        <div class="controls">${tool('playCode', 'Play', 'Play here', { cls: 'primary', value: code })}${tool('copyCode', 'Link2', 'Copy link', { cls: 'soft', value: code })}</div><div class="copied" role="status"></div>`, 'narrow')
    }
  }
  return c
}

function openLab(world, how = 'adventure', index = indices[world] || 0, special = null, fresh = false) {
  if (!Object.hasOwn(labs, world)) return
  close()
  if (current?.s.motion) current.s.motion.cancel()
  if (current?.busy) memory.delete(current.id)
  if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel()
  if (!missions[world][index]) index = 0
  const custom = how === 'explore' || how === 'create'
  const m = special || (custom ? customMission(world, params[world], true) : missions[world][index])
  const id = how === 'adventure' ? world + '-' + index :
    `${world}/${how}/${special?.code || (m.settings || params[world]).join(',')}`
  if (how === 'adventure') {
    indices[world] = index
    book.data.current = { world, index }
    book.save()
  }
  mode = custom ? how : 'adventure'
  const resume = how === 'adventure' && !fresh && memory.get(id)
  current = resume || makeSession(world, index, m, how, id)
  if (how === 'adventure') memory.set(id, current)
  if (how === 'puzzle' && m.settings) params[world] = [...m.settings]
  navigation(world)
  current.render()
  const linked = missionLink(location.hash)
  if ((/^#(puzzle|relay)\//.test(location.hash) && how !== 'puzzle') ||
      (linked && (linked.world !== world || linked.index !== index || how !== 'adventure'))) {
    try { history.replaceState(null, '', location.pathname + location.search) } catch { /* File preview */ }
  }
  $('#announce').textContent = `${worlds[world].name}. ${current.prompt || 'Create a challenge.'}`
  if (window.scrollY > 80) window.scrollTo({ top: 0, behavior: 'instant' })
}

function playScale(first, second, source) {
  const m = bridgeScale(first, second, source)
  if (m) openLab('balance', 'bridge', 0, m, true)
  else notify('A physical scale needs a total from 0 to 60. Try Compare for signed values.')
}
function playLine(first, second, source) {
  const m = bridgeLine(first, second, source)
  if (m) openLab('hopper', 'bridge', 0, m, true)
  else notify('Choose a result from −12 to 20 for the number line.')
}
function returnToPlay() {
  const last = book.data.current
  openLab(last.world || 'hopper', 'adventure', last.index || 0)
}

function randomize(world) {
  for (let i = 0; i < 100; i++) {
    const p = editors[world].map(([, v]) => v[Math.floor(Math.random() * v.length)])
    if (customMission(world, p)) { params[world] = p; break }
  }
  openLab(world, mode)
}

function shared(code) {
  const challenge = parseCode(code)
  if (challenge) openLab(challenge.world, 'puzzle', 0, challenge.m, true)
}
async function copyPuzzle(code) {
  if (!parseCode(code) && !missionLink(code)) return
  const url = new URL(location.protocol === 'file:' ? 'https://raymond2z.github.io/Ryan.github.io/math-thinking-lab/' : location.href)
  url.search = ''
  url.hash = code
  try {
    await navigator.clipboard.writeText(url.href)
    if (dialog.open) {
      const live = $('#panel .copied')
      if (live) live.textContent = missionLink(code) ? 'Mission link copied.' : 'Puzzle link copied.'
    } else notify('Puzzle link copied.')
  } catch {
    show('Your puzzle link', 'Link2', `<p>Copy this link to share the puzzle.</p><input readonly aria-label="Puzzle link" value="${esc(url.href)}">`, 'narrow')
    $('#panel input').select()
  }
}

function resetBook() {
  close()
  book.clear()
  memory.clear()
  for (const world of Object.keys(worlds)) { params[world] = defaultParams(world); indices[world] = 0 }
  openLab('hopper', 'adventure', 0, null, true)
  notify(book.available ? 'Ready for a new player.' : 'Session cleared. Storage is unavailable.')
}
const app = { show, close, book, openLab, shared, copyPuzzle, playLine, playScale, resetBook, notify,
  get current() { return current } }

function dispatch(act, val, original) {
  const c = current, w = c.world
  if (act === 'close') return close()
  if (act === 'world') return openLab(val)
  if (act === 'worlds') return allWorlds()
  if (act === 'missions') return missionPicker(c)
  if (act === 'mission') return openLab(w, 'adventure', +val, null, true)
  if (act === 'next' || act === 'similar') {
    if (c.mode !== 'adventure') return returnToPlay()
    const next = act === 'similar' ? nextSimilar(w, c.index, book.data.runs) : (c.index + 1) % missions[w].length
    return openLab(w, 'adventure', next, null, true)
  }
  if (act === 'mode') {
    if (val === 'adventure' && c.mode === 'bridge') return returnToPlay()
    return openLab(w, val)
  }
  if (act === 'return') return returnToPlay()
  if (act === 'listen') {
    if (!speak(c.prompt)) notify('Read-aloud is unavailable in this browser.')
    return
  }
  if (act === 'sound') {
    book.data.sound = !book.data.sound
    if (!book.data.sound) window.speechSynthesis?.cancel()
    book.save(); utilities(); sound('collect')
    $('[data-act="sound"]').focus({ preventScroll: true })
    return
  }
  if (act === 'book') return openNotebook(app)
  if (act === 'teacher') return openTeacher(app)
  if (act === 'compare') return compare(app)
  if (act === 'compareLatest') return compare(app, c.m.reference || c.last?.sample, c.last?.other || c.last?.sample)
  if (act === 'weighRewrite') return playScale(c.last.other, c.last.sample, 'X-Ray')
  if (act === 'saveNote') return modalAction(app, act, val)
  if (dialog.open) return modalAction(app, act, val, original)
  if (act === 'about') return modalAction(app, act)
  if (c.busy && act !== 'pause') return
  if (act === 'views') return viewPicker(c)
  if (act === 'view' || act === 'restorePicture') {
    close()
    const from = c.view
    c.view = act === 'restorePicture' ? 0 : +val
    if (from && !c.view) c.tool('restored picture')
    c.tool('view: ' + (c.lab.views || defaultViews)[c.view])
    return c.render()
  }
  if (act === 'hint') {
    c.tip = Math.min(c.tip + 1, c.lab.hints(c).length)
    c.hint = Math.max(c.hint, c.tip)
    if (!c.view || c.tip < 2) return c.render()
    c.view = 0
    c.tool('restored picture')
    return c.render()
  }
  if (act === 'hideHint') { c.tip = 0; return c.render() }
  if (act === 'config') {
    params[w][+original.dataset.key] = +val
    return openLab(w, mode)
  }
  if (act === 'random') return randomize(w)
  if (act === 'makeSave' || act === 'sharePuzzle' || act === 'testPuzzle') {
    const code = linkCode(w, params[w])
    if (!parseCode(code)) return
    book.make(code)
    if (act === 'testPuzzle') return shared(code)
    c.render()
    if (act === 'sharePuzzle') return copyPuzzle(code)
    notify(book.available ? 'Saved to your Discovery Book.' : 'Saved for this session.')
    return
  }
  if (act === 'reset' || act === 'retry') {
    const ghost = c.s.ghost
    c.s = c.lab.init(c.m, c.mode)
    if (w === 'hopper') c.s.ghost = ghost || act === 'retry'
    return c.edit(act === 'retry' ? 'Another route' : 'Reset')
  }
  return c.lab.action(c, act, val, original)
}

document.addEventListener('click', event => {
  const pan = event.target.closest('[data-pan]')
  if (pan && current.world === 'balance' && !dialog.open) return dispatch('pan', pan.dataset.pan)
  const el = event.target.closest('button[data-act]')
  if (el && !el.disabled) dispatch(el.dataset.act, el.dataset.val, el)
})
document.addEventListener('change', event => {
  const el = event.target.closest('select[data-change]')
  if (el) dispatch(el.dataset.change, el.value, el)
})
dialog.addEventListener('click', e => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.x || e.clientX > r.right || e.clientY < r.y || e.clientY > r.bottom) close()
  }
})
document.addEventListener('keydown', e => {
  if (dialog.open || e.target.closest('input,select,textarea,button,a,summary') || current.busy || mode === 'create') return
  if (e.key === 'Enter' && $('[data-act="run"]:enabled')) dispatch('run')
  if (e.key === 'Backspace' && $('[data-act="undo"]:enabled')) { e.preventDefault(); dispatch('undo') }
})
document.addEventListener('dragstart', e => {
  const t = e.target.closest('[data-tile],[data-slot]')
  if (!t || current.busy) return
  const source = t.hasAttribute('data-slot') ? +t.dataset.slot : -1
  drag = { source, move: source < 0 ? +t.dataset.val : current.s.input[source], owner: current }
  e.dataTransfer.setData('text/plain', String(drag.move))
})
document.addEventListener('dragover', e => {
  const target = e.target.closest('[data-slot]')
  if (!target || drag?.owner !== current) return
  e.preventDefault()
  target.classList.add('drag-over')
})
document.addEventListener('dragleave', e => e.target.closest('[data-slot]')?.classList.remove('drag-over'))
document.addEventListener('drop', e => {
  const target = e.target.closest('[data-slot]')
  if (!target || drag?.owner !== current) return
  e.preventDefault()
  dispatch('drop', [target.dataset.slot, drag.move, drag.source].join(':'))
  drag = null
})
document.addEventListener('dragend', () => {
  drag = null
  for (const el of document.querySelectorAll('.drag-over')) el.classList.remove('drag-over')
})
function openLink() {
  const preset = missionLink(location.hash)
  if (preset) openLab(preset.world, 'adventure', preset.index, null, true)
  else if (parseCode(location.hash)) shared(location.hash)
  else return false
  return true
}
window.addEventListener('hashchange', openLink)
utilities()
if (!openLink()) returnToPlay()
