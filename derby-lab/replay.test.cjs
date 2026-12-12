'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
require('./track-data.js');
require('./fit-data.js');
require('./track-profiles.js');
const D=require('./dynamics.js');
const B=require('./balance.js');
const R=require('./replay.js');
const P=require('./physics.js');
function car(clearance) {
  const s=B.lesson();
  return D.simulate(DerbyTracks.fit(),s.params,{...s.geometry,clearance},s.dynamics);
}
const a=car(14),b=car(18);
const near=(x,y,eps=1e-9)=>assert.ok(Math.abs(x-y)<eps,x+' differs from '+y);
test('Paired frames use physical time and hold the first car at its stop',()=>{
  near(a.time,.8836);near(b.closestApproach.t,.8844);
  const {duration,frames}=R.pairAt([a,b],b.closestApproach.t);
  assert.equal(duration,b.time);
  assert.equal(frames[0].sample,a.samples.at(-1));
  assert.ok(frames[0].ended&&!frames[1].ended);
  near(frames[1].sample.gap*1000,.926,.0005);
  const last=R.pairAt([b,a],99);
  assert.equal(last.time,b.time);
  assert.ok(last.frames.every(f=>f.ended));
  assert.equal(R.pairAt([a,b],-1).time,0);
});

test('Pausing the solver between steps preserves every sample and all five checks',()=>{
  const setup=B.lesson();setup.geometry.clearance=18;
  const work=B.batches(setup,317);
  let done=work.next(),pauses=0;
  while(!done.done){pauses++;done=work.next();}
  assert.ok(pauses>200);
  assert.deepEqual(done.value,B.evaluate(setup));
});

test('All recorded demo frames agree with live simulation within the recording precision',()=>{
  require('./demo-data.js');
  const demo=R.demo(global.DERBY_DEMO);
  for(const [i,live] of [a,b].entries()){
    const {run,entry}=demo[i];
    assert.equal(run.samples.length,live.samples.length);
    assert.equal(run.status,live.status);
    assert.equal(run.minGap,live.minGap);
    assert.equal(entry.result.checks.length,5);
    for(const [j,s] of live.samples.entries()){
      for(const [key,scale] of Object.entries(global.DERBY_DEMO.dimensions)){
        near(s[key],run.samples[j][key],.501/scale);
      }
    }
    const mark=run.collision||run.closestApproach;
    near(R.at(run,mark.t).gap,mark.gap,1e-10);
    assert.equal(R.at(run,run.time),run.samples.at(-1));
  }
});
test('One step means one distinct sampled time, including off-grid marks and duplicate end samples',()=>{
  const runs=[a,b];
  for(const q of [a.time,b.closestApproach.t,b.time]){
    const prior=R.adjacent(runs,q,-1);
    assert.ok(prior<q);near(R.adjacent(runs,prior,1),q);
  }
  const fake=[{time:1,samples:[{t:0},{t:.6},{t:.6},{t:1},{t:1}]}];
  assert.equal(R.adjacent(fake,.6,1),1);
  assert.equal(R.adjacent(fake,.6,-1),0);
  assert.equal(R.adjacent(fake,0,-1),0);
  assert.equal(R.adjacent(fake,1,1),1);
  assert.equal(R.adjacent(fake,.7,-1),.6);
});
test('The magnifier measures the current chassis in the original coordinate system',()=>{
  for(const run of [a,b]){
    const event=run.collision||run.closestApproach;
    const point=R.gapAt(run,R.at(run,event.t));
    near(point.x,event.x);near(point.gap,event.gap);
    assert.equal(point.surface,event.surface);assert.equal(point.part,event.part);
    for(const s of run.samples.filter((_,i)=>i%63===0))near(R.gapAt(run,s).gap,s.gap);
  }
});
test('Recorded axle orientations, normals and energy bars remain finite through flight',()=>{
  for(const run of [a,b]){
    assert.ok(run.samples.at(-1).frontPhase>Math.PI*2);
    assert.ok(run.samples.some(s=>Math.abs(s.frontPhase-s.rearPhase)>.001));
    for(const s of run.samples){
      for(const axle of ['front','rear']){
        assert.ok(Number.isFinite(s[axle+'Phase']));
        if(s[axle+'Load']>0)near(Math.hypot(s[axle+'Nx'],s[axle+'Nz']),1);
      }
      const bars=R.energy(s,run.initialEnergy);
      near(bars.reduce((sum,q)=>sum+q.value,0)+s.residual,run.initialEnergy);
      assert.ok(bars.every(q=>q.fraction>=0&&q.fraction<=1));
    }
  }
});
test('Race timing always covers the slower car and never ranks a stall or mismatched course',()=>{
  const race=p=>P.simulate(DerbyTracks.race('straight'),p);
  const fast=race({crr:.001}),slow=race({crr:.05});
  assert.ok(fast.finished&&slow.finished&&fast.time<slow.time);
  assert.equal(R.racePair(slow,fast).duration,slow.time);
  assert.equal(R.racePair(fast,slow).duration,slow.time);
  assert.ok(R.racePair(slow,fast).delta<0);
  assert.equal(R.racePair({...slow,finished:false},fast).delta,null);
  assert.deepEqual(R.racePair(race({tilt:4}),fast),{combined:false,duration:fast.time,delta:null});
  assert.equal(R.racePair(null,fast).combined,false);
  for(const profile of ['straight','original'])for(const crr of [0,.008,.012,.034,.08]){
    const run=P.simulate(DerbyTracks.race(profile),{crr});
    assert.ok(run.samples.every((s,i,ss)=>Number.isFinite(s.phase)&&(!i||s.t>=ss[i-1].t)));
    assert.equal(P.sampleAt(run,run.time+1).t,run.time);
  }
});
