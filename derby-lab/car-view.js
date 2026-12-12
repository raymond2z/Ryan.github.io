(function(root){
'use strict';
const {pick}=root.DerbyLocale;
const TAU=Math.PI*2;
const palettes={
  A:['#9feaff','#38b9de','#12607e','#1c4157'],
  B:['#ecffb9','#bded61','#628b28','#314b24']
};
const ink='#0c1921',sand='#dcb88a',blue='#84caff',red='#ff745c',gold='#ffcf62';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function surface(canvas) {
  const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(root.devicePixelRatio||1,2);
  if(w<10||h<10)return null;
  if(canvas.width!==Math.round(w*k)||canvas.height!==Math.round(h*k)){
    canvas.width=Math.round(w*k);canvas.height=Math.round(h*k);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(k,0,0,k,0,0);ctx.clearRect(0,0,w,h);
  return {ctx,w,h};
}
function line(ctx,pts,color,width=1) {
  ctx.beginPath();
  for(const [x,y] of pts)ctx.lineTo(x,y);
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
}
function polygon(ctx,pts,color){
  ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function dot(ctx,x,y,r,fill,border,width=1){
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=fill;ctx.fill();
  if(border){ctx.lineWidth=width;ctx.strokeStyle=border;ctx.stroke();}
}
function gradient(ctx,y0,y1,colors) {
  const g=ctx.createLinearGradient(0,y0,0,y1);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}
function caption(ctx,txt,x,y,color='#e2eef1',align='left',size=12) {
  ctx.font='600 '+size+'px system-ui, sans-serif';ctx.textAlign=align;
  ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeText(txt,x,y);
  ctx.fillStyle=color;ctx.fillText(txt,x,y);
}
function arrow(ctx,x,y,dx,dy,color) {
  const len=Math.hypot(dx,dy);
  if(len<2)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
  const tip=Math.min(8,len*.48);
  line(ctx,[[0,0],[len-tip*.75,0]],ink,4.5);
  line(ctx,[[0,0],[len-tip*.75,0]],color,2.5);
  polygon(ctx,[[len,0],[len-tip,tip*.58],[len-tip,-tip*.58]],color);
  ctx.restore();
}
function wheel(ctx,x,y,r,phase,on,color) {
  ctx.save();ctx.translate(x,y);
  dot(ctx,0,0,r,'#071014',on?'#96acb2':'#ffa15a',on?1.3:2.8);
  dot(ctx,0,0,r*.89,gradient(ctx,-r,r,['#40505b','#192933','#0b171e']));
  dot(ctx,0,0,r*.72,'#101b22','#8fa2ac',1.3);
  ctx.rotate(phase);
  for(let i=0;i<6;i++){
    polygon(ctx,[[r*.15,-r*.105],[r*.64,-r*.18],[r*.7,-r*.03],[r*.2,r*.075]],i?'#748a95':color);
    ctx.rotate(TAU/6);
  }
  dot(ctx,0,0,r*.26,'#d6e0e3','#233640',1.6);dot(ctx,0,0,r*.12,'#41545d');
  line(ctx,[[r*.75,0],[r*.96,0]],color,Math.max(1.6,r*.09));
  ctx.restore();
}
// The flat underside and 14 mm height match the solver's body. Colour
// bands, axle mounts and rounded upper edges are purely visual.
function body(ctx,run,s,zoom,x,y,lane) {
  const [light,paint,dark,shade]=palettes[lane];
  const l=run.g.length*.0005*zoom,hh=.014*zoom,wb=run.g.wheelbase*.0005*zoom;
  const bottom=(run.p.radius-run.g.clearance)*.001*zoom,top=bottom-hh;
  ctx.save();ctx.translate(x,y);ctx.rotate(-s.angle);
  if(bottom<0||top>0)for(const u of [-wb,wb])line(ctx,[[u,0],[u,(top+bottom)/2]],'#687c85',Math.max(1,zoom*.004));
  ctx.save();
  ctx.beginPath();ctx.moveTo(-l,bottom);ctx.lineTo(-l,top+hh*.3);
  ctx.quadraticCurveTo(-l,top,-l+hh*.4,top);ctx.lineTo(l-hh*.86,top);
  ctx.lineTo(l,top+hh*.48);ctx.lineTo(l,bottom);ctx.closePath();
  ctx.fillStyle=gradient(ctx,top,bottom,[light,paint,paint,dark]);ctx.fill();
  ctx.clip();
  ctx.fillStyle=shade;ctx.fillRect(-l,bottom-hh*.22,2*l,hh*.22);
  for(const u of [-.23,-.035])polygon(ctx,[[u*l,top],[(u+.11)*l,top],[(u-.01)*l,bottom],[(u-.12)*l,bottom]],shade);
  line(ctx,[[-l,top+.09*hh],[l,top+.09*hh]],'#ffffff9e',Math.max(1,hh*.07));
  ctx.fillStyle='#ff725d';ctx.fillRect(-l,top+hh*.28,hh*.22,.34*hh);
  ctx.fillStyle='#fff7cf';ctx.fillRect(l-.32*hh,top+hh*.48,hh*.32,.18*hh);
  ctx.restore();
  line(ctx,[[-l,bottom],[l,bottom]],light,1.6);
  ctx.restore();
}
function deck(ctx,points,X,Y,w,h,guide,lens) {
  const pts=[];
  let lo=0,hi=points.length-1;
  while(lo+1<hi){const i=(lo+hi)>>1;if(X(points[i][0])<0)lo=i;else hi=i;}
  for(let i=lo;i<points.length;i++){
    const [x,z]=points[i];pts.push([X(x),Y(z)]);if(X(x)>w)break;
  }
  if(pts.length<2)return;
  if(!guide){
    polygon(ctx,[...pts,[pts.at(-1)[0],h],[pts[0][0],h]],gradient(ctx,0,h,['#675641','#55483a','#262b2e']));
    for(const dy of [5,9,20])line(ctx,pts.map(([x,y])=>[x,y+dy]),'#bc94642e',1.2);
    for(let i=0;!lens && i<pts.length;i+=1) {
      const p=pts[i],mod=Math.round(points[lo+i][0]*1000);
      if(mod%25===0 && points[lo+i][0]-points[Math.max(0,lo+i-1)][0]>.0004)
        line(ctx,[[p[0],p[1]+2],[p[0],p[1]+8]],'#ddbc877d');
    }
  }else polygon(ctx,[...pts,[pts.at(-1)[0],h],[pts[0][0],h]],'#4d9eda18');
  line(ctx,pts,guide?blue:sand,guide?1.8:2.4);
}
function scene(canvas,run,s,{lane='B',lens=false,forces=false,compact=false}={}) {
  const surfaceInfo=surface(canvas);
  if(!surfaceInfo)return;
  const {ctx,w,h}=surfaceInfo;
  const event=run.collision||run.closestApproach;
  const onMark=event && Math.abs(s.t-event.t)<1e-10;
  const point=lens?root.DerbyReplay.gapAt(run,s):onMark?event:null;
  lens=lens&&!!point;
  const r=run.p.radius/1000,wb=run.g.wheelbase/2000,ca=Math.cos(s.angle),sa=Math.sin(s.angle);
  const footer=compact?0:26;
  const extent=Math.max(run.g.length/2000,wb+r);
  const bodyReach=Math.max(Math.abs(run.g.clearance*.001-r),Math.abs(run.g.clearance*.001-r+.014));
  const vertical=Math.max(wb*Math.abs(sa)+r,run.g.length*.0005*Math.abs(sa)+bodyReach*Math.abs(ca),Math.abs(s.cz-s.z));
  const baseZoom=Math.min(w/(2*extent+.045),(h-footer-(compact?10:22))/Math.max(.085,2*vertical+.012));
  const zoom=lens?Math.min(w/.038,(h-footer-12)/Math.max(.021,Math.abs(point.gap)*2+.008)):baseZoom;
  const X=x=>w*.5+(x-(lens?point.x:s.x))*zoom;
  const Y=z=>(h-footer)*(lens ? .58 : .52)-(z-(lens?point.z:s.z))*zoom;
  ctx.save();
  ctx.fillStyle=gradient(ctx,0,h,['#142833','#10222b','#0c1b21']);ctx.fillRect(0,0,w,h);
  const spacing=(lens ? .005 : .025)*zoom;
  for(let px=X(0)%spacing;px<w;px+=spacing)line(ctx,[[px,0],[px,h]],'#91c7cf12');
  for(let py=Y(0)%spacing;py<h;py+=spacing)line(ctx,[[0,py],[w,py]],'#91c7cf12');
  deck(ctx,run.profiles.points,X,Y,w,h,false,lens);
  deck(ctx,run.profiles.guide,X,Y,w,h,true,lens);
  const axles=[-wb,wb].map((u,j)=>({x:X(s.x+u*ca),y:Y(s.z+u*sa),key:j?'front':'rear'}));
  if(!lens)for(const {x,y,key} of axles)if(s[key]){
    ctx.save();ctx.translate(x,y);ctx.rotate(-s.angle);
    ctx.beginPath();ctx.ellipse(0,r*zoom,r*zoom*.9,3,0,0,TAU);ctx.fillStyle='#0009';ctx.fill();ctx.restore();
  }
  body(ctx,run,s,zoom,X(s.x),Y(s.z),lane);
  if(!lens){
    for(const {x,y,key} of axles)wheel(ctx,x,y,r*zoom,s[key+'Phase']||0,s[key],palettes[lane][0]);
    const cx=X(s.cx),cy=Y(s.cz);
    if(forces) {
      const weight=run.p.mass*.00981;
      const unit=Math.min(37,(h-footer)*.21);
      arrow(ctx,cx,cy,0,Math.min(unit,h-footer-cy-6),gold);
      for(const {x,y,key} of axles){
        const load=s[key+'Load'];
        if(!s[key]||!(load>0))continue;
        const nx=s[key+'Nx'],nz=s[key+'Nz'],len=Math.min(unit*1.7,unit*load/weight);
        arrow(ctx,x-nx*r*zoom,y+nz*r*zoom,nx*len,-nz*len,blue);
      }
      if(s.v>.001){
        const len=Math.min(w*.19,unit*2,s.v*unit*.63);
        arrow(ctx,cx,cy,s.vx/s.v*len,-s.vz/s.v*len,'#aafa84');
      }
    }
    dot(ctx,cx,cy,5,gold,ink,1.7);
    if(!compact){
      const ty=clamp(Math.min(cy-18,axles[0].y-r*zoom-12,axles[1].y-r*zoom-12),16,h-footer-12);
      line(ctx,[[cx,cy-5],[cx,ty+5]],gold,1);
      caption(ctx,pick('CG','重心'),cx,ty,gold,'center',11);
      caption(ctx,pick('NOSE →','車頭 →'),w-12,18,palettes[lane][0],'right',11);
    }
  }
  if(point){
    const x=X(point.x),y=Y(point.z),dx=-sa*point.gap*zoom,dy=-ca*point.gap*zoom;
    const color=point.gap<=0?red:blue;
    line(ctx,[[x,y],[x+dx,y+dy]],color,2);
    if(lens) {
      line(ctx,[[x-10*ca,y+10*sa],[x+10*ca,y-10*sa]],color,2);
      line(ctx,[[x+dx-10*ca,y+dy+10*sa],[x+dx+10*ca,y+dy-10*sa]],'#fff',2);
      const length=zoom*.005;
      line(ctx,[[14,19],[14,24],[14+length,24],[14+length,19]],'#e8f5f5',1.5);
      caption(ctx,'5 mm',14,15,'#fff','left',11);
      if(!compact)caption(ctx,pick('Body section','車底剖面'),w-12,18,'#fff','right',12);
    }
    dot(ctx,x,y,lens?3:5,color,'#fff',1.4);
  }
  if(w>535 && w/2-extent*zoom>110 && !compact && !lens){
    // Keep numbers away from the moving car on wide classroom screens.
    const mid=(h-footer)*.5;
    caption(ctx,pick('SPEED','速度'),23,mid-19,'#9eb8c5','left',12);
    caption(ctx,s.v.toFixed(2),22,mid+11,'#e2f8ff','left',26);
    caption(ctx,'m/s',23,mid+30,'#9eb8c5','left',12);
    caption(ctx,pick('PITCH','俯仰角'),w-24,mid-19,'#9eb8c5','right',12);
    caption(ctx,(s.angle*180/Math.PI).toFixed(1)+'°',w-23,mid+11,'#e2f8ff','right',24);
    const x=w-47;
    line(ctx,[[x-22,mid+27],[x+22,mid+27]],'#7395a7',1);
    line(ctx,[[x-18*ca,mid+27+18*sa],[x+18*ca,mid+27-18*sa]],palettes[lane][0],2.4);
  }
  if(!compact){
    ctx.fillStyle='#0b171edb';ctx.fillRect(0,h-footer,w,footer);
    const label=run.status==='preview'?pick('Clearance ','離地 ')+run.g.clearance+' mm':
      (s.gap<0?pick('Overlap ','重疊 '):pick('Gap ','間隙 '))+Math.abs(s.gap*1000).toFixed(2)+' mm';
    caption(ctx,label,12,h-8,s.gap<0?red:'#e3f0ef');
    caption(ctx,pick('━ Guide','━ 導軌'),w-12,h-8,blue,'right');
    if(w>=285)caption(ctx,pick('━ Road','━ 路面'),w-90,h-8,sand,'right');
  }
  ctx.restore();
}
// Two aligned course strips. Vertical scale is schematic and shared when
// profiles match. Progress and the highlighted locations use world x.
function course(canvas,runs,frames) {
  const info=surface(canvas);if(!info)return;
  const {ctx,w,h}=info;
  ctx.save();
  for(let i=0;i<2;i++){
    const run=runs[i],s=frames[i].sample,road=run.profiles.points;
    const color=palettes[i?'B':'A'][0],y0=h*.5*i,top=y0+13,height=h*.5-25;
    const X=x=>37+(w-55)*(x-road[0][0])/(road.at(-1)[0]-road[0][0]);
    const Y=z=>top+(road[0][1]-z)*height/(road[0][1]-road.at(-1)[1]||1);
    const pts=[];
    for(const [x,z] of road)if(!pts.length||X(x)-pts.at(-1)[0]>.85)pts.push([X(x),Y(z)]);
    caption(ctx,i?'B':'A',15,y0+h*.25+5,color,'center',15);
    for(const f of [0,.25,.5,.75,1]){
      const x=37+(w-55)*f;
      line(ctx,[[x,y0+6],[x,y0+h*.5-6]],'#47718065');
    }
    line(ctx,pts,'#55707b',3);
    const progress=pts.filter(p=>p[0]<=X(s.x));
    if(progress.length)line(ctx,progress,color,3);
    const event=run.collision||run.closestApproach;
    if(event)dot(ctx,X(event.x),Y(event.z),4,run.collision?red:blue,ink);
    dot(ctx,X(s.x),Y(s.z),6,color,'#fff',1.5);
  }
  ctx.restore();
}
root.DerbyCarView={scene,course};
})(window);
