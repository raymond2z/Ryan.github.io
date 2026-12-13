(()=>{
'use strict';
const C=ExperimentRecords,$=id=>document.getElementById(id),key='derby-experiments-v1';let doc=null,blocked=false,memoryOnly=false;
const {word,pick,bind}=DerbyLocale;
function trialText(run){
 if(!run.trials?.length)return word('Not recorded');
 const n=run.trials.filter(t=>t.outcome==='contact').length;
 return pick(C.trialsText(run),run.trials.length+' 次實測，碰軌 '+n+' 次 · '+
   run.trials.map((t,i)=>(i+1)+'. '+(t.outcome==='contact'?'碰軌':'通過')+(t.location?'（'+t.location+'）':'')).join(' · '));
}
const place=e=>e.where.split(' · ').map(word).join(' · ');
let saved=null;
try{saved=localStorage.getItem(key);}catch{memoryOnly=true;}
if(saved)try{doc=readNotebook(saved);}catch{blocked=true;}
const storageWarning='This notebook is temporary. Download your record before closing the page.';
const panel=document.createElement('section');panel.className='journal';panel.id='experiment-notebook';panel.innerHTML=`<div class="journal-heading"><div><small>MY EXPERIMENT NOTEBOOK</small><h2>Predict. Test. Improve.</h2></div><a href="../experiment-review/index.html" data-lab-link target="_blank" rel="noopener">Teacher review ↗</a></div>
<p>Record a test when you are ready. Slider changes and replays do not count. Each test keeps a complete copy of your design.</p>
<p id="j-storage" role="alert" hidden></p><div class="journal-grid"><label>Class code<input id="j-class" maxlength="40" placeholder="P4A"></label><label>Student / group code<input id="j-student" maxlength="40" placeholder="07 or Group 3"></label><label>Activity<select id="j-mode"><option value="race">Race Lab</option><option value="balance">Balance Lab</option></select></label></div>
<p id="j-caption"></p><div class="journal-grid" id="j-draft"><label>My prediction<textarea id="j-prediction" maxlength="500" placeholder="I think…"></textarea></label><label>What am I changing?<input id="j-changed" maxlength="500" placeholder="e.g. wheel weight"></label></div>
<button id="j-run" class="button">Run & record experiment</button><p id="j-status" role="status" aria-live="polite"></p><p id="j-count"></p><section id="j-pairs" hidden><h3>Saved comparisons</h3><div id="j-pair-list"></div></section>
<div class="journal-scroll"><table><thead><tr><th>Test</th><th>Lab</th><th>Result</th><th>Time</th><th>Actions</th></tr></thead><tbody id="j-rows"></tbody></table></div>
<div id="j-detail" hidden><h3 id="j-title" tabindex="-1"></h3><p id="j-summary"></p><details><summary>View saved settings</summary><pre id="j-setup"></pre></details><div class="journal-grid"><label>What did I learn?<textarea id="j-observation" maxlength="500" placeholder="I noticed…"></textarea></label></div>
<details id="real-check" hidden><summary>Compare with a real car</summary>
<p>Keep the same start, lane and release. Try this design three times. Record body contact separately from a wheel lifting.</p>
<div id="real-trials" class="journal-grid"></div><p id="trial-count"></p></details>
<button id="j-note"  class="button secondary">Save observation</button><p id="j-note-status"></p><label>Why is this my final design?<textarea id="j-reason" maxlength="500" placeholder="I chose this design because…"></textarea></label><button id="j-final" class="button">Choose as final design</button></div>
<p id="j-final-status"></p><div class="journal-actions"><button id="j-download" class="button">Download record for teacher</button><button id="j-import" class="button secondary">Resume from file</button><button id="j-new" class="button secondary">New student / session</button><input id="j-file" type="file" accept=".json,application/json" hidden></div><p>Download a backup before changing devices. If teacher delivery is connected, check the receipt status above. Otherwise, download and hand in your record.</p>`;
document.querySelector('.model-notes').before(panel);const shortcut=document.createElement('a');shortcut.href='#experiment-notebook';shortcut.className='button secondary';shortcut.textContent='Open my experiment notebook ↓';document.querySelector('.learning-guide').after(shortcut);
const css=document.createElement('style');css.textContent=`.journal{margin:24px 0;padding:24px;border:1px solid #557165;border-radius:20px;background:#152420;color:#e9f2e7}.journal h2{margin:8px 0}.journal small{color:#c5e68c}.journal-heading,.journal-actions{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}.journal-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:16px;margin:18px 0}.journal label{display:block;font-size:14px}.journal input,.journal textarea,.journal select{display:block;width:100%;box-sizing:border-box;margin:7px 0;padding:10px;background:#0b1713;color:#fff;border:1px solid #6c8376;border-radius:8px;font:inherit}.journal textarea{min-height:70px}.journal p{line-height:1.6}.journal-scroll{overflow:auto}.journal table{width:100%;min-width:500px;text-align:left}.journal th,.journal td{padding:10px;border-bottom:1px solid #395346}.journal pre{white-space:pre-wrap;max-height:260px;overflow:auto}.journal button{margin:4px}.journal a{color:#c5e68c}.journal [hidden]{display:none!important}`;document.head.append(css);
const fieldwork=DerbyFieldwork;
fieldwork.mount();
let selected=null;
const trialInputs=Array.from({length:3},(_,i)=>{
 const row=document.createElement('div');
 row.innerHTML='<label>Release '+(i+1)+'<select><option value="">Not tried</option><option value="clear">Cleared</option><option value="contact">Body touched</option></select></label><label>Where did it touch?<input maxlength="80" placeholder="e.g. last bend" disabled></label>';
 $('real-trials').append(row);
 const outcome=row.querySelector('select'),location=row.querySelector('input');
 outcome.onchange=()=>{location.disabled=outcome.value!=='contact';if(location.disabled)location.value='';};
 return {outcome,location};
});
function syncStudent(){
 for(const field of ['class','student']){
  $('pair-'+field).value=$('j-'+field).value;
  $('pair-'+field).disabled=!!doc;
 }
}
for(const field of ['class','student']){
 $('pair-'+field).oninput=()=>{$('j-'+field).value=$('pair-'+field).value;};
 $('j-'+field).oninput=syncStudent;
}
function syncActivity(){
 $('j-mode').value=DerbyActivity.get();
 const balance=DerbyActivity.get()==='balance',showing=balance&&DerbyTests.viewing();
 $('j-draft').hidden=balance;
 $('j-caption').hidden=!balance;
 bind($('j-caption'),()=>showing?
  word('Test '+showing.letter)+' · '+showing.entry.setup.geometry.clearance+' mm · '+word(C.evidence(showing.entry.result).label)+pick('. This saves the test you are viewing.','。會儲存你正在查看的測試。'):
  word('Write your prediction beside the car. This runs and saves your current design.'));
 $('j-run').textContent=balance?(showing?'Record test '+showing.letter:'Run & record current design'):'Run & record experiment';
}
$('j-mode').onchange=()=>DerbyActivity.select($('j-mode').value);
window.addEventListener('derby-activity-change',syncActivity);
window.addEventListener('derby-test-view',syncActivity);
syncActivity();

function message(t){$('j-status').textContent=t;}
function noteMessage(t){message(t);$('j-note-status').textContent=t;}
function showStorage(){
 $('j-storage').hidden=!memoryOnly;
 $('j-storage').textContent=memoryOnly?storageWarning:'';
}
function save(next){
 next.updatedAt=new Date().toISOString();
 const raw=JSON.stringify(next);
 if(new Blob([raw]).size>5e6){
  message('Record full. Download your notebook and start another session.');
  return false;
 }
 if(!memoryOnly){
  try{localStorage.setItem(key,raw);}
  catch(error){
   if(error.name==='SecurityError')memoryOnly=true;
   else{message('Could not save. Download your record or free browser storage.');return false;}
  }
 }
 doc=next;
 showStorage();
 window.dispatchEvent(new CustomEvent('derby-notebook-saved',{detail:C.copy(doc)}));
 return true;
}
function drawPairs(){
 const pairs=doc?C.comparisons(doc):[];
 $('j-pairs').hidden=!pairs.length;
 $('j-pair-list').replaceChildren();
 for(const {a,b,diff,explanation} of pairs){
  const details=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='Tests '+(a+1)+' → '+(b+1)+' · '+diff.map(c=>c.label+' '+c.from+' → '+c.to).join(' · ');
  details.append(summary);
  for(const i of [a,b]){
   const r=doc.runs[i],e=C.evidence(r.result),row=document.createElement('p');
   const reading=document.createElement('span'),idea=document.createElement('span');
   bind(reading,()=>(i===a?'A':'B')+' · '+word(e.label)+' · '+word('Minimum gap')+' '+word(e.gap)+' · '+place(e));
   bind(idea,()=>pick('Prediction — ','預測 — ')+(r.prediction||word('Not recorded'))+pick(' · Real car — ',' · 實車 — ')+trialText(r));
   row.append(reading,idea);
   details.append(row);
  }
  const note=document.createElement('p');
  if(explanation)note.dataset.verbatim='';
  note.textContent=explanation||'Add an observation to test '+(b+1)+'.';
  details.append(note);
  $('j-pair-list').append(details);
 }
}
const headings=['Test','Lab','Result','Time'];
function labelCells(){
 for(const row of $('j-rows').rows){
  headings.forEach((key,i)=>row.cells[i].dataset.heading=word(key));
 }
}
window.addEventListener('derby-language',labelCells);
function draw(){
 fieldwork.update(doc);
 drawPairs();
 if(doc){$('j-class').value=doc.classCode;$('j-student').value=doc.student;}
 $('j-class').disabled=$('j-student').disabled=!!doc;
 syncStudent();
 const s=doc?C.summary(doc):{count:0,designs:0};
 bind($('j-count'),()=>pick(s.count+' recorded experiment'+(s.count===1?'':'s')+' · '+s.designs+
  ' different setup'+(s.designs===1?'':'s'),'已記錄 '+s.count+' 次實驗 · '+s.designs+' 個不同設計'));
 $('j-rows').replaceChildren();
 (doc?.runs||[]).forEach((r,i)=>{
  const tr=document.createElement('tr');
  const timed=(!r.result.verdict||r.result.verdict==='clear')&&['finished','airborne-finish'].includes(r.result.status);
  for(const v of [i+1,r.mode,C.evidence(r.result).label,timed?r.result.time.toFixed(3)+' s':'—']){
   const cell=document.createElement('td');cell.textContent=v;tr.append(cell);
  }
  const actions=document.createElement('td');
  function action(label,fn){
   const b=document.createElement('button');b.className='button secondary';b.textContent=label;
   b.onclick=fn;actions.append(b);
  }
  action('Notes / select',()=>{
   if(selected!==r.id)detail(r.id);
   $('j-title').focus({preventScroll:true});
   $('j-detail').scrollIntoView({block:'start'});
  });
  action('Restore design',()=>{
   try{
    DerbyLabTools.validParams(r.setup.params);DerbyFit.validate(r.setup.geometry);DerbyActivity.select(r.mode);
    DerbyExperiment.restore(r.setup);
    message('Design restored in '+(r.mode==='race'?'Race':'Balance')+' Lab. Run a new test when ready.');
    $(r.mode==='race'?'race-activity':'balance-activity').scrollIntoView({block:'start'});
   }catch(e){message(e.message);}
  });
  tr.append(actions);$('j-rows').append(tr);
 });
 labelCells();
 $('j-final-status').textContent=doc?.final?'Final design: Test '+(doc.runs.findIndex(r=>r.id===doc.final.runId)+1)+'. Check delivery status or download to hand it in.':'No final design chosen yet.';
}
function detail(id){$('j-note-status').textContent='';selected=id;const r=doc.runs.find(r=>r.id===id);$('j-detail').hidden=false;$('j-title').textContent='Experiment '+(doc.runs.indexOf(r)+1);const p=r.setup.params,g=r.setup.geometry,d=r.setup.dynamics;
 bind($('j-summary'),()=>{
  const e=C.evidence(r.result);
  const change=r.mode==='balance'?pick(r.changed,(r.changed||'').split(', ').map(DerbyLocale.changes).join('、')):r.changed;
  const main=pick('Prediction: ','預測 — ')+r.prediction+pick(' · Changed: ',' · 改動 — ')+change;
  return r.mode!=='balance'?main:main+' · '+word(e.label)+' · '+word('Minimum gap')+' — '+word(e.gap)+pick(' · Location — ',' · 位置 — ')+place(e);
 });
 bind($('j-setup'),()=>{
  const rows=[
   ['Car weight',p.mass+' g'],['Wheel weight',p.wheels+' g'],['Wheel radius',p.radius+' mm'],
   ['Rolling resistance',p.crr],['Track profile',word(DerbyTracks.label(r.setup.profile))],
   ['Track tilt',p.tilt+'°'],['Starting speed',p.v0+' m/s'],['Wheelbase',g.wheelbase+' mm'],
   ['Body length',g.length+' mm'],['Ground clearance',g.clearance+' mm'],
   ['Balance point',d.cg+pick('% from rear axle','%（自後軸起）')],['Balance height',d.height+' mm'],['Result',word(r.result.status)]
  ];
  if(r.mode==='balance')rows.push(['Pitch radius',d.gyration+' mm'],[pick('Model','模型'),r.modelVersion]);
  return rows.map(([k,v])=>word(k)+' · '+v).join('\n')+(r.mode==='balance'?'\n'+JSON.stringify(r.result,null,2):'');
 });
 $('real-check').hidden=r.mode!=='balance';
 $('real-check').open=r.mode==='balance'&&!!r.trials?.length;
 if(r.mode==='balance'){
  trialInputs.forEach(({outcome,location},i)=>{
   outcome.value=r.trials?.[i]?.outcome||'';
   location.value=r.trials?.[i]?.location||'';
   outcome.onchange();
  });
  bind($('trial-count'),()=>pick('Real car — ','實車 — ')+trialText(r));
 }
 fieldwork.read(r);
 $('j-observation').value=r.observation;$('j-reason').value=doc.final?.runId===id?doc.final.reason:'';}
function note(next){
 const r=next.runs.find(r=>r.id===selected);
 r.observation=$('j-observation').value.trim();
 fieldwork.recordTimes(r);
 if(r.mode==='balance'){
  r.trials=[];
  for(const {outcome,location} of trialInputs){
   if(!outcome.value)continue;
   if(trialInputs[r.trials.length].outcome!==outcome)throw Error('Record the releases in order, starting with 1.');
   r.trials.push({outcome:outcome.value,location:location.value.trim()});
  }
 }
 return next;}
function readNotebook(raw){
 const next=C.parse(raw);
 if(next.project!=='derby-lab')throw Error('This record belongs to another project.');
 for(const r of next.runs){
  DerbyLabTools.validParams(r.setup.params);
  if(!r.setup.geometry)throw Error('Missing car dimensions.');
  DerbyFit.validate(r.setup.geometry);
  if(!r.setup.dynamics||DerbyDynamics.specs.some(d=>!Number.isFinite(r.setup.dynamics[d.key])||r.setup.dynamics[d.key]<d.min||r.setup.dynamics[d.key]>d.max))throw Error('Invalid balance settings.');
  if(r.setup.options===null)throw Error('Invalid search settings.');
  if(r.setup.profile!==undefined&&!['original','straight'].includes(r.setup.profile))throw Error('Unknown track.');
 }
 return next;
}
function session(){
 if(blocked)throw Error('Cannot read this notebook. Resume from a valid file or start a new session.');
 const group=$('j-student').value.trim(),code=$('j-class').value.trim();
 if(!group||!code)throw Error('Enter your class and student / group code.');
 return doc||C.create(code,group);
}
function saveBalance(entries,observation){
 const next=C.recordBalance(session(),entries,observation);
 if(next.runs.length===doc?.runs.length&&JSON.stringify(next)===JSON.stringify(doc)){
  detail(entries.at(-1).id);
  message('This test is already in the notebook.');
  return;
 }
 if(!save(next))throw Error($('j-status').textContent);
 draw();
 detail(entries.at(-1).id);
 message(entries.length===2?'Both tests saved. Select either test for real-car notes.':'Balance Lab result saved.');
}
window.DerbyJournal={
 saveBalance,temporary:()=>memoryOnly,
 explained:id=>!!doc&&C.comparisons(doc).some(p=>doc.runs[p.b].id===id&&p.explanation)
};
$('j-run').onclick=async()=>{
 const button=$('j-run');
 button.disabled=true;
 try{
  const base=session(),mode=DerbyActivity.get();
  const prediction=$('j-prediction').value.trim(),changed=$('j-changed').value.trim();
  if(mode==='balance'){
   message('Checking the current Balance Lab test…');
   const test=DerbyTests.viewing()||await DerbyTests.runTest($('test-idea').value.trim());
   if(!test){message('The design or activity changed. Run again to record it.');return;}
   saveBalance([test.entry],'');
   return;
  }
  if(!prediction||!changed)throw Error('Add a prediction and say what you are changing.');
  const next=C.add(base,{mode,modelVersion:'derby-20261127-profiles',setup:DerbyExperiment.capture(),
   prediction,changed,observation:'',measured:null,result:DerbyExperiment.raceResult()});
  if(save(next)){draw();detail(doc.runs.at(-1).id);message('Experiment saved. Add your observation below.');}
 }catch(error){message(error.message);}
 finally{button.disabled=false;}
};
$('j-note').onclick=()=>{
 try{
  if(save(C.validate(note(C.copy(doc))))){
   const r=doc.runs.find(r=>r.id===selected);
   bind($('trial-count'),()=>pick('Real car — ','實車 — ')+trialText(r));
   fieldwork.read(r);
   fieldwork.update(doc);
   drawPairs();
   noteMessage(memoryOnly?storageWarning:'Observation saved on this browser.');
  }else $('j-note-status').textContent=$('j-status').textContent;
 }catch(e){noteMessage(e.message);}
};
$('j-final').onclick=()=>{try{const next=C.finalize(note(C.copy(doc)),selected,$('j-reason').value);if(save(next)){detail(selected);draw();noteMessage('Final design selected. Download your record and hand it in to your teacher.');}else $('j-note-status').textContent=$('j-status').textContent;}catch(e){noteMessage(e.message);}};
function download(){if(!doc)throw Error('Record an experiment first.');const url=URL.createObjectURL(new Blob([JSON.stringify(doc)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=`derby-${doc.classCode}-${doc.student}.json`.replace(/[^\w.\-]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('j-download').onclick=()=>{try{download();message('Record downloaded. Hand this file in to your teacher.');}catch(e){message(e.message);}};
$('j-new').onclick=()=>{
 const question=pick(
  'Start a new student session? Download the current record first. This clears this notebook and disconnects teacher delivery on this browser.',
  '要開始新的實驗嗎？請先下載記錄。這會清除此瀏覽器的實驗筆記，並中斷老師收集服務的連線。');
 if(!confirm(question))return;
 try{
  if(!memoryOnly){
   localStorage.removeItem('derby-collector-v1');
   localStorage.removeItem(key);
  }
  doc=null;
  window.dispatchEvent(new Event('derby-notebook-cleared'));
  blocked=false;selected=null;
  $('j-detail').hidden=true;
  for(const field of ['class','student','prediction','changed','observation','reason','measured','time2','time3'])$('j-'+field).value='';
  for(const field of ['j-summary','j-setup','trial-count'])bind($(field),()=>'');
  $('j-title').textContent=$('j-note-status').textContent='';
  $('real-check').open=false;
  for(const {outcome,location} of trialInputs){
   outcome.value=location.value='';outcome.onchange();
  }
  draw();message('Ready for a new student.');
 }catch(e){message(e.message);}
};
$('j-import').onclick=()=>$('j-file').click();$('j-file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>5e6)throw Error('File is too large.');const next=readNotebook(await f.text());if(doc&&!confirm(DerbyLocale.pick('Replace this browser notebook? Download the current record first.','要取代此瀏覽器的筆記嗎？請先下載目前的記錄。')))return;if(save(next)){
 blocked=false;
 selected=null;
 $('j-detail').hidden=true;
 $('j-prediction').value=$('j-changed').value='';
 DerbyTests.clear();
 const last=next.runs.at(-1);
 if(last){
  DerbyActivity.select(last.mode);
  DerbyExperiment.restore(last.setup);
  detail(last.id);
 }
 draw();
 message('Record restored. The last test’s lab and design are ready.');
}}catch(e){message(e.message);}finally{e.target.value='';}};
showStorage();draw();if(blocked)message('Saved notebook could not be read. It has not been overwritten.');
})();
