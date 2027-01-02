import { icons } from './icons.js'
import { num, range, signed } from './math.js'
import { worlds } from './challenges.js'

export const $ = selector => document.querySelector(selector)
export const esc = value => String(value).replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch])
export function icon(name, size = 20) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`
}
export const art = (name, className = '') => `<img class="${className}" src="assets/${name}.svg" alt="" draggable="false">`
const symbols = { orbit: 'Orbit', box: 'Box', pair: 'Magnet', bug: 'Bug', clock: 'Clock3' }
export function worldIcon(world) {
  const { icon: name, color } = worlds[world]
  return `<span class="world-icon ${color}">${symbols[name] ? icon(symbols[name], 23) : art(name)}</span>`
}
export const disabled = bool => bool ? ' disabled' : ''
export const pressed = bool => ` aria-pressed="${!!bool}"`
export const named = title => ` aria-label="${esc(title)}" title="${esc(title)}"`
export function button(action, content, cls = 'soft', opts = {}) {
  const { label, value, off, active, attrs = '' } = opts
  return `<button type="button" class="${cls}" data-act="${action}"${value != null ? ` data-val="${esc(value)}"` : ''}${label ? named(label) : ''}${disabled(off)}${active != null ? pressed(active) : ''} ${attrs}>${content}</button>`
}
export function tool(action, glyph, label, opts = {}) {
  const { cls = 'plain', compact, size = 20 } = opts
  return button(action, icon(glyph, size) + (compact ? '' : `<span>${label}</span>`), cls, { label, ...opts })
}
export const undoReset = (undo, reset = undo) => `<div class="undo-tools">
  ${tool('undo', 'Undo2', 'Undo', { off: !undo })}
  ${tool('reset', 'RotateCcw', 'Reset', { off: !reset })}
</div>`
export const go = (label = 'Go!', off = false, action = 'run', glyph = 'Play') =>
  button(action, icon(glyph, 23) + label, 'action primary', { off })
export const pick = (action, items, chosen, label) => `<div class="segments" role="group" aria-label="${esc(label)}">${
  items.map(([value, text]) => button(action, text, 'seg', { active: value === chosen, value })).join('')
}</div>`
export function select(action, label, options, value, key, labels, cls = '') {
  const list = options.map((n, i) => `<option value="${esc(n)}" ${n === value ? 'selected' : ''}>${esc(labels?.[i] ?? num(n))}</option>`).join('')
  return `<label class="field ${cls}"><span>${esc(label)}</span><span class="select"><select data-change="${action}" data-key="${key}" aria-label="${esc(label)}">${list}</select>${icon('ChevronDown', 16)}</span></label>`
}
export function stepper(text, value, index, from, to, opts = {}) {
  const items = range(from, to)
  if (opts.variable) items.push('x')
  if (value === null) items.unshift(null)
  return `<div class="stepper">
    ${button('adjust', icon('Minus', 16), 'step-btn', { value: index + ':-1', label: `Decrease ${text}`, off: value === from || value === 'x' })}
    ${select('number', text, items.map(v => v ?? ''), value ?? '', index, items.map(n => n == null ? '□' : num(n)), 'step-field')}
    ${button('adjust', icon('Plus', 16), 'step-btn', { value: index + ':1', label: `Increase ${text}`, off: value === to || value === 'x' })}
  </div>`
}
export function tiles(action, values, opts = {}) {
  return values.map(n => button(action, signed(n), `tile ${n > 0 ? 'plus' : 'minus'}`, { value: n, off: opts.off?.(n) })).join('')
}

export function hintButton() {
  return tool('hint', 'Lightbulb', 'Hint', { cls: 'hint-btn' })
}
export const defaultViews = ['Picture', 'Sketch', 'Symbols']
export function caption(primary, aside = '') {
  return `<div class="caption"><span>${primary}</span>${aside}</div>`
}

export function sky() {
  return `<div class="sky" aria-hidden="true"><div class="stars"></div>${art('saturn', 'planet saturn')}${art('mars', 'planet mars')}
    <span class="planet moon"></span><i class="sky-glint glint-one"></i><i class="sky-glint glint-two"></i><i class="sky-glint glint-three"></i></div>`
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const sleep = ms => new Promise(resolve => setTimeout(resolve, reducedMotion() ? 0 : ms))
export function animate(el, frames, time = 400, options = {}) {
  if (reducedMotion() || !el?.animate) return Promise.resolve()
  return el.animate(frames, { duration: time, easing: 'ease-in-out', ...options }).finished.catch(() => {})
}

let audio = null
export function playTone(kind, on) {
  if (!on || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
    const frequencies = { win: [523, 659, 784, 1047], hop: [405, 560], left: [430, 355], right: [450, 545], click: [600], collect: [785, 1047], land: [315] }
    const duration = kind === 'win' ? .13 : .055
    for (const [i, hz] of (frequencies[kind] || frequencies.click).entries()) {
      const osc = audio.createOscillator(), gain = audio.createGain()
      const t = audio.currentTime + i * duration * .83
      osc.type = 'sine'
      osc.frequency.value = hz
      gain.gain.setValueAtTime(.00001, t)
      gain.gain.exponentialRampToValueAtTime(.072, t + .01)
      gain.gain.exponentialRampToValueAtTime(.00001, t + duration * 1.7)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + duration * 1.75)
    }
  } catch { /* Muted tablets and browsers without audio remain playable. */ }
}
export function speak(text) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false
  try {
    speechSynthesis.cancel()
    const line = new SpeechSynthesisUtterance(text.replaceAll('−', ' minus ').replaceAll('×', ' times '))
    line.lang = 'en-US'
    line.rate = .88
    speechSynthesis.speak(line)
    return true
  } catch { return false }
}
