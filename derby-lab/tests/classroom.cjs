// Optional DOM tests. See ../TESTING.md. All storage and files are in memory.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {readFileSync}=require('node:fs');
const {join,dirname}=require('node:path');
const host=join(__dirname,'../..');
const read=path=>readFileSync(path,'utf8');
const notebook='derby-experiments-v1';

global.window=globalThis;
require('../track-data.js');
require('../fit-data.js');
require('../track-profiles.js');
require('../dynamics.js');
const B=require('../balance.js');
const C=require('../../experiment-review/record-core.js');
const results=new Map();
function calculate(setup) {
  const key=JSON.stringify(setup);
  if(!results.has(key))results.set(key,B.evaluate(setup));
  return results.get(key);
}
function page(t,path='derby-lab/index.html?lesson=bend#pitch-heading',storage={}) {
  const file=join(host,path.split(/[?#]/)[0]);
  const url=storage===null?'file:///DerbyLab/'+path:'https://example.test/'+path;
  const dom=new JSDOM(read(file),{url,runScripts:'outside-only',pretendToBeVisual:true});
  const win=dom.window,doc=win.document, $=id=>doc.getElementById(id);
  const errors=[],downloads=[];
  t.after(()=>{win.close();assert.deepEqual(errors,[]);});
  win.addEventListener('error',e=>errors.push(e.message));
  win.ResizeObserver=class {observe(){}};
  win.HTMLElement.prototype.scrollIntoView=()=>{};
  win.HTMLCanvasElement.prototype.getContext=()=>new Proxy({},{get:()=>()=>{}});
  win.confirm=()=>true;
  win.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  win.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.();};
  win.Blob=Blob;
  win.URL.revokeObjectURL=()=>{};
  win.URL.createObjectURL=file=>{downloads.push(file);return 'blob:test';};
  win.HTMLAnchorElement.prototype.click=()=>{};
  win.Worker=class {
    postMessage(setup) {
      setImmediate(()=>{
        if(!this.stopped)this.onmessage({data:calculate(setup)});
      });
    }
    terminate(){this.stopped=true;}
  };
  for(const [k,v] of Object.entries(storage||{}))win.localStorage.setItem(k,JSON.stringify(v));
  for(const script of doc.scripts){
    const src=script.getAttribute('src').split('?')[0];
    win.eval(read(join(dirname(file),src)));
  }
  function input(id,value,type='input'){
    $(id).value=value;
    $(id).dispatchEvent(new win.Event(type,{bubbles:true}));
  }
  const frame=()=>new Promise(resolve=>win.requestAnimationFrame(resolve));
  async function run(idea) {
    await frame();
    input('test-idea',idea);
    await $('pitch-play').onclick();
    win.DerbyDynamicsUI.stop();
  }
  async function importFiles(id,...files){
    const target=$(id);
    Object.defineProperty(target,'files',{configurable:true,value:files});
    await target.onchange({target});
  }
  return {win,doc,$,frame,input,run,downloads,importFiles,saved:()=>JSON.parse(win.localStorage.getItem(notebook))};
}
test('Student guide, deep links, notebook selector and activity buttons use one mode',async t=>{
  const guide=new JSDOM(read(join(host,'derby-lab/student-guide.html')));
  const bend=[...guide.window.document.links].find(a=>a.textContent==='Try Balance Lab');
  const {win,$,input,frame}=page(t,'derby-lab/'+bend.getAttribute('href'));
  guide.window.close();
  assert.equal($('j-mode').value,'balance');
  assert.equal($('balance-activity').hidden,false);
  assert.equal($('drag-clearance').value,'14');
  assert.equal($('drag-wheel-diameter').value,'40');
  assert.equal($('fit-wheelbase').value,'100');
  assert.equal($('fit-length').value,'140');
  assert.equal($('pitch-stage').textContent,'Preview');
  assert.ok(!$('pitch-advanced').contains($('pair')));
  $('choose-race').click();
  assert.equal($('j-mode').value,'race');
  input('j-mode','balance','change');
  assert.equal($('race-activity').hidden,true);
  win.location.hash='race-activity';await frame();
  assert.equal($('j-mode').value,'race');
  win.location.hash='fit-heading';await frame();
  assert.ok($('learning-fit').open);
  assert.equal($('j-mode').value,'balance');
});

test('The local file solver yields, cancels a trial and preserves both A and the draft for B',async t=>{
  const {win,$,frame,input,run}=page(t,'derby-lab/index.html?lesson=bend&lang=zh-Hant#pitch-heading',null);
  await run('First prediction');
  const a=win.DerbyTests.pair()[0].entry;
  assert.equal(a.result.verdict,'contact');
  input('drag-clearance',18);await frame();
  input('test-idea','Second prediction');
  const pending=$('pitch-play').onclick();
  await new Promise(resolve=>win.setTimeout(resolve,0));
  assert.equal($('cancel-test').hidden,false);
  assert.equal($('pitch-play').disabled,true);
  $('cancel-test').click();await pending;await frame();
  assert.equal($('cancel-test').hidden,true);
  assert.equal($('pitch-play').disabled,false);
  assert.equal($('test-idea').readOnly,false);
  assert.equal($('test-idea').value,'Second prediction');
  assert.equal(win.DerbyTests.pair().length,1);
  assert.equal(win.DerbyTests.pair()[0].entry.id,a.id);
  assert.match($('test-message').textContent,/已取消測試/);
  await run('Second prediction');
  assert.deepEqual([...win.DerbyTests.pair()].map(e=>e.entry.result.verdict),['contact','clear']);
  assert.equal($('j-rows').children.length,0);
});

test('Cancel also terminates a pending worker without recording a partial test',async t=>{
  const {win,$,input,frame}=page(t);
  await frame();input('test-idea','Keep this prediction');
  const pending=$('pitch-play').onclick();
  $('cancel-test').click();
  await pending;await frame();
  assert.equal(win.DerbyTests.pair().length,0);
  assert.equal($('test-idea').value,'Keep this prediction');
  assert.equal($('cancel-test').hidden,true);
  assert.equal($('demo-watch').disabled,false);
});

test('The bilingual guide carries the language to the demo, race and review',t=>{
  const {doc,$}=page(t,'derby-lab/student-guide.html?lang=zh-Hant');
  const links=()=>[...doc.querySelectorAll('a[data-lab-link]')].map(a=>new URL(a.href));
  assert.ok(links().every(u=>u.searchParams.get('lang')==='zh-Hant'));
  assert.ok(links().some(u=>u.searchParams.get('demo')==='1'));
  assert.ok(links().some(u=>u.pathname.endsWith('experiment-review/index.html')));
  $('language').click();
  assert.ok(links().every(u=>u.searchParams.get('lang')==='en'));
});
test('Teacher can change language without reimporting, closing history or translating student text',async t=>{
  const {$,doc,importFiles,frame,downloads}=page(t,'experiment-review/index.html?lang=zh-Hant');
  const cars=[14,18].map(mm=>{
    const s=B.lesson();s.geometry.clearance=mm;
    return C.balanceEntry(s,'Ground clearance',calculate(s).result,B.modelVersion);
  });
  const r=C.recordBalance(C.create('Test','Clear'),cars,'Contact');
  await importFiles('files',new File([JSON.stringify(r)],'demo.json'));await frame();
  assert.equal(doc.documentElement.lang,'zh-Hant');
  assert.equal($('rows').querySelector('button').textContent,'查看歷程');
  $('rows').querySelector('button').click();
  assert.match($('pairs').textContent,/最小間隙 0\.926 mm/);
  assert.match($('pairs').textContent,/解釋 — Contact/);
  $('history').querySelector('details').open=true;
  $('csv').click();const first=await downloads[0].text();
  $('language').click();await frame();
  assert.equal($('history').querySelector('details').open,true);
  assert.match($('history').textContent,/Prediction — Ground clearance/);
  assert.match($('pairs').textContent,/Explanation — Contact/);
  $('csv').click();
  assert.equal(await downloads[1].text(),first);
});

test('Watching the offline example cannot record a test or overwrite a draft',async t=>{
  const {$,win,input,frame}=page(t,'derby-lab/index.html?lang=zh-Hant&lesson=bend&demo=1#pitch-heading',null);
  await frame();
  assert.equal($('duel').open,true);
  $('b-mark').click();
  assert.match($('b-reading').textContent,/0.93 mm/);
  $('duel-close').click();
  input('drag-clearance',16);await frame();input('test-idea','草稿');
  $('demo-watch').click();$('a-mark').click();$('duel-close').click();
  assert.equal($('drag-clearance').value,'16');
  assert.equal($('test-idea').value,'草稿');
  assert.equal(win.DerbyTests.pair().length,0);
  assert.equal($('j-rows').children.length,0);
});
test('Switching activities cancels a pending trial, changing design cannot overwrite a completed one',async t=>{
  const {win,$,input,run,frame}=page(t);
  const pending=$('pitch-play').onclick();
  assert.equal($('pitch-play').disabled,true);
  assert.equal($('demo-watch').disabled,true);
  $('choose-race').click();
  await pending;
  assert.equal($('demo-watch').disabled,false);
  $('choose-balance').click();
  assert.equal($('test-cards').querySelectorAll('button').length,0);
  await run('I predict contact.');
  input('drag-clearance',18);
  input('pitch-height',12);
  await frame();
  assert.equal($('test-changes').querySelectorAll('button').length,2);
  $('test-changes').querySelector('button[aria-label="Undo Balance height"]').click();
  await frame();
  assert.equal($('pitch-height').value,'10');
  assert.equal($('drag-clearance').value,'18');
  assert.equal($('pitch-stage').textContent,'Preview');
  assert.equal($('test-cards').querySelectorAll('button').length,1);
  await run('I predict a gap.');
  assert.match($('test-changes').textContent,/Only ground clearance/);
  assert.match($('test-cards').textContent,/0.93 mm/);
  $('pitch-bend').click();
  win.DerbyDynamicsUI.stop();
  await $('pitch-play').onclick();
  win.DerbyDynamicsUI.stop();
  assert.equal($('test-cards').querySelectorAll('button').length,2);
});
test('Actual downloaded pair restores in a fresh notebook with its original evidence and physical trials',async t=>{
  const {win,$,input,run,frame,saved,downloads}=page(t);
  await run('Front will touch.');
  input('drag-clearance',18);
  await run('Front will pass.');
  input('drag-clearance',20);
  await frame();
  input('pair-class','P4');input('pair-student','Demo');
  input('pair-observation','The front cleared by 0.93 mm.');
  $('save-pair').click();$('save-pair').click();
  const doc=saved();
  assert.deepEqual(doc.runs.map(r=>r.setup.geometry.clearance),[14,18]);
  assert.equal(doc.runs[1].prediction,'Front will pass.');
  assert.equal(doc.comparisons.length,1);
  const fields=$('real-trials').querySelectorAll('select');
  for(const [i,outcome] of ['clear','contact','clear'].entries()){
    fields[i].value=outcome;fields[i].dispatchEvent(new win.Event('change'));
  }
  $('real-trials').querySelectorAll('input')[1].value='Last bend';
  $('j-note').click();
  assert.equal(saved().runs[1].trials[1].location,'Last bend');
  $('j-download').click();
  const file=downloads.at(-1);
  const other=page(t,'derby-lab/index.html');
  assert.equal(other.$('j-mode').value,'race');
  await other.importFiles('j-file',file);
  await other.frame();
  assert.deepEqual(other.saved().runs,saved().runs);
  assert.equal(other.$('j-mode').value,'balance');
  assert.equal(other.$('drag-clearance').value,'18');
  assert.match(other.$('j-pair-list').textContent,/0.926 mm/);
  assert.match(other.$('j-pair-list').textContent,/Last bend/);
  other.$('choose-race').click();
  other.$('j-rows').querySelector('tr button:last-child').click();
  await other.frame();
  assert.equal(other.$('j-mode').value,'balance');
  assert.equal(other.$('drag-clearance').value,'14');
  assert.equal(other.$('pitch-stage').textContent,'Preview');
});
test('Notebook saves the inspected A even if the design controls still show B',async t=>{
  const {$,input,run,saved,frame}=page(t);
  input('j-class','P4');input('j-student','Demo');
  await run('First idea');
  input('drag-clearance',18);await run('Second idea');
  $('test-cards').querySelector('button').click();
  assert.equal($('j-run').textContent,'Record test A');
  assert.match($('pitch-play').textContent,/Replay A/);
  assert.match($('viewed-idea').textContent,/First idea/);
  assert.match($('viewed-setting').textContent,/14\smm/);
  assert.equal($('clearance-row').hidden,true);
  $('return-design').click();
  assert.equal($('drag-clearance').value,'18');
  assert.equal($('test-idea').value,'Second idea');
  input('drag-clearance',20);
  await frame();
  input('test-idea','Untested prediction');
  $('test-cards').querySelector('button').click();
  $('return-design').click();
  assert.equal($('drag-clearance').value,'20');
  assert.equal($('test-idea').value,'Untested prediction');
  $('test-cards').querySelector('button').click();
  await $('j-run').onclick();
  assert.equal(saved().runs[0].prediction,'First idea');
  assert.equal(saved().runs[0].setup.geometry.clearance,14);
  $('save-pair').click();
  assert.equal(saved().runs.length,2);
  assert.equal(saved().comparisons.length,1);
});
test('Race deep link, saved reference, single experiment and restore work independently of Balance Lab',async t=>{
  const {$,input,saved,win}=page(t,'derby-lab/index.html?lesson=race#race-activity');
  assert.equal($('track-profile').value,'straight');
  assert.equal($('j-mode').value,'race');
  $('save').click();
  input('j-class','P4');input('j-student','Demo');
  input('j-prediction','Slower');input('j-changed','Resistance');
  input('range-crr','.032');
  await $('j-run').onclick();
  const r=saved().runs[0];
  assert.equal(r.mode,'race');
  assert.equal(r.setup.params.crr,.032);
  assert.equal(r.result.time.toFixed(3)+' s',$('metric-time').textContent);
  $('choose-balance').click();$('pitch-lesson').click();
  assert.equal(JSON.parse(win.localStorage.getItem('derby-lab-v1')).records.length,1);
  $('j-rows').querySelector('button:last-child').click();
  assert.equal($('j-mode').value,'race');
  assert.equal($('track-profile').value,'straight');
});
test('Teacher import, explanation filter, historical evidence, CSV and older snapshots',async t=>{
  const {$,input,importFiles,downloads}=page(t,'experiment-review/index.html');
  function entry(h){
    const s=B.lesson();s.geometry.clearance=h;
    return C.balanceEntry(s,'My prediction',calculate(s).result,B.modelVersion);
  }
  const a=entry(14),b=entry(18);
  const empty=C.recordBalance(C.create('P4','Group A'),[a,b]);
  const notes=C.recordBalance(C.create('P4','Group B'),[a,b],'The extra gap helped.');
  const old=C.copy(notes);old.id='old';old.student='Older';delete old.comparisons;
  old.runs[0].result={time:1,status:'finished'};
  const file=r=>new File([JSON.stringify(r)],'test.json');
  await importFiles('files',file(empty),file(notes),file(old));
  assert.equal($('rows').children.length,3);
  $('rows').lastChild.querySelector('button').click();
  assert.match($('history').textContent,/minimum gap Not recorded/);
  $('needs-note').click();
  assert.equal($('rows').children.length,1);
  $('rows').querySelector('button').click();
  assert.match($('title').textContent,/Group A/);
  assert.match($('pairs').textContent,/1.611 m/);
  assert.match($('pairs').textContent,/0.926 mm/);
  assert.match($('pairs').textContent,/Ask the group/);
  $('csv').click();
  const csv=await downloads[0].text();
  assert.match(csv,/Missing explanation/);
  assert.match(csv,/Group A/);assert.doesNotMatch(csv,/Group B/);
  const updated=C.finalize(empty,b.id,'I chose the gap.');
  updated.updatedAt='2030-01-01T00:00:00Z';
  await importFiles('files',file(updated),file(empty));
  assert.match($('status').textContent,/1 older copy skipped/);
  assert.equal($('rows').children.length,0);
  $('needs-note').click();
  input('filter','group b');
  assert.equal($('rows').children.length,1);
});

test('A local file with blocked storage can still record, download and reopen its notebook',async t=>{
  const local=page(t,'derby-lab/index.html?lesson=race#race-activity',null);
  assert.equal(local.$('j-storage').hidden,false);
  assert.equal(local.doc.querySelector('.journal-cloud').hidden,true);
  local.input('j-class','Local');local.input('j-student','Demo');
  local.input('j-prediction','Slower');local.input('j-changed','Wheels');
  await local.$('j-run').onclick();
  local.$('j-download').click();
  const file=local.downloads.at(-1);
  assert.equal(C.parse(await file.text()).runs.length,1);
  const fresh=page(t,'derby-lab/index.html?lesson=bend#pitch-heading',null);
  assert.equal(fresh.$('j-mode').value,'balance');
  await fresh.importFiles('j-file',file);
  assert.equal(fresh.$('j-mode').value,'race');
  assert.equal(fresh.$('j-student').value,'Demo');
});
test('A damaged previous notebook is not silently replaced',async t=>{
  const {input,$,win}=page(t,'derby-lab/index.html',{[notebook]:{broken:true}});
  input('j-class','P4');input('j-student','Demo');
  await $('j-run').onclick();
  assert.match($('j-status').textContent,/Cannot read/);
  assert.equal(win.localStorage.getItem(notebook),'{"broken":true}');
});

test('Bilingual tasks keep predictions and observations verbatim across switches',async t=>{
  const {win,$,run,input,frame,saved,doc}=page(t,'derby-lab/index.html?lesson=bend&lang=zh-Hant#pitch-heading');
  await frame();
  assert.equal(doc.documentElement.lang,'zh-Hant');
  assert.equal($('pitch-contact').textContent,'起點');
  assert.equal($('mission-step').textContent,'1 / 3');
  await run('Clear');
  $('mission-action').click();
  await frame();
  assert.equal($('drag-clearance').value,'18');
  assert.equal($('mission-step').textContent,'2 / 3');
  await run('Contact');
  input('pair-observation','Ground clearance');
  input('pair-class','Demo');input('pair-student','Group 3');
  $('save-pair').click();await frame();
  assert.equal($('mission-step').textContent,'完成');
  assert.match($('j-pair-list').textContent,/預測 — Contact/);
  assert.match($('j-pair-list').textContent,/最小間隙 0\.926 mm/);
  assert.match($('j-pair-list').textContent,/Ground clearance$/);
  const previous=saved();
  input('pitch-timeline',845);
  const clock=$('pitch-clock').textContent;
  $('language').click();await frame();
  assert.equal(doc.documentElement.lang,'en');
  assert.equal($('pitch-clock').textContent,clock);
  assert.match($('pitch-stage').textContent,/Test B · 18 mm · Clear/);
  assert.equal($('test-idea').value,'Contact');
  $('language').click();await frame();
  assert.equal(win.DerbyTests.pair().length,2);
  assert.deepEqual(saved(),previous);
});
test('Pair seeks to both actual marks, magnifies them and leaves the draft untouched',async t=>{
  const {win,$,run,input,frame}=page(t);
  await run('1');input('drag-clearance',18);await run('2');
  input('drag-clearance',20);await frame();input('test-idea','next idea');
  $('duel-open').click();
  assert.equal($('duel').open,true);
  $('b-mark').click();
  assert.equal($('duel-clock').textContent,'0.8844 s');
  assert.match($('a-status').textContent,/0.8836/);
  assert.match($('b-reading').textContent,/0.93 mm/);
  assert.equal($('duel-zoom').getAttribute('aria-pressed'),'true');
  $('duel-prev').click();assert.notEqual($('duel-clock').textContent,'0.8844 s');
  $('duel-next').click();assert.equal($('duel-clock').textContent,'0.8844 s');
  $('a-mark').click();assert.equal($('duel-clock').textContent,'0.8836 s');
  input('duel-time',10000);assert.ok($('duel-next').disabled);
  $('duel-close').click();
  assert.equal($('test-idea').value,'next idea');
  assert.equal($('drag-clearance').value,'20');
  assert.equal(win.DerbyTests.pair().length,2);
  $('test-cards').querySelector('button').click();
  assert.equal($('show-lens').getAttribute('aria-pressed'),'true');
  $('frame-prev').click();assert.equal($('pitch-clock').textContent,'0.8832 s');
  $('frame-next').click();assert.equal($('pitch-clock').textContent,'0.8836 s');
  $('show-forces').click();assert.equal($('physics-live').hidden,false);
  assert.match($('force-w').textContent,/0.81 N/);
  assert.match($('move-value').textContent,/ J/);
});
test('Race challenge pins a copy and does not mix different track tilts',async t=>{
  const {win,$,input}=page(t,'derby-lab/index.html?lesson=race#race-activity');
  $('mission-action').click();
  assert.equal($('race-score').hidden,false);
  assert.equal($('mission-step').textContent,'2 / 3');
  input('range-crr',.001);
  assert.equal(win.DerbyExperiment.raceReference().crr,.012);
  assert.equal($('mission-step').textContent,'3 / 3');
  input('timeline',1000);
  assert.match($('race-a').textContent,/Finish 1.103 s/);
  assert.match($('race-gap').textContent,/B finished first/);
  input('range-tilt',2);
  assert.match($('race-gap').textContent,/Different angles/);
  assert.equal($('mission-step').textContent,'2 / 3');
  $('race-clear').click();
  assert.equal($('race-score').hidden,true);
  assert.equal($('mission-step').textContent,'1 / 3');
});
test('Nose task checks the body length and rejects a confounded trial',async t=>{
  const {win,$,input,run,frame}=page(t);
  input('mission-select','nose','change');$('mission-start').click();await frame();
  assert.equal($('fit-length').value,'155');
  assert.equal($('drag-clearance').value,'18');
  await run('Long');$('mission-action').click();await frame();
  assert.equal($('fit-length').value,'140');
  await run('Short');
  assert.deepEqual([...win.DerbyTests.pair()].map(t=>t.entry.result.verdict),['contact','clear']);
  assert.equal($('mission-step').textContent,'3 / 3');
  input('drag-clearance',14);await run('Other');
  assert.match($('mission-task').textContent,/other settings/);
  win.confirm=()=>false;
  $('mission-start').click();
  assert.equal(win.DerbyTests.pair().length,2);
});

test('The demo link can start a fresh challenge without inventing student results',async t=>{
  const {$,win,frame}=page(t,'derby-lab/index.html?demo=1&lang=zh-Hant#pitch-heading',null);
  await frame();
  assert.equal($('duel').open,true);
  assert.equal($('demo-try').hidden,false);
  $('demo-try').click();await frame();
  assert.equal($('duel').open,false);
  assert.equal($('mission-select').value,'bend');
  assert.equal($('mission-step').textContent,'1 / 3');
  assert.equal($('drag-clearance').value,'14');
  assert.equal(win.DerbyTests.pair().length,0);
  assert.equal($('j-rows').children.length,0);
});

test('Both 14 mm shortcuts respect a cancelled restart of the 155 mm challenge',async t=>{
  const {$,win,frame,input,run}=page(t,'derby-lab/index.html?lesson=nose&lang=zh-Hant#pitch-heading');
  await frame();
  assert.equal($('mission-select').value,'nose');
  assert.equal($('fit-length').value,'155');
  assert.equal($('drag-clearance').value,'18');
  win.confirm=()=>false;
  input('test-idea','My prediction');
  $('pitch-lesson').click();
  assert.equal($('test-idea').value,'My prediction');
  assert.equal($('mission-select').value,'nose');
  await run('My prediction');
  $('demo-watch').click();$('demo-try').click();
  assert.equal($('duel').open,true);
  assert.equal($('mission-select').value,'nose');
  assert.equal(win.DerbyTests.pair()[0].entry.prediction,'My prediction');
  win.confirm=()=>true;
  $('demo-try').click();await frame();
  assert.equal($('duel').open,false);
  assert.equal($('mission-select').value,'bend');
  assert.equal($('drag-clearance').value,'14');
  assert.equal($('fit-length').value,'140');
  assert.equal(win.DerbyTests.pair().length,0);
});

test('Every classroom entry point starts in English on a shared device and supports a reversible corner switch',async t=>{
  for(const path of ['derby-lab/start.html','derby-lab/index.html','derby-lab/student-guide.html',
    'derby-lab/lesson.html','experiment-review/index.html','experiment-review/setup.html']){
    const {doc,$,frame}=page(t,path,{'derby-lang':'zh-Hant','derby-language':'zh-Hant','derby-lab-lang':'zh-Hant'});
    assert.equal(doc.documentElement.lang,'en',path);assert.equal($('language').textContent,'繁中',path);
    $('language').click();await frame();
    assert.equal(doc.documentElement.lang,'zh-Hant',path);
    assert.equal($('language').textContent,'English',path);
    for(const link of doc.querySelectorAll('[data-lab-link]')){
      assert.equal(new URL(link.href).searchParams.get('lang'),'zh-Hant',link.href);
    }
    $('language').click();await frame();
    assert.equal(doc.documentElement.lang,'en',path);
    assert.equal($('language').textContent,'繁中',path);
  }
});

test('A homepage guess is reversible and does not create a notebook or lose challenge routes',async t=>{
  const {doc,$,saved,frame}=page(t,'derby-lab/start.html');
  const b=doc.querySelectorAll('#choices button');
  b[0].click();assert.match($('guess-note').textContent,/A only/);
  $('language').click();await frame();
  assert.match($('guess-note').textContent,/只有 A 車/);
  b[3].click();$('language').click();await frame();
  assert.match($('guess-note').textContent,/Neither/);
  assert.equal(b[0].getAttribute('aria-pressed'),'false');assert.equal(b[3].getAttribute('aria-pressed'),'true');
  assert.equal(saved(),null);
  const routes=[...doc.querySelectorAll('.tasks a')].map(a=>new URL(a.href));
  assert.deepEqual(routes.map(u=>u.searchParams.get('lesson')),['race','bend','nose','margin']);
  assert.equal(routes[3].hash,'#pitch-heading');
  assert.ok([...doc.links].some(a=>new URL(a.href).searchParams.get('practice')==='1'));
});
test('The teaching kit keeps the third time, detects a worse fit and refuses invalid times',async t=>{
  const {doc,$,input,saved,frame,win}=page(t,'derby-lab/lesson.html#practice');
  assert.deepEqual([...doc.querySelectorAll('article:not([hidden])')].map(el=>el.id),['practice']);
  assert.match($('answer').textContent,/0.047 s → 0.003 s/);
  input('time-3','1.103');
  assert.doesNotMatch($('answer').textContent,/0.047 s/);
  $('check').click();
  assert.match($('answer').textContent,/0.000 s → 0.044 s/);
  assert.match($('answer').textContent,/original prediction is closer/);
  $('language').click();await frame();
  assert.equal($('time-3').value,'1.103');
  assert.match($('answer').textContent,/較接近原本預測/);
  $('language').click();input('time-3','');$('check').click();
  assert.match($('answer').textContent,/Enter three times/);
  $('reset').click();input('time-1','10');$('check').click();
  assert.match($('answer').textContent,/model can fit/);
  $('reset').click();assert.match($('answer').textContent,/new prediction is closer/);
  win.location.hash='#sheet';await frame();
  assert.equal($('sheet').hidden,false);assert.equal($('practice').hidden,true);
  assert.equal($('sheet').querySelectorAll('table').length,2);
  assert.equal($('rubric').querySelectorAll('section').length,4);
  assert.equal(saved(),null);
});

test('Teacher setup preserves the form and class link while switching language',t=>{
  const {$,input,win}=page(t,'experiment-review/setup.html');
  const target='https://script.google.com/macros/s/example/exec';
  input('endpoint',target);$('make-link').click();
  assert.equal($('student-link').value,'');
  input('code','Sample-04');$('make-link').click();
  for(const lang of ['en','zh-Hant']){
    const u=new URL($('student-link').value);
    assert.equal(u.searchParams.get('lang'),lang);
    assert.equal(new URLSearchParams(u.hash.slice(1)).get('collector'),target);
    assert.equal(new URLSearchParams(u.hash.slice(1)).get('code'),'Sample-04');
    assert.ok(!u.search.includes('Sample-04'));
    assert.equal($('code').value,'Sample-04');
    assert.equal(win.localStorage.length,0);
    $('language').click();
  }
  input('endpoint','');assert.equal($('student-link').value,'');
});

test('Class filters and exports keep practice sessions separate from imported student work',async t=>{
 const {$,doc,input,importFiles,downloads,win,frame}=page(t,'experiment-review/index.html?practice=1');
 assert.equal($('metric-groups').textContent,'3');
 assert.equal($('metric-tests').textContent,'5');
 assert.equal($('metric-attention').textContent,'1');
 assert.match($('dashboard').textContent,/5 \/ 6/);
 assert.equal($('practice-note').hidden,false);
 input('focus','review','change');
 assert.equal($('rows').children.length,1);
 assert.match($('rows').textContent,/Amber/);
 $('rows').querySelector('button').click();
 assert.match($('history').textContent,/2 \/ 3 agree/);
 $('student-report').click();
 assert.match($('report-view').textContent,/fictional/);$('report-close').click();
 input('focus','fit','change');$('csv').click();
 const csv=await downloads.at(-1).text();
 assert.match(csv,/Teal/);assert.doesNotMatch(csv,/Blue|Amber/);assert.match(csv,/Practice/);
 $('measurements').click();
 const times=await downloads.at(-1).text();
 assert.match(times,/Teal/);assert.doesNotMatch(times,/Blue|Amber/);
 assert.match(times,/"0.047","0.003","yes"/);
 assert.match(times,/Mean minus prediction/);
 $('rows').querySelector('button').click();
 $('student-report').click();
 doc.querySelector('#report-actions [data-language-switch]').click();await frame();
 assert.match($('report-view').textContent,/絕對誤差 0.047 s → 0.003 s/);
 $('report-close').click();$('language').click();await frame();
 const record=C.copy(win.DERBY_PRACTICE[0]);delete record.practice;
 record.classCode='P4';record.student='Team 22';record.id='abc';
 const file=d=>new File([JSON.stringify(d)],'record.json');
 await importFiles('files',file(record),file(win.DERBY_PRACTICE[1]));
 assert.equal($('practice-note').hidden,true);
 assert.match($('status').textContent,/Choose a student/);
 assert.equal($('metric-groups').textContent,'1');assert.match($('rows').textContent,/Team 22/);
 $('demo-class').click();assert.doesNotMatch($('rows').textContent,/Team 22/);
 $('demo-class').click();$('csv').click();
 const mine=await downloads.at(-1).text();
 assert.match(mine,/Team 22/);assert.doesNotMatch(mine,/PRACTICE/);
 assert.equal(win.localStorage.length,0);
});

test('The 1 mm challenge preserves A through retries and awards the explained design',async t=>{
 const {win,doc,$,input,run,frame,saved}=page(t,'derby-lab/index.html?lesson=margin#pitch-heading');
 await frame();
 assert.equal($('mission-select').value,'margin');
 assert.equal($('drag-clearance').value,'14');
 await run('The nose touches.');
 const start=win.DerbyTests.pair()[0].entry.id;
 input('drag-clearance','18');await run('Maybe a whole millimetre.');
 assert.match($('mission-task').textContent,/0\.926 mm/);
 assert.equal($('mission-step').textContent,'2 / 3');
 input('drag-clearance','14');await run('This is the original.');
 assert.equal(win.DerbyTests.pair()[0].entry.id,start);
 assert.equal(win.DerbyTests.pair()[1].entry.setup.geometry.clearance,18);
 input('drag-clearance','18.5');await run('More than one millimetre.');
 assert.equal(win.DerbyTests.pair()[0].entry.id,start);
 assert.equal($('mission-step').textContent,'3 / 3');
 input('pair-class','P4');input('pair-student','13');
 $('save-pair').click();await frame();
 assert.equal($('mission-step').textContent,'3 / 3');
 assert.equal(doc.querySelector('[data-badge="design"].earned'),null);
 assert.equal(saved().runs[1].result.checks.length,5);
 input('pair-observation','A touched. At 18.5 mm, B had 1.426 mm left.');$('save-pair').click();
 await frame();
 assert.deepEqual(saved().runs.map(r=>r.setup.geometry.clearance),[14,18.5]);
 assert.equal($('mission-step').textContent,'Done');
 assert.ok(doc.querySelector('[data-badge="design"].earned'));
 assert.ok(doc.querySelector('[data-badge="fair"].earned'));
 $('mission-action').click();
 assert.equal($('report-view').open,true);assert.match($('report-view').textContent,/1 mm designer/);
 assert.match($('report-view').textContent,/1\.426 mm/);
 assert.match($('report-view').textContent,/5 of 5 step sizes reached the finish/);
 assert.match($('report-view').textContent,/1\.426 to 2\.382 mm/);
 $('report-close').click();
 const checks=$('real-trials').querySelectorAll('select');
 for(const [i,value] of ['clear','contact','clear'].entries()){
  checks[i].value=value;checks[i].dispatchEvent(new win.Event('change',{bubbles:true}));
 }
 input('j-measured','0.950');$('j-matched').click();$('j-note').click();
 assert.match($('field-feedback').textContent,/2 \/ 3 agree/);
 assert.match($('field-feedback').textContent,/no reported contact/);
 assert.ok(doc.querySelector('[data-badge="field"].earned'));
 input('j-reason','Extra gap. I would check the second release.');$('j-final').click();
 assert.ok(doc.querySelector('[data-badge="choice"].earned'));
 $('j-new').click();
 assert.equal($('j-report').disabled,true);assert.equal($('field-feedback').textContent,'');
 assert.equal(doc.querySelectorAll('#badges .earned').length,0);
});

test('A race calibration compares working copies, keeps saved data and produces an inert report',async t=>{
 const {$,win,doc,frame,input,saved,downloads}=page(t,'derby-lab/index.html?lesson=race#race-activity');
 input('j-class','P4');input('j-student','Tests');
 input('j-prediction','<script>demo()</script>');input('j-changed','Starting car');
 await $('j-run').onclick();
 assert.equal(saved().runs[0].setup.profile,'straight');
 assert.equal($('j-report').disabled,false);
 input('j-time2','1.152');$('j-note').click();
 assert.match($('j-status').textContent,/in order/);assert.equal(saved().runs[0].measured,null);
 input('j-measured','1.142');input('j-time3','1.150');$('j-note').click();
 assert.equal(saved().runs[0].fit,undefined);
 assert.match($('field-feedback').textContent,/matching conditions/);
 $('j-matched').click();
 input('j-observation','Clear & quick <b>check</b>');$('j-note').click();
 const snapshot=saved();
 assert.equal(snapshot.runs[0].fit.crr,.040);
 assert.equal(snapshot.runs[0].setup.params.crr,.012);
 assert.match($('field-feedback').textContent,/0.047 s → 0.003 s/);
 $('try-fit').click();await frame();
 assert.equal(win.DerbyExperiment.raceReference().crr,.012);
 assert.equal(win.DerbyExperiment.capture().params.crr,.04);
 assert.deepEqual(saved(),snapshot);
 $('j-report').click();
 const sheet=$('report-view');
 assert.match(sheet.textContent,/1 saved test · 0 comparisons|1 saved test\s+·\s+0 comparisons/);
 assert.match(sheet.textContent,/Clear & quick <b>check<\/b>/);
 assert.equal(sheet.querySelector('script'),null);
 assert.match(sheet.textContent,/0.012 → 0.040/);
 let printed=0;
 win.print=()=>{
   printed++;assert.ok(doc.body.classList.contains('printing'));
   assert.match($('print-copy').textContent,/My experiment report/);
 };
 $('report-print').click();assert.equal(printed,1);assert.equal($('print-copy'),null);
 $('report-download').click();
 const source=await downloads.at(-1).text();
 assert.doesNotMatch(source,/<script\b|<iframe|https?:\/\//i);
 assert.match(source,/&lt;script&gt;demo\(\)&lt;\/script&gt;/);
 assert.match(source,/1.142 s \/ 1.152 s \/ 1.150 s/);
 $('report-close').click();
 input('j-time3','1.103');$('language').click();await frame();
 assert.equal($('j-time3').value,'1.103');
 assert.equal($('try-fit').hidden,true);
 $('j-note').click();assert.match($('field-feedback').textContent,/原預測較接近/);
 input('j-time3','');$('j-note').click();assert.equal(saved().runs[0].fit,undefined);
 assert.equal($('try-fit').hidden,true);
});
test('A new student disconnects previous teacher delivery and clears private text without submitting it',async t=>{
 const {$,win,doc,frame,input,saved}=page(t,'derby-lab/index.html?lesson=race#race-activity');
 let submissions=0;
 win.HTMLFormElement.prototype.submit=()=>{submissions++;};
 input('cloud-url','https://script.google.com/macros/s/example/exec');
 input('cloud-code','Class-A');$('cloud-connect').click();
 assert.match($('cloud-visible').textContent,/Teacher connected/);
 input('j-class','A');input('j-student','Group 1');input('j-prediction','First group idea');input('j-changed','Wheel');
 await $('j-run').onclick();
 input('j-measured','1.150');input('j-observation','First group text');$('j-note').click();
 assert.match($('cloud-visible').textContent,/Waiting to send/);
 assert.equal($('j-rows').rows[0].cells[1].dataset.heading,'Lab');
 $('language').click();await frame();
 assert.equal($('j-rows').rows[0].cells[1].dataset.heading,'實驗室');
 $('j-new').click();
 assert.equal(win.localStorage.getItem('derby-collector-v1'),null);
 assert.equal(saved(),null);assert.equal($('cloud-url').value,'');assert.equal($('cloud-code').value,'');
 assert.equal($('cloud-manual').hasAttribute('href'),false);
 assert.equal($('j-setup').textContent,'');assert.equal($('j-summary').textContent,'');
 $('language').click();await frame();
 assert.doesNotMatch(doc.getElementById('experiment-notebook').textContent,/First group/);
 input('j-class','B');input('j-student','Group 2');input('j-prediction','A different idea');input('j-changed','Body');
 await $('j-run').onclick();
 win.dispatchEvent(new win.Event('online'));
 assert.equal(submissions,0);assert.equal(doc.querySelectorAll('iframe').length,0);
 assert.match($('cloud-visible').textContent,/not configured/);
});
