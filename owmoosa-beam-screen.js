// LVII · 백광의 관통
'use strict';
ArmoryNature('beam',({w,h,ctx,gl,atmosphere,random:r,smooth})=>{
  const {sin,cos,PI,min,max,exp}=Math;
  const tau=2*PI,seed=r(1,81),unit=min(w,h);
  const hall=gl&&atmosphere(`
    vec3 white=vec3(.81,.94,1.);
    vec3 ice=vec3(.24,.56,1.);
    vec3 amber=vec3(1.,.65,.33);
    float line(float x,float width){return bell(x/width);}
    vec3 scatter(vec2 v){
      float d=length(v);
      return white*(line(d,.023)*1.28+line(v.y,.0022)*line(v.x,.46)*.72)
        +ice*(line(v.y,.009)*line(v.x,.51)*.65+line(d,.16)*.49)
        +amber*line(d,.058)*.27;
    }
    // Opposing colonnades. Index by depth into the hall to retain vertical
    // perspective through the reflection on the polished stone floor.
    vec3 corridor(vec2 q,float t,float power){
      float axis=abs(q.x)+.014;
      float col=log(axis)*3.14;
      float n=floor(col);
      float lane=fract(col);
      float far=1.-smoothstep(.01,.63,axis);
      float h=(q.y-.635)/axis;
      float stone=field(vec2(q.x*248.,q.y*4.)).x;
      float face=smoothstep(.13,.20,lane)-smoothstep(.70,.87,lane);
      float gold=line(lane-.83,.016)+.44*line(lane-.78,.011);
      float lip=line(lane-.175,.038)+line(lane-.56,.017)*.36;
      float gate=1.-smoothstep(.11,.19,h);
      float lamps=line(lane-.43,.028)*smoothstep(-.68,-.41,h)*gate;
      float depth=clamp(.128+.73*far+.21*stone,.04,1.);
      vec3 rock=vec3(.036,.064,.097)*(.36+face+stone)*(.57+far);
      vec3 tint=mix(amber,white,far);
      vec3 shine=.15*lip*white+.39*gold*tint+.26*tint*line(lane-.41,.15)*line(h+.17,.73);
      float wave=sin(seed+n*3.727+.95*t);
      return rock+(shine+(1.08+.34*wave)*lamps*tint)*gate*depth*(.48+.68*power);
    }
    void main(){
      float t=time;
      float ratio=view.x/view.y;
      vec2 q=vec2((uv.x-.5)*ratio,uv.y);
      vec2 b=(uv*view-blade.xy)/blade.z;
      float x=abs(b.x),y=b.y;
      vec3 fog=field(q*vec2(4.7,3.2)+vec2(seed,t*.164));
      vec3 billow=field(q*vec2(12.,8.)+fog.gb*1.9-vec2(.39*t,.048*t));
      vec3 fine=field(q*vec2(32.,15.)+.74*billow.rg+vec2(t*.21,-t*.23));
      float mist=.54+.53*fog.r+.31*billow.g+.15*fine.x;
      float focus=smoothstep(.15,2.65,t);
      float sweep=smoothstep(.32,2.93,t);
      float launch=smoothstep(2.18,3.40,t);
      float after=smoothstep(8.2,11.8,t);
      float run=fract((t-2.1)*.334);
      float power=focus*(.48+.44*launch+.065*cos(t*3.5))*(1.-.67*after);
      float pulse=launch*line(run-.51,.126)*(1.-after);
      float impact=launch*line(run-.71,.14)*(1.-after);
      float open=smoothstep(-.1,1.48,t+.44*fog.y-.57*abs(q.x));
      float ground=(blade.y+.884*blade.z)/view.y;
      float z=q.y-ground;
      float depth=1./(.098+max(0.,z));
      vec2 tile=vec2(q.x*depth,depth)*1.9;
      vec3 cracks=field(tile*vec2(11.,4.)+seed);
      vec2 mirror=vec2(q.x+.009*cracks.g,ground-z+.012*billow.r+.002*cracks.x);
      vec3 room=corridor(q,t,power);
      if(z>0.){
        vec3 reflected=corridor(mirror,t,power);
        vec2 grout=abs(fract(tile)-.5);
        float gap=smoothstep(.47,.50,max(grout.x,grout.y));
        float path=line(q.x+.055*cracks.g,.035+.42*z)*(.45+.29*billow.r+.37*cracks.g);
        float rings=line(length(vec2(q.x,6.*z))-(run-.64)*1.83,.019+.015*z)*launch;
        vec3 stone=vec3(.048,.072,.11)*(.83+.41*cracks.b+.58*billow.x);
        room=mix(room,(stone+reflected*.54+white*path*power+ice*.36*rings)*(1.-.46*gap),smoothstep(.0,.016,z));
      }
      // A small angular separation between wavelengths creates prismatic
      // edges on the shafts. The outer rays slide toward the optical axis.
      float cone=.71+.35*max(.0,.87-y);
      float coord=b.x/cone;
      vec2 column=vec2(coord*31.+seed,-t*.51);
      float ray=field(column).r+.34*field(column*3.92).g;
      float veil=1.-smoothstep(-.14,.12,z);
      float sun=mist*(.81+.66*ray)*line(coord,.75)*veil;
      room+=vec3(.21,.33,.55)*sun*(.36+power);
      float protect=smoothstep(.032,.431,x+.75*max(0.,abs(y-.465)-.409));
      float opacity=open*(.058+.907*protect);
      vec3 col=room*opacity;
      vec3 light=vec3(0.);
      float charge=smoothstep(-.42,.0,sweep*1.16-y);
      float intensity=(focus+.36*pulse)*(1.-.78*after);
      for(int j=0;j<4;j++){
        float i=float(j);
        float side=mod(i,2.)*2.-1.;
        float slope=(.40+i*.146)*(.63+.35*sin(i*7.4+seed+t*.66));
        float track=(.17+.21*i)*(1.-focus*.76)+.052*abs(sin(t*1.1+seed+i));
        float distance=coord-side*(track+max(.0,.215-y)*slope);
        float spread=.006+.008*i;
        float delta=side*(.0035+.0016*i);
        vec3 spectrum=vec3(line(distance-delta,spread),line(distance,spread*.87),line(distance+delta,spread));
        light+=(.33*spectrum+ice*.085*line(distance,spread*4.))*veil*(.36+mist)*charge;
      }
      float shaft=power*charge;
      float travel=launch*line(y-(run*3.6-1.5),.33);
      float coreWidth=.004+.008*power+.013*travel;
      float kernel=line(x,coreWidth)+.35*line(x,coreWidth*2.4);
      float beam=shaft*(1.-.51*smoothstep(.883,.915,y));
      light+=white*kernel*beam*(1.74+travel);
      light+=ice*line(x,.068+.16*travel)*beam*(.5+mist*.56);
      light+=(.56*ice+.24*white)*line(x,.33)*beam*(.16+sun+.23*travel);
      light+=scatter(b-vec2(0.,.211))*(.64*intensity+.9*line(t-2.,.48));
      light+=scatter(b-vec2(0.,.886))*(.43*power+1.53*impact);
      light+=scatter(b-vec2(0.,1.16*sweep))*line(t-1.46,1.05);
      float flare=length(vec2(b.x,(b.y-.89)*7.5));
      light+=mix(ice,white,.34)*line(flare-(run-.65)*4.5,.021)*impact;
      light+=ice*line(b.y-.889,.036)*line(x,.81)*impact*(mist+.23);
      // Hold the dark grip and metal crossguard against the moving light.
      float grip= smoothstep(-.028,.04,y)*(1.-smoothstep(.20,.249,y))*line(x,.037);
      float guard=line(y-.212,.033)*(1.-smoothstep(.118,.174,x));
      float metal=max(grip,guard);
      light*=1.-.93*metal;
      light+=scatter(b-vec2(0.,.211))*(.11+.36*pulse)*focus;
      float firing=launch*line(run-.65,.118);
      float exposure=.54+.36*firing;
      gl_FragColor=vec4(col+light*open*exposure,opacity);
    }`,seed);

  const stream=Array.from({length:180},()=>({
    start:r(-.4,8.9),angle:r(0,tau),radius:r(.38,1.28),length:r(1.1,3.2),
    depth:r(.3,1),slope:r(-.29,.29)
  }));
  const embers=Array.from({length:270},(_,i)=>({
    start:4.05+Math.floor(i/90)*2.994+r(-.12,.42),side:i%2?1:-1,
    radius:r(.34,1.1),speed:r(.18,1.44),up:r(.046,.48),life:r(.56,2.21),theta:r(0,tau)
  }));
  function glow(x,y,radius,alpha){
    const g=ctx.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,'#ffffff');g.addColorStop(.12,'#cbebffff');
    g.addColorStop(.38,'#6bbcfa83');g.addColorStop(1,'#3066f200');
    ctx.fillStyle=g;ctx.globalAlpha=min(1,alpha);
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  function fallback(t,b){
    const focus=smooth((t-.1)/2.5);
    const shade=ctx.createLinearGradient(0,0,w,0);
    for(const [x,c] of [[0,'#021020db'],[.36,'#0d1d38cb'],[.5,'#3061aa22'],[.64,'#0d1d38cb'],[1,'#021020db']])shade.addColorStop(x,c);
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<11;i++){
      const drift=i===0?0:(i%2?1:-1)*unit*(.041+.038*i)*(1-.8*focus+.038*sin(seed+i+t));
      const x=b.x+drift,size=unit*(i===0?.072:.021),g=ctx.createLinearGradient(x-size,0,x+size,0);
      for(const [u,c] of [[0,'#668fff00'],[.33,'#407deb61'],[.49,'#e3faff'],[.52,'#eeffff'],[.66,'#ffb37650'],[1,'#fffefe00']])g.addColorStop(u,c);
      ctx.globalAlpha=(i===0?.9:.4)*smooth((t-.085*i)/.94);
      ctx.fillStyle=g;ctx.fillRect(x-size,0,2*size,h*smooth(t/2.34));
    }
  }
  function stroke(x,y,u,v,color,width,power){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);
    ctx.globalAlpha=min(1,max(0,power));ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  return (t,b)=>{
    if(hall)hall(t,b);else fallback(t,b);
    ctx.globalCompositeOperation='lighter';
    const H=b.height,X=b.x,y=b.y+.211*H,tip=b.y+.886*H;
    const power=smooth((t-.27)/1.21)*smooth((11.7-t)/2.4);
    const pulse=max(0,cos((t-4.2)*tau/2.994))**3*power*smooth((t-2.42)/1.42);
    // Rays converge in the guard and discharge through the tip. Dust trails
    // accelerate as they approach their focal point.
    for(const m of stream){
      const u=(t-m.start)/m.length;
      if(u<=0||u>=1)continue;
      const f=1-u*u,theta=m.angle+f*m.slope;
      const dx=m.radius*cos(theta)*w*.64,dy=m.radius*sin(theta)*h*.72;
      const x=X+dx*f,v=y+dy*f;
      const brightness=sin(PI*u)*m.depth;
      const trail=.006+.056*u*u;
      stroke(x,v,x+dx*trail,v+dy*trail,'#a7d7ff',m.depth*1.34,.67*brightness);
      if(m.depth>.64)glow(x,v,2.78*m.depth,.86*brightness);
    }
    // Each impact sheds a spray in different planes, leaving a fading wake.
    for(const m of embers){
      const a=t-m.start;
      if(a<0||a>m.life)continue;
      const u=a/m.life,vy=m.up,vx=m.speed*m.side;
      const x=X+vx*unit*1.23*(1-exp(-a*1.09));
      const v=tip+unit*a*(.27*a-vy);
      const brightness=m.radius*(1-u)*(.78+.22*sin(3*a+m.theta));
      stroke(x,v,x-18*vx*(1-u),v+25*(vy-.54*a),'#b5e5ff',m.radius*1.47,brightness);
      if(m.radius>.7)glow(x,v,5*m.radius,brightness*.9);
    }
    ctx.save();ctx.translate(X,tip);ctx.scale(1,.035);
    glow(0,0,.77*w,.09*power+.52*pulse);ctx.restore();
    glow(X,tip,unit*.17,.11*power+.35*pulse);
    glow(X,y,unit*.073,power*(.28+.092*sin(4*t)));
    // Secondary images of the light source inside the lens.
    const s=.39*sin(.67*t+seed);
    for(let j=1;j<6;j++){
      const k=j*.36,lens=H*(.02+.031*(j%3));
      const x=X+s*k*H,v=tip-k*H*.47;
      const g=ctx.createRadialGradient(x,v,0,x,v,lens);
      const color=j%2?'#83dfff':'#ffcb87';
      g.addColorStop(0,color+'12');g.addColorStop(.89,color+'25');g.addColorStop(.96,color+'60');g.addColorStop(1,color+'00');
      ctx.globalAlpha=.26*power+.49*pulse;ctx.fillStyle=g;ctx.fillRect(x-lens,v-lens,lens*2,lens*2);
    }
  };
});
