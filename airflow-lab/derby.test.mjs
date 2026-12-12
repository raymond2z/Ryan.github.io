import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {geometry,specs,grids,createMeter,compare,distances} from './derby-core.mjs';
import {COMPARISON_SHAPES} from './shape-comparison.mjs';

for(const grid of Object.keys(grids))test(grid+' car and preset masks fit with all three measuring lines',()=>{
  function check(g){
    for(const lane of g.lanes){
      assert.ok(lane.lines[2]<g.width-2);
      assert.ok(lane.lines[0]>lane.rear);
      assert.equal(lane.lines[1]-lane.rear,g.referenceH);
      assert.ok(lane.mask.some(Boolean));
      for(let j=0;j<lane.mask.length;j++)if(lane.mask[j]){
        assert.ok(j%g.width>7&&j%g.width<g.width-8&&j>=g.width*8&&j<g.width*(g.height-8));
      }
    }
  }
  for(const [variable,spec] of Object.entries(specs)){
    const g=geometry({grid,variable,values:spec.slice(4,6)});
    assert.equal(g.same,false);check(g);
    check(geometry({grid,variable,values:spec.slice(1,3)}));
  }
  for(const shape of COMPARISON_SHAPES){
    const g=geometry({grid,variable:'shapes',pair:[shape,shape==='block'?'circle':'block']});
    check(g);assert.ok(Math.abs(g.lanes[0].H-g.lanes[1].H)<=1);
  }
  assert.equal(geometry({grid,variable:'tail',values:[3,3]}).same,true);
});
test('warmup excluded, signs and threshold preserved, line positions independent',()=>{
  const g=geometry({grid:'fast',variable:'tail',values:[0,36]});
  const l=g.lanes[0],m=createMeter(l,g.width,g.height,.1);
  const u=new Float64Array(l.mask.length).fill(.1);
  distances.forEach((v,i)=>{for(let y=1;y<=i+1;y++)u[l.lines[i]+y*g.width]=-.01});
  u[l.lines[0]+5*g.width]=.1*.8;
  assert.throws(()=>m.finish());
  for(let t=10;t<=4000;t+=10){
    const f=m.read(u,t<=2000?100:2,t);
    if(f){assert.deepEqual(f.counts,[1,2,3]);assert.equal(f.pixels[l.lines[0]+g.width]<140,true);assert.equal(f.pixels[l.lines[0]+5*g.width],140)}
  }
  assert.deepEqual(m.finish(),{count:200,drag:2,slow:[1,2,3],blocks:[2,2,2,2]});
  assert.equal(compare(m.finish(),{drag:1.9,blocks:[1,1,1,2.1]}).steady,false);
  assert.equal(compare(m.finish(),{drag:1.99,blocks:[1.99,1.99,1.99,1.99]}).close,true);
});
function run(g,index,fallback=false,stop=4000){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./derby-harness.mjs',import.meta.url),{workerData:{fallback}});
    let last=0;
    worker.on('error',reject);
    worker.on('message',data=>{
      try{
        if(data.type==='ready'){
          assert.equal(data.wasm,!fallback);
          worker.postMessage({type:'start',engine:fallback?'js':'wasm',width:g.width,height:g.height,lane:g.lanes[index],speed:.085});return;
        }
        assert.equal(data.type,'frame',data.message);
        const f=data.frame;
        assert.ok(f.vectors instanceof Float32Array&&f.vectors.length>0&&f.vectors.length%4===0);
        for(let i=0;i<f.vectors.length;i+=4){
          const [x,y,u,v]=f.vectors.subarray(i,i+4);
          const j=x+y*g.width;
          assert.equal(g.lanes[index].mask[j],0);
          assert.ok(Number.isFinite(u)&&Number.isFinite(v));
          assert.equal(u<0,f.pixels[j]<60);
        }
        assert.equal(f.step,last+100);last=f.step;
        g.lanes[index].lines.forEach((x,i)=>{
          let n=0;for(let y=1;y<g.height-1;y++)if(f.pixels[x+y*g.width]<140)n++;
          assert.equal(n,f.counts[i]);
        });
        if(last===stop){worker.terminate();resolve(f);return}
        worker.postMessage({type:'next'});
      }catch(e){worker.terminate();reject(e)}
    });
    worker.postMessage({type:'prepare'});
  });
}
for(const grid of ['fast','detail'])test('reproduce '+grid+' Derby replay through real Rust worker',async()=>{
  const g=geometry({grid,variable:'tail',values:[0,36]});
  const [a,b]=await Promise.all([run(g,0),run(g,1)]);
  const d=compare(a.summary,b.summary);
  assert.ok(Math.abs(d.change+(grid==='fast'?7.832:6.761))<.02);
  assert.equal(a.summary.count,200);
  assert.equal(b.summary.count,200);
  assert.equal(b.summary.slow[1].toFixed(2),grid==='fast'?'23.17':'31.32');
});
test('fallback JS and WASM agree on first frame',async()=>{
  const g=geometry({grid:'fast',variable:'shapes',pair:['circle','streamlined']});
  const [a,b]=await Promise.all([run(g,0,true,100),run(g,0,false,100)]);
  assert.deepEqual(a.counts,b.counts);assert.ok(Math.abs(a.drag-b.drag)<1e-8);
});

test('raising the nose never cuts a hollow in the bonnet',()=>{
  for(const grid of Object.keys(grids)){
    const g=geometry({grid,variable:'nose',values:[39,42]});
    for(const lane of g.lanes){
      let edge=g.height;
      for(let x=0;x<Math.round(g.width*.3);x++){
        let y=0;while(y<g.height&&!lane.mask[x+y*g.width])y++;
        assert.ok(y<=edge);edge=y;
      }
    }
  }
});

import {wallField} from './derby-core.mjs';
import {createSmoke} from './derby-smoke.mjs';
import {FluidSimulation} from './simulation.mjs?build=derby42a';
test('moving road preserves matched uniform flow and contributes no force or wake',()=>{
  const width=48,height=28,road=25,speed=.085;
  const sim=new FluidSimulation(width,height);
  sim.speed=speed;sim.solid.fill(0);sim.solid.fill(2,width*road);
  const lane={mask:sim.solid,road,lines:[8,15,23]};
  sim.wall=wallField(lane,width,speed);sim.reset();
  for(let i=0;i<100;i++)sim.step();
  assert.equal(sim.forceX,0);assert.equal(sim.forceY,0);
  assert.ok(sim.ux.slice(0,width*road).every(u=>Math.abs(u-speed)<1e-11));
  const frame=createMeter(lane,width,height,speed).read(sim.ux,0,100,sim.uy);
  assert.deepEqual(frame.counts,[0,0,0]);
});
test('road never changes the rear datum, and centre slice clears a path under the body',()=>{
  for(const grid of Object.keys(grids))for(const [variable,s] of Object.entries(specs)){
    const config={grid,variable,values:s.slice(1,3)};
    const rolling=geometry({...config,model:'roll'}),fixed=geometry({...config,model:'fixed'});
    const {width,height}=rolling;
    rolling.lanes.forEach((lane,i)=>{
      const {road,mask}=lane;
      assert.deepEqual(mask,fixed.lanes[i].mask);
      assert.ok(mask.slice(road*width).every(v=>v===2));
      assert.ok(mask.slice((road-1)*width,road*width).includes(1));
      assert.ok(lane.lines[2]<width-2);
      const wall=wallField(lane,width,.085);
      assert.equal(wall[5*width*height+(road-1)*width+2],.085);
      assert.ok(wall.slice(0,width*height*5).some(v=>v>0));
      assert.ok(wall.slice(0,width*height*5).some(v=>v<0));
    });
    if(['wheel','axles'].includes(variable))assert.throws(()=>geometry({...config,model:'centre'}));
    else for(const lane of geometry({...config,model:'centre'}).lanes){
      assert.ok(lane.mask.slice((lane.road-2)*width,lane.road*width).every(v=>v===0));
    }
  }
});
test('rolling wheels affect the solver and JS agrees with Rust',async()=>{
  const c={grid:'fast',variable:'wheel',values:[18,34]};
  const g=geometry({...c,model:'roll'}),fixed=geometry({...c,model:'fixed'});
  const [a,b,f]=await Promise.all([run(g,0,false,100),run(g,0,true,100),run(fixed,0,false,100)]);
  assert.ok(Math.abs(a.drag-b.drag)<1e-8);
  assert.ok(Math.abs(a.drag-f.drag)>1e-5);
  assert.deepEqual(a.pixels,b.pixels);
  assert.deepEqual(a.trails,b.trails);
});
test('smoke moves with the air and stops at a barrier',()=>{
  const width=48,height=28,n=width*height,mask=new Uint8Array(n);
  const u=new Float64Array(n).fill(.1),v=new Float64Array(n);
  for(let y=0;y<height;y++)mask[9+y*width]=1;
  const smoke=createSmoke({mask},width,height,10);
  let data;
  for(let t=0;t<20;t++)data=smoke(u,v,true);
  assert.ok(data.length>60);
  for(let i=0;i<data.length;i+=3){
    assert.ok(data[i]<8.5&&data[i]>=1);
    if(data[i+2])assert.ok(Math.abs(data[i]-data[i-3]+1)<1e-5);
  }
  assert.ok(u.every(x=>x===.1)&&v.every(y=>y===0));
});
test('wheel rotation compares the same car with distinct surface velocities',()=>{
  const {lanes,width,same}=geometry({variable:'spin',model:'both',grid:'fast'});
  assert.equal(same,false);
  assert.deepEqual(lanes[0].mask,lanes[1].mask);
  assert.deepEqual(lanes[0].lines,lanes[1].lines);
  const [a,b]=lanes.map(l=>wallField(l,width,.085));
  assert.ok(a.some((v,i)=>v!==b[i]));
});
