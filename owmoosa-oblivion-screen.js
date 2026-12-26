// XLVIII • Lost figures enter the vaulted passage as their cloaks unravel.
'use strict';
ArmoryNature('oblivion',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const seed=r(1,82),portrait=1-smooth((w/h-.54)/.6),span=.312+.059*portrait;
  const hall=gl&&atmosphere(`
    vec3 mist(vec2 p){
      float a=.55;
      vec3 n=vec3(0.);
      for(int i=0;i<6;i++){
        n+=a*field(p); a*=.55;
        p=mat2(1.46,-1.52,1.52,1.46)*p+34.;
      }
      return n;
    }
    float arch(vec2 q,float radius){
      return length(vec2(abs(q.x)+radius*.6,min(q.y,0.)))-1.6*radius;
    }
    void main(){
      float t=time;
      float ratio=view.x/view.y, portrait=1.-smoothstep(.54,1.14,ratio);
      float span=.312+.059*portrait;
      vec2 pixel=uv*view;
      float side=sign(uv.x-.5);
      float edge=abs(uv.x-.5);
      float drift=.011*sin(.55*t+seed*side);
      vec2 p=vec2((edge-span-drift)*min(1.8,ratio+.44*portrait),uv.y-.553);
      float growth=smoothstep(.1,3.19,t-.21*side);
      vec2 air=vec2(uv.x*ratio*6.,uv.y*4.+t*.107)+seed;
      vec3 gas=mist(air);
      vec3 veil=mist(air*2.21+gas.rg*1.84+vec2(t*.35,.18*t));
      float fog=gas.g+.58*veil.r;
      float light=smoothstep(.15,2.5,t-.22*side);
      vec3 color=vec3(.11,.134,.166)+vec3(.27,.29,.37)*fog;
      float opening=1.-smoothstep(-.071,.071,p.y-.039);
      vec2 q=p;
      q.y*=.63;
      vec2 stone=uv*vec2(ratio,1.)*87.;
      vec3 rock=mist(stone+seed);
      float roughness=rock.b+field(stone*8.).r*.29;
      float aura=bell(p.x*7.2)*bell(p.y*2.98);
      color+=vec3(.3,.35,.41)*aura;
      float room=0.;
      for(int i=0;i<5;i++){
        float k=float(i);
        float scale=exp2((k-4.)*.67+.16*sin(t*.58+side));
        vec2 local=q/scale;
        local.y+=.107+side*.017;
        float d=arch(local,.134);
        float top=d-.057;
        float a=atan(max(-local.y,0.),abs(local.x)+.08);
        float joints=fract(a*11.+max(local.y,0.)*17.);
        float carving=fract(max(0.,d)*80.);
        float seam=bell((joints-.04)*19.);
        float bead=bell((carving-.13)*7.);
        float raised=bell((carving-.74)*5.);
        float relief=.17+roughness*.19-.084*seam-.09*bead+.14*raised;
        relief+=.23*bell(d*98.)+.17*bell(top*106.);
        float falloff=1.-smoothstep(.07,.19,local.y);
        float mask=smoothstep(-.003,.001,d)*(1.-smoothstep(-.002,.002,top));
        mask*=falloff*(1.-smoothstep(.008,.019,local.y-.153));
        vec3 walls=vec3(.66,.72,.84)*relief;
        float coat=smoothstep(-.003,.002,d)*falloff*(1.-smoothstep(.115,.216,d));
        float depth=.67-.154*k;
        color=mix(color,vec3(.037,.048,.075)+roughness*.11+depth*.37,coat);
        color=mix(color,walls+vec3(.55,.63,.72)*depth,mask);
        color+=vec3(.56,.69,.79)*bell((d+.006)*137.)*falloff*.5;
        room+=mask;
      }
      // Pointed lancets and a pierced rose window recede into the threshold.
      float D=arch(vec2(p.x,p.y*.48+.046),.066);
      vec2 rose=p+vec2(0.,.184);
      float petals=abs(sin(atan(rose.y,rose.x+.00001)*6.));
      float tracery=bell(sin(p.x*244.)*4.)*smoothstep(-.165,-.14,p.y);
      tracery+=bell((length(rose)-.033)*512.)+.71*bell(petals*4.)*step(length(rose),.031);
      float door=(1.-smoothstep(-.004,.003,D))*opening;
      float lightwell=bell(p.x*12.8)*bell((p.y+.044)*5.9);
      color=mix(color,vec3(.79,.87,1.)*(.32+.58*lightwell-.279*tracery+.38*fog),door*light);
      if(p.y>0.){
        float z=.051/(p.y+.043);
        vec2 stoneUV=vec2(p.x/(p.y+.043),z);
        float y=fract(z*22.);
        float x=fract(stoneUV.x*5.+.5*floor(z*22.));
        float stepDepth=bell(y*7.)-.54*bell((y-.79)*6.);
        float seam=bell(x*18.);
        float wet=bell(stoneUV.x*1.67)*(.68+.74*veil.g);
        float floorLight=wet+.1+z*.2+z*(.44*stepDepth-.17*seam)+roughness*.14;
        color=mix(color,vec3(.64,.71,.83)*floorLight,smoothstep(.0,.049,p.y));
      }
      float shafts=bell(p.x*5.78)*(.056+.28*field(vec2(156.*p.x,.098*t)).r);
      color+=vec3(.56,.73,.84)*(shafts+.29*lightwell);
      float cloud=bell((p.y-.158+.17*gas.r)*6.4)*(.4+.89*veil.g+.6*gas.b);
      cloud+=bell((p.y+.311+.18*gas.r)*7.67)*(.32+.55*veil.r);
      color+=vec3(.58,.66,.76)*cloud;
      float advance=smoothstep(-.16,.088,growth*.91-.19+p.y+.059*fog);
      float weight=smoothstep(.072,.315,edge)*advance*light;
      float alpha=weight*(.86+.14*min(1.,room));
      vec2 sword=(pixel-blade.xy)/blade.z;
      float pale=bell(sword.x*11.)*bell((sword.y-.6)*3.)*(.31+fog);
      gl_FragColor=vec4(max(color,vec3(0.))*alpha+vec3(.4,.54,.7)*pale,alpha);
    }
  `,seed);
  const group=Array.from({length:w<600?13:21},(_,i)=>({
    s:i%2?1:-1,pace:r(.69,1.17),p:r(0,6.29),start:r(-3.1,5.5),duration:r(4.6,7.9),offset:r(-.106,.113)
  }));
  const dust=Array.from({length:342},()=>({x:r(-.21,.21),s:r(0,1)>.5?1:-1,z:r(0,1),r:r(.31,1.6),a:r(0,7)}));
  function fallback(t,x){
    c.save();c.translate(x,h*.553);
    const R=Math.min(w*.169,h*.22);
    const sky=c.createRadialGradient(0,-.07*h,0,0,0,.59*h);
    sky.addColorStop(0,'#f1f8ff');sky.addColorStop(.52,'#45536891');sky.addColorStop(1,'#0e1b3600');
    c.fillStyle=sky;c.fillRect(-R*1.8,-h*.56,R*3.6,h);
    for(let i=0;i<7;i++){
      const size=.23+.152*i+.014*Math.sin(t);
      c.beginPath();c.moveTo(-R*size,h*.09*size);
      c.lineTo(-R*size,-h*.149*size);
      c.quadraticCurveTo(-R*size,-h*.321*size,0,-h*.431*size);
      c.quadraticCurveTo(R*size,-h*.321*size,R*size,-h*.149*size);
      c.lineTo(R*size,h*.09*size);
      c.strokeStyle='rgba(23,26,38,'+(.18+i*.093)+')';c.lineWidth=R*.113*size;c.stroke();
      c.strokeStyle='#abbacb';c.lineWidth=1.1;c.stroke();
    }
    for(let i=1;i<23;i++){
      const y=i*i*.00079*h,W=R*.28+y*.41;
      c.fillStyle='#d1dceb66';c.fillRect(-W,y,2*W,.66*i**.39);
    }
    c.restore();
  }
  function spirit(o,t,x,q){
    const near=1-q;
    const clock=t*o.pace;
    const y=h*(.557+near*near*.593+.119*near+.007*Math.sin(3*clock+o.p));
    const size=Math.min(h,w*1.04)*(.065+.28*near*near)*o.pace;
    const alpha=smooth(q*6)*smooth(near*5)*smooth((t-.41)/1.55);
    c.save();c.translate(x+o.offset*w*near,y);c.scale(size,size);
    c.globalAlpha=alpha*.89;
    const fog=c.createRadialGradient(0,-.64,0,0,-.64,.59);
    fog.addColorStop(0,'#ebfaffad');fog.addColorStop(.58,'#c1dbf81c');fog.addColorStop(1,'#bcceff00');
    c.fillStyle=fog;c.fillRect(-.6,-1.24,1.2,1.22);
    c.rotate(.048*Math.sin(o.p+clock*2.2));
    const cloak=c.createLinearGradient(0,-1,0,.132);
    cloak.addColorStop(0,'#060914');cloak.addColorStop(.49,'#111723ea');cloak.addColorStop(.82,'#18233178');cloak.addColorStop(1,'#323d4900');
    c.fillStyle=cloak;
    c.beginPath();c.ellipse(0,-.929,.061,.084,.183*Math.cos(clock+o.p),0,6.29);c.fill();
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      const drift=.086*Math.sin(clock*2.4+o.p)*sign;
      c.beginPath();c.moveTo(-.009,-.899);c.lineTo(.034,-.89);
      c.bezierCurveTo(.039,-.812,.103,-.844,.123,-.759);
      c.lineTo(.159,-.563);c.quadraticCurveTo(.156,-.489,.217+drift,-.424);
      c.quadraticCurveTo(.155,-.41,.102,-.647);c.lineTo(.093,-.514);
      c.quadraticCurveTo(.146+drift,-.131,.13+drift,.12);c.lineTo(-.003,.14);c.fill();
      for(let i=0;i<11;i++){
        const bend=.09*Math.sin(i*8+clock*2+o.p);
        c.strokeStyle=i%3?'#839db91c':'#0b101d55';c.lineWidth=.004+.007*near;
        c.beginPath();c.moveTo(.035+i*.006,-.68+.12*Math.sin(i*37.8));
        c.bezierCurveTo(.113-i*.007,-.5,.18+bend,-.31,.089+drift+bend,.02+.14*Math.cos(i*11+clock));c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  return (t,b)=>{
    if(hall)hall(t,b);
    for(const s of [-1,1]){
      const center=w*(.5+s*(span+.011*Math.sin(.55*t+seed*s)));
      if(!hall){
        c.save();c.globalAlpha=.94*smooth(t/2.4);fallback(t,center);c.restore();
      }
      for(const o of group){
        if(o.s!==s)continue;
        const q=(t-o.start)/o.duration;
        if(q<0||q>1)continue;
        spirit(o,t,center,q);
      }
    }
    c.globalCompositeOperation='lighter';
    for(const o of dust){
      const q=(o.z+t*.127)%1;
      const x=w*(.5+o.s*(span+o.x*(.28+q))+.016*Math.sin(q*8+o.a));
      const y=h*(.722-.717*q+.099*Math.cos(o.a+q*4));
      c.globalAlpha=smooth(t/1.81)*smooth(q*4)*smooth((1-q)*4)*(.31+.22*Math.sin(t*4+o.a));
      c.fillStyle='#cbddf3';c.beginPath();c.arc(x,y,o.r,0,6.29);c.fill();
    }
  };
});
