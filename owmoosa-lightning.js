(() => {
  'use strict';

  const screen=document.createElement('div');
  const sky=document.createElement('canvas'), arcs=document.createElement('canvas');
  screen.className='lightning-screen';
  screen.setAttribute('aria-hidden','true');
  screen.append(sky,arcs);
  document.body.append(screen);
  const ctx=arcs.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,max,min,abs,exp,hypot,PI}=Math;
  const rand=(a,b)=>a+(b-a)*Math.random();
  const clamp=x=>min(1,max(x,0));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=x=>exp(-x*x);
  const mix=(a,b,x)=>a+(b-a)*x;
  const lerp=(a,b,x)=>[mix(a[0],b[0],x),mix(a[1],b[1],x),mix(a[2],b[2],x)];
  const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  let gl,weather,scene,frame;

  // Each octave of the cloud field samples two consecutive slices of
  // periodic volume noise packed into a 2D texture.
  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(corner,0.,1.);
      uv=vec2(corner.x,-corner.y)*.5+.5;
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice;
    uniform vec2 aspect, wind, blade;
    uniform float time, charge;
    uniform vec3 lamps[6];
    float noise(vec3 p){
      vec3 cell=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 adr=cell.xy+vec2(37.,17.)*cell.z+f.xy;
      vec2 slices=texture2D(lattice,(adr+.5)/256.).rg;
      return mix(slices.x,slices.y,f.z);
    }
    float cloud(vec3 p){
      float den=0.,weight=.47;
      for(int j=0;j<6;j++){
        den+=noise(p)*weight;
        p.xy=mat2(1.63,1.24,-1.24,1.63)*p.xy;
        p.z=p.z*2.03+.23;
        weight*=.55;
      }
      return den;
    }
    void main(){
      vec2 pos=uv*aspect;
      vec2 edge=min(uv,1.-uv);
      vec2 d=(pos-blade)*vec2(1.,.67);
      float rim=1.-smoothstep(.01,.40,min(edge.x,edge.y));
      float veil=smoothstep(.12,.54,length(d));
      float scatter=0.;
      for(int i=0;i<6;i++){
        vec2 v=pos-lamps[i].xy;
        scatter+=lamps[i].z/(1.+dot(v,v)*42.);
      }
      vec3 p=vec3(pos*5.4-wind*time,time*.098);
      float warp=noise(p*.93);
      p.xy+=vec2(warp,noise(p*1.83))*1.12;
      float density=0.,light=0.,trans=1.;
      // Front-to-back integration. Denser banks occlude the lit layers behind.
      for(int i=0;i<4;i++){
        float f=float(i);
        float body=cloud(p);
        float amount=smoothstep(.42,.68,body+.088*rim-.06)*.69;
        float ridge=clamp(.45+(body-noise(p+vec3(.074,.045,-.19)))*1.65,.02,1.);
        float spark=.29+scatter*(.72+.33*f);
        light+=trans*amount*ridge*spark*(1.32-.21*f);
        density+=trans*amount;
        trans*=1.-amount;
        p+=vec3(.10,-.08,.38);
        p.xy*=.973;
      }
      float alpha=(.13+density*.71)*veil*charge;
      vec3 cold=vec3(.008,.014,.048)*density;
      vec3 blue=vec3(.38,.55,.88)*light+vec3(.043,.093,.24)*scatter;
      vec3 silver=vec3(.66,.76,1.)*max(0.,light-.49)*.86;
      gl_FragColor=vec4((cold+blue+silver)*veil*charge,alpha);
    }`;

  function initWeather(){
    gl=sky.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return;
    const program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,src);gl.compileShader(part);gl.attachShader(program,part);gl.deleteShader(part);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
    gl.useProgram(program);
    const slot=gl.getAttribLocation(program,'corner');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,2,gl.FLOAT,false,0,0);
    const data=new Uint8Array(256*256*4);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const k=rand(0,256);
      data[(x+y*256)*4]=k;
      data[(x+y*256)*4+3]=255;
      data[(((x-37)&255)+((y-17)&255)*256)*4+1]=k;
    }
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return Object.fromEntries(['aspect','wind','blade','time','charge','lamps[0]'].map(k=>[k,gl.getUniformLocation(program,k)]));
  }

  // World units are CSS pixels at the sword's depth. Positive z approaches
  // the lens. A shared joint is projected identically for trunk and branch.
  function project([x,y,z]){
    const {w,h,focal,dx,dy}=scene;
    const k=focal/(focal-z);
    return [w*.5+(x-w*.5)*k+dx,y*k+h*.5*(1-k)+dy,k];
  }

  // Subdivide in 3D. Irregular step lengths and correlated offsets leave some
  // channels almost straight and give others abrupt, forked changes of course.
  function split(a,b,span,depth,out){
    if(!depth||length(a,b)<2.4){out.push(b);return;}
    const p=lerp(a,b,rand(.31,.69));
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const shift=span*rand(-1,1);
    p[0]-=sin(angle)*shift;p[1]+=cos(angle)*shift;p[2]+=span*rand(-.56,.56);
    split(a,p,span*rand(.39,.61),depth-1,out);
    split(p,b,span*rand(.39,.61),depth-1,out);
  }
  function channel(root,knots,birth,duration,width,level,roughness){
    const path=[knots[0]];
    for(let i=1;i<knots.length;i++){
      const a=knots[i-1],b=knots[i];
      split(a,b,length(a,b)*roughness,level===0?7:5,path);
    }
    const distance=[0];
    for(let i=1;i<path.length;i++)distance.push(distance[i-1]+length(path[i-1],path[i]));
    const total=distance.at(-1)||1;
    const phase=rand(0,6.28);
    // Arc-length based timing keeps fork ignition locked to the moving front.
    const arrival=distance.map(d=>birth+duration*d/total);
    const points=path.map(project);
    const bolt={arrival,points,path,birth,duration,width,phase,level};
    root.channels.push(bolt);
    if(level>=2||total<42)return;
    const count=level===0?min(14,Math.ceil(total/56)):Math.floor(rand(1,3.9));
    for(let i=0;i<count;i++){
      const at=Math.floor((.07+.82*(i+Math.random())/count)*(path.length-1));
      const origin=path[at],next=path[min(path.length-1,at+5)];
      const angle=Math.atan2(next[1]-origin[1],next[0]-origin[0])+(Math.random()<.5?1:-1)*rand(.42,1.22);
      const reach=min(scene.short*.27,total*rand(.062,.24))*(level===1?1.4:1);
      const end=[origin[0]+cos(angle)*reach,origin[1]+sin(angle)*reach,origin[2]+rand(-.7,.7)*reach];
      channel(root,[origin,end],arrival[at]+rand(.006,.07),min(.83,duration*reach/total*rand(1.1,2.5)),width*rand(.28,.63),level+1,.255);
    }
  }

  function strike(knots,start,duration,width,fade,roughness=.22){
    const root={start,contact:start+duration,fade,channels:[]};
    channel(root,knots,start,duration,width,0,roughness);
    scene.strikes.push(root);
  }

  function buildStorm(){
    const {w,h,short:s,cx,guard,tip,pommel,wing,blade}=scene;
    const side=Math.random()<.5?1:-1;
    const border=sign=>w*(sign<0?-.07:1.07);
    const cloud=(sign,at)=>[w*(.5+sign*(w<650?rand(.385,.49):rand(.29,.43))),h*at,-s*rand(.09,.22)];
    const scale=clamp(s/900)*.36+.66;
    const edge=(sign,at)=>[border(sign),h*at,s*rand(.07,.24)];
    const gem=[cx,pommel,0],ground=[cx,tip,0];
    const quillon=sign=>[cx+sign*wing,guard+blade*.011,0];
    // The first leaders approach the weapon. Its two silver quillons then
    // release separate discharges and the tip grounds the stored charge.
    strike([cloud(side,-.14),cloud(side,.14),gem],.08,1.48,1.78*scale,1.35);
    strike([cloud(-side,-.10),cloud(-side,.19),edge(-side,.68)],.41,1.88,1.4*scale,1.47);
    for(const sign of [side,-side]){
      const delay=sign===side?0:.56;
      const elbow=[cx+w*rand(.23,.35)*sign,guard+h*rand(-.18,.14),s*rand(.04,.21)];
      const top=cloud(sign,-.16);
      strike([quillon(sign),elbow,top],1.38+delay,1.72+rand(-.21,.32),1.84*scale,1.83);
      const floor=[cx+sign*w*rand(.28,.46),h*1.15,s*rand(.04,.14)];
      const ledge=[cx+sign*w*rand(.24,.37),tip-rand(.01,.13)*h,s*rand(.02,.17)];
      strike([ground,ledge,floor],2.75+delay,1.36,1.68*scale,1.53);
      strike([edge(sign,rand(.73,.94)),cloud(sign,rand(.33,.51)),cloud(sign,-.17)],4.61+delay,1.82,1.44*scale,1.86);
      strike([cloud(sign,-.17),cloud(sign,rand(.16,.33)),quillon(sign)],6.32+delay,1.55,1.94*scale,1.35);
      strike([ground,[cx+w*rand(.21,.31)*sign,tip+h*.066,s*.11],edge(sign,rand(.62,.95))],7.99+delay,1.18,1.74*scale,1.23);
    }
    // Short-lived, independent arcs bridge small gaps around the actual blade.
    for(let i=0;i<34;i++){
      const sign=i%2?1:-1;
      const t=.18+i*.28+rand(0,.24);
      const y=rand(guard,tip-blade*.16);
      const a=sign*blade*.024;
      const center=[cx+a*rand(2.3,5.1),y+blade*.06,blade*.031];
      strike([[cx+a,y,0],center,[cx+a,y+blade*rand(.1,.21),0]],t,rand(.15,.39),rand(.46,.93),.43,.31);
    }
    for(let i=0;i<4;i++){
      const a=blade*.019*(i%2?1:-1);
      const hilt=[cx+a,guard,0];
      strike([gem,[cx+a*1.42,pommel+blade*.086,0],hilt],.13+i*2.5,.59,.85,.91,.14);
      strike([quillon(i%2?1:-1),hilt,[cx+a*2.4,guard+blade*.38,0],ground],.65+i*2.5,.71,1.04,1.24,.109);
    }
    for(const root of scene.strikes){
      const p=root.channels[0].path;
      const source=root.start>7.8?ground:p.at(-1);
      if(root.channels[0].width<1.1||source[0]<0||source[0]>w)continue;
      spray(source,root.contact);
    }
    spray(ground,4.4);spray(ground,8.67);
  }

  function spray(origin,time){
    const {sparks,short:s}=scene;
    for(let i=0;i<24;i++){
      const angle=rand(-PI,.22);
      const speed=s*rand(.064,.46);
      sparks.push({origin,start:time+rand(-.04,.17),life:rand(.27,1.14),
        vx:speed*cos(angle),vy:speed*sin(angle),vz:s*rand(-.25,.41),size:rand(.55,1.84)});
    }
  }

  function radial(stops){
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=192;
    const c=sprite.getContext('2d'),gradient=c.createRadialGradient(96,96,0,96,96,96);
    for(const [at,col] of stops)gradient.addColorStop(at,col);
    c.fillStyle=gradient;c.fillRect(0,0,192,192);
    return sprite;
  }
  const halo=radial([[0,'#d3f2ff'],[.046,'#8dbfffed'],[.16,'#447effa6'],[.37,'#2a54dd59'],[.7,'#253ad016'],[1,'#191ad000']]);
  const soft=radial([[0,'#dbeeff'],[.14,'#aaccffba'],[.5,'#6398ff44'],[1,'#494dff00']]);
  function flare(img,x,y,rx,ry,power){
    if(power<=.004)return;
    ctx.globalAlpha=clamp(power);
    ctx.drawImage(img,x-rx,y-ry,rx*2,ry*2);
  }
  function sparkFlight(t){
    const {sparks,short:s}=scene;
    for(const {origin,start,life,vx,vy,vz,size} of sparks){
      const age=t-start;
      if(age<0||age>life)continue;
      const k=(1-exp(-age*2.4))*.417;
      const [x,y,z]=project([origin[0]+vx*k,origin[1]+vy*k+s*.19*age*age,origin[2]+vz*k]);
      const r=size*z;
      const a=smooth((1-age/life)*1.7);
      flare(halo,x,y,r*9,r*9,a*.68);
      ctx.globalAlpha=a;ctx.lineWidth=r;ctx.strokeStyle='#e4f7ff';
      ctx.beginPath();ctx.moveTo(x,y);
      const trail=exp(-age*2.4)*.026*z;
      ctx.lineTo(x-vx*trail,y-vy*trail-.01*s*age);
      ctx.stroke();
    }
  }
  // Each leader advances in steps and keeps a dim ionised channel behind it.
  // When contact is made, a faster return stroke follows that exact path.
  function plot(root,bolt,t,energy){
    const {points,arrival,level,width,phase,birth,duration}=bolt;
    const age=t-birth;
    if(age<=0)return;
    const until=max(birth,t-.014*(1-cos(37*age+phase)));
    let count=1;
    while(count<points.length&&arrival[count]<until)count++;
    const a=points[count-1];
    const end=count===points.length?a:lerp(a,points[count],clamp((until-arrival[count-1])/(arrival[count]-arrival[count-1])));
    const echo=bell((t-root.contact-.19)/.135);
    const power=energy*(level===0?1:level===1?.75:.53)*(.8+.2*sin(t*7.14+phase));
    if(power<.012)return;
    // Taper branches and vary thickness with depth. The head and the return
    // pulse are bright only on the short part of the channel carrying them.
    const group=level===0?12:16;
    for(let i=0;i<count;i+=group){
      const j=min(i+group,count);
      const u=(arrival[i]-birth)/duration;
      const hot=bell((t-arrival[i]-.12)/.24);
      const back=bell((t-root.contact-.25*(1-u))/.121);
      const radius=width*points[i][2]*(1-.24*level*u)*(1+.15*cos(i*1.37+phase));
      const intensity=power*(.58+hot*.68+back*1.28+echo*.32);
      ctx.beginPath();ctx.moveTo(points[i][0],points[i][1]);
      for(let k=i+1;k<j;k++)ctx.lineTo(points[k][0],points[k][1]);
      const q=j===count?end:points[j];
      ctx.lineTo(q[0],q[1]);
      stroke(radius*11,'#2346d4',intensity*.048);
      stroke(radius*6.2,'#2d55eb',intensity*.095);
      stroke(radius*3.68,'#578cff',intensity*.26);
      stroke(radius*1.86,'#95baff',intensity*.61);
      stroke(radius,'#f5fdff',intensity*1.28);
      if(!level){
        const r=radius*(39+12*sin(i*2.19+phase));
        flare(halo,q[0],q[1],r,r,intensity*.43);
      }
    }
    if(age<duration&&width>.61){
      const r=(level===0?26:12)*width*end[2];
      flare(halo,end[0],end[1],r,r,power*.98);
      flare(soft,end[0],end[1],r*.14,r*.14,power);
    }
  }
  function stroke(width,color,power){
    ctx.globalAlpha=clamp(power);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }

  function render(t){
    const {w,h,short:s,strikes,img,blade,cx,guard,tip,pommel,lamps,wind}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const dx=rect.left+rect.width*.5-cx,dy=rect.top+rect.height*.231-guard;
    // During a scroll or an unfinished carousel transition, the arcs follow
    // the moving contact points without re-randomising the storm.
    if(abs(dx-scene.dx)+abs(dy-scene.dy)>.35){
      scene.dx=dx;scene.dy=dy;
      for(const root of strikes)for(const bolt of root.channels)bolt.points=bolt.path.map(project);
    }
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.lineJoin=ctx.lineCap='round';
    const power=smooth(t/.74)*smooth((11.75-t)/1.74);
    const coreX=cx+dx,coreY=guard+dy;
    lamps.fill(0);
    let cursor=0,charge=0;
    for(const root of strikes){
      const age=t-root.start;
      const since=t-root.contact;
      if(age<0||since>root.fade)continue;
      const energy=smooth(age/.14)*smooth((root.fade-since)/root.fade);
      const main=root.channels[0];
      for(const bolt of root.channels)plot(root,bolt,t,energy);
      if(main.width<1.1)continue;
      const p=main.points;
      const fraction=clamp(age/main.duration);
      const peak=bell((since-.115)/.217);
      charge=max(charge,peak);
      const strength=energy*(.57+.81*peak);
      if(cursor<lamps.length){
        const stop=main.arrival.findIndex(a=>a>t);
        const k=stop<0?p.length-1:stop;
        const q=lerp(p[k-1],p[k],clamp((t-main.arrival[k-1])/(main.arrival[k]-main.arrival[k-1])));
        lamps[cursor++]=q[0]/s;lamps[cursor++]=q[1]/s;lamps[cursor++]=strength;
        if(!weather)flare(halo,q[0],q[1],s*.62,s*.51,strength*.58);
      }
      const at=p.at(-1);
      if(fraction>.82){
        flare(halo,at[0],at[1],s*.30,s*.27,peak*.93);
        flare(soft,at[0],at[1],s*.16,s*.006,peak*.78);
      }
    }
    if(weather){
      gl.uniform2f(weather.aspect,w/s,h/s);
      gl.uniform2f(weather.wind,wind,.013);
      gl.uniform2f(weather.blade,coreX/s,(coreY+.21*blade)/s);
      gl.uniform1f(weather.time,t);
      gl.uniform1f(weather.charge,power);
      gl.uniform3fv(weather['lamps[0]'],lamps);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    sparkFlight(t);
    const bloom=power*(.43+charge*.29+.11*sin(3.2*t));
    const r=min(s*.46,blade*.56);
    flare(halo,coreX,coreY,r,r,bloom);
    flare(soft,coreX,coreY,r*1.29,r*.026,bloom);
    flare(soft,coreX,coreY,r*.067,r*.067,bloom*1.3);
    flare(halo,coreX,pommel+dy,r*.33,r*.33,power*(.34+.21*cos(5*t)));
    flare(soft,coreX,(tip+guard)*.5+dy,blade*.061,blade*.38,bloom*.72);
    const travel=(t*.7)%1;
    const contact=dy+mix(guard,tip,travel);
    flare(halo,coreX,contact,r*.41,r*.48,power*.55*sin(PI*travel));
    flare(halo,coreX,tip+dy,r*.78,r*.39,bloom);
    flare(soft,coreX,tip+dy,r*.44,r*.04,bloom*.7);
  }

  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    scene=null;
    sky.width=arcs.width=sky.height=arcs.height=1;
  }
  function tick(now){
    if(!scene)return;
    const t=(now-scene.start)/1000;
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(tick);
    if(now-scene.previous<16)return;
    scene.previous=now;
    if(reduce.matches){
      if(!scene.still){render(3.62);scene.still=true;}
      screen.style.opacity=String(.67*smooth(t/.55)*smooth((2.2-t)/.76));
    }else{
      screen.style.opacity=String(smooth(t/.4)*smooth((12-t)/1.85));
      render(t);
    }
  }
  function play(){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/lightning.webp"]');
    if(!img||!ctx||document.hidden)return;
    const card=img.getBoundingClientRect();
    const w=innerWidth,h=innerHeight,s=min(w,h),scale=min(devicePixelRatio||1,2,Math.sqrt(1850000/(w*h)));
    const cx=card.width?card.left+card.width*.5:w*.5;
    const blade=card.height||h*.41,y=card.height?card.top:(h-blade)*.5;
    arcs.width=Math.round(w*scale);arcs.height=Math.round(h*scale);
    ctx.setTransform(arcs.width/w,0,0,arcs.height/h,0,0);
    if(!weather)weather=initWeather();
    if(weather){
      const ratio=min(.68,Math.sqrt(325000/(w*h)));
      sky.width=Math.round(w*ratio);sky.height=Math.round(h*ratio);
      gl.viewport(0,0,sky.width,sky.height);
    }
    scene={w,h,short:s,blade,cx,guard:y+blade*.231,tip:y+blade*.795,pommel:y+blade*.043,
      wing:blade*.096,img,strikes:[],sparks:[],dx:0,dy:0,focal:max(w,h)*1.25,
      lamps:new Float32Array(18),wind:rand(.054,.124)*(Math.random()<.5?1:-1),previous:0};
    buildStorm();
    scene.start=performance.now();
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(tick);
  }
  document.addEventListener('armory:lightning',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
  sky.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();weather=null;});
  sky.addEventListener('webglcontextrestored',()=>{weather=null;});
})();
