(() => {
  'use strict';
  const canvas=document.createElement('canvas');canvas.className='rune-screen';canvas.setAttribute('aria-hidden','true');canvas.dataset.effect='rune';document.body.append(canvas);
  let gl=null,program=null,buffer=null,uniforms=null;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const vertex='attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
  const fragmentSource=precision=>`precision ${precision} float;
uniform vec2 resolution;
uniform float time,seed,still;
const float PI=3.14159265;
const float TAU=6.28318530;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+seed)*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float n=0.,a=.52;for(int i=0;i<4;i++){n+=noise(p)*a;p=p*2.03+vec2(5.2,9.3);a*=.48;}return n;}
float line(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}
void main(){
 vec2 uv=gl_FragCoord.xy/resolution;
 float aspect=resolution.x/resolution.y,t=mix(time,4.8,still);
 float fade=smoothstep(0.,.8,time)*(1.-smoothstep(9.,12.,time));
 if(still>.5)fade=sin(clamp(time/2.2,0.,1.)*PI)*.4;
 vec2 p=(uv-vec2(.5,.49))*vec2(aspect,1.);
 float rx=min(.57,aspect*.46);
 // The engraved bronze frame is an inclined ellipse with a beveled cross-section.
 vec2 q=vec2((p.x+p.y*.11)/rx,p.y/.405);
 float r=length(q),angle=atan(q.y,q.x),turn=fract(angle/TAU+.5);
 float marble=fbm(q*29.),grain=noise(gl_FragCoord.xy*.8);
 vec3 sum=vec3(0.);float alpha=0.;
 // Light scatters in a moving heterogeneous medium, strongest beside the frame.
 vec2 drift=vec2(t*.035,-t*.065);
 vec2 warp=vec2(fbm(p*3.+drift),fbm(p*3.-drift+7.))-.5;
 float fog=fbm(p*6.+warp*2.-drift);
 float mist=smoothstep(.35,.72,fog)*exp(-abs(r-1.)*2.8)*smoothstep(.2,3.5,t)*fade;
 float fogA=mist*.28;
 sum=vec3(.055,.17,.18)*fogA;alpha=fogA;
 // Eight ignition points trace both the grooves and their local metal surfaces.
 float formed=0.,hot=0.;
 for(int k=0;k<8;k++){
  float i=float(k),origin=fract(i/8.+seed*.013),dist=fract(turn-origin);
  float birth=.18+i*.19+hash(vec2(i,8.))*.6;
  float reach=clamp((t-birth)*(.048+hash(vec2(i,3.))*.02),0.,.16);
  float lit=(1.-smoothstep(reach-.006,reach,dist))*step(.001,reach)*step(dist,.16);
  formed=max(formed,lit);
  hot=max(hot,exp(-abs(dist-reach)*400.)*step(.001,reach)*(1.-smoothstep(.145,.16,reach)));
 }
 float band=abs(r-1.),width=.043;
 float rim=1.-smoothstep(width,width+.004,band);
 float chip=noise(q*180.);
 rim*=smoothstep(.08,.21,chip);
 float cross=clamp((r-1.)/width,-1.,1.);
 vec3 normal=normalize(vec3(q/max(r,.001)*cross,sqrt(max(.01,1.-cross*cross))*.75));
 vec3 light=normalize(vec3(-.5,.7,.8)),view=vec3(0,0,1);
 float diffuse=max(0.,dot(normal,light));
 float spec=pow(max(0.,dot(reflect(-light,normal),view)),24.);
 vec3 bronze=mix(vec3(.055,.065,.063),vec3(.33,.30,.20),marble);
 bronze*=.32+diffuse*.95;
 bronze+=vec3(.68,.73,.61)*spec*.48;
 bronze+=(grain-.5)*.035;
 float scratches=smoothstep(.86,.98,noise(vec2(turn*2100.,r*210.)))*.12;
 bronze+=vec3(.40,.47,.41)*scratches;
 // Recessed, irregular glyphs cut into the band. Their cores fill with turquoise light.
 float cell=floor(turn*42.);vec2 local=vec2(fract(turn*42.)-.5,(r-1.)/.032);
 float glyph=line(local,vec2(-.19,-.65),vec2(-.19,.65));
 glyph=min(glyph,line(local,vec2(-.19,.52),vec2(.22,.12)));
 glyph=min(glyph,line(local,vec2(-.19,-.1),vec2(.23,-.55)));
 if(hash(vec2(cell,2.))>.45)glyph=min(glyph,line(local,vec2(.2,-.6),vec2(.2,.6)));
 if(hash(vec2(cell,4.))>.5)glyph=min(glyph,line(local,vec2(-.32,-.15),vec2(.31,-.15)));
 float etch=(1.-smoothstep(.035,.075,glyph))*rim;
 bronze*=1.-etch*.85;
 float surfaceA=rim*formed*fade*.86;
 sum=sum*(1.-surfaceA)+bronze*surfaceA;alpha+=surfaceA*(1.-alpha);
 float pulse=.45+.55*noise(vec2(turn*29.-t*.3,seed));
 float glow=exp(-glyph*13.)*rim*formed*fade;
 vec3 cyan=vec3(.20,.68,.65);
 float lightA=glow*.75;
 sum=sum*(1.-lightA)+cyan*glow*pulse;alpha+=lightA*(1.-alpha);
 // Narrow conductive seams illuminate at different radii, without uniformly resizing.
 float circuit=min(abs(r-.948),abs(r-1.052));
 float conductor=exp(-circuit*900.)*formed*fade*(.38+.62*noise(vec2(turn*85.,3.)));
 float spill=exp(-band*23.)*(formed*.12+hot*.38)*fade;
 sum+=vec3(.16,.57,.57)*(conductor*.7+spill*.25);alpha+=(1.-alpha)*clamp(conductor*.65+spill*.2,0.,.8);
 // Short branching leads leave the frame at independently scheduled junctions.
 for(int j=0;j<12;j++){
  float k=float(j),a=k/12.*TAU+seed*.08,birth=.7+k*.16+hash(vec2(k,7.));
  float dir=mod(k,2.)<.5?1.:-1.;
  vec2 axis=vec2(cos(a),sin(a));
  float radial=dot(q,axis),side=dot(q,vec2(-axis.y,axis.x));
  float travel=(radial-1.05)*dir;
  float reach=clamp((t-birth)*.10,0.,.28+hash(vec2(k,6.))*.1);
  float mask=step(0.,travel)*(1.-smoothstep(reach-.018,reach,travel))*step(.002,reach);
  float bend=smoothstep(.06,.09,travel)*.06-smoothstep(.17,.2,travel)*.035;
  float d=abs(side-bend);
  float trace=exp(-d*750.)*mask*fade;
  float recess=(1.-smoothstep(.004,.009,d))*mask*fade*.45;
  sum*=1.-recess;alpha+=(1.-alpha)*recess;
  sum+=vec3(.12,.42,.40)*trace;alpha+=(1.-alpha)*trace*.75;
  float tip=exp(-length(vec2(side-bend,travel-reach))*180.)*mask*fade*(1.-smoothstep(.25,.38,reach));
  sum+=vec3(.45,.90,.83)*tip;alpha+=(1.-alpha)*tip;
 }
 // Depth-layered sparks drift from the rim; soft defocus is reserved for near motes.
 for(int i=0;i<46;i++){
  float k=float(i),a=hash(vec2(k,21.))*TAU,birth=.7+hash(vec2(k,22.))*4.;
  float age=max(0.,t-birth),depth=hash(vec2(k,23.));
  float radius=1.+age*.035;
  vec2 pos=vec2(cos(a)*radius*rx,sin(a)*radius*.405);
  pos.x+=sin(age*.9+k)*age*.003;pos.y+=age*.012;
  float size=.0007+depth*depth*.0024;
  float dotA=exp(-dot(p-pos,p-pos)/(size*size))*smoothstep(0.,.6,age)*(1.-smoothstep(3.,6.,age))*fade;
  sum+=vec3(.50,.86,.73)*dotA*.65;alpha+=(1.-alpha)*dotA*.6;
 }
 gl_FragColor=vec4(sum/max(alpha,.001),clamp(alpha,0.,1.));
}`;
  function compile(type,source){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){console.error('Rune shader:',gl.getShaderInfoLog(shader));gl.deleteShader(shader);return null;}return shader;}
  function init(){
    if(!gl)gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
    if(!gl||gl.isContextLost())return false;
    if(program)return true;
    const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
    const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragmentSource(precision));
    if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return false;}
    program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){console.error('Rune link:',gl.getProgramInfoLog(program));gl.deleteProgram(program);program=null;return false;}
    gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const position=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
    uniforms=Object.fromEntries(['resolution','time','seed','still'].map(name=>[name,gl.getUniformLocation(program,name)]));
    return true;
  }
  let frame=0,start=0,last=0;
  function stop(){cancelAnimationFrame(frame);frame=0;canvas.classList.remove('is-active');if(gl&&!gl.isContextLost()){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}}
  function play(){stop();if(document.hidden||!init())return;const scale=Math.min(.85,1120/innerWidth,1000/innerHeight,Math.sqrt(900000/(innerWidth*innerHeight)));canvas.width=Math.max(1,Math.floor(innerWidth*scale));canvas.height=Math.max(1,Math.floor(innerHeight*scale));gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);gl.uniform1f(uniforms.seed,Math.random()*700);gl.uniform1f(uniforms.still,reduce.matches?1:0);start=performance.now();last=0;canvas.classList.add('is-active');frame=requestAnimationFrame(draw);}
  function draw(now){const t=(now-start)/1000;if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}frame=requestAnimationFrame(draw);if(now-last<32)return;last=now;gl.uniform1f(uniforms.time,t);gl.drawArrays(gl.TRIANGLES,0,6);}
  document.addEventListener('armory:rune',play);document.addEventListener('armory:clear-effect',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});window.addEventListener('resize',stop);reduce.addEventListener('change',stop);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();program=null;buffer=null;uniforms=null;});
  canvas.addEventListener('webglcontextrestored',()=>{program=null;buffer=null;uniforms=null;});
})();
