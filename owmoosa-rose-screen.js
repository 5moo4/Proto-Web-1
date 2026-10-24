(() => {
  'use strict';
  // Botanical surfaces are curved meshes, with perspective and a real depth buffer.
  // Every petal opens from its own attachment; no flower billboard is enlarged.
  const canvas=document.createElement('canvas');canvas.className='rose-screen';canvas.dataset.effect='rose';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let gl=null,program=null,dustProgram=null,mesh=null,single=null,dust=null,uniforms=null,dustUniforms=null;
  let compositeProgram=null,compositeUniforms=null,quad=null,sceneBuffer=null,sceneColor=null,sceneDepth=null;
  let frame=0,start=0,last=0,flowers=[],petals=[],aspect=1;
  let petalTexture=null,textureReady=false,assetImage=null,assetPromise=null,loadGeneration=0;
  const petalTextureURL='./assets/armory/rose-petal-v1.png';
  const rnd=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2;
  const vertex=`
attribute vec2 uv;
attribute vec4 shape;
attribute vec4 detail;
uniform float time,scale,opening,aspect;
uniform vec3 center,rotation;
varying vec3 normal,position,tangent,bitangent;
varying vec2 tex;
varying float visibility,petalSeed,occlusion;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
vec3 surface(vec2 t,float growth){
 float u=t.x,v=t.y*(1.-.30*t.x*t.x),len=shape.y,wid=shape.z;
 // A rose petal is a broad cupped shell. The rim is a circular arc, not a flat tip.
 float span=wid/len*(.32+.68*sin(v*1.570796))*(.65+.35*growth);
 float a=shape.x+u*span+detail.w*v*(.23-growth*.10);
 vec2 radial=vec2(cos(a),sin(a));
 float radius=shape.w+len*v*(.13+growth*.87);
 float z=detail.z+len*((1.-growth)*v*.78+.55*sin(v*3.14159)-growth*pow(v,5.)*.105);
 z+=len*.105*cos(u*2.7+detail.w)*pow(v,4.);
 z+=sin(u*3.3+v*5.2+detail.w)*.016*len*v;
 vec2 xy=radial*radius;
 return vec3(xy,z);
}
void main(){
 float age=time-detail.x;
 float grown=smoothstep(0.,2.4,age)*detail.y;
 grown=mix(grown,.88,opening);
 mat3 turn=rz(rotation.z)*ry(rotation.y)*rx(rotation.x);
 vec3 p=surface(uv,grown);
 vec3 du=surface(uv+vec2(.002,0),grown)-p;
 vec3 dv=surface(uv+vec2(0,.002),grown)-p;
 normal=normalize(turn*cross(du,dv));
 tangent=normalize(turn*du);bitangent=normalize(turn*dv);
 position=turn*p*scale+center;
 float z=3.4-position.z;
 gl_Position=vec4(position.x*1.75/aspect,position.y*1.75,((12.1)/11.9)*z-2.4/11.9,z);
 tex=uv;petalSeed=detail.w;
 visibility=smoothstep(0.,.65,age);
 occlusion=mix(.26,1.,smoothstep(.05,.65,uv.y))*(.7+.3*detail.y);
}`;
  const fragment=`
precision PRECISION float;
uniform float fade;
uniform sampler2D petalMap;
uniform float hasTexture;
uniform vec2 texel;
varying vec3 normal,position,tangent,bitangent;
varying vec2 tex;
varying float visibility,petalSeed,occlusion;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
 // Surface emergence follows the petal's growing length. The whole depth-composited
 // scene is faded once later, so translucent front petals never punch dark cutouts.
 if(visibility<.002||tex.y>visibility)discard;
 vec2 st=vec2(tex.x*.5+.5,tex.y);
 vec3 material=texture2D(petalMap,st).rgb;
 float lum=dot(material,vec3(.3,.55,.15));
 float dx=dot(texture2D(petalMap,st+vec2(texel.x,0)).rgb,vec3(.3,.55,.15))-lum;
 float dy=dot(texture2D(petalMap,st+vec2(0,texel.y)).rgb,vec3(.3,.55,.15))-lum;
 vec3 n=normalize(normal-normalize(tangent)*dx*hasTexture*.9-normalize(bitangent)*dy*hasTexture*.9);if(!gl_FrontFacing)n=-n;
 vec3 view=normalize(vec3(0,0,3.4)-position),key=normalize(vec3(-.7,.9,1.2));
 float lambert=max(0.,dot(n,key));
 float back=max(0.,dot(-n,key));
 float fresnel=pow(1.-abs(dot(n,view)),3.);
 float grain=hash(tex*vec2(1200.,1700.)+petalSeed);
 float fiber=pow(.5+.5*sin(tex.x*118.+noise(tex*7.+petalSeed)*12.),18.);
 float mottling=.95+.05*noise(tex*5.+petalSeed);
 vec3 red=mix(vec3(.095,.010,.022),vec3(.32,.027,.048),smoothstep(.05,1.,tex.y));
 red=mix(red,material*.46+vec3(.018,.004,.006),hasTexture*.85);
 red*=mottling*(.98+grain*.04)-fiber*.007;
 float roughSpec=pow(max(0.,dot(n,normalize(key+view))),18.+lum*14.);
 float softSpec=pow(max(0.,dot(n,normalize(key+view))),5.);
 float edge=smoothstep(.73,1.,tex.y);
 float cupShadow=.68+.32*smoothstep(.18,.86,tex.y);
 float foldShadow=.88+.12*smoothstep(-.1,.6,n.z);
 vec3 lit=red*(.20+lambert*1.12)*occlusion*cupShadow*foldShadow;
 lit+=vec3(.46,.10,.11)*back*.12*edge;
 lit+=vec3(.55,.33,.29)*(roughSpec*.055+softSpec*.018)*occlusion;
 lit+=vec3(.35,.10,.12)*fresnel*.085;
 lit+=vec3(.08,.012,.022)*max(0.,n.y)*.22;
 lit=pow(max(lit,vec3(0)),vec3(.82));
 gl_FragColor=vec4(lit,1.);
}`;
  const dustVertex=`attribute vec4 particle;uniform float time,aspect;varying float opacity;void main(){float age=max(0.,time-particle.w);vec3 p=particle.xyz;p.x+=sin(age*.35+p.y*7.)*.09;p.y+=age*.025;p.z+=sin(age*.2+p.x)*.05;float z=3.4-p.z;gl_Position=vec4(p.x*1.75/aspect,p.y*1.75,((12.1)/11.9)*z-2.4/11.9,z);gl_PointSize=(1.8+p.z*.8)*2.;opacity=smoothstep(0.,1.5,age)*(.45+.3*sin(age*.5+p.x*8.));}`;
  const dustFragment=`precision mediump float;uniform float fade;varying float opacity;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*28.)*opacity*fade*.45;gl_FragColor=vec4(vec3(.67,.25,.22)*a,a);}`;
  const compositeVertex='attribute vec2 point;varying vec2 uv;void main(){uv=point*.5+.5;gl_Position=vec4(point,0.,1.);}';
  const compositeFragment='precision mediump float;uniform sampler2D scene;uniform float fade;varying vec2 uv;void main(){gl_FragColor=texture2D(scene,uv)*fade;}';
  function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn('Rose shader:',gl.getShaderInfoLog(s));gl.deleteShader(s);return null;}return s;}
  function makeProgram(v,f){const vs=compile(gl.VERTEX_SHADER,v),fs=compile(gl.FRAGMENT_SHADER,f);if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return null;}const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(p,gl.LINK_STATUS)){console.warn('Rose link:',gl.getProgramInfoLog(p));gl.deleteProgram(p);return null;}return p;}
  function buildMesh(one=false){
    const data=[],nx=28,ny=30;
    const add=(u,v,shape,detail)=>data.push(u,v,...shape,...detail);
    const layers=one?1:5;
    for(let layer=one?0:-1;layer<layers;layer++){
      const count=one?1:6+layer;
      for(let j=0;j<count;j++){
        const angle=j/count*TAU+layer*.61+rnd(-.11,.11);
        const len=(one?.75:.29+layer*.15)*rnd(.85,1.13);
        const shape=[angle,len,(.20+layer*.075)*(one?1.6:1)*rnd(.94,1.08),.012+layer*.020];
        const detail=[one?0:.15+layer*.22+j*.045+rnd(0,.12),one?.9:.31+layer*.14,.26-layer*.068+rnd(-.020,.020),rnd(.3,1.1)*(j%3===0?-1:1)];
        for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
          const u=x/nx*2-1,v=y/ny,uu=(x+1)/nx*2-1,vv=(y+1)/ny;
          add(u,v,shape,detail);add(uu,v,shape,detail);add(u,vv,shape,detail);
          add(u,vv,shape,detail);add(uu,v,shape,detail);add(uu,vv,shape,detail);
        }
      }
    }
    const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);return {buffer,count:data.length/10};
  }
  function init(){
    if(!gl)gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true,preserveDrawingBuffer:true});
    if(!gl||gl.isContextLost())return false;if(program&&dustProgram&&compositeProgram)return true;
    const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
    program=makeProgram(vertex,fragment.replace('PRECISION',precision));dustProgram=makeProgram(dustVertex,dustFragment);compositeProgram=makeProgram(compositeVertex,compositeFragment);if(!program||!dustProgram||!compositeProgram){if(program)gl.deleteProgram(program);if(dustProgram)gl.deleteProgram(dustProgram);if(compositeProgram)gl.deleteProgram(compositeProgram);program=null;dustProgram=null;compositeProgram=null;return false;}
    uniforms=Object.fromEntries(['time','scale','opening','aspect','center','rotation','fade','petalMap','hasTexture','texel'].map(k=>[k,gl.getUniformLocation(program,k)]));
    dustUniforms=Object.fromEntries(['time','aspect','fade'].map(k=>[k,gl.getUniformLocation(dustProgram,k)]));
    compositeUniforms=Object.fromEntries(['scene','fade'].map(k=>[k,gl.getUniformLocation(compositeProgram,k)]));
    quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    sceneBuffer=gl.createFramebuffer();sceneColor=gl.createTexture();sceneDepth=gl.createRenderbuffer();
    mesh=buildMesh();single=buildMesh(true);dust=gl.createBuffer();
    petalTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,petalTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([150,25,40,255]));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);textureReady=false;
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);return true;
  }
  function resizeScene(){
    gl.bindTexture(gl.TEXTURE_2D,sceneColor);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER,sceneDepth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,canvas.width,canvas.height);gl.bindFramebuffer(gl.FRAMEBUFFER,sceneBuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sceneColor,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,sceneDepth);const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);return complete;
  }
  function bind(m){gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);for(const [name,size,offset] of [['uv',2,0],['shape',4,8],['detail',4,24]]){const p=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,size,gl.FLOAT,false,40,offset);}}
  function loadMaterial(generation){
    if(!assetPromise){assetPromise=new Promise(resolve=>{const image=new Image();image.onload=()=>{assetImage=image;resolve(image);};image.onerror=()=>{assetPromise=null;resolve(null);};image.src=petalTextureURL;});}
    assetPromise.then(image=>{if(!image||generation!==loadGeneration||!frame||!gl||gl.isContextLost()||!petalTexture)return;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,petalTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);textureReady=true;});
  }
  function stop(){loadGeneration++;cancelAnimationFrame(frame);frame=0;canvas.classList.remove('is-active');if(gl&&!gl.isContextLost()){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);}}
  function play(){
    stop();if(document.hidden||!init())return;
    const pixelScale=Math.min(devicePixelRatio||1,1.2,Math.sqrt(1200000/(innerWidth*innerHeight)));
    canvas.width=Math.max(1,Math.floor(innerWidth*pixelScale));canvas.height=Math.max(1,Math.floor(innerHeight*pixelScale));aspect=innerWidth/innerHeight;gl.viewport(0,0,canvas.width,canvas.height);if(!resizeScene())return;
    // Keep several partially cropped blooms near the lens. The sword remains clear.
    flowers=Array.from({length:4},(_,i)=>{const side=i%2?1:-1;return {x:side*aspect*rnd(.94,1.08),y:[.85,.55,-.75,-.55][i]+rnd(-.10,.10),z:rnd(-.1,.18),size:rnd(.24,.33)*(aspect<.7?.80:1),birth:.2+i*.63+rnd(0,.45),rx:rnd(-.40,.40),ry:side*rnd(.30,.70),rz:rnd(-Math.PI,Math.PI),phase:rnd(0,TAU)};});
    petals=Array.from({length:24},()=>({x:rnd(-1.2,1.2)*aspect,y:rnd(-1.6,1.7),z:rnd(-.3,1.1),size:rnd(.045,.12),birth:rnd(.8,5),rx:rnd(0,TAU),ry:rnd(0,TAU),rz:rnd(0,TAU),speed:rnd(.06,.15),phase:rnd(0,TAU)}));
    const motes=[];for(let i=0;i<150;i++)motes.push(rnd(-1.8,1.8)*aspect,rnd(-1.8,1.8),rnd(-1,1),rnd(.5,5));gl.bindBuffer(gl.ARRAY_BUFFER,dust);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(motes),gl.STATIC_DRAW);
    canvas.classList.add('is-active');start=performance.now();last=0;frame=requestAnimationFrame(draw);loadMaterial(loadGeneration);
  }
  function renderObject(m,time,obj,center,rotation,open){
    gl.uniform1f(uniforms.time,time);gl.uniform1f(uniforms.scale,obj.size);gl.uniform1f(uniforms.opening,open);gl.uniform3f(uniforms.center,...center);gl.uniform3f(uniforms.rotation,...rotation);gl.drawArrays(gl.TRIANGLES,0,m.count);
  }
  function draw(now){
    const elapsed=(now-start)/1000;if(elapsed>=(reduce.matches?2.2:12)||document.hidden){stop();return;}frame=requestAnimationFrame(draw);if(now-last<32)return;last=now;
    const t=reduce.matches?5.2:elapsed,fade=reduce.matches?Math.sin(elapsed/2.2*Math.PI)*.48:Math.min(1,t/.8)*(1-Math.max(0,(t-9)/3));
    gl.bindFramebuffer(gl.FRAMEBUFFER,sceneBuffer);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);gl.uniform1f(uniforms.aspect,aspect);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,petalTexture);gl.uniform1i(uniforms.petalMap,0);gl.uniform1f(uniforms.hasTexture,textureReady?1:0);gl.uniform2f(uniforms.texel,1/(assetImage?.width||1),1/(assetImage?.height||1));
    bind(mesh);
    for(const f of flowers){const age=t-f.birth;if(age<0)continue;renderObject(mesh,age,f,[f.x,f.y,f.z],[f.rx+Math.sin(t*.17+f.phase)*.035,f.ry+Math.sin(t*.14+f.phase)*.07,f.rz],0);}
    bind(single);
    for(const p of petals){const age=t-p.birth;if(age<0)continue;renderObject(single,age,p,[p.x+Math.sin(age*.4+p.phase)*.22,p.y-age*p.speed,p.z+Math.sin(age*.22+p.phase)*.12],[p.rx+age*.33,p.ry+age*.5,p.rz+age*.2],1);}
    gl.useProgram(dustProgram);gl.enable(gl.BLEND);gl.depthMask(false);gl.bindBuffer(gl.ARRAY_BUFFER,dust);const loc=gl.getAttribLocation(dustProgram,'particle');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,16,0);gl.uniform1f(dustUniforms.time,t);gl.uniform1f(dustUniforms.aspect,aspect);gl.uniform1f(dustUniforms.fade,1);gl.drawArrays(gl.POINTS,0,150);gl.depthMask(true);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(compositeProgram);gl.bindBuffer(gl.ARRAY_BUFFER,quad);const q=gl.getAttribLocation(compositeProgram,'point');gl.enableVertexAttribArray(q);gl.vertexAttribPointer(q,2,gl.FLOAT,false,8,0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sceneColor);gl.uniform1i(compositeUniforms.scene,0);gl.uniform1f(compositeUniforms.fade,fade);gl.drawArrays(gl.TRIANGLES,0,6);
  }
  document.addEventListener('armory:rose',play);document.addEventListener('armory:clear-effect',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});window.addEventListener('resize',stop);reduce.addEventListener('change',stop);
  function resetResources(){program=null;dustProgram=null;compositeProgram=null;sceneBuffer=null;sceneColor=null;sceneDepth=null;petalTexture=null;textureReady=false;}
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();resetResources();});canvas.addEventListener('webglcontextrestored',resetResources);
})();
