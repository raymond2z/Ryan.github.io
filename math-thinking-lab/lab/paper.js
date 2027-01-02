import { describe, parseCode, worlds } from './challenges.js'
import { num, positions, writeTerms } from './math.js'
import { art, esc, select, tool } from './ui.js'

// Prompts leave the representation to the learner. The optional worked example
// stays on the screen so a printed copy can be passed to someone else.
export const paperChallenges = {
  hopper: {
    title: 'Two routes, one star',
    story: 'Pip starts at 10. Catch the star at 9 in exactly two hops. Each hop can go left or right by 1, 2 or 3 spaces.',
    focus: '10  →  □  →  9',
    plan: 'Draw two routes with different middle stops. Label each hop.',
    next: 'Write one route on each side of an equals sign. Why does it work?',
    answer: '10 − 3 + 2 = 10 − 2 + 1. Pip stops at 7 or 8 along the way. Both routes finish at 9.',
    ask: 'If the stop at 7 closes, which route can you still take?'
  },
  balance: {
    title: 'A parcel on the scale',
    story: 'A sealed parcel and a weight of 3 balance two weights of 4 and 5. The parcel must stay shut.',
    focus: '□ + 3 = 4 + 5',
    plan: 'Draw what you would take off each pan to find the weight of the parcel.',
    next: 'Find a different pair of weights for the right pan. Show that the parcel still fits.',
    answer: 'The right pan weighs 9. Take 3 from each pan to leave 6. A 2 and a 7 can replace the 4 and the 5.',
    ask: 'Can you point to the same change on both sides?'
  },
  geometry: {
    title: 'Turn towards the shadow',
    story: 'An arrow points 3 spaces left from zero. Its shadow points 6 spaces right. Try multiplying by 2, −1 or −2.',
    focus: '−3  →  +6',
    plan: 'Fit the shadow in one move. Then find a way using two moves.',
    next: 'Draw the arrow after each move. Which move changes direction without changing length?',
    answer: '(−3) × (−2) = 6. Another path is −3 to −6 to 6. Multiplying by −1 gives a half turn with the same length.',
    ask: 'What happens if you turn first and stretch second?'
  },
  xray: {
    title: 'The backwards box',
    story: 'The box says to go 3 spaces right, then 2 left. Pip is at 10. The minus sign outside reverses both moves.',
    focus: '10 − (3 − 2)',
    plan: 'Show both moves after the reversal. Write the same value without brackets.',
    next: 'Move the last piece to the front of the two hops. What sign must travel with it?',
    answer: '10 − (3 − 2) = 10 − 3 + 2 = 10 + 2 − 3. Reversing the whole box changes both signs.',
    ask: 'Would simply rubbing out the brackets work? Show me.'
  },
  zero: {
    title: 'A busy kind of zero',
    story: 'You have seven positive counters. You can add positive and negative counters. One of each kind makes a zero pair.',
    focus: '7 + □ + □ = 7',
    plan: 'Draw a way to add both kinds and keep the total at 7. Circle each new pair.',
    next: 'Make three more pairs. Flip the signs of just those pairs. Has the total changed?',
    answer: '7 + 2 + (−2) = 7. Three more pairs add zero. Reversing each pair gives (−1) + 1, which still sums to zero.',
    ask: 'Can you make zero with ten counters?'
  },
  reverse: {
    title: 'Keep the machine at 15',
    story: 'This machine starts with 20. It takes an amount away and then gives some back. Choose a number for each empty gear.',
    focus: '20 − (□ − □) = 15',
    plan: 'Find two different pairs of gears that work. Show how you changed the first pair to get the second.',
    next: 'Let a friend choose the first gear from 5 to 20. How can you always choose the second?',
    answer: '20 − (8 − 3) and 20 − (9 − 4) both give 15. The second gear must be 5 less than the first.',
    ask: 'Can you explain the rule before hearing your friend’s number?'
  },
  debug: {
    title: 'Two gardens, two fences',
    story: 'Pip thinks that gardens with the same area always need the same length of fence. Build rectangles from 12 unit squares.',
    focus: '12 squares in each garden',
    plan: 'Draw two different rectangles. Count squares inside and unit edges around the outside.',
    next: 'Is Pip’s rule always true? Use your gardens to explain how you know.',
    answer: 'A 3 by 4 garden has perimeter 14. A 2 by 6 garden has perimeter 16. Each covers 12 squares. One exception breaks the rule.',
    ask: 'Would turning the 3 by 4 garden give a new fence length?'
  }
}
function puzzleCopy(world, m) {
  const offer = {
    hopper: 'Each hop can go left or right by 1, 2 or 3 spaces. A flip gate reverses every hop. A rock cannot be touched or crossed.',
    balance: m.relay ? 'The left pan has the value shown. On the right, add or take away weight to follow these stops.' : 'Add to or take from the right pan until both pans balance.',
    geometry: 'Make the arrow fit its shadow. Use any combination of ×2, ×3, ×½, ×0, ×(−1) and ×(−2). Keep each stop a whole number from −12 to 12.',
    xray: 'Rewrite the box to match the target. Take the sign of each piece with it.',
    zero: 'Add enough counters to pair every positive with a negative. Circle every pair.',
    reverse: 'Fill each empty gear with a whole number from 0 to 20. Can you find another solution?',
    debug: 'Test Pip’s rule on numbers or shapes you choose. Can you find an exception or explain why it always works?'
  }
  let focus = describe(world, m)
  if (m.relay) focus = m.reference.expression + '  ·  ' + positions([m.firstStop, ...m.rebuild]).map(num).join(' → ')
  if (world === 'xray') focus += '  →  ' + writeTerms(m.finish)
  if (world === 'hopper') {
    offer.hopper = 'Each arrow goes left or right by 1, 2 or 3 spaces.' +
      (m.flip ? ' Reverse every arrow.' : m.repeat ? ' Repeat the whole sequence twice in all.' :
        m.wall != null ? ' Avoid touching or crossing the rock.' : m.key != null ? ' Land on the key before the star.' : '')
    focus = focus.replace('hops · repeat', 'arrows · repeat').replace('hop · repeat', 'arrow · repeat')
  }
  return { title: m.relay ? 'Pass the puzzle' : 'A puzzle for a friend',
    story: offer[world], focus,
    plan: 'Draw or write one way to solve this puzzle. Show each change.',
    next: 'Change one thing. Give your new puzzle to a friend. How did their idea differ from yours?' }
}

export function openPaper(app, choice = 'hopper') {
  const custom = parseCode(choice)
  const world = custom?.world || (Object.hasOwn(worlds, choice) ? choice : 'hopper')
  const task = custom ? puzzleCopy(world, custom.m) : paperChallenges[world]
  const prompt = (i, question) => `<div class="paper-part"><h3><b>${i}</b>${esc(question)}</h3><div class="draw-space"></div></div>`
  app.show('Paper challenges', 'Printer', `<div class="split no-print">
    ${custom ? tool('bookTab', 'Puzzle', 'My puzzles', { value: 'puzzles', cls: 'soft' }) :
      select('paperChoice', 'Lab', Object.keys(worlds), world, 0, Object.values(worlds).map(w => w.name))}
    ${tool('print', 'Printer', 'Print puzzle', { cls: 'primary' })}</div>
    <article class="sheet">
      <div class="paper-title"><div><small>Math Thinking Lab  ·  ${esc(worlds[world].name)}</small><h2>${esc(task.title)}</h2></div>${art('pip')}</div>
      <p>${esc(task.story)}</p><div class="paper-focus">${esc(task.focus)}</div>
      ${prompt(1, task.plan)}${prompt(2, task.next)}
      <div class="paper-end">Show your idea to a partner. Ask how they would start.</div>
    </article>
    ${task.answer ? `<details class="note no-print"><summary>One possible solution</summary><p>${esc(task.answer)}</p><p>${esc(task.ask)}</p></details>` : ''}
    <p class="subtle no-print">Use a blank page or print this challenge. Only the puzzle goes on paper.</p>`, 'paper')
}
