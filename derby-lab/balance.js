(function (root) {
'use strict';
const D = root.DerbyDynamics;
const modelVersion = 'derby-20261213-margin';
const primaryStep = 0.0002;
const checkSteps = [0.0004, primaryStep, 0.0001, 0.00005, 0.000025];
// Recheck close calls on both sides of the 1 mm design target.
const recheckMm = 2;

function lesson() {
  return {
    profile: 'original',
    params: {...root.DerbyPhysics.defaults, radius: 20},
    geometry: {...root.DerbyFit.defaults, wheelbase: 100, length: 140, clearance: 14},
    dynamics: {...D.defaults}
  };
}

function reading(run) {
  return {dt: run.dt, status: run.status, minimumClearanceMm: run.minGap * 1000};
}

// Keep the solver's stop status for timing and replay. The teaching verdict
// concerns agreement across time steps, never the odds of a physical collision.
function classify(checks) {
  const finished = checks.filter(c => c.status === 'finished');
  const contact = checks.filter(c => c.status === 'chassis-contact');
  if (!checks.length || finished.length + contact.length !== checks.length ||
      checks.some(c => !Number.isFinite(c.minimumClearanceMm))) {
    return {verdict: 'inconclusive', reason: 'incomplete'};
  }
  if (finished.length && contact.length) return {verdict: 'too-close', reason: 'disagreement'};
  if (finished.some(c => c.minimumClearanceMm <= 0)) return {verdict: 'too-close', reason: 'overlap'};
  if (contact.length) return {verdict: 'contact', reason: 'contact'};
  return {verdict: 'clear', reason: 'positive'};
}

function evaluate(setup) {
  return batches(setup,0).next().value;
}
function* batches(setup,batchSize=256) {
  const {params, geometry, dynamics, profile} = setup;
  const track = root.DerbyTracks.fit(profile);
  const run = yield* D.integrate(track, params, geometry, dynamics, {dt: primaryStep}, batchSize);
  run.profile = profile;
  const primary = reading(run);
  const recheck = run.status === 'chassis-contact' ||
    (run.status === 'finished' && primary.minimumClearanceMm < recheckMm);
  const checks = [];
  for (const dt of recheck ? checkSteps : [primaryStep]) {
    if (dt===primaryStep) checks.push(primary);
    else {
      const other=yield* D.integrate(track,params,geometry,dynamics,{dt,checkOnly:true},batchSize);
      checks.push(reading(other));
    }
  }
  if (batchSize) yield;
  const staticPose = root.DerbyFit.analyze(track, geometry, params.radius).worst;
  const result = {
    ...primary, ...classify(checks), checks,
    time: run.time, peak: run.peak, airTime: run.airTime, maxResidual: run.maxResidual,
    collision: run.collision, closestApproach: run.closestApproach,
    staticGapMm: staticPose?.gap ?? null
  };
  return {run, result};
}

function replayWindow(run) {
  const event = run.collision || run.closestApproach;
  if (!event) return null;
  // End on the measured frame. A passing car can continue from here.
  return {from: Math.max(0, event.t - .12), to: event.t, focus: event.t};
}

const api = {modelVersion, lesson, evaluate, batches, classify, checkSteps, primaryStep, recheckMm, replayWindow};
root.DerbyBalance = api;
if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
