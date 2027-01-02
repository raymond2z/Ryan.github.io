import { worlds, parseCode } from './challenges.js'
import { same, sum } from './math.js'

export const storageKey = 'ryan.thinking.v3'
export const capacity = 240
const blank = () => ({ runs: [], notes: [], puzzles: [], discoveries: {}, current: {}, sound: true })
const safeWorld = name => typeof name === 'string' && Object.hasOwn(worlds, name)
export function validReading(sample) {
  return sample && Array.isArray(sample.terms) && sample.terms.length > 0 && sample.terms.length <= 60 &&
    sample.terms.every(n => Number.isInteger(n) && Math.abs(n) <= 1000) && sum(sample.terms) === sample.value &&
    typeof sample.expression === 'string' && sample.expression.length < 450
}
const validRun = run => run && safeWorld(run.world) && typeof run.id === 'string' &&
  typeof run.skill === 'string' && typeof run.signature === 'string' &&
  Array.isArray(run.input) && Array.isArray(run.edits) && Array.isArray(run.tools) &&
  run.edits.every(e => typeof e === 'string') && run.tools.every(t => typeof t === 'string') &&
  (!run.other || validReading(run.other)) && (!run.changed || Array.isArray(run.changed)) &&
  (run.path == null || (Array.isArray(run.path) && run.path.length <= 16 &&
    run.path.every(n => Number.isInteger(n) && Math.abs(n) <= 100))) &&
  (run.world !== 'hopper' || (run.input.length <= 4 && run.input.every(n => Number.isInteger(n) && Math.abs(n) <= 10))) &&
  Number.isFinite(run.time) && Math.abs(run.time) <= 8.64e15 && (!run.sample || validReading(run.sample))

// Do not collect names, IDs, keystrokes or speed. Edits are lab operations only.
// Old data belongs to the old player and is never merged by assumption.
export function openBook(getStorage = () => window.localStorage) {
  let data = blank(), available = true, legacy = [], readError = false
  try {
    const storage = getStorage()
    const old = JSON.parse(storage.getItem(storageKey) || '{}')
    if (Array.isArray(old?.runs)) data.runs = old.runs.filter(validRun).slice(-capacity)
    if (Array.isArray(old?.notes)) data.notes = old.notes.filter(n =>
      n && safeWorld(n.world) && typeof n.text === 'string' && (!n.sample || validReading(n.sample))).slice(-60)
    if (Array.isArray(old?.puzzles)) data.puzzles = old.puzzles.filter(code => typeof code === 'string' && parseCode(code)).slice(-30)
    for (const [key, r] of Object.entries(old?.discoveries || {})) {
      if (validRun(r) && r.won && key === r.id && key.startsWith(r.world + '-') &&
          /^\w+-\d+$/.test(key)) data.discoveries[key] = r
    }
    if (old?.current && safeWorld(old.current.world) && Number.isInteger(old.current.index)) data.current = old.current
    if (typeof old?.sound === 'boolean') data.sound = old.sound
    try {
      const past = JSON.parse(storage.getItem('ryan.hops.1') || '[]')
      if (Array.isArray(past)) legacy = past.filter(r => r && [0, 1, 2].includes(r.w) &&
        Array.isArray(r.m) && r.m.length <= 2 && r.m.every(Number.isInteger) &&
        Number.isInteger(r.target) && Number.isInteger(r.end)).slice(-100)
    } catch { /* A malformed legacy entry cannot disable the new book. */ }
  } catch { available = false; readError = true }
  const save = () => {
    // Avoid replacing an unreadable book when starting the next activity.
    if (readError) return
    try {
      getStorage().setItem(storageKey, JSON.stringify(data))
      available = true
    } catch { available = false }
  }
  return {
    data, legacy, save,
    get available() { return available },
    clear() {
      const sound = data.sound
      Object.assign(data, blank(), { sound })
      readError = false
      try { getStorage().removeItem(storageKey) } catch { available = false }
      save()
    },
    record(run) {
      const entry = analyseTrial(data.runs, run)
      if (entry.won && !entry.free && entry.mode === 'adventure' && !data.discoveries[entry.id]) {
        data.discoveries[entry.id] = entry
      }
      data.runs = [...data.runs, entry].slice(-capacity)
      save()
      return entry
    },
    make(code) {
      if (!parseCode(code)) return
      data.puzzles = [...data.puzzles.filter(k => k !== code), code].slice(-30)
      save()
    },
    note(note) {
      data.notes = [...data.notes, note].slice(-60)
      save()
    }
  }
}

export const byMission = (runs, id) => runs.filter(r => r.id === id)
export const bySkill = (runs, skill) => runs.filter(r => r.skill === skill && !r.free && r.mode !== 'create')
export const helped = r => !!r.hint || r.tools.some(t => ['preview', 'solution', 'guided model', 'reused test', 'rule repair'].includes(t))
export const observed = r => r.won && !helped(r) && !r.carried
export const unique = list => [...new Set(list)]

// A change in input can be observed. Its intent cannot be inferred.
export function changedParts(before, after) {
  const out = []
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    if (!same(before[i], after[i])) out.push(i + 1)
  }
  return out
}

export function analyseTrial(runs, trial) {
  const prior = byMission(runs, trial.id)
  const previous = prior.at(-1)
  const skillHistory = bySkill(runs, trial.skill)
  const changed = previous ? changedParts(previous.input, trial.input) : []
  const distinct = !prior.some(r => r.signature === trial.signature)
  const priorSolve = prior.find(r => r.won && r.signature !== trial.signature)
  const carried = !!previous && previous.round === trial.round && !!(helped(previous) || previous.carried)
  const entry = { ...trial, attempt: (previous?.attempt || prior.length) + 1, changed, distinct, carried,
    afterMiss: !!previous && !previous.won && !previous.free,
    revisedPlan: !previous && trial.edits.some(e => /^Hop \d+: .+ to |^Swap hops|^Undo |^Reset$/.test(e)),
    alternative: trial.won && distinct && !!priorSolve && !trial.repair && !trial.demonstration }
  // Follow-up requires a *different* task, previously unseen in this log.
  const lastSolved = skillHistory.filter(r => r.won).at(-1)
  entry.followUp = !trial.free && !prior.length && observed(entry) && lastSolved?.id !== trial.id &&
    !!(lastSolved?.hint || lastSolved?.carried || (lastSolved && helped(lastSolved)))
  return entry
}

// These suggestions affect the initial view only. Children can switch back at
// any time. Repeating the same puzzle never removes more scaffolding.
export function startingView(runs, skill, id) {
  const recent = bySkill(runs, skill).slice(-12)
  const last = recent.at(-1)
  if (!last?.won || helped(last) || last.carried || last.tools.includes('restored picture')) return 0
  if (last.id === id) return [0,1,2].includes(last.view) ? last.view : 0
  const firsts = unique(recent.filter(r => r.attempt === 1 && observed(r)).map(r => r.id))
  const recentWithHelp = recent.slice(-3).some(r => !r.won || helped(r) || r.carried)
  if (recent.slice(-2).some(r => !observed(r))) return 0
  return firsts.length >= 3 && !recentWithHelp ? 2 : firsts.length >= 2 ? 1 : 0
}

export function pathsFor(runs, id, successesOnly = true) {
  const seen = new Set()
  return byMission(runs, id).reverse().filter(r => {
    if (!r.sample || (successesOnly && !r.won) || seen.has(r.signature)) return false
    seen.add(r.signature)
    return true
  })
}

const prompts = {
  flip: ['The unflipped moves would reach the star.', 'Let the child send the same pair through both gates and point to each change.'],
  direction: ['The end was the same distance in the opposite direction.', 'Ask the child to point from the start to the goal before choosing a tile.'],
  early: ['The route touched the star before the last hop.', 'Ask where the robot should be just before its last hop.'],
  key: ['The key was missed.', 'Ask for a stop on the key and a second plan from there.'],
  wall: ['A hop reached or crossed a rock.', 'Invite two paths with the same end. Ask which stop needs to change.'],
  count: ['The scale balanced with a different number of pieces.', 'Ask for another way to split one weight without changing its mass.'],
  total: ['The scale balanced at another total.', 'Ask what stays equal when a pair of weights is removed.'],
  left: ['The left pan stayed heavier.', 'Ask the child to point to the pan that could take another weight.'],
  right: ['The right pan stayed heavier.', 'Try removing a weight on the right or adding one on the left.'],
  'one-side': ['Only one of two equal quantities changed.', 'Try a change on each pan separately and then together. Watch what happens to the beam.'],
  turns: ['The arrow had the target length but pointed the other way.', 'Try a half turn without changing length.'],
  sign: ['The output matched a version with the last sign reversed.', 'Ask the child to draw the two moves inside the box, then flip both.'],
  portal: ['A route went past a lift without using it.', 'Point to the landing that will trigger the lift. Where will Pip be just after it?']
}

export function evidenceFor(runs) {
  const tasks = runs.filter(r => !r.free)
  const repeated = []
  for (const [reason, [observation, next]] of Object.entries(prompts)) {
    const examples = tasks.filter(r => !r.won && r.reason === reason && !helped(r) && !r.carried).slice(-12)
    const targets = unique(examples.map(e => e.target ?? e.id))
    if (targets.length >= 2 && unique(examples.map(e => e.id)).length >= 2) {
      const resolved = targets.filter(t => {
        const example = examples.findLast(e => (e.target ?? e.id) === t)
        return tasks.some(r => r.id === example.id && r.won && r.time >= example.time && r.attempt > example.attempt)
      }).length
      repeated.push({ reason, observation, next, resolved, count: targets.length, world: examples.at(-1).world })
    }
  }
  return {
    repeated,
    skills: unique(tasks.map(r => r.skill)).map(skill => {
      const entries = bySkill(tasks, skill)
      return { skill, trials: entries.length, goals: unique(entries.map(r => r.id)).length,
        first: entries.filter(r => observed(r) && r.attempt === 1).length,
        withHelp: entries.filter(r => r.won && (helped(r) || r.carried)).length,
        followUp: entries.filter(r => r.followUp).length }
    }),
    revisions: tasks.filter(r => r.afterMiss && r.changed.length && r.won).length,
    plans: runs.filter(r => r.revisedPlan).length,
    models: runs.filter(r => r.demonstration).length,
    oneChange: runs.filter(r => r.changed.length === 1).length,
    alternatives: tasks.filter(r => r.alternative).length,
    predictions: runs.filter(r => r.prediction != null).length,
    bridges: runs.filter(r => r.transfer && r.won).length,
    experiments: runs.filter(r => r.free).length
  }
}
