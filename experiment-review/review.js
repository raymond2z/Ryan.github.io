(()=>{
'use strict';
const C=ExperimentRecords,$=id=>document.getElementById(id),docs=new Map();
const {pick,word,bind}=DerbyLocale;
let active=null;
DerbyLocale.add(`
CLASSROOM / EXPERIMENTS|課堂實驗
See the thinking|從實驗數據
behind each design.|看懂設計思路
Teacher review · Import student records, compare progress, and inspect final decisions.|教師評閱 · 匯入學生記錄、比較探究過程，查看最後的設計和理由。
Collect your class|收集全班記錄
Select the JSON files students handed in. Files are processed on this device and are not uploaded. Keep the original files; this view clears when you close it.|選擇學生提交的 JSON 檔案。檔案只在目前裝置上處理，關閉頁面後清空。請保留原始檔案。
Import student records|匯入學生記錄
Export class summary CSV|匯出全班摘要 CSV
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
  const result=r.mode==='balance'?balanceText(r):word(r.result.status)+' · '+r.result.time.toFixed(3)+' s';
  box.append(node('summary',pick('Test ','測試 ')+(i+1)+' · '+word(r.mode)+' · '+result+(r.id===d.final?.runId?pick(' · FINAL',' · 最終設計'):'')));
  for(const [label,value] of [['Prediction',r.prediction],['Changed',r.changed],['Observation',r.observation],['Real car time',r.measured===null?'':r.measured+' s']]){
   box.append(node('p',word(label)+' — '+(value?(label==='Changed'&&r.mode==='balance'?pick(value,value.split(', ').map(DerbyLocale.changes).join('、')):value):word('Not recorded'))));
  }
  if(r.mode==='balance'){
   box.append(node('p',pick('Real car — ','實車 — ')+trialText(r)));
   if(r.result.checks)box.append(node('p',pick('Calculation steps · ','計算步長 · ')+r.result.checks.map(c=>
    (c.dt*1000)+' ms → '+word(c.status)+' ('+c.minimumClearanceMm.toFixed(3)+' mm)').join(' · ')));
  }
  const data=document.createElement('details');
  data.append(node('summary',pick('Settings and raw measurements','設定與原始量度數據')),node('pre',JSON.stringify({createdAt:r.createdAt,modelVersion:r.modelVersion,setup:r.setup,result:r.result},null,2)));
  box.append(data);
  $('history').append(box);
 });
 if(scroll)$('title').scrollIntoView({block:'start'});
}
function draw(){
 $('rows').replaceChildren();
 const list=[...docs.values()].filter(matches);
 $('count').textContent=list.length+pick(' sessions · ',' 份記錄 · ')+list.filter(d=>missing(d)).length+pick(' need an explanation',' 份欠缺解釋');
 for(const d of list){
  const s=C.summary(d),tr=document.createElement('tr'),pairs=C.comparisons(d);
  for(const value of [d.classCode+' / '+d.student,s.count,s.designs,s.raceBest===null?'—':s.raceBest.toFixed(3)+' s'])tr.append(node('td',value));
  tr.append(node('td',pairs.length ? pairs.length+pick(' paired · ',' 組比較 · ')+(missing(d)?missing(d)+pick(' missing explanation',' 組欠解釋'):pick('explained','已解釋')) : '—',missing(d)?'missing':''));
  tr.append(node('td',d.final?pick('Test ','測試 ')+(d.runs.findIndex(r=>r.id===d.final.runId)+1):pick('Not chosen','未選擇')));
  const td=document.createElement('td'),b=node('button',pick('View history','查看歷程'));
  b.onclick=()=>detail(d);td.append(b);tr.append(td);$('rows').append(tr);
 }
}
window.addEventListener('derby-language',()=>{
 document.title=pick('Experiment Review · Teacher','實驗記錄 · 教師評閱');
 draw();
 if(active&&!$('detail').hidden){
  const open=[...$('history').querySelectorAll('details')].map(d=>d.open);
  detail(active,false);
  $('history').querySelectorAll('details').forEach((d,i)=>d.open=open[i]);
 }
});
bind($('status'),()=>pick('No records imported.','尚未匯入記錄。'));
DerbyLocale.init();
$('files').onchange=async e=>{let ok=0,skipped=0;const errors=[];for(const f of e.target.files){try{if(f.size>5e6)throw Error('File exceeds 5 MB.');const d=C.parse(await f.text()),old=docs.get(d.id);if(old){const stamp=x=>Math.max(Date.parse(x.updatedAt)||0,Date.parse(x.final?.createdAt)||0,...x.runs.map(r=>Date.parse(r.createdAt)));if(d.runs.length<old.runs.length||stamp(d)<stamp(old)){skipped++;continue;}}docs.set(d.id,d);ok++;}catch(err){errors.push(f.name+': '+err.message);}}draw();$('detail').hidden=true;bind($('status'),()=>pick(ok+' imported; '+skipped+' older copies skipped. ','已匯入 '+ok+' 份，略過 '+skipped+' 份舊版本。')+errors.join(' '));e.target.value='';};$('filter').oninput=$('needs-note').onchange=()=>{draw();$('detail').hidden=true;};
$('csv').onclick=()=>{const rows=[['Project','Class','Student','Session','Experiments','Distinct setups','Best grounded race (s)','Best clear balance (s)','Final test','Reason','Balance pairs','One change','Missing explanation','Real-car releases']];for(const d of [...docs.values()].filter(matches)){const s=C.summary(d);rows.push([d.project,d.classCode,d.student,d.id,s.count,s.designs,s.raceBest,s.balanceBest,d.final?d.runs.findIndex(r=>r.id===d.final.runId)+1:'',d.final?.reason||'',C.comparisons(d).length,C.comparisons(d).filter(p=>p.diff.length===1).length,missing(d),d.runs.reduce((sum,r)=>sum+(r.trials?.length||0),0)]);}const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(C.csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='experiment-summary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};})();
