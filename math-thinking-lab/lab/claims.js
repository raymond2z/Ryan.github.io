import { fmt, num, factor, reading } from './math.js'

export function limits(m, i) {
  if (m.rule === 'area') return [1, 10]
  if (m.rule === 'equal') return [0, i ? 12 : 24]
  if (['sum', 'trueGap', 'gap'].includes(m.rule) && i === 2) return [m.rule === 'gap' ? 1 : -9, 9]
  return [-9, 15]
}

// A tested instance can rule out a universal claim. A finite collection of
// matching instances is never reported as a proof.
export function testClaim(rule, params) {
  const [a, b, c, d] = params
  const A = num(a), B = factor(b), C = factor(c ?? 0)
  const minus = `${A} − ${B}`
  const pair = (sample, other, broke, match, reason, eligible = true) =>
    ({ sample, other, broke, match, reason, eligible })
  switch (rule) {
    case 'brackets':
      return pair(reading([a, -b, c], `${A} − (${num(b)} − ${C})`),
        reading([a, -b, -c], `${minus} − ${C}`), c !== 0,
        'They agree on this test. What happens when the last gear moves away from zero?',
        'The minus outside reverses both signs. The last term is added back, even when that term is negative.')
    case 'repaired':
      return pair(reading([a, -b, c], `${A} − (${num(b)} − ${C})`),
        reading([a, -b, c], `${minus} + ${C}`), false,
        'The new rule works here. Try a different last number.',
        'Subtracting the box reverses both signs. This is why the repaired rule works for every box.')
    case 'minus':
      return pair(reading([a]), reading([a, -b], minus), a - b >= a,
        'It got smaller this time. Can it stay the same or grow?',
        'Taking away a positive amount makes it smaller. Subtracting zero keeps it, and subtracting a negative makes it bigger.')
    case 'times':
      return pair(reading([a]), reading([a * b], `${A} × ${B}`), a * b <= a,
        'The product is bigger here. Try a special multiplier.',
        b === 0 ? 'Multiplying by zero always gives zero.' :
          b === 1 ? 'Multiplying by one keeps the same number.' :
            a === 0 ? 'Zero multiplied by any number stays zero.' :
              'Compare the product with the start on a number line. A minus sign can reverse the direction.')
    case 'equal':
      return pair(reading([a]), reading([b, c]), a === b + c,
        'First make both sides equal. The right side can have two pieces.',
        'An equals sign means both sides have the same value. Either side can have more than one piece.', a === b + c)
    case 'gap':
    case 'trueGap':
    case 'sum': {
      const op = rule === 'sum' ? 1 : -1
      const left = reading([a, op * b], `${A} ${op > 0 ? '+' : '−'} ${B}`)
      const right = reading([a + c, op * (b + c)], `(${fmt([a, c])}) ${op > 0 ? '+' : '−'} (${fmt([b, c])})`)
      return pair(left, right, rule === 'gap' ? right.value <= left.value : right.value !== left.value,
        rule === 'trueGap' ? 'The gap stayed the same here. Can you explain why for any shift?' : 'Try a different shift.',
        rule === 'sum' ? 'Shifting both amounts by the same number changes the sum by twice that number.' :
          'Both endpoints move the same distance in the same direction. The gap stays exactly the same.')
    }
    case 'area': {
      const equalArea = a * b === c * d
      const perim = (w, h) => reading([w, h, w, h], `2 × (${w} + ${h})`)
      return pair(perim(a, b), perim(c, d), equalArea && a + b !== c + d,
        !equalArea ? 'First make the areas equal. Count the squares in each garden.' :
          'Both fences match here. Try making one garden longer and narrower.',
        'The same number of squares can form a long row or a compact rectangle. Their fences can have different lengths.', equalArea)
    }
    default: throw new Error('Unknown claim')
  }
}
