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

  // Link the selected sword's materials during the gesture. Defer blocking
  // status checks until the actual draw. No model, audio or scene is created.
  const prepared=new Map();
  let pendingId;
  function context(){
    if(!gl){
      base.width=base.height=1;
      gl=base.getContext('webgl',{alpha:true,antialias:false,depth:true,premultipliedAlpha:true});
      if(gl)attributes=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    }
    return gl&&!gl.isContextLost();
  }
  function link(vertex,fragment){
    const handle=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,source);
      gl.compileShader(part);
      gl.attachShader(handle,part);
      gl.deleteShader(part);
    }
    gl.linkProgram(handle);
    return handle;
  }
  function discardPending(){
    for(const handle of prepared.values())gl.deleteProgram(handle);
    prepared.clear();
  }
  function queue(vertex,fragment){
    const key=vertex+'\n'+fragment;
    if(!programs.has(key)&&!prepared.has(key))prepared.set(key,link(vertex,fragment));
  }
  function program(vertex,fragment){
    const key=vertex+'\n'+fragment;
    if(programs.has(key)){
      const cached=programs.get(key);
      programs.delete(key);
      programs.set(key,cached);
      return cached;
    }
    const handle=prepared.get(key)||link(vertex,fragment);
    prepared.delete(key);
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS)){
      const log=(gl.getAttachedShaders(handle)||[]).map(s=>gl.getShaderInfoLog(s)).filter(Boolean);
      console.warn('Armory material unavailable',gl.getProgramInfoLog(handle),...log);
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
  function skyProgram(fragment,compile){
    return compile(`attribute vec2 corner;varying vec2 uv;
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
  }
  function atmosphere(fragment,seed,photo){
    if(!gl)return null;
    const p=skyProgram(fragment,program);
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
  // Mirror the actor vertex transform for point lights, contacts and trails.
  // Local rig landmarks stay attached when the figure banks or crosses the screen.
  function landmark(at,pose,focus,x,y,z){
    const [pan,tilt,bank,flip]=pose,{cos,sin}=Math;
    x*=flip;
    const u=x*cos(pan)+z*sin(pan),v=z*cos(pan)-x*sin(pan);
    const up=y*cos(tilt)-v*sin(tilt);
    const depth=focus-at[2]-at[3]*(y*sin(tilt)+v*cos(tilt));
    const scale=at[3]/depth;
    const dx=at[0]-innerWidth*.5,dy=at[1]-innerHeight*.5;
    const d=(focus-at[2])/depth;
    return [innerWidth*.5+dx*d+focus*scale*(u*cos(bank)-up*sin(bank)),
            innerHeight*.5+dy*d-focus*scale*(u*sin(bank)+up*cos(bank)),scale*focus];
  }

  // One auxiliary pass for the large creatures and relics. Coordinates are
  // world-space pixels, positive Y up. Texture unit 3 holds the current atlas.
  function actorProgram(deform,material,compile){
    const vertex=`
    precision highp float;
    attribute vec3 point;
    attribute vec2 mapUV;
    attribute vec4 normal,tangent;
    uniform vec2 view;
    uniform vec4 at,pose,motion,light;
    uniform float t,focus;
    uniform lowp int motes;
    varying vec4 tex,axis;
    varying vec3 local,world,face;
    mat2 spin(float a){
      float c=cos(a),s=sin(a);return mat2(c,s,-s,c);
    }
    mat3 yaw(float a){
      float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);
    }
    mat3 pitch(float a){
      float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);
    }
    mat3 roll(float a){
      float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);
    }
    float hash(vec3 p){
      p=fract(p*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    // DEFORM
    void main(){
      local=point;
      vec3 p=point;
      mat3 R=mat3(1.);
      float energy=1.;
      gl_PointSize=1.;
      deform(p,R,energy);
      mat3 mirror=mat3(pose.w,0.,0.,0.,1.,0.,0.,0.,1.);
      mat3 model=roll(pose.z)*pitch(pose.y)*yaw(pose.x)*mirror;
      mat3 axes=model*R;
      world=model*p*at.w;
      face=axes*normal.xyz;
      axis=vec4(axes*tangent.xyz,tangent.w*pose.w);
      tex=vec4(mapUV,normal.w<0.?.72:normal.w,energy);
      float plane=1.-at.z/focus;
      vec2 center=vec2(at.x-.5*view.x,.5*view.y-at.y)*plane;
      world+=vec3(center,at.z);
      gl_Position=vec4(2.*world.xy/view,-world.z/focus,1.-world.z/focus);
    }
    `.replace('// DEFORM',deform);
    const fragment=`
    precision highp float;
    uniform vec2 view,pixel;
    uniform vec3 blade;
    uniform vec4 at,pose,motion,light;
    uniform float t,focus,fade;
    uniform lowp int motes;
    uniform sampler2D atlas,lattice;
    varying vec4 tex,axis;
    varying vec3 local,world,face;
    vec2 pos,st;
    vec3 V,N,albedo;
    float rough,rim;
    vec3 noiseAt(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    float sat(float x){return clamp(x,0.,1.);}
    float spec(vec3 l,float gloss){return pow(max(0.,dot(N,normalize(V+l))),gloss);}
    float swordGap(float width,float guard,float span){
      float y=st.y;
      float taper=1.-smoothstep(.68,.90,y);
      float edge=mix(.016,width,smoothstep(guard-.04,guard,y))*taper;
      edge+=span*bell((y-guard)*47.);
      return smoothstep(edge,edge+.016,abs(st.x)+max(0.,abs(y-.44)-.43));
    }
    // MATERIAL
    void main(){
      pos=gl_FragCoord.xy*pixel;
      pos.y=view.y-pos.y;
      st=(pos-blade.xy)/blade.z;
      if(motes!=0){
        vec2 p=gl_PointCoord*2.-1.;
        float e=tex.w*fade*(1.-smoothstep(.0,1.,dot(p,p)));
        gl_FragColor=vec4(sparks()*e,e*.26);
        return;
      }
      vec2 tc=clamp(tex.xy,.002,.998)*vec2(1.,.5);
      albedo=texture2D(atlas,tc).rgb;
      vec3 detail=texture2D(atlas,tc+vec2(.0,.5)).rgb;
      vec3 F=normalize(face);
      vec3 T=normalize(axis.xyz-F*dot(F,axis.xyz)+vec3(.00001));
      vec3 B=axis.w*cross(F,T);
      vec2 slope=detail.rg*2.-1.;
      N=normalize(F*sqrt(max(.13,1.-dot(slope,slope)))+T*slope.x+B*slope.y);
      rough=clamp(mix(tex.z,detail.b,.75),.05,1.);
      V=normalize(vec3(.0,.0,focus)-world);
      rim=1.-sat(dot(N,V));
      vec4 c=shade();
      float a=fade*sat(c.a);
      if(a<.003)discard;
      gl_FragColor=vec4(max(vec3(0.),c.rgb)*a,a);
    }
    `.replace('// MATERIAL',material);
    return compile(vertex,fragment);
  }
  function actorPass(playback,deform,material){
    const p=actorProgram(deform,material,program);
    if(!p||location.protocol==='file:')return ()=>()=>{};
    const {w,h}=playback;
    const attr=['point','mapUV','normal','tangent'].map(k=>gl.getAttribLocation(p,k));
    const u=Object.fromEntries(['at','pose','motion','light','t','focus','blade','fade','motes','view','pixel','atlas','lattice']
       .map(k=>[k,gl.getUniformLocation(p,k)]));
    gl.useProgram(p);
    gl.uniform2f(u.view,w,h);
    gl.uniform2f(u.pixel,w/gl.drawingBufferWidth,h/gl.drawingBufferHeight);
    // Keep unit 0 free for the blood surface's density texture.
    gl.uniform1i(u.lattice,4);gl.uniform1i(u.atlas,3);
    // On the scribe's desk the bound folios and the loose leaves share their ink.
    const page=gl.getUniformLocation(p,'manuscript');
    if(page!==null)gl.uniform1i(page,1);
    gl.activeTexture(gl.TEXTURE4);noise();gl.activeTexture(gl.TEXTURE0);
    return name=>{
      let mesh,arrival=0;
      const current=()=>scene===playback&&scene.gpu;
      loadArmoryRelic(gl,name,3,current,{buffer,texture}).then(model=>{
        if(!model||!current())return;
        mesh=model;
        arrival=(performance.now()-playback.start)/1000;
        playback.still=false;
      }).catch(()=>{/* The environment continues without the optional figure. */});
      const render=(t,b,at,pose,motion,light,opacity,focal,scatter=false)=>{
        if(!mesh||opacity<=.001)return;
        // Blend in a late arrival without stalling the water, wind or SFX.
        const fade=opacity*(reduce.matches?1:smooth((t-arrival)/.58));
        if(fade<=.001)return;
        gl.useProgram(p);
        mesh.bind(...attr);
        gl.uniform1f(u.t,t);gl.uniform1f(u.fade,fade);
        gl.uniform1f(u.focus,focal);
        gl.uniform3f(u.blade,b.x,b.y,b.height);
        gl.uniform4fv(u.at,at);gl.uniform4fv(u.pose,pose);
        gl.uniform4fv(u.motion,motion);gl.uniform4fv(u.light,light);
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
        gl.uniform1i(u.motes,0);
        // Retain only the foremost surface during materialisation.
        gl.colorMask(false,false,false,false);mesh.draw();
        gl.colorMask(true,true,true,true);mesh.draw();
        gl.depthFunc(gl.LESS);
        if(scatter){
          gl.depthMask(false);gl.uniform1i(u.motes,1);
          gl.blendFunc(gl.ONE,gl.ONE);
          gl.drawArrays(gl.POINTS,0,mesh.points);
          gl.depthMask(true);
        }
        for(const a of attr)gl.disableVertexAttribArray(a);
        gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
        return fade;
      };
      render.ready=()=>!!mesh;
      return render;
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
  function play(id,setup,cue){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/'+id+'.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,dpr=devicePixelRatio||1;
    const measure=compact.matches&&!reduce.matches;
    const economize=measure&&slowScenes.has(id);
    const ratio=Math.min(dpr,economize?1.4:2,Math.sqrt((economize?920000:1560000)/(w*h)));
    front.width=Math.round(w*ratio);front.height=Math.round(h*ratio);
    ctx.setTransform(front.width/w,0,0,front.height/h,0,0);
    context();
    if(pendingId!==id&&prepared.size)discardPending();
    // A late texture may refresh a reduced-motion still, never a later playback.
    const playback={id,w,h,img,measure,samples:0,total:0};
    function invalidate(){if(scene===playback)scene.still=false;}
    let pan;
    const args={w,h,img,ctx,gl:null,random,smooth,program,buffer,texture,framebuffer,noise,quad,invalidate,
      landmark,actor:(deform,material)=>actorPass(playback,deform,material),
      spatial:keys=>{pan=keys;},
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
    if(cue&&pan&&!reduce.matches){cue.start=scene.start;cue.pan=pan;}
    screen.dataset.effect=id;
    screen.style.opacity='0';
    screen.className='nature-screen '+id+'-screen is-active';
    frame=requestAnimationFrame(draw);
  }
  base.addEventListener('webglcontextlost',event=>{
    event.preventDefault();stop();
    prepared.clear();programs.clear();triangle=lattice=null;
  });
  base.addEventListener('webglcontextrestored',()=>{gl=null;});
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',()=>{stop();discardPending();});
  reduce.addEventListener('change',stop);
  const materials=new Map();
  function register(id,setup,prepare){
    if(prepare)materials.set(id,prepare);
    document.addEventListener('armory:'+id,event=>play(id,setup,event.detail));
  }
  register.prepare=id=>{
    if(scene||document.hidden||!materials.has(id)||!context())return;
    // A cancelled double tap may never draw. Hold at most one pending set.
    if(prepared.size&&id===pendingId)return;
    discardPending();
    pendingId=id;
    materials.get(id)({
      program:queue,
      atmosphere:fragment=>skyProgram(fragment,queue),
      actor:(deform,material)=>actorProgram(deform,material,queue)
    });
    if(prepared.size)gl.flush();
  };
  return register;
})();
