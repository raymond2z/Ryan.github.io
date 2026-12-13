'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
global.window=globalThis;
require('../derby-lab/track-data.js');
require('../derby-lab/fit-data.js');
require('../derby-lab/track-profiles.js');
const P=require('../derby-lab/physics.js');
const C=require('./record-core.js');
const E=require('./evidence.js');
require('./practice.js');
const [blue,amber,teal]=DERBY_PRACTICE.map(C.validate);
const straight=p=>P.simulate(DerbyTracks.race('straight'),p);
const run=()=>C.copy(teal.runs[0]);
const near=(n,want)=>assert.ok(Math.abs(n-want)<1e-8,n+' vs '+want);

test('A straight track fit recovers the nearest slider tick and holds release 3 out',()=>{
 const r=run(),source=C.copy(r);
 const first=E.calibrate(r,straight);
 assert.deepEqual(r,source);
 assert.deepEqual(first.fit,r.fit);
 assert.equal(first.fit.crr,.040);
 const q=E.compare(r);
 near(q.average,1.148);near(q.predicted,1.103);near(q.delta,.045);
 near(q.percent,100*.045/1.103);near(q.spread,.010);
 near(q.fit.target,1.147);near(q.fit.before,.047);near(q.fit.after,.003);
 r.times[2]=1.103;r.measured=E.mean(r.times);
 const other=E.calibrate(r,straight);
 assert.deepEqual(other.fit,first.fit);
 near(E.compare(r).fit.before,0);near(E.compare(r).fit.after,.044);
 assert.equal(E.evidence({...teal,runs:[r]}).check,true);
});

test('Calibration matches exhaustive search, including endpoints and rounded timings',()=>{
 const r=run();
 const grid=Array.from({length:81},(_,i)=>straight({...P.defaults,crr:i/1000}).time);
 for(const i of [0,1,12,17,25,40,57,76,80]){
  const t=Number(grid[i].toFixed(3));
  r.times=[t,t,1.3];r.measured=E.mean(r.times);
  const {fit}=E.calibrate(r,straight);
  const smallest=Math.min(...grid.map(v=>Math.abs(v-t)));
  near(Math.abs(fit.time-t),smallest);
  assert.equal(fit.crr*1000,Math.round(fit.crr*1000));
 }
 for(const t of [grid[0]-.001,grid.at(-1)+.001]){
  r.times=[t,t,1.1];r.measured=E.mean(r.times);
  const result=E.calibrate(r,straight);
  assert.equal(result.reason,'range');near(result.min,grid[0]);near(result.max,grid.at(-1));
 }
});
test('Measurement export separates recorded values from eligible comparisons and guards spreadsheet cells',()=>{
 const list=[C.copy(blue),C.copy(amber),C.copy(teal)];
 const [keys,...rows]=E.measurements(list);
 const get=(i,key)=>rows[i][keys.indexOf(key)];
 assert.equal(rows.length,3);
 assert.ok(rows.every(row=>row.length===keys.length));
 assert.equal(get(0,'Observed releases'),3);
 assert.equal(get(0,'Mean (s)'),null);
 assert.equal(get(0,'Mean minus prediction (s)'),null);
 assert.equal(get(1,'Contact mismatches'),1);
 assert.equal(get(1,'Place 2'),'Last bend');
 assert.equal(get(2,'Mean (s)'),1.148);
 assert.equal(get(2,'Mean minus prediction (s)'),.045);
 assert.equal(get(2,'Release 3 error before (s)'),.047);
 assert.equal(get(2,'Release 3 error after (s)'),.003);
 assert.equal(get(2,'Practice'),'yes');
 assert.equal(C.csvCell(-.004),'"-0.004"');
 assert.equal(C.csvCell('-4+5'),'"\'-4+5"');
 assert.equal(C.csvCell('@name'),'"\'@name"');
 const legacy=C.copy(teal),r=legacy.runs[0];
 delete r.times;delete r.matched;delete r.fit;
 const past=E.measurements([legacy])[1];
 assert.equal(past[keys.indexOf('Release 1 (s)')],1.148);
 assert.equal(past[keys.indexOf('Mean minus prediction (s)')],null);
 assert.equal(past[keys.indexOf('Timing conditions matched')],'');
});

test('Calibration declines unsupported setups, a mismatched model and missing evidence',()=>{
 for(const edit of [
  r=>r.mode='balance',r=>r.setup.profile='original',r=>r.setup.params.v0=.1,
  r=>r.matched=false,r=>r.result.status='airborne-finish',r=>r.times.pop(),
  r=>r.times[2]=NaN,r=>r.times[1]=0,r=>delete r.setup.params.crr
 ]){
  const r=run();edit(r);
  assert.equal(E.calibrate(r,()=>assert.fail('unexpected simulation')).reason,'conditions');
 }
 const changed=run();changed.result.time+=.1;
 assert.equal(E.calibrate(changed,straight).reason,'baseline');
 assert.equal(E.calibrate(run(),p=>({...straight(p),flightCount:1})).reason,'baseline');
 assert.equal(E.calibrate(run(),p=>({...straight(p),status:'stalled'})).reason,'baseline');
});

test('Only matching, clear finishes yield a time difference and definite verdicts count toward agreement',()=>{
 const r=run();delete r.times;delete r.matched;delete r.fit;
 assert.deepEqual(E.compare(r).values,[1.148]);assert.equal(E.compare(r).delta,null);
 const b=C.copy(amber.runs[1]);b.times=[1,1.1];b.measured=1.05;b.matched=true;
 const mismatch=E.compare(b);
 assert.equal(mismatch.mismatch,1);assert.equal(mismatch.releases,3);assert.equal(mismatch.delta,null);
 b.trials=[{outcome:'clear',location:''}];
 near(E.compare(b).delta,1.05-b.result.time);
 for(const verdict of ['too-close','inconclusive',undefined]){
  b.result.verdict=verdict;
  assert.equal(E.compare(b).delta,null);assert.equal(E.compare(b).mismatch,null);
  assert.equal(E.totals([{...amber,runs:[amber.runs[0],b]}]).compared,0);
 }
 const a=amber.runs[0];assert.equal(E.compare(a).predicted,null);
 for(const status of ['stalled','timeout','airborne-finish','offtrack']){
  const race=run();race.result.status=status;
  assert.equal(E.compare(race).delta,null);assert.equal(E.compare(race).fit,null);
 }
});

test('Practice summaries use the right denominators and badge conditions',()=>{
 assert.deepEqual(E.totals([blue,amber,teal]),{
  sessions:3,tests:5,pairs:2,fair:2,missing:1,final:1,physical:3,review:1,
  releases:6,timings:3,compared:6,mismatch:1,calibrated:1,badges:[2,1,3,1]
 });
 assert.deepEqual(E.totals([]).badges,[0,0,0,0]);
 const a=E.evidence(amber);assert.equal(a.check,true);assert.equal(a.badges.design,false);
 const doc=C.copy(blue);
 assert.deepEqual(E.evidence(doc).badges,{fair:true,design:true,field:true,choice:true});
 doc.final=null;doc.runs[1].observation='';doc.runs[0].prediction='';doc.runs[1].trials.pop();
 assert.deepEqual(E.evidence(doc).badges,{fair:false,design:false,field:false,choice:false});
 for(const change of [
  r=>r.setup.geometry.clearance=19.5,r=>r.setup.geometry.wheelbase=102,
  r=>r.result.verdict='too-close',r=>r.setup.profile='straight',
  r=>r.result.minimumClearanceMm=.9999,r=>r.result.checks.pop(),
  r=>r.result.checks[0].minimumClearanceMm=.9999,r=>r.setup.params.tilt=1,r=>r.setup.params.mass+=1
 ]){
  const [a,b]=C.copy(blue.runs);change(b);assert.equal(E.marginPair(a,b),false);
 }
});

test('Notebook validation rejects inconsistent averages, releases and fit values, and accepts old records',()=>{
 const original=C.copy(teal);const old=original.runs[0];
 delete old.times;delete old.matched;delete old.fit;
 assert.deepEqual(C.validate(original),original);
 for(const edit of [
  r=>r.times.push(1),r=>r.times[1]=null,r=>r.times[2]=-1,r=>r.measured=1.25,
  r=>r.measured=null,r=>delete r.matched,r=>r.matched=false,
  r=>r.setup.profile='original',r=>r.setup.params.v0=1,r=>r.setup.params.crr='0.04',
  r=>r.fit.time=-1,r=>r.fit.crr=.0405,r=>r.fit.crr=.1,r=>r.fit.method='other',
  r=>r.mode='balance',r=>r.result.status='airborne-finish'
 ]){
  const d=C.copy(teal);edit(d.runs[0]);
  assert.throws(()=>C.validate(d));
 }
});
