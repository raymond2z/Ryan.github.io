import test from 'node:test'
import assert from 'node:assert/strict'
import { missions, worlds, customMission, defaultParams, parseCode, linkCode, missionLink } from '../lab/challenges.js'
import { bridgeScale, bridgeLine, relayCode } from '../lab/bridges.js'
import { balance, weighing } from '../lab/balance.js'
import { arrowReading } from '../lab/geometry.js'
import { zero } from '../lab/workshop.js'
import {
  sum, group, range, positions, reading, route, solutions, commands, scaleResult, changePan, applyWeight,
  canWeigh, replayable, transform, expand, counterMove, zeroResult, arrowResult, machineValue, machineRule
} from '../lab/math.js'
import { testClaim } from '../lab/claims.js'
import { weights, transforms, multipliers, counterActions, machines, experiments } from './examples.mjs'

// Independent simulation. Reusing route() to compute the expected results
// would miss an incorrect sign, late key, blocked crossing or portal order.
function landings(m, input) {
  const path = [m.start]
  let used = false, blocked = false
  for (let j = 0; j < (m.repeat || 1); j++) {
    for (const amount of input) {
      const previous = path.at(-1)
      const value = previous + (m.flip ? -amount : amount)
      if (m.wall != null && (previous - m.wall) * (value - m.wall) <= 0) blocked = true
      path.push(value)
      if (!used && value === m.portal) { used = true; path.push(value + m.boost) }
    }
  }
  const valid = !blocked && (m.portal == null || used) &&
    (m.key == null || path.slice(1, -1).includes(m.key)) && path.at(-1) === m.goal
  return { valid, path }
}
function* sequences(m, xs = []) {
  if (xs.length && (m.max || xs.length === m.hops)) yield xs
  if (xs.length < m.hops) for (const n of commands(m)) yield* sequences(m, [...xs, n])
}
test('Each Star Hopper mission has a valid route, and every candidate has the correct path and outcome', () => {
  assert.equal(missions.hopper.length, 28)
  for (const m of missions.hopper) {
    const hits = []
    for (const seq of sequences(m)) {
      const actual = route(m, seq), { valid, path } = landings(m, seq)
      assert.deepEqual(actual.path, path, m.title)
      assert.deepEqual(positions(actual.sample.terms), path)
      assert.equal(actual.won, valid, m.title)
      if (valid) hits.push(seq)
    }
    assert.ok(hits.length > 0, m.title)
    assert.deepEqual(solutions(m), hits)
    assert.ok(!route(m, []).won)
  }
  const [key, rock] = missions.hopper.slice(8)
  assert.ok(route(key, [3, -2]).won)
  assert.ok(!route(key, [-2, 3]).won)
  assert.ok(route(rock, [-2, 3]).won)
  assert.ok(!route(rock, [3, -2]).won)
  assert.equal(route(missions.hopper[12], [3, -2]).sample.expression, '10 − (3 − 2)')
  assert.deepEqual(route(missions.hopper[16], [3, 2]).path, [1, 4, 7, 9])
  assert.deepEqual(route(missions.hopper[19], [-1, -2]).path, [8, 7, 5, 4, 2])
})

function playScale(m, moves) {
  const s = balance.init(m)
  for (const move of moves) {
    if (move === 'open') { s.board.open = true; continue }
    s.board = weighing(m, s, m.side, move)
    assert.ok(s.board, m.title)
    assert.ok(s.board.pans.every(pan => pan.every(n => n > 0)))
  }
  return scaleResult(m, s.board)
}
test('Each balance task is playable and enforces its own extra condition', () => {
  missions.balance.forEach((m, i) => {
    assert.equal(playScale(m, []).won, false, m.title)
    assert.ok(playScale(m, weights[i]).won, m.title)
  })
  assert.equal(playScale(missions.balance[3], [3, 4]).reason, 'count')
  assert.equal(playScale(missions.balance[9], [5]).reason, 'box')
  assert.equal(playScale(missions.balance[6], [-2]).reason, 'total')
  assert.equal(weighing(missions.balance[7], balance.init(missions.balance[7]), 'both', -3), null)
  assert.equal(applyWeight([[2], [6]], 'both', -3), null)
  for (const a of range(1, 12)) for (const b of range(1, 12)) {
    for (const take of range(0, a + b)) {
      const pan = changePan([a, b], -take)
      assert.equal(sum(pan), a + b - take)
      assert.ok(pan.every(n => n > 0))
    }
  }
})

test('Moving across representations preserves values and requires the actual stops', () => {
  const a = reading([10, -3, 2]), b = reading([10, -2, 1])
  const m = bridgeScale(a, b)
  assert.deepEqual(m.left, [9])
  assert.deepEqual(m.right, [10])
  assert.equal(playScale(m, [-1]).reason, 'rebuild')
  assert.ok(playScale(m, [-2, 1]).won)
  assert.ok(route(bridgeLine(a, b), [-2, 1]).won)
  const hash = relayCode(a, b)
  assert.equal(hash, '#relay/10,-3,2/10,-2,1')
  assert.ok(playScale(parseCode(hash).m, [-2, 1]).won)
  assert.equal(bridgeScale(reading([2, -5])), null)
  assert.equal(replayable(reading([1, -3, 5])), false)
  assert.equal(bridgeScale(a, reading([1, -3, 11])).rebuild[0], -3)
  assert.equal(relayCode(a, a), '')
  for (const total of range(-12, 20)) {
    const line = bridgeLine(reading([total]))
    assert.ok(solutions(line, 1).length)
    assert.equal(line.goal, total)
    if (total < 0) continue
    const scale = bridgeScale(reading([total]))
    const moves = total === 0 ? [1, -1] : total === 1 ? [1] : [Math.floor(total / 2), Math.ceil(total / 2)]
    assert.ok(playScale(scale, moves).won)
  }
  for (const m of missions.hopper) for (const solution of solutions(m)) {
    const r = route(m, solution).sample
    if (!canWeigh(r) || !replayable(r)) continue
    const experiment = bridgeScale(reading([r.value]), r)
    assert.ok(playScale(experiment, r.terms.slice(1)).won)
  }
})

test('Geometry only allows supported integral lengths and preserves order of operations', () => {
  missions.geometry.forEach((m, i) => {
    assert.ok(arrowResult(m, multipliers[i]), m.title)
    assert.equal(arrowReading(m.start, multipliers[i]).value, m.goal)
  })
  assert.ok(!arrowResult(missions.geometry[1], [2, .5]))
  assert.ok(!arrowResult(missions.geometry[3], []))
  assert.equal(customMission('geometry', [5, 7]), null)
  assert.equal(customMission('geometry', [0, 1]), null)
})

test('Every X-Ray rewrite keeps the value, including pack, flip, split, swap, combine and cancel', () => {
  missions.xray.forEach((m, i) => {
    let terms = m.start
    for (const [op, a, b] of transforms[i]) {
      terms = transform(terms, op, a, b)
      assert.ok(terms, m.title)
      assert.equal(sum(expand(terms)), sum(expand(m.start)))
    }
    assert.deepEqual(terms, m.finish)
  })
  for (const x of range(-10, 10)) for (const y of range(-10, 10)) {
    const terms = [3, group(-1, x, y)]
    const expected = 3 - (x + y)
    for (const op of ['unpack', 'flip', 'swap', 'combine']) {
      assert.equal(sum(expand(transform(terms, op, 1, 0))), expected)
    }
    assert.equal(!!transform([x, y], 'cancel', 0, 1), x + y === 0)
  }
  assert.equal(transform([2, 3, 4], 'pack', 0, 2), null)
  assert.equal(transform([3, 2], 'split', 0, undefined, 3), null)
})

test('Clearing pairs, adding zero and flipping zero are different actions', () => {
  missions.zero.forEach((m, i) => {
    const initial = zero.init(m).board
    assert.ok(!zeroResult(m, initial))
    const b = counterActions[i].reduce(counterMove, initial)
    assert.ok(zeroResult(m, b), m.title)
  })
  const m = missions.zero[3]
  assert.ok(!zeroResult(m, [1, 'flip', 1].reduce(counterMove, zero.init(m).board)))
  for (const plus of range(0, 12)) for (const minus of range(0, 12)) {
    if (plus + minus === 0) continue
    const b = { plus, minus, flips: 0, cancelled: 0 }
    const flipped = counterMove(b, 'flip')
    assert.equal(flipped.minus - flipped.plus, plus - minus)
    if (plus && minus) {
      const paired = counterMove(b, 'all')
      assert.equal(paired.plus - paired.minus, plus - minus)
    }
  }
})

test('The moving gear must cancel symbolically, independent of test inputs', () => {
  missions.reverse.forEach((m, i) => {
    const parts = machines[i]
    m.parts.forEach((v, j) => { if (v != null) assert.equal(parts[j], v) })
    if (m.variable) assert.ok(machineRule(parts, m.goal).won)
    else assert.equal(machineValue(parts), m.goal)
  })
  assert.ok(!machineRule([15, 8, 8], 15).won)
  assert.ok(!machineRule(['x', 8, 8], 15).won)
  assert.ok(machineRule(['x', 'x', 15], 15).won)
  assert.ok(!machineRule(['x', 15, 'x'], 15).won)
})

test('The bug bench respects preconditions, exceptions and the true rule', () => {
  missions.debug.forEach((m, i) => {
    const r = testClaim(m.rule, experiments[i])
    assert.equal(r.broke, !m.trueRule, m.title)
    assert.ok(r.eligible)
  })
  assert.equal(testClaim('area', [2, 3, 4, 4]).eligible, false)
  assert.equal(testClaim('area', [4, 3, 3, 4]).broke, false)
  assert.equal(testClaim('equal', [7, 4, 4]).broke, false)
  for (const a of range(-9, 15)) for (const b of range(-9, 15)) for (const shift of range(-9, 9)) {
    const r = testClaim('trueGap', [a, b, shift])
    assert.ok(!r.broke)
    assert.equal(r.sample.value, r.other.value)
    assert.equal(testClaim('brackets', [a, b, shift]).broke, shift !== 0)
  }
})

test('Only playable numeric challenges round-trip in links', () => {
  assert.deepEqual(missionLink('#lab/hopper/6'), { world: 'hopper', index: 5 })
  assert.deepEqual(missionLink('#lab/balance'), { world: 'balance', index: 0 })
  for (const key of ['#lab/hopper/0','#lab/balance/13','#lab/constructor','#lab/zero/8foo']) assert.equal(missionLink(key), null)
  for (const w of Object.keys(worlds)) {
    const params = defaultParams(w)
    const m = customMission(w, params)
    assert.ok(m, w)
    assert.deepEqual(parseCode(linkCode(w, params)), { world: w, m })
    assert.equal(customMission(w, [...params, 0]), null)
  }
  for (const s of ['#puzzle/hopper/0,10,1,0,1', '#puzzle/hopper/4,5,2,3,4', '#puzzle/balance/2,4,6',
    '#puzzle/zero/0,0', '#puzzle/constructor/1', '#puzzle/geometry/1,99', '#puzzle/debug/20',
    '#puzzle/reverse/1,2,3<script>', '#relay/3,2,3/3,5,1', '#relay/-1,-1/3,-5', '#relay/4,2/4,2',
    '#relay/1,2/2,-4,5', 2, undefined, '', 'not an activity']) assert.equal(parseCode(s), null, String(s))
})
