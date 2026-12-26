// XXXV · 태양의 심장
'use strict';
ArmoryNature('solar',({w,h,ctx,gl,atmosphere,random:r,smooth})=>{
  const {sin,cos,min,max,exp,PI}=Math,turn=PI*2,seed=r(.22,67),side=sin(seed)<0?-1:1;
  const R=min(.333*h,.379*w);
  const corona=gl&&atmosphere(`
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
    }`,seed);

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
  return (t,b)=>{
    const H=b.height,cy=b.y+.463*H;
    const occulted=R*side*(2.27-2.27*smooth((t-1.4)/4.64)-2.37*smooth((t-6.21)/4.7));
    if(corona)corona(t,b);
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
});
