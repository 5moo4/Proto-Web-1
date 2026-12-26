(() => {
  'use strict';
  const screen=document.createElement('div'), veil=document.createElement('canvas'), sparks=document.createElement('canvas');
  screen.className='spectral-screen';
  screen.dataset.effect='soul';
  screen.setAttribute('aria-hidden','true');
  screen.append(veil,sparks);
  document.body.append(screen);

  const ctx=sparks.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,min,max,sqrt,PI}=Math;
  const random=(a,b)=>a+Math.random()*(b-a);
  const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t);};
  let scene,frame,gl,program;

  // The same lost souls engraved in the card provide only the local density
  // and shadow detail of each apparition. Coordinates are in a 1232 x 1650 frame.
  const faces=[[529,458,78,112,-1],[695,655,78,118,1],[522,886,87,136,-1],[692,1162,75,131,1]];
  const hands=[[734,494,63,81,1],[764,900,78,74,1],[471,286,54,61,-1]];

  const vertex=`
    attribute vec2 vertex;
    uniform vec4 rect;
    uniform vec2 view;
    varying vec2 pixel;
    void main(){
      pixel=rect.xy+vertex*rect.zw;
      gl_Position=vec4(pixel/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 pixel;
    uniform sampler2D field,portrait;
    uniform vec2 view;
    uniform vec3 blade;
    uniform vec4 shape,head,atlas;
    uniform vec2 source;
    uniform float time,seed;
    uniform bool spirit;
    float bell(float x){return exp(-x*x);}
    // The R/B and G/A channel pairs are consecutive depth slices.
    vec2 wind(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec4 n=texture2D(field,(i.xy+f.xy+vec2(37.,17.)*i.z+.5)/256.);
      return mix(n.rg,n.ba,f.z)-.5;
    }
    vec2 eddy(vec3 p){
      vec2 d=wind(p);
      p.xy=mat2(1.76,1.28,-1.28,1.76)*p.xy;
      d+=.49*wind(p+13.);
      p.xy=mat2(1.96,-.98,.98,1.96)*p.xy;
      d+=.24*wind(p+27.);
      return d+.105*wind(2.13*p);
    }
    vec4 mist(vec2 p){
      float t=time;
      vec2 uv=pixel/view;
      vec2 q=p*vec2(3.6,2.1)+vec2(seed,t*.39);
      vec2 flow=eddy(vec3(q,t*.18));
      vec2 r=eddy(vec3(q*2.67+flow*2.65,5.+t*.25));
      vec2 hairs=wind(vec3(q*9.+flow*8.7+r*4.,t*.36));
      float wall=1.-smoothstep(.025,.39,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      float fade=smoothstep(.0,2.8,t);
      float fog=wall*(.11+.89*fade)*smoothstep(-.46,.57,flow.y+.55*r.x+.12*hairs.y);
      float x=abs(p.x);
      float column=bell((p.x+.04*flow.x)*11.)*bell((p.y+.02)*3.);
      float wake=abs(x-.054-.085*flow.x-.042*r.y-.012*hairs.x);
      float braid=bell(wake*26.)+.75*bell(wake*187.);
      float line=bell((flow.y+.32*r.x+.085*hairs.y)*13.);
      float glow=fog*(.27+.3*line+.39*max(0.,r.y));
      glow+=column*.37+braid*bell(p.y*2.7)*(.27+.32*r.y);
      glow*=smoothstep(.006,.041,x)+.16;
      vec3 tint=vec3(.31,.82,1.)*glow+vec3(.45,.28,.18)*glow*glow;
      float a=(.42*wall+.34*fog)*fade+glow*.42;
      return vec4(tint+vec3(.008,.022,.041)*a,min(.93,a));
    }
    vec4 wraith(){
      // Follow a curved wake back to the blade. At the leading edge, a
      // material front condenses into a face, tears apart and becomes smoke.
      float age=shape.x,phase=shape.y;
      vec2 p=(pixel-head.xy)*vec2(head.w,1.)/head.z;
      vec2 back=(source-head.xy)*vec2(head.w,1.)/head.z;
      float len=max(.02,length(back));
      vec2 axis=back/len;
      float u=dot(p,axis)/len;
      float along=clamp(u,0.,1.);
      float lateral=dot(p,vec2(axis.y,-axis.x));
      if(abs(lateral)>1.44 || u*len< -1.48 || u*len>max(1.48,1.1*len))return vec4(0.);
      float t=time;
      vec2 q=vec2(lateral*2.23,u*len*1.36+t*.65);
      vec2 swirl=eddy(vec3(q+phase,t*.31));
      vec2 stream=eddy(vec3(q*2.5+swirl*2.74,t*.41+phase));
      vec2 lace=wind(vec3(q*10.+swirl*10.+stream*4.6,t*.54));
      float n=swirl.x+.38*stream.y+.11*lace.x;
      float shift=sin(6.28*along+phase+t*1.2)*sin(along*3.14159);
      float bend=lateral+.29*shift+.57*n;
      float taper=.48-.31*along;
      float d=bend/taper;
      float body=bell(d)*(.28+.53*stream.x+.26*swirl.y);
      body+=.23*bell(d*5.)+.14*bell((d+sin(11.*u+phase)*.6)*11.);
      body+=.12*bell(d*.71)*bell(16.*(stream.x+.28*lace.y));
      body*=smoothstep(-.32,.21,u)*(1.-smoothstep(.81,1.1,u));
      float dissolve=smoothstep(.58,.98,age);
      float form=smoothstep(.0,.36,age);
      vec2 v=mat2(cos(shape.z),sin(shape.z),-sin(shape.z),cos(shape.z))*p;
      v*=vec2(1.,atlas.z/atlas.w);
      v+=swirl*(.038+.27*(1.-form)+.38*dissolve)+stream*(.008+.11*dissolve);
      float radius=length(v);
      float mask=1.-smoothstep(.29,.515,radius);
      float front=smoothstep(-.53,.06,form-dissolve-.48+.47*n-v.y*.33);
      float density=texture2D(portrait,(atlas.xy+v*atlas.zw)/vec2(1232.,1650.)).g;
      float detail=smoothstep(.17,.89,density);
      float anatomy=mask*front;
      float halo=bell(length(p+.35*swirl+.13*stream)*1.72);
      float cloud=halo*(.27+.2*n+.28*stream.y+.27*bell(14.*(n-.03)));
      float emission=(body+cloud)*(1.-.93*anatomy)+anatomy*(.03+detail*(.8+.32*detail));
      float visibility=shape.w;
      vec3 tint=vec3(.31,.84,1.)*emission+vec3(.54,.28,.2)*emission*emission;
      float a=max(.88*anatomy,.62*emission);
      return vec4(tint+vec3(.006,.04,.072)*a,min(1.,a))*visibility;
    }
    void main(){
      if(spirit) gl_FragColor=wraith();
      else gl_FragColor=mist((pixel-blade.xy)/blade.z);
    }`;

  function renderer(){
    gl=veil.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return null;
    const pipeline=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,code);gl.compileShader(shader);
      gl.attachShader(pipeline,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(pipeline);
    if(!gl.getProgramParameter(pipeline,gl.LINK_STATUS)){gl.deleteProgram(pipeline);return null;}
    gl.useProgram(pipeline);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(pipeline,'vertex');
    gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attr);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const noise=new Uint8Array(256*256*4);
    for(let i=0;i<65536;i++){
      const next=(((i+17*256)&65280)|((i+37)&255))*4;
      noise[next]=noise[4*i+2]=Math.random()*256;
      noise[next+1]=noise[4*i+3]=Math.random()*256;
    }
    for(const [i,name] of ['field','portrait'].entries()){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.uniform1i(gl.getUniformLocation(pipeline,name),i);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      const size=i?1:256;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,i?new Uint8Array(4):noise);
    }
    return Object.fromEntries(['view','rect','blade','shape','atlas','head','source','time','seed','spirit'].map(k=>[k,gl.getUniformLocation(pipeline,k)]));
  }

  function quad(x,y,w,h){
    gl.uniform4f(program.rect,x,y,w,h);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }

  function spiritWaves(){
    const waves=[];
    const flip=random(0,1)<.5?1:-1;
    const pick=Math.floor(random(0,4));
    for(let i=0;i<10;i++){
      const hand=i%3===2;
      const image=hand?hands[(pick+Math.floor(i/3))%hands.length]:faces[(pick+i)%faces.length];
      waves.push({
        image,side:flip*(i%2?1:-1),phase:random(-.4,6.5),birth:i?i*1.08+random(-.33,.17):0,
        span:random(3.58,4.5),reach:random(.36,.49),
        lift:hand?random(.14,.4):random(.26,.56),low:(i+pick)%4<2,
        height:random(.36,.66),size:random(.124,.186)*(hand?.83:1),
        angle:random(-.36,.22)
      });
    }
    return waves;
  }

  function glow(x,y,r,a){
    ctx.globalAlpha=min(1,max(0,a));
    ctx.drawImage(scene.flare,x-r,y-r,r*2,r*2);
  }
  function fallback(ghost,x,y,size,alpha,angle,side,bx,by,t){
    const {img,mask}=scene;
    const [u,v,w,h]=ghost.image;
    for(let i=0;i<43;i++){
      const p=i/43;
      const dx=size*sin(p*10+ghost.phase+t)*.19*sin(p*PI);
      glow(x+(bx-x)*p+dx,y+(by-y)*p,size*(.8-p*.52),alpha*.12);
    }
    if(!img.naturalWidth)return;
    mask.globalCompositeOperation='source-over';
    mask.clearRect(0,0,256,256);
    mask.drawImage(img,(u-w*.5)*img.naturalWidth/1232,(v-h*.5)*img.naturalHeight/1650,w*img.naturalWidth/1232,h*img.naturalHeight/1650,0,0,256,256);
    mask.globalCompositeOperation='destination-in';mask.fillRect(0,0,256,256);
    ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=alpha;
    ctx.translate(x,y);ctx.scale(side,1);ctx.rotate(angle);
    ctx.drawImage(mask.canvas,-size/2,-size*h/w/2,size,size*h/w);
    ctx.restore();
  }

  function apparitions(t,cx,y0,H){
    const {w,h,size,waves}=scene;
    for(const ghost of waves){
      const age=(t-ghost.birth)/ghost.span;
      if(age<=0||age>=1)continue;
      const {image,side,phase}=ghost;
      const drift=Math.pow(age,.68),depth=.72+.53*drift+.11*sin(age*4+phase);
      const scale=ghost.size*size*depth;
      const angle=ghost.angle+.17*sin(t*1.4+phase);
      const bx=cx+side*.043*H,by=y0+(ghost.height+(ghost.low?.117:0))*H;
      const x=bx+side*drift*(ghost.reach*w+.05*size*sin(7*age+phase));
      const lift=ghost.lift*min(h,1.52*size)*(ghost.low?.51:.77);
      const y=by-drift*lift+drift*.074*size*sin(8*age+phase);
      const alpha=smooth(age/.24)*smooth((1-age)/.34);
      if(program){
        gl.uniform4f(program.head,x,y,scale,image[4]*side);
        gl.uniform2f(program.source,bx,by);
        gl.uniform4f(program.shape,age,phase,angle,alpha);
        gl.uniform4f(program.atlas,image[0],image[1],image[2],image[3]);
        const pad=scale*1.51;
        quad(min(bx,x)-pad,min(by,y)-pad,Math.abs(bx-x)+pad*2,Math.abs(by-y)+pad*2);
      }else fallback(ghost,x,y,scale,alpha,angle,image[4]*side,bx,by,t);
      glow(x,y,scale*1.43,alpha*.31);
    }
  }
  function lights(t,cx,top,H){
    const {particles,w,h,size,seed}=scene;
    ctx.globalCompositeOperation='lighter';
    const activation=smooth(t/1.72);
    const wave=.5+.5*cos(t*3.7);
    glow(cx,top+.208*H,.22*H,.43+.27*wave);
    glow(cx,top+.81*H,.29*H,.29+.17*wave);
    for(const p of particles){
      const u=(p.start+t*p.speed)%1;
      const depth=.55+.45*sin(u*4.6+p.phase);
      const side=p.side;
      const x=cx+side*(u*u*p.spread*w+H*(.041+.097*sin(p.phase+7*u)+.04*cos(18*u+seed)));
      const y=top+H*(.86+p.lane)-u*h*.93+.056*size*cos(15*u+p.phase);
      const a=smooth(u/.22)*smooth((1-u)/.36)*(.48+.37*cos(p.phase+6*t))*(.25+depth)*activation;
      const r=p.r*(.5+depth);
      glow(x,y,6*r,.41*a);
      glow(x,y,1.41*r,a);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  }
  function render(t){
    const {w,h,img}=scene;
    const rect=img.getBoundingClientRect(),H=rect.height;
    if(!H)return;
    const cx=rect.left+rect.width*.497,top=rect.top;
    ctx.clearRect(0,0,w,h);
    if(program){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(program.blade,cx,top+H*.48,H);
      gl.uniform1f(program.time,t);
      gl.uniform1i(program.spirit,0);quad(0,0,w,h);
      gl.uniform1i(program.spirit,1);
    }else{
      for(let i=0;i<64;i++){
        const p=i/64;
        glow(cx+.11*H*sin(11*p+t+scene.seed),top+p*H,H*.26,.066);
      }
    }
    apparitions(t,cx,top,H);
    lights(t,cx,top,H);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);scene=null;
    screen.classList.remove('is-active');
    veil.width=veil.height=sparks.width=sparks.height=1;
  }
  function update(now){
    if(!scene)return;
    const t=(now-scene.start)/1000;
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(update);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(3.36);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.53)*smooth((2.2-t)/.74));
    }else{
      screen.style.opacity=String(smooth(t/.38)*smooth((12-t)/1.53));
      render(t);
    }
  }
  function play(){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/soul.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,size=min(w,h),seed=random(0,81);
    const scale=min(devicePixelRatio||1,2,sqrt(1490000/(w*h)));
    sparks.width=Math.round(w*scale);sparks.height=Math.round(h*scale);
    ctx.setTransform(sparks.width/w,0,0,sparks.height/h,0,0);
    if(!program&&location.protocol!=='file:')program=renderer();
    if(program){
      const ratio=min(scale,sqrt(1010000/(w*h)));
      veil.width=Math.round(w*ratio);veil.height=Math.round(h*ratio);
      gl.viewport(0,0,veil.width,veil.height);
      gl.uniform2f(program.view,w,h);
      gl.uniform1f(program.seed,seed);
    }
    const flare=document.createElement('canvas');flare.width=flare.height=96;
    const pen=flare.getContext('2d'),g=pen.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#efffff');g.addColorStop(.2,'rgba(149,239,255,.76)');
    g.addColorStop(.53,'rgba(55,180,226,.23)');g.addColorStop(1,'rgba(25,147,255,0)');
    pen.fillStyle=g;pen.fillRect(0,0,96,96);
    const mask=document.createElement('canvas').getContext('2d');
    mask.canvas.width=mask.canvas.height=256;
    const edge=mask.createRadialGradient(128,128,52,128,128,128);
    edge.addColorStop(0,'#fff');edge.addColorStop(1,'transparent');mask.fillStyle=edge;
    const particles=Array.from({length:Math.round(min(370,size*.51))},()=>({
      start:Math.random(),speed:random(.1,.28),lane:random(-.32,.48),phase:random(0,2*PI),
      side:Math.random()<.5?1:-1,spread:random(.16,1.18),r:random(.64,2.5)
    }));
    scene={w,h,size,img,seed,particles,mask,flare,waves:spiritWaves(),start:performance.now(),last:0};
    const pending=scene;
    function upload(){
      if(scene!==pending||!program||program.loaded)return;
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      program.loaded=true;
      scene.still=false;
    }
    if(img.naturalWidth)upload();
    else img.decode().then(upload).catch(()=>{});
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(update);
  }
  veil.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();program=null;});
  veil.addEventListener('webglcontextrestored',()=>{program=null;});
  document.addEventListener('armory:soul',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
