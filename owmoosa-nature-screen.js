// XI–XX and XXII–LVII share a drawing surface and WebGL context. Only the selected
// scene builds geometry. Its buffers and textures live for one playback.
const ArmoryNature=(()=>{
  'use strict';
  const screen=document.createElement('div');
  const base=document.createElement('canvas'),front=document.createElement('canvas');
  screen.className='nature-screen';
  screen.setAttribute('aria-hidden','true');
  screen.append(base,front);
  document.body.append(screen);
  const ctx=front.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const random=(a,b)=>a+Math.random()*(b-a);
  const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
  const programs=new Map(),buffers=[],textures=[],framebuffers=[];
  const compact=matchMedia('(pointer: coarse), (max-width: 650px)');
  const slowScenes=new Set();
  let gl,triangle,lattice,attributes,scene,frame;

  function program(vertex,fragment){
    const key=vertex+'\n'+fragment;
    if(programs.has(key)){
      const cached=programs.get(key);
      programs.delete(key);
      programs.set(key,cached);
      return cached;
    }
    const handle=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,source);
      gl.compileShader(part);
      gl.attachShader(handle,part);
      gl.deleteShader(part);
    }
    gl.linkProgram(handle);
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS)){
      gl.deleteProgram(handle);
      return null;
    }
    programs.set(key,handle);
    return handle;
  }
  function buffer(){
    const b=gl.createBuffer();buffers.push(b);return b;
  }
  function texture(){
    const tex=gl.createTexture();textures.push(tex);return tex;
  }
  // An optional second sampler for light reflected or transmitted by the
  // card material. Keep the noise field on unit zero for the atmosphere.
  function cardSampler(img,invalidate){
    const tex=texture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([97,114,137,255]));
    gl.activeTexture(gl.TEXTURE0);
    if(!img.complete)img.addEventListener('load',invalidate,{once:true});
    let tried=false;
    return ()=>{
      if(tried||!img.complete||!img.naturalWidth)return;
      tried=true;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);}
      catch{/* File previews without same-origin image access retain the neutral texture. */}
      finally{gl.activeTexture(gl.TEXTURE0);}
    };
  }
  function framebuffer(){
    const fb=gl.createFramebuffer();framebuffers.push(fb);return fb;
  }
  function noise(){
    if(lattice){
      gl.bindTexture(gl.TEXTURE_2D,lattice);
      return lattice;
    }
    lattice=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,lattice);
    const data=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    return lattice;
  }
  function quad(handle){
    const loc=gl.getAttribLocation(handle,'corner');
    if(!triangle){
      triangle=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,2,0,0,2]),gl.STATIC_DRAW);
    }else gl.bindBuffer(gl.ARRAY_BUFFER,triangle);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.disableVertexAttribArray(loc);
  }
  // A full-screen material in CSS pixels. The blade anchor follows the carousel
  // even if the user scrolls or selects a card before it has settled.
  function atmosphere(fragment,seed,photo){
    if(!gl)return null;
    const p=program(`attribute vec2 corner;varying vec2 uv;
      void main(){uv=corner;gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`,
      `precision highp float;
       varying vec2 uv;
       uniform vec2 view;
       uniform vec3 blade;
       uniform float time,seed;
       uniform sampler2D lattice;
       vec3 field(vec2 p){
         vec2 u=fract(p);
         return texture2D(lattice,(floor(p)+u*u*(3.-2.*u)+.5)/256.).rgb-.5;
       }
       float bell(float x){return exp(-x*x);}
       `+fragment);
    if(!p)throw new Error('Atmosphere shader could not link');
    const loc=k=>gl.getUniformLocation(p,k);
    const size=loc('view'),t=loc('time'),b=loc('blade');
    gl.useProgram(p);
    gl.uniform1f(loc('seed'),seed);
    if(photo)gl.uniform1i(loc('photo'),1);
    gl.activeTexture(gl.TEXTURE0);
    const grain=noise();
    return (time,anchor)=>{
      if(photo)photo();
      gl.useProgram(p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,grain);
      gl.uniform2f(size,innerWidth,innerHeight);
      gl.uniform1f(t,time);
      gl.uniform3f(b,anchor.x,anchor.y,anchor.height);
      quad(p);
    };
  }
  function release(){
    if(gl&&!gl.isContextLost()){
      for(let i=0;i<attributes;i++)gl.disableVertexAttribArray(i);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.useProgram(null);
      // Evict only between playbacks, when no render pass is using these programs.
      const limit=compact.matches?10:24;
      while(programs.size>limit){
        const oldest=programs.keys().next().value;
        gl.deleteProgram(programs.get(oldest));
        programs.delete(oldest);
      }
      for(const fb of framebuffers)gl.deleteFramebuffer(fb);
      for(const b of buffers)gl.deleteBuffer(b);
      for(const tex of textures)gl.deleteTexture(tex);
      gl.activeTexture(gl.TEXTURE0);
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);
      gl.depthMask(true);gl.depthFunc(gl.LESS);gl.clearDepth(1);
      gl.colorMask(true,true,true,true);gl.clearColor(0,0,0,0);
      gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ZERO);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    }
    buffers.length=textures.length=framebuffers.length=0;
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.className='nature-screen';
    scene=null;
    release();
    base.width=base.height=front.width=front.height=1;
  }
  function draw(now){
    if(!scene)return;
    // A frame can be timestamped just before the click that requested it.
    const reduced=reduce.matches,age=Math.max(0,now-scene.start)/1000;
    if(document.hidden||age>=(reduced?2.2:12)){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<15)return;
    // Ignore shader startup and isolated stalls. Adjust the next playback, never
    // resize live framebuffers or lower the resolution of the sword itself.
    if(scene.measure&&age>1&&now-scene.last<200){
      scene.samples++;
      scene.total+=now-scene.last;
      if(scene.samples===36){
        if(scene.total>36*42)slowScenes.add(scene.id);
        else if(scene.total<36*23)slowScenes.delete(scene.id);
        scene.measure=false;
      }
    }
    scene.last=now;
    screen.style.opacity=String(reduced?.72*smooth(age/.49)*smooth((2.2-age)/.69):smooth(age/.39)*smooth((12-age)/1.95));
    if(reduced&&scene.still)return;
    const {w,h,img,render}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const blade={x:rect.left+rect.width*.5,y:rect.top,width:rect.width,height:rect.height};
    if(scene.gpu){
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    }
    ctx.clearRect(0,0,w,h);
    ctx.save();
    render(reduced?4.72:age,blade);
    ctx.restore();
    scene.still=reduced;
  }
  function play(id,setup){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/'+id+'.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,dpr=devicePixelRatio||1;
    const measure=compact.matches&&!reduce.matches;
    const economize=measure&&slowScenes.has(id);
    const ratio=Math.min(dpr,economize?1.4:2,Math.sqrt((economize?920000:1560000)/(w*h)));
    front.width=Math.round(w*ratio);front.height=Math.round(h*ratio);
    ctx.setTransform(front.width/w,0,0,front.height/h,0,0);
    if(!gl){
      gl=base.getContext('webgl',{alpha:true,antialias:false,depth:true,premultipliedAlpha:true});
      if(gl)attributes=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    }
    // A late texture may refresh a reduced-motion still, never a later playback.
    const playback={id,w,h,img,measure,samples:0,total:0};
    function invalidate(){if(scene===playback)scene.still=false;}
    const args={w,h,img,ctx,gl:null,random,smooth,program,buffer,texture,framebuffer,noise,quad,invalidate,
      cardSampler:()=>cardSampler(img,invalidate)};
    let render;
    if(gl&&!gl.isContextLost()){
      const scale=Math.min(economize?1.25:1.85,dpr,Math.sqrt((economize?690000:1240000)/(w*h)));
      base.width=Math.round(w*scale);base.height=Math.round(h*scale);
      gl.viewport(0,0,base.width,base.height);
      try{render=setup({...args,gl,atmosphere});}
      catch(error){
        console.warn('Armory '+id+' graphics unavailable',error);
      }
      if(!render)release();
    }
    const gpu=!!render;
    base.hidden=!gpu;
    if(!render)render=setup(args);
    scene=Object.assign(playback,{render,gpu,start:performance.now(),last:0});
    screen.dataset.effect=id;
    screen.style.opacity='0';
    screen.className='nature-screen '+id+'-screen is-active';
    frame=requestAnimationFrame(draw);
  }
  base.addEventListener('webglcontextlost',event=>{
    event.preventDefault();stop();
    programs.clear();triangle=lattice=null;
  });
  base.addEventListener('webglcontextrestored',()=>{gl=null;});
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
  return (id,setup)=>document.addEventListener('armory:'+id,()=>play(id,setup));
})();
