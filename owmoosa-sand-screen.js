// XIII · 사막의 모래시계
'use strict';
ArmoryNature('sand',({w,h,ctx,gl,random,smooth,program,quad,buffer,noise})=>{
  const {sin,cos,pow,PI,min}=Math;
  const seed=random(1,58),hand=Math.random()<.5?-1:1,tau=PI*2;
  const short=min(w,h),narrow=w<650;
  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(2.*uv.x-1.,1.-2.*uv.y,0.,1.);
    }`;
  const ground=`
    precision highp float;
    uniform sampler2D lattice;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float seed,t,hand;
    varying vec2 uv;
    float bell(float x){return exp(-x*x);}
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    // The slip face falls away sharply behind the crest. Crossing wind
    // ripples follow the local tangent, then disappear into its lee.
    vec4 dune(vec2 p,float band,float head,float exposure,float near){
      float x=p.x+(band*7.1+seed)*hand;
      float u=x*4.67+t*.103;
      float a=sin(u)+.28*sin(2.1*u+band*12.)+.092*cos(4.3*u-.5*t);
      float drift=.017*sin(t*1.5+band*6.3+p.x*11.);
      float cliff=1.-head*(.69+.35*a+.38*pow(abs(uv.x-.5)*2.,1.6))+drift;
      float d=(p.y-cliff)*view.y/min(view.x,view.y);
      if(d<-.092)return vec4(0.);
      float dx=cos(u)+.588*cos(2.1*u+band*12.)-.396*sin(4.3*u-.5*t);
      vec3 r=n(p*vec2(6.,13.)+band+seed);
      float slope=dx*hand+.34*r.y-.85+min(.85,max(d,0.)*6.2);
      float sun=smoothstep(-.53,.13,slope+.53);
      vec3 grit=texture2D(lattice,p*min(view.x,view.y)/203.+r.xy).rgb;
      float striae=353.*(p.y+.013*sin(16.*x+2.8*p.y)+.019*a+.024*r.y+.17*x);
      float ripple=sin(striae)+.55*sin(striae*2.+.8)+.18*cos(striae*3.-.7);
      float light=sun*(.72+.065*ripple+.34*r.y)+.12*(r.g+r.b);
      float ridge=bell(d*198.)*clamp(.44+.65*sun+.44*r.r,0.,1.);
      vec3 col=mix(vec3(.138,.059,.034),vec3(.98,.628,.265),clamp(light,0.,1.15));
      col+=vec3(1.,.74,.42)*(.18*bell(62.*d)+.77*ridge);
      col*=exposure*(.81+.37*grit.b);
      col+=vec3(.83,.56,.21)*(.014+.06*sun)*ripple;
      float sand=smoothstep(.9,.99,grit.r)*smoothstep(.72,.94,grit.g);
      col+=sand*vec3(.98,.77,.41)*(.34+sun)*(.65+.32*sin(x*21.+p.y*9.-t*2.42));
      float air=exp(-abs(d)*47.)*smoothstep(.12,.84,grit.y)*(.27+.6*r.b);
      float opacity=smoothstep(-.001,.002,d)*near;
      return vec4(max(col,vec3(0.))*opacity+vec3(.92,.63,.29)*air,opacity);
    }
    void main(){
      vec2 px=uv*view;
      vec2 p=vec2(px.x/min(view.x,view.y),uv.y);
      vec2 s=(px-blade.xy)/blade.z;
      float edge=abs(uv.x-.5)*2.;
      float rise=smoothstep(.15,3.6,t-.72*edge)*(1.-smoothstep(9.25,12.,t));
      float wind=hand*(.38*t+.085*sin(1.7*t));
      float side=smoothstep(0.,.86,edge);
      vec2 slope=vec2(p.x*hand,p.y);
      vec2 drift=vec2(wind,0.);
      vec2 field=slope*vec2(2.71,4.64)+vec2(seed,seed*.33)-vec2(t*.41,0.);
      vec3 a=n(field);
      vec3 b=n(field*2.36+a.gb*1.12-drift);
      vec2 strand=field*vec2(2.18,6.33)+a.xy*1.9+b.gb*1.07;
      vec3 c=n(strand-2.*drift);
      vec3 cloud=a+.57*b+.31*c+.19*n(strand*3.2+1.61*c.rg-drift);
      float mass=smoothstep(-.49,.61,cloud.x+.23*cloud.b);
      float sun=hand>0.?.82:.18;
      float altitude=(uv.x-sun)/(1.+uv.y*.57);
      float sunbeam=n(vec2(altitude*11.-t*.043,seed)).g+.44*n(vec2(altitude*43.,seed+t*.13)).b;
      float ray=smoothstep(-.38,.75,sunbeam)*bell(altitude*3.1);
      float glow=bell(altitude*5.)*bell((uv.y+.081)*3.03);
      float curtain=smoothstep(-.1,.7,side+.43*mass+.26*cloud.r-.14);
      float density=rise*(.16+.54*mass)*curtain*(.42+.61*side);
      float sandLight=ray*(.28+.45*mass)*rise+glow*rise;
      vec3 col=vec3(.16,.064,.031)*density+vec3(.81,.40,.103)*density*(mass+.13+cloud.b*.26);
      col+=vec3(.96,.57,.22)*sandLight*.57;
      float alpha=density*.84;
      // A slow sandfall at the grip and a more turbulent helix
      // winding up from the base share the phase of the particle stream.
      float lift=.85-s.y;
      float curl=15.3*lift-3.64*t+seed;
      float fall=bell((abs(s.x)-.027-.022*cloud.r)*29.)*smoothstep(.17,.29,s.y)*(1.-smoothstep(.78,.92,s.y));
      float awake=smoothstep(-.26,.34,t-1.67*max(0.,lift))*(1.-smoothstep(9.1,11.62,t));
      float str=bell((s.x-.074*sin(curl)*hand-.013*cloud.r)*53.)*(.59+.4*cos(curl));
      str*=smoothstep(.17,.32,s.y)*(1.-smoothstep(.76,.87,s.y));
      float point=bell((s.y-.859)*16.)*bell(s.x*3.46)+.5*bell((s.y-.222)*29.)*bell(s.x*8.);
      col+=vec3(1.,.59,.195)*awake*(.29*fall+.86*str+.52*point);
      for(int i=0;i<3;i++){
        float k=float(i);
        float height=(.209-.056*k)*rise-.062*(1.-rise);
        vec4 hill=dune(p,k,height,.73+.067*k,.82+.09*k)*rise;
        col=col*(1.-hill.a)+hill.rgb;
        alpha=alpha*(1.-hill.a)+hill.a;
      }
      float veil=smoothstep(.55,1.,uv.y)*side*rise*mass;
      col+=vec3(.53,.294,.115)*veil;
      gl_FragColor=vec4(col,min(.985,alpha+veil*.23));
    }`;
  const particles=`
    precision highp float;
    attribute vec4 grain;
    attribute vec4 gust;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float seed,t,hand,dpr;
    varying vec4 tint;
    void main(){
      float kind=grain.w;
      float theta=grain.y*6.283185;
      float k=grain.z;
      float len=min(view.x,view.y);
      float H=blade.z;
      float u=fract(grain.x+t*gust.x);
      float life=smoothstep(.0,.086,u)*(1.-smoothstep(.81,1.,u));
      vec2 p;
      float bright,age,z=.5;
      if(kind<.5){
        // A flaring cone of grains revolves around the blade, free at
        // its upper edge and narrowing to a thread at the waist.
        float lift=.89*u;
        float phase=lift*15.3-3.64*t+seed+gust.y*.34;
        float radius=.073+.038*gust.z+.47*pow(max(0.,u-.55),1.9);
        float angle=phase+theta*k*k*.69;
        float smear=sin(phase*.69+t*1.73+theta)*.016;
        z=cos(angle);
        p=blade.xy+H*vec2(hand*radius*sin(angle)+smear*k,.85-lift+.013*gust.y);
        p.x+=hand*view.x*.44*pow(max(0.,u-.61)*2.55,2.)*(.54+.51*gust.z);
        bright=(.16+.59*smoothstep(-.98,.76,z))*(.42+.58*k);
        age=t-1.65*lift;
      }else if(kind<1.5){
        // Falling veils split at the guard and accelerate towards the stone.
        float side=grain.y<.5?-1.:1.;
        float r=.036+.079*abs(gust.z)+.083*u*u*u;
        float fall=.225+.71*(.18*u+.82*u*u);
        p=blade.xy+H*vec2(side*(r+.018*sin(17.*fall+theta*.4+t*2.2)+.038*gust.y),fall);
        bright=.25+.56*abs(gust.y);age=t-.32-u*1.07;
      }else if(kind<2.5){
        // Side gusts are skewed around the source. The passing front
        // carries a thin leading edge and a wider, slower veil of fines.
        float side=grain.y<.5?-1.:1.;
        float angle=theta+seed;
        float stream=floor(gust.w*3.);
        float d=.075+.62*pow(u,1.17);
        float roll=d*7.2-t*1.7+stream*2.08+side*.89+seed;
        float wind=sin(roll*.76+.21*gust.z);
        float y=(.81-.35*u-.133*stream)*H-.23*view.y*wind*u;
        float size=.018+.053*u;
        y+=view.y*size*(gust.y+.28*sin(3.1*roll+angle*.72)+k*gust.z);
        p=vec2(blade.x+side*view.x*d,blade.y+y);
        bright=(.62+.31*cos(roll))*(.79+.31*gust.z);
        age=t-u*2.78-.29*stream;
        z=gust.z*.71+.31*cos(roll);
      }else{
        float gustTime=.7*t+theta;
        float d=u*1.4-.18;
        float y=.98-.89*k+.054*sin(d*8.+seed+t*1.3)+gust.y*.053;
        p=vec2(hand>0.?d:1.-d,y)*view;
        z=gust.z;
        bright=.57+.31*cos(gustTime*3.08);
        age=t-.73-1.36*u;
      }
      float cover=smoothstep(.0,.69,age)*life;
      if(kind>=1.5)cover*=1.-smoothstep(8.78,11.9,t-u*.68);
      float lum=.53+.21*sin(93.*grain.y+6.7*t+gust.z*14.);
      float glitter=pow(max(0.,sin(theta*87.+t*6.66+gust.y*23.)),14.);
      float flare=glitter*smoothstep(.78,.99,k);
      float strength=cover*bright;
      float shape=(.53+.91*gust.w+.59*z)*(1.+flare*1.72);
      gl_PointSize=clamp(dpr*shape*clamp(len/862.,.71,1.6),1.,7.);
      gl_Position=vec4(p/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      vec3 c=mix(vec3(.79,.355,.089),vec3(1.,.847,.45),k);
      c+=vec3(1.,.92,.71)*flare*1.28;
      tint=vec4(c*(lum+flare)*strength,strength*.41);
    }`;
  const grains=`
    precision highp float;
    varying vec4 tint;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      gl_FragColor=tint*(1.-smoothstep(.0,1.,dot(q,q)));
    }`;

  function desert(){
    const air=program(vertex,ground),dust=program(particles,grains);
    if(!air||!dust)throw new Error('Sand program unavailable');
    gl.activeTexture(gl.TEXTURE0);noise();
    const variables=[air,dust].map(handle=>{
      gl.useProgram(handle);
      const loc=name=>gl.getUniformLocation(handle,name);
      gl.uniform2f(loc('view'),w,h);gl.uniform1f(loc('seed'),seed);
      gl.uniform1f(loc('hand'),hand);
      return {time:loc('t'),blade:loc('blade')};
    });
    gl.uniform1f(gl.getUniformLocation(dust,'dpr'),gl.drawingBufferWidth/w);
    const attr=['grain','gust'].map(name=>gl.getAttribLocation(dust,name));
    const count=narrow?36700:79900,layout=new Float32Array(count*8);
    const speeds=[.235,.49,.172,.226];
    for(let i=0;i<count;i++){
      const type=i<count*.18?0:i<count*.32?1:i<count*.86?2:3;
      const j=i*8;
      layout[j]=Math.random();layout[j+1]=Math.random();layout[j+2]=Math.random();
      layout[j+3]=type;layout[j+4]=speeds[type]*random(.7,1.39);
      layout[j+5]=(Math.random()+Math.random()+Math.random()-1.5)*.73;
      layout[j+6]=random(-1,1);layout[j+7]=Math.random();
    }
    const vb=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,layout,gl.STATIC_DRAW);
    return (t,b)=>{
      const apply=(handle,loc)=>{
        gl.useProgram(handle);
        gl.uniform1f(loc.time,t);gl.uniform3f(loc.blade,b.x,b.y,b.height);
      };
      gl.disable(gl.BLEND);apply(air,variables[0]);quad(air);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      apply(dust,variables[1]);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      for(let i=0;i<2;i++){
        gl.enableVertexAttribArray(attr[i]);
        gl.vertexAttribPointer(attr[i],4,gl.FLOAT,false,32,i*16);
      }
      gl.drawArrays(gl.POINTS,0,count);
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  const draw=gl?desert():null;
  const flecks=Array.from({length:gl?(narrow?480:930):(narrow?2150:4600)},(_,i)=>({
    u:Math.random(),v:random(.108,.35),phase:random(0,tau),z:random(.14,1),y:Math.random(),side:i%2?1:-1,
    bright:Math.random()>.74,r:random(.42,1.47),mode:i%5
  }));
  const flare=document.createElement('canvas');flare.width=flare.height=64;
  const g=flare.getContext('2d'),light=g.createRadialGradient(32,32,0,32,32,32);
  light.addColorStop(0,'#ffffee');light.addColorStop(.11,'#ffdda8dc');light.addColorStop(.33,'#fba53765');light.addColorStop(1,'#ea841800');
  g.fillStyle=light;g.fillRect(0,0,64,64);
  function dunes(t){
    const top=1.11-.31*smooth(t/3.4)+.29*smooth((t-8.7)/3.2);
    const filter=ctx.createLinearGradient(0,h*.12,0,h);
    filter.addColorStop(0,'#7e3d1050');filter.addColorStop(.46,'#aa550d23');filter.addColorStop(1,'#ffb13f85');
    ctx.fillStyle=filter;ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const a=i*11+seed;
      const layer=ctx.createLinearGradient(0,h*(top-.087+.047*i),0,h);
      layer.addColorStop(0,'#eda950');layer.addColorStop(.4,'#965222');layer.addColorStop(1,'#30160a');
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<w+4;x+=4){
        const y=top+.047*i+.072*sin(x/short*5.6+a+t*.27)+.015*cos(x/short*19+a)-.072*pow(2*x/w-1,2);
        ctx.lineTo(x,y*h);
      }
      ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=layer;ctx.fill();
      ctx.strokeStyle='#ffce7999';ctx.lineWidth=1;ctx.stroke();
    }
  }
  return (t,blade)=>{
    if(draw)draw(t,blade);else dunes(t);
    const H=blade.height;
    ctx.globalCompositeOperation='lighter';
    for(const f of flecks){
      const u=(f.u+t*f.v)%1;
      const a=u*13.62-3.64*t+seed+f.phase*.15;
      const phase=sin(t*4.23+f.phase);
      let x,y;
      if(f.mode===0){
        x=blade.x+H*hand*sin(a)*(.047+u*.082)*(.67+.68*f.y);
        y=blade.y+H*(.85-u*.89);
      }else if(f.mode<3){
        x=blade.x+f.side*w*(.034+u*.62)+.032*short*phase;
        y=blade.y+H*(.84-u*.29-.18*f.mode)+short*u*(.16*cos(7*u-1.7*t+seed+f.side)+.27*(f.y-.5));
      }else{
        x=w*(hand>0?u:1-u);
        y=h*(f.y+.11*sin(6.5*u+f.phase+1.26*t));
      }
      if(x<0||y<0||x>w||y>h)continue;
      const fade=sin(u*PI)*smooth((t-u*2)/.88)*f.z;
      const size=f.r*(.65+f.z);
      ctx.globalAlpha=fade*(.69+.26*phase);
      ctx.fillStyle=f.bright?'#ffe6ad':'#e2932d';
      ctx.beginPath();ctx.arc(x,y,size*.53,0,tau);ctx.fill();
      if(f.bright&&phase>.16){
        ctx.globalAlpha=fade*phase;
        ctx.drawImage(flare,x-size*5,y-size*5,size*10,size*10);
      }
    }
    ctx.globalAlpha=.68+.19*cos(t*3.65);
    for(const k of [.224,.857]){
      const x=blade.x,y=blade.y+H*k;
      ctx.drawImage(flare,x-H*.18,y-H*.115,H*.36,H*.23);
      ctx.drawImage(flare,x-H*.44,y-H*.017,H*.88,H*.034);
    }
  };
});
