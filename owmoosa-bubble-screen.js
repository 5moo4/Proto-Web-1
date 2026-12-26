// XLV · 물거품의 요람
'use strict';
ArmoryNature('bubble',({w,h,ctx,gl,atmosphere,program,cardSampler,quad,smooth,random:r})=>{
  const {sin,cos,exp,PI,min,max}=Math,S=min(w,h),seed=r(1,82),tau=PI*2;
  const back=gl&&atmosphere(`
    void main(){
      vec2 d=(uv*view-blade.xy)/blade.z;
      float t=time;
      vec2 ray=vec2((uv.x-.49)/(.46+uv.y),uv.y);
      vec3 shaft=field(vec2(ray.x*28.+seed,t*.33));
      vec3 fog=field(uv*vec2(5.,6.)+vec2(seed,.17*t));
      vec3 water=field(uv*vec2(15.,34.)+vec2(t*.36,-.32*t)+fog.yz);
      float beam=bell((ray.x+.19)*2.5)*(.31+shaft.g+.39*shaft.b+.28*fog.y);
      vec3 col=vec3(.013,.068,.109)+vec3(.35,.59,.89)*beam*(1.-uv.y);
      float h=uv.y-.758;
      if(h>-.074){
        float z=1./(.12+max(.0,h));
        vec2 p=vec2((uv.x-.5)*2.26*z,z*3.16);
        vec3 w=field(p+vec2(seed,.83*t)+.58*water.xy);
        vec3 noise=field(p*3.76+w.xy+vec2(0.,-.94*t));
        float ripples=bell(4.7*(w.r+.5*noise.g));
        float glimmer=bell(6.5*(uv.x-.5+.26*w.r-.108));
        vec3 pool=vec3(.13,.27,.42)*(.61+.54*w.r+.23*noise.g);
        pool+=vec3(.59,.79,.97)*ripples*(.17+glimmer*.89);
        col=mix(col,pool,smoothstep(-.046,.03,h+.038*water.g));
      }
      col+=vec3(.29,.48,.69)*(.45+fog.g+.21*water.g)*bell(h*12.);
      float protect=.08+.92*smoothstep(.031,.39,abs(d.x)+max(.0,abs(d.y-.49)-.41));
      float a=protect*smoothstep(-.32,1.64,t+uv.y-.34+fog.r)*.74;
      gl_FragColor=vec4(max(vec3(0.),col)*a,a);
    }`,seed);
  // Front and rear interfaces of a soap film reflect the hall in opposite
  // directions. Thickness falls at the pole as the liquid drains down.
  function opticalFilm(){
    const p=program(`
      attribute vec2 corner;
      uniform vec2 view;
      uniform vec4 ball;
      varying vec2 local;
      void main(){
        local=corner*2.22-1.11;
        vec2 pos=ball.xy+local*ball.zw;
        gl_Position=vec4(pos/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      }`,`
      precision highp float;
      varying vec2 local;
      uniform sampler2D lattice,photo;
      uniform vec4 state;
      float bell(float x){return exp(-x*x);}
      vec3 weave(vec2 q){return texture2D(lattice,q/256.).rgb-.5;}
      vec3 hall(vec3 n,float spin){
        vec2 sky=vec2(atan(n.x,n.z+.0001)*.15915+.5,.5+.5*n.y);
        sky.x=fract(sky.x+.16*sin(spin));
        vec3 color=texture2D(photo,sky).rgb;
        float skylight=smoothstep(.0,.65,-n.y);
        float port=bell((n.x+.4+.086*sin(spin))*8.)*bell((n.y+.51)*6.);
        float gold=bell((n.x-.6)*8.)*bell((n.y-.12)*5.);
        return color*color*1.21+skylight*vec3(.18,.31,.55)+port*vec3(1.55,1.62,1.85)+gold*vec3(.97,.63,.32);
      }
      void main(){
        float t=state.x,seed=state.y;
        vec2 pos=local;
        float radial=length(pos);
        if(radial>1.07)discard;
        pos+=pos*(.013*sin(pos.y*4.81+seed+2.2*t)+.018*cos(pos.x*3.9-.97*t+seed));
        float r=length(pos);
        float aa=min(.116,state.w);
        float cover=1.-smoothstep(1.-aa,1.+aa,r);
        if(cover<.002)discard;
        float z=sqrt(max(0.,1.-r*r));
        vec3 n=normalize(vec3(pos,z));
        vec3 dir=reflect(vec3(0.,0.,-1.),n);
        float rim=pow(1.-z,2.63);
        vec2 q=vec2(pos.x+.33*z,pos.y-.056*t);
        vec3 a=weave(q*2.76+vec2(seed,t*.148));
        vec3 b=weave(q*vec2(7.,17.)+a.rg*1.84+seed);
        float drain=pos.y+.22*a.r+.097*b.g+.083*sin(seed+q.x*3.9+t);
        float thickness=(498.+202.*drain+76.*sin(seed+.39*t)+27.*a.b)*sqrt(.431+.569*z*z);
        vec3 wavelength=vec3(646.,532.,448.);
        vec3 spectrum=.5-.5*cos(16.713*thickness/wavelength);
        vec3 sky=hall(dir,seed+.239*t);
        vec3 floorLight=hall(vec3(-dir.x,-dir.y,dir.z),seed-.19*t);
        vec3 reflection=sky+.52*floorLight;
        float stress=bell((drain-.63)*21.)*.18+.14*bell((drain+.57)*23.);
        vec3 film=reflection*(.22+.53*spectrum)*(.59+.94*rim);
        film+=spectrum*(.033+.28*rim+stress*.69+.036*b.b)*(.9+z);
        float win=bell((dir.x+.21)*6.)*bell((dir.y+.46)*13.)*smoothstep(.28,.71,z);
        float bright=bell((dir.x-.39)*14.)*bell((dir.y-.56)*18.);
        float sheen=bell((r-.977)*64.)*(.25+.18*dir.x+.34*abs(pos.y));
        film+=vec3(.95,.98,1.)*(win*1.66+bright+sheen+.28*rim);
        float alpha=(.148+.46*rim+.12*abs(pos.y)+.18*sheen);
        gl_FragColor=vec4(film,alpha)*cover*state.z;
      }`);
    if(!p)throw new Error('Thin film unavailable');
    const loc=n=>gl.getUniformLocation(p,n),ball=loc('ball'),state=loc('state'),photo=cardSampler();
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);
    gl.uniform1i(loc('photo'),1);gl.uniform1i(loc('lattice'),0);
    return (t,b,list)=>{
      photo();back(t,b);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(p);
      for(const m of list){
        gl.uniform4f(ball,m.x,m.y,m.r*m.squash,m.r/m.squash);
        gl.uniform4f(state,t,m.phi,m.alpha,1/max(1,m.r));
        quad(p);
      }
      gl.disable(gl.BLEND);
    };
  }

  function fallback(t,b,list){
    const water=ctx.createLinearGradient(0,0,0,h);
    water.addColorStop(0,'#7abbef76');water.addColorStop(.61,'#06152b65');
    water.addColorStop(.77,'#80bceb83');water.addColorStop(1,'#18386580');
    ctx.fillStyle=water;ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();
      ctx.translate(m.x,m.y);ctx.scale(m.r*m.squash,m.r/m.squash);
      ctx.globalAlpha=m.alpha;
      const film=ctx.createRadialGradient(0,.04,0,0,0,1);
      ['#91e5ff0a','#9cd9ff2b','#d398ff45','#88ffff6f','#fbebbcbb','#effaff'].forEach((c,i)=>film.addColorStop([0,.6,.8,.92,.977,1][i],c));
      ctx.fillStyle=film;ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill();
      ctx.lineWidth=min(.18,2/m.r);
      for(let j=0;j<4;j++){
        const a=j*PI/2+.29*sin(m.phi+t);
        ctx.strokeStyle=['#ffbfee','#afffee','#9cbbff','#ffc691'][j];
        ctx.beginPath();ctx.arc(0,0,.85+.08*sin(m.phi+j+t),a,a+1.28);ctx.stroke();
      }
      ctx.fillStyle='#efffffde';
      ctx.beginPath();ctx.ellipse(-.33,-.68,.22,.063,-.44,0,tau);ctx.fill();
      ctx.restore();
    }
  }
  const draw=gl?opticalFilm():fallback;
  // The bigger bubbles drift in the foreground. A separate plume of
  // fine bubbles curls out from the blade and follows the rising current.
  const bubbles=Array.from({length:w>700?158:104},(_,i)=>{
    const hero=i<18, near=i<6;
    const start=hero?(i<6?.29*i:r(1.6,9.4)):r(-1.32,10.5);
    const radius=S*(hero?(near?r(.089,.14):r(.04,.093)):.004+.031*r(0,1)**2.4);
    const life=hero?r(6.3,9.1):r(3.2,6.1);
    const burst=r(0,1)<(near?.36:.55)?life*r(.39,.84):life;
    const spray=burst<life?Array.from({length:hero?32:6},(_,j)=>({
      angle:j*2.4+r(-.22,.22),v:r(.34,1.55),size:r(.48,1.54),ttl:r(.24,.75)
    })):[];
    return {start,radius,life,burst,hero,spray,side:i%2?1:-1,phi:r(.1,32),
      offset:near?.112+.089*Math.floor(i/2)+r(-.018,.018):hero?r(.105,.37):r(.012,.053),
      drift:near?r(.05,.11):hero?r(.033,.17):r(.012,.36),
      lift:near?r(.76,1.02):r(.83,1.13),pace:r(1.1,2.31)};
  }).sort((a,b)=>a.radius-b.radius);
  function rise(m,age,b){
    const u=age/m.life,f=m.phi+m.pace*age;
    const launch=m.hero?h*m.lift:b.y+b.height*(m.lift-.16);
    const y=launch-(launch+m.radius*1.6)*u+S*.015*sin(f);
    const lateral=w*(m.offset+m.drift*(1-exp(-u*3.9)))+S*.04*sin(f*.76)+S*.013*cos(f*1.73);
    const x=b.x+m.side*lateral;
    const squash=1+.045*sin(f*2.1)+.023*sin(3.71*f);
    return {x,y,squash,phi:m.phi,r:m.radius*(.93+.13*u),
      alpha:smooth(age/.46)*smooth((m.life-age)/.46)*(m.hero?.97:.71)};
  }
  return (t,b)=>{
    const list=[],sprays=[];
    for(const m of bubbles){
      const age=t-m.start;
      if(age<=0||age>m.burst+.76)continue;
      if(age<m.burst)list.push(rise(m,age,b));
      else if(m.spray.length)sprays.push({m,center:rise(m,m.burst,b),dt:age-m.burst});
    }
    draw(t,b,list);
    ctx.globalCompositeOperation='lighter';
    const lightY=b.y+b.height*(.49+.29*cos(t*1.4));
    const halo=ctx.createRadialGradient(b.x,lightY,0,b.x,lightY,.21*b.height);
    halo.addColorStop(0,'#b9f6ff89');halo.addColorStop(.26,'#92c9ff48');halo.addColorStop(1,'#4ac9ff00');
    ctx.fillStyle=halo;ctx.fillRect(b.x-b.height*.22,lightY-b.height*.22,b.height*.44,b.height*.44);
    for(const {m,center:c,dt} of sprays){
      ctx.fillStyle='#d9faff';
      for(const p of m.spray){
        if(dt>=p.ttl)continue;
        const d=c.r*(1+p.v*dt)+S*.056*dt;
        const x=c.x+c.squash*d*cos(p.angle);
        const y=c.y+d*sin(p.angle)/c.squash+S*dt*(.39*dt-.133);
        ctx.globalAlpha=smooth(1-dt/p.ttl)*c.alpha;
        ctx.beginPath();ctx.arc(x,y,p.size,0,tau);ctx.fill();
      }
    }
    for(const m of list){
      const flash=max(0,cos(t*3.4+m.phi))**12;
      if(flash<.01||m.r<.02*S)continue;
      const x=m.x-m.r*m.squash*.55,y=m.y-m.r*.81/m.squash,l=min(21,m.r*.33);
      ctx.strokeStyle='#f9fdff';ctx.lineWidth=.95;ctx.globalAlpha=.87*flash*m.alpha;
      ctx.beginPath();ctx.moveTo(x-l,y);ctx.lineTo(x+l,y);ctx.moveTo(x,y-.55*l);ctx.lineTo(x,y+.55*l);ctx.stroke();
    }
  };
});
