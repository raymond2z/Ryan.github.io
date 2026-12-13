(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {pick:p}=DerbyLocale,E=DerbyEvidence,R=DerbyReport;
const sec=n=>n.toFixed(3)+' s';
let current=null,doc=null,dirty=false;
const ids=['j-measured','j-time2','j-time3'];
const simulate=params=>DerbyPhysics.simulate(DerbyTracks.race('straight'),params);
function node(tag,text,cls){
 const el=document.createElement(tag);
 if(text!=null)el.textContent=text;
 if(cls)el.className=cls;
 return el;
}
function mount(){
 const progress=node('section',null,'field-progress');
 progress.dataset.verbatim='';
 progress.innerHTML='<div><h3 id="badge-heading"></h3><button class="button" id="j-report" type="button"></button></div><div id="badges"></div><p id="report-help"></p>';
 $('j-count').after(progress);
 $('j-report').onclick=()=>{if(doc?.runs.length)R.open(doc);};
 const section=node('section',null,'field-card');
 section.id='timed-check';
 section.dataset.verbatim='';
 section.innerHTML=`<h3 id="timed-heading"></h3><p id="timed-help"></p>
 <div class="field-times"></div>
 <label class="timing-confirm"><input type="checkbox" id="j-matched"><span id="match-label"></span></label>
 <div id="field-feedback" role="status"></div>
 <button type="button" id="try-fit" class="button secondary" hidden></button>`;
 $('real-check').after(section);
 ids.forEach((id,i)=>{
  const label=node('label');
  label.htmlFor=id;
  const control=node('input');
  Object.assign(control,{type:'number',inputMode:'decimal',id,min:'0.001',max:'3600',step:'any',placeholder:'—'});
  label.append(node('span'),control);
  section.querySelector('.field-times').append(label);
 });
 for(const el of [section,$('real-check'),$('j-observation')]){
  el.addEventListener('input',edited);
  el.addEventListener('change',edited);
 }
 $('try-fit').onclick=()=>{
  if(!current?.fit||dirty)return;
  const original=ExperimentRecords.copy(current.setup);
  const estimate=E.calibrate(current,simulate).fit;
  if(!estimate||estimate.crr!==current.fit.crr||Math.abs(estimate.time-current.fit.time)>1e-8){
   $('field-feedback').textContent=p('Save the measurements again to recalculate this fit.','請再次儲存量度資料，重新校準。');
   return;
  }
  DerbyActivity.select('race');
  DerbyExperiment.unpin();
  DerbyExperiment.restore(original);
  $('pin-race').click();
  DerbyExperiment.restore({...original,params:{...original.params,crr:estimate.crr}});
  $('race-activity').scrollIntoView({block:'start'});
  $('play').focus({preventScroll:true});
 };
 window.addEventListener('derby-language',render);
}
function edited(){
 $('j-note-status').textContent='';
 dirty=true;
 feedback();
 $('report-help').textContent=p('Save your observation first. Reports include saved entries only.','請先儲存觀察。報告只包括已儲存的記錄。');
}
function recordTimes(r){
 const times=[];
 for(const id of ids){
  const input=$(id);
  if(input.validity.badInput)throw Error(p('Enter a time in seconds.','請輸入以秒為單位的時間。'));
  if(input.value==='')continue;
  if(id!==ids[times.length])throw Error('Record the releases in order, starting with 1.');
  const n=Number(input.value);
  if(!Number.isFinite(n)||n<=0||n>3600)throw Error('Enter a real car time greater than 0 and at most 3600 seconds.');
  times.push(n);
 }
 r.times=times;
 r.measured=E.mean(times);
 r.matched=!!times.length&&$('j-matched').checked;
 delete r.fit;
 const {fit}=E.calibrate(r,simulate);
 if(fit)r.fit=fit;
}
function read(r){
 current=r;dirty=false;
 const values=E.compare(r).values;
 ids.forEach((id,i)=>$(id).value=values[i]??'');
 $('j-matched').checked=!!r.matched;
 render();
}
function update(d){
 doc=d;
 if(!d||!d.runs.some(r=>r.id===current?.id)){
  current=null;dirty=false;
  ids.forEach(id=>$(id).value='');
  $('j-matched').checked=false;
  feedback();
 }
 render();
}
function render(){
 const earned=doc?E.evidence(doc).badges:{};
 const n=Object.values(earned).filter(Boolean).length;
 $('badge-heading').textContent=p('Engineering badges','工程徽章')+' · '+n+' / 4';
 $('j-report').textContent=p('View report','查看報告');
 $('j-report').disabled=!doc?.runs.length;
 $('badges').replaceChildren();
 for(const [id,name,rule] of R.badges()){
  const item=node('div',null,earned[id]?'earned':'');
  const icon=node('span',earned[id]?'✓':'○');
  icon.setAttribute('aria-label',earned[id]?p('Earned','已獲得'):p('Open','未完成'));
  item.dataset.badge=id;
  item.append(icon,node('b',name),node('small',rule));
  $('badges').append(item);
 }
 $('report-help').textContent=dirty?p('Save your observation first. Reports include saved entries only.','請先儲存觀察。報告只包括已儲存的記錄。'):
  doc?.runs.length?p('Print or download your report. Hand in the JSON record for teacher review.','可以列印或下載報告。請交回 JSON 記錄供教師評閱。'):p('Record a test to start your report. Badges track activities. Your teacher reviews the explanation.','記錄測試後即可查看報告。徽章記錄活動，解釋由老師評閱。');
 if(!current)return;
 const race=current.mode==='race',straight=race&&current.setup.profile==='straight'&&current.setup.params.v0===0;
 $('timed-heading').textContent=p('Real car vs. simulation','實車與模擬');
 $('timed-help').textContent=p('Leave unmeasured times blank. ','沒有計時請留空。')+(race?
  p('Time the same reference point from start to finish. ','起點和終點使用車上同一參考點。')+
  (straight?p('For calibration, repeat three times. We fit rolling resistance to the first two and check the third.','校準需要三次計時。以頭兩次估算滾動阻力，用第三次檢查。'):
  p('For calibration, record a Race Lab test on the straight slope with zero starting speed.','要校準，請在競速實驗選擇直線斜坡，初速設為零，再記錄測試。')):
  p('Use the same starting pose and stop the clock when the nose crosses the finish. Record body contact above.','使用相同起始位置，車頭越過終點時計時結束。在上方記錄車底接觸。'));
 ids.forEach((id,i)=>$(id).previousElementSibling.textContent=p('Release ','第 ')+(i+1)+p(' (s)',' 次（秒）'));
 $('match-label').textContent=p('Same car, track, release and timing points as the simulation.','車輛、賽道、放車方式和計時點均與模擬相同。');
 $('try-fit').textContent=p('Compare original A with fitted B →','比較原本 A 車和校準後 B 車 →');
 feedback();
}
function feedback(){
 const box=$('field-feedback');
 box.replaceChildren();$('try-fit').hidden=true;
 if(!current)return;
 if(dirty){
  box.append(node('p',p('Unsaved changes. Choose Save observation to update the comparison.','尚未儲存。按「儲存觀察」更新比較。')));
  return;
 }
 const r=current,q=E.compare(r);
 const contact=R.contacts(r);
 if(contact)box.append(node('p',contact,q.mismatch?'field-warn':''));
 if(!q.values.length)return;
 const readout=node('div',null,'field-totals');
 for(const [label,value] of [
  [p('Simulation','模擬'),q.predicted===null?'—':sec(q.predicted)],
  [p('Real mean','實測平均'),sec(q.average)],
  [p('Real − model','實測 − 模擬'),q.delta===null?'—':(q.delta>0?'+':'')+sec(q.delta)]
 ]){
  const col=node('div');col.append(node('span',label),node('strong',value));readout.append(col);
 }
 box.append(readout);
 if(q.delta===null){
  box.append(node('p',!r.matched?p('Confirm matching conditions only if you used the same timing points and setup.','請確認是否使用相同的計時點和設定。'):
   p('The model needs a clear, grounded finish and no reported contact to compare times.','只有模型穩定貼地完賽，且實測無碰軌，才可比較時間。'),'field-warn'));
  return;
 }
 box.append(node('p',p('Difference as a share of simulated time ','差異佔模擬時間 ')+(q.percent>0?'+':'')+q.percent.toFixed(1)+'%'+
  (q.spread===null?'':p(' · Fastest to slowest spread ',' · 最快與最慢相差 ')+sec(q.spread))));
 if(q.fit){
  const {before,after}=q.fit;
  box.append(node('h4',p('Calibration check','校準檢查')),node('p',R.fitText(r)));
  box.append(node('p',Math.abs(before-after)<.0005?p('No clear improvement at millisecond precision.','以毫秒計，未見明顯改善。'):
    after<before?p('The new prediction is closer on release 3. Repeat with new runs.','新預測較接近第 3 次時間，請增加實測驗證。'):
    p('The original was closer on release 3. Recheck the release before changing the design.','原預測較接近第 3 次時間，請先檢查放車方式。'),after-before>=.0005?'field-warn':''));
  box.append(node('p',p('This estimate can absorb other losses. Trying it changes a working copy only.','這個估算可能包含其他損耗，試用時只改動設計副本。')));
  $('try-fit').hidden=false;
 }else if(r.mode==='race'&&r.times?.length===3&&r.setup.profile==='straight'&&r.setup.params.v0===0){
  const reason=E.calibrate(r,simulate);
  box.append(node('p',reason.reason==='range'?p('First two times average outside the model range of ','頭兩次平均超出模型範圍 ')+sec(reason.min)+' – '+sec(reason.max)+p('. Check the course and start.','，請檢查賽道和起點。'):
    p('Recheck the setup and save again. No resistance estimate was applied.','請檢查設定，再次儲存。尚未套用阻力估算。'),'field-warn'));
 }
}
window.DerbyFieldwork={mount,read,recordTimes,update};
})();
