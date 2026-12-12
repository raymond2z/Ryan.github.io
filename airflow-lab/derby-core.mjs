// Fixed geometry and sampling for the matched two-lane experiment.
import {FluidSimulation} from './simulation.mjs?build=derby42a';
import {comparisonPlan,setComparisonShape} from './shape-comparison.mjs?build=airplane-low-tail-20261011';

export const grids={fast:{width:168,height:72},detail:{width:240,height:104}};
export const specs={
  tail:['Rear drop',0,42,3,0,36,'How does a sloping back change the air behind a car?'],
  nose:['Nose height',6,42,3,12,39,'What changes when the front gets taller?'],
  length:['Body length',140,160,2,140,160,'How does the length of the body change the wake?'],
  height:['Body height',25,55,5,30,50,'What happens when the whole body gets taller?'],
  wheel:['Wheel diameter',16,38,2,18,34,'What changes when the wheels get bigger?'],
  axles:['Wheelbase',85,100,5,85,100,'Do the positions of the wheels change the wake?'],
  gap:['Ground clearance',8,20,2,8,18,'How does the space below the body change the airflow?']
};
export const distances=[0.5,1,2];
export const BASE={tail:36,nose:11.25,length:144,height:51.75,wheel:22.5,axles:90,gap:11.25};
export const TARGET=4000, WARMUP=2000, SAMPLE=10, FRAME=100;

export function validModel(variable,model){
  if(variable==='spin')return model==='both';
  return model==='open'||(variable!=='shapes'&&(
    model==='fixed'||model==='roll'||(model==='centre'&&!['wheel','axles'].includes(variable))));
}
function carMask(sim,car,model){
  // The replay's 64-unit profile scaled to a 144 mm sketch. One fixed scale
  // per grid preserves real differences in height, length and wheel size.
  const {tail,nose,length,height,wheel,axles,gap}=car;
  const scale=(sim.width===168?0.7503125:1.1234375)/2.25;
  const road=model==='open'?null:sim.height-Math.round(sim.height*.06);
  const cx=Math.round(sim.width*.3),cy=road?road-.5-33.75*scale:sim.height/2;
  const wheels=road&&model!=='centre'?[-1,1].map(sign=>({
    x:cx+sign*axles/2*scale,y:road-.5-wheel/2*scale,r:wheel/2*scale
  })):[];
  const rims=model==='roll'?new Uint8Array(sim.n):null;
  const bottom=33.75-gap, top=bottom-height,rad=wheel/2;
  const roof=[[-32,bottom-nose],[-29,bottom-nose-13.5],[-17,top+20.25],[-9,top],[6,top],[32,top+tail]];
  // A low roof cannot slope past the base. Keep wheel centres fixed to a common datum.
  for(const p of roof)p[1]=Math.min(bottom-3,Math.max(top,p[1]));
  // A taller nose must not introduce a hollow between the bonnet and roof.
  for(let i=1;i<=3;i++)roof[i][1]=Math.min(roof[i][1],roof[i-1][1]);
  sim.solid.fill(0);
  for(let j=0;j<sim.n;j++){
    const x=(j%sim.width-cx)/scale,y=(Math.floor(j/sim.width)-cy)/scale;
    const u=x*64/length;
    if(model!=='centre'&&(Math.abs(x)-axles/2)**2+(y-33.75+rad)**2<=rad*rad){
      sim.solid[j]=1;
      if(rims)rims[j]=x<0?1:2;
    }
    if(u< -32||u>=32||y>=bottom)continue;
    let k=1;
    while(roof[k][0]<u)k++;
    const [x0,y0]=roof[k-1],[x1,y1]=roof[k];
    if(y>=y0+(y1-y0)*(u-x0)/(x1-x0)){
      sim.solid[j]=1;
      if(rims)rims[j]=0; // Body covers this part of the tyre.
    }
  }
  if(road)return {road,wheels,rims};
  // Common vertical translation for both cars, including the height experiment.
  const up=Math.ceil(-13*2.25*scale),down=Math.floor(15*2.25*scale);
  sim.translateMask(sim.solid.slice(),0,Math.round(-(up+down)/2));
}
// Link midpoint velocity in the car frame, projected along each D2Q9 link.
// y increases downwards. The lowest point of a rolling wheel travels right.
export function wallField({mask,road,wheels,rims},width,speed){
  if(!road)return null;
  const dx=[0,1,0,-1,0,1,-1,-1,1],dy=[0,0,1,0,-1,1,1,-1,-1];
  const n=mask.length,field=new Float64Array(9*n);
  for(let i=width;i<road*width;i++){
    if(mask[i])continue;
    const x=i%width,y=Math.floor(i/width);
    for(let q=1;q<9;q++){
      if(x+dx[q]<0||x+dx[q]>=width)continue;
      const j=i+dy[q]*width+dx[q];
      if(mask[j]===2)field[q*n+i]=speed*dx[q];
      else if(rims?.[j]){
        const w=wheels[rims[j]-1];
        const rx=x+dx[q]/2-w.x,ry=y+dy[q]/2-w.y;
        field[q*n+i]=speed*(dx[q]*ry-dy[q]*rx)/w.r;
      }
    }
  }
  return field;
}
export function geometry({grid,variable,values,pair,model='open'}){
  if(!validModel(variable,model))throw Error('Choose a view that includes this feature.');
  const {width,height}=grids[grid],sim=new FluidSimulation(width,height);
  const preset=variable==='shapes';
  const plan=preset?comparisonPlan({grid:grids[grid],pair,position:{x:width*.3,y:height/2}}):null;
  const lanes=[0,1].map(i=>{
    let surface;
    if(variable==='spin')surface=carMask(sim,BASE,i?'roll':'fixed');
    else if(preset)setComparisonShape(sim,plan,pair[i]);
    else{
      const [,min,max]=specs[variable],value=values[i];
      if(!Number.isFinite(value)||value<min||value>max)throw Error('Choose a value within the slider range.');
      const car={...BASE,[variable]:value};
      if(variable==='height')car.tail=0;
      surface=carMask(sim,car,model);
    }
    const b=sim.obstacleBounds();
    const mask=sim.solid.slice();
    if(surface)mask.fill(2,surface.road*width);
    return {mask,rear:b.maxX,H:b.maxY-b.minY+1,...surface};
  });
  const referenceH=Math.max(...lanes.map(l=>l.H));
  for(const lane of lanes){
    lane.lines=distances.map(d=>lane.rear+Math.round(referenceH*d));
    if(lane.lines.at(-1)>=width-2)throw Error('Leave more room behind the shape.');
  }
  const same=variable!=='spin'&&lanes[0].mask.every((v,i)=>v===lanes[1].mask[i]);
  return {lanes,width,height,referenceH,same};
}

export function createMeter(lane,width,height,speed){
  const totals=()=>({count:0,drag:0,slow:[0,0,0]});
  const all=totals(),segments=[totals(),totals(),totals(),totals()];
  function read(ux,drag,step,uy){
    if(!Number.isFinite(drag))throw Error('Unstable force. Lower the wind and try again.');
    const counts=lane.lines.map(x=>{
      let n=0;
      for(let y=1;y<height-1;y++)if(!lane.mask[x+y*width]&&ux[x+y*width]<.8*speed)n++;
      return n;
    });
    if(step>WARMUP){
      for(const dst of [all,segments[Math.floor((step-WARMUP-1)/500)]]){
        dst.count++;dst.drag+=drag;
        counts.forEach((v,i)=>dst.slow[i]+=v);
      }
    }
    if(step%FRAME)return null;
    // Keep a compact field for replay. Code 140 is the exact threshold.
    const pixels=new Uint8Array(ux.length);
    for(let i=0;i<ux.length;i++){
      const u=ux[i];
      if(!Number.isFinite(u))throw Error('Unstable flow. Lower the wind and try again.');
      pixels[i]=lane.mask[i]?255:u<.8*speed?Math.max(0,Math.min(u<0?59:139,Math.round(60+100*u/speed))):Math.min(254,Math.max(140,Math.round(60+100*u/speed)));
    }
    // Sparse vectors retain both velocity components independently of the
    // heatmap. Keep only the arrow samples, not two extra full fields.
    const samples=[],dx=width/16,dy=height/7;
    if(uy)for(let row=0;row<7;row++)for(let col=0;col<16;col++){
      const x=Math.floor((col+.5)*dx),y=Math.floor((row+.5)*dy),i=y*width+x;
      if(lane.mask[i])continue;
      if(!Number.isFinite(uy[i]))throw Error('Unstable vertical velocity.');
      samples.push(x,y,ux[i]/speed,uy[i]/speed);
    }
    return {step,pixels,counts,drag,vectors:new Float32Array(samples)};
  }
  function finish(){
    if(all.count!==(TARGET-WARMUP)/SAMPLE)throw Error('Incomplete measurement. Run both designs again.');
    return {count:all.count,drag:all.drag/all.count,slow:all.slow.map(v=>v/all.count),blocks:segments.map(s=>s.drag/s.count)};
  }
  return {read,finish};
}
export function compare(a,b){
  const diff=b.drag-a.drag;
  const change=100*diff/Math.max(1e-10,Math.abs(a.drag));
  const steady=a.blocks.every((v,i)=>(b.blocks[i]-v)*diff>0);
  return {change,steady,close:Math.abs(change)<1};
}
