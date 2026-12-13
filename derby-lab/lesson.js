(()=>{
'use strict';
const $=id=>document.getElementById(id),{pick:p}=DerbyLocale;
const E=DerbyEvidence,sim=params=>DerbyPhysics.simulate(DerbyTracks.race('straight'),params);
const sec=v=>v.toFixed(3)+' s';
const pages=[...document.querySelectorAll('article')];
function navigate(){
 const page=pages.find(el=>'#'+el.id===location.hash)||pages[0];
 for(const el of pages)el.hidden=el!==page;
 for(const a of document.querySelectorAll('.sections a')){
  if(a.hash==='#'+page.id)a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current');
 }
 document.title=p('Derby Lab · ','小車實驗室 · ')+page.querySelector('h2').textContent;
}
window.addEventListener('hashchange',navigate);
$('print').onclick=()=>window.print();
let changed=false;
function block(tag,text){
 const element=document.createElement(tag);
 element.textContent=text;
 return element;
}
function practice(){
 const box=$('answer');
 box.replaceChildren();
 const times=[1,2,3].map(i=>$('time-'+i).valueAsNumber);
 if(changed){
  box.append(block('p',p('Check predictions to update these results.','按「檢查預測」更新結果。')));
  return;
 }
 if(times.some(v=>!Number.isFinite(v)||v<.001||v>3600)){
  box.append(block('p',p('Enter three times from 0.001 to 3600 seconds.','請輸入三個介乎 0.001 至 3600 秒的時間。')));
  return;
 }
 const params={...DerbyPhysics.defaults};
 const run={mode:'race',setup:{profile:'straight',params},result:sim(params),times,matched:true,measured:E.mean(times)};
 const estimate=E.calibrate(run,sim);
 if(!estimate.fit){
  const message=estimate.reason==='range'?
   p('The first two times average ','首兩次平均為 ')+sec(E.mean(times.slice(0,2)))+
   p('. The model can fit ','。本模型可估算範圍為 ')+sec(estimate.min)+' – '+sec(estimate.max)+p('. Check the start and finish points.','。請檢查起點和終點。'):
   p('This setup cannot be calibrated.','這組設定無法校準。');
  box.append(block('p',message));
  return;
 }
 run.fit=estimate.fit;
 const q=E.compare(run),f=q.fit,list=block('div','');
 list.className='results';
 for(const [label,value] of [
  [p('Mean of 1 + 2','首兩次平均'),sec(f.target)],
  [p('Rolling resistance','滾動阻力係數'),params.crr.toFixed(3)+' → '+f.crr.toFixed(3)],
  [p('Prediction','預測時間'),sec(q.predicted)+' → '+sec(f.time)],
  [p('Absolute error on 3','第 3 次絕對誤差'),sec(f.before)+' → '+sec(f.after)]
 ]){
  const item=block('div','');
  item.append(block('span',label),block('strong',value));list.append(item);
 }
 const verdict=Math.abs(f.before-f.after)<.0005?p('The difference is less than half a millisecond.','差異少於半毫秒。'):
  f.after<f.before?p('The new prediction is closer on release 3.','第 3 次較接近新預測。'):
  p('The original prediction is closer on release 3.','第 3 次較接近原本預測。');
 box.append(list,block('p',verdict));
}
$('calibration').oninput=()=>{changed=true;practice();};
$('calibration').onsubmit=e=>{e.preventDefault();changed=false;practice();};
$('reset').onclick=()=>{$('calibration').reset();changed=false;practice();};
window.addEventListener('derby-language',()=>{navigate();practice();});
DerbyLocale.init();
})();
