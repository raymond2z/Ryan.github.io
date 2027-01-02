import { $, button, tool } from './ui.js'

// Store only the drawing itself. No timing, pressure, device or identity data.
const colours = [['Ink', '#303865'], ['Blue', '#1368ca'], ['Orange', '#c44d13'], ['Purple', '#7744d8']]
const width = 600, height = 282, limit = 2000, maxLines = 80

export function validDrawing(data) {
  if (!Array.isArray(data) || data.length > maxLines) return false
  let count = 0
  return data.every(line => {
    if (!Array.isArray(line) || line.length < 3 || line.length % 2 !== 1 || !colours[line[0]]) return false
    count += (line.length - 1) / 2
    return count <= limit && line.every((v, i) => Number.isInteger(v) && v >= 0 &&
      v <= (i === 0 ? colours.length - 1 : i % 2 ? width : height))
  })
}

const vector = line => 'M' + line.slice(1).join(' ') + (line.length === 3 ? ' h.1' : '')
const paths = lines => lines.map(line => `<path stroke="${colours[line[0]][1]}" d="${vector(line)}"/>`).join('')

export function sketch(lines, edit = false) {
  if (!validDrawing(lines)) return ''
  return `<svg class="sketch ${edit ? 'writable' : ''}" viewBox="0 0 ${width} ${height}" fill="none" stroke-linecap="round" stroke-linejoin="round"
    stroke-width="4.5" role="img" aria-label="${edit ? 'Drawing space. Use a finger or pointer to draw.' : 'Saved drawing'}">${paths(lines)}</svg>`
}
export function sketchField(lines) {
  return `<div class="drawing stack compact">
    <div class="split"><div class="flex left ink-options" role="group" aria-label="Pen colour">${
      colours.map(([label, col], i) => button('ink', `<i style="background:${col}"></i>`, 'ink',
        { value: i, active: i === 0, label: label + ' pen' })).join('')
    }</div>${tool('eraseStroke', 'Undo2', 'Undo', { cls: 'plain', off: !lines.length })}</div>
    ${sketch(lines, true)}<div class="drawing-limit subtle" role="status"></div></div>`
}

export function enableSketch(draft) {
  const area = $('.sketch.writable')
  const lines = draft.lines
  let drawing = null, stroke = null, pen = 0
  const count = () => lines.reduce((n, line) => n + (line.length - 1) / 2, 0)
  const point = event => {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(area.getScreenCTM().inverse())
    return [Math.min(width, Math.max(0, Math.round(p.x))), Math.min(height, Math.max(0, Math.round(p.y)))]
  }
  const undo = $('[data-act="eraseStroke"]')
  const feedback = () => {
    undo.disabled = !lines.length
    $('.drawing-limit').textContent = lines.length >= maxLines || count() >= limit ?
      'Page full. Save this idea or undo a line.' : ''
  }
  const pens = [...document.querySelectorAll('.ink')]
  for (const el of pens) el.addEventListener('click', () => {
    pen = +el.dataset.val
    for (const choice of pens) choice.setAttribute('aria-pressed', String(el === choice))
  })
  undo.addEventListener('click', () => {
    if (drawing != null || !lines.length) return
    lines.pop()
    area.lastElementChild?.remove()
    feedback()
  })
  area.addEventListener('pointerdown', e => {
    if (drawing != null || e.button !== 0 || lines.length >= maxLines || count() >= limit) return
    e.preventDefault()
    drawing = e.pointerId
    area.setPointerCapture(drawing)
    const line = [pen, ...point(e)]
    lines.push(line)
    stroke = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    stroke.setAttribute('stroke', colours[pen][1])
    stroke.setAttribute('d', vector(line))
    area.append(stroke)
    feedback()
  })
  area.addEventListener('pointermove', e => {
    if (e.pointerId !== drawing || count() >= limit) return
    const [x, y] = point(e), line = lines.at(-1)
    if (Math.hypot(line.at(-2) - x, line.at(-1) - y) < 2) return
    line.push(x, y)
    stroke.setAttribute('d', vector(line))
  })
  area.addEventListener('lostpointercapture', () => {
    drawing = null
    if (area.isConnected) feedback()
  })
  feedback()
}
