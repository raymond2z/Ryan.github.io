'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('./track-data.js');
require('./fit-data.js');
require('./track-profiles.js');
const D = require('./dynamics.js');
const B = require('./balance.js');
const C = require('../experiment-review/record-core.js');

function design(clearance,profile='original'){
  const s=B.lesson();
  s.profile=profile;
  s.geometry.clearance=clearance;
  return s;
}

// Baseline at 0.4, 0.2, 0.1, 0.05 and 0.025 ms. null = solver stopped on contact.
const cases=[
  [14,'contact',[null,null,null,null,null]],
  [16.5,'too-close',[.004,null,null,.175,.382]],
  [17,'too-close',[.504,-.074,.206,.675,.882]],
  [18,'clear',[1.504,.926,1.206,1.675,1.882]],
  [18.5,'clear',[2.004,1.426,1.706,2.175,2.382]],
  [19,'clear',[2.504,1.926,2.206,2.675,2.882]],
  [20,'clear',[3.504,2.926,3.206,3.675,3.882]]
];
const entries=new Map();
for(const [height,verdict,gaps] of cases) {
  test('Original track – '+height+' mm across five time steps',()=>{
    const s=design(height),{run,result}=B.evaluate(s);
    assert.equal(result.verdict,verdict);
    assert.equal(run.dt,.0002);
    assert.equal(result.checks.length,height===20?1:5);
    assert.deepEqual(B.checkSteps,[.0004,.0002,.0001,.00005,.000025]);
    B.checkSteps.forEach((dt,i)=>{
      const check=result.checks.find(c=>c.dt===dt);
      const sample=check||D.simulate(DerbyTracks.fit(),s.params,s.geometry,s.dynamics,{dt});
      assert.equal(sample.status,gaps[i]===null?'chassis-contact':'finished');
      if(gaps[i]!==null)assert.ok(Math.abs((check?check.minimumClearanceMm:sample.minGap*1000)-gaps[i])<.00055);
    });
    const point=result.collision||result.closestApproach;
    assert.ok(run.samples.some(sample=>sample.t===point.t && sample.gap===point.gap));
    assert.equal(point.part,'Front overhang');
    assert.equal(point.surface,'Center guide');
    assert.ok(Math.abs(point.x-1.614)<.004);
    const clip=B.replayWindow(run);
    assert.ok(clip.from<clip.focus&&clip.to<=run.time);
    assert.equal(clip.to,clip.focus,'Slow playback must never overshoot and rewind');
    if(height===14)assert.equal(result.staticGapMm.toFixed(2),'3.23');
    if(height===16.5)assert.equal(result.reason,'disagreement');
    if(height===17)assert.equal(result.reason,'overlap');
    entries.set(height,C.balanceEntry(s,'My idea '+height,result,B.modelVersion));
  });
}

test('The straight slope has a large gap and needs only the standard step',()=>{
  const {result}=B.evaluate(design(18,'straight'));
  assert.equal(result.verdict,'clear');
  assert.equal(result.minimumClearanceMm.toFixed(2),'14.27');
  assert.equal(result.checks.length,1);
});
test('Invalid, stalled or unfinished simulations never get a passing verdict',()=>{
  for(const status of ['invalid','timeout','offtrack','stalled']){
    assert.equal(B.classify([{status,minimumClearanceMm:12}]).verdict,'inconclusive');
  }
  assert.equal(B.classify([{status:'finished',minimumClearanceMm:0}]).verdict,'too-close');
});
test('Preview only prepares the first pose',()=>{
  const s=design(18),preview=D.simulate(DerbyTracks.fit(),s.params,s.geometry,s.dynamics,{preview:true});
  assert.equal(preview.status,'preview');
  assert.equal(preview.samples.length,1);
  assert.equal(preview.time,0);
  assert.equal(preview.minGap,undefined);
});
test('A and B retain the original settings, predictions, checks and positions across JSON round trip',()=>{
  const a=entries.get(14),b=entries.get(18),live=C.copy(b);
  let saved=C.recordBalance(C.create('P4','03'),[a,live],'I saw the nose dip.');
  live.setup.geometry.clearance=25;
  live.result.checks[0].minimumClearanceMm=-1;
  const restored=C.parse(JSON.stringify(saved));
  assert.deepEqual(restored,saved);
  assert.deepEqual(restored.runs[0].result,a.result);
  assert.deepEqual(restored.runs[1].result,b.result);
  assert.equal(restored.runs[1].setup.geometry.clearance,18);
  assert.equal(restored.runs[1].prediction,'My idea 18');
  assert.equal(C.comparisons(restored)[0].diff.length,1);
  assert.equal(C.comparisons(restored)[0].explanation,'I saw the nose dip.');
  assert.equal(C.recordBalance(restored,[a,b]).runs.length,2);
  saved=C.recordBalance(restored,[b,entries.get(17)]);
  assert.equal(saved.runs.length,3);
  assert.equal(C.comparisons(saved).length,2);
  assert.equal(C.comparisons(saved)[1].explanation,'');
  assert.equal(C.summary(saved).balanceBest,b.result.time);
  assert.equal(C.summary(C.recordBalance(C.create('P4','03'),[entries.get(17)])).balanceBest,null);
});
test('Only design changes count and each setting can be restored independently',()=>{
  const a=design(14),b=design(18,'straight');
  b.params.radius=21;
  b.options={objective:'impact'};
  assert.equal(C.changes(a,b).length,3);
  assert.equal(C.changes(a,b).at(-1).from,'40 mm');
  let current=b;
  for(const {key} of C.changes(a,b))current=C.undoChange(a,current,key);
  assert.deepEqual(C.changes(a,current),[]);
  assert.equal(b.params.radius,21);
});
test('Physical trials are separate from simulated checks, malformed evidence is rejected',()=>{
  const d=C.recordBalance(C.create('P4','03'),[entries.get(14),entries.get(18)]);
  d.runs[0].trials=[{outcome:'contact',location:'Bend'},{outcome:'clear',location:''}];
  assert.match(C.trialsText(C.parse(JSON.stringify(d)).runs[0]),/1 contact in 2 releases/);
  for(const change of [x=>x.runs[0].trials.push({},{}),x=>x.comparisons[0].a='bad',
    x=>x.runs[1].result.minimumClearanceMm=-.01,x=>x.runs[0].result.collision.x='bad']){
    const bad=C.copy(d);change(bad);assert.throws(()=>C.validate(bad));
  }
});
test('Older notebooks keep their missing values',()=>{
  const d=C.recordBalance(C.create('P4','03'),[entries.get(14)]);
  d.runs[0].result={status:'finished',time:1.23};
  const x=C.evidence(C.parse(JSON.stringify(d)).runs[0].result);
  assert.equal(x.gap,'Not recorded');
  assert.equal(x.where,'Not recorded');
});

test('Saving B first still records A then B exactly once and keeps B notes',()=>{
  const a=entries.get(14),b=entries.get(18);
  let doc=C.recordBalance(C.create('P4','Demo'),[b],'Saw a gap');
  doc=C.recordBalance(doc,[a,b]);
  assert.deepEqual(doc.runs.map(r=>r.id),[a.id,b.id]);
  assert.equal(doc.runs[1].observation,'Saw a gap');
  assert.deepEqual(C.comparisons(doc).map(({a,b})=>[a,b]),[[0,1]]);
});

test('Bounded model math stays within double precision across the pitch range',()=>{
  const M=require('./model-math.js');
  for(let i=-4096;i<=4096;i++){
    const x=i*Math.PI/4096;
    assert.ok(Math.abs(M.sin(x)-Math.sin(x))<5e-16);
    assert.ok(Math.abs(M.cos(x)-Math.cos(x))<5e-16);
    assert.ok(Math.abs(M.pitch(x,.5)-Math.atan2(x,.5))<5e-16);
    assert.ok(Math.abs(M.norm(x,.5)-Math.hypot(x,.5))<1e-15);
  }
  assert.equal(M.norm(0,0),0);
});

test('Second classroom challenge compares front overhang at a fixed wheelbase',()=>{
  const long=design(18);
  long.geometry.length=155;
  const result=B.evaluate(long).result;
  assert.equal(result.verdict,'contact');
  assert.equal(result.collision.part,'Front overhang');
  assert.equal(entries.get(18).result.verdict,'clear');
  assert.equal(C.changeText(long,design(18)),'Body length 155 mm → 140 mm');
});
