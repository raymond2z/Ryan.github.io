(function (root) {
'use strict';
// Resolve recorded frames against elapsed seconds. Never stretch a shorter
// run to match a longer one or interpolate through a collision.
function indexAt(samples,t) {
  let lo=0,hi=samples.length;
  while(lo+1<hi) {
    const i=(lo+hi)>>1;
    if(samples[i].t<=t)lo=i;else hi=i;
  }
  return lo;
}
function at(run,t) {
  return run.samples[indexAt(run.samples,t)];
}
function adjacent(runs,t,direction) {
  const forward=direction>0;
  let next=forward?Math.max(...runs.map(r=>r.time)):0;
  for(const {samples} of runs) {
    let i=indexAt(samples,t);
    while(samples[i] && (forward?samples[i].t<=t+1e-10:samples[i].t>=t-1e-10))i+=forward?1:-1;
    if(samples[i])next=forward?Math.min(samples[i].t,next):Math.max(samples[i].t,next);
  }
  return next;
}
function gapAt(run,s) {
  const point={};
  const offset=(run.g.clearance-run.p.radius)/1000;
  const gap=root.DerbyDynamics.bodyGap(run.profiles,s.x,s.z,s.angle,run.g.length/1000,offset,point);
  if(!Number.isFinite(gap))return null;
  const half=run.g.wheelbase/2000;
  return {...point,gap,part:point.local>half?'Front overhang':point.local< -half?'Rear overhang':'Between the axles'};
}
function pairAt(runs,t) {
  const duration=Math.max(...runs.map(r=>r.time));
  const time=Math.min(duration,Math.max(0,t));
  const frames=runs.map(run=>({sample:at(run,time),ended:time>=run.time}));
  return {duration,time,frames};
}
function energy(s,initial) {
  return ['potential','kinetic','dissipated'].map(k=>({
    value:s[k],fraction:initial>0?Math.max(0,Math.min(1,s[k]/initial)):0
  }));
}
// The race renderer has one track. Different tilt angles cannot share it.
function racePair(a,b) {
  const combined=!!a && a.p.tilt===b.p.tilt;
  const duration=combined?Math.max(a.time,b.time):b.time;
  const delta=combined && a.finished && b.finished ? b.time-a.time : null;
  return {combined,duration,delta};
}
// Only the illustrative pair uses a recording. Attach the same track
// geometry as live playback. Times must lie on the recording's clock.
function demo(data){
  if(data.version!==root.DerbyBalance.modelVersion)throw Error('Demo version mismatch');
  const columns=Object.entries(data.dimensions);
  const stamp=t=>Math.round(t*data.dimensions.t)/data.dimensions.t;
  const event=q=>q?{...q,t:stamp(q.t)}:null;
  return data.cars.map(({setup,result,samples})=>{
    const frames=samples.map(values=>{
      const s={};
      columns.forEach(([name,scale],i)=>{s[name]=values[i]/scale;});
      return s;
    });
    const run={
      p:setup.params,g:setup.geometry,d:setup.dynamics,profile:setup.profile,
      profiles:root.DerbyDynamics.transform(root.DerbyTracks.fit(setup.profile),setup.params.tilt),
      time:stamp(result.time),status:result.status,minGap:result.minimumClearanceMm/1000,
      collision:event(result.collision),closestApproach:event(result.closestApproach),samples:frames
    };
    return {entry:{setup,result},run};
  });
}
const api={at,adjacent,indexAt,gapAt,pairAt,energy,racePair,demo};
root.DerbyReplay=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
