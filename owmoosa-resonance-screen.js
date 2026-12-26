(() => {
  'use strict';
  const screen=document.createElement('div'),lens=document.createElement('canvas'),powder=document.createElement('canvas');
  screen.className='resonance-screen';
  screen.dataset.effect='resonance';
  screen.setAttribute('aria-hidden','true');
  screen.append(lens,powder);
  document.body.append(screen);
  const ctx=powder.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {min,max,sin,cos,sqrt,PI,exp,abs}=Math;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x);};
  const shop=new Image();
  let scene,gl,shader,frame,grain;

  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice,stage;
    uniform vec2 view,seed;
    uniform vec4 blade,pulses[4];
    uniform float t,energy;
    vec3 noise3(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    void main(){
      vec2 delta=uv*view-blade.xy;
      vec2 p=delta/blade.w;
      vec2 st=delta/blade.z;
      float distanceToAxis=length(p);
      vec2 dir=p/max(.0001,distanceToAxis);
      // Two advected fields break the specular lines up into thin wisps.
      vec2 advection=p*5.8+seed-dir*t*.46;
      vec3 air=noise3(advection)+.46*noise3(advection*2.32+vec2(.28,.57)*t);
      vec2 eddy=p*16.+air.yz*1.24+seed+t*vec2(.09,.23);
      vec3 mist=noise3(eddy)+.53*noise3(eddy*2.36)+.28*noise3(eddy*5.35)+.16*noise3(eddy*11.6);
      vec3 dust=noise3(p*355.+seed-t*dir*9.);
      vec3 light=vec3(0.);
      float compress=0.,shadow=0.,shift=0.,haze=0.;
      float rough=.0053*air.r+.0023*mist.y+.00089*dust.g;
      float rim=abs(dot(dir,vec2(-.788,-.616)));
      for(int i=0;i<4;i++){
        vec4 pulse=pulses[i];
        if(pulse.y<.001)continue;
        float r=length(p*vec2(1.,pulse.w));
        float d=(pulse.x-r);
        if(d<-.1||d>.35)continue;
        float facet=dot(dir,vec2(cos(pulse.z),sin(pulse.z)));
        float spread=.019+.014*pulse.x;
        float u=(d+rough*(.4+pulse.x)+.007*facet)/spread;
        // The reflected train lags behind the compression front. Its
        // wavelengths broaden as the wave gives up energy to the air.
        float tail=u-2.45-.29*air.y;
        float bow=bell(u*1.29);
        float echo=bell(tail*1.24);
        float ring=bell(u*7.6)+.57*bell((u-.35)*12.)+.55*bell(7.7*tail);
        float decay=bell((u-3.6)*.33)*smoothstep(1.,3.1,u);
        float phase=14.*sqrt(max(0.,u+1.))+.7*mist.g;
        float oscillation=sin(phase);
        float ribbon=decay*max(0.,oscillation);
        float sparkle=max(0.,.45+air.b+mist.r*.65);
        float angle=.25+.83*pow(abs(facet),5.)+.75*rim*rim;
        float strength=pulse.y*angle*(.5+.72*sparkle);
        float crest=(bow+.47*echo+ribbon*.39);
        float pressure=pulse.y*(u*bow+.43*tail*echo+.13*oscillation*decay);
        shift+=pressure*(.044+.013*air.x);
        compress+=pulse.y*(crest+.32*decay);
        shadow+=pulse.y*(bell((u-1.19)*1.7)+.24*bell((u-3.5)*1.4));
        haze+=strength*(.47*crest+.32*bell((u-.33)*.52));
        float caustic=ring*(.41+.61*sparkle)+.53*ribbon*ribbon*ribbon;
        vec3 tint=mix(vec3(.56,.79,1.),vec3(1.,.69,.31),smoothstep(-.34,.14,air.y+.32*mist.b));
        light+=strength*(tint*(.29*crest+.67*caustic)+vec3(.61,.53,.46)*ring*ring*.42);
      }
      // Only replace pixels within a pressure gradient. Split the three
      // wavelengths slightly where the curvature is greatest.
      vec2 off=(dir*shift+.0013*compress*mist.xy)*blade.w/view;
      vec4 colour=texture2D(stage,uv+off);
      colour.r=texture2D(stage,uv+off*1.095).r;
      colour.b=texture2D(stage,uv+off*.895).b;
      float cover=colour.a*clamp(compress*1.11+abs(shift)*9.,0.,.94);
      float dim=clamp(.43*shadow+.17*haze,0.,.71);
      vec3 hazeColor=vec3(1.,.62,.29)*haze*max(0.,.165+.16*mist.y+.18*air.r);
      float body=bell(st.x*16.)*(1.-smoothstep(.285,.344,abs(st.y-.024)));
      float fillet=bell((abs(st.x)-.021)*170.)*body;
      float knot=bell((st.y+.27)*27.)*bell(st.x*17.);
      light+=vec3(1.,.83,.55)*(energy*(.33*body+.98*fillet+1.57*knot));
      float fine=pow(max(0.,dot(dir,vec2(.99,.14))),8.);
      light+=vec3(1.,.7,.34)*energy*(.5+air.g)*bell(length(st)*2.05)*(.35+fine);
      float protect=.21+.79*smoothstep(.012,.110,abs(st.x)+max(0.,abs(st.y)-.29));
      cover*=protect;
      light*=.66+.34*protect;
      gl_FragColor=vec4(colour.rgb*cover*(1.-dim)+hazeColor+light,dim+(1.-dim)*cover);
    }`;

  function init(){
    gl=lens.getContext('webgl',{alpha:true,antialias:false,depth:false,premultipliedAlpha:true});
    if(!gl||gl.isContextLost())return;
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const stage=gl.createShader(type);
      gl.shaderSource(stage,source);gl.compileShader(stage);
      gl.attachShader(program,stage);gl.deleteShader(stage);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,2,0,0,2]),gl.STATIC_DRAW);
    const corner=gl.getAttribLocation(program,'corner');
    gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    const data=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program,'stage'),1);
    const uniforms={};
    for(const name of ['t','view','seed','blade','energy','pulses[0]'])uniforms[name]=gl.getUniformLocation(program,name);
    return uniforms;
  }
  // Rebuild the optical surface only after a carousel/scroll movement or
  // image load. UI labels are separate, always available to pointer input.
  function capture(rect){
    const {w,h,atlas}=scene;
    const g=atlas.getContext('2d');
    const ready=el=>location.protocol!=='file:'&&el.naturalWidth>0&&new URL(el.src,document.baseURI).origin===location.origin;
    g.setTransform(atlas.width/w,0,0,atlas.height/h,0,0);
    g.clearRect(0,0,w,h);
    const cinema=document.documentElement.classList.contains('cinematic');
    if(!cinema&&ready(shop)){
      const s=max(w/shop.naturalWidth,h/shop.naturalHeight);
      const sw=shop.naturalWidth*s,sh=shop.naturalHeight*s;
      g.drawImage(shop,(w-sw)/2,(h-sh)/2,sw,sh);
      const veil=g.createLinearGradient(0,0,0,h);
      veil.addColorStop(0,'#07090ba6');veil.addColorStop(.45,'#0b0d1099');veil.addColorStop(1,'#100c09cb');
      g.fillStyle=veil;g.fillRect(0,0,w,h);
    }
    const cards=[...document.querySelectorAll('.weapon-card:not([hidden]) img')];
    cards.sort((a,b)=>a.parentElement.style.zIndex-b.parentElement.style.zIndex);
    for(const img of cards){
      if(!ready(img))continue;
      const r=img.getBoundingClientRect(),parent=img.parentElement;
      if(r.right<0||r.left>w)continue;
      g.globalAlpha=Number(parent.style.opacity);
      g.drawImage(img,r.left,r.top,r.width,r.height);
      // The gallery captions and shop are absent from the cinematic reflection.
      if(cinema)continue;
      g.fillStyle='#080a0f';g.globalAlpha*=Number(parent.querySelector('.card-shade').style.opacity);
      g.fillRect(r.left,r.top,r.width,r.height);
      g.globalAlpha=1;
      const shade=g.createLinearGradient(0,r.bottom-58,0,r.bottom);
      shade.addColorStop(0,'#06090d00');shade.addColorStop(1,'#06090de6');
      g.fillStyle=shade;g.fillRect(r.left,r.bottom-58,r.width,58);
    }
    try{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    }catch{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    scene.sample=rect;
  }

  function score(){
    const waves=[];
    for(let start=.12;start<10.1;start+=rnd(1.55,2.05)){
      waves.push({start,speed:rnd(.158,.194),angle:rnd(0,2*PI),ecc:rnd(.926,1.067),
        fall:rnd(.75,1),sweep:rnd(-.61,.61),r:0,k:0});
    }
    return waves;
  }
  function spray(unit,w,h){
    // Layers at different focal depths. All dust is seeded once, not
    // re-drawn at random positions, so individual grains ride each crest.
    return Array.from({length:w<650?1750:3670},(_,i)=>{
      const a=rnd(0,2*PI),d=rnd(.04,.73),z=rnd(-.23,.38);
      const near=i%38===0;
      return {x:cos(a)*d*w/unit,y:sin(a)*d*h/unit,z,
        life:rnd(1.91,4.76),offset:rnd(0,6),a,
        size:near?rnd(2,5.2):rnd(.28,1.34),lit:Math.random(),near};
    });
  }
  function haloSprite(){
    const c=document.createElement('canvas');
    c.width=c.height=96;
    const g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);
    r.addColorStop(0,'#fffff4');r.addColorStop(.065,'#fff5d3');
    r.addColorStop(.17,'#ffe2acaa');r.addColorStop(.42,'#ffb24a42');r.addColorStop(1,'#ec8c1700');
    g.fillStyle=r;g.fillRect(0,0,96,96);
    return c;
  }
  function halo(x,y,w,h,a){
    ctx.globalAlpha=min(1,max(0,a));
    ctx.drawImage(grain,x-w,y-h,2*w,2*h);
  }
  function disturbance(x,y,u,t){
    // Impulse, inertial travel and damped recoil are evaluated per grain
    // from the local arrival time, including the offset through depth.
    const {dust,active}=scene;
    for(const d of dust){
      const age=(t+d.offset)%d.life/d.life;
      const a=d.a+t*.41;
      const dx=d.x+.014*sin(a+age*4.);
      const dy=d.y-.049*age+.009*cos(a*3.);
      const radius=sqrt(dx*dx+dy*dy)+.0001;
      let gain=0,shift=0,smear=0;
      for(const wave of active){
        const front=wave.r-sqrt(dx*dx+(dy*wave.ecc)**2+d.z*d.z*.19);
        if(front<-.047||front>.23)continue;
        const b=max(0,front),speed=exp(-12*b);
        const factor=wave.k*smooth((front+.047)/.071);
        const strength=factor*speed;
        shift+=strength*sin(21*b+.58)*(.037+.047*d.lit);
        gain+=strength*(1.57+.64*cos(52*b));
        smear+=strength;
      }
      const fade=sin(PI*age)*smooth((t-radius*1.93)/.81);
      const power=min(1,(.18+gain*.82)*fade*(.45+d.lit));
      if(power<.02)continue;
      const travel=u*(1+shift/radius);
      const px=x+dx*travel,py=y+dy*travel+u*shift*d.z;
      const size=d.size*(1+d.z+.31*gain);
      if(d.near){
        halo(px,py,size*3.6,size*3.6,power*.57);
      }else{
        ctx.globalAlpha=power;
        ctx.fillStyle=d.lit>.3?'#ffe2b4':'#c0deff';
        ctx.beginPath();ctx.arc(px,py,size*.62,0,PI*2);ctx.fill();
        if(smear>.23&&d.lit>.5){
          const speed=size*smear*6.2/radius;
          ctx.lineWidth=size*.64;ctx.strokeStyle='#ffe6babb';
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-dx*speed,py-dy*speed);ctx.stroke();
        }
      }
    }
  }
  function arcs(x,y,unit,t){
    for(const wave of scene.active){
      const angle=wave.angle+wave.sweep*(t-wave.start);
      const radius=unit*wave.r;
      for(let i=0;i<8;i++){
        const a0=angle+(i%2?PI:0)+sin(i*11+wave.angle)*.79;
        const r=radius-unit*(i<2?0:(.016+.015*(i%4))*(1+wave.r*.64));
        if(r<4)continue;
        const width=.52+.38*cos(i*79+angle);
        const alfa=wave.k*smooth(r/(unit*.061))*(i<2?.64:.38);
        for(let j=0;j<3;j++){
          const path=new Path2D();
          const arc=width*(1-j*.25);
          for(let k=0;k<=56;k++){
            const a=a0+arc*(k/28-1);
            const n=.0033*sin(a*11+t*1.37)+.0012*cos(a*47-4.1*t+i)+.00064*sin(92*a-t*1.3);
            const d=r+unit*(n+.002*j+.007*cos(a-wave.angle));
            path.lineTo(x+cos(a)*d,y+sin(a)*d/wave.ecc);
          }
          ctx.strokeStyle=j?'#ffe2b1':'#ffe0b5';
          ctx.lineWidth=(j===0?.015:j===1?.0031:.0009)*unit;
          ctx.globalAlpha=alfa*(j===0?.12:j===1?.46:.86);
          ctx.stroke(path);
        }
        if(i<2){
          const px=x+cos(a0)*r,py=y+sin(a0)*r/wave.ecc;
          halo(px,py,unit*.11,unit*.11,alfa*.74);
        }
      }
      // When GPU rendering is unavailable, keep the travelling shadows
      // and translucent return waves with a continuous radial gradient.
      if(!shader){
        ctx.save();ctx.translate(x,y);ctx.scale(1,1/wave.ecc);
        ctx.globalCompositeOperation='source-over';
        const spread=unit*(.16+.055*wave.r);
        const g=ctx.createRadialGradient(0,0,max(0,radius-spread),0,0,radius+spread*.17);
        g.addColorStop(0,'#ffcc8800');g.addColorStop(.24,'#ebc59455');
        g.addColorStop(.29,'#aeceff09');g.addColorStop(.47,'#ffe5ae9a');
        g.addColorStop(.54,'#e7a96226');g.addColorStop(.7,'#25171290');
        g.addColorStop(.8,'#facc8182');g.addColorStop(.845,'#ffefc7d0');
        g.addColorStop(.86,'#fbe9c556');g.addColorStop(1,'#e9c88600');
        ctx.globalAlpha=wave.k;ctx.fillStyle=g;
        ctx.fillRect(-radius-spread,-radius-spread,2*(radius+spread),2*(radius+spread));ctx.restore();
      }
    }
  }
  function render(t){
    const {img,unit,w,h,waves,active,values,sample}=scene;
    const rect=img.getBoundingClientRect();
    const x=rect.left+rect.width/2,size=rect.height,y=rect.top+size*.487;
    active.length=0;values.fill(0);
    let energy=.18+.075*sin(t*4.);
    for(const wave of waves){
      const age=t-wave.start;
      if(age<0)continue;
      wave.r=age*wave.speed+.051*(1-exp(-4.3*age));
      if(wave.r>1.02)continue;
      wave.k=wave.fall*smooth(age/.3)*smooth((1.02-wave.r)/.46);
      energy+=wave.fall*exp(-age*3.15);
      const i=active.length*4;
      values[i]=wave.r;values[i+1]=wave.k;values[i+2]=wave.angle+wave.sweep*age;values[i+3]=wave.ecc;
      active.push(wave);
    }
    if(shader){
      if(!sample||abs(rect.top-sample.top)+abs(rect.left-sample.left)+abs(rect.height-sample.height)>1.26)capture(rect);
      gl.uniform4f(shader.blade,x,y,size,unit);gl.uniform1f(shader.t,t);
      gl.uniform1f(shader.energy,energy);gl.uniform4fv(shader['pulses[0]'],values);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    arcs(x,y,unit,t);
    disturbance(x,y,unit,t);
    // Brief reflected light at the guard and in the fractured stone.
    halo(x,y-size*.267,size*.66,size*.017,energy*.94);
    halo(x,y-size*.267,size*.153,size*.153,energy+.14);
    halo(x,y+size*.367,size*.37,size*.057,energy*.94);
    halo(x,y+size*.367,size*.17,size*.17,energy+.12);
    if(!shader)halo(x,y,size*.09,size*.51,energy+.13);
    ctx.restore();
  }

  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');scene=null;
    lens.width=lens.height=powder.width=powder.height=1;
    if(shader)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  function draw(now){
    if(!scene)return;
    const t=(now-scene.start)/1000;
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.22);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.55)*smooth((2.2-t)/.81));
    }else{
      screen.style.opacity=String(smooth(t/.34)*smooth((12-t)/1.85));
      render(t);
    }
  }
  function play(){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/resonance.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,unit=sqrt(w*h);
    const ratio=min(devicePixelRatio||1,2,sqrt(1580000/(w*h)));
    powder.width=Math.round(w*ratio);powder.height=Math.round(h*ratio);
    ctx.setTransform(powder.width/w,0,0,powder.height/h,0,0);
    if(!grain)grain=haloSprite();
    if(!shader)shader=init();
    scene={w,h,img,unit,waves:score(),dust:spray(unit,w,h),active:[],values:new Float32Array(16),last:0};
    if(shader){
      const scale=min(1.76,sqrt(1190000/(w*h)));
      lens.width=Math.round(w*scale);lens.height=Math.round(h*scale);
      gl.viewport(0,0,lens.width,lens.height);
      gl.uniform2f(shader.view,w,h);gl.uniform2f(shader.seed,rnd(1,200),rnd(1,200));
      const atlas=scene.atlas=document.createElement('canvas');
      atlas.width=lens.width;atlas.height=lens.height;
      if(!shop.src)shop.src='./assets/armory/shop.webp';
      const pending=scene;
      for(const el of [shop,...document.querySelectorAll('.weapon-card:not([hidden]) img')]){
        if(!el.naturalWidth)el.decode().then(()=>{
          if(scene===pending){scene.sample=null;scene.still=false;}
        }).catch(()=>{});
      }
    }
    scene.start=performance.now();
    screen.style.opacity='0';screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  lens.addEventListener('webglcontextlost',e=>{e.preventDefault();shader=null;stop();});
  lens.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:resonance',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  reduce.addEventListener('change',stop);
})();
