// XXVI · 은실의 덫
'use strict';
{
const lightSky=`
    void main(){
      vec2 v=(uv*view-blade.xy)/blade.z;
      float t=time;
      vec2 p=uv*view/min(view.x,view.y);
      vec2 flow=p*3.+vec2(.093*t+seed,-.087*t);
      vec3 a=field(flow);
      vec3 b=field(flow*2.7+1.9*a.yz);
      vec3 c=field(flow*5.84+1.8*a.xz+.93*b.xy);
      float clouds=a.y+.5*b.x+.24*c.y+.1*field(flow*17.+b.xy).x;
      float slope=(uv.x-.44-.33*sin(seed))/(uv.y+.31);
      float beams=.17+.93*field(vec2(12.*slope+seed,.11*t)).x
                       +.32*field(vec2(62.*slope,.2*t)).y;
      float mist=smoothstep(-.19,.65,clouds+.47*uv.y)*(.32+.51*uv.y);
      float side=smoothstep(.0,.52,abs(uv.x-.5));
      float rays=bell(slope*2.)*exp(-uv.y*2.6)*(1.1+beams);
      float veil=smoothstep(.0,1.75,t-.6*abs(v.x)+clouds*.48);
      vec3 colour=vec3(.012,.021,.045)+vec3(.17,.215,.32)*mist+vec3(.41,.53,.76)*rays;
      float alpha=.47+.25*side+.16*mist;
      float mask=.24+.76*smoothstep(.06,.48,abs(v.x)+max(.0,abs(v.y-.48)-.34));
      gl_FragColor=vec4(colour,alpha)*mask*veil;
    }`;
const weaverSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      if(normal.w<0.){
        float side=sign(p.x),leg=floor(.5-normal.w*127./28.);
        float cycle=motion.x+leg*2.63+side*1.54;
        float reach=smoothstep(.122,.24,abs(p.x));
        float load=max(0.,sin(cycle));
        float tip=smoothstep(.17,.42,length(p.xz));
        float stride=motion.y*reach;
        vec3 joint=vec3(side*.115,.016,leg*.099-.167);
        float spread=side*stride*(.19*cos(cycle)+.05*sin(t*3.+leg));
        float lift=side*stride*(.36*load*tip-.054+.065*cos(1.7*t+leg));
        R=yaw(spread)*roll(lift)*pitch(stride*.11*load*sin(leg*1.9));
        p=joint+R*(p-joint);
        p.y+=.017*load*stride*(1.-tip);
      }else{
        p.y+=.007*sin(6.*t)*smoothstep(.0,.12,-p.z);
      }
    }`,`
    vec3 sparks(){return vec3(.67,.88,1.);}
    vec4 shade(){
      vec3 moon=normalize(vec3(-.4,.72,.43));
      vec3 back=normalize(vec3(light.x,.36,-.54));
      vec3 silk=vec3(.67,.83,1.);
      float hairs=sat(dot(N,moon)),edge=rim*rim;
      vec3 shell=pow(albedo,vec3(1.29))*vec3(.88,.98,1.12);
      vec3 c=shell*(.39+.79*hairs+.5*sat(dot(N,back)));
      c+=silk*(.51*spec(moon,23.)+1.14*spec(back,77.)+edge*(.34+.53*hairs));
      c+=vec3(.94,1.,1.)*spec(normalize(vec3(cos(t*1.6),.58,.41)),95.)*.91;
      float pearl=smoothstep(.37,.86,albedo.b);
      c+=pearl*silk*(.25+.68*light.y);
      c+=vec3(.14,.65,1.)*bell(length((local-vec3(.0,.052,.1))*vec3(24.,56.,47.)))*light.y;
      return vec4(mix(c,vec3(.25,.33,.48),light.z),swordGap(.04,.23,.105));
    }`];
ArmoryNature('silk',({w,h,actor,landmark,spatial,ctx,gl,atmosphere,random:r,smooth})=>{
  const {PI,sin,cos,abs,min,max,exp,hypot}=Math,tau=PI*2,unit=min(w,h);
  const seed=r(1,70),hand=Math.random()<.5?-1:1,portrait=w<h*.87;
  const light=gl&&atmosphere(lightSky,seed);
  const halo=document.createElement('canvas');halo.width=halo.height=96;
  const pen=halo.getContext('2d'),g=pen.createRadialGradient(48,48,0,48,48,48);
  for(const [d,c] of [[0,'#ffffff'],[.05,'#fff'],[.12,'#d5eeffa3'],[.29,'#bad5ff4d'],[1,'#92c1ff00']])g.addColorStop(d,c);
  pen.fillStyle=g;pen.fillRect(0,0,96,96);
  function glint(x,y,rx,alpha,ry=rx){
    if(alpha<.006)return;
    ctx.globalAlpha=min(1,alpha);
    ctx.drawImage(halo,x-rx,y-ry,2*rx,2*ry);
  }
  // Fresnel rim, inverted image of the skylight and a second caustic
  // at the underside of each suspended droplet.
  const pearl=document.createElement('canvas');pearl.width=pearl.height=96;
  const glass=pearl.getContext('2d');
  const wet=glass.createRadialGradient(46,43,0,48,48,45);
  for(const [p,c] of [[0,'#15243a60'],[.62,'#13203488'],[.77,'#0c1228b9'],[.91,'#97bdd7ba'],[.97,'#e7eaf8'],[1,'#47547000']])wet.addColorStop(p,c);
  glass.fillStyle=wet;glass.fillRect(0,0,96,96);
  glass.fillStyle='#dce4fff5';
  glass.beginPath();glass.ellipse(58,74,21,7,-.4,0,tau);glass.fill();
  glass.fillStyle='#fff';glass.beginPath();glass.ellipse(30,23,13,7,-.61,0,tau);glass.fill();
  glass.beginPath();glass.arc(18,37,3,0,tau);glass.fill();
  const threads=[],hubs=[];
  function tie(a,b,sag,birth,duration,strength,dew){
    const phase=r(0,tau),scatter=[];
    const len=min(hypot(b.x-a.x,b.y-a.y),unit*1.18);
    const n=dew?Math.floor(len*r(.04,.117)):0;
    for(let j=0;j<n;j++){
      scatter.push({u:(j+r(.15,.84))/n,r:r(.48,1.81)*(Math.random()<.08?r(1.5,3.6):1),phase:r(0,tau)});
    }
    threads.push({a,b,sag,birth,duration,strength,phase,scatter});
  }
  const at=(x,y,z=0)=>({x,y,z});
  // Different numbers of spokes and different inclinations on the two planes.
  for(let k=0;k<2;k++){
    const count=k?15:23,loops=k?9:15,facing=k?-hand:hand;
    const x=w*(.5+facing*r(.278,.372)),y=h*(k?r(.66,.797):r(.22,.351));
    const centre=at(x,y,unit*r(.04,.13)),tilt=r(-.46,.46);
    const radius=unit*(k?.32:.421),width=min(w*.41,radius*1.27);
    hubs.push(centre);
    const roots=[],begin=1.02+k*.71;
    const rays=Array.from({length:count},(_,i)=>{
      const ang=i*tau/count+r(-.094,.093);
      return {x:width*cos(ang),y:radius*(.94*sin(ang)+tilt*cos(ang)),z:r(-.16,.18)*unit};
    });
    for(const [i,v] of rays.entries()){
      const row=[];
      for(let j=0;j<=loops;j++){
        const d=(.04+.96*((j+i/count)/loops)**1.32)*r(.987,1.013);
        row.push(at(x+v.x*d,y+v.y*d,centre.z*(1-d)+v.z*d));
      }
      roots.push(row);
      const outside=at(x+v.x*3.7,y+v.y*3.7,v.z);
      tie(centre,outside,unit*.008,begin-.45+i*.038,1.65,r(.41,.89),i%2===0);
      if(i%3===0)tie(centre,at(outside.x+unit*r(-.23,.21),outside.y+unit*.095),unit*.084,begin+i*.041,2.3,.36,false);
    }
    for(let j=0;j<loops;j++)for(let i=0;i<count;i++){
      const a=roots[i][j],b=roots[(i+1)%count][j+(i===count-1?1:0)];
      const f=(j+i/count)/loops;
      if(Math.random()<f*f*.22)continue;
      const sag=hypot(b.x-a.x,b.y-a.y)*r(.073,.21);
      tie(a,b,sag,begin+f*3.083+r(-.016,.019),.19+r(.09,.29),r(.25,.79),true);
    }
    for(let i=0;i<9;i++){
      const u=r(.14,.81);
      tie({guard:u,x:0,y:0},roots[(i*7)%count][i%loops],unit*r(-.056,.12),.02+i*.084,.71+r(0,.5),r(.26,.87),true);
    }
  }
  // Suspended bridge strands in the near plane carry much larger drops.
  for(let i=0;i<8;i++){
    const y=h*(i%2?r(-.16,.072):r(.68,1.02));
    tie(at(-.03*w,y),at(1.02*w,y+r(-.22,.23)*h),r(.05,.24)*h,r(1.1,3.6),r(1,2.4),r(.55,.83),true);
  }
  function filament(o,t,b){
    const age=t-o.birth,u=smooth(age/o.duration);if(u<.001)return;
    const {a,duration,sag,phase,strength}=o;
    const alpha=smooth((11.86-t-.38*phase)/1.63)*strength*(portrait?.74:1);
    if(alpha<.002)return;
    const x=a.guard?b.x+.014*b.height*cos(phase):a.x,y=a.guard?b.y+a.guard*b.height:a.y;
    const end=o.b;
    const pulse=vibration(x,y,t),tip=vibration(end.x,end.y,t);
    const startY=y+pulse*.021*unit;
    const dx=end.x-x,dy=end.y+tip*.021*unit-startY;
    const pull=(.008*unit+.026*(a.z||0))*sin(4.1*t+seed+x*.005)+.016*unit*exp(-age*2.81)*sin(19.3*age+phase);
    const tremor=vibration(x+dx*.5,y+dy*.5,t);
    const curve=sag+unit*.02*(tremor-(pulse+tip)*.5)+min(1,abs(sag)/15)*pull;
    const light=.57+.84*abs(tremor)+.43*sin(x*.004+phase*.39+t*1.67);
    // De Casteljau split leaves the established part of a line in place.
    ctx.beginPath();ctx.moveTo(x,startY);ctx.quadraticCurveTo(x+.5*u*dx,startY+(.5*dy+curve)*u,x+u*dx,startY+u*dy+2*u*(1-u)*curve);
    ctx.globalAlpha=alpha*(.61+.39*light);ctx.strokeStyle='#d3e4ff';ctx.lineWidth=.52+.49*light;ctx.stroke();
    if(u<1){glint(x+u*dx,startY+u*dy+2*u*(1-u)*curve,10,alpha);return;}
    const form=smooth((age-duration)*1.48);
    if(form<.01)return;
    for(const droplet of o.scatter){
      const f=droplet.u;
      const px=x+f*dx;
      if(px<0||px>w)continue;
      const py=startY+f*dy+2*f*(1-f)*curve;
      if(py<0||py>h)continue;
      const sz=droplet.r*form*(.84+strength*.51);
      const shine=(.5+.5*cos(phase+.012*px+droplet.phase*.31-2.45*t))**19;
      if(sz>1.17){
        ctx.globalAlpha=min(1,alpha*1.46);
        ctx.drawImage(pearl,px-sz,py-sz*.57,sz*2,sz*2.23);
      }else{ctx.globalAlpha=alpha*.86;ctx.fillStyle='#f0f8ff';ctx.fillRect(px,py,sz,sz);}
      if(shine>.19){
        glint(px,py,sz*5,alpha*shine);
        if(sz>3)glint(px,py,sz*8,alpha*shine,2.1);
      }
    }
  }
  // The guard spider lowers itself on a dragline. A leg first folds
  // at the knee, then extends its foot to catch the next thread.
  function spider(t){
    const down=smooth((t-1.26)/2.45),lift=smooth((t-8.8)/2.51),reach=down-lift;
    if(reach<=0)return;
    const span=unit*(portrait?.046:.041);
    const x=w*(.5-hand*(.302+.032*sin(t*1.61+seed)*reach));
    const y=-span*4.2+(h*(portrait?.304:.338)+4.2*span)*reach+span*.31*sin(t*2.85);
    ctx.save();ctx.globalAlpha=.88;ctx.strokeStyle='#c9e3ff';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(w*(.5-hand*.302),-4);ctx.lineTo(x,y);ctx.stroke();
    ctx.translate(x,y);ctx.rotate(.16*sin(2.97*t+seed));ctx.scale(span,span);
    function shell(x,y,rx,ry,angle,head){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
      const g=ctx.createRadialGradient(-.35,-.56,.04,-.08,-.17,1.16);
      for(const [p,c] of [[0,'#ffffff'],[.076,'#c3cad8'],[.15,'#4f5867'],[.32,'#262a3c'],[.61,'#0a0d15'],[.82,'#080812'],[.944,'#8fabc7'],[1,'#202d41']])g.addColorStop(p,c);
      ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fillStyle=g;ctx.fill();
      ctx.strokeStyle='#b3cbe19c';ctx.lineWidth=.019;ctx.stroke();
      if(head===true){
        for(const side of [-1,1])for(let j=0;j<3;j++){
          const x=side*(.18+j*.25),y=.57-.102*j;
          ctx.fillStyle='#080918';ctx.beginPath();ctx.arc(x,y,.18-j*.033,0,tau);ctx.fill();
          ctx.fillStyle='#c6f2ff';ctx.beginPath();ctx.arc(x-.032,y-.057,.075-j*.017,0,tau);ctx.fill();
        }
      }else if(!head){
        ctx.fillStyle='#c7e0edb8';
        for(const s of [-1,1])for(let j=0;j<5;j++){
          const z=.019*j+.23+.21*sin(.77*j),pos=.35*j-.76;
          ctx.beginPath();ctx.moveTo(z*s,pos);ctx.lineTo(.028*s,pos+.17);
          ctx.quadraticCurveTo(.29*s,pos+.08,z*s,pos+.11);ctx.fill();
        }
      }
      ctx.restore();
    }
    function segment(x,y,toX,toY,radius,tip){
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(toY-y,toX-x));
      const len=hypot(toX-x,toY-y);
      const g=ctx.createLinearGradient(0,-radius,0,radius);
      for(const [p,c] of [[0,'#22222f'],[.14,'#c9cfd7'],[.22,'#878693'],[.43,'#343950'],[.61,'#0f121f'],[.88,'#060612'],[1,'#ccc2b7']])g.addColorStop(p,c);
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-radius);ctx.lineTo(len,-radius*tip);
      ctx.lineTo(len,radius*tip);ctx.lineTo(0,radius);ctx.fill();
      ctx.strokeStyle='#a7b7cd8f';ctx.lineWidth=.009;
      for(let i=0;i<14;i++){
        const f=i/15,s=i%2?-1:1,base=radius*s*(1.-f*(1-tip));
        ctx.beginPath();ctx.moveTo(f*len,base);ctx.lineTo(f*len+.126,base+s*(.051+.038*sin(i*5.)));ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha=.99;
    for(const side of [-1,1])for(let k=0;k<4;k++){
      const s=side,a=t*4.7+side+2.37*k;
      const x1=(1.36-.128*abs(k-1.45)+.16*cos(a))*s,y1=-1.07+k*.74+.17*sin(a);
      const x2=(1.93+.34*cos(.69*a)-.21*abs(k-1.63))*s,y2=-1.69+1.26*k+.33*sin(a);
      segment(.21*s,.08+k*.074,x1,y1,.123,.67);shell(x1,y1,.108,.111,0,2);
      segment(x1,y1,x2,y2,.083,.63);
      segment(x2,y2,x2-.32*s+.24*sin(a),y2+(k<2?-.54:.74),.063,.01);
    }
    shell(0,-.48,.663,.856,.067*sin(t*4),false);
    for(const side of [-1,1])segment(side*.22,.67,side*.182,.975+.09*sin(t*7.),.095,.08);
    shell(0,.36,.422,.464,0,true);
    ctx.restore();ctx.globalCompositeOperation='lighter';
    glint(x,y+.54*span,span*.75,.35+.26*sin(t*3.52));
    ctx.globalCompositeOperation='source-over';
  }
  // The eight leg chains are labelled separately in the packed mesh. Paired
  // legs plant out of phase, with the front pair feeling ahead of the stride.
  const weaver=gl&&actor(...weaverSurface)('silk-spider');
  spatial([[0,0],[1.3,hand*.26],[2.8,-hand*.18],[3.7,-hand*.41],[5.3,.31*hand],[7.6,-.28*hand],[9,.28*hand],[12,0]]);
  const focus=max(w,h)*1.48,dropX=w*(.5-hand*r(.267,.325));
  const impact=[[3.65,1],[5.29,0],[7.6,1],[9.01,0]];
  const spray=impact.flatMap(([strike,i])=>Array.from({length:portrait?18:27},()=>{
    const a=r(0,tau),v=r(.052,.292)*unit;
    return {i,start:strike+r(.01,.23),vx:cos(a)*v,vy:sin(a)*v-unit*.074,sz:r(.88,4.1)};
  }));
  function vibration(x,y,t){
    let amplitude=0;
    for(const [hit,i] of impact){
      if(t<hit||t>hit+1.8)continue;
      const c=hubs[i],d=hypot(x-c.x,y-c.y)/unit;
      const u=t-hit-d*.72;
      if(u>0)amplitude+=sin(u*26)*exp(-4.1*u-d*2.3);
    }
    return amplitude;
  }
  function patrol(t,b){
    if(!weaver?.ready?.())return false;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(let i=0;i<2;i++){
      const hub=hubs[i],side=i?-hand:hand,hit=i?3.65:5.29;
      const plant=smooth((t-hit+.65)/.77),cross=smooth((t-hit-.33)/1.51);
      const returnTrip=smooth((t-hit-2.12)/1.48);
      const descend=smooth((t-.77-i*.16)/(hit-.84)),climb=smooth((t-8.95-i*.18)/2.49);
      const shift=cross-returnTrip;
      const span=unit*(i?(portrait?.391:.304):.204);
      const bounce=vibration(hub.x,hub.y,t);
      const aim=hub.x-side*unit*(.016+.135*shift);
      const x=(i?dropX:hub.x+side*unit*.18)*(1-descend)+aim*descend
        +side*unit*(.053*sin(t*2.32+seed+i)*descend*(1-plant)+.01*sin(t*2.45+i)+.112*climb);
      const y=-span*.69+(hub.y+span*.69-span*.20-shift*unit*.054)*(descend-climb)
        +unit*(.021*bounce+.008*cos(t*5.1+i));
      const spin=side*(.37*sin(2.6*t+i)*(1-plant)-.14-.95*cross+1.93*returnTrip-.51*climb);
      const at=[x,y,unit*(i?.16:-.13),span*(1+.14*shift)],pose=[.13*sin(3.25*t+i),1.12+.31*plant+.16*sin(t*2.09+i),spin,1];
      const blink=exp(-((t-hit)**2)*9)+exp(-((t-hit-3.62)**2)*11);
      const shown=weaver(t,b,at,pose,[t*6.3+5*cross+6*climb+i,.48+.54*abs(sin(t*1.26))+.24*shift,0,0],[side,blink,i?.0:.25,0],.99,focus);
      if(!shown)continue;
      const [rx,ry]=landmark(at,pose,focus,0,.03,-.132);
      const [fx,fy,L]=landmark(at,pose,focus,0,.063,.103);
      ctx.save();
      ctx.globalAlpha=.76*shown;ctx.strokeStyle='#def7ff';ctx.lineWidth=1.06;
      ctx.beginPath();ctx.moveTo(i?dropX:hub.x+side*unit*.18,-2);
      ctx.quadraticCurveTo(rx+unit*.031*sin(t*2.64+i),ry*.56,rx,ry);ctx.stroke();
      if(t>hit-.45){
        const pull=smooth((t-hit+.45)/.46);
        for(const j of [-1,1]){
          const ex=hub.x+j*.07*unit,ey=hub.y+.008*unit*bounce;
          ctx.globalAlpha=shown*(.36+blink*.54);
          ctx.beginPath();ctx.moveTo(ex,ey);ctx.quadraticCurveTo(ex+(fx-ex)*pull*.39,ey+(fy-ey)*pull*.39+unit*(.01+bounce*.045),ex+(fx-ex)*pull,ey+(fy-ey)*pull);ctx.stroke();
        }
      }
      ctx.globalCompositeOperation='lighter';
      glint(fx,fy,L*.126,shown*(.32+blink*.62));
      glint(rx,ry,L*.15,shown*(.19+.18*sin(4.32*t)));
      ctx.restore();
    }
    return true;
  }
  function shaken(t){
    for(const o of spray){
      const u=t-o.start;if(u<0||u>1.15)continue;
      const c=hubs[o.i],x=c.x+o.vx*u,y=c.y+o.vy*u+unit*.53*u*u;
      const a=smooth((1.15-u)*2.6),size=o.sz*(1+u*.43);
      ctx.globalAlpha=.86*a;
      ctx.drawImage(pearl,x-size,y-size,size*2,size*(2+.52*u));
      if(o.sz>2.7)glint(x,y,size*5,a*.39);
    }
  }
  return (t,b)=>{
    if(light)light(t,b);
    else{ctx.fillStyle='#121e37';ctx.globalAlpha=.54*smooth(t/2.4);ctx.fillRect(0,0,w,h);}
    const active=patrol(t,b);
    for(const o of threads)filament(o,t,b);
    if(!active)spider(t);
    shaken(t);
    ctx.globalCompositeOperation='lighter';
    glint(b.x,b.y+.24*b.height,b.height*.192,.78+.17*cos(4.34*t));
    for(let i=0;i<47;i++){
      const u=i/47,angle=u*41.7+t*2.4+seed,rad=b.height*(.064+.031*sin(11*u));
      const px=b.x+rad*cos(angle),py=b.y+b.height*(.252+u*.579)+.14*rad*sin(angle);
      const life=.38+.49*cos(angle)**6;
      glint(px,py,5+8*life,life*smooth(t-u*1.53));
    }
  };
},({atmosphere,actor})=>{
  atmosphere(lightSky);
  actor(...weaverSurface);
});
}
