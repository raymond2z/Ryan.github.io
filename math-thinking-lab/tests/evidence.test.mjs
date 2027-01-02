import test from 'node:test'
import assert from 'node:assert/strict'
import { reading } from '../lab/math.js'
import { nextSimilar } from '../lab/challenges.js'
import { capacity, evidenceFor, openBook, observed, startingView, storageKey } from '../lab/evidence.js'

function memory(initial = {}) {
  const store = new Map(Object.entries(initial))
  return { getItem: k => store.get(k), removeItem: k => store.delete(k), setItem: (k, v) => store.set(k, v) }
}

let clock = 1
const skill = 'Direction'
function trial(n, options = {}) {
  const input = options.input || [1]
  const r = { id: 'hopper-' + n, time: clock++, title: 'Test route', world: 'hopper', target: n,
    mode: 'adventure', skill, view: 0, tools: [], edits: [], round: String(n), won: true,
    input, signature: JSON.stringify(input), sample: reading([n - 1, ...input]) }
  return { ...r, ...options }
}

test('One observation, repeated taps or two missions with the same target cannot trigger a suggestion', () => {
  const book = openBook(() => memory())
  const miss = { won: false, reason: 'direction' }
  book.record(trial(2, miss))
  book.record(trial(2, miss))
  book.record(trial(4, { ...miss, target: 2 }))
  book.record(trial(5, { ...miss, hint: 1 }))
  book.record(trial(5, miss))
  book.record(trial(6, { ...miss, free: true, mode: 'explore' }))
  assert.deepEqual(evidenceFor(book.data.runs).repeated, [])
  book.record(trial(7, miss))
  book.record(trial(7, { input: [2] }))
  const report = evidenceFor(book.data.runs)
  assert.equal(report.repeated.length, 1)
  assert.equal(report.repeated[0].count, 2)
  assert.equal(report.repeated[0].resolved, 1)
  assert.equal(report.revisions, 1)
  assert.equal(report.experiments, 1)
})

test('A correction, first-plan edit and alternative are different events', () => {
  const book = openBook(() => memory())
  const first = book.record(trial(0, { input: [1, 2], edits: ['Hop 2: +3 to +2'], won: false }))
  const change = book.record(trial(0, { input: [3, 2] }))
  const another = book.record(trial(0, { input: [2, 3] }))
  const duplicate = book.record(trial(0, { input: [2, 3] }))
  assert.ok(first.revisedPlan && !change.revisedPlan)
  assert.deepEqual(change.changed, [1])
  assert.ok(change.afterMiss && !change.alternative)
  assert.ok(another.alternative && !duplicate.alternative)
  assert.deepEqual(another.changed, [1, 2])
  const report = evidenceFor(book.data.runs)
  assert.equal(report.alternatives, 1)
  assert.equal(report.plans, 1)
  assert.equal(report.oneChange, 1)
  assert.equal(report.revisions, 1)
  assert.equal(report.skills[0].first, 0)
  assert.equal(book.data.discoveries['hopper-0'].attempt, 2)
})

test('Hiding help cannot create an independent success in the same round', () => {
  for (const tool of ['preview', 'solution', 'guided model', 'reused test', 'rule repair']) {
    const book = openBook(() => memory())
    const first = book.record(trial(0, { tools: [tool], won: false }))
    const second = book.record(trial(0, { input: [2] }))
    const third = book.record(trial(1))
    assert.ok(!observed(first) && !observed(second))
    assert.ok(second.carried)
    assert.ok(third.followUp && observed(third))
    assert.equal(evidenceFor(book.data.runs).skills[0].followUp, 1)
    assert.equal(startingView(book.data.runs, skill, 'hopper-2'), 0)
  }
  const book = openBook(() => memory())
  book.record(trial(2))
  book.record(trial(3, { hint: 2 }))
  assert.ok(!book.record(trial(2)).followUp)
  assert.equal(nextSimilar('hopper', 1, book.data.runs), 4)
})

test('Support fades only across distinct missions and can return', () => {
  const book = openBook(() => memory())
  const view = () => startingView(book.data.runs, skill, 'hopper-5')
  assert.equal(view(), 0)
  for (let i = 0; i < 4; i++) book.record(trial(1))
  assert.equal(view(), 0)
  book.record(trial(2))
  assert.equal(view(), 1)
  book.record(trial(3))
  assert.equal(view(), 2)
  book.record(trial(4, { tools: ['restored picture'] }))
  assert.equal(view(), 0)
  book.record(trial(4, { won: false }))
  assert.equal(view(), 0)
  book.record(trial(4, { hint: 1 }))
  assert.equal(view(), 0)
})

test('Only this lab’s records change, with separate capacity limits and legacy read access', () => {
  const legacy = JSON.stringify([{ w: 1, target: 8, end: 8, m: [1, 1] }])
  const storage = memory({ 'ryan.hops.1': legacy, 'ryan.reverse.v1': 'older book', 'other': 'another lab' })
  const book = openBook(() => storage)
  book.data.sound = false
  assert.equal(book.legacy.length, 1)
  for (let i = 0; i < capacity + 3; i++) book.record(trial(1))
  for (let i = 0; i < 64; i++) book.note({ world: 'hopper', text: String(i) })
  for (let i = 0; i < 36; i++) book.make('#puzzle/zero/' + (i % 10 + 1) + ',' + Math.floor(i / 10))
  book.make('invalid')
  const again = openBook(() => storage)
  assert.equal(again.data.runs.length, capacity)
  assert.equal(again.data.runs.at(-1).attempt, capacity + 3)
  assert.equal(again.data.notes.length, 60)
  assert.equal(again.data.puzzles.length, 30)
  assert.equal(again.data.sound, false)
  again.clear()
  assert.equal(again.data.sound, false)
  assert.equal(JSON.parse(storage.getItem(storageKey)).runs.length, 0)
  assert.equal(storage.getItem('ryan.hops.1'), legacy)
  assert.equal(storage.getItem('ryan.reverse.v1'), 'older book')
  assert.equal(storage.getItem('other'), 'another lab')
})

test('No storage or an unreadable book must not stop play or silently erase old data', () => {
  const restricted = openBook(() => { throw Error('private session') })
  restricted.record(trial(1))
  assert.ok(!restricted.available)
  assert.equal(restricted.data.runs.length, 1)
  const storage = memory({ [storageKey]: '{malformed record' })
  const corrupt = openBook(() => storage)
  corrupt.record(trial(2))
  assert.equal(storage.getItem(storageKey), '{malformed record')
  const bad = { runs: [null, trial(1, { path: ['broken'] }), trial(2, { sample: { terms: [2], value: 1 } }), trial(3)] }
  storage.setItem(storageKey, JSON.stringify(bad))
  const loaded = openBook(() => storage)
  assert.equal(loaded.data.runs.length, 1)
  assert.equal(loaded.data.runs[0].id, 'hopper-3')
})
