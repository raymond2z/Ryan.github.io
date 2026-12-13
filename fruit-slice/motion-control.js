'use strict';

// The game and the diagnostic pointer use the same 960 × 600 coordinate system.
// All timestamps are monotonic milliseconds. Only sample times determine gestures.
const MotionControl = (() => {
  const degree = Math.PI / 180;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const unit = v => {
    const length = Math.hypot(...v);
    return v.map(component => component / length);
  };
  const center = () => ({x: 480, y: 300});
  // Equal wrist angles cover equal fractions of the playfield on both axes.
  const travel = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 960 / 600);
  const maxGap = 350;

  // Carry tuning on the game/lab link, including when both pages are opened
  // directly from disk. Only settings go in the URL fragment.
  function linkTuning(gainId, modeId, xOnly) {
    const get = id => document.getElementById(id);
    const link = get('tuneLink');
    const gain = get(gainId), smoothing = get('smooth'), mode = get(modeId);
    const toggles = ['swap', 'flipX', 'flipY'];
    const incoming = new URLSearchParams(location.hash.slice(1));
    for (const [key, input] of [['gain', gain], ['smooth', smoothing]]) {
      const value = incoming.get(key);
      if (value && Number.isFinite(Number(value))) input.value = value;
    }
    for (const id of toggles) get(id).checked = incoming.get(id) === '1';
    if (incoming.get('axis') === 'x') mode.value = xOnly;
    return () => {
      const outgoing = new URLSearchParams();
      if (gain.value !== '1.5') outgoing.set('gain', gain.value);
      if (smoothing.value !== '55') outgoing.set('smooth', smoothing.value);
      for (const id of toggles) if (get(id).checked) outgoing.set(id, '1');
      if (mode.value === xOnly) outgoing.set('axis', 'x');
      link.hash = outgoing.toString();
    };
  }

  // The USB reader can deliver part of a frame or several frames in one read.
  // Re-synchronize after bad checksums and avoid replaying a long backlog as a swing.
  function usbFrames(onSample) {
    let tail = new Uint8Array(0);
    let pending = '', binary = false;
    const decoder = new TextDecoder();
    let previous = null;
    return (chunk, now = performance.now()) => {
      const data = new Uint8Array(tail.length + chunk.length);
      data.set(tail);
      data.set(chunk, tail.length);
      const frames = [];
      let i = 0;
      while (i < data.length) {
        if (data[i] !== 165 || (i + 1 < data.length && data[i+1] !== 90)) {
          i++;
          continue;
        }
        if (i + 15 > data.length) break;
        let sum = 0;
        for (let j = 0; j < 14; j++) sum += data[i+j];
        if ((sum & 255) !== data[i+14]) {
          i++;
          continue;
        }
        const view = new DataView(data.buffer, i+2, 12);
        frames.push([0,2,4,6,8,10].map(offset => view.getInt16(offset, true)));
        i += 15;
      }
      tail = data.slice(i);
      // The original text firmware sends M1,x,y,z,mx,my,mz. USB read boundaries
      // need not coincide with either a line or a binary packet.
      if (frames.length) {
        binary = true;
        pending = '';
      } else if (!binary) {
        const lines = (pending + decoder.decode(chunk, {stream: true})).split(/[\r\n]/);
        pending = lines.pop().slice(-128);
        for (const line of lines) {
          if (!/^M1(,-?\d{1,5}){6}$/.test(line.trim())) continue;
          const values = line.trim().split(',').slice(1).map(Number);
          if (values.every(v => v >= -32768 && v <= 32767)) frames.push(values);
        }
      }
      if (!frames.length) return pending;
      // The firmware carries no clock. Estimate sample spacing only within
      // the most recent read, and also report the actual delivery timestamp.
      const elapsed = previous === null ? 0 : now - previous;
      const spacing = elapsed > maxGap ? 0 : Math.min(80, elapsed / frames.length);
      const first = elapsed > maxGap ? frames.length - 1 : Math.max(0, frames.length - 5);
      for (let j = first; j < frames.length; j++) {
        onSample(frames[j], now - (frames.length - 1 - j) * spacing, now);
      }
      previous = now;
      return pending;
    };
  }

  // Coordinate axes tangent to the neutral gravity vector. They stay fixed in
  // the user's grip even if the board was pitched slightly during calibration.
  function basis(neutral) {
    const n = unit(neutral);
    const right = unit([1 - n[0]*n[0], -n[0]*n[1], -n[0]*n[2]]);
    return {right, forward: [0, -n[2] / right[0], n[1] / right[0]]};
  }

  function angles(vector, axes) {
    const direction = unit(vector);
    return [axes.right, axes.forward].map(axis =>
      Math.asin(clamp(dot(direction, axis), -1, 1)));
  }

  function filterAxis(axis, input, dt, smoothing, margin, deadzone) {
    // Smooth the signed velocity first. Small reversals should cancel instead
    // of making a noisy stationary controller look fast.
    const speed = (input - axis.raw) / dt;
    axis.raw = input;
    axis.speed += (speed - axis.speed) * (1 - Math.exp(-dt / 0.10));
    const intent = clamp((Math.abs(axis.speed) - 0.18) / 0.55, 0, 1);
    // Even a slow stroke should catch up when successive samples agree.
    // Cap each contribution so one delayed packet cannot establish a trend.
    if (speed * axis.trend <= 0) axis.trend = 0;
    axis.trend += Math.sign(speed) * Math.min(dt, 0.045);
    const sustained = clamp((Math.abs(axis.trend) - 0.16) / 0.08, 0, 1);
    const tau = smoothing * (0.33 - 0.29 * Math.max(intent, sustained * 0.64));
    axis.filtered += (input - axis.filtered) * (tau ? 1 - Math.exp(-dt / tau) : 1);
    // Lock a resting grip, but keep a continuous slope through the center
    // during a stroke. At larger angles the original sensitivity is preserved.
    const magnitude = Math.abs(axis.filtered);
    if (magnitude <= deadzone && Math.abs(input) <= deadzone && Math.abs(axis.speed) < 0.07) {
      axis.tracking = false;
      axis.output = 0;
      return;
    }
    if (!axis.tracking && magnitude <= deadzone + margin) return;
    axis.tracking = true;
    const target = axis.filtered - clamp(axis.filtered / 3, -deadzone, deadzone);
    axis.output = clamp(axis.output, target - margin, target + margin);
  }

  class TiltController {
    constructor() {
      this.settings = {
        gain: 1.5, horizontal: false, swap: false, flipX: false, flipY: false,
        smoothing: 0.55, flickThreshold: 350
      };
      this.reset();
    }

    reset() {
      this.lastPacket = null;
      this.interval = 60;
      this.calibrate();
    }

    calibrate() {
      this.neutral = null;
      this.samples = [];
      this.lastGood = null;
      this.motion = 0;
      this.pendingJump = null;
      this.from = this.target = center();
      this.rawPoint = center();
      this.duration = this.transitionTime();
      this.axes = [0, 1].map(() => ({
        raw: 0, filtered: 0, speed: 0, output: 0, tracking: false, trend: 0
      }));
      this.cancelGestures();
    }

    cancelGestures() {
      this.path = [];
      this.moveAnchor = null;
      this.moveUntil = this.sweepUntil = this.flickUntil = -Infinity;
    }

    configure(settings) {
      Object.assign(this.settings, settings);
      this.cancelGestures();
      this.from = this.target = this.project(this.axes.map(axis => axis.output));
    }

    project(pair) {
      const {gain, horizontal, swap, flipX, flipY} = this.settings;
      const [x, y] = swap ? [pair[1], pair[0]] : pair;
      const scale = gain / (1.5 * 1.3);
      return {
        x: clamp(480 + (flipX ? -1 : 1) * 960 * x * scale, 18, 942),
        y: horizontal ? 300 : clamp(300 + (flipY ? 1 : -1) * 600 * y * scale, 18, 582)
      };
    }

    collect(vector, t) {
      const samples = this.samples;
      samples.push({vector, t});
      while (samples[0].t < t - 1100) samples.shift();
      if (samples.length < 5 || t - samples[0].t < 800) return;
      const avg = [0,1,2].map(i =>
        samples.reduce((sum, s) => sum + s.vector[i], 0) / samples.length);
      const offsets = samples.map(({vector: v}) =>
        Math.hypot(v[0]-avg[0], v[1]-avg[1], v[2]-avg[2]));
      const noise = Math.sqrt(offsets.reduce((sum, d) => sum + d*d, 0) / offsets.length);
      if (noise > 45 || Math.max(...offsets) > 105 || Math.hypot(avg[1], avg[2]) < 300) return;
      this.neutral = avg;
      this.reference = basis(avg);
      this.rest = Math.hypot(...avg);
      this.flickBaseline = avg;
      this.deadzone = clamp(1.4 * noise / this.rest, 1.2 * degree, 3.0 * degree);
      this.margin = clamp(0.84 * noise / this.rest, 0.8 * degree, 1.65 * degree);
      this.lastGood = t;
      this.samples = [];
    }

    sample(vector, t) {
      const gap = this.lastPacket === null ? Infinity : t - this.lastPacket;
      if (gap < 0 || !Number.isFinite(t) || vector.length !== 3 || !vector.every(Number.isFinite)) return;
      if (gap >= 8 && gap <= maxGap) this.interval += 0.3 * (gap - this.interval);
      this.lastPacket = t;
      const strength = Math.hypot(...vector);
      if (!this.neutral) {
        if (gap > maxGap) this.samples = [];
        if (strength >= 820 && strength <= 1220) this.collect(vector, t);
        else this.samples = [];
        return;
      }

      const elapsed = t - this.lastGood;
      const recovery = elapsed > maxGap;
      if (recovery) this.cancelGestures();
      // Keep the original high-pass flick detector independent of aiming.
      // A lateral flick may have little effect on the total magnitude.
      const alpha = recovery ? 1 : 1 - Math.exp(-gap / 180);
      this.flickBaseline = this.flickBaseline.map((v, i) => v + alpha * (vector[i] - v));
      this.motion = Math.hypot(...vector.map((v, i) => v - this.flickBaseline[i]));
      if (!recovery && strength > 100 && strength < 4000 &&
          this.motion >= this.settings.flickThreshold) this.flickUntil = t + 180;
      // Keep the unfiltered projection for diagnostics, including readings
      // which are rejected below. With no gravity signal there is no angle.
      const pair = strength > 100 ? angles(vector, this.reference) : null;
      this.rawPoint = pair ? this.project(pair) : null;
      if (!pair || Math.abs(strength - this.rest) > this.rest * 0.20) {
        // A single bad magnitude must not erase a preceding valid direction.
        // The next trusted packet still has to confirm it within maxGap.
        return;
      }

      // A sideways impulse can still measure close to 1 g. Confirm a sudden
      // change with the next reading, but don't skip samples mid-sweep when
      // our recent velocity already predicts at least a quarter of the step.
      const dx = pair[0] - this.axes[0].raw, dy = pair[1] - this.axes[1].raw;
      const jump = Math.hypot(dx, dy);
      const predicted = (dx*this.axes[0].speed + dy*this.axes[1].speed) * elapsed / 1000;
      if (!recovery && jump > 3.5 * degree && predicted < 0.25 * jump * jump) {
        const prior = this.pendingJump;
        if (!prior || dx*prior.dx + dy*prior.dy <= 0) {
          this.pendingJump = {dx, dy};
          return;
        }
      }
      this.pendingJump = null;
      const dt = clamp(elapsed, 1, 180) / 1000;
      this.axes.forEach((axis, i) => {
        if (recovery) {
          axis.filtered = axis.raw = pair[i];
          axis.speed = axis.output = 0;
          axis.tracking = false;
        }
        filterAxis(axis, pair[i], dt, this.settings.smoothing, this.margin, this.deadzone);
      });
      this.from = this.position(t);
      this.duration = this.transitionTime();
      const previous = this.target;
      this.target = this.project(this.axes.map(axis => axis.output));
      if (!recovery) this.trackMovement(previous, t);
      this.lastGood = t;
      if (recovery) this.from = this.target;
      this.trackSweep(t);
    }

    trackMovement(previous, t) {
      // Require a deliberate displacement to start. Renew only on real
      // movement so that a steady pointer cannot keep cutting passing fruit.
      if (!this.moveAnchor || t - this.moveAnchor.t > 260 || travel(this.moveAnchor, previous) < 0.001) {
        this.moveAnchor = {t: this.lastGood, ...previous};
      }
      const threshold = t < this.moveUntil ? 4 : Math.max(12, this.margin * 960 / 1.3);
      if (travel(this.moveAnchor, this.target) >= threshold) {
        this.moveUntil = t + clamp(this.interval * 1.8, 115, 210);
        this.moveAnchor = {t, ...this.target};
      }
    }

    trackSweep(t) {
      const path = this.path;
      path.push({t, ...this.target});
      while (path.length > 2 && t - path[1].t >= 80) path.shift();
      const elapsed = t - path[0].t;
      if (elapsed < 30) return;
      const distance = travel(path[0], this.target);
      const speed = 1000 * distance / elapsed;
      const threshold = t < this.sweepUntil ? 145 : 245;
      if (speed > threshold && distance > 15) this.sweepUntil = t + this.duration + 25;
    }

    transitionTime() {
      return clamp(this.interval, 20, 160);
    }

    position(t) {
      // Ease into the last point if a packet is a little late. Never predict
      // beyond a measured position or change a transition's duration mid-step.
      const progress = Math.max(0, t - this.lastGood) / this.duration;
      const fraction = progress < 0.6 ? progress : 1 - 0.4 * Math.exp((0.6 - progress) / 0.4);
      return {
        x: this.from.x + (this.target.x - this.from.x) * fraction,
        y: this.from.y + (this.target.y - this.from.y) * fraction
      };
    }

    ready(t) {
      return this.lastGood !== null && t - this.lastGood <= maxGap;
    }
  }

  return {TiltController, usbFrames, linkTuning};
})();
