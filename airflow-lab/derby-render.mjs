// The overlay (meter, tracers and wheel markers) stays separate so a toggle
// or a move of the measuring line does not upload the same field twice.
const stops=[[0,198,66,79],[59,238,107,94],[60,253,154,83],[139,255,219,135],[140,52,124,159],[160,31,96,137],[200,25,178,177],[254,161,248,229],[255,252,253,255]];
const palette=new Uint8ClampedArray(256*4);
for(let v=0;v<256;v++){
  const k=stops.findIndex(p=>p[0]>=v),b=stops[k],a=stops[Math.max(0,k-1)],f=(v-a[0])/(b[0]-a[0]||1);
  for(let j=0;j<3;j++)palette[4*v+j]=a[j+1]+(b[j+1]-a[j+1])*f;
  palette[4*v+3]=255;
}

function gpu(gl){
  const program=gl.createProgram();
  function attach(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);gl.attachShader(program,s);gl.deleteShader(s);
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
    void main(){
      vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(p*2.0-1.0,0,1);
    }`);
  attach(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform highp usampler2D field;
    uniform sampler2D colours;
    out vec4 result;
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      p.y=textureSize(field,0).y-1-p.y;
      int code=int(texelFetch(field,p,0).r);
      result=texelFetch(colours,ivec2(code,0),0);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Shader unavailable');
  gl.useProgram(program);
  function bind(unit,name){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.uniform1i(gl.getUniformLocation(program,name),unit);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  }
  bind(1,'colours');
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,256,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(palette.buffer));
  bind(0,'field');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  let size=0;
  return (codes,w,h)=>{
    gl.viewport(0,0,w,h);
    if(size!==w*h){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8UI,w,h,0,gl.RED_INTEGER,gl.UNSIGNED_BYTE,null);
      size=w*h;
    }
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RED_INTEGER,gl.UNSIGNED_BYTE,codes);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Renderer unavailable');
  };
}
export function createField(canvas){
  let paint,last,renderer;
  function fallback(){
    if(renderer==='Canvas')return;
    if(renderer==='WebGL2'){
      const fresh=canvas.cloneNode(false);
      canvas.replaceWith(fresh);canvas=fresh;
    }
    renderer='Canvas';
    const ctx=canvas.getContext('2d');
    paint=(codes,w,h)=>{
      const img=ctx.createImageData(w,h);
      const pixels=new Uint32Array(img.data.buffer),lookup=new Uint32Array(palette.buffer);
      for(let i=0;i<codes.length;i++)pixels[i]=lookup[codes[i]];
      ctx.putImageData(img,0,0);
    };
  }
  function show(codes){
    try{paint(codes,canvas.width,canvas.height)}
    catch{fallback();paint(codes,canvas.width,canvas.height)}
  }
  function init(){
    try{
      const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,failIfMajorPerformanceCaveat:true});
      if(!gl)throw Error('No WebGL2');
      renderer='WebGL2';
      paint=gpu(gl);
      canvas.addEventListener('webglcontextlost',()=>{
        if(renderer==='WebGL2'){fallback();if(last)show(last.codes)}
      });
    }catch{fallback()}
  }
  return (lane,pix,w,h)=>{
    if(!paint)init();
    if(last?.source!==(pix||lane.mask)){
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      canvas.style.imageRendering=pix?'auto':'pixelated';
      last={source:pix||lane.mask,codes:pix||lane.mask.map(v=>v?255:160)};
      show(last.codes);
    }
    return renderer;
  };
}

export function trails(ctx,points,sx,sy){
  ctx.save();ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round';
  for(let j=0;j<points.length;j+=3){
    const x=(points[j]+.5)*sx,y=(points[j+1]+.5)*sy;
    if(points[j+2])ctx.lineTo(x,y);else ctx.moveTo(x,y);
  }
  ctx.lineWidth=5;ctx.strokeStyle='rgba(6,35,50,.25)';ctx.stroke();
  ctx.lineWidth=2.7;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.stroke();ctx.restore();
}
export function roadOverlay(ctx,lane,sx,sy,travel){
  if(!lane.road)return;
  const y=lane.road*sy;
  ctx.save();ctx.fillStyle='#172e3e';ctx.fillRect(0,y,ctx.canvas.width,ctx.canvas.height-y);
  ctx.fillStyle='#81c6d1';
  for(let x=(travel%20)-20;x<ctx.canvas.width/sx;x+=20)ctx.fillRect(x*sx,y+7,sx*9,4);
  for(const wheel of lane.wheels){
    const x=(wheel.x+.5)*sx,cy=(wheel.y+.5)*sy,r=wheel.r*Math.min(sx,sy);
    const a=lane.rims?-travel/wheel.r:0;
    ctx.fillStyle='#203a4b';ctx.beginPath();ctx.arc(x,cy,r,0,2*Math.PI);ctx.fill();
    ctx.strokeStyle='#e8faff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,cy,r*.82,0,2*Math.PI);ctx.stroke();
    ctx.lineWidth=4;ctx.strokeStyle='#ffcb78';ctx.beginPath();ctx.moveTo(x,cy);
    ctx.lineTo(x+Math.cos(a)*r*.75,cy+Math.sin(a)*r*.75);ctx.stroke();
  }
  ctx.restore();
}
