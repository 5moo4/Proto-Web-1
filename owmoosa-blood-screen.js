(() => {
  'use strict';
  // Crimson fluid is a three-dimensional signed-distance volume. Its highlights,
  // silhouettes and merging menisci are evaluated from the actual curved surface.
  const canvas=document.createElement('canvas');canvas.className='blood-screen';canvas.dataset.effect='blood';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let gl=null,program=null,uniforms=null,frame=0,start=0,last=0;
  const vertex='attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
  const fragment=`
precision PRECISION float;
uniform vec2 resolution;
uniform float time,seed,still;
float sceneTime,aspect;
float hash(float x){return fract(sin(x*127.1+seed)*43758.5453);}
float noise(vec3 p){
 vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float n=dot(i,vec3(1,57,113));
 return mix(mix(mix(hash(n),hash(n+1.),f.x),mix(hash(n+57.),hash(n+58.),f.x),f.y),mix(mix(hash(n+113.),hash(n+114.),f.x),mix(hash(n+170.),hash(n+171.),f.x),f.y),f.z);
}
float unionSmooth(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float fluid(vec3 p){
 float d=10.;
 // Four independent streams descend and climb at different depths. An advancing
 // cap creates new liquid; the visible fluid does not expand as a scaled image.
 for(int j=0;j<4;j++){
  float k=float(j),side=mod(k,2.)<.5?-1.:1.;
  float dir=j<2?1.:-1.;
  float birth=.15+k*.47+hash(k+12.)*.35;
  float reach=clamp((sceneTime-birth)*(.47+hash(k+6.)*.12),0.,3.35);
  float yy=p.y*dir;
  float y=clamp(yy,1.65-reach,1.65);
  float phase=seed*.07+k*2.1;
  float x=side*aspect*(.84+.11*sin(y*2.4+sceneTime*.31+phase));
  x+=sin(y*5.2-sceneTime*.55+phase)*min(.09,aspect*.12);
  x+=sin(y*19.+phase-sceneTime*.85)*.011;
  float z=.11+sin(y*2.9+phase+sceneTime*.32)*.20+(j<2?0.:.35);
  // Thin stretched films neck between travelling knots instead of behaving as hoses.
  float flow=y*9.3+phase-sceneTime*.78;
  float radius=(.009+.023*pow(.5+.5*sin(flow),4.)+.008*pow(.5+.5*sin(flow*2.17+phase),3.))*min(1.,aspect*1.6);
  float tip=clamp((yy-(1.65-reach))/.15,0.,1.);
  radius*=.22+.78*smoothstep(0.,1.,tip);
  vec3 local=p-vec3(x,y*dir,z);
  float twist=y*2.6+sceneTime*.25+phase;
  local.xz=mat2(cos(twist),-sin(twist),sin(twist),cos(twist))*local.xz;
  float body=(length(local*vec3(.65,1.,1.75))-radius)*.56;
  // A hair-thin side rivulet occasionally rejoins the main meniscus.
  float split=.018+.018*sin(y*6.1+phase-sceneTime*.42);
  vec3 filament=p-vec3(x+split*side,y*dir,z+.012);
  body=unionSmooth(body,length(filament)-radius*.23,.018);
  if(reach<.015)body+=3.;
  d=unionSmooth(d,body,.022);
 }
 // Drops deform into ellipsoids and join neighbouring streams continuously.
 for(int j=0;j<11;j++){
  float k=float(j),birth=.5+hash(k+31.)*3.1;
  float age=max(0.,sceneTime-birth);
  float side=mod(k,2.)<.5?-1.:1.;
  float y=1.55-age*(.22+hash(k+52.)*.18)+hash(k+72.)*.5;
  float x=side*aspect*(.62+hash(k+42.)*.32)+sin(age*.7+k)*min(.14,aspect*.2);
  float z=.15+hash(k+61.)*.65;
  float radius=(.009+pow(hash(k+81.),3.)*.027)*min(1.,aspect*1.8);
  vec3 q=p-vec3(x,y,z);
  float stretch=1.7+.7*sin(age*1.3+k);
  float drop=(length(q/vec3(.85,stretch,.85))-radius)*.85;
  if(sceneTime<birth)drop+=5.;
  d=unionSmooth(d,drop,.026);
 }
 return d;
}
vec3 normalAt(vec3 p){
 vec2 e=vec2(.0025,0.);
 return normalize(vec3(fluid(p+e.xyy)-fluid(p-e.xyy),fluid(p+e.yxy)-fluid(p-e.yxy),fluid(p+e.yyx)-fluid(p-e.yyx)));
}
vec3 environment(vec3 r){
 // Soft rectangular studio-like reflections explain the curved liquid surface.
 float softbox=exp(-pow((r.x+.35)*13.,4.)-pow((r.y-.55)*3.,8.))*smoothstep(.1,.65,r.z);
 float strip=exp(-pow((r.x+.57)*32.,2.))*smoothstep(-.65,-.2,r.y)*smoothstep(-.3,.4,r.z);
 float strip2=exp(-pow((r.x-.43)*23.,2.))*smoothstep(-.4,.1,r.y)*smoothstep(.1,.55,r.z);
 float warm=pow(max(0.,dot(r,normalize(vec3(.8,.2,.35)))),45.);
 return vec3(.008,.009,.014)+vec3(2.4,2.32,2.18)*softbox+vec3(1.3,1.5,1.6)*strip+vec3(.85,.84,.79)*strip2+vec3(.55,.1,.06)*warm;
}
void main(){
 aspect=resolution.x/resolution.y;sceneTime=mix(time,5.1,still);
 vec2 uv=gl_FragCoord.xy/resolution,p=(uv-.5)*vec2(aspect,1.);
 vec3 ro=vec3(0.,0.,4.5),rd=normalize(vec3(p*2.15,-3.3));
 float fade=smoothstep(0.,.85,time)*(1.-smoothstep(9.,12.,time));
 if(still>.5)fade=sin(clamp(time/2.2,0.,1.)*3.14159265)*.40;
 vec3 color=vec3(0.);float alpha=0.;
 // A thin dark red atmospheric edge remains transparent through the middle.
 float peripheral=smoothstep(.21,.53,abs(uv.x-.5));
 float veil=noise(vec3(p*4.+vec2(sceneTime*.04,-sceneTime*.06),seed*.01));
 float haze=peripheral*smoothstep(.28,.7,veil)*smoothstep(.6,3.,sceneTime)*.18*fade;
 color=vec3(.11,.012,.024)*haze;alpha=haze;
 float distance=1.5;bool hit=false;vec3 pos=ro;
 for(int i=0;i<76;i++){
  pos=ro+rd*distance;float d=fluid(pos);
  if(d<.0012){hit=true;break;}
  distance+=max(.0008,d*.86);if(distance>7.)break;
 }
 if(hit){
  vec3 n=normalAt(pos),v=-rd;
  // Small travelling capillary waves break perfectly plastic highlights.
  n=normalize(n+vec3(sin(pos.y*94.+sceneTime*1.1),sin(pos.x*85.-sceneTime*.7),sin(pos.z*97.))* .014);
  vec3 l=normalize(vec3(-.5,.8,1.)),l2=normalize(vec3(.9,-.1,.55));
  float ndl=max(0.,dot(n,l)),ndl2=max(0.,dot(n,l2));
  float fresnel=.045+.955*pow(1.-max(0.,dot(n,v)),5.);
  float ao=clamp(fluid(pos+n*.08)/.08,.25,1.);
  float sss=pow(max(0.,dot(-n,l)),2.)*.36;
  vec3 red=mix(vec3(.027,.001,.006),vec3(.20,.004,.017),ndl);
  red*=.25+ndl*.9+ndl2*.28;
  red+=vec3(.20,.004,.013)*sss;
  vec3 reflected=environment(reflect(rd,n));
  float spec=pow(max(0.,dot(n,normalize(l+v))),95.);
  float rim=pow(max(0.,dot(n,normalize(l2+v))),55.);
  vec3 surface=red*ao+reflected*(.38+fresnel*.85)+vec3(1.1,.95,.88)*spec+vec3(.6,.08,.04)*rim*.25;
  surface+=vec3(.25,.07,.055)*pow(1.-max(0.,dot(n,v)),3.)*.2;
  surface=surface/(vec3(1.)+surface*.55);
  float opacity=.96*fade;
  color=color*(1.-opacity)+surface*opacity;alpha+=opacity*(1.-alpha);
 }
 // Distant blood moon: an actual shaded sphere, partially lit and textured.
 vec3 moon=vec3(aspect*(.87+hash(113.)*.1),1.34,-.8);
 float moonRadius=.19;
 vec3 oc=ro-moon;float b=dot(oc,rd),cc=dot(oc,oc)-moonRadius*moonRadius,disc=b*b-cc;
 if(disc>0.){
  float md=-b-sqrt(disc);
  if(!hit||md<distance){
   vec3 mp=ro+rd*md,mn=normalize(mp-moon);
   float terrain=noise(mn*19.+seed*.02)*.5+noise(mn*45.+seed)*.22;
   float light=max(0.,dot(mn,normalize(vec3(-.7,.25,1.))));
   vec3 moonColor=vec3(.34,.045,.055)*(light*.85+.08)*(terrain+.35);
   moonColor+=vec3(.35,.016,.02)*pow(1.-max(0.,dot(mn,-rd)),3.)*.2;
   float ma=smoothstep(.4,2.7,sceneTime)*fade*.34;
   color=color*(1.-ma)+moonColor*ma;alpha+=ma*(1.-alpha);
  }
 }
 // Sparse backlit suspended spray at three depths, each with a separate birth.
 for(int i=0;i<3;i++){
  float k=float(i),scale=51.+k*29.;vec2 grid=(p+vec2(sin(sceneTime*.2+k)*.01,sceneTime*(.012+k*.005)))*scale;
  vec2 cell=floor(grid),f=fract(grid)-.5;float h=hash(dot(cell,vec2(13.2,57.1))+k*31.);
  float birth=h*4.,active=smoothstep(0.,.8,sceneTime-birth);
  float mote=exp(-dot(f,f)/(.001+k*.0005))*step(.977,h)*active*fade;
  vec3 tint=vec3(.55,.025,.04)+vec3(.5,.3,.2)*pow(max(0.,sin(h*78.+sceneTime*.3)),12.);
  color+=tint*mote*.45;alpha+=(1.-alpha)*mote*.4;
 }
 gl_FragColor=vec4(color/max(alpha,.001),clamp(alpha,0.,1.));
}`;
  function init(){
    if(!gl)gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
    if(!gl||gl.isContextLost())return false;if(program)return true;
    const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
    const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){console.error('Blood shader:',gl.getShaderInfoLog(shader));gl.deleteShader(shader);return null;}return shader;};
    const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment.replace('PRECISION',precision));
    if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return false;}
    program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.error('Blood link:',gl.getProgramInfoLog(program));gl.deleteProgram(program);program=null;return false;}
    gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const location=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
    uniforms=Object.fromEntries(['resolution','time','seed','still'].map(key=>[key,gl.getUniformLocation(program,key)]));return true;
  }
  function stop(){cancelAnimationFrame(frame);frame=0;canvas.classList.remove('is-active');if(gl&&!gl.isContextLost()){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}}
  function play(){stop();if(document.hidden||!init())return;const scale=Math.min(.78,840/innerWidth,800/innerHeight,Math.sqrt(350000/(innerWidth*innerHeight)));canvas.width=Math.max(1,Math.floor(innerWidth*scale));canvas.height=Math.max(1,Math.floor(innerHeight*scale));gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);gl.uniform1f(uniforms.seed,Math.random()*600);gl.uniform1f(uniforms.still,reduce.matches?1:0);start=performance.now();last=0;canvas.classList.add('is-active');frame=requestAnimationFrame(draw);}
  function draw(now){const t=(now-start)/1000;if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}frame=requestAnimationFrame(draw);if(now-last<34)return;last=now;gl.uniform1f(uniforms.time,t);gl.drawArrays(gl.TRIANGLES,0,6);}
  document.addEventListener('armory:blood',play);document.addEventListener('armory:clear-effect',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});window.addEventListener('resize',stop);reduce.addEventListener('change',stop);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();program=null;uniforms=null;});canvas.addEventListener('webglcontextrestored',()=>{program=null;uniforms=null;});
})();
