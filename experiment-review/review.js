(()=>{
'use strict';
const C=ExperimentRecords,$=id=>document.getElementById(id),docs=new Map();
const {pick,word,bind}=DerbyLocale;
let active=null;
DerbyLocale.add(`
Lesson & rubric|教案與評量
TEACHER / REVIEW|教師評閱
Class dashboard|全班儀表板
Compare designs, check real trials and find groups that need a follow-up.|比較設計、檢查實測，找出需要跟進的組別。
Practice only. All groups, release times and real-car observations here are fictional. Your imported class stays separate.|練習班的組別、計時和實車觀察都是虛構例子，與匯入的班級資料分開。
Open JSON files locally. Keep the originals. This page clears when closed.|JSON 檔案只在這部裝置上處理。關閉頁面後會清空，請保留原檔。
Focus|重點
All sessions|全部記錄
Real-car data|實車數據
Check model vs. trials|實測不符或校準誤差增大
Missing final design|未選最終設計
Calibration recorded|已記錄校準
Reset filters|重設篩選
Experiment records|實驗記錄
Class overview|全班概況
Real car|實車
Import student records|匯入學生記錄
Export class summary CSV|匯出全班摘要 CSV
Export measurements CSV|匯出實測數據 CSV
Set up Google Sheets collection ↗|設定 Google 試算表收集服務 ↗
Filter class or student|篩選班別或學生
e.g. P4A or 07|例如 P4A 或 07
Show pairs missing an explanation|只顯示欠缺解釋的組別
Class / student|班別／學生
Tests|實驗次數
Designs|設計數目
Best grounded race|貼地完賽最佳時間
Balance pairs|平衡實驗比較
Final selection|最終選擇
Review|評閱
Record → Compare → Explain ·|記錄 → 比較 → 解釋 ·
Open Derby Lab|開啟小車實驗室
Prediction|預測
Changed|改動
Observation|觀察
Real car time|實車時間
`);
function trialText(r){
 if(!r.trials?.length)return word('Not recorded');
 return pick(C.trialsText(r),r.trials.map((t,i)=>(i+1)+'. '+(t.outcome==='clear'?'通過':'碰軌')+(t.location?'（'+t.location+'）':'')).join(' · '));
}
const E=DerbyEvidence,R=DerbyReport;
const practice=window.DERBY_PRACTICE.map(C.validate);
let demo=new URLSearchParams(location.search).get('practice')==='1';
const cache=new WeakMap();
function stats(d){
 if(!cache.has(d))cache.set(d,E.evidence(d));
 return cache.get(d);
}
const missing=d=>stats(d).missing;
function matches(d){
 const s=stats(d);
 const focus=$('focus').value;
 return (d.classCode+' '+d.student).toLowerCase().includes($('filter').value.trim().toLowerCase())&&
  (!$('needs-note').checked||s.missing>0)&&
  (!focus||focus==='review'&&s.check||focus==='physical'&&s.physical||
    focus==='final'&&!d.final||focus==='fit'&&s.observations.some(q=>q.fit));
}
const count=(n,one,many,zh)=>n+pick(' '+(n===1?one:many),zh);
const filtered=()=>[...(demo?practice:docs.values())].filter(matches);
function dashboard(list){
 const target=$('dashboard'),x=E.totals(list);
 target.replaceChildren();
 $('csv').disabled=!list.length;
 $('measurements').disabled=!x.physical;
 $('empty-table').hidden=!!list.length;
 $('empty-table').textContent=docs.size||demo?pick('No sessions match these filters.','沒有符合篩選條件的記錄。'):
   pick('Import a notebook or explore the sample class to see individual tests here.','匯入筆記或開啟練習班，在這裏查看各次實驗。');
 $('practice-note').hidden=!demo;
 $('demo-class').textContent=demo?pick('Return to my class','返回我的班別'):pick('Explore sample class','查看練習班');
 $('demo-class').setAttribute('aria-pressed',String(demo));
 $('status').hidden=demo;
 $('student-report').textContent=pick('View report','查看報告');
 const cards=node('div','','dash-cards');
 for(const [id,label,n,sub] of [
  ['groups',pick('Sessions','記錄份數'),x.sessions,pick('Matching the filters','符合目前篩選條件')],
  ['tests',pick('Saved tests','已儲存測試'),x.tests,count(x.pairs,'A/B comparison','A/B comparisons',' 組雙車比較')],
  ['observed',pick('With real-car data','有實車記錄'),x.physical,count(x.releases,'contact check','contact checks',' 次接觸檢查')+' · '+count(x.timings,'timing','timings',' 次計時')],
  ['attention',pick('Check the model','核對模型'),x.review,pick('Sessions with a mismatch or worse fit','實測不符或校準後誤差增大的記錄')]
 ]){
   const tile=node('div','','dash-cell');
   const total=node('strong',n);total.id='metric-'+id;
   tile.append(node('b',label),total,node('small',sub));cards.append(tile);
 }
 target.append(cards);
 const panels=node('div','','dash-panels');
 function chart(title,data){
  const panel=node('div','','dash-panel');panel.append(node('h3',title));
  for(const [name,n,count] of data){
   const row=node('div','','dash-row');
   const bar=node('div','','dash-bar'),fill=node('i');
   fill.style.width=(count?100*n/count:0)+'%';bar.append(fill);bar.setAttribute('aria-hidden','true');
   row.append(node('span',name),node('strong',count?n+' / '+count:'—'),bar);
   panel.append(row);
  }
  panels.append(panel);
 }
 chart(pick('Investigation progress','探究進度'),[
  [pick('Changed one setting','只改一項的比較'),x.fair,x.pairs],
  [pick('Explained the comparison','已解釋的比較'),x.pairs-list.reduce((a,d)=>a+missing(d),0),x.pairs],
  [pick('Selected a final design','已選最終設計的記錄'),x.final,x.sessions]]);
 chart(pick('Physical evidence','實車證據'),[
  [pick('Agree with a clear or contact verdict','與明確模擬結果相符的放車'),x.compared-x.mismatch,x.compared],
  [pick('Timed tests with a resistance fit','已估算阻力的計時測試'),x.calibrated,list.reduce((n,d)=>n+stats(d).observations.filter(q=>q.values.length).length,0)],
  [pick('Met the 1 mm design brief','達成 1 mm 挑戰的記錄'),x.badges[1],x.sessions]]);
 target.append(panels,node('p',pick('Each notebook counts once. Bars show counts among the filtered records. Uncertain model results are excluded from agreement. Activity counts are not grades.','每份筆記只計一次。長條顯示篩選後的數量。比對實測時排除不確定的模擬結果，活動數量不作評分。'),'dash-note'));
}
function node(tag,text,cls=''){
 const el=document.createElement(tag);
 el.textContent=text;
 el.className=cls;
 return el;
}
function balanceText(r){
 const e=C.evidence(r.result);
 return [word(e.label),pick('minimum gap ','最小間隙 ')+word(e.gap),e.where.split(' · ').map(word).join(' · ')].join(' · ');
}
function detail(d,scroll=true){
 active=d;
 $('read-tip').textContent=pick('Race and Balance timings use different models. Compare within one model and matching track / launch conditions. Counts describe activity, not attainment.','競速和平衡使用不同的計時模型。請在同一模型、相同賽道和放車條件下比較。實驗次數只反映參與情況。');
 $('detail').hidden=false;
 $('title').textContent=d.classCode+' · '+d.student;
 $('reason').textContent=d.final?pick('Final choice · Test ','最終選擇 · 測試 ')+(d.runs.findIndex(r=>r.id===d.final.runId)+1)+' — '+d.final.reason:pick('Final design not yet selected.','尚未選擇最終設計。');
 $('pairs').replaceChildren();
 for(const {a,b,diff,explanation} of C.comparisons(d)){
  const box=document.createElement('article');
  box.append(node('h3',pick('Tests ','測試 ')+(a+1)+' → '+(b+1)+' · '+(diff.length===1?pick('One change','只改一項'):diff.length+pick(' changes',' 項改動'))),
    node('p',diff.map(c=>word(c.label)+' '+word(c.from)+' → '+word(c.to)).join(' · ')));
  for(const i of [a,b]){
   const run=d.runs[i];
   box.append(node('p',(i===a?'A':'B')+' · '+balanceText(run)));
   if(run.trials?.length)box.append(node('p',pick('Real car — ','實車 — ')+trialText(run)));
  }
  box.append(node('p',explanation?pick('Explanation — ','解釋 — ')+explanation:pick('Ask the group to explain which result supports their choice.','請小組說明哪一項結果支持他們的選擇。'),explanation?'':'missing'));
  $('pairs').append(box);
 }
 $('history').replaceChildren();
 d.runs.forEach((r,i)=>{
  const box=document.createElement('details');
  const result=R.result(r);
  box.append(node('summary',pick('Test ','測試 ')+(i+1)+' · '+word(r.mode)+' · '+result+(r.id===d.final?.runId?pick(' · FINAL',' · 最終設計'):'')));
  for(const [label,value] of [['Prediction',r.prediction],['Changed',r.changed],['Observation',r.observation],['Real car time',r.measured===null?'':r.measured+' s']]){
   box.append(node('p',word(label)+' — '+(value?(label==='Changed'&&r.mode==='balance'?pick(value,value.split(', ').map(DerbyLocale.changes).join('、')):value):word('Not recorded'))));
  }
  if(r.mode==='balance'){
   box.append(node('p',pick('Real car — ','實車 — ')+trialText(r)));
   if(r.result.checks)box.append(node('p',pick('Calculation steps · ','計算步長 · ')+r.result.checks.map(c=>
    (c.dt*1000)+' ms → '+word(c.status)+' ('+c.minimumClearanceMm.toFixed(3)+' mm)').join(' · ')));
  }
  const feedback=[R.contacts(r),R.timing(r),R.fitText(r)].filter(Boolean);
  if(feedback.length){
   const q=E.compare(r);
   const comparison=node('div','','check-results');
   for(const line of feedback)comparison.append(node('p',line));
   if(q.mismatch>0||q.fit&&q.fit.after-q.fit.before>=.0005)comparison.append(node('strong',pick('Ask the group to check the track, start and timing method.','請小組核對賽道、放車方式和計時方法。'),'missing'));
   box.append(comparison);
  }
  const data=document.createElement('details');
  data.append(node('summary',pick('Settings and raw measurements','設定與原始量度數據')),node('pre',JSON.stringify({createdAt:r.createdAt,modelVersion:r.modelVersion,setup:r.setup,result:r.result,times:r.times,matched:r.matched,fit:r.fit,trials:r.trials},null,2)));
  box.append(data);
  $('history').append(box);
 });
 if(scroll)$('title').scrollIntoView({block:'start'});
}
function draw(){
 $('rows').replaceChildren();
 const list=filtered();
 dashboard(list);
 $('count').textContent=count(list.length,'session','sessions',' 份記錄')+' · '+count(list.filter(d=>missing(d)).length,'needs an explanation','need an explanation',' 份欠缺解釋');
 for(const d of list){
  const s=C.summary(d),tr=document.createElement('tr'),pairs=C.comparisons(d);
  for(const value of [d.classCode+' / '+d.student,s.count,s.designs,s.raceBest===null?'—':s.raceBest.toFixed(3)+' s'])tr.append(node('td',value));
  tr.append(node('td',pairs.length ? pairs.length+pick(' paired · ',' 組比較 · ')+(missing(d)?count(missing(d),'missing explanation','missing explanations',' 組欠解釋'):pick('explained','已解釋')) : '—',missing(d)?'missing':''));
  const field=stats(d);
  tr.append(node('td',field.check?pick('Check evidence','核對數據'):field.physical?pick('Recorded','有記錄'):'—',field.check?'missing':''));
  tr.append(node('td',d.final?pick('Test ','測試 ')+(d.runs.findIndex(r=>r.id===d.final.runId)+1):pick('Not chosen','未選擇')));
  const td=document.createElement('td'),b=node('button',pick('View history','查看歷程'));
  b.onclick=()=>detail(d);td.append(b);tr.append(td);
  const headers=document.querySelectorAll('.scroll thead th');
  [...tr.cells].forEach((cell,i)=>cell.dataset.heading=headers[i].textContent);
  $('rows').append(tr);
 }
}
window.addEventListener('derby-language',()=>{
 document.title=pick('Class dashboard · Derby Lab','全班儀表板 · 小車實驗室');
 draw();
 if(active&&!$('detail').hidden){
  const open=[...$('history').querySelectorAll('details')].map(d=>d.open);
  detail(active,false);
  $('history').querySelectorAll('details').forEach((d,i)=>d.open=open[i]);
 }
});
bind($('status'),()=>pick('No records imported.','尚未匯入記錄。'));
DerbyLocale.init();
function resetFilters(){
 $('filter').value='';$('focus').value='';$('needs-note').checked=false;
}
function refreshList(){
 active=null;
 $('detail').hidden=true;
 draw();
}
$('demo-class').onclick=()=>{demo=!demo;resetFilters();refreshList();};
$('reset-filter').onclick=()=>{resetFilters();refreshList();};
$('student-report').onclick=()=>{if(active)R.open(active);};
$('filter').oninput=$('focus').onchange=$('needs-note').onchange=refreshList;
$('files').onchange=async e=>{
 let ok=0,skipped=0;
 const errors=[];
 const stamp=x=>Math.max(Date.parse(x.updatedAt)||0,Date.parse(x.final?.createdAt)||0,...x.runs.map(r=>Date.parse(r.createdAt)));
 for(const f of e.target.files){
  try{
   if(f.size>5e6)throw Error('File exceeds 5 MB.');
   const d=C.parse(await f.text());
   if(d.project!=='derby-lab'||d.practice===true)throw Error('Choose a student Derby Lab notebook.');
   const old=docs.get(d.id);
   if(old&&(d.runs.length<old.runs.length||stamp(d)<stamp(old))){skipped++;continue;}
   docs.set(d.id,d);ok++;
  }catch(err){errors.push(f.name+' — '+err.message);}
 }
 if(demo){demo=false;resetFilters();}
 refreshList();
 bind($('status'),()=>pick(ok+' imported · '+count(skipped,'older copy skipped. ','older copies skipped. ',''),'已匯入 '+ok+' 份，略過 '+skipped+' 份舊版本。')+errors.join(' '));
 e.target.value='';
};
$('csv').onclick=()=>{
 const rows=[['Project','Class','Student','Session','Experiments','Distinct setups','Best grounded race (s)','Best clear balance (s)','Final test','Reason','Balance pairs','One change','Missing explanation','Real-car releases','Timed releases','Matched time comparisons','Contact mismatches','Comparable contact checks','Recorded resistance fits','Check model','Design badges','Practice']];
 for(const d of filtered()){
  const s=C.summary(d),v=stats(d),q=v.observations,x=E.totals([d]);
  rows.push([d.project,d.classCode,d.student,d.id,s.count,s.designs,s.raceBest,s.balanceBest,
    d.final?d.runs.findIndex(r=>r.id===d.final.runId)+1:'',d.final?.reason||'',v.pairs.length,
    v.controlled.length,v.missing,x.releases,x.timings,q.filter(item=>item.delta!==null).length,
    x.mismatch,x.compared,x.calibrated,v.check?'yes':'no',Object.values(v.badges).filter(Boolean).length,demo?'yes':'no']);
 }
 exportRows(rows,'summary');
};
$('measurements').onclick=()=>exportRows(E.measurements(filtered()),'measurements');
function exportRows(rows,kind){
 const csv=rows.map(row=>row.map(C.csvCell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');
 a.href=url;a.download=(demo?'practice-':'experiment-')+kind+'.csv';
 a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
})();
