import { $, esc, icon, button, tool, art, select, worldIcon } from './ui.js'
import { describe, parseCode, worlds } from './challenges.js'
import { comparisonAction, compare } from './compare.js'
import { sketch, sketchField, enableSketch, validDrawing } from './sketch.js'
import { openPaper } from './paper.js'
import { openTeacher, teacherAction } from './teacher.js'

export { openTeacher, compare }

const wonder = {
  hopper: 'Can you change just one stop and still reach the star?',
  balance: 'What could you add to keep both sides level?',
  xray: 'Which sign travels with the piece when it moves?',
  geometry: 'How could you change direction but keep the length?',
  zero: 'Can you see a zero even when the board is full?',
  reverse: 'Can you change two gears but keep the same output?',
  debug: 'Does a matching example make a rule true every time?'
}
const insights = {
  hopper: 'Different routes can reach the same place.',
  balance: 'The equals sign says both sides have the same value.',
  xray: 'A minus outside a group reverses every sign inside.',
  geometry: 'A negative multiplier turns an arrow half a turn.',
  zero: 'An opposite pair adds nothing to the total.',
  reverse: 'In a − (b − c), a bigger c means a bigger result.',
  debug: 'A single exception is enough to break an “always” rule.'
}
function empty(glyph, title, text) {
  return `<div class="empty"><div>${icon(glyph, 34)}</div><h3>${title}</h3><p class="muted">${text}</p></div>`
}
const subheading = r => `<div class="flex left">${worldIcon(r.world)}<b>${esc(worlds[r.world].name)}</b></div>`
const example = r => r.other || !r.sample ? r.detail : r.sample.expression + ' = ' + String(r.sample.value).replace('-', '−')
function takeaway(r) {
  if (r.skill === 'Reversing a group') return 'The gate reverses every hop inside the box.'
  if (r.skill === 'Preserving equality') return 'The same change on both sides keeps them equal.'
  if (r.skill === 'Generalising') return 'With opposite signs, the two copies of x cancel for any input.'
  if (r.demonstration) return 'Moving both ends by the same amount leaves the difference unchanged.'
  if (r.world === 'xray' && !r.detail.includes('− (')) return 'Change the shape of the expression while keeping its value.'
  if (r.world === 'geometry' && !r.input.some(n => n < 0)) return 'A multiplier changes the length. Zero sends the tip to the centre.'
  return insights[r.world]
}
function findCards(data) {
  const list = Object.values(data.discoveries).sort((a, b) => b.time - a.time)
  if (!list.length) return empty('Sparkles', 'Your first discovery is waiting', 'Finish a mission to keep the idea and your own example here.')
  return `<div class="card-list">${list.map(r => `<article class="entry-card stack compact">
    ${subheading(r)}<h3>${esc(r.title)}</h3><p>${esc(takeaway(r))}</p>
    <div class="math mini-eq">${esc(example(r))}</div>
    <p class="subtle">${esc(wonder[r.world])}</p>
    <div class="flex left">${tool('revisit', 'RotateCcw', 'Try again', { cls: 'soft', value: r.id })}
    ${r.sample ? tool('compareCard', 'ArrowLeftRight', 'Compare', { cls: 'plain', value: r.id }) : ''}</div>
  </article>`).join('')}</div>`
}

function experiments(app) {
  const runs = [...app.book.data.runs].reverse()
  if (!runs.length) return empty('FlaskConical', 'Room to experiment', 'Take a hop or test an idea. You can compare different attempts, including ones that surprised you.')
  return `<p class="subtle">Your last ${runs.length} experiments, newest first. Compare any two using the menus.</p>
    <div class="stack compact">${runs.map((r, i) => `<article class="entry-card split">
      <div class="stack compact"><div class="flex left">${worldIcon(r.world)}<b>${esc(r.title)}</b>
        ${r.alternative ? '<span class="tag good">Another way</span>' : r.counterexample ? '<span class="tag good">Counterexample</span>' : ''}</div>
        <p class="run-text">${esc(r.detail)}</p></div>
      <div class="flex">${r.sample ? tool('compareRun', 'ArrowLeftRight', 'Compare', { cls: 'soft', value: i }) : ''}
        ${tool('noteRun', 'PencilLine', 'Add an idea', { cls: 'plain', compact: true, value: i })}</div>
    </article>`).join('')}</div>`
}

function ideas(data) {
  return (data.notes.length ? `<div class="stack">${data.notes.map((n, i) => `<article class="entry-card stack compact">
    <div class="row">${subheading(n)}<span class="tag">${esc(n.kind || 'Observation')}</span></div>
    ${n.example || n.sample ? `<div class="math mini-eq">${esc(n.example || n.sample.expression)}</div>` : ''}
    ${n.lines?.length ? sketch(n.lines) : ''}
    ${n.text ? `<p class="note-text">${esc(n.text)}</p>` : ''}
    <div class="flex left">${tool('editNote', 'PencilLine', 'Edit', { cls: 'soft', value: i })}
      ${tool('deleteNote', 'Trash2', 'Remove', { cls: 'plain', value: i })}</div>
  </article>`).reverse().join('')}</div>` : empty('PencilLine', 'What do you wonder?', 'Keep a guess, an observation or a reason why you changed your mind.')) +
    tool('newNote', 'Plus', 'Add an idea', { cls: 'primary' })
}
function puzzles(data) {
  const codes = [...data.puzzles].reverse()
  if (!codes.length) return empty('Puzzle', 'Design a puzzle for someone else', 'Use Create in any lab, or turn two of your routes into a balance puzzle.')
  return `<p class="subtle">A puzzle link shares its settings only. Your experiments and notes stay here.</p>
    <div class="copied" role="status"></div>
    <div class="card-list">${codes.map(code => {
      const { world, m } = parseCode(code)
      return `<article class="entry-card stack">${subheading({ world })}<p>${esc(describe(world, m))}</p>
        <div class="flex left">${tool('playCode', 'Play', 'Play', { cls: 'primary', value: code })}
        ${tool('copyCode', 'Link2', 'Copy link', { cls: 'soft', value: code })}
        ${tool('paper', 'Printer', 'Paper', { cls: 'soft', value: code })}</div></article>`
    }).join('')}</div>`
}

export function openNotebook(app, tab = 'finds') {
  const { data, available } = app.book
  const items = [['finds', 'Finds'], ['tests', 'Experiments'], ['ideas', 'My ideas'], ['puzzles', 'My puzzles']]
  const tabs = items.map(([key, label]) => button('bookTab', label, 'seg', { value: key, active: tab === key })).join('')
  const body = tab === 'finds' ? findCards(data) : tab === 'tests' ? experiments(app) : tab === 'ideas' ? ideas(data) : puzzles(data)
  app.show('Discovery Book', 'BookOpen', `<div class="segments sticky-tabs">${tabs}</div>
    <div class="split"><span class="subtle">${available ? 'Saved in this browser.' : 'Session only. Storage is unavailable.'}</span>
      <div class="flex">${tool('paper', 'Printer', 'Paper challenges', { cls: 'soft' })}
      ${tool('compare', 'ArrowLeftRight', 'Compare ideas', { cls: 'soft' })}</div></div>${body}`)
  $('#dialog').scrollTop = 0
}

function noteEditor(app, r, i = -1) {
  const old = app.book.data.notes[i]
  const world = old?.world || r?.world || app.current.world
  const sample = old ? old.sample : r?.sample
  const types = ['Observation', 'Guess', 'Explanation', 'Revision', 'Question']
  const detail = old?.example || (r && example(r))
  const lines = validDrawing(old?.lines) ? structuredClone(old.lines) : []
  app.draftNote = { world, sample, example: detail, i, lines }
  app.show('My idea', 'PencilLine', `<div class="split">${subheading({ world })}
    ${select('noteKind', 'Kind of idea', types, old?.kind || types[0], 0)}</div>
    ${detail ? `<div class="math mini-eq">${esc(detail)}</div>` : ''}
    <p>${esc(wonder[world])}</p>
    ${sketchField(lines)}
    <textarea id="idea" maxlength="400" rows="2" aria-label="Your idea in words" placeholder="Draw above or write here…">${esc(old?.text || '')}</textarea>
    <p class="subtle">No names or personal details. This book keeps the latest 60 ideas on this browser.</p>
    <p class="check-note" role="status"></p>
    <div class="flex">${button('close', 'Cancel', 'soft')}${tool('commitNote', 'Save', 'Save idea', { cls: 'primary' })}</div>`, 'note-editor')
  enableSketch(app.draftNote)
}
function about(app) {
  app.show('About this lab', 'FlaskConical', `<div class="flex">${art('pip', 'pip-icon')}<h3>Meet Pip</h3></div>
    <p>Try a route, test an idea, then change just one thing. Pip can make mistakes too. Can you find one?</p>
    <p><b>Adventure</b> lets you choose any mission. In <b>Explore</b>, you set the numbers. In <b>Create</b>, make a puzzle for someone else.</p>
    <p><b>Star Hopper</b> lets you tap a number to mark a prediction. Choose an arrow for each hop, then press Go. Tap a filled box to replace just that hop. The star only counts at the finish.</p>
    <p><b>Last route</b> keeps an earlier path as a shadow. Send two successful routes to the scale to see how their values compare.</p>
    <p>There is no timer. Use the picture button to choose a view. Tap the speaker beside a mission to hear it if your device supports speech.</p>
    <p class="subtle">Your work stays in this browser. Anyone using this browser can see it. Use Teacher notes to export the record or clear it for a new player.</p>
    <div class="flex">${tool('worlds', 'Shapes', 'Choose a lab', { cls: 'primary' })}${tool('teacher', 'GraduationCap', 'Teacher notes', { cls: 'soft' })}</div>`)
}

export function modalAction(app, act, val, el) {
  const data = app.book.data
  if (act === 'about') return about(app)
  if (act === 'paper' || act === 'paperChoice') return openPaper(app, val || app.current.world)
  if (act === 'bookTab') return openNotebook(app, val)
  if (act === 'saveNote' || act === 'newNote') return noteEditor(app, app.current.last)
  if (act === 'editNote') return noteEditor(app, null, +val)
  if (act === 'noteRun') return noteEditor(app, data.runs.at(-1 - Number(val)))
  if (act === 'deleteNote') return app.show('Remove this idea?', 'Trash2',
    `<p>Your other notes and experiments will stay in the book.</p><div class="flex">${button('bookTab', 'Keep it', 'soft', { value: 'ideas' })}
      ${button('removeNote', 'Remove this idea', 'danger', { value: val })}</div>`, 'narrow')
  if (act === 'removeNote') {
    data.notes.splice(+val, 1)
    app.book.save()
    return openNotebook(app, 'ideas')
  }
  if (act === 'commitNote') {
    const text = $('#idea').value.trim()
    const { world, sample, example, i, lines } = app.draftNote
    if (!text && !lines.length) { $('.check-note').textContent = 'Draw or write an idea before saving.'; return }
    const note = { world, sample, example, lines, text, time: Date.now(), kind: $('[data-change=noteKind]').value }
    if (i >= 0) { data.notes[i] = note; app.book.save() }
    else app.book.note(note)
    return openNotebook(app, 'ideas')
  }
  if (act === 'revisit') {
    const r = data.discoveries[val]
    return app.openLab(r.world, 'adventure', Number(val.split('-')[1]), null, true)
  }
  if (act === 'compareCard' || act === 'compareRun') {
    const r = act === 'compareCard' ? data.discoveries[val] : data.runs.at(-1 - Number(val))
    return compare(app, r.sample, r.other)
  }
  if (act === 'playCode') { app.close(); return app.shared(val) }
  if (act === 'copyCode') return app.copyPuzzle(val)
  if (comparisonAction(app, act, val, el)) return
  return teacherAction(app, act, val)
}
