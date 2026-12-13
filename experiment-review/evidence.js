(function(root){
'use strict';
const C=root.ExperimentRecords||(typeof require==='function'?require('./record-core.js'):null);
const mean=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
function finished(r){
 return r.result.status==='finished'&&r.result.time>0&&
   (r.mode==='race'||r.result.verdict==='clear');
}
function compare(r){
 const values=r.times??(r.measured==null?[]:[r.measured]);
 const average=mean(values),predicted=finished(r)?r.result.time:null;
 const trials=r.mode==='balance'?r.trials||[]:[];
 const hits=trials.filter(q=>q.outcome==='contact').length;
 const verdict=r.result.verdict;
 const mismatch=['clear','contact'].includes(verdict)?
   trials.filter(q=>q.outcome!==verdict).length:null;
 // A stopped car has no comparable finish time. Mixed contact outcomes
 // are useful evidence in their own right, never a clean timing trial.
 const delta=average!==null&&predicted!==null&&r.matched&&!hits?average-predicted:null;
 const fit=r.fit&&delta!==null&&values.length===3?{
    ...r.fit,target:mean(values.slice(0,2)),check:values[2],
    before:Math.abs(predicted-values[2]),after:Math.abs(r.fit.time-values[2])
 }:null;
 return {values,average,predicted,delta,percent:delta===null?null:100*delta/predicted,
   spread:values.length>1?Math.max(...values)-Math.min(...values):null,
   releases:trials.length,hits,mismatch,fit};
}
// The classroom challenge compares the two actual snapshots. An
// unconstrained quick car or an uncertain pass earns no design badge.
function marginDesign(r){
 const g=r.setup.geometry||{},p=r.setup.params||{},x=r.result;
 return r.mode==='balance'&&r.setup.profile==='original'&&p.tilt===0&&p.v0===0&&
   p.radius===20&&g.wheelbase===100&&g.length===140&&g.clearance>14&&g.clearance<=19&&
   finished(r)&&x.minimumClearanceMm>=1&&x.checks?.length===5&&
   x.checks.every(c=>c.status==='finished'&&c.minimumClearanceMm>=1);
}
function marginPair(a,b){
 const changes=C.changes(a.setup,b.setup);
 return a.setup.geometry?.clearance===14&&a.result.verdict==='contact'&&
  changes.length===1&&changes[0].key==='geometry.clearance'&&marginDesign(b);
}
function evidence(doc){
 const runs=doc.runs,pairs=C.comparisons(doc),observations=runs.map(compare);
 const controlled=pairs.filter(p=>p.diff.length===1);
 const badges={
  fair:controlled.some(({a,b})=>[runs[a],runs[b]].every(r=>r.prediction.trim())),
  design:controlled.some(({a,b,explanation})=>explanation&&marginPair(runs[a],runs[b])),
  field:observations.some(q=>q.releases===3||q.values.length===3&&q.delta!==null),
  choice:!!doc.final&&!!runs.find(r=>r.id===doc.final.runId)?.observation.trim()
 };
 return {pairs,controlled,badges,observations,missing:pairs.filter(p=>!p.explanation).length,
  check:observations.some(q=>q.mismatch>0||q.fit&&q.fit.after-q.fit.before>=.0005),
  physical:observations.some(q=>q.releases||q.values.length>0)};
}
function totals(list){
 const stats=list.map(evidence),trials=stats.flatMap(s=>s.observations);
 return {sessions:list.length,tests:list.reduce((n,d)=>n+d.runs.length,0),
  pairs:stats.reduce((n,s)=>n+s.pairs.length,0),fair:stats.reduce((n,s)=>n+s.controlled.length,0),
  missing:stats.filter(s=>s.missing).length,final:list.filter(d=>d.final).length,
  physical:stats.filter(s=>s.physical).length,review:stats.filter(s=>s.check).length,
  releases:trials.reduce((n,q)=>n+q.releases,0),timings:trials.reduce((n,q)=>n+q.values.length,0),
  compared:trials.reduce((n,q)=>n+(q.mismatch===null?0:q.releases),0),
  mismatch:trials.reduce((n,q)=>n+(q.mismatch||0),0),
  calibrated:trials.filter(q=>q.fit).length,
  badges:['fair','design','field','choice'].map(k=>stats.filter(s=>s.badges[k]).length)};
}
// Fit one effective coefficient. The third release is deliberately held out.
// Straight-track timing is monotone in Crr for this rolling, no-push model.
// Search in integer slider ticks, comparing both neighbours at the crossing.
function calibrate(r,simulate){
 if(r.mode!=='race'||r.setup.profile!=='straight'||r.setup.params?.v0!==0||
    !finished(r)||!r.matched||!Array.isArray(r.times)||r.times.length!==3||
    !Number.isFinite(r.setup.params.crr)||r.setup.params.crr<0||r.setup.params.crr>.08||
    r.times.some(v=>!Number.isFinite(v)||v<=0||v>3600))return {reason:'conditions'};
 const target=mean(r.times.slice(0,2)),p=r.setup.params;
 const time=crr=>{
   const result=simulate({...p,crr});
   return result.status==='finished'&&!result.flightCount&&Number.isFinite(result.time)&&result.time>0?result.time:null;
 };
 const baseline=time(p.crr);
 if(!baseline||Math.abs(baseline-r.result.time)>1e-6)return {reason:'baseline'};
 let lo=0,hi=80,a=time(0),b=time(.08);
 if(!a||!b||a>=b)return {reason:'baseline'};
 // The timer displays milliseconds. Accept only half a display tick at a boundary.
 if(target<a-.0005||target>b+.0005)return {reason:'range',min:a,max:b};
 while(hi-lo>1){
  const mid=(lo+hi)>>1,t=time(mid/1000);
  if(!t||t<a||t>b)return {reason:'baseline'};
  if(t<target){lo=mid;a=t;}else{hi=mid;b=t;}
 }
 const useLow=Math.abs(a-target)<=Math.abs(b-target);
 return {fit:{method:'straight-crr-v1',crr:(useLow?lo:hi)/1000,time:useLow?a:b}};
}
// One line per test with observations. Leave an unavailable comparison blank.
// The class summary stays one line per notebook, irrespective of trial count.
function measurements(list){
 const rows=[['Class','Student','Session','Test','Lab','Track','Model','Status','Verdict',
  'Minimum gap (mm)','Observed releases','Contacts','Compared releases','Contact mismatches',
  'Outcome 1','Place 1','Outcome 2','Place 2','Outcome 3','Place 3',
  'Release 1 (s)','Release 2 (s)','Release 3 (s)','Timing conditions matched','Mean (s)',
  'Spread (s)','Prediction (s)','Mean minus prediction (s)','Difference (%)',
  'Original Crr','Fitted Crr','Mean of first two (s)','Fitted prediction (s)',
  'Release 3 error before (s)','Release 3 error after (s)','Practice']];
 const value=x=>Number.isFinite(x)?+x.toFixed(6):null;
 for(const d of list)d.runs.forEach((r,i)=>{
  const q=compare(r),f=q.fit;
  if(!q.values.length&&!q.releases)return;
  rows.push([d.classCode,d.student,d.id,i+1,r.mode,r.setup.profile||'original',r.modelVersion,
   r.result.status,r.result.verdict,value(r.result.minimumClearanceMm),q.releases,q.releases?q.hits:null,
   q.mismatch===null?0:q.releases,q.releases?q.mismatch:null,
   ...[0,1,2].flatMap(j=>[r.trials?.[j]?.outcome,r.trials?.[j]?.location]),
   ...[0,1,2].map(j=>value(q.values[j])),
   !q.values.length||r.matched===undefined?'':r.matched?'yes':'no',
   value(q.average),value(q.spread),value(q.predicted),value(q.delta),value(q.percent),
   value(r.setup.params?.crr),value(f?.crr),value(f?.target),value(f?.time),
   value(f?.before),value(f?.after),d.practice?'yes':'no']);
 });
 return rows;
}
const api={mean,measurements,finished,compare,marginDesign,marginPair,evidence,totals,calibrate};
root.DerbyEvidence=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
