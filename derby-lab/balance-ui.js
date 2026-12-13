(() => {
'use strict';
const $ = id => document.getElementById(id);
const B = DerbyBalance, C = ExperimentRecords, view = DerbyDynamicsUI;
const tests = []; // At most two timelines. The notebook only stores snapshots.
let focused = null, job = null, designFrame = 0;
const latest = () => tests.at(-1);
const letter = test => test === tests[0] ? 'A' : 'B';
const capture = () => DerbyExperiment.capture();
const isCurrent = test => test && !C.changes(test.entry.setup, capture()).length;
const pointOf = x => x.collision || x.closestApproach;
const labelOf = x => C.evidence(x).label;
const message = text => { $('test-message').textContent = text; };
const textNode = (tag,text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};

function buttons() {
  const same = isCurrent(latest());
  // Show recorded settings while inspecting a card. The live inputs remain
  // intact so returning to the design cannot discard a draft prediction.
  const reviewing=!!focused && (!isCurrent(focused) || focused!==latest());
  $('test-idea').parentElement.hidden=$('clearance-row').hidden=reviewing;
  $('viewed-idea').hidden=$('viewed-design').hidden=!reviewing;
  if(reviewing) {
    const {setup,prediction}=focused.entry;
    const id=letter(focused);
    DerbyLocale.bind($('viewed-idea'),()=>DerbyLocale.pick('Test '+id+' prediction · ','測試 '+id+' 的預測 · ')+(prediction||DerbyLocale.word('Not recorded')));
    $('viewed-setting').textContent='Ground clearance · '+setup.geometry.clearance+'\u00a0mm';
    $('return-design').textContent='Back to design · '+capture().geometry.clearance+'\u00a0mm';
  }
  $('pitch-play').disabled = !!job;
  $('cancel-test').hidden = !job;
  for(const card of $('test-cards').querySelectorAll('button'))card.disabled=!!job;
  $('pitch-play').textContent = job ? 'Checking…' : view.playing() ? 'Ⅱ Pause' :
    focused ? '▶ Replay ' + letter(focused) : same ? '▶ Replay ' + letter(latest()) : tests.length ? '▶ Run test B' : '▶ Run test A';
  $('test-idea').readOnly = !!(job || same);
  $('test-idea').placeholder = same ? 'No prediction recorded' : 'I think the front will…';
  $('new-pair').hidden = !tests.length;
  $('pair-save').hidden = $('duel-open').hidden = tests.length < 2;
  $('duel-open').disabled=$('demo-watch').disabled=!!job;
  $('save-pair').disabled = !!job;
  window.dispatchEvent(new Event('derby-test-view'));
}

function showCards() {
  const cards = $('test-cards');
  cards.replaceChildren();
  for (let i=0; i<2; i++) {
    const test = tests[i], title = 'Test '+(i ? 'B' : 'A');
    const card = document.createElement(test ? 'button' : 'div');
    card.className = 'test-card';
    if (!test) {
      card.append(textNode('small',title), textNode('span',i ? 'Change one thing and try again.' : 'Run your first design.'));
    } else {
      const {setup,result:x} = test.entry;
      const point = pointOf(x);
      card.dataset.verdict = x.verdict;
      card.setAttribute('aria-pressed',test === focused);
      card.append(textNode('small',title+' · '+setup.geometry.clearance+' mm'), textNode('strong',labelOf(x)));
      const what = x.verdict === 'too-close' ? (x.reason === 'overlap' ? 'Possible overlap' : 'Checks disagree') :
        x.collision ? x.collision.part+' hit the '+x.collision.surface.toLowerCase() :
        x.verdict === 'clear' ? 'Finished · '+x.minimumClearanceMm.toFixed(2)+' mm gap' : x.status;
      card.append(textNode('span',what));
      if (point) card.append(textNode('span',point.part.split(' overhang')[0]+' · '+point.x.toFixed(3)+' m'));
      card.title = 'Inspect '+title+' · '+DerbyTracks.label(setup.profile);
      card.onclick = () => { show(test); inspect(); };
    }
    cards.append(card);
  }
}

function showChanges() {
  const box = $('test-changes');
  box.replaceChildren();
  if (!tests.length) return;
  const pending = C.changes(latest().entry.setup,capture());
  const compared = tests.length === 2 ? C.changes(tests[0].entry.setup,tests[1].entry.setup) : [];
  if (compared.length) {
    const list = compared.map(d => d.label+' '+d.from+' → '+d.to);
    box.append(textNode('p',compared.length === 1 ? 'Only '+list[0][0].toLowerCase()+list[0].slice(1)+'.' :
      'A → B · '+list.join(' · ')+'. Change just one thing for a fair test.'));
  }
  if (!pending.length && compared.length > 1) {
    for (const d of compared) {
      const restore = textNode('button','Restore '+d.label.toLowerCase()+' to '+d.from);
      restore.className = 'text-button';
      restore.onclick = () => DerbyExperiment.restore(C.undoChange(tests[0].entry.setup,capture(),d.key));
      box.append(restore);
    }
  }
  if (!pending.length) return;
  if(tests.length===2&&window.DerbyChallenge?.keepA(tests[0].entry.setup)){
    box.append(textNode('p',isCurrent(tests[0])?'This is A. Raise the clearance to try a different B.':'A stays at 14 mm. A new test replaces B.'));
  }else box.append(textNode('p','Preview · '+pending.length+(pending.length === 1 ? ' change' : ' changes')+
    ' since '+letter(latest())+(tests.length === 2 ? '. A new test will move B to A.' : '.')));
  for (const d of pending) {
    const item = textNode('div',d.label+' '+d.from+' → '+d.to+' ');
    const undo = textNode('button','Undo');
    undo.className = 'text-button';
    undo.setAttribute('aria-label','Undo '+d.label);
    undo.onclick = () => DerbyExperiment.restore(C.undoChange(latest().entry.setup,capture(),d.key));
    item.append(undo);
    box.append(item);
  }
}

function explain(test) {
  const {result:x,prediction} = test.entry, point = pointOf(x);
  const staticText = Number.isFinite(x.staticGapMm) ? 'Wheels on track · '+x.staticGapMm.toFixed(2)+' mm minimum gap. ' : '';
  const explanation = {
    disagreement:'Some calculations stop and others finish. Try more space and check a real car.',
    overlap:'The body may touch even though the model finishes. Try more space.',
    positive:'The moving car cleared the track with '+x.minimumClearanceMm.toFixed(2)+' mm to spare.',
    contact:'The moving car touched the '+(point?.surface.toLowerCase() || 'track')+'. Watch the red dot.',
    incomplete:'The model could not confirm a complete pass. Check the measurements.'
  };
  $('test-explain').textContent = staticText+explanation[x.reason];
  $('map-label').textContent = point ? point.part+' · '+point.x.toFixed(3)+' m' : 'No location';
  $('pitch-bend').disabled = !point || !x.time;
  $('pitch-bend').textContent = test.entry.setup.profile==='straight' ? 'Slow replay' : 'Replay bend';
  $('pitch-closest').hidden = !x.closestApproach || !!x.collision;
  $('pitch-closest').disabled = !x.closestApproach;
  $('pitch-end').disabled = false;
  $('pitch-end').textContent = x.collision ? 'Inspect chassis contact' : 'Inspect final state';
  const checks = $('test-checks');
  const idea=textNode('p',''),id=letter(test);
  DerbyLocale.bind(idea,()=>DerbyLocale.word('Test '+id)+' · '+DerbyLocale.word(DerbyTracks.label(test.entry.setup.profile))+DerbyLocale.pick(' · Prediction — ',' · 預測 — ')+(prediction||DerbyLocale.word('Not recorded')));
  checks.replaceChildren(idea);
  const values = x.checks.filter(c=>c.status==='finished').map(c=>c.minimumClearanceMm);
  if (values.length>1) checks.append(textNode('p','Gap in finished runs · '+
    Math.min(...values).toFixed(3)+' to '+Math.max(...values).toFixed(3)+' mm.'));
  const table = document.createElement('table');
  const row = table.insertRow();
  for (const label of ['Step','Model stop','Min. gap']) row.append(textNode('th',label));
  for (const c of x.checks) {
    const tr=table.insertRow();
    if(c.dt===x.dt)tr.className='primary-step';
    for(const v of [(c.dt*1000)+' ms'+(c.dt===x.dt?' *':''),c.status,c.minimumClearanceMm.toFixed(3)+' mm']) {
      tr.insertCell().textContent=v;
    }
  }
  checks.append(table,textNode('p','* Playback step. We check five steps for contact or a gap under 2 mm. A negative gap means overlap. The model stops beyond 0.20 mm of overlap. These checks cannot tell us a real car’s chance of success.'));
  $('pitch-clearance').textContent = point ? 'At '+point.t.toFixed(4)+' s · '+C.evidence(x).where+' (horizontal position).' : 'Location not recorded.';
}

function show(test) {
  focused = test;
  view.present(test.run,letter(test));
  const x=test.entry.result;
  $('pitch-stage').textContent = 'Test '+letter(test)+' · '+test.entry.setup.geometry.clearance+' mm · '+labelOf(x);
  const current=isCurrent(test);

  $('pitch-stage').dataset.verdict=x.verdict;
  $('inspection').hidden = $('test-evidence').hidden = $('test-explain').hidden = false;
  explain(test);
  showCards();
  showChanges();
  buttons();
  message(current ? 'Select a test card to inspect the marked spot.' :
    'Viewing test '+letter(test)+'. Your working design is kept separately.');
}
function revealCar(){
  const scene=$('pitch-scene').getBoundingClientRect();
  if(scene.top<0 || scene.bottom>innerHeight){
    $('pitch-scene').scrollIntoView({block:'start'});
  }
}
$('pitch-end').addEventListener('click',revealCar);
$('pitch-closest').addEventListener('click',revealCar);
function inspect() {
  if (!focused) return;
  (focused.entry.result.collision ? $('pitch-end') : $('pitch-closest')).click();
}
function refresh() {
  cancelAnimationFrame(designFrame);
  if (DerbyActivity.get()!=='balance') return;
  const s=capture();
  $('pitch-track').textContent = 'Balance Lab / '+DerbyTracks.label(s.profile);
  $('pitch-heading').textContent = s.profile==='straight' ? 'Can your car clear the slope?' : 'Can your car clear the bend?';
  if (isCurrent(latest())) {
    $('test-idea').value = latest().entry.prediction;
    show(latest());
    return;
  }
  if ($('test-idea').readOnly && !job) $('test-idea').value='';
  focused=null;
  $('inspection').hidden = $('test-evidence').hidden = $('test-explain').hidden = true;
  $('pitch-stage').textContent='Preview';
  delete $('pitch-stage').dataset.verdict;
  $('map-label').textContent=DerbyTracks.label(s.profile);
  showCards();
  showChanges();
  buttons();
  message(tests.length ? 'Run the new design to compare. Earlier results stay unchanged.' :
    'What will happen at the front of the car?');
  try {
    view.present(DerbyDynamics.simulate(DerbyTracks.fit(s.profile),s.params,s.geometry,s.dynamics,{preview:true}),tests.length?'B':'A');
  } catch(error) { message(error.message); }
}

// A changed design cancels work immediately. A completed test always owns its
// input snapshot, including the prediction typed before the result was known.
function cancel() {
  if (!job) return;
  job.worker?.terminate();
  clearTimeout(job.timer);
  job.resolve(null);
  job=null;
  buttons();
}
function compute(setup) {
  return new Promise((resolve,reject)=>{
    const current=job={resolve};
    function finish(data) {
      if(job!==current)return;
      current.worker?.terminate();
      job=null;
      if(data.error)reject(new Error(data.error));
      else resolve(data);
    }
    function local() {
      current.worker?.terminate();
      // Local files cannot reliably create a worker. Return control to the
      // browser between batches so editing or cancelling stays responsive.
      const work=B.batches(setup);
      function advance(){
        if(job!==current)return;
        try {
          const until=performance.now()+12;
          do {
            const step=work.next();
            if(step.done){finish(step.value);return;}
          } while(performance.now()<until);
          current.timer=setTimeout(advance,0);
        } catch(error){finish({error:error.message});}
      }
      current.timer=setTimeout(advance,0);
    }
    if(location.protocol==='file:' || !window.Worker) return local();
    try {
      const worker=current.worker=new Worker('balance-worker.js?v=20261213c');
      worker.onmessage=event=>finish(event.data);
      worker.onerror=event=>{event.preventDefault();local();};
      worker.postMessage(setup);
    } catch { local(); }
  });
}
async function runTest(prediction) {
  if (job) throw Error('Wait for this test to finish.');
  cancelAnimationFrame(designFrame);
  if (isCurrent(latest())) return latest();
  const setup=capture();
  const keepA=tests.length===2&&window.DerbyChallenge?.keepA(tests[0].entry.setup);
  if(keepA&&isCurrent(tests[0]))return tests[0];
  const work=compute(setup);
  buttons();
  message('Checking the car along the track…');
  try {
    const data=await work;
    if(!data || DerbyActivity.get()!=='balance' || C.changes(setup,capture()).length)return null;
    const entry=C.balanceEntry(setup,prediction,data.result,B.modelVersion);
    if(keepA)tests.pop();
    if(latest())entry.changed=C.changeText(latest().entry.setup,setup);
    if(tests.length===2)tests.shift();
    tests.push({run:data.run,entry});
    $('test-idea').value=entry.prediction;
    $('pair-observation').value='';
    $('pair-status').textContent='';
    $('test-evidence').open=false;
    show(latest());
    return latest();
  } finally { buttons(); }
}

$('cancel-test').onclick=()=>{
  if(!job)return;
  cancel();
  refresh();
  message('Test cancelled. Your earlier results are unchanged.');
};
$('pitch-play').onclick=async()=>{
  if(view.playing()){view.stop();return;}
  try {
    const test=focused||await runTest($('test-idea').value);
    if(!test)return;
    if(focused!==test)show(test);
    revealCar();
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)inspect();
    else view.play();
    buttons();
  } catch(error){message('Test unavailable. '+error.message);}
};
$('pitch-bend').onclick=()=>{
  if(!focused)return;
  revealCar();
  view.play(B.replayWindow(focused.run));
  buttons();
  message('Slow replay · 0.1× · pauses at the marked point.');
};
$('pitch-export').onclick=()=>{
  if(!focused)return;
  const {run,entry}=focused;
  const report={format:'derby-pitch-report',version:1,modelVersion:entry.modelVersion,
    params:run.p,geometry:run.g,dynamics:run.d,track:run.profile,initialEnergy:run.initialEnergy,
    ...entry.result,samples:run.samples};
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download='derby-pitch-report.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function clear() {
  cancel();
  view.stop();
  tests.length=0;
  focused=null;
  $('test-idea').value=$('pair-observation').value=$('pair-status').textContent='';
  refresh();
}
$('return-design').onclick=()=>{refresh();revealCar();};
$('new-pair').onclick=clear;
$('save-pair').onclick=()=>{
  try {
    DerbyJournal.saveBalance(tests.map(t=>t.entry),$('pair-observation').value);
    window.dispatchEvent(new Event('derby-pair-saved'));
    $('pair-status').textContent=DerbyJournal.temporary()?
      'Both tests are in a temporary notebook. Download your record before leaving.' :
      'Both tests are in your notebook. Add real-car results or download your record there.';
  } catch(error){$('pair-status').textContent=error.message;}
};

window.addEventListener('derby-playback-stop',()=>{
  buttons();
  if(focused)message('Select a test to inspect it, or watch the marked spot in slow motion.');
});
window.addEventListener('derby-design-change',()=>{
  cancel();
  focused=null;
  cancelAnimationFrame(designFrame);
  designFrame=requestAnimationFrame(refresh);
});
window.addEventListener('derby-activity-change',()=>{cancel();refresh();});
window.addEventListener('derby-notebook-cleared',clear);
window.DerbyTests={
  runTest,clear,
  // The stage reads the original timelines. Never rerun an earlier car.
  pair:()=>tests.map(({run,entry})=>({run,entry:C.copy(entry)})),
  viewing:()=>focused ? {entry:C.copy(focused.entry),letter:letter(focused)} : null
};
refresh();
})();
