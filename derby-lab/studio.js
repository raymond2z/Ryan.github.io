(()=>{
'use strict';
const $=id=>document.getElementById(id);
const {pick,word}=DerbyLocale, R=DerbyReplay, C=ExperimentRecords;
const dialog=$('duel');
let lens=false,runs=[],pair=[],clock=0,duration=0,frame=null,last=0;
const point=run=>run.collision||run.closestApproach;
function pause(){
  cancelAnimationFrame(frame);frame=null;
  $('duel-play').textContent=clock>=duration?pick('↻ Replay','↻ 重播'):pick('▶ Play','▶ 播放');
}
function draw(){
  if(!dialog.open||runs.length!==2)return;
  const state=R.pairAt(runs,clock);
  DerbyCarView.course($('duel-map'),runs,state.frames);
  for(const [i,key] of ['a','b'].entries()){
    const {sample:s,ended}=state.frames[i],run=runs[i],x=pair[i].entry.result;
    DerbyCarView.scene($(key+'-car'),run,s,{lane:key.toUpperCase(),compact:true,lens});
    const gap=(s.gap*1000).toFixed(2);
    $(key+'-reading').textContent=pick('Now ','此刻 ')+gap+' mm';
    $(key+'-status').textContent=ended?
      word(C.evidence(x).label)+' · '+run.time.toFixed(4)+' s':
      s.v.toFixed(2)+' m/s · '+(!s.front&&!s.rear?pick('In air','騰空'):!s.front?pick('Front up','前輪離地'):!s.rear?pick('Rear up','後輪離地'):pick('On track','貼地'));
  }
  $('duel-clock').textContent=clock.toFixed(4)+' s';
  $('duel-time').value=duration?clock/duration*10000:0;
  $('duel-prev').disabled=clock<=0;
  $('duel-next').disabled=clock>=duration;
  $('duel-play').disabled=!duration;
}
function zoom(state){
  lens=state;
  $('duel-zoom').setAttribute('aria-pressed',lens);
}
$('duel-zoom').onclick=()=>{zoom(!lens);draw();};
function seek(t){
  clock=Math.max(0,Math.min(duration,t));pause();draw();
}
function tick(now){
  if(frame===null||!dialog.open)return;
  clock=Math.min(duration,clock+Math.max(0,Math.min(.05,(now-last)/1000))*Number($('duel-rate').value));
  last=now;draw();
  if(clock>=duration)pause();
  else frame=requestAnimationFrame(tick);
}
$('duel-play').onclick=()=>{
  if(frame!==null)return pause();
  if(clock>=duration){clock=0;zoom(false);}
  $('duel-play').textContent=pick('Ⅱ Pause','Ⅱ 暫停');
  last=performance.now();frame=requestAnimationFrame(tick);
};
$('duel-time').oninput=e=>seek(Number(e.target.value)/10000*duration);
$('duel-prev').onclick=()=>seek(R.adjacent(runs,clock,-1));
$('duel-next').onclick=()=>seek(R.adjacent(runs,clock,1));
$('duel-open').onclick=()=>openPair(DerbyTests.pair());
function openPair(data,demo=false){
  if(data.length!==2)return;
  pair=data;
  $('demo-try').hidden=!demo;
  DerbyDynamicsUI.stop();
  runs=pair.map(t=>t.run);
  duration=Math.max(...runs.map(r=>r.time));
  labelPair();
  zoom(false);if(!dialog.open)dialog.showModal();seek(0);
  if(duration&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)$('duel-play').click();
}
function labelPair(){
  $('duel-title').textContent=!$('demo-try').hidden?pick('Demo · Same bend, two heights','示範 · 同一個彎，兩種高度'):pick('Two cars, one clock','兩輛車，同時出發');
  const changes=C.changes(pair[0].entry.setup,pair[1].entry.setup);
  $('duel-note').textContent=changes.map(d=>word(d.label)+' '+word(d.from)+' → '+word(d.to)).join(' · ');
  $('duel-result').textContent=(changes.some(d=>['profile','params.tilt'].includes(d.key))?
    pick('Different tracks or tilts. Compare the gaps on each course separately. ','賽道或傾角不同，請分別觀察兩條賽道上的間隙。'):
    changes.length>1?pick('Several settings changed. Try changing only one. ','改動了多項設定，試試只改一項。'):'')+
    pick('Each car holds its last frame when it stops. Negative gaps show overlap.','每輛車停止後會停留在最後一格。間隙為負值表示車底與賽道重疊。');
  runs.forEach((r,i)=>{
    const key=i?'b':'a',event=point(r);
    $(key+'-design').textContent=pick('Clearance ','離地 ')+r.g.clearance+'\u00a0mm · '+pick('Length ','車長 ')+r.g.length+'\u00a0mm';
    const mark=$(key+'-mark'),label=document.createElement('span');
    mark.disabled=!event;
    label.textContent=key.toUpperCase()+' · '+(!event?pick('No location','沒有位置'):r.collision?pick('Contact','接觸點'):pick('Min. gap','最小間隙'));
    mark.replaceChildren(label);
    if(event&&!r.collision)mark.append(' '+(r.minGap*1000).toFixed(2)+'\u00a0mm');
    mark.onclick=()=>{if(event){zoom(true);seek(event.t);}};
  });
}
window.addEventListener('derby-language',()=>{
  if(!dialog.open||pair.length!==2)return;
  labelPair();
  if(frame===null)pause();
  else $('duel-play').textContent=pick('Ⅱ Pause','Ⅱ 暫停');
  draw();
});
let demoPair;
$('demo-watch').onclick=()=>{
  try{
    demoPair??=R.demo(window.DERBY_DEMO);
    openPair(demoPair,true);
  }catch{
    $('test-message').textContent=pick('Check demo-data.js or run tests A and B manually.','請檢查 demo-data.js 檔案，或自行測試 A、B 兩車。');
  }
};
$('duel-close').onclick=()=>dialog.close();
dialog.onclose=()=>{if(!dialog.open){pause();runs=[];pair=[];}};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
new ResizeObserver(draw).observe($('duel-map'));

// The task strip follows the actual controls and the inputs in both recorded
// snapshots. No scores are granted for just pressing the action button.
const selection=$('mission-select'),action=$('mission-action');
const {lesson}=DerbyLocale;
let mission=lesson==='race'?'speed':['bend','nose','margin'].includes(lesson)?lesson:'free';
let completedRace=false,savedKey='',loading=false;
const modeOf=id=>id==='speed'?'race':'balance';
const scroll=id=>$(id).scrollIntoView({block:'center'});
function go(id){scroll(id);$(id).focus({preventScroll:true});}
function step(n,text,button,fn) {
  $('mission-step').textContent=n===4?pick('Done','完成'):n+' / 3';
  $('mission-task').textContent=text;
  $('mission-dots').replaceChildren(...[1,2,3].map(i=>{
    const bar=document.createElement('i');bar.className=n>i?'done':n===i?'active':'';
    return bar;
  }));
  action.textContent=button;action.onclick=fn;
}
function sameSpeedSettings(p,q) {
  return Object.keys(p).every(key=>key==='crr'||p[key]===q[key]);
}
function raceGuide(){
  const a=DerbyExperiment.raceReference(),b=DerbyExperiment.capture();
  if(b.profile!=='straight')return step(1,pick('Switch to the straight slope to compare resistance.','切換至直線斜坡來比較阻力。'),pick('Start over','重新開始'),load);
  if(!a)return step(1,pick('Save car A on the straight slope.','在直線斜坡上設定 A 車。'),pick('Set A','設定 A 車'),()=>$('pin-race').click());
  if(!sameSpeedSettings(a,b.params))
    return step(2,pick('Use the straight slope and change only rolling resistance.','使用直線斜坡，只改動滾動阻力。'),pick('Start over','重新開始'),load);
  if(a.crr===b.params.crr)
    return step(2,pick('Change rolling resistance for B. Which car will be faster?','改變 B 車的滾動阻力。你估哪一輛會較快？'),pick('Adjust B','調整 B 車'),()=>go('range-crr'));
  if(!completedRace)return step(3,pick('Run both cars and compare the finish times.','讓兩車同時出發，比較完賽時間。'),pick('Go to race','前往競速'),()=>go('play'));
  step(4,pick('Which car arrived first? Record the difference.','哪輛車先到？記下時間差。'),pick('Notebook','實驗筆記'),()=>go('j-prediction'));
}
// Keep the original 14 mm baseline across successive engineering attempts.
window.DerbyChallenge={keepA:a=>mission==='margin'&&selection.value===mission&&
  !C.changes(a,DerbyBalance.lesson()).length};
function marginGuide(entries,now,start){
  const E=DerbyEvidence;
  const changes=C.changes(start,now);
  const adjust=()=>go('drag-clearance');
  if(entries.length===2&&E.marginPair(entries[0],entries[1])){
    if(savedKey===entries[1].id&&DerbyJournal.explained(entries[1].id))return step(4,pick('All five checks met the 1 mm goal. Review the evidence in your report.','五次複核都達成 1 mm 目標，到報告查看證據。'),pick('View report','查看報告'),()=>$('j-report').click());
    if($('pair-observation').value.trim())return step(3,pick('Save both tests to earn the design badge.','儲存兩次測試，取得設計徽章。'),pick('Go to save','前往儲存'),()=>scroll('save-pair'));
    return step(3,pick('All five checks passed. Explain how much space B had at the tightest point.','五次複核都達標。寫下 B 車在最窄處還有多少空隙。'),pick('Explain','寫下解釋'),()=>go('pair-observation'));
  }
  if(changes.some(c=>c.key!=='geometry.clearance')){
    return step(2,pick('Only change ground clearance. Restore the other settings.','只改離地高度，請還原其他設定。'),pick('Restore','還原'),()=>{
      start.geometry.clearance=now.geometry.clearance;
      DerbyExperiment.restore({...start,options:now.options});
    });
  }
  const last=entries[1];
  if(last&&!C.changes(last.setup,now).length){
    const gap=Math.min(...last.result.checks.map(c=>c.minimumClearanceMm));
    const outcome=last.result.verdict==='clear'?pick('Smallest checked gap ','複核最小間隙 ')+gap.toFixed(3)+' mm. ':pick('No clear pass. ','未能順利通過。');
    return step(2,outcome+pick('Try B again. Leave ≥ 1 mm with clearance ≤ 19 mm. A stays fixed.','再試 B 車，間隙至少 1 mm，離地最多 19 mm。A 車保留。'),pick('Adjust B','調整 B 車'),adjust);
  }
  if(now.geometry.clearance<=14||now.geometry.clearance>19)
    return step(2,pick('Raise only the body. Stay at or below 19 mm and leave a 1 mm gap.','只提高車底。離地最多 19 mm，間隙至少 1 mm。'),pick('Adjust B','調整 B 車'),adjust);
  return step(2,pick('Will B finish with at least 1 mm to spare? Predict, then test.','B 車完賽時能全程留有 1 mm 間隙嗎？先預測，再測試。'),pick('Predict','寫下預測'),()=>go('test-idea'));
}
function balanceGuide(){
  const entries=DerbyTests.pair().map(t=>t.entry),nose=mission==='nose';
  const start=DerbyBalance.lesson(),target=DerbyBalance.lesson();
  if(nose){start.geometry.length=155;start.geometry.clearance=18;}
  target.geometry.clearance=18;
  const match=(entry,model)=>entry&&!C.changes(entry.setup,model).length;
  const now=DerbyExperiment.capture();
  if(!entries.length){
    if(C.changes(start,now).length)return step(1,pick('Return to the starting car to make a fair test.','先回到起始設定，再進行公平測試。'),pick('Reset A','還原 A 車'),load);
    if(mission==='margin')return step(1,pick('Test A at 14 mm. Can B leave a 1 mm gap with clearance ≤ 19 mm?','先試 14 mm 的 A 車。B 車離地最多 19 mm，能留出 1 mm 間隙嗎？'),pick('Predict','寫下預測'),()=>go('test-idea'));
    return step(1,nose?pick('Predict what a 155 mm body will do. Test A.','車長 155 mm，車頭會碰軌嗎？先預測，再測試 A。'):
      pick('Predict what happens at 14 mm. Run test A.','離地 14 mm 會碰軌嗎？先預測，再測試 A。'),pick('Predict','寫下預測'),()=>go('test-idea'));
  }
  if(mission==='margin'&&match(entries[0],start))return marginGuide(entries,now,start);
  if(!match(entries[0],start)||entries.length===2&&!match(entries[1],target)){
    return step(2,pick('These cars use other settings. Save your work before restarting.','這組車輛使用了其他設定，重新開始前可先儲存。'),pick('Start over','重新開始'),load);
  }
  if(entries.length===1){
    if(C.changes(now,target).length)return step(2,nose?pick('Change only body length to 140 mm.','只把車長改為 140 mm。'):
      pick('Change only ground clearance to 18 mm.','只把離地高度改為 18 mm。'),nose?pick('Set 140 mm','改為 140 mm'):pick('Set 18 mm','改為 18 mm'),()=>{
        DerbyExperiment.restore({...target,options:now.options});go('test-idea');
      });
    return step(2,pick('Predict what will change, then run test B.','預測會有甚麼變化，再測試 B。'),pick('Predict','寫下預測'),()=>go('test-idea'));
  }
  if(savedKey===entries[1].id)return step(4,pick('Both tests saved. Explain your evidence in the notebook.','兩次測試已儲存，可在筆記補充解釋。'),pick('Notebook','實驗筆記'),()=>scroll('experiment-notebook'));
  if($('pair-observation').value.trim())return step(3,pick('Enter your class and group, then save both tests.','填好班別和組別，再儲存兩次測試。'),pick('Go to save','前往儲存'),()=>scroll('save-pair'));
  return step(3,pick('Watch both cars. Write one difference below the results.','同步看兩輛車，在結果下寫出一個差別。'),pick('Watch A + B','雙車同步'),()=>$('duel-open').click());
}
function guide(){
  if(loading)return;
  const active=mission!=='free'&&mission===selection.value;
  $('mission-progress').hidden=!active;
  $('mission-start').hidden=selection.value==='free';
  $('mission-start').textContent=active?pick('Restart','重新開始'):pick('Load challenge','載入任務');
  if(active)(mission==='speed'?raceGuide:balanceGuide)();
}
function load(){startChallenge(selection.value);}
function startChallenge(chosen){
  if(chosen==='free')return;
  const speed=chosen==='speed';
  if(!speed&&(DerbyTests.pair().length||$('test-idea').value.trim())&&
    !confirm(pick('Replace the working comparison? Saved notebook entries will stay.','要取代目前的比較嗎？已儲存的實驗筆記會保留。')))return;
  loading=true;
  try{
    const setup=DerbyBalance.lesson();
    setup.options=DerbyExperiment.capture().options;
    if(speed){
      setup.params={...DerbyPhysics.defaults};setup.profile='straight';
      setup.geometry=DerbyFitUI.get();setup.dynamics=DerbyDynamicsUI.get();
      DerbyExperiment.unpin();
    }else if(chosen==='nose'){setup.geometry.length=155;setup.geometry.clearance=18;}
    mission=selection.value=chosen;completedRace=false;savedKey='';
    DerbyActivity.select(modeOf(chosen));
    DerbyExperiment.restore(setup);
    if(!speed)DerbyTests.clear();
  }finally{loading=false;guide();}
}
// Every shortcut goes through the same draft protection. Selecting the
// activity after confirmation also closes an open demo.
$('demo-try').onclick=$('pitch-lesson').onclick=()=>startChallenge('bend');
selection.value=mission;
selection.onchange=()=>{if(selection.value==='free')mission='free';guide();};
$('mission-start').onclick=load;
window.addEventListener('derby-activity-change',()=>{
  if(dialog.open)dialog.close();
  if(!loading&&mission!=='free'&&modeOf(mission)!==DerbyActivity.get())mission=selection.value='free';
  guide();
});
window.addEventListener('derby-setup-change',()=>{completedRace=false;guide();});
window.addEventListener('derby-race-complete',e=>{completedRace=!!(e.detail.combined&&e.detail.finished);guide();});
window.addEventListener('derby-test-view',guide);
window.addEventListener('derby-pair-saved',()=>{savedKey=DerbyTests.pair()[1]?.entry.id;guide();});
window.addEventListener('derby-notebook-cleared',()=>{savedKey='';mission=selection.value='free';guide();});
$('pair-observation').addEventListener('input',()=>{savedKey='';guide();});
window.addEventListener('derby-notebook-saved',guide);
window.addEventListener('derby-language',()=>{
  document.title=pick('Derby Lab | Pinewood Track Simulator','Derby Lab | 小車賽道模擬器');
  guide();
});
const guideLink=document.querySelector('a[href="student-guide.html"]');
const notebookLink=document.querySelector('a[href="#experiment-notebook"]');
guideLink.textContent='Guide';notebookLink.textContent='Notebook';
$('language').before(guideLink,notebookLink);
const layout=document.createElement('div');
layout.className='studio-nav';
const nav=document.querySelector('.activity-picker');
nav.before(layout);layout.append(nav,$('track-picker'));
guide();
DerbyLocale.init();
if(DerbyLocale.demo&&DerbyActivity.get()==='balance')$('demo-watch').click();
})();
