// XXXV · 태양의 심장
'use strict';
{
const coronaSky=`
    // Luminous gas advects on different scales, with a separate fine field
    // for the convection cells on the visible hemisphere.
    vec3 plasma(vec2 p){
      vec3 sum=vec3(.0);
      float k=.62;
      for(int i=0;i<6;i++){
        sum+=k*field(p);
        p=mat2(1.81,-.99,.99,1.81)*p+1.27;
        k*=.575;
      }
      return sum;
    }
    vec3 heat(float a){
      a=max(.0,a);
      return vec3(1.-exp(-3.63*a),1.-exp(-.72*a*a),1.-exp(-.075*a*a*a));
    }
    void main(){
      float t=time;
      float hand=sign(sin(seed));
      float size=min(.333*view.y,.379*view.x);
      vec2 px=uv*view,d=(px-blade.xy)/blade.z;
      vec2 p=(px-vec2(blade.x,blade.y+.463*blade.z))/size;
      p.x*=hand;
      float r=length(p), altitude=r-1.;
      vec2 dir=p/max(.0001,r);
      vec2 wind=vec2(.088*t+seed,-.13*t);
      vec3 eddy=plasma(p*2.9+wind);
      vec3 stream=plasma(dir*6.1+vec2(seed,.18*t)-dir*(2.*r+.57*t)+.85*eddy.xy);
      vec3 wisps=plasma(dir*21.6-dir*(r*4.4+.75*t)+stream.xy*1.09+wind);
      float life=smoothstep(-.19,1.49,t-.29*r+.5*eddy.y);
      float wave=smoothstep(.47,3.34,t-.61*dot(dir,vec2(.81,.57))+.88*stream.r);
      // A slightly smaller occulting body moves across the disc.
      float shift=2.27-2.27*smoothstep(1.4,6.04,t)-2.37*smoothstep(6.21,10.91,t);
      float distanceToMoon=length(p-vec2(shift,.048*sin(seed)+.09*shift));
      float moon=1.-smoothstep(.939,.949,distanceToMoon);
      float totality=bell(shift*2.7);
      float pulse=1.+.125*sin(3.71*t+seed)+.09*sin(7.*t-2.*r);
      float a=abs(altitude);
      // Narrow radial streamers interleaved with smoky outer layers.
      vec3 ray=field(131.*dir+eddy.xy*.65+wind*.4);
      float streak=max(0.,.62+stream.z+wisps.x+.46*ray.x);
      float rad=exp(-max(.0,altitude)*(1.93-.64*stream.y));
      float plume=max(.0,.48+stream.x+.64*wisps.y+.43*eddy.z);
      float gas=rad*(.093+.67*plume*plume+.32*streak*streak)*wave;
      vec3 col=vec3(.039,.009,.006)+heat(gas*pulse)*vec3(.89,.74,.52);
      col+=vec3(.16,.062,.018)*max(.0,.47+eddy.z+.61*stream.g)*life;
      // Magnetic loops arch back into the surface. Travel the disturbed
      // arc from one footpoint to the other before it cools.
      if(r>.93&&r<1.86){
        for(int i=0;i<8;i++){
          float j=float(i);
          vec3 pick=texture2D(lattice,(vec2(j,floor(seed))+.5)/256.).rgb;
          float elapsed=mod(t+4.53*pick.z+1.63*j,5.9);
          float angle=.7854*j+seed+.48*pick.y+.042*t;
          vec2 axis=vec2(cos(angle),sin(angle));
          vec2 arc=vec2(dot(p,vec2(axis.y,-axis.x)),dot(p,axis)-.943);
          float f=smoothstep(0.,2.81,elapsed);
          float dist=length(arc*vec2(1.,.64+.31*pick.y));
          float shell=.126+.23*pick.x+.13*f;
          float u=atan(arc.x,abs(arc.y)+.0001)*.31831+.5;
          float q=dist-shell+.062*stream.g+.029*wisps.z;
          float path=smoothstep(u-.12,u+.13,f*1.24)*(1.-smoothstep(3.12,5.86,elapsed));
          float line=bell(q*91.)+.56*bell((q+.026+.024*wisps.g)*113.);
          float halo=bell(q*16.)*(.36+wisps.r)*2.;
          col+=heat((.9*line+.59*halo)*path*wave*max(.0,.78+wisps.z+stream.r))*vec3(1.1,.92,.45);
        }
      }
      if(r<1.072){
        float z=sqrt(max(.0,1.-r*r));
        vec2 coord=p/(.77+.42*z);
        vec3 large=plasma(5.*coord+wind*.43);
        vec3 cells=plasma(29.*coord+large.xy*2.3+wind*.81);
        vec3 skin=field(148.*coord+cells.xy*2.1+wind);
        float flux=.83+.4*z+.62*large.b+.67*cells.r+.25*skin.b;
        flux+=.21*bell((cells.y+.32*large.x)*7.);
        flux-=.6*smoothstep(.29,.51,large.g+.39*cells.z);
        float cover=1.-smoothstep(-.009,.014,altitude+.023*wisps.g+.031*stream.r);
        col=mix(col,heat(flux*pulse)*vec3(1.04,.92,.83),cover);
      }
      col+=heat((1.26+stream.z+.49*wisps.x)*exp(-a*17.))*.81;
      col=mix(col,vec3(.017,.006,.008)+vec3(.37,.083,.014)*exp(-abs(distanceToMoon-.94)*17.),moon);
      float edge=altitude+.018*stream.y+.008*wisps.x;
      float fringe=(bell(edge*84.)+.48*exp(-a*11.))*(1.-moon);
      fringe+=.29*bell((distanceToMoon-.946)*144.)*(1.-smoothstep(.95,1.01,r));
      col+=vec3(1.,.63,.196)*fringe*pulse*(.66+totality);
      vec2 flare=p-vec2(shift>0.?-1.:1.,.0);
      float diamond=bell((abs(shift)-.081)*12.)*smoothstep(.0,.051,abs(shift));
      col+=vec3(1.,.77,.34)*diamond*(exp(-length(flare)*6.)+bell(flare.y*71.)*bell(flare.x*1.2));
      // The first light follows the steel and travels out to the corona.
      float glow=bell(d.x*28.)*bell((d.y-.57)*3.);
      float shield=smoothstep(.054,.384,abs(d.x)+max(.0,abs(d.y-.46)-.405));
      float readability=bell((uv.y-.173)*15.)+.83*bell((uv.y-.827)*12.);
      float fade=life*(.13+.87*shield)*(1.-.56*readability*bell((uv.x-.5)*5.));
      float alpha=(.68+.24*bell(altitude*2.)+.22*moon)*fade;
      col=col*fade+vec3(1.,.53,.13)*glow*(.24+.18*sin(31.*d.y-6.*t));
      gl_FragColor=vec4(col,min(1.,alpha));
    }`;
const phoenixSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float x=abs(p.x),s=sign(p.x),beat=motion.x;
      float wing=smoothstep(.048,.105,x)*smoothstep(-.081,.021,p.y);
      if(wing>.0){
        vec3 joint=vec3(.066*s,.099,.0);
        float wrist=smoothstep(.16,.456,x);
        float pinion=smoothstep(.087,.44,x);
        float down=beat-.76*wrist+.33*s-.15*p.y;
        float sweep=.14+.34*cos(down)-.038*cos(21.*p.y+beat)*pinion;
        float flap=motion.y*(.475*sin(down)-.131+.124*wrist*sin(down-1.03));
        float fold=.098*cos(down-.5)*pinion+.035*sin(beat+64.*p.y)*wrist;
        R=roll(s*wing*flap)*yaw(-s*wing*sweep)*pitch(wing*fold);
        p=R*(p-joint)+joint;
      }
      float train=smoothstep(.0,.34,-p.y)*smoothstep(.0,.073,-p.z);
      p.x+=train*(.084*sin(beat*.72+p.y*7.)-.195*motion.z);
      p.z+=train*(.11*cos(beat*.73+p.y*5.+p.x*6.)-.047);
      float head=(1.-smoothstep(.046,.089,x))*smoothstep(.129,.21,p.y);
      vec3 neck=vec3(.0,.157,.065);
      mat3 turn=yaw(light.w*head)*pitch(.113*head*cos(.53*beat));
      p=turn*(p-neck)+neck;
      R=turn*R;
      energy=light.y-.68*x-.32*abs(point.y-.1);
      if(motes!=0){
        float a=hash(point),q=hash(point.yzx+1.1);
        float u=clamp(.5-2.9*energy+.64*(q-.5),.0,1.);
        gl_PointSize=1.+a*a*(3.+4.*light.z);
        p.y+=u*(.21+.46*q)+u*u*.03*sin(beat+6.*q);
        p.x+=u*(.52*a-.26+motion.z*.64)+.09*u*sin(beat*.7+5.*a);
        p.z-=u*(.18+.7*q);
        energy=.72*step(.87,a)*sin(u*3.14159)*(.68+.32*cos(t*13.+q*65.));
      }
    }`,`
    vec3 sparks(){return mix(vec3(1.,.21,.035),vec3(1.39,.88,.35),tex.w);}
    vec4 shade(){
      vec2 fc=vec2(abs(local.x),local.y);
      vec2 wind=vec2(light.x+.137*t,1.84*t);
      vec2 q=fc*vec2(27.,13.)+local.z*34.+wind;
      vec3 billow=noiseAt(q);
      vec3 fire=noiseAt(q*3.7+billow.xy*1.92-wind*6.);
      float amount=tex.w+.235*billow.r+.147*fire.g;
      if(amount<-.062)discard;
      vec3 sun=normalize(vec3(-pose.w*.82,.32,-.43));
      vec3 key=normalize(vec3(.57*pose.w,.68,.46));
      float bounce=sat(.65*dot(N,key)+.39);
      float edge=sat(dot(N,sun)*.71+.34);
      float glint=.54*spec(key,19.+rough*11.)+.89*spec(sun,29.);
      vec3 bronze=albedo*vec3(.98,.77,.51);
      vec3 color=bronze*(.29+.86*bounce+.57*edge)*(.68+.41*albedo);
      color+=vec3(1.,.69,.24)*glint;
      float filaments=sin(257.*(fc.x-.38*fc.y+local.z*.27)+4.28*fire.y);
      float flicker=sat(.51+.78*billow.z+.49*fire.x+.26*filaments);
      float tips=smoothstep(.19,.51,fc.x)+smoothstep(.065,.39,-fc.y);
      float heat=pow(rim,2.69)*(.46+.78*edge)+tips*(.09+.71*flicker);
      heat+=1.72*bell(21.*amount)+.21*bell(6.*amount);
      heat+=.33*max(.0,1.-rough)*flicker;
      heat*=motion.w;
      color+=vec3(1.3,.31,.021)*heat+vec3(.38,.64,.19)*heat*heat;
      color+=vec3(1.,.64,.29)*light.z*(.15+.81*rim);
      return vec4(color,swordGap(.034,.212,.116)*smoothstep(-.06,.037,amount));
    }`];
const firePlumes=[`
      attribute vec2 corner;
      uniform vec2 view;
      uniform vec4 box;
      varying vec2 px;
      void main(){
        px=box.xy+box.zw*corner;
        gl_Position=vec4((px/view*2.-1.)*vec2(1.,-1.),.0,1.);
      }`,`
      precision highp float;
      varying vec2 px;
      uniform sampler2D grain;
      uniform vec4 source,midway,dest;
      uniform vec3 blade;
      uniform float t;
      vec3 field(vec2 q){
        vec2 u=fract(q);
        return texture2D(grain,(floor(q)+u*u*(3.-2.*u)+.5)/256.).rgb-.5;
      }
      vec2 arc(vec2 p,vec2 a,vec2 b,float h){
        vec2 v=b-a;
        float u=clamp(dot(p-a,v)/max(.1,dot(v,v)),.0,1.);
        return vec2(length(p-a-u*v),.5*u+h);
      }
      void main(){
        vec2 uv=(px-source.xy)/source.z;
        vec2 wind=vec2(midway.z,t*2.13);
        vec3 eddy=field(uv*.73+wind);
        vec3 f=field(uv*vec2(2.7,1.4)+1.05*eddy.xy+wind*1.82);
        vec3 w=field(8.81*uv+f.yz+wind*4.5);
        vec2 p=px+source.z*(.69*eddy.xy+.31*f.zy+.082*w.xz);
        vec2 a=arc(p,source.xy,midway.xy,.0),b=arc(p,midway.xy,dest.xy,.5);
        vec2 hit=a.x<b.x?a:b;
        float d=hit.x/(source.z*(1.06-.67*hit.y));
        float flame=(.76+.83*eddy.z+.7*f.x+.28*w.g)*exp(-3.14*d*d);
        float bloom=.19*exp(-d*d*.51);
        float e=max(.0,(bloom+flame)*(1.-hit.y*hit.y)*source.w);
        e*=smoothstep(.031,.09,abs(px.x-blade.x)/blade.z);
        gl_FragColor=vec4(vec3(1.22,.245,.023)*e+vec3(.04,.41,.115)*e*e,.32*min(1.,e));
      }`];
ArmoryNature('solar',({w,h,actor,landmark,spatial,program,noise,quad,ctx,gl,atmosphere,random:r,smooth})=>{
  const {sin,cos,min,max,exp,PI}=Math,turn=PI*2,seed=r(.22,67),side=sin(seed)<0?-1:1;
  const R=min(.333*h,.379*w);
  const corona=gl&&atmosphere(coronaSky,seed);

  const embers=Array.from({length:w<650?476:1160},(_,i)=>({
    wait:r(.04,6.27),ttl:r(1.4,4.66),speed:r(.64,2.46),
    angle:r(0,turn),size:r(.68,2.82),spin:r(-1.18,1.18),phase:r(0,turn),near:i%17===0
  }));
  const bead=document.createElement('canvas');
  bead.width=bead.height=96;
  const brush=bead.getContext('2d'),color=brush.createRadialGradient(48,48,0,48,48,48);
  for(const [d,c] of [[0,'#fff'],[.084,'#fff8bc'],[.18,'#ffc435bf'],[.3,'#ff620661'],[.6,'#ee350021'],[1,'#ff110000']])color.addColorStop(d,c);
  brush.fillStyle=color;brush.fillRect(0,0,96,96);
  function spark(x,y,rx,ry,k){
    ctx.globalAlpha=min(1,k);ctx.drawImage(bead,x-rx,y-ry,2*rx,2*ry);
  }
  function eclipse(x){
    const g=ctx.createRadialGradient(0,0,0,0,0,2.15*R);
    for(const [d,c] of [[0,'#ff751604'],[.32,'#fa521830'],[.45,'#ffb326bf'],[.465,'#fff4bb'],[.477,'#ff7407c9'],[.56,'#f63506a3'],[1,'#71100130']])g.addColorStop(d,c);
    ctx.fillStyle=g;ctx.fillRect(-w,-h,2*w,2*h);
    ctx.save();
    ctx.beginPath();ctx.arc(0,0,R,0,turn);ctx.clip();
    ctx.fillStyle='#170c11b6';ctx.beginPath();ctx.arc(x,0,R*.94,0,turn);ctx.fill();
    ctx.restore();
  }
  // The bird has a single shoulder on each side, an independently lagging
  // wrist, and a train of long feathers that follows the previous bank.
  const phoenix=gl&&actor(...phoenixSurface)('solar-phoenix');
  spatial([[0,0],[2,side*.29],[2.75,side*.35],[3.5,side*.17],[4.25,side*.32],
    [6.15,side*.16],[6.65,side*.35],[7.35,side*.2],[8.65,-.16*side],[9,-.38*side],[12,0]]);
  const focus=max(w,h)*1.53,S=min(w,h),narrow=1-smooth((w/h-.62)/.63);
  const high=r(-.032,.038),phase=r(-.33,.36),pace=r(.84,1.14),span=r(.962,1.029);
  function flight(t,b){
    const rise=smooth((t-1.2)/3.5),arc=smooth((t-4.5)/2.72),dive=smooth((t-7.33)/2.68);
    const beat=4.02*(t-4.72)+2.01+phase-.98*pace*(1-rise)*(4.72-t)+.73*dive;
    const bank=.31*(1-rise)-.09+.084*cos(2.1*t)+.13*arc+.54*dive;
    const x=b.x+side*(w*(.253+.096*(1-rise)+.022*sin(t*1.51+seed)-.546*dive));
    const y=h*(.531+.171*(1-rise)-.096*arc+high+.022*dive+.035*narrow)
      +S*(.032*sin(beat-.4)+.032*cos(1.7*t+seed)+.164*sin(dive*PI));
    const z=S*(-.796+.706*rise+.161*arc+.135*dive);
    const at=[x,y,z,span*min(.474*w,.778*h)*(.57+.43*rise+.115*dive)];
    const pose=[side*(-.68+.39*rise-.208*arc-.332*dive+.086*sin(t*1.45)),
      -.068-.17*(1-rise)+.112*cos(t*1.71)+.24*dive,side*bank,side];
    return {at,pose,beat,bank,stroke:.92+.19*sin(t*2.1+seed)-.57*dive};
  }
  // Sample the preceding wing strokes in 3D. Particles are released into
  // world space, so they keep moving while the next stroke comes down.
  function plumes(f,s,x,y,z){
    const {beat,stroke,at,pose}=f;
    const wrist=smooth((x-.16)/.296),pinion=smooth((x-.087)/.353);
    const down=beat-.76*wrist+.33*s-.15*y;
    const sweep=-s*(.14+.34*cos(down)-.038*cos(21*y+beat)*pinion);
    const flap=s*stroke*(.475*sin(down)-.131+.124*wrist*sin(down-1.03));
    const fold=.098*cos(down-.5)*pinion+.035*sin(beat+64*y)*wrist;
    const v=(y-.099)*cos(fold)-z*sin(fold),d=(y-.099)*sin(fold)+z*cos(fold);
    const u=(x-.066)*s*cos(sweep)+d*sin(sweep);
    return landmark(at,pose,focus,u*cos(flap)-v*sin(flap)+s*.066,
      .099+u*sin(flap)+v*cos(flap),d*cos(sweep)-(x-.066)*s*sin(sweep));
  }
  const feathers=[[.431,.373,.031],[.481,.289,-.024],[.446,.199,-.032],[.353,.096,-.042]];
  // Place three turbulent wakes behind the two leading pinions and the
  // train. Only the small rectangles swept by their recent paths are shaded.
  function flamePass(){
    if(!gl)return;
    const fx=program(...firePlumes);
    if(!fx)return;
    const u=Object.fromEntries(['source','midway','dest','t','view','box','blade','grain'].map(k=>[k,gl.getUniformLocation(fx,k)]));
    return (t,b,history,k)=>{
      gl.useProgram(fx);gl.activeTexture(gl.TEXTURE0);noise();
      gl.uniform1i(u.grain,0);gl.uniform2f(u.view,w,h);
      gl.uniform3f(u.blade,b.x,b.y,b.height);
      gl.uniform1f(u.t,t);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      for(let s=-1;s<=1;s++){
        const knots=[0,8,20].map(j=>{
          const f=history[j],v=j/20;
          let pt;
          if(s)pt=plumes(f,s,...feathers[1]);
          else{
            const a=f.beat*.72-.38*7;
            pt=landmark(f.at,f.pose,focus,-.018+.084*sin(a)-.195*f.bank,
              -.38,-.13+.11*cos(f.beat*.73-2.01));
          }
          const [x,y,L]=pt;
          return [x+L*v*side*(s*.051+.077*f.bank+.018*cos(t*4+v*7)),y-L*v*(s?.149:-.137),L];
        });
        const rad=knots[0][2]*(s?.043:.072);
        const xs=knots.map(p=>p[0]),ys=knots.map(p=>p[1]);
        const l=min(...xs)-2.3*rad,top=min(...ys)-2.3*rad;
        gl.uniform4f(u.box,l,top,max(...xs)-l+2.3*rad,max(...ys)-top+2.3*rad);
        gl.uniform4f(u.source,xs[0],ys[0],rad,k*(s?.93:1.43));
        gl.uniform4f(u.midway,xs[1],ys[1],seed+s*13.9,0);
        gl.uniform4f(u.dest,xs[2],ys[2],0,0);
        quad(fx);
      }
      gl.disable(gl.BLEND);
    };
  }
  const wake=gl&&flamePass();
  function rebirth(t,b){
    if(!phoenix?.ready?.()||t<1||t>10.82)return;
    const f=flight(t,b),{at,pose,beat,bank,stroke}=f;
    const emerge=smooth((t-1.18)/2.35),leave=smooth((t-8.81)/1.83);
    const power=1.19*exp(-((t-6.17)**2)*9)+.51*exp(-((t-4.28)**2)*16)+.68*exp(-((t-9)**2)*12);
    const cut=-.2+.88*emerge-.85*leave;
    const heat=.77+.44*power+.22*sin(beat-.26);
    const v=smooth((t-1)/1.62)*smooth((10.82-t)/.74);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const shown=phoenix(t,b,at,pose,[beat,stroke,bank,heat],[seed,cut,power,-.16+.33*sin(t*1.68)],
      v,focus,cut<.61||power>.19);
    if(!shown)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    const trail=shown*smooth((cut-.151)/.29);
    const history=[f];
    for(let j=1;j<=29;j++)history.push(flight(t-j*.026,b));
    if(wake&&trail>.008)wake(t,b,history,trail*(.83+.33*power));
    for(const s of [-1,1])for(let i=0;i<feathers.length;i++){
      for(let j=0;j<history.length;j++){
        const u=j/(history.length-1),old=history[j];
        const [x,y,L]=plumes(old,s,...feathers[i]);
        const a=seed+i*3.73+j*5.52+3.42*t;
        const px=x+L*u*(.043*sin(a)+.046*s*side+.076*bank*side);
        const py=y+L*u*(.063*cos(2.7*a)-.134);
        const k=trail*(1-u)**2*(.68+.32*sin(a*2.7))*(1-.074*i);
        if(k<.005||Math.abs(px-b.x)<b.height*.042)continue;
        const rad=L*(.018+.036*u);
        spark(px,py,rad,rad*1.61,k*.76);
        if(j%3===0)spark(px,py,rad*.23,rad*.21,k);
      }
    }
    const [px,py,L]=landmark(at,pose,focus,0,.088,.103);
    const energy=shown*(.49+.32*power+.083*cos(beat*2))*smooth((cut+.051)*6);
    spark(px,py,L*.142,L*.18,energy);
    spark(px,py,L*.316,L*.009,energy*.69);
    ctx.restore();
  }
  return (t,b)=>{
    const H=b.height,cy=b.y+.463*H;
    const occulted=R*side*(2.27-2.27*smooth((t-1.4)/4.64)-2.37*smooth((t-6.21)/4.7));
    if(corona)corona(t,b);
    rebirth(t,b);
    ctx.translate(b.x,cy);
    if(!corona)eclipse(occulted);
    ctx.globalCompositeOperation='lighter';
    // The same set of knots drives nested arches. Each bundle briefly
    // uncoils and sheds sparks rather than rotating as one wheel.
    for(let i=0;i<11;i++){
      const age=(t+i*1.738+seed)%5.83,k=sin(PI*age/5.83)*smooth((t-.3)/2.);
      if(k<.008)continue;
      const a=i*2.4+.041*t+seed,span=R*(.17+.08*sin(i*9+seed)),height=R*(.26+.17*cos(i*87))*k;
      const visible=smooth((Math.hypot(R*cos(a)-occulted,R*sin(a))/R-.8)/.3);
      if(corona&&!visible)continue;
      ctx.save();ctx.rotate(a);
      ctx.lineWidth=max(.6,R*.003);
      for(let j=0;j<7;j++){
        ctx.strokeStyle=j%3?'#ff7d1c':'#ffe48d';
        ctx.globalAlpha=k*(j%3?.19:.29)*visible;
        ctx.beginPath();
        const start=smooth((age-3.58)/2.25),end=smooth(age/2.46);
        for(let n=0;n<=52;n++){
          const u=start+(end-start)*n/52,lift=sin(u*PI),flicker=.009*cos(24*u+j+t*3)+.007*sin(51*u+seed-t*4);
          const x=.93*R+(height*(1+.046*j)+R*(.16+flicker))*lift;
          const y=-cos(PI*u)*span*(1+.052*j)+lift*R*(.31*sin(a+t*.82)+flicker);
          ctx.lineTo(x,y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
    for(const v of embers){
      if(t<v.wait)continue;
      const life=(t-v.wait)/v.ttl,u=life%1,arc=v.angle+v.spin*u+.09*sin(v.phase+7*u);
      const z=1+.43*sin(v.phase+4*u);
      const dist=R*((life<1?.06:.91)+v.speed*(1-(1-u)**2));
      const x=dist*cos(arc),y=dist*sin(arc)-u*u*R*.53;
      const k=sin(PI*u)*(.64+.32*sin(t*8+v.phase));
      const radius=v.size*z*(v.near?4.9:1.9);
      spark(x,y,radius,radius*1.28,k);
      if(v.size>2.45){
        ctx.globalAlpha=k*.68;ctx.strokeStyle='#ffb636';ctx.lineWidth=1.13;
        ctx.beginPath();ctx.moveTo(x,y);
        ctx.lineTo(x-radius*cos(arc+v.spin*u),y-radius*sin(arc+v.spin*u));ctx.stroke();
      }
    }
    const k=smooth(t/1.68)*(.52+.23*cos(t*5.7)+.23*sin(t*3.5));
    spark(0,-.257*H,H*.22,H*.21,k);
    spark(0,-.257*H,H*.47,5.3,k*.7);
    spark(0,.397*H,H*.195,H*.125,.91*smooth((t-1.4)/2));
  };
},({atmosphere,actor,program})=>{
  atmosphere(coronaSky);
  actor(...phoenixSurface);
  program(...firePlumes);
});
}
