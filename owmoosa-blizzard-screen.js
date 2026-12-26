// LVI · 백야의 눈보라
'use strict';
ArmoryNature('blizzard',({w,h,ctx,gl,atmosphere,program,buffer,random:r,smooth})=>{
  const {sin,cos,min,max,PI,floor}=Math,span=min(w,h),direction=r(0,1)<.5?-1:1;
  const seed=r(1,80)*direction;
  const landscape=gl&&atmosphere(`
    float rand(float i){return fract(sin(i*17.43+seed*7.34)*3294.483);}
    float ridges(vec2 p){
      vec3 a=field(p);
      vec3 b=field(p*2.72+a.yz*.9);
      return a.x+.56*b.r+.31*field(p*6.48+b.gb).r+.15*field(p*15.26).g;
    }
    // Rough silhouettes, gaps between boughs and individual windward snow caps.
    vec3 fir(vec2 p,float scale,float shift){
      p.x=p.x*scale+shift;
      float id=floor(p.x),k=rand(id);
      float x=(fract(p.x)-.5)*2.;
      float y=(p.y*scale)*(.157+.17*k);
      x+=y*(rand(id+23.)-.5)*.22+.012*sin(y*6.+time*2.+k*18.);
      float cone=1.-y;
      float br=cone*11.+.43*sin(cone*14.+k*13.)+k;
      float shelf=fract(br-abs(x)*2.25);
      float fine=field(vec2(x*28.+id,y*98.)).r;
      float width=cone*(.9+.28*sin(floor(br)*45.7+k))+.16;
      float edge=width*(.59+.59*shelf)+fine*.098-abs(x);
      float body=max(edge,.043*(1.-.8*y)-abs(x));
      float covered=smoothstep(-.052,.019,body)*smoothstep(-.06,.012,cone)*smoothstep(-.04,.02,y);
      float cap=smoothstep(.44,.91,shelf+fine*.65)*smoothstep(.07,.24,abs(x)+y*.12);
      return vec3(covered,cap,.1+.27*k+.36*max(0.,x));
    }
    void main(){
      float t=time,aspect=view.x/view.y,s=sign(seed);
      float a=clamp(aspect,.95,1.54);
      vec2 p=vec2((uv.x-.5)*aspect,uv.y),bladePos=(uv*view-blade.xy)/blade.z;
      float x=abs(uv.x-.5)*2.;
      float sunPos=.27+.092*sin(seed);
      vec2 sun=p-vec2(sunPos*aspect,.16);
      float haze=bell(length(sun)*3.5);
      vec2 weather=vec2(p.x*s-.124*t+seed,p.y-p.x*s*.21-.042*t);
      float clouds=ridges(weather*vec2(3.,6.));
      vec3 sky=mix(vec3(.14,.21,.33),vec3(.67,.76,.84),smoothstep(.0,.43,p.y+.085*clouds));
      sky+=vec3(.53,.47,.36)*haze*(1.05+clouds)+.25*clouds;
      sky+=vec3(1.,.93,.85)*bell(length(sun)*30.)*max(.0,.67+clouds);
      vec3 snow=vec3(.9,.95,1.);
      vec3 color=sky;
      for(int j=0;j<2;j++){
        float l=float(j),off=p.x/a;
        vec2 stone=vec2(6.*off-1.73*p.y,4.2*p.y)+seed-l*4.6;
        float peaks=.411+.165*l-.43*abs(off)+.16*ridges(vec2(stone.x,seed+l));
        stone.x+=p.y*(1.45+2.4*off)+.19*ridges(stone);
        float rock=ridges(stone*vec2(2.8,1.5));
        float shade=field(stone*vec2(17.,4.)+rock*.96).x+.45*field(stone*39.).g;
        float d=p.y-peaks+.029*shade;
        float ice=smoothstep(.012,.59,.22+.75*rock-.69*d+shade*.67);
        vec3 peak=mix(vec3(.116,.18,.26),snow,ice)*(.78+.27*shade)+.083*rock;
        float mist=clamp(.23+.75*d+.14*clouds,0.,.65);
        color=mix(color,mix(peak,vec3(.68,.77,.86),mist),smoothstep(-.005,.01,d));
      }
      for(int j=0;j<3;j++){
        float l=float(j);
        float foot=.818+.074*l-.129*x+.084*field(vec2(p.x*4.,seed-l)).g;
        float unit=mix(56.,17.,l*.5);
        vec3 pine=fir(vec2(p.x,foot-p.y),unit,l*33.+seed);
        vec3 needles=mix(vec3(.033,.066,.103),vec3(.18,.27,.36),pine.b);
        vec3 tree=mix(needles,snow,pine.g*(.34+pine.b));
        color=mix(color,mix(tree,vec3(.57,.67,.79),.48-.16*l),pine.r);
      }
      float pile=smoothstep(.5,9.9,t);
      for(int j=0;j<3;j++){
        float l=float(j),u=p.x+seed+27.*l;
        float ground=1.014+.078*l-(.139+.04*x)*pile-.102*x*x;
        float ridge=field(vec2(u*5.,seed)).g;
        float flakes=field(vec2(u*174.,p.y*262.)).r+.51*field(p*694.).b;
        float d=p.y-ground+.089*ridge+.018*field(vec2(u*18.,seed)).b+.006*flakes;
        vec3 bank=mix(snow,vec3(.31,.44,.62),smoothstep(.0,.103,d+.023*ridge));
        bank+=.038*flakes+.045*clouds+.04*ridge+.09*bell(d*197.);
        color=mix(color,bank,smoothstep(-.004,.002,d));
      }
      // Airborne powder races across the slope. Turbulence evolves at a
      // different velocity in each layer, so the wind never tiles as a sheet.
      float wave=sin(1.54*t-p.x*s*3.+seed);
      vec2 curl=field(weather*vec2(2.3,4.5)).rg;
      vec2 wind=vec2(p.x*s-.48*t,p.y-.22*p.x*s-.027*t)+.13*curl;
      float powder=ridges(wind*vec2(2.,15.)+seed);
      float spray=field(wind*vec2(9.,114.)+curl+seed).r;
      float gust=smoothstep(.02,.87,.19+powder+.18*wave+.16*spray);
      float drift=clamp(.08+.32*gust+.2*haze+.13*wave+.23*bell((p.y-.78)*9.),0.,.78);
      color=mix(color,snow,drift);
      float front=smoothstep(-.29,.54,.58*t-(.52+s*(uv.x-.5))+.32*clouds);
      float centre=length(vec2(bladePos.x*2.7,(bladePos.y-.48)*1.59));
      float keep=smoothstep(.20,1.09,centre);
      float opacity=front*(.036+.89*keep+.06*gust);
      float plume=gust*front*(.19+.14*wave);
      gl_FragColor=vec4(color*opacity*(1.-plume)+snow*plume,opacity+(1.-opacity)*plume);
    }`,seed);

  // Each flake has its own depth, fall speed and exposure trail. The closest
  // flakes are outside the focal plane, so they resolve into circles of confusion.
  function flurry(){
    const p=program(`
      attribute vec4 spawn;
      uniform vec2 view;
      uniform float t,s,dpr;
      varying vec4 grain;
      varying vec2 axis;
      void main(){
        float z=pow(spawn.z,3.5),k=spawn.w;
        float start=t-.92*spawn.x-.36*sin(k);
        float speed=.09+.573*z+.096*fract(k);
        float wave=t*1.54-k*.32;
        float wind=t-.23*sin(wave)-.17*sin(.93*t+k);
        float x=spawn.x+s*(wind*speed+.036*sin(3.1*t+k));
        float y=spawn.y+(.089+.28*z+.048*fract(k*3.))*t+.046*sin(k+t*2.2)+.032*cos(wave);
        vec2 pos=fract(vec2(x,y))*1.08-.04;
        vec2 v=vec2(s*(speed*(1.-.35*cos(wave)-.16*cos(.93*t+k))+.11*cos(3.1*t+k)),
                    .089+.28*z+.1*cos(k+t*2.2)-.05*sin(wave))*view;
        axis=normalize(v+.01);
        float blur=smoothstep(.57,1.,z);
        float size=.64+1.9*z+blur*7.6;
        float motion=length(v)*(.0026+.0035*fract(k*1.77));
        float radius=size+motion;
        float power=(.45+.5*fract(4.3*k))*(1.-.65*blur)*smoothstep(-.45,1.75,start);
        grain=vec4(size/radius,motion/radius,blur,power);
        gl_Position=vec4(2.*pos.x-1.,1.-pos.y*2.,0.,1.);
        gl_PointSize=max(1.4,2.*radius*dpr);
      }`,`
      precision mediump float;
      varying vec4 grain;
      varying vec2 axis;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float d=length(q-axis*clamp(dot(q,axis),-grain.y,grain.y))/grain.x;
        float a=(1.-smoothstep(.07,.98,d))*grain.w*(.82+.18*grain.z);
        gl_FragColor=vec4(.89,.953,1.,1.)*a;
      }`);
    if(!p)throw new Error('Snowfall shader unavailable');
    const count=floor(min(6200,1400+w*h*.0037));
    const flakes=new Float32Array(count*4);
    for(let i=0;i<count;i++)flakes.set([Math.random(),Math.random(),r(.02,i%7?.83:1),r(1,316)],i*4);
    const positions=buffer(),attr=gl.getAttribLocation(p,'spawn'),loc=n=>gl.getUniformLocation(p,n),time=loc('t');
    gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,positions);gl.bufferData(gl.ARRAY_BUFFER,flakes,gl.STATIC_DRAW);
    gl.uniform2f(loc('view'),w,h);gl.uniform1f(loc('s'),direction);gl.uniform1f(loc('dpr'),gl.drawingBufferWidth/w);
    return t=>{
      gl.useProgram(p);gl.uniform1f(time,t);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER,positions);gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr,4,gl.FLOAT,false,0,0);gl.drawArrays(gl.POINTS,0,count);
      gl.disableVertexAttribArray(attr);gl.disable(gl.BLEND);
    };
  }

  function snowfall2D(){
    const flakes=Array.from({length:860},()=>[r(0,1),r(0,1),r(.01,1)**3,r(1,93)]);
    const haze=ctx.createLinearGradient(0,0,0,h);
    haze.addColorStop(0,'#c4e0f48c');haze.addColorStop(.64,'#759cc05a');haze.addColorStop(1,'#c3e0ffc9');
    return t=>{
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
      for(let j=0;j<3;j++){
        const y=h*(1.03+.046*j-.16*smooth(t/9)),bank=ctx.createLinearGradient(0,y-40,0,y+64);
        bank.addColorStop(0,'#f6faff');bank.addColorStop(1,'#5d81a5');
        ctx.fillStyle=bank;ctx.beginPath();ctx.moveTo(0,h);
        for(let x=0;x<w+4;x+=4)ctx.lineTo(x,y+span*(.022*sin(x/span*11+seed+j*6.4)+.018*cos(x/span*4+3.5*j)+.001*sin(x*5+seed)));
        ctx.lineTo(w,h);ctx.fill();
      }
      ctx.strokeStyle='#ecf8ff';
      for(const [x,y,z,k] of flakes){
        const v=t+.17*sin(k+t*1.8),px=w*((x+direction*v*(.12+.44*z)+24)%1),py=h*((y+t*(.09+.24*z)+.03*cos(k+t*2.2)+1)%1);
        ctx.globalAlpha=(.86-.34*z)*smooth(t-k*.01);
        ctx.lineWidth=.98+z*2.6;ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+(2+8*z)*direction,py+2+4*z);ctx.stroke();
      }
      ctx.globalAlpha=1;
    };
  }
  const snow=gl?flurry():snowfall2D();
  const vortex=Array.from({length:420},()=>[r(0,2*PI),r(.63,1.17),r(0,1),r(.45,1.5)]);
  return (t,b)=>{
    if(landscape)landscape(t,b);
    snow(t);
    const strength=smooth((t-.37)/2.2)*smooth((11-t)/1.8);
    ctx.fillStyle='#effaff';
    for(const [phase,speed,offset,size] of vortex){
      const u=(offset+t*.30)%1,theta=11.6*u+phase*.22-t*2.5;
      const ring=b.height*(.086+.071*u)*speed;
      const x=b.x+direction*cos(theta)*ring;
      const y=b.y+b.height*(.84-.73*u)+.18*ring*sin(theta)+.021*b.height*sin(t+phase);
      if(sin(theta)<0&&Math.abs(x-b.x)<b.width*.08)continue;
      ctx.globalAlpha=strength*sin(u*PI)*(.55+.4*cos(phase*3+t));
      ctx.beginPath();ctx.arc(x,y,size,0,PI*2);ctx.fill();
    }
  };
});
