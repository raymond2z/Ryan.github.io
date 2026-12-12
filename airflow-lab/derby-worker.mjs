import {FluidSimulation} from './simulation.mjs?build=airplane-low-tail-20261011';
import {loadRustWasm} from './wasm-engine.mjs';
import {createMeter,TARGET,SAMPLE,FRAME} from './derby-core.mjs?v=41b';

// One independent worker per design. The UI releases the next pair of frames
// together so neither lane can get ahead, even when a device is busy.
let wasm,handle,advance,meter,step=0;
function init({engine,width,height,speed,lane}){
  const viscosity=.025;
  meter=createMeter(lane,width,height,speed);
  if(engine==='wasm'){
    handle=wasm.solver_create(width,height,speed,viscosity);
    if(!handle)throw Error('Could not allocate the flow grid.');
    new Uint8Array(wasm.memory.buffer,wasm.solver_solid_ptr(handle),width*height).set(lane.mask);
    if(wasm.solver_reset(handle)!==1)throw Error('Could not prepare this design.');
    const ux=new Float64Array(wasm.memory.buffer,wasm.solver_ux_ptr(handle),width*height);
    const uy=new Float64Array(wasm.memory.buffer,wasm.solver_uy_ptr(handle),width*height);
    advance=()=>{
      if(wasm.solver_step_many(handle,SAMPLE)!==SAMPLE)throw Error('Flow became unstable. Lower the wind.');
      return meter.read(ux,wasm.solver_force_x(handle),step,uy);
    };
  }else{
    const sim=new FluidSimulation(width,height);
    sim.speed=speed;sim.viscosity=viscosity;sim.solid.set(lane.mask);sim.reset();
    advance=()=>{
      for(let n=0;n<SAMPLE;n++)sim.step();
      return meter.read(sim.ux,sim.forceX,step,sim.uy);
    };
  }
}
self.onmessage=async({data})=>{
  try{
    if(data.type==='prepare'){
      try{wasm=await loadRustWasm()}catch{wasm=null}
      postMessage({type:'ready',wasm:!!wasm});return;
    }
    if(data.type==='start')init(data);
    if(step>=TARGET)return;
    let frame;
    for(let s=0;s<FRAME;s+=SAMPLE){step+=SAMPLE;frame=advance()}
    if(step===TARGET){
      frame.summary=meter.finish();
      if(handle)wasm.solver_free(handle);
    }
    postMessage({type:'frame',frame},[frame.pixels.buffer,frame.vectors.buffer]);
  }catch(error){postMessage({type:'error',message:error.message})}
};
