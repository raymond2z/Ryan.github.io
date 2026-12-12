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
test('Switching activities cancels a pending trial, changing design cannot overwrite a completed one',async t=>{
  const {win,$,input,run,frame}=page(t);
  const pending=$('pitch-play').onclick();
  assert.equal($('pitch-play').disabled,true);
  $('choose-race').click();
  await pending;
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
  assert.match($('status').textContent,/1 older copies skipped/);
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
