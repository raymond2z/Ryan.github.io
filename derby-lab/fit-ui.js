(()=>{
'use strict';
const F=DerbyFit,$=id=>document.getElementById(id);let D=DerbyTracks.fit(),g={...F.defaults},radius=15,result,index=0;
try{g=F.sanitize(JSON.parse(localStorage.getItem('derby-fit-v1')));}catch{}
for(const d of F.specs){const label=document.createElement('label');label.className='fit-field';label.textContent=d.label+' (mm)';const input=document.createElement('input');input.type='number';input.id='fit-'+d.key;input.min=d.min;input.max=d.max;input.step=d.step;input.value=g[d.key];const apply=()=>{const n=Number(input.value);if(input.value===''||!Number.isFinite(n)){input.value=g[d.key];return;}g=F.sanitize({...g,[d.key]:n});refresh();changed();};input.onchange=apply;input.oninput=()=>{const n=Number(input.value);if(input.value!==''&&n>=d.min&&n<=d.max)apply();};label.append(input);$('fit-controls').append(label);}
function changed(){try{localStorage.setItem('derby-fit-v1',JSON.stringify(g));}catch{}window.dispatchEvent(new Event('derby-fit-change'));}
function verdict(gap){return gap<-.05?'Interference predicted':gap<1?'Less than 1 mm margin':'Positive sampled clearance';}
// Keep input values current, but skip four full static scans while the drawer is closed.
let dirty=true;
function refresh(){
 for(const d of F.specs)$('fit-'+d.key).value=g[d.key];
 dirty=true;
 if(!document.getElementById('learning-fit')?.open)return;
 dirty=false;
 result=F.analyze(D,g,radius);index=result.worst?result.samples.indexOf(result.worst):0;$('fit-position').max=Math.max(0,result.samples.length-1);$('fit-position').value=index;
 $('fit-dimensions').textContent=`Wheel diameter ${(radius*2).toFixed(1)} mm (from Car setup) · Width across wheels ${result.overallWidth.toFixed(1)} mm · Guide side gap ${result.guideSideGap.toFixed(1)} mm per side · Body-to-wheel gap ${result.bodyWheelGap.toFixed(1)} mm per side · Tread-to-lane-edge gap ${result.treadEdgeGap.toFixed(1)} mm per side.`;
 $('fit-summary').textContent=result.worst?`${verdict(result.worst.gap)} · Minimum ${result.worst.gap.toFixed(2)} mm · ${result.worst.hit.part} over ${result.worst.hit.surface.toLowerCase()} at track x = ${(result.worst.hit.x/1000).toFixed(3)} m.`:'No complete vehicle placements available.';
 $('fit-summary').classList.toggle('fit-alert',result.worst?.gap<1);
 const tbody=$('fit-results');tbody.replaceChildren();for(const wb of [85,90,94,100]){const a=wb===g.wheelbase?result:F.analyze(D,{...g,wheelbase:wb},radius),tr=document.createElement('tr');for(const val of [wb+' mm',a.worst?a.worst.gap.toFixed(2)+' mm':'—',a.worst?a.worst.hit.part:'—',a.worst?verdict(a.worst.gap):'No placements']){const td=document.createElement('td');td.textContent=val;tr.append(td);}const td=document.createElement('td'),button=document.createElement('button');button.className='text-button';button.textContent='Use '+wb+' mm';button.onclick=()=>{g={...g,wheelbase:wb};refresh();changed();};td.append(button);tr.append(td);tbody.append(tr);}
 $('fit-range').textContent=result.samples.length?`Scanned ${result.samples.length} poses at 2 mm rear-axle steps. Rear axle range: ${(result.samples[0].rearX/1000).toFixed(3)}–${(result.samples.at(-1).rearX/1000).toFixed(3)} m. Start/end placements without a complete supported vehicle are excluded.`:'No supported range.';draw();
}
function draw(){const p=result?.samples[index];if(!p)return;const canvas=$('fit-canvas'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(w<=40||h<=60)return;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const span=Math.max(220,g.length+70),xmin=p.x-span/2,xmax=p.x+span/2,road=D.points.filter(q=>q[0]>=xmin&&q[0]<=xmax),zs=road.flatMap(q=>[q[1],q[2]]).concat([p.rear[1]-radius,p.rear[1]+radius,p.front[1]-radius,p.front[1]+radius],p.body.flatMap(q=>[q[1],q[1]+14])),zmin=Math.min(...zs),zmax=Math.max(...zs),scale=Math.min((w-40)/span,(h-60)/Math.max(70,zmax-zmin)),X=x=>w/2+(x-p.x)*scale,Y=z=>h/2-(z-(zmin+zmax)/2)*scale;
 const path=(points,color,width=2)=>{ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(X(v[0]),Y(v[1])):ctx.moveTo(X(v[0]),Y(v[1])));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();};
 path(road.map(q=>[q[0],q[1]]),'#b0a181');path(road.map(q=>[q[0],q[2]]),'#86bec9',3);
 const ct=Math.cos(p.angle),st=Math.sin(p.angle),offset=g.clearance-radius,point=(u,n)=>[p.x+u*ct-n*st,p.z+u*st+n*ct];const hull=[point(-g.length/2,offset),point(g.length/2,offset),point(g.length/2,offset+14),point(-g.length/2,offset+14)];ctx.beginPath();hull.forEach((q,i)=>i?ctx.lineTo(X(q[0]),Y(q[1])):ctx.moveTo(X(q[0]),Y(q[1])));ctx.closePath();ctx.fillStyle='#d8f59122';ctx.fill();ctx.strokeStyle='#d8f591';ctx.lineWidth=1.5;ctx.stroke();path(p.body,p.gap<0?'#ff8a7e':'#d8f591',3);
 for(const axle of [p.rear,p.front]){ctx.beginPath();ctx.arc(X(axle[0]),Y(axle[1]),radius*scale,0,Math.PI*2);ctx.fillStyle='#172124';ctx.fill();ctx.strokeStyle='#e1e9e4';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.arc(X(axle[0]),Y(axle[1]),2.5,0,Math.PI*2);ctx.fillStyle='#e1e9e4';ctx.fill();}
 const contact=[p.hit.x,p.hit.z],bottom=point(p.hit.local,offset);path([contact,bottom],'#ff8a7e',2);ctx.beginPath();ctx.arc(X(contact[0]),Y(contact[1]),4,0,Math.PI*2);ctx.fillStyle='#ff8a7e';ctx.fill();ctx.font='11px system-ui';ctx.fillStyle='#bdcecb';ctx.fillText(DerbyLocale.pick('REAR','車尾'),X(p.rear[0])-15,Y(p.rear[1])-radius*scale-10);ctx.fillText(DerbyLocale.pick('FRONT →','車頭 →'),X(p.front[0])-18,Y(p.front[1])-radius*scale-10);
 $('fit-readout').textContent=`Rear axle x ${(p.rearX/1000).toFixed(3)} m · Pitch ${(p.angle*180/Math.PI).toFixed(1)}° · Clearance ${p.gap.toFixed(2)} mm · ${p.hit.part}. ${p.gap<0?'Negative clearance means geometric overlap; this pose is not physically traversable with both wheels supported.':''}`;
}
$('fit-position').oninput=e=>{index=Number(e.target.value);draw();};$('fit-worst').onclick=()=>{index=result.samples.indexOf(result.worst);$('fit-position').value=index;draw();};$('fit-reset').onclick=()=>{g={...F.defaults};refresh();changed();};
window.DerbyFitUI={setProfile(id){const next=DerbyTracks.fit(id);if(next!==D){D=next;refresh();}},get:()=>({...g}),set:raw=>{g=F.validate(raw);refresh();changed();},setRadius:r=>{if(r!==radius){radius=r;refresh();}}};
document.addEventListener('toggle',e=>{
 if(e.target.id==='learning-fit'&&e.target.open&&dirty)refresh();
},true);
window.addEventListener('derby-language',()=>{if(!dirty)draw();});
refresh();new ResizeObserver(()=>{if(dirty)refresh();else draw();}).observe($('fit-canvas'));
})();
