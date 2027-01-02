// All models use signed numbers. The text shown to a player is never re-parsed.
export const sum = values => values.reduce((s, v) => s + v, 0)
export const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => i + from)
export const num = n => String(n).replace('-', '−')
export const signed = n => n < 0 ? num(n) : '+' + n
export const factor = n => n < 0 ? `(${num(n)})` : n === 0.5 ? '½' : num(n)
export const fmt = terms => terms.map((n, i) => i ? `${n < 0 ? '−' : '+'} ${Math.abs(n)}` : num(n)).join(' ') || '0'
export const positions = terms => terms.map((_, i) => sum(terms.slice(0, i + 1)))
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// A reading connects an expression, its value and a genuine additive path.
// Multiplication, powers etc. may have a different expression from the path.
export function reading(terms, expression = fmt(terms)) {
  return { terms: [...terms], expression, value: sum(terms) }
}

export function commands(m) {
  const steps = m.tiles ?? [1, 2, 3]
  return [...steps.map(n => -n).reverse(), ...steps]
}

export function route(m, input) {
  const path = [m.start]
  const steps = []
  const add = (amount, kind, i) => {
    const from = path.at(-1), to = from + amount
    const blocked = m.wall != null && Math.min(from, to) <= m.wall && m.wall <= Math.max(from, to)
    path.push(to)
    steps.push({ from, to, amount, kind, i, blocked })
  }
  let portal = false
  for (let j = 0; j < (m.repeat || 1); j++) {
    for (const [i, command] of input.entries()) {
      add(m.flip ? -command : command, m.flip ? 'flip' : j ? 'repeat' : 'hop', i)
      if (!portal && m.portal != null && path.at(-1) === m.portal) {
        portal = true
        add(m.boost, 'portal', i)
      }
    }
  }
  const terms = [m.start, ...steps.map(s => s.amount)]
  const end = path.at(-1)
  let expression = fmt(terms)
  if (input.length && m.flip) expression = `${num(m.start)} − (${fmt(input)})`
  if (input.length && m.repeat) expression = `${num(m.start)} + ${m.repeat} × (${fmt(input)})`
  const key = m.key == null || path.slice(1, -1).includes(m.key)
  const blocked = steps.some(s => s.blocked)
  const enough = m.max ? input.length > 0 && input.length <= m.hops : input.length === m.hops
  const reason = !enough ? 'length' : blocked ? 'wall' : !key ? 'key' : m.portal != null && !portal ? 'portal' :
    end === m.goal ? '' : m.flip && m.start + sum(input) === m.goal ? 'flip' :
    end === 2 * m.start - m.goal ? 'direction' : path.slice(1, -1).includes(m.goal) ? 'early' : 'distance'
  return { path, steps, key, portal, blocked, end, reason, won: !reason, sample: reading(terms, expression) }
}

export function solutions(m, limit = Infinity) {
  const hits = [], tiles = commands(m)
  function walk(prefix) {
    if (hits.length >= limit) return
    if (prefix.length && (m.max || prefix.length === m.hops) && route(m, prefix).won) hits.push(prefix)
    if (prefix.length < m.hops) for (const n of tiles) walk([...prefix, n])
  }
  walk([])
  return hits
}

// A scale measures non-negative quantities. Subtraction means taking blocks off.
// A remove may break one weight into smaller pieces, with no change to its value.
export function changePan(weights, amount) {
  if (amount >= 0) return amount ? [...weights, amount] : [...weights]
  let left = -amount
  if (sum(weights) < left) return null
  const next = [...weights], exact = next.lastIndexOf(left)
  if (exact !== -1) {
    next.splice(exact, 1)
    return next
  }
  while (left > 0) {
    const n = next.pop()
    if (n > left) next.push(n - left)
    left -= n
  }
  return next
}

export function applyWeight(pans, side, amount) {
  const next = pans.map((p, i) => side === 'both' || i === side ? changePan(p, amount) : [...p])
  return next.some(p => !p || sum(p) > 60 || p.length > 12) ? null : next
}

export function scaleResult(m, board) {
  const [a, b] = board.pans.map(sum), equal = a === b
  const target = m.total == null || a === m.total
  const changed = board.moves.length > 0 || board.open
  const rightCount = m.count == null || board.pans[m.side ?? 1].length === m.count
  const open = !m.box || board.open
  const matching = !m.rebuild || same(board.moves.map(move => move.amount), m.rebuild)
  const won = changed && equal && target && rightCount && open && matching
  const oneSide = m.side === 'both' && board.moves.length &&
    board.moves[0].side !== 'both' && board.moves.every(move => move.side === board.moves[0].side)
  const reason = !changed ? 'change' : !equal ? oneSide ? 'one-side' : a > b ? 'left' : 'right' :
    !target ? 'total' : !rightCount ? 'count' : !open ? 'box' : !matching ? 'rebuild' : ''
  return { won, a, b, equal, reason }
}

// The balance can host a student's actual expression when all partial masses fit.
// Static pans show net quantities, never a tile with a negative mass.
export function canWeigh(sample) {
  return !!sample && Number.isInteger(sample.value) && sample.value >= 0 && sample.value <= 60
}
export function replayable(sample) {
  return canWeigh(sample) && sample.terms.length > 1 && sample.terms.length <= 10 &&
    sample.terms.slice(1).every(n => Number.isInteger(n) && Math.abs(n) <= 10 && n !== 0) &&
    positions(sample.terms).every(n => n >= 0 && n <= 60)
}

// A grouped term stores the outside sign separately. Swapping terms always
// carries their signs with them. No transformation may change the total.
export const group = (sign, ...items) => ({ sign, items })
export const valueOf = term => typeof term === 'number' ? term : term.sign * sum(term.items)
export const expand = terms => terms.flatMap(t => typeof t === 'number' ? [t] : t.items.map(n => t.sign * n))
export function writeTerms(terms) {
  return terms.map((t, i) => {
    const n = typeof t === 'number' ? t : t.sign
    const sign = n < 0 ? '−' : i ? '+' : ''
    const body = typeof t === 'number' ? Math.abs(t) : `(${fmt(t.items)})`
    return sign + (i ? ' ' : '') + body
  }).join(' ') || '0'
}

export function transform(terms, op, index, other, split = 1) {
  const out = [...terms], t = out[index], u = out[other]
  if (t === undefined) return null
  const pair = u !== undefined && index !== other
  const a = Math.min(index, other), b = Math.max(index, other)
  const simple = typeof t === 'number'
  if (op === 'unpack' && !simple) out.splice(index, 1, ...expand([t]))
  else if (op === 'flip' && !simple) out[index] = group(-t.sign, ...t.items.map(n => -n))
  else if (op === 'split' && simple && Number.isInteger(split) && split && t !== split) {
    out.splice(index, 1, split, t - split)
  } else if (pair && op === 'swap') [out[a], out[b]] = [out[b], out[a]]
  else if (pair && op === 'pack' && b === a + 1 && simple && typeof u === 'number') {
    out.splice(a, 2, group(1, out[a], out[b]))
  } else if (pair && (op === 'combine' || op === 'cancel')) {
    const v = valueOf(t) + valueOf(u)
    if (op === 'cancel' && v !== 0) return null
    out.splice(b, 1)
    if (op === 'cancel' && out.length > 1) out.splice(a, 1)
    else out[a] = v
  } else return null
  if (out.length > 9 || expand(out).some(n => Math.abs(n) > 100)) return null
  if (sum(expand(terms)) !== sum(expand(out))) throw new Error('Rewrite changed the value')
  return out
}

export function counterMove(board, action) {
  let { plus, minus, flips, cancelled } = board
  let { zeroFlips = 0, addedPlus = 0, addedMinus = 0 } = board
  if (action === 'flip') {
    if (!plus && !minus) return null
    if (plus === minus) zeroFlips++
    ;[plus, minus] = [minus, plus]
    flips++
  } else if (action === 'pair' || action === 'all') {
    const pairs = Math.min(plus, minus, action === 'pair' ? 1 : Infinity)
    if (!pairs) return null
    plus -= pairs
    minus -= pairs
    cancelled += pairs
  } else {
    const n = Number(action)
    if (!Number.isInteger(n) || !n) return null
    if (n > 0) { plus += n; addedPlus += n }
    else { minus -= n; addedMinus -= n }
  }
  return plus <= 24 && minus <= 24 ? { plus, minus, flips, cancelled, zeroFlips, addedPlus, addedMinus } : null
}

export function zeroResult(m, board) {
  const { plus, minus, flips, cancelled } = board
  if (m.goal === 'clear') return plus + minus === 0 && cancelled >= Math.min(m.plus, m.minus)
  if (m.goal === 'build') return plus === m.size && minus === m.size
  if (m.goal === 'keep') return board.addedPlus > 0 && board.addedMinus > 0 &&
    plus - minus === m.plus - m.minus && plus > m.plus && minus > m.minus
  if (m.goal === 'flip') return board.zeroFlips > 0 && plus === minus && plus > 0
  if (m.goal === 'missing') return plus === minus && minus === m.minus && !flips
  return false
}

export const factors = [-2, -1, 0, 0.5, 2, 3]
export function scaleArrow(start, moves) {
  const path = [start]
  for (const f of moves) {
    const end = path.at(-1) * f
    if (!factors.includes(f) || !Number.isInteger(end) || Math.abs(end) > 12) return null
    path.push(end || 0)
  }
  return path
}
export function arrowResult(m, moves) {
  const path = scaleArrow(m.start, moves)
  if (!path || !moves.length) return false
  if (m.rule === 'double' && !same(moves, [-1, -1])) return false
  if (m.rule === 'return' && !path.some(n => n !== m.start)) return false
  if (m.rule === 'two' && moves.length !== 2) return false
  return path.at(-1) === m.goal
}

export const machineValue = ([a, b, c]) => a - (b - c)
export const machineText = ([a, b, c]) => `${num(a)} − (${num(b)} − ${num(c)})`
// For inputs a,b,c which may be x, both the constant and slope must match.
// A handful of successful numerical trials is not a proof.
export function machineRule(parts, target) {
  const evaluate = n => machineValue(parts.map(v => v === 'x' ? n : v))
  const constant = evaluate(0), slope = evaluate(1) - constant
  return { won: parts.includes('x') && slope === 0 && constant === target, constant, slope }
}
