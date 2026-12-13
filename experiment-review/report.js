(()=>{
'use strict';
const {pick:p,word}=DerbyLocale,C=ExperimentRecords,E=DerbyEvidence;
const sec=x=>x.toFixed(3)+' s';
const signed=x=>(x>0?'+':'')+x.toFixed(3)+' s';
const empty=()=>p('Not recorded','未記錄');
function node(tag,text,cls){
 const n=document.createElement(tag);
 if(text!=null)n.textContent=text;
 if(cls)n.className=cls;
 return n;
}
function badges(){
 return [
  ['fair',p('Fair test','公平測試'),p('Predict both cars and save a Balance Lab pair with one change.','在平衡實驗為兩車作預測，儲存只改一項的比較。')],
  ['design',p('1 mm designer','1 mm 設計師'),p('Leave 1 mm in all five checks and explain the challenge result.','五次複核都留有 1 mm 並解釋挑戰結果。')],
  ['field',p('Field tester','實測員'),p('Record three contact checks or three comparable times for one test.','為同一測試記錄三次接觸觀察或三次可比較的時間。')],
  ['choice',p('Design decision','設計決策'),p('Save an observation and a reason for your final design.','為最終設計儲存觀察和選擇理由。')]
 ];
}
function timing(r){
 const q=E.compare(r);
 if(!q.values.length)return '';
 const text=[p('Timed releases','實車計時')+' · '+q.values.map(sec).join(' / '),
  p('Mean ','平均 ')+sec(q.average)];
 if(q.spread!==null)text.push(p('Range width ','最大與最小相差 ')+sec(q.spread));
 if(q.delta!==null)text.push(p('Mean minus simulation ','平均減模擬 ')+signed(q.delta)+' ('+(q.percent>0?'+':'')+q.percent.toFixed(1)+'%)');
 else text.push(p('No matched finish comparison','沒有條件相符的完賽比較'));
 return text.join(' · ');
}
function contacts(r){
 const q=E.compare(r);
 if(!q.releases)return '';
 const results=r.trials.map((t,i)=>(i+1)+'. '+word(t.outcome==='clear'?'Clear':'Contact')+(t.location?' ('+t.location+')':''));
 const match=q.mismatch===null?p('Model uncertain','模型結果不確定'):
  (q.releases-q.mismatch)+' / '+q.releases+p(' agree with the model',' 次與模擬一致');
 return results.join(' · ')+' — '+match;
}
function fitText(r){
 const fit=E.compare(r).fit;
 if(!fit)return '';
 return p('Estimated rolling resistance','估算滾動阻力')+' · '+r.setup.params.crr.toFixed(3)+' → '+fit.crr.toFixed(3)+
  p(' · Mean of releases 1 and 2 ',' · 第 1、2 次平均 ')+sec(fit.target)+p(' · New prediction ',' · 新預測 ')+sec(fit.time)+
  p(' · Release 3 ',' · 第 3 次 ')+sec(fit.check)+p(' · Absolute error ',' · 絕對誤差 ')+sec(fit.before)+' → '+sec(fit.after);
}
function result(r){
 const x=r.result,e=C.evidence(x);
 const pieces=[word(e.label)];
 if(E.finished(r)||x.status==='airborne-finish')pieces.push(sec(x.time));
 if(r.mode==='balance'){
  pieces.push(p('minimum gap ','最小間隙 ')+word(e.gap));
  if(e.where!=='Not recorded')pieces.push(e.where.split(' · ').map(word).join(' · '));
 }
 return pieces.join(' · ');
}
function changeText(list){
 return list.map(d=>word(d.label)+' '+word(d.from)+' → '+word(d.to)).join(' · ');
}
function card(title){
 const n=node('div',null,'sheet-card');
 n.append(node('h3',title));
 return n;
}
function row(container,key,value){
 const el=node('div',null,'sheet-row');
 el.append(node('b',key),node('span',value||empty()));
 container.append(el);
}
function report(d){
 const sheet=node('article',null,'study-report');
 sheet.dataset.verbatim='';
 const summary=E.evidence(d),who=d.classCode+' / '+d.student;
 const names=badges().filter(([k])=>summary.badges[k]).map(([,name])=>name);
 sheet.append(node('div','DERBY / LAB    •    '+p('ENGINEERING NOTEBOOK','工程筆記'),'sheet-tag'),
  node('h1',p('My experiment report','我的實驗報告')),node('div',who,'sheet-who'),
  node('p',d.runs.length+p(d.runs.length===1?' saved test':' saved tests',' 次已儲存測試')+'   ·   '+summary.pairs.length+p(summary.pairs.length===1?' comparison':' comparisons',' 組比較')+'   ·   '+p('Design badges ','設計徽章 ')+names.length+' / 4'));
 if(d.practice)sheet.append(node('p',p('Practice report. All physical observations and times are fictional.','練習報告。所有實車觀察和計時均屬虛構。'),'sheet-tag'));
 if(names.length)sheet.append(node('p',names.join('   /   '),'sheet-tag'));
 const finalIndex=d.runs.findIndex(r=>r.id===d.final?.runId);
 const choice=card(p('My final design','我的最終設計'));
 if(finalIndex>=0){
  const r=d.runs[finalIndex];
  row(choice,p('Test ','測試 ')+(finalIndex+1),result(r));
  row(choice,p('My reason','選擇理由'),d.final.reason);
 }else choice.append(node('p',p('I have not selected a final design yet.','我還未選擇最終設計。')));
 sheet.append(choice);
 if(summary.pairs.length)sheet.append(node('h2',p('What changed?','改動了甚麼？')));
 for(const {a,b,diff,explanation} of summary.pairs){
  const pair=card(p('Tests ','測試 ')+(a+1)+' → '+(b+1)+'   /   '+(diff.length===1?p('One change','改動一項'):p('Several changes','改動多項')));
  pair.append(node('p',changeText(diff)));
  row(pair,'A',result(d.runs[a]));row(pair,'B',result(d.runs[b]));
  row(pair,p('Explanation','解釋'),explanation);
  sheet.append(pair);
 }
 sheet.append(node('h2',p('Test log','測試記錄')));
 d.runs.forEach((r,i)=>{
  const x=r.setup,g=x.geometry||{},v=x.params||{};
  const test=card((i+1)+'   /   '+word(r.mode==='balance'?'Balance Lab':'Race Lab')+' · '+word(x.profile==='straight'?'Straight slope':'Original track'));
  const settings=[];
  for(const [key,value,unit] of [
   [p('Mass','車重'),v.mass,'g'],[p('Wheel Ø','輪徑'),v.radius*2,'mm'],
   [p('Length','車長'),g.length,'mm'],[p('Wheelbase','軸距'),g.wheelbase,'mm'],
   [p('Clearance','離地'),g.clearance,'mm'],[p('Tilt','傾角'),v.tilt,'°'],[p('Start','初速'),v.v0,'m/s'],['Crr',v.crr,'']
  ])if(Number.isFinite(value))settings.push(key+' '+value+(unit?' '+unit:''));
  if(settings.length)test.append(node('p',settings.join('  ·  '),'sheet-config'));
  row(test,p('Prediction','預測'),r.prediction);
  row(test,p('Change','改動'),r.mode==='balance'?p(r.changed,r.changed.split(', ').map(DerbyLocale.changes).join('、')):r.changed);
  row(test,p('Simulation','模擬'),result(r));
  const checks=r.result.checks||[];
  if(checks.length===5){
   const gaps=checks.filter(c=>c.status==='finished').map(c=>c.minimumClearanceMm);
   const counts=gaps.length+p(' of 5 step sizes reached the finish.',' / 5 種步長算至終點。');
   const range=gaps.length>1?p(' Minimum gaps on those runs ',' 完賽時的最小間隙範圍 ')+
    Math.min(...gaps).toFixed(3)+p(' to ',' 至 ')+Math.max(...gaps).toFixed(3)+' mm.':'';
   row(test,p('Model checks','模型複核'),counts+range);
  }
  row(test,p('Real car','實車'),[contacts(r),timing(r)].filter(Boolean).join('\n'));
  if(r.fit)row(test,p('Calibration','校準'),fitText(r));
  row(test,p('Observation','觀察'),r.observation);
  sheet.append(test);
 });
 sheet.append(node('p',p('Based on saved entries only. A negative gap indicates overlap. Compare times only within the same lab and timing interval. A fitted resistance is an estimate for this setup.','只包含已儲存項目。負間隙表示重疊。只應在同一實驗室及相同計時區間比較時間。校準阻力只適用於這組設定。'),'sheet-foot'));
 return sheet;
}
const paper=`
.study-report{box-sizing:border-box;background:white;color:#183649;font:15px/1.5 system-ui,"Microsoft JhengHei",sans-serif;max-width:850px;margin:auto;text-align:left;padding:clamp(16px,4vw,42px);overflow-wrap:anywhere}
.study-report h1,.study-report h2,.study-report h3{margin:0;color:#173648;font-weight:720;letter-spacing:normal;line-height:1.25;break-after:avoid}
.study-report h1{font-size:clamp(25px,4vw,37px);margin:10px 0}
.study-report h2{font-size:22px;margin:28px 0 12px}
.study-report h3{font-size:17px;color:#196357;margin-bottom:8px}
.study-report p{font:inherit;margin:8px 0;color:#375365;white-space:pre-wrap}
.study-report .sheet-tag{color:#1c6555;letter-spacing:.07em;font-weight:720;font-size:12px}
.sheet-who{font-size:18px;font-weight:700}
.sheet-card{padding:15px 18px;border:1px solid #c6d9d6;border-left:4px solid #318874;margin-top:14px;border-radius:8px;break-inside:avoid}
.sheet-row{display:grid;grid-template-columns:125px minmax(0,1fr);gap:10px;padding:5px 0;border-top:1px solid #e7efed;white-space:pre-wrap}
.sheet-row b{color:#304e61;font-weight:650}
.study-report .sheet-config,.study-report .sheet-foot{font-size:13px}
.study-report .sheet-foot{margin-top:25px}
@media screen and (max-width:540px){.sheet-row{grid-template-columns:1fr;gap:1px}.sheet-card{padding:12px}.study-report{font-size:14px}}
@media print{@page{size:A4;margin:14mm}.study-report{padding:0;font-size:10pt;max-width:none}.study-report h1{font-size:22pt}.sheet-card{padding:9px 12px}.sheet-row{padding:3px 0}.study-report h2{font-size:15pt}.study-report h3{font-size:12pt}}`;
const style=node('style',paper+`
#report-view{width:min(850px,96vw);max-width:96vw;max-height:94dvh;border:0;border-radius:14px;background:white;padding:0;color:#173648;overscroll-behavior:contain}
#report-view::backdrop{background:#06141acc}
body:has(#report-view[open]){overflow:hidden}
#report-actions{background:#142c37;position:sticky;top:0;padding:12px;display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#report-actions button{margin:0;background:#264857;color:white;border:1px solid #5d838f;border-radius:7px;font:600 14px system-ui;padding:9px 12px;cursor:pointer}
#report-actions button:first-child{background:#cef779;color:#182614;border-color:#cef779}
#report-actions [data-language-switch]{margin-left:auto}
@media(max-width:480px){#report-actions{gap:5px;padding:8px}#report-actions button{font-size:12px;padding:8px 6px}}
#print-copy{display:none}
@media print{body.printing>:not(#print-copy){display:none!important}body.printing{background:white!important;overflow:visible!important}body.printing #print-copy{display:block!important}body.printing dialog::backdrop{display:none!important}}`);
document.head.append(style);
const dialog=node('dialog'),bar=node('div'),content=node('div');
dialog.id='report-view';bar.id='report-actions';dialog.dataset.verbatim='';
const download=node('button'),print=node('button'),lang=node('button'),close=node('button','×');
download.id='report-download';print.id='report-print';close.id='report-close';lang.dataset.languageSwitch='';
bar.append(download,print,lang,close);dialog.append(bar,content);document.body.append(dialog);
let current=null;
function render(){
 dialog.setAttribute('aria-label',p('Experiment report','實驗報告'));
 download.textContent=p('Download HTML','下載 HTML');
 print.textContent=p('Print / PDF','列印／PDF');
 close.setAttribute('aria-label',p('Close report','關閉報告'));
 const y=dialog.scrollTop;
 content.replaceChildren(report(current));
 dialog.scrollTop=y;
}
function open(d){
 current=d;
 render();
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
}
close.onclick=()=>dialog.close();
dialog.onclose=()=>{if(!dialog.open){current=null;content.replaceChildren();}};
window.addEventListener('derby-language',()=>{if(dialog.open&&current)render();});
download.onclick=()=>{
 // All student-entered strings were inserted via textContent. Serialize
 // the rendered article only, with no scripts, connections or class links.
 const data='<!doctype html><html lang="'+p('en','zh-Hant')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+p('Derby Lab · Experiment report','小車實驗室 · 實驗報告')+'</title><style>body{margin:0;background:#ecf3f2}'+paper+'</style><body>'+content.firstChild.outerHTML+'</body></html>';
 const a=node('a'),url=URL.createObjectURL(new Blob([data],{type:'text/html;charset=utf-8'}));
 a.href=url;a.download=('Derby-report-'+current.classCode+'-'+current.student+'.html').replace(/[^\p{L}\p{N}_.-]/gu,'_');
 a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function preparePrint(){
 if(!dialog.open||!current||document.getElementById('print-copy'))return;
 const copy=content.firstChild.cloneNode(true);copy.id='print-copy';document.body.append(copy);document.body.classList.add('printing');
}
function afterPrint(){document.getElementById('print-copy')?.remove();document.body.classList.remove('printing');}
window.addEventListener('beforeprint',preparePrint);
window.addEventListener('afterprint',afterPrint);
print.onclick=()=>{preparePrint();try{window.print();}finally{afterPrint();}};
window.DerbyReport={open,badges,timing,contacts,fitText,result,changeText};
})();
