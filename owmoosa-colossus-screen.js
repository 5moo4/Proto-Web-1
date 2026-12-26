// XLVI • The mountain blade. The shoulder of the blade emerges through a
// moving cloud shelf. Three ranges and circling birds mark the scale.
'use strict';
ArmoryNature('colossus',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const s=Math.random()<.5?1:-1,seed=r(1,76)*s;
  const sky=gl&&atmosphere(`
    vec3 rangeNoise(vec2 p){
      vec3 n=vec3(0.);
      float a=.58;
      for(int i=0;i<6;i++){
        n+=a*field(p);
        p=mat2(1.51,1.41,-1.41,1.51)*p+21.;a*=.53;
      }
      return n;
    }
    float box(vec2 p,vec2 radius){
      vec2 d=abs(p)-radius;
      return min(max(d.x,d.y),0.)+length(max(d,vec2(0.)));
    }
    // Cut rock, with a raised central rib, deep side facet and tapering grip.
    float bladeShape(vec2 p){
      float x=abs(p.x);
      float pommel=box(vec2(p.x,p.y+.177),vec2(.035,.023));
      float handle=box(vec2(p.x,p.y+.084),vec2(.023+p.y*.061,.095));
      float guard=box(vec2(x,p.y-.084*p.x),vec2(.165,.024+.44*max(0.,.052-x)+max(0.,x-.13)*.47));
      float body=box(vec2(x,p.y-.399),vec2(.064+.068*p.y,.41));
      return min(min(body,guard),min(pommel,handle));
    }
    void main(){
      float s=sign(seed),ratio=view.x/view.y;
      float mobile=1.-smoothstep(.54,1.15,ratio);
      float t=time,emerge=smoothstep(.19,5.36,t);
      vec2 px=uv*view;
      vec2 world=vec2(uv.x*ratio,uv.y);
      vec2 center=vec2(.5+s*(.297+.051*mobile),.291+.67*(1.-emerge));
      float scale=min(view.y,view.x*(.9+.23*mobile));
      vec2 local=(uv-center)*view/scale;
      vec2 p=local;
      p.x+=s*(.018-.045*p.y)+.011*sin(t*.33);
      p.y-=.13*mobile;
      vec2 noiseUV=world*vec2(3.2,5.43)+seed;
      vec3 clouds=rangeNoise(noiseUV+vec2(t*.085,0.));
      vec2 tilt=vec2(clouds.r,clouds.g)*.52;
      vec3 vapor=rangeNoise(noiseUV*2.36+tilt+vec2(t*.117,0.));
      float density=clouds.b+vapor.r*.36+.16*uv.y;
      vec3 sunColor=vec3(1.16,.926,.688);
      vec3 twilight=mix(vec3(.226,.432,.743),vec3(1.,.837,.666),smoothstep(0.,.677,uv.y));
      float sun=length((uv-vec2(.5-s*.34,.42))*vec2(ratio,1.));
      vec3 color=twilight+sunColor*exp(-sun*7.);
      vec3 cloud=mix(vec3(.491,.543,.675),vec3(1.12,.972,.83),smoothstep(-.28,.31,vapor.b+clouds.g));
      color=mix(color,cloud,smoothstep(.008,.19,density));
      color+=sunColor*(.81*exp(-sun*27.)+bell(42.*sun));
      float focal=0.;
      for(int i=0;i<3;i++){
        float k=float(i);
        vec2 ridge=vec2(world.x*4.1+(k+1.)*(t*.007+seed),k*2.);
        vec3 m=rangeNoise(ridge);
        float gap=uv.y-.542-k*.109+m.r*.392;
        float cover=smoothstep(-.002,.003,gap);
        vec3 crag=rangeNoise((world+vec2(t*.003,0.))*vec2(41.,17.)+vec2(14.*gap,k));
        float lit=clamp(.41+crag.r+.71*m.g-.86*gap,0.,1.);
        vec3 rock=mix(vec3(.103,.123,.175),vec3(.588,.491,.375),lit);
        float snow=smoothstep(.082,.161,.12-1.39*gap+.16*crag.r+.19*m.r);
        rock=mix(rock,vec3(.66,.75,.88)*(.84+.44*lit),snow*(1.-k*.45));
        float air=clamp(.44-.168*k+gap*1.14+vapor.b*.21,0.,.83);
        color=mix(color,mix(rock,vec3(.878,.78,.721),air),cover);
        if(i==2)focal*=1.-cover;
        if(i==1){
          // Broken strata on the monument remain fixed as it travels upward.
          vec3 crags=rangeNoise(p*vec2(27.,16.)+seed);
          vec3 grain=rangeNoise(p*vec2(113.,61.)+crags.xy*1.43);
          vec2 edge=p+crags.rg*.012+grain.gb*.006;
          float front=bladeShape(edge);
          float side=bladeShape(edge+vec2(.018,-.012));
          float silhouette=min(front,side);
          float tower=1.-smoothstep(-.0013,.0013,silhouette);
          float bevel=bell((abs(p.x)-.041-.064*p.y)*173.);
          float sunlit=smoothstep(-.004,.001,edge.x-.006+crags.g*.016);
          if(p.y<.041&&p.y>-.041)sunlit=smoothstep(-.01,.026,-p.y+.083*p.x);
          float chisel=crags.r*.86+grain.b*1.31;
          float pillar=fract(edge.y*37.+.054*grain.b);
          float joint=1.-.52*bell((pillar-.061)*34.)*step(p.y,-.04);
          float depth=clamp(.22+.64*sunlit+.23*bevel+.34*chisel,0.,1.13);
          depth*=mix(.42,1.,1.-smoothstep(-.002,.002,front))*joint;
          vec3 basalt=mix(vec3(.106,.113,.14),vec3(.985,.823,.592),depth);
          float fracture=abs(crags.b+.29*grain.r+.13*edge.x);
          basalt*=.57+.43*smoothstep(.001,.029,fracture);
          basalt+=vec3(.14,.115,.099)*bell((fracture-.031)*73.);
          float moss=smoothstep(.15,.34,grain.r+crags.r-.027);
          basalt=mix(basalt,vec3(.245,.237,.077)*(.71+depth),.81*moss);
          basalt+=vec3(.33,.243,.169)*bell((front+.001)*657.)*sunlit;
          basalt=mix(basalt,vec3(.764,.751,.752),.11+.28*smoothstep(.21,.49,p.y));
          focal=tower;
          color=mix(color,basalt,tower);
          float wisps=bell((uv.y-.458+.084*clouds.b+.059*vapor.g)*26.);
          wisps+=bell((uv.y-.67+.12*clouds.b+.058*vapor.g)*29.);
          float spray=bell((uv.y-.677+.082*clouds.r)*11.)*bell((t-2.89)*.8);
          float veil=clamp(wisps*(.64+vapor.b+clouds.g)+spray,0.,.91);
          color=mix(color,cloud,veil);
        }
      }
      float margin=abs(px.x-blade.x)/view.x;
      float top=1.-smoothstep(.741,1.07,uv.y);
      float coverage=smoothstep(.113,.382,margin);
      float bright=1.-.66*mobile*bell((uv.y-.2)*12.);
      float opacity=smoothstep(.02,2.08,t)*(1.-smoothstep(9.07,11.97,t));
      opacity*=top*bright*max(.83*coverage+.07,.98*focal*smoothstep(.091,.182,margin));
      gl_FragColor=vec4(color*opacity,opacity);
    }
  `,seed);
  const birds=Array.from({length:23},()=>({
    a:r(0,6.28),size:r(.004,.012),y:r(.35,.61),speed:r(.36,.77),radius:r(.13,.28)
  }));
  function fallback(t){
    c.save();c.globalAlpha=.89*smooth(t/1.53);
    for(const side of [-1,1]){
      const x=side>0?w:0;
      const mask=c.createLinearGradient(x,0,w*.5,0);
      mask.addColorStop(0,'#a8c6ee');mask.addColorStop(.38,'#ffeacaab');mask.addColorStop(.83,'#ffeaca00');
      c.fillStyle=mask;c.fillRect(Math.min(x,w*.5),0,w*.5,h);
      for(let j=0;j<3;j++){
        c.beginPath();c.moveTo(x,h);
        for(let i=0;i<=116;i++)c.lineTo(x-side*w*.0031*i,h*(.55+.115*j+.018*Math.sin(i*1.45)+.041*Math.sin(i*.26+seed*j+t*.12)+.049*Math.cos(i*.11)));
        c.lineTo(x-side*w*.36,h);c.closePath();
        const haze=c.createLinearGradient(x,0,x-side*.361*w,0);
        haze.addColorStop(0,['#6b788f','#454451','#2d272b'][j]);haze.addColorStop(1,'#8c826900');
        c.fillStyle=haze;c.fill();
      }
    }
    const center=w*(.5+s*(w<h?.348:.297));
    c.translate(center,h*(.291+.67*(1-smooth((t-.19)/5.17))));
    const size=Math.min(h,w*1.12);
    c.scale(size,size);
    const stone=c.createLinearGradient(-.077,0,.083,0);
    ['#232938','#50473c','#ccad85','#6c5844'].forEach((color,i)=>stone.addColorStop([0,.41,.45,1][i],color));
    c.fillStyle=stone;c.strokeStyle='#39363a';c.lineWidth=.005;
    c.beginPath();
    for(const [X,Y] of [[-.03,-.2],[.03,-.2],[.021,-.032],[.164,-.024],[.16,.047],[.064,.033],[.091,.395],[-.084,.40],[-.066,.038],[-.169,.028],[-.162,-.043],[-.024,-.035]])c.lineTo(X,Y);
    c.closePath();c.fill();c.stroke();c.clip();
    for(let i=0;i<641;i++){
      c.fillStyle=i%4?'#211c1937':'#fff2cc45';
      const x=.168*Math.cos(i*25.155),y=.1+.304*Math.sin(seed+i*53.1208);
      c.beginPath();c.moveTo(x,y);c.lineTo(x+.009,y+.021*Math.sin(i));c.lineTo(x-.008,y+.017*Math.cos(i));c.fill();
    }
    c.restore();
    c.save();c.globalAlpha=.84*smooth(t/1.54);
    for(let i=0;i<44;i++){
      const x=center+size*(.155*Math.cos(i*3.045)+.08*Math.sin(t*.44));
      const y=h*(i%2?.675:.471)+Math.sin(i*41.2)*size*.026;
      const R=size*(.048+.021*Math.sin(i));
      const fog=c.createRadialGradient(x,y,0,x,y,R);
      fog.addColorStop(0,'#fff8ec87');fog.addColorStop(1,'#c1c4cd00');
      c.fillStyle=fog;c.fillRect(x-R,y-R,2*R,2*R);
    }
    c.restore();
  }
  return (t,b)=>{
    if(sky)sky(t,b);else fallback(t);
    for(const o of birds){
      const phase=t*o.speed+o.a;
      const size=Math.min(h,w*1.49)*o.size*(1+.38*Math.sin(phase));
      const x=w*(.5+s*.317+Math.cos(phase)*o.radius);
      const y=h*(o.y+.053*Math.sin(phase)+.17*(1-smooth((t-.29)/3)));
      if(x<0||x>w)continue;
      c.save();c.translate(x,y);c.scale(size,size);c.rotate(.27*Math.cos(phase));
      c.globalAlpha=smooth((t-1.24)/1.17)*smooth((Math.abs(x-b.x)-b.width*.15)/(b.width*.39))*.87;
      c.fillStyle='#221e27';
      for(const dir of [-1,1]){
        const flap=.41*Math.sin(t*9.7+o.a)+.13;
        c.beginPath();c.moveTo(0,.21);
        c.quadraticCurveTo(dir*.38,-.19-flap,dir,-flap);
        c.quadraticCurveTo(dir*.41,-.03-flap,0,.34);c.fill();
      }
      c.restore();
    }
  };
});
