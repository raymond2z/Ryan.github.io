import { group, solutions, scaleArrow, factors, fmt, machineText, range } from './math.js'
import { parseRelay } from './bridges.js'

export const worlds = {
  hopper:   { name: 'Star Hopper', icon: 'star', color: 'gold', intro: 'Plan a path for Pip.' },
  balance:  { name: 'Balance Lab', icon: 'scale', color: 'mint', intro: 'Make two sides equal.' },
  geometry: { name: 'Geometry Lab', icon: 'orbit', color: 'sky', intro: 'Turn an arrow to fit its shadow.' },
  xray:     { name: 'X-Ray', icon: 'box', color: 'lilac', intro: 'Take an expression apart.' },
  zero:     { name: 'Zero Lab', icon: 'pair', color: 'coral', intro: 'Build a zero with opposite charges.' },
  reverse:  { name: 'Time Machine', icon: 'clock', color: 'pink', intro: 'Work backwards from the finish.' },
  debug:    { name: 'Bug Lab', icon: 'bug', color: 'lime', intro: 'Find a rule Pip needs to fix.' }
}

const hop = (title, start, goal, hops, options = {}) => {
  const { key, wall, flip, repeat, portal, max } = options
  const skill = key != null || wall != null ? 'Detours' : flip ? 'Reversing a group' :
    repeat ? 'Repeated moves' : portal != null ? 'Portals' : max ? 'Short routes' :
    hops === 1 ? 'Direction' : 'Combining moves'
  return { title, start, goal, hops, skill, ...options }
}

export function hopperPrompt(m) {
  const end = `the star at ${m.goal}`
  const count = `${m.hops} hop${m.hops === 1 ? '' : 's'}`
  if (m.key != null) return `Land on the key at ${m.key}, then ${end}.`
  if (m.wall != null) return `Reach ${end} without touching or crossing ${m.wall}.`
  if (m.flip) return `The gate flips every hop. Reach ${end}!`
  if (m.portal != null) return `Land on ${m.portal} for a lift to ${m.portal + m.boost}. Finish on ${m.goal}!`
  if (m.repeat) return `Run the whole box twice. Reach ${end}!`
  if (m.max) return `Reach ${end} in ${count} or fewer.`
  return `Catch the star in ${count}!`
}

const weigh = (title, left, right, task, extra = {}) => ({
  title, left, right, task, side: 1, skill: 'Equal values', ...extra
})
const arrow = (title, start, goal, task, rule = '') => ({
  title, start, goal, task, rule, skill: 'Turning and scaling'
})
const workshop = (title, start, finish) => ({ title, start, finish, skill: 'Equivalent expressions' })
const charge = (title, goal, plus, minus, task, size = 0) => ({
  title, goal, plus, minus, task, size, skill: 'Opposites and zero'
})
const time = (title, parts, goal, task, other = {}) => ({
  title, parts, goal, task, skill: 'Working backwards', ...other
})
const bug = (title, rule, claim, params, labels, other = {}) => ({
  title, rule, claim, params, labels, skill: 'Testing a claim', ...other
})
export const missions = {
  hopper: [
    hop('Star twins', 3, 8, 2), hop('Moon boots', 6, 8, 1), hop('Back to base', 5, 2, 1),
    hop('Blue moon', 2, 5, 1), hop('Little dipper', 8, 7, 1),
    hop('Home by nine', 10, 9, 2), hop('Orbit', 7, 3, 2), hop('Touch down', 2, 3, 2),
    hop('Golden key', 4, 5, 2, { key: 7 }), hop('Mind the rock', 4, 5, 2, { wall: 7 }),
    hop('Hidden key', 7, 6, 2, { key: 4 }), hop('Rocky road', 7, 6, 2, { wall: 4 }),
    hop('Mirror gate', 10, 9, 2, { flip: true }), hop('Mirror moon', 3, 7, 2, { flip: true }),
    hop('U-turn', 8, 5, 2, { flip: true }), hop('Below zero', 1, -2, 2, { flip: true }),
    hop('Space lift', 1, 9, 2, { portal: 4, boost: 3 }), hop('Slingshot', 8, 2, 2, { portal: 6, boost: -3 }),
    hop('Double jump', 2, 6, 1, { repeat: 2 }), hop('Echo canyon', 8, 2, 2, { repeat: 2 }),
    hop('Leap home', 9, 4, 3, { max: true }), hop('Light speed', 1, 7, 3, { max: true }),
    hop('Big steps', 2, 9, 2, { tiles: [1, 3, 4] }), hop('Odd rocks', -3, 2, 2, { tiles: [1, 2, 4] }),
    hop('Winter key', -2, 0, 3, { key: 2 }), hop('Round trip', 5, 5, 3, { key: 8 }),
    hop('Cloud nine', 6, 9, 3, { flip: true }), hop('Interstellar', 3, 10, 3, { tiles: [2, 3, 4] })
  ],
  balance: [
    weigh('Missing weight', [3, 4], [5], 'Make both pans weigh the same.'),
    weigh('Two ways', [7], [], 'Make 7 with two weights on the right.', { count: 2 }),
    weigh('Other way round', [2], [4, 3], 'Add to the left to level the pans.', { side: 0 }),
    weigh('Mix and match', [8, 4], [5], 'Make 12 on the right with two weights in all.', { count: 2 }),
    weigh('Too heavy', [5, 3], [6], 'Take some off the left to balance.', { side: 0, remove: true }),
    weigh('On both sides', [3, 2], [4, 1], 'Keep the pans level. Make 8 on each side.', { side: 'both', total: 8, skill: 'Preserving equality' }),
    weigh('Lighter load', [6, 4], [5, 5], 'Take off the same amount. Leave 6 on each side.', { side: 'both', total: 6, remove: true, skill: 'Preserving equality' }),
    weigh('Mystery parcel', [4, 2], [6], 'How heavy is the box? Unload both pans to find out.', { mystery: true, side: 'both', remove: true, total: 4, skill: 'Preserving equality' }),
    weigh('Cargo puzzle', [3, 5], [8], 'Leave just the box on the left and its weight on the right.', { mystery: true, side: 'both', remove: true, total: 3, skill: 'Preserving equality' }),
    weigh('Open the box', [3, 4], [2], 'Unpack the box, then balance both sides.', { box: true, skill: 'Parts and wholes' }),
    weigh('Different shapes', [4, 5], [3], 'Unpack the box and build 9 with three weights.', { box: true, count: 3, skill: 'Parts and wholes' }),
    weigh('A fair trade', [5, 5, 3], [], 'Build the same weight using just two pieces.', { count: 2 })
  ],
  geometry: [
    arrow('Match the shadow', -3, 6, 'Make the arrow fit the shadow at +6.'),
    arrow('Double flip', 4, 4, 'Turn twice with × (−1). Come home to 4.', 'double'),
    arrow('Make it longer', 3, 9, 'Stretch the arrow to 9.'),
    arrow('Return home', -4, -4, 'Leave −4, then find your way back.', 'return'),
    arrow('Broken mirror', 2, -8, 'Fit the shadow at −8 in two moves.', 'two'),
    arrow('Shrink and spin', 8, -4, 'Face left and reach −4.'),
    arrow('Vanishing point', -5, 0, 'Shrink the arrow to the centre.'),
    arrow('Two machines', -2, 12, 'Reach +12 in two moves.', 'two')
  ],
  xray: [
    workshop('Inside the box', [10, group(-1, 3, -2)], [10, 2, -3]),
    workshop('Turn the box', [8, group(1, -4, 1)], [8, group(-1, 4, -1)]),
    workshop('Make a bundle', [7, 2, -5], [7, group(-1, -2, 5)]),
    workshop('Find the pair', [9, group(-1, 4, -4)], [9]),
    workshop('Break it up', [6, 4], [6, 1, 3]),
    workshop('Gather the pieces', [15, group(-1, 8, -3)], [15, -5]),
    workshop('A new order', [12, group(-1, 5, 2)], [12, -2, -5]),
    workshop('Pocket money', [50, group(-1, 18, -7)], [50, 7, -18])
  ],
  zero: [
    charge('All clear', 'clear', 3, 3, 'Pair up opposite charges. Clear the board.'),
    charge('Make a zero', 'build', 0, 0, 'Build zero with 5 blue and 5 orange charges.', 5),
    charge('Keep seven', 'keep', 7, 0, 'Add both colours and keep the total at 7.'),
    charge('Flip a zero', 'flip', 4, 4, 'Flip the whole board. Can it still be zero?'),
    charge('The missing charge', 'missing', 0, 3, 'What goes with −3 to make zero?'),
    charge('Lopsided', 'clear', 6, 2, 'Make a zero, then clear every pair.'),
    charge('Keep a negative', 'keep', 0, 2, 'Add both colours and keep the total at −2.'),
    charge('Beyond the mirror', 'missing', 0, 5, 'Fill the missing part of −5 + □ = 0.')
  ],
  reverse: [
    time('A missing gear', [20, 8, null], 15, 'Fix the missing gear. Make the machine show 15.'),
    time('Two missing gears', [20, null, null], 15, 'Choose two gears that make 15.'),
    time('Build the machine', [null, null, null], 15, 'Build a machine that makes 15.'),
    time('A moving part', [null, null, null], 15, 'Use x twice. Make 15 for every value of x.', { variable: true, skill: 'Generalising' }),
    time('Travel card', [50, 18, null], 39, 'A $50 card has $39 left. What discount did you get on an $18 ride?', { story: true, skill: 'Using a new context' }),
    time('More than the start', [8, null, null], 12, 'Can you finish with more than you started with?'),
    time('Another moving part', [null, null, null], 7, 'Use x twice. Always return 7.', { variable: true, skill: 'Generalising' })
  ],
  debug: [
    bug('The bracket bug', 'brackets', '“I can just erase these brackets.”', [10, 3, 0], ['Start', 'Take', 'Put back']),
    bug('Always smaller?', 'minus', '“Subtraction always makes a number smaller.”', [6, 2], ['Start', 'Subtract']),
    bug('Mega multiplier', 'times', '“Multiplying always makes the first number bigger.”', [3, 2], ['Start', 'Multiply by']),
    bug('The equals sign', 'equal', '“Only a single number can go after the equals sign.”', [7, 2, 4], ['Left', 'Right part A', 'Right part B']),
    bug('The moving gap', 'gap', '“Add the same amount to two numbers and their difference grows.”', [8, 4, 1], ['First', 'Second', 'Add to both']),
    bug('Garden fences', 'area', '“Same area always means the same perimeter.”', [3, 4, 4, 3], ['Width A', 'Height A', 'Width B', 'Height B']),
    bug('A solid rule?', 'trueGap', '“Add the same number to both sides of a subtraction. The difference stays the same.”', [8, 3, 2], ['First', 'Second', 'Shift both'], { trueRule: true }),
    bug('A change of sign', 'sum', '“Add the same number to two numbers and their sum stays the same.”', [8, 3, 0], ['First', 'Second', 'Shift both'])
  ]
}

export function nextSimilar(world, index, runs = []) {
  const set = missions[world], current = set[index]
  if (!current) return 0
  let previous
  for (let step = 1; step < set.length; step++) {
    const i = (index + step) % set.length
    if (set[i].skill !== current.skill) continue
    previous ??= i
    if (!runs.some(r => r.id === world + '-' + i)) return i
  }
  return previous ?? (index + 1) % set.length
}

// Only small lists of whitelisted numbers can cross devices. A link contains
// a puzzle, never the child's history, comments or a saved solution.
const numbers = range(0, 20)
export const editors = {
  hopper: [
    ['Start', range(-5, 12), 4], ['Star', range(-5, 12), 5], ['Hops', [1, 2, 3, 4], 2],
    ['Device', [0, 1, 2, 3, 4], 0, ['None', 'Flip gate', 'Key', 'Rock', 'Double']], ['Key / rock', range(-5, 12), 7]
  ],
  balance: [['Weight A', range(1, 10), 3], ['Weight B', range(1, 10), 4], ['On the right', numbers, 5]],
  geometry: [['Start', range(-12, 12), -3], ['Shadow', range(-12, 12), 6]],
  xray: [['Start', numbers, 10], ['Outside', [-1, 1], -1, ['−', '+']], ['First', range(1, 10), 3], ['Second', range(-10, 10), -2]],
  zero: [['Blue (+)', range(0, 12), 5], ['Orange (−)', range(0, 12), 2]],
  reverse: [['Start', numbers, 12], ['Output', numbers, 9], ['Gaps', [2, 3], 2]],
  debug: [['Rule', range(0, missions.debug.length - 1), 0, missions.debug.map(m => m.title)]]
}
export function defaultParams(world) {
  return editors[world].map(([, , initial]) => initial)
}

export function customMission(world, params, free = false) {
  const spec = Object.hasOwn(editors, world) && editors[world]
  if (!spec || !Array.isArray(params) || params.length !== spec.length ||
      !spec.every(([, options], i) => options.includes(params[i]))) return null
  const [a, b, c, d, e] = params
  let m
  switch (world) {
    case 'hopper': {
      const extras = [{}, { flip: true }, { key: e }, { wall: e }, { repeat: 2 }][d]
      m = hop('My route', a, b, c, extras)
      if (!free && !solutions(m, 1).length) return null
      break
    }
    case 'balance':
      if (!free && a + b === c) return null
      m = weigh('My balance', [a, b], c ? [c] : [], 'Make the pans level.', { remove: a + b < c })
      break
    case 'geometry': {
      const values = new Set([a])
      for (let i = 0; i < 6; i++) for (const n of [...values]) for (const f of factors) {
        const path = scaleArrow(n, [f])
        if (path) values.add(path[1])
      }
      if (!free && (!values.has(b) || (a === b && a === 0))) return null
      m = arrow('My shadow', a, b, `Fit the shadow at ${b}.`)
      break
    }
    case 'xray': m = workshop('My box', [a, group(b, c, d)], [a, b * d, b * c]); break
    case 'zero':
      if (!free && !a && !b) return null
      m = charge('My charges', 'clear', a, b, 'Make a zero, then clear every pair.')
      break
    case 'reverse': m = time('My machine', [c === 3 ? null : a, null, null], b, `Make the machine show ${b}.`); break
    case 'debug': m = { ...missions.debug[a] }; break
  }
  return { ...m, settings: [...params] }
}

export function describe(world, m) {
  if (m.relay) return `Route relay · Match ${m.reference.expression} on a scale`
  switch (world) {
    case 'hopper': return `${m.start} to ${m.goal} · ${m.hops} ${m.hops === 1 ? 'hop' : 'hops'}` +
      (m.flip ? ' · flip' : m.repeat ? ' · repeat' : m.key != null ? ` · key ${m.key}` : m.wall != null ? ` · rock ${m.wall}` : '')
    case 'balance': return `${fmt(m.left)}   ?   ${fmt(m.right)}`
    case 'geometry': return `${m.start} to ${m.goal}`
    case 'xray': return `${m.start[0]} ${m.start[1].sign === 1 ? '+' : '−'} (${fmt(m.start[1].items)})`
    case 'zero': return `+${m.plus} and −${m.minus}`
    case 'reverse': return `${machineText(m.parts.map(n => n ?? '□'))} = ${m.goal}`
    case 'debug': return m.claim
  }
}

export function linkCode(world, params) {
  return `#puzzle/${world}/${params.join(',')}`
}
export function missionLink(hash) {
  const match = /^#lab\/([a-z]+)(?:\/([1-9]\d?))?$/.exec(hash)
  if (!match || !Object.hasOwn(missions, match[1])) return null
  const world = match[1], index = Number(match[2] || 1) - 1
  return missions[world][index] ? { world, index } : null
}
export function parseCode(hash) {
  if (typeof hash !== 'string') return null
  if (hash.startsWith('#relay/')) return parseRelay(hash)
  const matches = /^#puzzle\/([a-z]+)\/(-?\d{1,2}(?:,-?\d{1,2}){0,4})$/.exec(hash)
  if (!matches) return null
  const world = matches[1], m = customMission(world, matches[2].split(',').map(Number))
  return m ? { world, m } : null
}
