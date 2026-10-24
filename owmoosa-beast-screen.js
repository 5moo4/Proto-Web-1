(() => {
  'use strict';
  // The photographic apparition is carried by an actual tessellated depth surface.
  // Conservative orbital parallax preserves the photographed three-quarter anatomy.
  const canvas=document.createElement('canvas');canvas.className='beast-screen';canvas.dataset.effect='beast';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let gl=null,back=null,head=null,texture=null,quad=null,mesh=null,indices=null,count=0;
  let frame=0,start=0,last=0,generation=0,loading=null,sourceImage=null,poseSeed=0;
  let width=0,height=0,headSize=0,anchor=[0,0];
  const noiseSource=`
float hash(vec3 p){p=fract(p*.1031+seed*.013);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float n=0.,a=.55;for(int i=0;i<3;i++){n+=noise(p)*a;p=p*2.03+vec3(9.1,3.7,7.);a*=.47;}return n;}
`;
  const backVertex='attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
  const backFragment=`precision PRECISION float;
uniform vec2 resolution;
uniform float time,seed,opacity;
${noiseSource}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;vec2 p=(uv-.5)*vec2(resolution.x/resolution.y,1.);
 float fog=fbm(vec3(p*vec2(3.2,5.2)-vec2(time*.045,time*.012),seed*.01));
 float filament=fbm(vec3(p*vec2(7.,3.1)+vec2(fog*2.,time*.035),seed*.02));
 float birth=uv.x*2.2+(1.-uv.y)*.9;
 float reveal=smoothstep(0.,1.6,time-birth);
 float density=smoothstep(.40,.78,filament)*reveal;
 float light=clamp((fbm(vec3(p*vec2(7.,3.1)+vec2(fog*2.+.04,time*.035+.05),seed*.02))-filament)*5.+.42,0.,1.);
 float alpha=density*.16*opacity;vec3 color=mix(vec3(.13,.075,.028),vec3(.74,.48,.17),light)*alpha;
 for(int layer=0;layer<3;layer++){
  float l=float(layer),scale=33.+l*23.;
  vec2 grid=(p+vec2(-time*.024*(1.+l*.4),sin(time*.13+l)*.015))*scale;
  vec2 cell=floor(grid),f=fract(grid)-.5;float h=hash(vec3(cell,l));
  float r=.028+h*.020,ball=exp(-dot(f,f)/(r*r));
  float a=ball*step(.91,h)*smoothstep(0.,1.,time-h*3.2)*opacity*.65;
  color+=vec3(1.,.68,.26)*a;alpha+=a*(1.-alpha);
 }
 gl_FragColor=vec4(color,alpha);
}`;
  const meshVertex=`precision highp float;
attribute vec2 uv;
uniform vec2 viewport,anchor,pose;
uniform float size;
varying vec2 vUV;
varying vec3 vNormal;
varying float vDepth;
float gaussian(vec2 p,vec2 center,vec2 spread){vec2 q=(p-center)/spread;return exp(-dot(q,q));}
float depth(vec2 p){
 float z=.045*gaussian(p,vec2(.48,.47),vec2(.40,.40));
 z+=.085*gaussian(p,vec2(.59,.52),vec2(.26,.23));
 z+=.105*gaussian(p,vec2(.79,.43),vec2(.16,.11));
 z+=.045*gaussian(p,vec2(.58,.32),vec2(.21,.13));
 z-=.030*gaussian(p,vec2(.65,.25),vec2(.14,.10));
 z+=.017*gaussian(p,vec2(.40,.83),vec2(.14,.18));
 z+=.010*gaussian(p,vec2(.88,.79),vec2(.10,.14));
 return z;
}
vec3 orbit(vec3 p){float a=pose.x,b=pose.y;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.yz=mat2(cos(b),-sin(b),sin(b),cos(b))*p.yz;return p;}
void main(){
 vUV=uv;float z=depth(uv);vDepth=z;
 vec3 p=vec3((uv.x-.5)*.800285,(uv.y-.5),z-.06);
 float dx=(depth(uv+vec2(.003,0))-depth(uv-vec2(.003,0)))/.006;
 float dy=(depth(uv+vec2(0,.003))-depth(uv-vec2(0,.003)))/.006;
 vNormal=orbit(normalize(vec3(-dx/.800285,-dy,1.)));
 p=orbit(p);float perspective=2.6/(2.6-p.z);
 vec2 screen=anchor+p.xy*size*perspective;
 gl_Position=vec4(screen/viewport*2.-1.,-p.z*.2,1.);
}`;
  const meshFragment=`precision PRECISION float;
uniform sampler2D image;
uniform float time,seed,opacity;
varying vec2 vUV;
varying vec3 vNormal;
varying float vDepth;
${noiseSource}
void main(){
 vec4 tex=texture2D(image,vUV);if(tex.a<.006)discard;
 float cloud=fbm(vec3(vUV*vec2(12.,17.),seed*.01));
 float reveal=smoothstep(0.,.65,time-.65-vUV.y*3.2-cloud*.75);
 float edge=smoothstep(.06,.60,tex.a);
 float living=clamp(dot(normalize(vNormal),normalize(vec3(-.5,.7,1.))),0.,1.);
 // Original photographic light is retained; geometry contributes only restrained moving highlights.
 vec3 color=tex.rgb*(.90+living*.13);
 float sheen=pow(max(0.,dot(normalize(vNormal),normalize(vec3(.4,.65,1.)))),25.);
 color+=vec3(.16,.11,.045)*sheen*vDepth;
 float seam=exp(-abs((time-.65-vUV.y*3.2)-cloud*.75)*8.);
 color+=vec3(.32,.16,.035)*seam*.22;
 float alpha=tex.a*reveal*opacity*.90;
 gl_FragColor=vec4(color*alpha,alpha);
}`;
  function loadImage(){
    if(sourceImage)return Promise.resolve(sourceImage);
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{
      const image=new Image();image.decoding='async';
      image.onload=()=>{sourceImage=image;resolve(image);};
      image.onerror=()=>{loading=null;reject(new Error('Beast spirit texture could not be loaded'));};
      image.src=new URL('./assets/armory/beast-spirit-v1.png',document.baseURI).href;
    });return loading;
  }
  function createProgram(vertex,fragment){
    const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
    function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.error('Beast shader:',gl.getShaderInfoLog(s));gl.deleteShader(s);return null;}return s;}
    const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment.replace('PRECISION',precision));
    if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return null;}
    const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.error('Beast link:',gl.getProgramInfoLog(p));gl.deleteProgram(p);return null;}
    return {program:p,uniforms:{},loc(name){return this.uniforms[name]??(this.uniforms[name]=gl.getUniformLocation(p,name));}};
  }
  function resetResources(){back=null;head=null;texture=null;quad=null;mesh=null;indices=null;}
  function init(image){
    if(!gl)gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,preserveDrawingBuffer:true});
    if(!gl||gl.isContextLost())return false;if(head&&back)return true;
    back=createProgram(backVertex,backFragment);head=createProgram(meshVertex,meshFragment);if(!back||!head)return false;
    quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const columns=96,rows=120,vertices=[],triangles=[];
    for(let y=0;y<=rows;y++)for(let x=0;x<=columns;x++)vertices.push(x/columns,y/rows);
    for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){const a=y*(columns+1)+x,b=a+1,c=a+columns+1,d=c+1;triangles.push(a,b,c,b,d,c);}
    count=triangles.length;mesh=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    indices=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW);
    texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);return true;
  }
  function attribute(program,name,buffer){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const index=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,2,gl.FLOAT,false,0,0);}
  function stop(){generation++;cancelAnimationFrame(frame);frame=0;canvas.classList.remove('is-active');if(gl&&!gl.isContextLost()){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}}
  async function play(){
    stop();if(document.hidden)return;const ticket=generation;
    let image;try{image=await loadImage();}catch(error){if(ticket===generation)console.warn(error.message);return;}
    if(ticket!==generation||document.hidden||!init(image))return;
    width=innerWidth;height=innerHeight;const scale=Math.min(1,1280/width,1100/height,Math.sqrt(1050000/(width*height)));
    canvas.width=Math.max(1,Math.floor(width*scale));canvas.height=Math.max(1,Math.floor(height*scale));gl.viewport(0,0,canvas.width,canvas.height);
    poseSeed=Math.random()*500;const mobile=width<600;
    headSize=mobile?Math.min(290,height*.38):Math.min(530,height*.56);
    // Full body stays clear of the central sword; cropping at one edge creates scale.
    anchor=[width*(mobile?.19:.20)+(Math.random()-.5)*width*.035,height*(mobile?.62:.51)];
    start=performance.now();last=0;canvas.classList.add('is-active');frame=requestAnimationFrame(draw);
  }
  function draw(now){
    const elapsed=(now-start)/1000;if(elapsed>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);if(now-last<32)return;last=now;
    const t=reduce.matches?5.2:elapsed,fade=reduce.matches?Math.sin(elapsed/2.2*Math.PI)*.40:Math.min(1,elapsed/.9)*(1-smooth((elapsed-9)/3));
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(back.program);attribute(back.program,'position',quad);gl.uniform2f(back.loc('resolution'),canvas.width,canvas.height);gl.uniform1f(back.loc('time'),t);gl.uniform1f(back.loc('seed'),poseSeed);gl.uniform1f(back.loc('opacity'),fade);gl.drawArrays(gl.TRIANGLES,0,6);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(head.program);attribute(head.program,'uv',mesh);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
    gl.uniform2f(head.loc('viewport'),width,height);gl.uniform2f(head.loc('anchor'),anchor[0],anchor[1]);gl.uniform1f(head.loc('size'),headSize);
    gl.uniform2f(head.loc('pose'),Math.sin(t*.34+poseSeed)*.115,Math.sin(t*.23+poseSeed*.4)*.040);
    gl.uniform1f(head.loc('time'),t);gl.uniform1f(head.loc('seed'),poseSeed);gl.uniform1f(head.loc('opacity'),fade);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(head.loc('image'),0);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  }
  function smooth(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
  document.addEventListener('armory:beast',play);document.addEventListener('armory:clear-effect',stop);window.addEventListener('resize',stop);reduce.addEventListener('change',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();resetResources();});canvas.addEventListener('webglcontextrestored',resetResources);
})();
