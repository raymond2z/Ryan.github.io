(()=>{
'use strict';
const {pick}=DerbyLocale;
const $=id=>document.getElementById(id),D=DerbyDynamics;let settings={...D.defaults},setup=null,run=null,time=0,playing=false,frame=0,last=0,energyScale=1;
try{settings=D.sanitize(JSON.parse(localStorage.getItem('derby-pitch-v1')||'{}'));}catch{}
for(const d of D.specs){const label=document.createElement('label');label.className='pitch-field';label.htmlFor='pitch-'+d.key;label.textContent=d.label+' ('+d.unit+')';const input=document.createElement('input');input.id='pitch-'+d.key;input.type='number';Object.assign(input,{min:d.min,max:d.max,step:d.step,value:settings[d.key]});label.append(input);$('pitch-controls').append(label);input.oninput=()=>{const v=Number(input.value);if(input.value===''||v<d.min||v>d.max)return;settings[d.key]=v;try{localStorage.setItem('derby-pitch-v1',JSON.stringify(settings));}catch{}schedule();};input.onchange=()=>{settings=D.sanitize({...settings,[d.key]:Number(input.value)});input.value=settings[d.key];schedule();};}
function stop(){
 const wasPlaying=playing;
 playing=false;
 cancelAnimationFrame(frame);
 if(wasPlaying)window.dispatchEvent(new Event('derby-playback-stop'));
}
function schedule(){
 stop();
 if(!setup)return;
 designDraw();
 window.dispatchEvent(new Event('derby-design-change'));
}
const status={finished:'Finished','chassis-contact':'Chassis contact',stalled:'Stalled',offtrack:'Outside model bounds',invalid:'Validity limit exceeded',timeout:'Time limit reached'};
let mapBounds,mode="car",lane="B";
function present(next,letter="B"){
 lane=letter;
 if(mode==="lens")mode="car";
 stop();
 run=next;
 const heights=run.profiles.points.map(q=>q[1]);
 mapBounds={top:Math.max(...heights),bottom:Math.min(...heights)};
 time=0;
 const preview=run.status==='preview';
 $('pitch-timeline').disabled=preview||!run.time;
 $('pitch-advanced').classList.toggle('preview',preview);
 $('pitch-inputs').textContent=run.p.mass+' g total / '+run.p.wheels+' g wheels · '+run.g.wheelbase+' mm wheelbase · '+run.g.length+' mm body · '+run.p.radius*2+' mm wheels · '+run.g.clearance+' mm ground clearance.';
 $('pitch-summary').textContent=preview?'Run a test to see the forces and energy.':
   status[run.status]+' · '+run.time.toFixed(3)+' s · peak speed '+run.peak.toFixed(2)+' m/s · maximum wheel penetration '+(run.maxPenetration*1000).toFixed(3)+' mm.';
 if(!preview){
  energyScale=Math.max(run.initialEnergy,...run.samples.map(q=>q.kinetic+q.potential),1e-6);
  renderEvents();
 }
 draw();
}
function sample(){return DerbyReplay.at(run,time);}
function renderEvents(){const list=$('pitch-events');list.replaceChildren();const segments=[];for(const s of run.samples){const code=s.rear+2*s.front;let q=segments.at(-1);if(!q||q.code!==code){q={code,start:s.t,end:s.t};segments.push(q);}q.end=s.t;}const labels=['Both axles airborne','Rear axle only','Front axle only','Both axles supported'];let shown=0;for(const q of segments){if(q.code===3||q.end-q.start<.005)continue;const button=document.createElement('button');button.className='button secondary';button.textContent=`${labels[q.code]} · ${q.start.toFixed(3)}–${q.end.toFixed(3)} s`;button.onclick=()=>{stop();time=q.start;draw();};list.append(button);if(++shown===20)break;}if(!shown)list.textContent='No contact-loss interval lasting at least 5 ms.';}
function draw(){if(!run)return;const s=sample();$('pitch-timeline').value=run.time?time/run.time*1000:0;$('pitch-contact').textContent=run.status==='preview'?'At start':s.rear&&s.front?'Both supported':s.rear?'Rear only':s.front?'Front only':'Both airborne';drawScene(s);drawMap(s);
 if(run.status==='preview'||!$('pitch-advanced').open)return;
 $('pitch-angle').textContent=(s.angle*180/Math.PI).toFixed(1)+'°';$('pitch-rate').textContent=(s.omega*180/Math.PI).toFixed(1)+'°/s';$('pitch-loads').textContent=s.t===0?'Computed after release':`Rear ${s.rearLoad.toFixed(2)} N · Front ${s.frontLoad.toFixed(2)} N`;
const energies=[['potential',s.potential],['translation',s.translation],['wheel',s.wheel],['rotation',s.pitch],['loss',s.dissipated]],scale=energyScale;for(const [key,val] of energies){$('pitch-energy-'+key).style.width=Math.max(0,100*val/scale)+'%';$('pitch-value-'+key).textContent=val.toFixed(4)+' J';}$('pitch-balance').textContent=`Energy balance residual ${s.residual>=0?'+':''}${s.residual.toFixed(5)} J · maximum absolute residual ${(100*run.maxResidual/Math.max(run.initialEnergy,1e-9)).toFixed(2)}% of starting energy. Dissipation excludes numerical constraint losses; these stay in the residual.`;
drawChart(s);}
function context(id){const canvas=$(id),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);return {ctx,w,h};}
function setMode(value){
 mode=value;
 draw();
}
function drawScene(s){
 const preview=run.status==='preview',forces=mode==='forces',lens=mode==='lens';
 for(const id of ['car','forces','lens']){
  const button=$('show-'+id);
  if(button.getAttribute('aria-pressed')!==String(mode===id))button.setAttribute('aria-pressed',mode===id);
 }
 $('show-lens').disabled=preview;
 $('frame-prev').disabled=preview||time<=0;
 $('frame-next').disabled=preview||time>=run.time;
 $('pitch-clock').textContent=time.toFixed(4)+' s';
 DerbyCarView.scene($('pitch-scene'),run,s,{lane,lens,forces});
 $('physics-live').hidden=!forces;
 $('lens-note').hidden=!lens;
 if(lens){
  const pt=DerbyReplay.gapAt(run,s);
  $('lens-note').textContent=pt ? DerbyLocale.word(pt.part)+' · '+DerbyLocale.word(pt.surface)+' · x '+pt.x.toFixed(3)+' m · '+pick('Wheels hidden to show the underside.','已隱藏車輪，方便看清車底。') : pick('No track under the body.','車底下方沒有賽道。');
 }
 if(!forces)return;
 $('force-v').textContent=pick('Speed ','速度 ')+s.v.toFixed(2)+' m/s';
 $('force-w').textContent=pick('Weight ','重力 ')+(run.p.mass*.00981).toFixed(2)+' N';
 $('force-n').textContent=pick('Rear / front ','後輪／前輪支持力 ')+(s.t===0?'—':s.rearLoad.toFixed(2)+' / '+s.frontLoad.toFixed(2)+' N');
 $('force-tip').textContent=pick('Arrows show velocity, gravity and wheel support. Long arrows are capped. Bars share the starting energy scale.','箭頭表示速度、重力和車輪支持力。長箭頭會縮短顯示。能量棒以起始總能量為滿格。');
 const labels=[pick('Height','位能'),pick('Motion','動能'),pick('Loss','耗散')];
 DerbyReplay.energy(s,run.initialEnergy).forEach(({value,fraction},i)=>{
  const id=['up','move','loss'][i];
  $(id+'-value').textContent=labels[i]+' '+value.toFixed(3)+' J';
  $(id+'-bar').style.width=fraction*100+'%';
 });
}
for(const id of ['car','forces','lens'])$('show-'+id).onclick=()=>setMode(id);
for(const [id,dir] of [['prev',-1],['next',1]])$('frame-'+id).onclick=()=>{
 if(!run||run.status==='preview')return;
 stop();
 time=DerbyReplay.adjacent([run],time,dir);
 draw();
};
function drawMap(s){
 const {ctx,w,h}=context('pitch-map');
 if(!w||!h)return;
 const points=run.profiles.points;
 const start=points[0][0],span=points.at(-1)[0]-start;
 const X=x=>10+(x-start)/span*(w-20);
 const {top,bottom}=mapBounds;
 const Y=z=>8+(top-z)/Math.max(.001,top-bottom)*(h-16);
 ctx.lineWidth=2;ctx.strokeStyle='#7dabad';ctx.beginPath();
 let lastX=-1;
 for(const [x,z] of points){
  const px=X(x);
  if(px-lastX<.8)continue;
  ctx.lineTo(px,Y(z));lastX=px;
 }
 ctx.stroke();
 const marker=(x,z,size,fill)=>{
  ctx.fillStyle=fill;ctx.beginPath();ctx.arc(X(x),Y(z),size,0,2*Math.PI);ctx.fill();
 };
 marker(s.x,s.z,3.5,'#fff');
 const event=run.collision||run.closestApproach;
 if(event)marker(event.x,event.z,5,run.collision?'#ff766a':'#9ce3ff');
}
function drawChart(s){const {ctx,w,h}=context('pitch-chart');if(w<=0||h<=60)return;const left=42,right=w-12,top=15,bottom=h-43,angles=run.samples.map(q=>q.angle*180/Math.PI),min=Math.min(...angles)-5,max=Math.max(...angles)+5,X=t=>left+t/(run.time||1)*(right-left),Y=a=>bottom-(a-min)/(max-min)*(bottom-top);ctx.strokeStyle='#d9e8ae';ctx.lineWidth=1.5;ctx.beginPath();run.samples.forEach((q,i)=>i?ctx.lineTo(X(q.t),Y(angles[i])):ctx.moveTo(X(q.t),Y(angles[i])));ctx.stroke();ctx.font='11px system-ui';ctx.fillStyle='#a7babc';ctx.fillText(pick('Pitch °','俯仰角 °'),3,12);ctx.fillText(max.toFixed(0),4,top+15);ctx.fillText(min.toFixed(0),4,bottom);for(const [j,key] of ['rear','front'].entries()){ctx.fillStyle='#a7babc';ctx.fillText(j?pick('Front','前輪'):pick('Rear','後輪'),2,bottom+15+j*14);run.samples.forEach((q,i)=>{if(!i)return;ctx.fillStyle=q[key]?'#9cbf6b':'#d38d5a';ctx.fillRect(X(run.samples[i-1].t),bottom+8+j*14,Math.max(1,X(q.t)-X(run.samples[i-1].t)),8);});}ctx.strokeStyle='#fff';ctx.beginPath();ctx.moveTo(X(s.t),top);ctx.lineTo(X(s.t),h-8);ctx.stroke();}
function play(clip){
 if(!run||run.status==='preview')return;
 stop();
 if(mode==='lens')mode='car';
 if(clip)time=clip.from;
 else if(time>=run.time)time=0;
 const end=clip?clip.to:run.time;
 playing=true;
 last=performance.now();
 function tick(now){
  if(!playing)return;
  const speed=clip ? 0.1 : Number($('pitch-speed').value);
  time=Math.min(end,time+Math.max(0,Math.min(.05,(now-last)/1000))*speed);
  last=now;
  if(time>=end){
   if(clip||run.collision)mode='lens';
   draw();stop();return;
  }
  draw();
  frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
}
$('pitch-timeline').oninput=e=>{if(!run)return;stop();time=run.time*Number(e.target.value)/1000;draw();};$('pitch-end').onclick=()=>{if(!run)return;stop();time=run.time;if(run.collision)mode='lens';draw();};
$('pitch-reset').onclick=()=>{settings={...D.defaults};for(const d of D.specs)$('pitch-'+d.key).value=settings[d.key];try{localStorage.setItem('derby-pitch-v1',JSON.stringify(settings));}catch{}schedule();};
$('pitch-closest').onclick=()=>{
 if(!run?.closestApproach)return;
 stop();
 time=run.closestApproach.t;
 mode='lens';
 draw();
};
$('pitch-advanced').addEventListener('toggle',draw);
window.addEventListener('derby-language',draw);
window.DerbyDynamicsUI={present,play,stop,playing:()=>playing,get:()=>({...settings}),set(raw){settings=D.sanitize(raw);for(const d of D.specs)$('pitch-'+d.key).value=settings[d.key];try{localStorage.setItem('derby-pitch-v1',JSON.stringify(settings));}catch{}schedule();}};
window.addEventListener('derby-setup-change',e=>{setup=e.detail;schedule();});new ResizeObserver(()=>{if(run)draw();}).observe($('pitch-scene'));new ResizeObserver(()=>{if(run)draw();}).observe($('pitch-chart'));window.addEventListener('derby-activity-change',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});

const panel=document.createElement('div');panel.className='car-design';
panel.innerHTML='<strong>Direct car design</strong><p>Drag the yellow dot to move the balance point. Drag a wheel to change axle spacing.</p><svg viewBox="0 0 360 188" style="width:100%;max-width:520px;display:block;touch-action:none" aria-label="Draggable car design"><rect id="drag-body" x="55" y="52" width="250" height="28" rx="4" fill="#607b72"/><path id="drag-clearance-arrow" stroke="#9ce3ff" fill="none"/><path id="drag-road" d="M15 132H345" stroke="#849596"/><line x1="55" y1="102" x2="305" y2="102" stroke="#a7babc" stroke-dasharray="4 4"/><g fill="#182326" stroke="#f1a877" stroke-width="4"><circle data-h="rear" r="24" cy="102"/><circle data-h="front" r="24" cy="102"/></g><circle data-h="cg" r="12" fill="#f2dd88" stroke="#182326" stroke-width="2"/><text id="drag-cg-label" fill="#fff" font-size="11" pointer-events="none">CG</text><text x="55" y="178" fill="#bdcecb" font-size="12">REAR</text><text x="305" y="178" text-anchor="end" fill="#bdcecb" font-size="12">FRONT →</text></svg><div id="drag-readout" style="font-size:13px"></div><label for="drag-wheel-diameter" style="display:block;margin-top:14px;font-size:13px">Wheel diameter: <output id="drag-wheel-value" for="drag-wheel-diameter">30 mm</output></label><input id="drag-wheel-diameter" type="range" style="width:100%;max-width:520px;accent-color:#f1a877" aria-label="Wheel diameter in millimeters"><div style="display:flex;justify-content:space-between;max-width:520px;font-size:12px;color:#bdcecb"><span id="drag-wheel-min"></span><span id="drag-wheel-max"></span></div>';
$('pitch-controls').before(panel);
for(const button of document.querySelectorAll('[data-mm]')){
 button.onclick=()=>DerbyFitUI.set({...DerbyFitUI.get(),clearance:Number(button.dataset.mm)});
}
const geometrySliders=['clearance','length'].map(key=>{
 const spec=DerbyFit.specs.find(d=>d.key===key);
 const primary=key==='clearance';
 const value=primary?$('clearance-value'):document.createElement('output');
 const slider=primary?$('drag-clearance'):document.createElement('input');
 Object.assign(slider,{type:'range',min:spec.min,max:spec.max,step:spec.step});
 if(!primary){
  const label=document.createElement('label');
  label.append(spec.label+' ',value,slider);
  slider.setAttribute('aria-label',spec.label+' in millimeters');
  panel.append(label);
 }
 slider.oninput=()=>{
  const dimension=Number(slider.value);
  DerbyFitUI.set({...DerbyFitUI.get(),[key]:dimension});
 };
 return {key,slider,value};
});
const svg=panel.querySelector('svg'),handles=[...svg.querySelectorAll('[data-h]')];let drag=null,preview=null,wheelPreview=null;
const rims=['rear','front'].map(key=>{
 const node=document.createElementNS(svg.namespaceURI,'g');
 node.setAttribute('pointer-events','none');
 node.innerHTML='<circle r="0.72" fill="#182933" stroke="#8da6b1" stroke-width="0.05"/><path d="M-0.67 0H0.67M-.335 -.58L.335 .58M.335 -.58L-.335 .58" stroke="#658091" stroke-width=".105"/><path d="M.15 0H.72" stroke="#ccef86" stroke-width=".12"/><circle r=".22" fill="#d2e6ed"/><circle r=".11" fill="#3e515c"/>';
 svg.insertBefore(node,handles[2]);return node;
});
const wheelSpec=DerbyPhysics.specs.find(d=>d.key==='radius'),wheelSlider=$('drag-wheel-diameter');Object.assign(wheelSlider,{min:wheelSpec.min*2,max:wheelSpec.max*2,step:wheelSpec.step*2});$('drag-wheel-min').textContent=wheelSlider.min+' mm';$('drag-wheel-max').textContent=wheelSlider.max+' mm';
function designDraw(){const a=preview||{...settings,wb:window.DerbyFitUI.get().wheelbase};const rear=180-a.wb,front=180+a.wb,x=rear+(front-rear)*a.cg/100,y=102-2*a.height;const radius=wheelPreview??setup?.params.radius??DerbyPhysics.defaults.radius,g=DerbyFitUI.get(),roadY=102+2*radius,body=$('drag-body');body.setAttribute('x',180-g.length);body.setAttribute('width',2*g.length);body.setAttribute('y',roadY-2*g.clearance-28);
const underside=roadY-2*g.clearance;
for(const b of document.querySelectorAll('[data-mm]'))b.setAttribute('aria-pressed',Number(b.dataset.mm)===g.clearance);
$('drag-clearance-arrow').setAttribute('d',`M346 ${underside}V${roadY}m-3 -4l3 4 3 -4M343 ${underside+4}l3 -4 3 4`);
for(const {key,slider,value} of geometrySliders){
 slider.value=g[key];
 value.textContent=g[key]+' mm';
}$('drag-road').setAttribute('d','M15 '+roadY+'H345');for(const h of handles.slice(0,2))h.setAttribute('r',2*radius);wheelSlider.value=2*radius;$('drag-wheel-value').textContent=(2*radius)+' mm';handles[0].setAttribute('cx',rear);handles[1].setAttribute('cx',front);rims.forEach((rim,j)=>rim.setAttribute('transform','translate('+(j?front:rear)+' 102) scale('+(2*radius)+')'));handles[2].setAttribute('cx',x);handles[2].setAttribute('cy',y);const label=$('drag-cg-label');label.setAttribute('x',x+15);label.setAttribute('y',y-8);$('drag-readout').textContent='CG '+a.cg+'% from rear · Height '+a.height+' mm · Wheelbase '+a.wb+' mm · Wheel diameter '+(2*radius)+' mm';}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Math.round(v)));
for(const h of handles){h.style.cursor='grab';h.addEventListener('pointerdown',e=>{if(drag)return;stop();drag={id:e.pointerId,kind:h.dataset.h};preview={...settings,wb:window.DerbyFitUI.get().wheelbase};h.setPointerCapture(e.pointerId);e.preventDefault();});}
svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());if(drag.kind==='cg'){preview.cg=clamp(100*(p.x-180+preview.wb)/(2*preview.wb),20,80);preview.height=clamp((102-p.y)/2,0,30);}else{preview.wb=clamp(drag.kind==='front'?p.x-180:180-p.x,85,100);}designDraw();});
function finishDrag(e,commit){if(!drag||drag.id!==e.pointerId)return;const a=preview;drag=null;preview=null;if(commit){if(a.wb!==window.DerbyFitUI.get().wheelbase)window.DerbyFitUI.set({...window.DerbyFitUI.get(),wheelbase:a.wb});window.DerbyDynamicsUI.set(a);}designDraw();}
svg.addEventListener('pointerup',e=>finishDrag(e,true));svg.addEventListener('pointercancel',e=>finishDrag(e,false));svg.addEventListener('lostpointercapture',e=>finishDrag(e,false));
wheelSlider.addEventListener('input',()=>{wheelPreview=Number(wheelSlider.value)/2;designDraw();});
wheelSlider.addEventListener('change',()=>{const radius=Number(wheelSlider.value)/2;wheelPreview=null;const original=$('range-radius');if(original){original.value=radius;original.dispatchEvent(new Event('input',{bubbles:true}));}designDraw();});
$('pitch-controls').addEventListener('input',()=>{if(!drag)designDraw();});$('pitch-controls').addEventListener('change',()=>{if(!drag)designDraw();});$('pitch-reset').addEventListener('click',designDraw);designDraw();

})();
