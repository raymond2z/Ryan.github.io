(()=>{
'use strict';
const C=ExperimentRecords,$=id=>document.getElementById(id),docs=new Map();
const missing=d=>C.comparisons(d).filter(p=>!p.explanation).length;
const matches=d=>(d.classCode+' '+d.student).toLowerCase().includes($('filter').value.toLowerCase())&&
 (!$('needs-note').checked||missing(d)>0);
function node(tag,text,cls=''){
 const el=document.createElement(tag);
 el.textContent=text;
 el.className=cls;
 return el;
}
function balanceText(r){
 const e=C.evidence(r.result);
 return [e.label,'minimum gap '+e.gap,e.where].join(' · ');
}
function detail(d){
 $('detail').hidden=false;
 $('title').textContent=d.classCode+' · '+d.student;
 $('reason').textContent=d.final?'Final choice · Test '+(d.runs.findIndex(r=>r.id===d.final.runId)+1)+' — '+d.final.reason:'Final design not yet selected.';
 $('pairs').replaceChildren();
 for(const {a,b,diff,explanation} of C.comparisons(d)){
  const box=document.createElement('article');
  box.append(node('h3','Tests '+(a+1)+' → '+(b+1)+' · '+(diff.length===1?'One change':diff.length+' changes')),
    node('p',diff.map(c=>c.label+' '+c.from+' → '+c.to).join(' · ')));
  for(const i of [a,b]){
   const run=d.runs[i];
   box.append(node('p',(i===a?'A':'B')+' · '+balanceText(run)));
   if(run.trials?.length)box.append(node('p','Real car — '+C.trialsText(run)));
  }
  box.append(node('p',explanation?'Explanation — '+explanation:'Ask the group to explain which result supports their choice.',explanation?'':'missing'));
  $('pairs').append(box);
 }
 $('history').replaceChildren();
 d.runs.forEach((r,i)=>{
  const box=document.createElement('details');
  const result=r.mode==='balance'?balanceText(r):r.result.status+' · '+r.result.time.toFixed(3)+' s';
  box.append(node('summary','Test '+(i+1)+' · '+r.mode+' · '+result+(r.id===d.final?.runId?' · FINAL':'')));
  for(const [label,value] of [['Prediction',r.prediction],['Changed',r.changed],['Observation',r.observation],['Real car time',r.measured===null?'':r.measured+' s']]){
   box.append(node('p',label+' — '+(value||'Not recorded')));
  }
  if(r.mode==='balance'){
   box.append(node('p','Real car — '+C.trialsText(r)));
   if(r.result.checks)box.append(node('p','Calculation steps · '+r.result.checks.map(c=>
    (c.dt*1000)+' ms → '+c.status+' ('+c.minimumClearanceMm.toFixed(3)+' mm)').join(' · ')));
  }
  const data=document.createElement('details');
  data.append(node('summary','Settings and raw measurements'),node('pre',JSON.stringify({createdAt:r.createdAt,modelVersion:r.modelVersion,setup:r.setup,result:r.result},null,2)));
  box.append(data);
  $('history').append(box);
 });
 $('title').scrollIntoView({block:'start'});
}
function draw(){
 $('rows').replaceChildren();
 const list=[...docs.values()].filter(matches);
 $('count').textContent=list.length+' sessions · '+list.filter(d=>missing(d)).length+' need an explanation';
 for(const d of list){
  const s=C.summary(d),tr=document.createElement('tr'),pairs=C.comparisons(d);
  for(const value of [d.classCode+' / '+d.student,s.count,s.designs,s.raceBest===null?'—':s.raceBest.toFixed(3)+' s'])tr.append(node('td',value));
  tr.append(node('td',pairs.length ? pairs.length+' paired · '+(missing(d)?missing(d)+' missing explanation':'explained') : '—',missing(d)?'missing':''));
  tr.append(node('td',d.final?'Test '+(d.runs.findIndex(r=>r.id===d.final.runId)+1):'Not chosen'));
  const td=document.createElement('td'),b=node('button','View history');
  b.onclick=()=>detail(d);td.append(b);tr.append(td);$('rows').append(tr);
 }
}
draw();
$('files').onchange=async e=>{let ok=0,skipped=0;const errors=[];for(const f of e.target.files){try{if(f.size>5e6)throw Error('File exceeds 5 MB.');const d=C.parse(await f.text()),old=docs.get(d.id);if(old){const stamp=x=>Math.max(Date.parse(x.updatedAt)||0,Date.parse(x.final?.createdAt)||0,...x.runs.map(r=>Date.parse(r.createdAt)));if(d.runs.length<old.runs.length||stamp(d)<stamp(old)){skipped++;continue;}}docs.set(d.id,d);ok++;}catch(err){errors.push(f.name+': '+err.message);}}draw();$('detail').hidden=true;$('status').textContent=`${ok} imported; ${skipped} older copies skipped. `+errors.join(' ');e.target.value='';};$('filter').oninput=$('needs-note').onchange=()=>{draw();$('detail').hidden=true;};
$('csv').onclick=()=>{const rows=[['Project','Class','Student','Session','Experiments','Distinct setups','Best grounded race (s)','Best clear balance (s)','Final test','Reason','Balance pairs','One change','Missing explanation','Real-car releases']];for(const d of [...docs.values()].filter(matches)){const s=C.summary(d);rows.push([d.project,d.classCode,d.student,d.id,s.count,s.designs,s.raceBest,s.balanceBest,d.final?d.runs.findIndex(r=>r.id===d.final.runId)+1:'',d.final?.reason||'',C.comparisons(d).length,C.comparisons(d).filter(p=>p.diff.length===1).length,missing(d),d.runs.reduce((sum,r)=>sum+(r.trials?.length||0),0)]);}const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(C.csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='experiment-summary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};})();
