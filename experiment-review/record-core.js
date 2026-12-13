(function(root){
'use strict';
const copy=x=>JSON.parse(JSON.stringify(x));
// Classroom devices may connect to a local HTTP server without randomUUID.
const id=()=>globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const signature=r=>stable([r.setup.profile==='straight'?'straight':'original',r.mode,r.setup.params,r.setup.geometry,r.mode==='balance'?r.setup.dynamics:null]);
const text=(x,n=500)=>typeof x==='string'&&x.length<=n;
function validate(d){
 if(!d||d.format!=='classroom-experiments'||d.version!==1||!text(d.id,80)||!text(d.project,80)||!text(d.classCode,40)||!d.classCode.trim()||!text(d.student,40)||!d.student.trim()||!Array.isArray(d.runs)||d.runs.length>2000)throw Error('Invalid experiment record.');
 const ids=new Set();for(const r of d.runs){if(!r||!text(r.id,80)||ids.has(r.id)||!['race','balance'].includes(r.mode)||!text(r.prediction)||!text(r.observation)||!text(r.changed)||!r.setup||!r.result||!Number.isFinite(r.result.time)||r.result.time<0||!text(r.result.status,80)||!Number.isFinite(Date.parse(r.createdAt))||(r.measured!==null&&(!Number.isFinite(r.measured)||r.measured<=0||r.measured>3600)))throw Error('Invalid experiment entry.');validateEvidence(r);ids.add(r.id);}
 const pairs=new Set();
 if(d.comparisons!==undefined){
  if(!Array.isArray(d.comparisons)||d.comparisons.length>d.runs.length)throw Error('Invalid test comparisons.');
  const runs=new Map(d.runs.map(r=>[r.id,r]));
  for(const pair of d.comparisons){
   const a=runs.get(pair?.a),b=runs.get(pair?.b);
   if(!a||!b||a===b||a.mode!=='balance'||b.mode!=='balance'||pairs.has(b.id)||!changes(a.setup,b.setup).length)throw Error('Invalid test pair.');
   pairs.add(b.id);
  }
 }
 if(d.final&&(!ids.has(d.final.runId)||!text(d.final.reason)||!d.final.reason.trim()||!Number.isFinite(Date.parse(d.final.createdAt))))throw Error('Invalid final selection.');
 return copy(d);
}
function parse(s){if(typeof s!=='string'||s.length>5e6)throw Error('Maximum file size is 5 MB.');return validate(JSON.parse(s));}
function create(classCode,student){return {format:'classroom-experiments',version:1,id:id(),project:'derby-lab',classCode:classCode.trim(),student:student.trim(),createdAt:new Date().toISOString(),runs:[],final:null};}
function add(doc,run){if(doc.runs.length>=2000)throw Error('Record full. Export and start a new session.');const d=copy(doc);d.runs.push({...copy(run),id:id(),createdAt:new Date().toISOString()});return validate(d);}
function finalize(doc,runId,reason){const d=copy(doc);d.final={runId,reason:reason.trim(),createdAt:new Date().toISOString()};return validate(d);}
function summary(d){const best=mode=>{const r=d.runs.filter(r=>r.mode===mode&&r.result.status==='finished'&&(!r.result.verdict||r.result.verdict==='clear'));return r.length?Math.min(...r.map(r=>r.result.time)):null;};return {count:d.runs.length,designs:new Set(d.runs.map(r=>signature(r))).size,raceBest:best('race'),balanceBest:best('balance')};}
function csvCell(x){let s=String(x??'');if(!Number.isFinite(x)&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}

// The same list drives the preview, one-change check and teacher view.
// Search preferences do not describe the car. Race-only inputs are labelled.
const fields = [
 ['profile', 'Track'],
 ['geometry.clearance', 'Ground clearance', 'mm'],
 ['geometry.length', 'Body length', 'mm'],
 ['geometry.wheelbase', 'Wheelbase', 'mm'],
 ['params.radius', 'Wheel diameter', 'mm', 2],
 ['dynamics.cg', 'Balance point', '%'],
 ['dynamics.height', 'Balance height', 'mm'],
 ['dynamics.gyration', 'Pitch radius', 'mm'],
 ['params.tilt', 'Track tilt', '°'],
 ['params.v0', 'Starting speed', 'm/s'],
 ['params.mass', 'Car weight', 'g'],
 ['params.wheels', 'Wheel weight', 'g'],
 ['params.inertia', 'Wheel inertia'],
 ['params.crr', 'Rolling resistance'],
 ['params.axle', 'Axle friction', 'mN·m'],
 ['params.cda', 'Drag area', 'cm²'],
 ['params.restitution', 'Restitution'],
 ['geometry.bodyWidth', 'Body width (fit only)', 'mm'],
 ['geometry.inner', 'Wheel spacing (fit only)', 'mm'],
 ['geometry.wheelWidth', 'Wheel width (fit only)', 'mm'],
 ['params.seam', 'Joint loss (race only)', '%'],
 ['params.landing', 'Landing speed kept (race only)', '%', 100]
];
function changes(a,b) {
 const list=[];
 for (const [key,label,unit='',factor=1] of fields) {
  const [group,prop]=key.split('.');
  const get=s=>prop?s[group]?.[prop]:(s.profile||'original');
  const display=v=>!prop?(v==='straight'?'Straight slope':'Original track'):
   Number.isFinite(v)?String(+(v*factor).toFixed(5))+(unit?' '+unit:''):'Not recorded';
  if (get(a)!==get(b)) list.push({key,label,from:display(get(a)),to:display(get(b))});
 }
 return list;
}
function undoChange(before,current,key) {
 const out=copy(current);
 if (!changes(before,current).some(c=>c.key===key)) return out;
 const [group,prop]=key.split('.');
 if(prop) out[group][prop]=before[group][prop];
 else out.profile=before.profile||'original';
 return out;
}

const verdictLabels={clear:'Clear','too-close':'Too close',contact:'Contact',inconclusive:'Check model'};
function validateTimings(r) {
 const {times,matched,fit}=r;
 if(times===undefined&&matched===undefined&&fit===undefined)return; // Original single time.
 if(!Array.isArray(times)||times.length>3||times.some(v=>!Number.isFinite(v)||v<=0||v>3600)||
    typeof matched!=='boolean'||(matched&&!times.length))throw Error('Invalid release times.');
 const mean=times.length?times.reduce((a,b)=>a+b,0)/times.length:null;
 if(mean===null?r.measured!==null:r.measured===null||Math.abs(mean-r.measured)>1e-9)
  throw Error('Mean time differs from recorded releases.');
 if(fit!==undefined&&(!matched||r.mode!=='race'||r.setup.profile!=='straight'||r.result.status!=='finished'||
    r.result.time<=0||r.setup.params?.v0!==0||times.length!==3||
    !Number.isFinite(r.setup.params.crr)||r.setup.params.crr<0||r.setup.params.crr>.08||
    !fit||fit.method!=='straight-crr-v1'||!Number.isFinite(fit.crr)||fit.crr<0||fit.crr>.08||
    Math.abs(Math.round(fit.crr*1000)-fit.crr*1000)>1e-8||
    !Number.isFinite(fit.time)||fit.time<=0||fit.time>20))throw Error('Invalid calibration record.');
}
function validateEvidence(r) {
 validateTimings(r);
 const x=r.result;
 if(x.minimumClearanceMm!==undefined&&!Number.isFinite(x.minimumClearanceMm))throw Error('Invalid clearance.');
 if(r.trials!==undefined && (!Array.isArray(r.trials)||r.trials.length>3||r.trials.some(t=>
  !t||!['clear','contact'].includes(t.outcome)||!text(t.location,80))))throw Error('Invalid real-car trials.');
 if(x.verdict===undefined)return; // Old notebooks did not store gaps or locations.
 const eventOK=e=>e===null||(e&&[e.x,e.z,e.t,e.gap,e.local].every(Number.isFinite)&&e.t>=0&&e.t<=x.time&&text(e.surface,60)&&text(e.part,60));
 if(r.mode!=='balance'||!Object.hasOwn(verdictLabels,x.verdict)||!text(x.reason,60)||
    !Number.isFinite(x.minimumClearanceMm)||!(x.staticGapMm===null||Number.isFinite(x.staticGapMm))||
    !eventOK(x.collision)||!eventOK(x.closestApproach)||
    !Array.isArray(x.checks)||![1,5].includes(x.checks.length)||
    x.checks.some(c=>!c||!Number.isFinite(c.dt)||c.dt<=0||!text(c.status,80)||!Number.isFinite(c.minimumClearanceMm))||
    new Set(x.checks.map(c=>c.dt)).size!==x.checks.length||
    !x.checks.some(c=>c.dt===x.dt&&c.status===x.status&&c.minimumClearanceMm===x.minimumClearanceMm)||
    (x.verdict==='clear'&&x.checks.some(c=>c.status!=='finished'||c.minimumClearanceMm<=0))||
    (x.verdict==='contact'&&(!x.collision||x.checks.some(c=>c.status!=='chassis-contact'))))throw Error('Invalid balance evidence.');
}
function balanceEntry(setup,prediction,result,modelVersion) {
 return {id:id(),createdAt:new Date().toISOString(),mode:'balance',setup:copy(setup),
  prediction:prediction.trim(),changed:'Starting design',observation:'',measured:null,
  result:copy(result),modelVersion};
}
// Save both runs in one validated write, reusing the previous B when it becomes A.
function changeText(a,b) {
 const list=changes(a,b).map(c=>c.label+' '+c.from+' → '+c.to);
 const text=list.join(', ');
 return text.length<=500?text:list.length+' settings changed. See the comparison for the full list.';
}
function recordBalance(doc,entries,observation='') {
 if(![1,2].includes(entries.length))throw Error('Run a test first.');
 const d=copy(doc);
 const [a,b]=entries;
 for(const entry of entries) {
  if(entry.mode!=='balance')throw Error('Expected a Balance Lab test.');
  const old=d.runs.find(r=>r.id===entry.id);
  if(old) {
   if(signature(old)!==signature(entry)||stable(old.result)!==stable(entry.result))throw Error('Test does not match this notebook.');
   continue;
  }
  const r=copy(entry);
  if(entry===b)r.changed=changeText(a.setup,b.setup);
  // B may already have been saved by the notebook's single-test button.
  const target=b && entry===a ? d.runs.findIndex(t=>t.id===b.id) : -1;
  if(target<0)d.runs.push(r);
  else d.runs.splice(target,0,r);
 }
 if(b) {
  d.comparisons??=[];
  if(!d.comparisons.some(p=>p.a===a.id&&p.b===b.id))d.comparisons.push({a:a.id,b:b.id});
 }
 const last=d.runs.find(r=>r.id===entries.at(-1).id);
 if(observation.trim())last.observation=observation.trim();
 return validate(d);
}

function comparisons(doc) {
 const runs=new Map(doc.runs.map((r,i)=>[r.id,i]));
 return (doc.comparisons||[]).map(p=>{
  const a=runs.get(p.a),b=runs.get(p.b);
  const explanation=doc.runs[b].observation.trim()||
   ([p.a,p.b].includes(doc.final?.runId)?doc.final.reason.trim():'');
  return {a,b,diff:changes(doc.runs[a].setup,doc.runs[b].setup),explanation};
 });
}
function evidence(result) {
 const point=result.collision||result.closestApproach;
 const gap=Number.isFinite(result.minimumClearanceMm)?result.minimumClearanceMm.toFixed(3)+' mm':'Not recorded';
 const where=point&&Number.isFinite(point.x)?[point.part,point.surface,point.x.toFixed(3)+' m'].join(' · '):'Not recorded';
 return {label:verdictLabels[result.verdict]||result.status,gap,where};
}
function trialsText(r) {
 const trials=r.trials||[];
 if(!trials.length)return 'Not recorded';
 const hits=trials.filter(t=>t.outcome==='contact').length;
 return hits+(hits===1?' contact':' contacts')+' in '+trials.length+(trials.length===1?' release':' releases')+' · '+
  trials.map((t,i)=>(i+1)+'. '+t.outcome+(t.location?' at '+t.location:'')).join(' · ');
}
const api={id,copy,parse,validate,create,add,finalize,summary,csvCell,changes,undoChange,
 balanceEntry,recordBalance,comparisons,evidence,trialsText,changeText};
root.ExperimentRecords=api;
if(typeof module!=='undefined')module.exports=api;
})(globalThis);
