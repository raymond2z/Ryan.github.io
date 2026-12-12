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
