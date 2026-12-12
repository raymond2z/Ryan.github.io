import {geometry,compare,distances,specs,TARGET,FRAME,WARMUP} from './derby-core.mjs?v=41b';
import {COMPARISON_SHAPES} from './shape-comparison.mjs?build=airplane-low-tail-20261011';
import {EXTRA_SHAPES} from './shapes.mjs?build=airplane-low-tail-20261011';

const $=id=>document.getElementById(id);
const vars=$('dVariable'),wind=$('dWind'),grid=$('dGrid'),line=$('dDistance'),time=$('dTime');
const run=$('dRun'),play=$('dPlay'),stop=$('dStop'),status=$('dStatus');
const label=k=>EXTRA_SHAPES[k]?.label||({circle:'Circle',block:'Block',streamlined:'Streamlined',plate:'Flat plate'})[k];
const layers=[0,1].map(i=>{
  const card=document.createElement('article'),letter='AB'[i];
  card.innerHTML=`<div class="d-caption"><b id="dName${i}"></b><span>Wind →</span></div>
    <canvas id="dCanvas${i}" width="960" height="416" role="img"></canvas>
    <div class="d-stat">Slow cells on line <strong id="dCount${i}">—</strong></div>
    <div class="d-slider"><label id="dLabel${i}" for="dInput${i}"></label>
    <input id="dInput${i}" type="range"><output id="dValue${i}" for="dInput${i}"></output>
    <select id="dShape${i}" aria-label="Shape ${letter}" hidden></select></div>`;
  $('dLanes').append(card);
  const shape=$('dShape'+i),control=$('dInput'+i);
  for(const name of COMPARISON_SHAPES)shape.add(new Option(label(name),name));
  control.oninput=preview;shape.onchange=preview;
  return {letter,shape,control,ctx:$('dCanvas'+i).getContext('2d'),field:document.createElement('canvas')};
});
for(const [id,s] of Object.entries(specs))vars.add(new Option(s[0],id));
vars.add(new Option('Preset shapes','shapes'));
let active=false,g,config,names,historyFrames=[],workers=[],timer=null,engine='',busy=false,waiting=false,watchdog;
const palette=[[0,198,66,79],[59,238,107,94],[60,253,154,83],[139,255,219,135],[140,52,124,159],[160,31,96,137],[200,25,178,177],[254,161,248,229],[255,252,253,255]];
const colours=Array.from({length:256},(_,v)=>{
  const k=palette.findIndex(p=>p[0]>=v),b=palette[k],a=palette[Math.max(0,k-1)],f=(v-a[0])/(b[0]-a[0]||1);
  return [1,2,3].map(i=>a[i]+(b[i]-a[i])*f);
});
function arrows(ctx,record,sx,sy){
  const v=record.vectors;
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
  for(let j=0;j<v.length;j+=4){
    const x=(v[j]+.5)*sx,y=(v[j+1]+.5)*sy;
    const u=v[j+2],w=v[j+3],speed=Math.hypot(u,w);
    if(speed<.08)continue;
    const c=u/speed,s=w/speed,len=Math.min(36,8+17*speed);
    const tx=x+c*len/2,ty=y+s*len/2,head=Math.min(7,len*.4);
    ctx.moveTo(x-c*len/2,y-s*len/2);ctx.lineTo(tx,ty);
    ctx.moveTo(tx-head*(c+.6*s),ty-head*(s-.6*c));
    ctx.lineTo(tx,ty);ctx.lineTo(tx-head*(c-.6*s),ty-head*(s+.6*c));
  }
  ctx.strokeStyle='rgba(6,27,42,.53)';ctx.lineWidth=4.4;ctx.stroke();
  ctx.strokeStyle='rgba(246,255,255,.92)';ctx.lineWidth=2;ctx.stroke();ctx.restore();
}
function draw(){
  if(!g)return;
  const ix=+time.value,frame=historyFrames[ix-1],m=+line.value;
  $('dClock').textContent=(ix*FRAME).toLocaleString('en-US')+' / 4,000';
  layers.forEach(({ctx,field},i)=>{
    const lane=g.lanes[i],record=frame?.[i],pix=record?.pixels;
    const w=g.width,h=g.height,can=ctx.canvas,x=lane.lines[m],sx=can.width/w,sy=can.height/h;
    if(field.width!==w||field.height!==h){field.width=w;field.height=h}
    const c=field.getContext('2d'),img=c.createImageData(w,h);
    for(let n=0;n<w*h;n++){
      const rgb=colours[pix?pix[n]:lane.mask[n]?255:160],k=n*4;
      img.data[k]=rgb[0];img.data[k+1]=rgb[1];img.data[k+2]=rgb[2];img.data[k+3]=255;
    }
    c.putImageData(img,0,0);ctx.imageSmoothingEnabled=!!pix;ctx.drawImage(field,0,0,can.width,can.height);
    if(!pix){
      ctx.strokeStyle='#c9f8ff30';ctx.lineWidth=1;ctx.beginPath();
      for(let j=0;j<w;j+=10){ctx.moveTo(j*sx,0);ctx.lineTo(j*sx,can.height)}
      for(let j=0;j<h;j+=10){ctx.moveTo(0,j*sy);ctx.lineTo(can.width,j*sy)}
      ctx.stroke();
    }
    if(record&&$('dArrows').checked)arrows(ctx,record,sx,sy);
    ctx.fillStyle='#fff';
    for(let y=1;y<h-1;y++)if(y%4<2)ctx.fillRect((x+.5)*sx-2,y*sy,4,sy+.6);
    if(pix){
      ctx.fillStyle='#271638';
      for(let y=1;y<h-1;y++)if(pix[x+w*y]<140)ctx.fillRect((x+.5)*sx-4,y*sy,8,sy+.6);
    }
    $('dCount'+i).textContent=record?record.counts[m]:'—';
    can.setAttribute('aria-label',names[i]+(record?' at '+record.step+' steps, '+record.counts[m]+' slow cells':' silhouette preview'));
  });
}
function pause(){clearInterval(timer);timer=null;play.textContent='Replay'}
function controls(){
  for(const el of [vars,wind,grid,...layers.flatMap(l=>[l.control,l.shape])])el.disabled=busy;
  run.disabled=busy||!g||g.same;stop.hidden=!busy;
  play.disabled=time.disabled=busy||!historyFrames.length;
  time.max=historyFrames.length||TARGET/FRAME;
  run.textContent=busy?'Testing…':historyFrames.length?'Run again':'Run both designs';
}
function clear(){
  pause();historyFrames=[];time.value=0;$('dEvidence').hidden=true;
}
const notes=new Map();
let noteKey='';
function preview(){
  if(busy)return;
  clear();
  const variable=vars.value,preset=variable==='shapes';
  config={grid:grid.value,speed:+wind.value,variable,values:layers.map(l=>+l.control.value),pair:layers.map(l=>l.shape.value)};
  names=layers.map(({letter},i)=>{
    const value=config.values[i]+' mm';
    $('dValue'+i).textContent=value;
    const name=letter+' · '+(preset?label(config.pair[i]):variable==='tail'&&!config.values[i]?'Square back':specs[variable][0]+' '+value);
    $('dName'+i).textContent=name;return name;
  });
  noteKey=JSON.stringify([config.grid,config.speed,variable,preset?config.pair:config.values]);
  $('dNote').value=notes.get(noteKey)||'';
  const duplicate=preset&&config.pair[0]===config.pair[1];
  try{
    g=geometry(duplicate?{...config,pair:[config.pair[0],config.pair[0]==='block'?'circle':'block']}:config);
    if(duplicate){g.lanes[1]=g.lanes[0];g.same=true}
    draw();
    status.textContent=g.same?'These outlines are identical on this grid. Change a value or choose a different shape.':
      'Predict which design will leave a shorter dark mark. Then run both designs.';
  }catch(e){g=null;status.textContent=e.message}
  controls();
}
function choose(){
  const preset=vars.value==='shapes',s=specs[vars.value];
  $('dQuestion').textContent=preset?'Which shape leaves a narrower wake?':s[6];
  layers.forEach(({control,shape,letter},i)=>{
    control.hidden=$('dValue'+i).hidden=preset;shape.hidden=!preset;
    const l=$('dLabel'+i);l.htmlFor=preset?shape.id:control.id;l.textContent=letter+' · '+(preset?'Shape':s[0]);
    if(preset)shape.value=i?'streamlined':'block';
    else{control.min=s[1];control.max=s[2];control.step=s[3];control.value=s[i+4]}
  });
  preview();
}
$('dNote').oninput=()=>notes.set(noteKey,$('dNote').value);
function summary(){return historyFrames.at(-1)?.map(f=>f.summary)}
function evidence(){
  if(historyFrames.length!==TARGET/FRAME)return;
  const [a,b]=summary(),m=+line.value,d=compare(a,b);
  $('dRows').innerHTML=[a,b].map((r,i)=>'<tr><th scope="row">'+names[i]+'</th><td>'+r.slow[m].toFixed(2)+'</td><td>'+r.drag.toFixed(4)+'</td></tr>').join('');
  const wake=Math.abs(a.slow[m]-b.slow[m])<.1?'The slow cell counts are very close.':(b.slow[m]<a.slow[m]?'B':'A')+' has fewer slow cells on average at this line.';
  const verdict=d.close?'Mean drag differs by less than 1%. Treat this as a close result.':
    'B has '+Math.abs(d.change).toFixed(1)+'% '+(d.change<0?'less':'more')+' mean model drag than A.';
  $('dFinding').textContent=wake+(d.steady?' Did the design with fewer slow cells also have less drag?':' The drag order changed or tied in the four periods. Try another grid before choosing a design.');
  status.textContent='Test complete. '+verdict+' Replay or move the line to compare the wakes.';
  $('dMethod').textContent='200 readings per design · steps 2,010–4,000 · '+engine+' · '+g.width+' × '+g.height+
    ' · line '+(g.lanes[0].lines[m]-g.lanes[0].rear)+' cells behind each shape. The averages stay fixed during replay. Drag uses relative model units.';
  const max=Math.max(.001,...a.blocks,...b.blocks)*1.12;
  const chart=$('dGraph');
  chart.innerHTML='<path d="M47 6V72H385" fill="none" stroke="#99b4be"/><g fill="#385065" font-size="12"><text x="0" y="13">'+max.toFixed(3)+'</text><text x="27" y="75">0</text>'+
    ['2,500','3,000','3,500','4,000'].map((t,j)=>'<text x="'+(67+99*j)+'" y="91" text-anchor="middle">'+t+'</text>').join('')+'</g>'+
    [a,b].map((r,i)=>'<polyline points="'+r.blocks.map((v,j)=>(67+j*99)+','+(72-66*v/max)).join(' ')+'" fill="none" stroke="'+(i?'#984605':'#007367')+'" stroke-width="3" '+(i?'stroke-dasharray="7 4"':'')+'/>').join('');
  chart.setAttribute('aria-label','Mean drag for four 500-step periods. A '+a.blocks.map(v=>v.toFixed(4)).join(', ')+'. B '+b.blocks.map(v=>v.toFixed(4)).join(', '));
  $('dEvidence').hidden=false;
}
function release(){
  clearTimeout(watchdog);
  for(const w of workers)w.terminate();
  workers=[];busy=waiting=false;controls();
}
function fail(message){
  release();status.textContent=message+' Adjust the design or try again.';
}
function timeout(){
  clearTimeout(watchdog);
  watchdog=setTimeout(()=>fail('The simulation timed out.'),45000);
}
function advance(){
  if(!active||document.hidden){waiting=true;clearTimeout(watchdog);return}
  waiting=false;timeout();
  workers.forEach(w=>w.postMessage({type:'next'}));
}
function resume(){if(busy&&waiting)advance()}
function start(){
  if(busy||!g||g.same)return;
  clear();busy=true;controls();draw();timeout();
  status.textContent='Preparing both designs…';
  let ready=[],pending=[];
  try{
    for(let i=0;i<2;i++){
      const worker=new Worker(new URL('./derby-worker.mjs?v=41b',import.meta.url),{type:'module'});
      workers.push(worker);
      worker.onerror=()=>{if(workers[i]===worker)fail('Could not start the comparison worker.')};
      worker.onmessage=({data})=>{
        if(workers[i]!==worker)return;
        if(data.type==='error'){fail(data.message);return}
        if(data.type==='ready'){
          ready[i]=data;
          if(ready[0]&&ready[1]){
            const wasm=ready.every(r=>r.wasm);
            engine=wasm?'Rust/WASM':'JavaScript';
            status.textContent='Settling the flow · '+engine;
            workers.forEach((w,k)=>w.postMessage({type:'start',engine:wasm?'wasm':'js',lane:g.lanes[k],width:g.width,height:g.height,speed:config.speed}));
          }
          return;
        }
        pending[i]=data.frame;
        if(!pending[0]||!pending[1])return;
        const t=pending[0].step;
        if(t!==pending[1].step||t!==(historyFrames.length+1)*FRAME){fail('The frames did not match.');return}
        historyFrames.push(pending);pending=[];time.value=historyFrames.length;draw();
        if(t===TARGET){
          release();evidence();
        }else{
          if(t===WARMUP)status.textContent='Measuring drag and wake · '+engine;
          advance();
        }
      };
      worker.postMessage({type:'prepare'});
    }
  }catch{fail('This browser could not start the simulation.')}
}
run.onclick=start;
stop.onclick=()=>{release();status.textContent='Stopped early. Only a complete test gives averages.'};
play.onclick=()=>{
  if(timer!==null){pause();return}
  if(+time.value>=historyFrames.length)time.value=0;
  play.textContent='Pause';draw();
  timer=setInterval(()=>{time.value=+time.value+1;draw();if(+time.value>=historyFrames.length)pause()},200);
};
time.oninput=()=>{pause();draw()};
$('dArrows').onchange=draw;
line.onchange=()=>{draw();evidence()};
vars.onchange=choose;grid.onchange=wind.onchange=preview;
$('dReset').onclick=()=>{
  release();$('dArrows').checked=true;vars.value='tail';wind.value='0.085';grid.value='fast';line.value='1';choose();
};
$('dSave').onclick=()=>{
  const results=summary();
  const lines=['Airflow Lab — Derby comparison',names.join(' / '),status.textContent,$('dFinding').textContent,$('dMethod').textContent,
    'Wind '+config.speed+' · viscosity 0.025 · angle 0° · '+distances[+line.value]+' × reference height',
    'Slow cells have horizontal velocity below 80% of the inlet speed. Each column is measured from the trailing edge.',
    'Stationary 2D silhouettes in open air. These model forces cannot predict a race time.',
    ...results.map((r,i)=>names[i]+' | mean drag '+r.drag.toFixed(6)+' | mean slow cells at 0.5, 1, 2 heights '+r.slow.map(v=>v.toFixed(2)).join(', ')+' | drag per 500 steps '+r.blocks.map(v=>v.toFixed(6)).join(', ')),
    'My observation', $('dNote').value,'','Replay samples (every 100 steps)','Step\tA drag\tB drag\tA slow cells\tB slow cells',
    ...historyFrames.map(([a,b])=>[a.step,a.drag.toFixed(6),b.drag.toFixed(6),a.counts[+line.value],b.counts[+line.value]].join('\t'))];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  a.download='Airflow-'+config.variable+'-'+config.grid+'.txt';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
};
function switchView(){
  const open=location.hash==='#derby';
  if(open===active)return;
  if(!window.dispatchEvent(new CustomEvent('airflow-activity',{detail:open?'derby':'explore',cancelable:true}))){
    history.replaceState(null,'','#explore');return;
  }
  active=open;
  $('tunnelPanel').hidden=active;$('derbyPanel').hidden=!active;
  $(open?'exploreLink':'derbyLink').removeAttribute('aria-current');
  $(open?'derbyLink':'exploreLink').setAttribute('aria-current','page');
  if(open){if(!g)choose();resume()}else pause();
  window.scrollTo(0,0);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else resume()});
window.addEventListener('hashchange',switchView);
window.addEventListener('pagehide',()=>{pause();if(busy){release();status.textContent='Test interrupted. Run both designs again.'}});
$('labViews').hidden=false;switchView();
