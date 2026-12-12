// A streakline joins tracers emitted from the same inlet at different times.
// Samples from one solver interval are held constant for the RK2 substeps.
// Tracers are passive and never write back to the solver.
export function createSmoke(lane,width,height,interval){
  const {mask,road}=lane;
  const bottom=road||height-1;
  const rows=road?[.18,.34,.48,.57,.63,.70,.77,.84,.91,.975]:[.12,.24,.32,.4,.47,.54,.61,.68,.76,.88];
  const streams=rows.map(f=>({y:f*(bottom-1),points:[]}));
  const clear=(x,y)=>x>=0&&x<width-1&&y>=0&&y<bottom-.5&&!mask[Math.round(x)+Math.round(y)*width];
  function sample(a,x,y){
    const ix=Math.floor(x),iy=Math.floor(y),i=iy*width+ix;
    const u=x-ix,v=y-iy;
    return (a[i]*(1-u)+a[i+1]*u)*(1-v)+(a[i+width]*(1-u)+a[i+width+1]*u)*v;
  }
  function move(p,ux,uy){
    let {x,y}=p;
    for(let dt=interval;dt>0;dt-=2){
      const t=Math.min(2,dt),mx=x+.5*t*sample(ux,x,y),my=y+.5*t*sample(uy,x,y);
      if(!clear(mx,my))return false;
      x+=t*sample(ux,mx,my);y+=t*sample(uy,mx,my);
      if(!clear(x,y))return false;
    }
    p.x=x;p.y=y;return true;
  }
  // End the stroke at emission gaps, stretches or obstacles. Never connect
  // two sides of the body when neighbouring particles diverge.
  function connected(a,b){
    if(!a||b.id!==a.id+1)return false;
    const dx=b.x-a.x,dy=b.y-a.y;
    if(dx*dx+dy*dy>9)return false;
    for(let f=.125;f<1;f+=.125)if(!clear(a.x+f*dx,a.y+f*dy))return false;
    return true;
  }
  let id=0;
  return function advance(ux,uy,save){
    const data=save?[]:null;
    for(const line of streams){
      const pts=line.points;
      let n=0,prev;
      for(const p of pts){
        if(!move(p,ux,uy))continue;
        pts[n++]=p;
        if(save)data.push(p.x,p.y,connected(prev,p)?1:0);
        prev=p;
      }
      pts.length=n;
      const source={x:1,y:line.y,id};
      pts.push(source);
      if(save)data.push(source.x,source.y,connected(prev,source)?1:0);
    }
    id++;
    return save?new Float32Array(data):null;
  };
}
