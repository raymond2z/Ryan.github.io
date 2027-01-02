import { canWeigh, positions, replayable, reading } from './math.js'

const startPan = n => n ? [n] : []
const weightsFor = r => r.terms.length <= 8 && r.terms.every(n => n > 0) ? r.terms : startPan(r.value)
export function bridgeScale(first, second = null, source = 'number line') {
  if (!canWeigh(first)) return null
  if (second && first.value === second.value && !replayable(second) && replayable(first)) {
    ;[first, second] = [second, first]
  }
  const rebuild = second && first.value === second.value && replayable(second) ? second.terms.slice(1) : null
  const firstStop = rebuild ? second.terms[0] : 0
  const count = !rebuild && first.value > 1 && first.value <= 20 ? 2 : null
  return {
    title: 'My idea on a scale', skill: 'Switching models', source, reference: first,
    left: weightsFor(first), right: startPan(firstStop), side: 1, firstStop, rebuild, count,
    task: rebuild ? 'Build the second route on the right pan.' :
      count ? 'Match the left pan with two weights.' :
        first.value === 0 ? 'Add weight, then take it away to get back to zero.' : 'Match the left pan on the right.',
    code: JSON.stringify([first.terms, rebuild, firstStop])
  }
}

export const fitsLine = r => Number.isInteger(r?.value) && r.value >= -12 && r.value <= 20

// Let the child reconstruct the other side of an equality. Longer expressions
// still make a playable puzzle by using a shorter path with the same value.
export function bridgeLine(first, second, source = 'balance') {
  if (!fitsLine(first)) return null
  const goal = first.value
  const candidate = [second, first].find(x => x && x.value === goal && x.terms.length > 1 &&
    x.terms.length <= 5 && x.terms.slice(1).every(n => n && Math.abs(n) <= 10) &&
    new Set(x.terms.slice(1).map(Math.abs)).size <= 3 &&
    positions(x.terms).every(n => n >= -12 && n <= 20))
  const fallback = goal > 1 ? [goal - 3, 1, 2] : [goal + 3, -1, -2]
  const [start, ...moves] = candidate?.terms || fallback
  const tiles = [...new Set([...moves.map(Math.abs), 1, 2, 3])].slice(0, 3).sort((a, b) => a - b)
  return { title: 'My idea on a line', skill: 'Switching models', start, goal, hops: moves.length,
    tiles, source, reference: first, code: JSON.stringify([first.terms, candidate?.terms]) }
}

// Encode only mathematical quantities. A partner sees the stops on a path
// and has to translate them into actions on the balance.
export function relayCode(a, b) {
  const left = a?.terms, right = b?.terms
  if (!left || !right || !canWeigh(a) || !replayable(b) || a.value !== b.value ||
      left.length < 2 || left.length > 10 || left.some(n => Math.abs(n) > 20) ||
      left.join(',') === right.join(',')) return ''
  return `#relay/${left.join(',')}/${right.join(',')}`
}

export function parseRelay(hash) {
  const match = /^#relay\/(-?\d{1,2}(?:,-?\d{1,2}){1,9})\/(-?\d{1,2}(?:,-?\d{1,2}){1,9})$/.exec(hash)
  if (!match) return null
  const a = reading(match[1].split(',').map(Number)), b = reading(match[2].split(',').map(Number))
  if (relayCode(a, b) !== hash) return null
  return { world: 'balance', m: { ...bridgeScale(a, b), title: 'Route relay', relay: true } }
}
