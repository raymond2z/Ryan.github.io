(()=>{
'use strict';
const {pick}=DerbyLocale;
const $=id=>document.getElementById(id),P=DerbyPhysics,tracks=DerbyTracks,data=()=>tracks.race(profile),renderer=new DerbyRenderer($('scene'));
const FUI=DerbyFitUI,F=DerbyFit;const L=DerbyLabTools;let searchOptions=L.settings(),setupName='My race setup',markerHits=[],showMinor=false;
let profile='original';
let params={...P.defaults},records=[],ghost=null,run,energyScale=1,time=0,playing=false,lastFrame=0,frame=0,saveNumber=1;
try{const saved=JSON.parse(localStorage.getItem('derby-lab-v1')||'null');if(saved){profile=tracks.key(saved.profile);params=P.sanitize(saved.params);setupName=L.cleanName(saved.name||'My race setup');searchOptions=L.settings(saved.options);records=(saved.records||[]).slice(0,12).map(r=>({name:String(r.name).slice(0,40),p:P.sanitize(r.p),profile:tracks.key(r.profile),geometry:F.sanitize(r.geometry),search:!!r.search}));saveNumber=records.length+1;if(saved.geometry)FUI.set(F.sanitize(saved.geometry));}}catch{}
const persist=()=>{try{localStorage.setItem('derby-lab-v1',JSON.stringify({profile,params,records,name:setupName,options:searchOptions,geometry:FUI.get()}));}catch{}};

let startupMessage='';
try{const encoded=new URLSearchParams(location.hash.slice(1)).get('setup');if(encoded){const shared=L.parseDocument(encoded);profile=shared.profile;params=shared.params;setupName=shared.name;searchOptions=shared.options;FUI.set(shared.geometry);startupMessage='Shared setup loaded. Your saved setups have been kept.';}}catch(error){startupMessage='Shared link rejected: '+error.message;}
// A guided lesson is a fresh working design. Keep all named cars and the notebook.
const lesson=new URLSearchParams(location.search).get('lesson');
const lessonLang=new URLSearchParams(location.search).get('lang');
if(!location.hash.startsWith('#setup=') && ['bend','race','nose','margin'].includes(lesson)){
 const start=DerbyBalance.lesson(),balance=lesson!=='race';
 if(lesson==='nose'){start.geometry.length=155;start.geometry.clearance=18;}
 profile=balance?start.profile:'straight';
 params=balance?start.params:{...P.defaults};
 if(balance){FUI.set(start.geometry);DerbyDynamicsUI.set(start.dynamics);}
 setupName=lesson==='margin'?'The 1 mm challenge':lesson==='nose'?'Shorter nose':balance?'Bend challenge':'Straight slope challenge';
 try{history.replaceState(null,'',location.pathname+(lessonLang?'?lang='+encodeURIComponent(lessonLang):'')+(balance?'#pitch-heading':'#race-activity'));}catch{/* Preserve the lesson hash in local file viewers. */}
}
$('setup-name').value=setupName;
function changeProfile(id){
 stop();
 const next=tracks.key(id);
 if(next!==profile){ghost=null;$('ghost-legend').hidden=true;}
 profile=next;
 time=0;
 $('search-note').textContent='Run the comparison to rank setups on the selected track.';
}
function syncProfile(){
 const straight=profile==='straight';
 $('track-profile').value=profile;
 $('track-profile-note').textContent=straight
 ? 'Uniform slope · 1.800 m horizontal length · 0.700 m base drop · No joints'
 : 'Original 3MF profile · 1.800 m horizontal length · 0.700 m base drop';
 $('scene-name').textContent=straight?'Two lanes · Straight slope':'Two lanes · Original 3MF surface';
 FUI.setProfile(profile);
}
$('track-profile').onchange=e=>{
 changeProfile(e.target.value);
 update();
 renderTable();
 persist();
};
function syncSearch(){ $('objective').value=searchOptions.objective;$('max-mass').value=searchOptions.maxMass;$('max-impact').value=searchOptions.maxImpact;$('impact-field').hidden=searchOptions.objective!=='impact';$('goal-help').textContent=searchOptions.objective==='fastest'?'Fastest finish permits an airborne finish. The mass limit is user-defined, not an official race rule.':searchOptions.objective==='contact'?'Requires uninterrupted contact, including micro-hops. The display filter does not relax this rule.':'Requires a grounded finish and every landing normal speed at or below the limit. Impact speed is not impact force.';}
syncSearch();
for(const id of ['objective','max-mass','max-impact'])$(id).addEventListener('change',()=>{searchOptions=L.settings({objective:$('objective').value,maxMass:Number($('max-mass').value),maxImpact:Number($('max-impact').value)});syncSearch();$('search-note').textContent='Search settings changed. Run the comparison again to update the ranking.';persist();});
$('setup-name').addEventListener('change',()=>{setupName=L.cleanName($('setup-name').value);$('setup-name').value=setupName;persist();});
function shownFlights(){return run.flights.map((f,i)=>({...f,index:i,isMinor:L.minor(f)})).filter(f=>showMinor||!f.isMinor);}
function raceState(){return DerbyReplay.racePair(ghost?.run,run);}
function jumpTo(t){time=Math.max(0,Math.min(raceState().duration,t));stop();draw();}
function selectFlight(index,landing=false){const f=run.flights[index];if(!f)return;jumpTo(landing?f.end:f.start);$('event-detail').textContent=`${L.minor(f)?'Micro-hop':f.cause==='rebound'?'Rebound':'Jump'} ${index+1}: starts at ${f.s.toFixed(3)} m / ${f.start.toFixed(3)} s, speed ${f.speed.toFixed(2)} m/s; peak clearance ${(f.maxHeight*1000).toFixed(2)} mm; ${f.landed?'flight time':'observed airtime'} ${(f.duration*1000).toFixed(1)} ms. ${f.landed?'Landing at '+f.end.toFixed(3)+' s; normal impact speed '+f.impact.toFixed(3)+' m/s.':'No landing observed before the simulation ended; impact is unknown.'}`;}
function renderEvents(){const target=$('event-list');target.replaceChildren();const visible=shownFlights();const hidden=run.flights.length-visible.length;if(!visible.length){const p=document.createElement('p');p.className='event-help';p.textContent=run.flights.length?`No visible jumps. ${hidden} micro-hop(s) hidden; enable Show micro-hops to inspect them.`:'No contact loss in this simulation.';target.append(p);}else{for(const f of visible){const row=document.createElement('div');row.className='event-row';const label=document.createElement('span');label.textContent=`${f.isMinor?'Micro-hop':f.cause==='rebound'?'Rebound':'Jump'} ${f.index+1} · ${f.s.toFixed(3)} m · ${(f.maxHeight*1000).toFixed(2)} mm · ${(f.duration*1000).toFixed(1)} ms${f.landed?'':' · No landing observed'}`;const actions=document.createElement('div');actions.className='event-actions';const start=document.createElement('button');start.className='button';start.textContent='Inspect takeoff';start.onclick=()=>selectFlight(f.index);actions.append(start);if(f.landed){const end=document.createElement('button');end.className='button';end.textContent='Inspect landing';end.onclick=()=>selectFlight(f.index,true);actions.append(end);}row.append(label,actions);target.append(row);}if(hidden){const p=document.createElement('p');p.className='event-help';p.textContent=hidden+' micro-hop(s) hidden.';target.append(p);}}}
$('show-minor').onchange=e=>{showMinor=e.target.checked;renderEvents();draw();};

const number=(n,d=2)=>n.toFixed(d),statusText=r=>({finished:'Grounded finish','airborne-finish':'Airborne finish',stalled:'Stalled',offtrack:'Outside model bounds',timeout:'20 s time limit'})[r.status];
for(const d of P.specs){
 const el=document.createElement('div');el.className='parameter';const value=d.percent?params[d.key]*100:params[d.key];el.innerHTML=`<div class="parameter-head"><label for="range-${d.key}">${d.label}</label><div class="number-wrap"><input id="number-${d.key}" type="number" min="${d.min}" max="${d.max}" step="${d.step}" value="${value}" aria-label="${d.label} value"><span>${d.unit}</span></div></div><input id="range-${d.key}" type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${value}" aria-label="${d.label}" aria-describedby="hint-${d.key}"><div class="range-limits"><span>${d.min}</span><span>${d.max}</span></div><p id="hint-${d.key}">${d.hint}</p>`;$('controls-'+d.group).append(el);
 const change=e=>{const value=Number(e.target.value);if(!Number.isFinite(value)||e.target.value==='')return;const previous=run;const next=Math.max(d.min,Math.min(d.max,value))/(d.percent?100:1);if(params[d.key]===next){e.target.value=d.percent?next*100:next;return;}params[d.key]=next;update();const dt=run.time-previous.time;$('change-note').textContent=run.finished&&previous.finished&&Math.abs(dt)<.0005?'Same time to 0.001 s':run.finished&&previous.finished?`${d.label} updated · Estimated time ${dt<0?'decreased by':'increased by'} ${Math.abs(dt).toFixed(3)} s`:`${d.label} updated · ${statusText(run)}`;$('search-note').textContent='Parameters changed. Run the comparison again to update the ranking.';persist();};
 $('range-'+d.key).addEventListener('input',change);$('number-'+d.key).addEventListener('input',e=>{const n=Number(e.target.value);if(e.target.value!==''&&n>=d.min&&n<=d.max)change(e);});$('number-'+d.key).addEventListener('change',change);
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(t=>{const active=t===b;t.setAttribute('aria-selected',active);$('controls-'+t.dataset.tab).hidden=!active;});});
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-view]').forEach(t=>t.classList.toggle('active',t===b));renderer.setView(b.dataset.view);});
function update(){
 if(playing)stop();
 syncProfile();$('share-box').hidden=true;time=0;run=P.simulate(data(),params);
 // The energy axis stays fixed for the run, including slow playback.
 energyScale=run.samples.reduce((high,s)=>Math.max(high,s.potential,s.kinetic,s.dissipated),Math.max(run.initialEnergy,1e-9));
 run.geometry=FUI.get();FUI.setRadius(params.radius);for(const d of P.specs){const v=params[d.key]*(d.percent?100:1);$('range-'+d.key).value=v;$('number-'+d.key).value=+v.toFixed(4);}$('metric-time').textContent=run.finished?number(run.time,3)+' s':'Did not finish';$('metric-speed').textContent=number(run.peak)+' m/s';$('metric-air').textContent=number(run.airTime,3)+' s';$('air-detail').textContent=`${run.flights.filter(f=>!L.minor(f)).length} jumps / rebounds · ${run.flights.filter(L.minor).length} micro-hop(s)`;
 if(ghost&&raceState().combined&&run.finished&&ghost.run.finished){let delta=run.time-ghost.run.time;$('delta').textContent=`Versus reference: ${delta<0?'faster by':'slower by'} ${Math.abs(delta).toFixed(3)} s`;if(Math.abs(delta)<.0005)$('delta').textContent=pick('Same time to 0.001 s','時間相同（精確至 0.001 秒）');
 $('delta').className=delta<=0?'positive':'negative';}else{$('delta').textContent=run.finished?statusText(run):`Stopped at ${run.distance.toFixed(3)} m`;$('delta').className='';}
 $('feedback-title').textContent=statusText(run)+(run.flightCount?' · Approximate flight and impact model':'');
 const first=run.events.find(e=>e.type==='takeoff'),impact=run.events.filter(e=>e.type==='landing');
 $('feedback-text').textContent=run.status==='stalled'?`This setup stalls at ${run.distance.toFixed(3)} m along the track. Try reducing resistance or joint losses, or adjusting track tilt.`:first?`First takeoff at ${first.s.toFixed(3)} m along the track; ${impact.length} landing contacts. ${run.status==='airborne-finish'?'The car crosses the finish in the air; this is not a stable grounded finish.':'Watch the landings in slow motion, then compare a lower starting speed or different wheels.'} Flight results need physical calibration.`:'The car maintains contact throughout this modeled run. Save the setup, then change one parameter to compare. Bottoming out and lateral stability are not modeled.';
 window.dispatchEvent(new CustomEvent('derby-setup-change',{detail:{profile,params:{...params},geometry:FUI.get()}}));renderEvents();stop();$('event-detail').textContent='Choose an event to inspect its flight and landing.';draw();}
function drawScore(state,sample,ref){
 $('race-score').hidden=!ghost;
 $('pin-race').hidden=!!ghost;
 if(!ghost)return;
 function read(r,s){
  return time>=r.time?(r.finished?pick('Finish ','完賽 ')+r.time.toFixed(3)+' s':DerbyLocale.word(statusText(r))):
    s.s.toFixed(3)+' m · '+s.v.toFixed(2)+' m/s';
 }
 $('race-a').textContent=ref?read(ghost.run,ref.sample):ghost.p.tilt+'°';
 $('race-b').textContent=ref?read(run,sample):run.p.tilt+'°';
 let summary;
 if(!ref)summary=pick('Different angles. Match the tilt to race both cars.','傾角不同。把賽道調回相同角度才可雙車競速。');
 else if(time>=state.duration){
  const d=state.delta;
  summary=d===null?pick('At least one car did not finish.','至少一輛車未能完成。'):
   Math.abs(d)<.0005?pick('Same time to 0.001 s','時間相同（精確至 0.001 秒）'):
    (d>0?'A':'B')+pick(' finished first by ',' 快了 ')+Math.abs(d).toFixed(3)+' s';
 }else{
   const diff=run.p.radius===ghost.p.radius ? sample.s-ref.sample.s : null;
   summary=diff===null?pick('Distances follow each wheel-centre path.','各車按自己的輪心路徑量度距離。'):
    Math.abs(diff)<.0005?pick('Level','並排'):(diff>0?'B':'A')+pick(' leads by ',' 領先 ')+(Math.abs(diff)*1000).toFixed(0)+' mm';
   if(time>=Math.min(run.time,ghost.run.time))summary=pick('Waiting for the second car','等候另一輛車');
 }
 $('race-gap').textContent=summary;
}
function draw(){const state=raceState(),sample=P.sampleAt(run,time),gs=state.combined?{sample:P.sampleAt(ghost.run,time),p:ghost.p,geometry:ghost.geometry}:null;drawScore(state,sample,gs);renderer.draw(run,sample,gs);$('clock').textContent=number(time,3)+' s';$('timeline').value=state.duration?Math.round(time/state.duration*1000):0;$('live-speed').textContent=number(sample.v)+' m/s';$('live-distance').textContent=number(sample.s,3)+' m';$('live-contact').textContent=sample.ground>.5?'On track':'Airborne';$('motion-label').textContent=time===0?'Ready to race':time>=run.time?statusText(run):sample.ground>.5?'Rolling on track':'Airborne · Ballistic flight';$('motion-label').classList.toggle('airborne',sample.ground<=.5);drawChart(sample);drawEnergy(sample);}
function drawEnergy(sample){
 const total=run.initialEnergy,scale=energyScale;
 const rows=[['potential',sample.potential],['kinetic',sample.kinetic],['loss',sample.dissipated]];
 for(const [key,value] of rows){$('energy-'+key+'-bar').style.height=(100*Math.max(0,value)/scale)+'%';$('energy-'+key+'-value').textContent=value.toFixed(3)+' J';$('energy-'+key+'-percent').textContent=total>1e-9?(100*value/total).toFixed(1)+'% of start':'No starting energy';}
 $('energy-time').textContent=sample.t.toFixed(3)+' s';$('energy-translation').textContent=sample.translational.toFixed(3)+' J';$('energy-rotation').textContent=sample.rotational.toFixed(3)+' J';$('energy-total').textContent=total.toFixed(3)+' J';
 const residual=sample.energyResidual;
 $('energy-balance').textContent='Starting total = potential + kinetic + dissipated + balance residual. Residual: '+(residual>=0?'+':'')+residual.toFixed(4)+' J'+(total>1e-9?' ('+(100*residual/total).toFixed(2)+'% of start).':'.');
 $('energy-balance').classList.toggle('energy-warning',Math.abs(residual)>Math.max(.001,total*.02));
}
function drawChart(sample){const canvas=$('chart'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);const left=38,right=w-14,top=24,bottom=h-28,maxSpeed=Math.max(run.peak,ghost?.run.peak||0,.5)*1.15,maxDistance=Math.max(run.track.length,ghost?.run.track.length||0),X=s=>left+s/maxDistance*(right-left),Y=v=>bottom-v/maxSpeed*(bottom-top);ctx.font='10px system-ui';ctx.lineWidth=1;
 for(let i=0;i<4;i++){const value=maxSpeed*i/3,y=Y(value);ctx.strokeStyle='#2c383b';ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillStyle='#809596';ctx.textAlign='right';ctx.fillText(value.toFixed(1),left-9,y+3);}ctx.fillText('m/s',left-7,12);ctx.textAlign='center';for(let i=0;i<=3;i++){const s=maxDistance*i/3;ctx.fillText(s.toFixed(2),X(s),h-10);}ctx.textAlign='right';ctx.fillText('m',w-1,h-10);
 function curve(r,color,dash=[]){ctx.beginPath();r.samples.forEach((s,i)=>{const x=X(s.s),y=Y(s.v);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.strokeStyle=color;ctx.lineWidth=1.7;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);}
 if(ghost)curve(ghost.run,'#86bec9',[4,4]);curve(run,'#d8f591');
 markerHits=[];for(const f of shownFlights()){const x=X(f.s),y=Y(f.speed);markerHits.push({x,y,index:f.index});ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);if(f.isMinor){ctx.strokeStyle='#9aa9ab';ctx.lineWidth=1.5;ctx.stroke();}else{ctx.fillStyle='#f7ad7b';ctx.fill();}}
 const px=X(sample.s),py=Y(sample.v);ctx.strokeStyle='#718579';ctx.lineWidth=1;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(px,top);ctx.lineTo(px,bottom);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fillStyle='#d8f591';ctx.fill();
}
function stop(){
 playing=false;cancelAnimationFrame(frame);
 const ended=time>=raceState().duration;
 $('play').textContent=ended?'↻ Replay':'▶ Start race';
 $('play').setAttribute('aria-label',ended?'Replay':'Start race');
}
function animate(now){
 if(!playing)return;
 const elapsed=Math.max(0,Math.min((now-lastFrame)/1000,.05));lastFrame=now;
 const {duration}=raceState();
 time=Math.min(duration,time+elapsed*Number($('rate').value));draw();
 if(time>=duration){
  stop();
  window.dispatchEvent(new CustomEvent('derby-race-complete',{detail:{a:ghost?.p,b:run.p,combined:raceState().combined,finished:run.finished&&ghost?.run.finished}}));
  return;
 }
 frame=requestAnimationFrame(animate);
}
$('play').onclick=()=>{
 if(playing){stop();return;}
 if(time>=raceState().duration)time=0;
 playing=true;lastFrame=performance.now();
 $('play').textContent='Ⅱ Pause';$('play').setAttribute('aria-label','Pause');
 frame=requestAnimationFrame(animate);
};
$('timeline').oninput=e=>jumpTo(Number(e.target.value)/1000*raceState().duration);
function chartPoint(e){const box=$('chart').getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top,f=Math.max(0,Math.min(1,(x-38)/(box.width-52))),distance=f*Math.max(run.track.length,ghost?.run.track.length||0);const marker=markerHits.find(h=>Math.hypot(h.x-x,h.y-y)<=14);const sample=distance<=run.distance?P.lookup(run.samples,distance,'s'):null;return {distance,marker,sample};}
$('chart').addEventListener('pointermove',e=>{const hit=chartPoint(e);const ref=ghost&&hit.distance<=ghost.run.distance?P.lookup(ghost.run.samples,hit.distance,'s'):null;$('chart-readout').textContent=`${hit.distance.toFixed(3)} m · Current ${hit.sample?hit.sample.v.toFixed(2)+' m/s at '+hit.sample.t.toFixed(3)+' s':'not reached'}${ghost?' · Reference '+(ref?ref.v.toFixed(2)+' m/s':'not reached'):''}${hit.marker?' · Click to inspect event '+(hit.marker.index+1):''}`;});
$('chart').addEventListener('pointerdown',e=>{const hit=chartPoint(e);if(hit.marker)selectFlight(hit.marker.index);else if(hit.sample){jumpTo(hit.sample.t);$('chart-readout').textContent=`${hit.distance.toFixed(3)} m · ${hit.sample.v.toFixed(2)} m/s · ${hit.sample.t.toFixed(3)} s`;}});
$('reset').onclick=()=>{stop();params={...P.defaults};time=0;update();$('change-note').textContent='Default setup restored. Your comparison history is kept.';persist();};
function pin(){
 stop();
 ghost={p:{...run.p},run,geometry:{...FUI.get()}};
 $('ghost-legend').hidden=false;
 update();
}
function unpin(){
 stop();ghost=null;$('ghost-legend').hidden=true;update();
}
$('pin-race').onclick=pin;
$('race-clear').onclick=unpin;
window.addEventListener('derby-language',draw);
function renderTable(){const body=$('comparison-body');body.innerHTML='';$('comparison').hidden=records.length===0;records.forEach((record,index)=>{const r=P.simulate(tracks.race(record.profile),record.p),tr=document.createElement('tr');const nameCell=document.createElement('td'),nameInput=document.createElement('input');nameInput.className='record-name';nameInput.maxLength=40;nameInput.value=record.name;nameInput.setAttribute('aria-label','Name for saved setup '+(index+1));nameInput.onchange=()=>{record.name=L.cleanName(nameInput.value);nameInput.value=record.name;persist();};nameCell.append(nameInput);tr.append(nameCell);for(const val of [tracks.label(record.profile),`${number(record.p.mass,1)} / ${number(record.p.wheels,1)} g`,r.finished?number(r.time,3)+' s':'—',number(r.airTime,3)+' s',L.peakImpact(r).toFixed(3)+' m/s'+(r.status==='airborne-finish'?' (incomplete)':''),statusText(r)]){const td=document.createElement('td');td.textContent=val;tr.append(td);}const actions=document.createElement('td'),apply=document.createElement('button'),compare=document.createElement('button');apply.className=compare.className='text-button';apply.textContent='Apply';compare.textContent='Use as reference';compare.disabled=record.profile!==profile;compare.title=compare.disabled?'Switch to this setup’s track to use it as a reference.':'';apply.onclick=()=>{changeProfile(record.profile);params={...record.p};FUI.set(record.geometry);setupName=record.name;$('setup-name').value=setupName;update();renderTable();persist();};compare.onclick=()=>{ghost={p:{...record.p},run:r,geometry:F.sanitize(record.geometry)};$('ghost-legend').hidden=false;update();$('change-note').textContent=`Reference set to ${record.name}. The second lane shows the reference car.`;};actions.append(apply,compare);tr.append(actions);body.append(tr);});}
$('save').onclick=()=>{const record={name:L.cleanName($('setup-name').value),profile,p:{...params},geometry:FUI.get()};records.unshift(record);records=records.slice(0,12);ghost={p:{...params},run,geometry:FUI.get()};$('ghost-legend').hidden=false;renderTable();update();$('change-note').textContent='Saved as your reference. Keep adjusting parameters to compare.';persist();};
$('clear').onclick=()=>{records=[];ghost=null;$('ghost-legend').hidden=true;renderTable();update();persist();};
$('search').onclick=()=>{stop();$('search').disabled=true;$('search').textContent='Calculating…';setTimeout(()=>{try{const result=L.candidates(data(),params,searchOptions);records=[...result.eligible.slice(0,5).map((c,i)=>({name:'Search candidate '+(i+1),p:c.p,profile,geometry:FUI.get(),search:true})),...records.filter(r=>!r.search&&!r.name.startsWith('Search candidate'))].slice(0,12);renderTable();$('comparison').hidden=false;const rejected={};for(const item of result.items)if(item.excluded)rejected[item.excluded]=(rejected[item.excluded]||0)+1;const explanation=Object.entries(rejected).map(([k,n])=>n+' '+k.toLowerCase()).join('; ');$('search-note').textContent=`${result.eligible.length} eligible of ${result.items.length} unique setups. Goal: ${$('objective').selectedOptions[0].textContent}; mass limit ${searchOptions.maxMass} g${searchOptions.objective==='impact'?'; impact limit '+searchOptions.maxImpact+' m/s':''}. ${result.eligible.length?'Top eligible setups ranked by finish time.':'No setup meets every constraint. Try different base settings or limits; no winner has been selected.'} ${explanation? 'Excluded: '+explanation+'. ':''}Local ±20% search over total and wheel mass only; other parameters fixed.`;$('change-note').textContent=result.eligible.length?'Comparison complete. Eligible setups are listed below.':'No qualifying setup in this local search.';persist();$('comparison').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});}catch(error){$('change-note').textContent='Comparison failed: '+error.message;}finally{$('search').disabled=false;$('search').innerHTML='Compare 25 setups <span>↗</span>'; }},20);};
function fileStatus(message,error=false){$('file-status').textContent=message;$('file-status').classList.toggle('error-text',error);}
$('export').onclick=()=>{try{setupName=L.cleanName($('setup-name').value);const doc=L.documentFor(params,setupName,searchOptions,records,FUI.get(),profile),blob=new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='derby-lab-setup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);fileStatus('Exported the current setup, search limits, and saved setups.');}catch(error){fileStatus(error.message,true);}};
$('import').onclick=()=>$('import-file').click();
$('import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>262144)throw Error('Setup file is too large (maximum 256 KB).');const imported=L.parseDocument(await file.text());changeProfile(imported.profile);params=imported.params;setupName=imported.name;searchOptions=imported.options;FUI.set(imported.geometry);records=[...imported.records,...records].slice(0,12);ghost=null;$('ghost-legend').hidden=true;$('setup-name').value=setupName;syncSearch();time=0;update();renderTable();persist();fileStatus('Imported setup. Saved setups were merged (up to 12); the active reference was cleared.');}catch(error){fileStatus('Import rejected: '+error.message,true);}finally{e.target.value='';}};
$('share').onclick=async()=>{try{const doc=L.documentFor(params,$('setup-name').value,searchOptions,[],FUI.get(),profile);const url=new URL(location.protocol==='file:'?'https://raymond2z.github.io/Ryan.github.io/derby-lab/':location.href);url.hash='setup='+encodeURIComponent(JSON.stringify(doc));$('share-box').hidden=false;$('share-url').value=url.href;try{await navigator.clipboard.writeText(url.href);fileStatus('Setup link copied. It includes the current parameters and search limits, not saved history.');}catch{$('share-url').focus();$('share-url').select();fileStatus('Copy the selected setup link. It includes parameters and search limits, not saved history.');}}catch(error){fileStatus(error.message,true);}};
window.addEventListener('derby-fit-change',()=>{if(!run)return;run.geometry=FUI.get();window.dispatchEvent(new CustomEvent('derby-setup-change',{detail:{profile,params:{...params},geometry:FUI.get()}}));$('share-box').hidden=true;draw();persist();});
new ResizeObserver(()=>drawChart(P.sampleAt(run,time))).observe($('chart'));window.addEventListener('derby-activity-change',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
window.DerbyExperiment = {
 raceReference:()=>ghost?{...ghost.p}:null,
 unpin,
 raceResult(){return {status:run.status,time:run.time,peak:run.peak,airTime:run.airTime??null,maxResidual:run.maxResidual??null};},
 capture(){return {profile,params:{...params},geometry:FUI.get(),dynamics:window.DerbyDynamicsUI.get(),options:{...searchOptions}};},
 restore(s){changeProfile(s.profile); params=L.validParams(s.params);FUI.set(F.validate(s.geometry));window.DerbyDynamicsUI.set(s.dynamics);searchOptions=L.settings(s.options);syncSearch();time=0;update();renderTable();persist();}
};
update();renderTable();if(startupMessage)fileStatus(startupMessage,startupMessage.startsWith('Shared link rejected'));
})();
