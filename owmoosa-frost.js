(() => {
  'use strict';
  const screen=document.createElement('div');
  const glass=document.createElement('canvas'),snow=document.createElement('canvas');
  screen.className='frost-screen';screen.dataset.effect='frost';
  screen.setAttribute('aria-hidden','true');screen.append(glass,snow);document.body.append(screen);
  const ctx=snow.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {cos,sin,min,max,abs,PI,sqrt}=Math;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const clamp=x=>max(0,min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=(x,a)=>Math.exp(-x*x/(a*a));
  let scene,gl,program,frame;
  const textures=[new Image(),new Image()];

  const vertex=`
    attribute vec2 point;
    varying vec2 uv,screenUV;
    uniform vec2 view,base,axis,extent;
    void main(){
      uv=point;
      vec2 normal=vec2(axis.y,-axis.x);
      screenUV=(base+axis*(extent.y*point.y)+normal*(extent.x*point.x))/view;
      gl_Position=vec4(screenUV*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv,screenUV;
    uniform vec2 view,base,axis,extent;
    uniform vec3 blade,seed;
    uniform sampler2D grain,ice,sky;
    uniform float time,age,phase,opacity;
    uniform bool spike;

    // A repeatable density field. Its two channels advect one another.
    vec2 n(vec2 p){return texture2D(grain,p/256.).rg;}
    float density(vec2 p){
      mat2 a=mat2(1.77,-1.04,1.04,1.77);
      float f=.52*n(p).r;p=a*p;
      f+=.26*n(p).g;p=a*p;
      return f+.15*n(p).r+.07*n(a*p).g;
    }
    float sq(float a){return a*a;}
    float pulse(float t,float r){return exp(-sq(t/r));}
    vec4 over(vec4 top,vec4 back){return top+(1.-top.a)*back;}
    vec4 layer(vec3 color,float alpha){return vec4(color*alpha,alpha);}

    vec4 frost(){
      vec2 pixel=screenUV*view;
      float unit=min(view.x,view.y);
      vec2 p=pixel/unit;
      vec2 edge=min(screenUV,1.-screenUV);
      vec2 offset=(pixel-blade.xy)/blade.z;
      float vertical=smoothstep(.04,.33,offset.y)*(1.-smoothstep(.79,.98,offset.y));
      float centre=1.-.76*pulse(offset.x,.35);
      // Vapour rolls down, away from the cold steel, then billows near the rock.
      vec2 flow=p*4.4+seed.xy;
      flow.y-=time*.29;
      flow.x-=sign(offset.x)*.32*time;
      vec2 curl=n(flow*1.47+time*.21)+.37*n(flow*4.4-time*.22);
      float cloud=density(flow*2.+curl*1.9);
      float wisps=density(flow*6.+cloud*4.+curl*2.3);
      float body=smoothstep(.28,.83,cloud*.67+wisps*.55-.09);
      float distanceToBlade=abs(offset.x);
      float cold=pulse(distanceToBlade-.115,.125)*vertical;
      float rolling=pulse(offset.y-.81,.12+cloud*.28)*exp(-distanceToBlade*1.83);
      float breath=clamp(.42*cold+.89*rolling+.43*pulse(edge.y,.21)*centre,0.,1.);
      float arrival=smoothstep(.05,2.4,time-1.7*distanceToBlade);
      float mist=body*breath*arrival*smoothstep(.014,.133,distanceToBlade);
      mist*=1.-smoothstep(8.3,11.85,time);
      vec3 fog=mix(vec3(.1,.25,.44),vec3(.72,.88,.98),smoothstep(.32,.81,wisps));
      vec4 atmosphere=layer(fog,mist*.68);
      // A cold front runs over the glass. The frost photograph supplies the
      // grain, height and actual branched structure of the frozen surface.
      vec2 st=mix(uv,1.-uv,step(vec2(.5),fract(seed.yz)));
      vec4 rime=texture2D(ice,st);
      float borders=min(edge.x*1.42,edge.y);
      float grow=density(p*4.7+seed.yz);
      float frostTime=1.13+12.*borders+2.56*(grow-.5)+.87*sin(seed.x+p.x*6.+p.y*5.);
      frostTime+=.44*density(p*46.+seed.xy)-.85*rime.a;
      float ageHere=time-frostTime;
      float fade=1.-smoothstep(7.68,10.03,time+.55*grow-5.*(.23-borders));
      float advance=smoothstep(-.12,.4,ageHere)*fade;
      float glint=pulse(ageHere-.27,.34)+.44*pulse(time-6.24-1.43*grow,.36);
      vec4 surface=vec4(0.);
      if(rime.a>.01&&advance>.0){
        vec2 stepUV=1./view;
        vec3 next=texture2D(ice,st+stepUV*vec2(.7,1.)).rgb;
        float relief=(rime.r-next.r)*2.6;
        float shade=smoothstep(.41,.97,rime.r+.34*relief);
        vec3 icy=mix(vec3(.065,.19,.32),vec3(.82,.935,1.),shade);
        icy+=vec3(.45,.79,1.)*(glint*.37+max(0.,relief)*.55);
        float weight=smoothstep(.04,.89,rime.a)*(.19+.68*shade);
        surface=layer(icy,weight*advance*(.31+.69*centre));
      }
      return over(surface,atmosphere);
    }

    // View-space cross section of growing ice. A wide shoulder freezes first,
    // followed by a tapering neck with much finer, uneven horizontal ridges.
    float radius(float v,float progress){
      float taper=1.-v;
      float rings=(.015*sin(v*(96.+.68*phase)+phase)+.059*n(vec2(phase,v*38.)).g)*taper;
      float edge=.026*(n(vec2(phase,v*89.)).r-.5);
      return max(.001,(.16+.83*pow(max(taper,0.),1.56)+rings+edge)
              *smoothstep(-.025,.185,progress-v)*smoothstep(-.05,.25,progress));
    }
    vec4 icicle(){
      float v=uv.y;
      float progress=smoothstep(.0,1.,age);
      float width=radius(v,progress);
      float x=(uv.x*2.-1.+.045*sin(v*12.+phase)*v)/width;
      if(abs(x)>=1.||v>progress)discard;
      vec2 p=vec2(x*.83,v*extent.y/extent.x)+phase;
      vec2 f=n(p*vec2(4.,3.));
      vec2 detail=n(p*vec2(24.,16.)+.25*f);
      float turn=asin(x);
      float grooves=sin(38.*v+phase+3.*f.x)+.6*sin((131.+.42*phase)*v+3.*detail.y);
      float slope=(radius(v-.002,progress)-radius(v+.002,progress))*extent.x/(.008*extent.y);
      float nx=turn+.09*(detail.x-.5)+.15*(f.r-.5)+.022*grooves;
      vec3 normal=normalize(vec3(sin(nx),slope*.43+.045*grooves,cos(nx)));
      vec3 eye=vec3(0.,0.,-1.);
      vec3 reflection=reflect(eye,normal);
      vec3 refraction=refract(eye,normal,1./1.31);
      vec2 mirror=.5+.495*sin(reflection.xy*3.7+vec2(phase,v*2.9)+time*.078);
      vec2 inside=.5+.482*sin(refraction.xy*4.7+screenUV*3.4+f*.27);
      vec3 outer=texture2D(sky,mirror).rgb,core=texture2D(sky,inside).rgb;
      float fresnel=.06+.84*pow(1.-max(0.,normal.z),3.);
      vec3 color=mix(core*vec3(.8,.94,1.12),outer,.18+fresnel*.76)+vec3(.014,.042,.078);
      float sparkle=dot(reflection,normalize(vec3(.73*sin(time*.7+phase),-.5,.59)));
      float stripe=abs(reflection.x-.53+.13*sin(phase+time*.52));
      float highlight=pow(max(sparkle,0.),42.)+exp(-stripe*14.);
      highlight+=.58*exp(-abs(normal.x+.47+.02*grooves)*23.);
      float rim=pow(abs(x),7.);
      vec2 sampleIce=vec2(.025+.06*f.r,.5+.45*sin(p.y*.66+x*.2));
      float crust=texture2D(ice,sampleIce).g;
      float bubbles=smoothstep(.7,.94,n(p*vec2(49.,78.)).g);
      color+=vec3(.84,.94,1.)*(.83*highlight+.68*rim+.25*bubbles+.19*sq(crust));
      color+=vec3(.36,.66,.87)*pulse(progress-v,.071)*(1.-smoothstep(.7,1.04,progress));
      float alpha=(.85+.15*rim)*opacity*smoothstep(.0,.075,age);
      alpha*=smoothstep(0.,1.68,(1.-abs(x))*width*extent.x);
      return layer(min(vec3(1.),color),alpha);
    }
    void main(){if(spike)gl_FragColor=icicle();else gl_FragColor=frost();}`;

  function renderer(){
    gl=glass.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||location.protocol==='file:')return null;
    const p=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,code);gl.compileShader(s);
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return null;}
    gl.useProgram(p);
    const point=gl.getAttribLocation(p,'point');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    ['grain','ice','sky'].forEach((key,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.uniform1i(gl.getUniformLocation(p,key),i);
      if(!i){
        const grain=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
      }
    });
    return Object.fromEntries(['view','base','axis','extent','time','age','phase','opacity','spike','seed','blade']
      .map(key=>[key,gl.getUniformLocation(p,key)]));
  }
  function upload(i,image){
    if(!program)return;
    gl.activeTexture(gl.TEXTURE0+i);
    if(image.naturalWidth){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    }else{
      const blank=Uint8Array.of(118,174,203,i===1?0:255);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,blank);
    }
  }
  function rectangle(x,y,angle,w,h){
    gl.uniform2f(program.axis,sin(angle),cos(angle));
    gl.uniform2f(program.base,x-.5*w*cos(angle),y+.5*w*sin(angle));
    gl.uniform2f(program.extent,w,h);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  function clusters(w,h,size){
    const spikes=[];
    for(const side of [-1,1]){
      const x0=side<0?0:w;
      const anchor=rnd(.046,.19);
      for(let i=0;i<26;i++){
        const u=i?rnd(.006,.35):anchor;
        const nearby=bell(u-anchor,.064);
        const len=size*(i?rnd(.042,.16)+nearby*rnd(.015,.21):rnd(.345,.48));
        const x=x0-side*w*u;
        spikes.push({x,y:-.021*size,angle:rnd(-.088,.086),len,
          width:len*rnd(.088,.213),start:.68+Math.abs(u-anchor)*7+rnd(.0,1.24),
          duration:rnd(1.6,3.2),phase:rnd(1,89),end:rnd(8.1,9.4)});
      }
      // Splinters along the sloping blade-like ice shelves at the foot of the frame.
      for(let j=0;j<17;j++){
        const u=rnd(.004,.16);
        const len=size*rnd(.064,.32)*(1.-u*2.1);
        spikes.push({x:x0-side*w*u,y:h+size*.028,angle:PI+side*(1.27-u*8.3+rnd(-.17,.18)),len,
          width:len*rnd(.14,.35),start:1.64+u*4+rnd(.0,1.32),
          duration:rnd(1.1,2.63),phase:rnd(1,89),end:rnd(8.7,9.94)});
      }
    }
    return spikes.sort((a,b)=>b.len-a.len);
  }

  // Canvas-only devices reveal the same photograph along a frozen front.
  // Cache arrival times on a small grid, then interpolate the mask at display size.
  function buildFront(){
    const {w,h,seed}=scene;
    const mask=document.createElement('canvas');
    const scale=min(.45,340/max(w,h));
    const width=mask.width=max(1,Math.round(w*scale)),height=mask.height=max(1,Math.round(h*scale));
    const c=mask.getContext('2d'),pixels=c.createImageData(width,height);
    const starts=new Float32Array(width*height);
    for(let i=0;i<starts.length;i++){
      const x=(i%width)/width,y=Math.floor(i/width)/height;
      const edge=min(x*1.42,(1-x)*1.42,y,1-y);
      const wave=.64*sin(seed[0]+x*8+y*7)+.27*cos(seed[1]+x*26-y*32)
        +.15*sin(x*71+y*59+seed[2])+.13*Math.random();
      starts[i]=.86+12*edge+wave;
    }
    return {mask,c,pixels,starts};
  }
  function freezeGlass(t){
    const {rime,w,h,seed}=scene;
    const {mask,c,pixels,starts}=scene.front||(scene.front=buildFront());
    for(let i=0;i<starts.length;i++){
      const a=starts[i];
      pixels.data[4*i+3]=155*smooth((t-a)/.64)*smooth((11.67-t-.45*a)/1.64);
    }
    c.putImageData(pixels,0,0);
    ctx.save();
    ctx.globalAlpha=1;
    if(seed[0]%1>.5){ctx.translate(w,0);ctx.scale(-1,1);}
    ctx.drawImage(rime,0,0,w,h);
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0,w,h);
    ctx.restore();
  }
  function drawIce(t,card){
    const {w,h,seed,rime,spikes}=scene;
    if(program){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(program.view,w,h);
      gl.uniform3f(program.blade,card.x,card.top,card.h);
      gl.uniform3fv(program.seed,seed);
      gl.uniform1f(program.time,t);gl.uniform1i(program.spike,0);
      rectangle(w*.5,0,0,w,h);
      gl.uniform1i(program.spike,1);
    }else if(rime.naturalWidth){
      freezeGlass(t);
    }
    for(const s of spikes){
      const {x,y,angle,len,width,start,duration,end,phase}=s;
      const age=(t-start)/duration;
      const cold=smooth((end+1.84-t)/1.84);
      if(age<=0||cold<=0)continue;
      const growth=smooth(age);
      if(program){
        gl.uniform1f(program.phase,phase);gl.uniform1f(program.age,age);
        gl.uniform1f(program.opacity,cold);
        rectangle(x,y,angle,width,len);
      }else{
        ctx.save();ctx.translate(x,y);ctx.rotate(-angle);
        ctx.globalAlpha=.83*cold*smooth(age*4);
        const r=width*.42,tip=len*growth;
        const g=ctx.createLinearGradient(-r,0,r,0);
        ['#d2f6ff','#407495','#142943','#639fbc','#92d6f3','#e8feff'].forEach((c,i)=>g.addColorStop(i/5,c));
        ctx.fillStyle=g;
        ctx.beginPath();ctx.moveTo(-r,0);ctx.quadraticCurveTo(-.36*r,tip*.4,0,tip);
        ctx.quadraticCurveTo(.3*r,tip*.35,r,0);ctx.fill();ctx.restore();
      }
      const tx=x+len*growth*sin(angle),ty=y+len*growth*cos(angle);
      const light=bell(age-.83,.18)+Math.pow(max(0,sin(t*2.4+phase)),18);
      if(len>38)gleam(tx,ty,min(44,width*1.28),light*cold,.13*sin(phase));
      const fall=t-end;
      if(len>64&&cos(angle)>.9&&fall>0&&fall<1.48){
        const dy=scene.size*.56*fall*fall;
        const radius=min(3,width*.086);
        glow(point,tx,ty+dy,radius,cold,radius*(1.+fall*3.4));
        glow(mist,tx,ty+dy,radius*3,.47*cold);
      }
    }
  }

  // Fine thermal fractures follow the thicker frozen bands. Secondary splits
  // start only when their parent crack reaches that particular junction.
  function fissures(w,h,size){
    const paths=[];
    function grow(x,y,angle,length,start,depth){
      const knots=[[x,y]],duration=rnd(.37,.66);
      const count=max(4,Math.round(length/6));
      let direction=angle;
      for(let i=1;i<=count;i++){
        direction+=rnd(-.23,.23)+(angle-direction)*.16;
        const step=direction+rnd(-.36,.36);
        x+=length/count*cos(step);y+=length/count*sin(step);
        knots.push([x,y]);
        if(depth&&i<count*.81&&Math.random()<4/count)
          grow(x,y,direction+(Math.random()<.5?1:-1)*rnd(.49,1.09),length*rnd(.14,.52),start+i/count*duration,depth-1);
      }
      paths.push({knots,start,duration,depth});
    }
    for(const side of [-1,1]){
      for(const pos of [.32,.68]){
        const angle=(side>0?PI:0)+rnd(-.61,.61);
        grow(side<0?0:w,h*(pos+rnd(-.067,.067)),angle,size*rnd(.2,.35),rnd(2.72,5.76),2);
      }
    }
    return paths;
  }
  function fracture(t){
    for(const {knots,start,duration,depth} of scene.cracks){
      const progress=(t-start)/duration;
      const end=Math.floor(clamp(progress)*(knots.length-1));
      if(end<1)continue;
      const strength=(.25+.19*depth)*smooth((9.84-t)/1.81);
      if(!strength)continue;
      ctx.save();
      ctx.globalAlpha=strength;
      ctx.beginPath();ctx.moveTo(...knots[0]);
      for(let i=1;i<=end;i++)ctx.lineTo(...knots[i]);
      ctx.strokeStyle='#081933';ctx.lineWidth=.63+depth*.52;ctx.stroke();
      ctx.translate(.31,.53);
      ctx.strokeStyle='#bbecff';ctx.lineWidth=.33+depth*.31;ctx.stroke();
      if(depth>0)gleam(...knots[end],11*depth,strength*bell(progress-.68,.4),.52);
      ctx.restore();
    }
  }

  function sprite(colors){
    const image=document.createElement('canvas');
    image.width=image.height=160;
    const c=image.getContext('2d'),g=c.createRadialGradient(80,80,0,80,80,80);
    for(const [at,color] of colors)g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,160,160);return image;
  }
  const mist=sprite([[0,'#99efff'],[.15,'#62c8ff96'],[.52,'#418df128'],[1,'#214b9e00']]);
  const point=sprite([[0,'#fff'],[.19,'#e2ffffef'],[.41,'#a1e9ffa5'],[.71,'#68bffc33'],[1,'#5894ff00']]);
  function glow(sprite,x,y,r,a,h=r){
    if(a<.006||r<.1)return;
    ctx.globalAlpha=clamp(a);ctx.drawImage(sprite,x-r,y-h,2*r,2*h);
  }
  function gleam(x,y,r,a,angle){
    if(a<.02)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalCompositeOperation='lighter';
    glow(mist,0,0,r*.85,.58*a);
    glow(point,0,0,r*.13,a);
    glow(point,0,0,r,a,r*.033);ctx.rotate(PI*.5);
    glow(point,0,0,r*.76,a,r*.028);ctx.restore();
  }
  function illuminate(t,card){
    const {x,top,h}=card,guard=top+h*.226;
    const pulse=bell(t-1.39,.47)+.72*bell(t-6.94,.46);
    const charge=smooth(t/.54)*smooth((11.72-t)/2.13);
    const icy=charge*(.47+.12*sin(t*2.)+.34*pulse);
    const surge=top+h*(.82-.594*smooth(t/1.4));
    ctx.globalCompositeOperation='lighter';
    glow(mist,x,surge,h*.49,bell(t-.62,.49)*.82);
    gleam(x,surge,h*.25,bell(t-.71,.52),t*.29);
    glow(mist,x,guard,h*.46,icy*.72);
    glow(mist,x,top+h*.53,h*.26,icy*.61,h*.52);
    glow(point,x,top+h*.53,h*.028,icy*.54,h*.39);
    glow(mist,x,top+h*.81,h*.57,icy*.78,h*.163);
    glow(point,x,guard,h*.87,icy*.38,h*.012);
    gleam(x,guard,h*.234,icy*.58+pulse*.75,.34);
    gleam(x,top+h*.041,h*.09,icy*bell(t-1.76,.51),.31);
    for(const sign of [-1,1]){
      const a=charge*max(.04,Math.pow(max(0,cos(t*2.77+sign)),8));
      gleam(x+sign*h*.094,guard+h*.004,h*.11,a,.42);
      for(let i=0;i<8;i++){
        const y=guard+h*(.051+i*.071);
        const flash=Math.pow(max(0,sin(t*2.13+i*2.5+sign)),16);
        gleam(x+sign*h*(.021+.005*cos(i)),y,h*.063,flash*charge,.75);
      }
    }
  }

  function snowfield(w,h,size){
    return Array.from({length:min(460,Math.round(w*h/2800)+137)},(_,i)=>{
      const near=Math.random()**2;
      const drift=rnd(0,PI*2);
      return {x:rnd(-.24,1.33)*w,y:rnd(-.63,.94)*h,start:rnd(.1,6.7),end:rnd(8.2,11.81),
        near,drift,phase:rnd(1,20),radius:(.89+near*4.36)*rnd(.64,1.42),vel:rnd(19,45)*(1+near),
        burst:i%4===0,range:rnd(.18,.68)*size};
    });
  }
  function drift(t,card){
    const {flakes,size,wind}=scene;
    ctx.globalCompositeOperation='lighter';
    for(const f of flakes){
      const age=t-f.start;
      if(age<0||t>f.end)continue;
      const a=smooth(age*2.5)*smooth((f.end-t)/1.55);
      const swirl=f.phase+age*(.82+f.near*.41);
      const dx=wind*f.vel*(age*.6+.35*sin(1.9*t+f.near))+.062*size*sin(swirl);
      const dy=f.vel*age+size*.046*cos(swirl*.62);
      const thrust=f.range*(1-Math.exp(-age*1.1));
      const x=f.burst?card.x+cos(f.drift)*thrust+dx*.36:f.x+dx;
      const y=f.burst?card.top+card.h*.57+sin(f.drift)*thrust+dy*.41:f.y+dy;
      const blink=.4+.6*Math.pow(sin(f.phase+age*1.24),6);
      if(f.near>.87){
        glow(point,x,y,f.radius*2.4,a*blink*.39);
      }else{
        glow(point,x,y,f.radius,a*blink);
        glow(mist,x,y,f.radius*3,a*blink*.28);
        if(f.burst)gleam(x,y,f.radius*4.1,a*Math.pow(blink,7)*.83,swirl);
      }
    }
  }
  function render(t){
    const {w,h,img}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const card={x:rect.left+rect.width*.5,top:rect.top,h:rect.height};
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='source-over';
    drawIce(t,card);
    fracture(t);
    illuminate(t,card);
    drift(t,card);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    scene=null;
    glass.width=snow.width=1;glass.height=snow.height=1;
  }
  function draw(now){
    if(!scene)return;
    const t=(now-scene.start)/1000;
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(5.4);scene.still=true;}
      screen.style.opacity=String(.73*smooth(t/.46)*smooth((2.2-t)/.65));
    }else{
      screen.style.opacity=String(smooth(t/.12)*smooth((12-t)/1.18));
      render(t);
    }
  }
  function play(){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/frost.webp"]');
    if(document.hidden||!img||!ctx)return;
    if(!program)program=renderer();
    const w=innerWidth,h=innerHeight,size=min(w,h);
    const portrait=h>w;
    const rime=textures[portrait?1:0];
    if(!rime.src)rime.src='./assets/armory/frost-glass'+(portrait?'-portrait':'')+'-v2.webp';
    const scale=min(devicePixelRatio||1,2,sqrt(1660000/(w*h)));
    const gpuScale=min(scale,sqrt(1120000/(w*h)));
    snow.width=Math.round(w*scale);snow.height=Math.round(h*scale);
    ctx.setTransform(snow.width/w,0,0,snow.height/h,0,0);
    glass.width=Math.round(w*gpuScale);glass.height=Math.round(h*gpuScale);
    if(program)gl.viewport(0,0,glass.width,glass.height);
    const seed=[rnd(.1,87),rnd(.2,36),rnd(3,19)];
    scene={w,h,size,seed,rime,img,spikes:clusters(w,h,size),flakes:snowfield(w,h,size),cracks:fissures(w,h,size),
      wind:rnd(-.94,.94),start:performance.now(),last:0};
    const pending=scene;
    [rime,img].forEach((image,index)=>{
      upload(index+1,image);
      if(!image.naturalWidth)image.decode().then(()=>{
        if(scene===pending){upload(index+1,image);scene.still=false;}
      }).catch(()=>{});
    });
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  glass.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();program=null;});
  glass.addEventListener('webglcontextrestored',()=>{program=null;});
  document.addEventListener('armory:frost',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
