// LIV • A blackwater pool. The bank and its submerged reflection share a
// coordinate system. Roots push through the mud and the canopy closes over it.
'use strict';
ArmoryNature('swamp',({w,h,ctx:c,gl,atmosphere,cardSampler,random:r,smooth})=>{
  const seed=r(1,72),unit=Math.min(h,w),narrow=1-smooth((w/h-.51)/.76);
  const water=gl&&atmosphere(`
    uniform sampler2D photo;
    vec3 loam(vec2 p){
      float a=.56;
      vec3 n=vec3(0.);
      for(int i=0;i<6;i++){
        n+=a*field(p);a*=.54;
        p=mat2(1.57,-1.39,1.39,1.57)*p+13.;
      }
      return n;
    }
    // A train of rings spreads out from each falling drop, compressed in depth.
    float rings(vec2 p,float age){
      float d=length(p*vec2(1.,4.6));
      float wave=d-age*.189;
      return cos(wave*291.)*bell((wave+.011)*46.)*smoothstep(.02,.21,age)*exp(-age*1.46);
    }
    void main(){
      float t=time,ratio=view.x/view.y;
      float portrait=1.-smoothstep(.51,1.27,ratio);
      float s=sign(uv.x-.5);
      float spread=smoothstep(.11,3.62,t);
      float shore=.917-.227*spread+.031*sin(t*.89);
      float z=max(0.,uv.y-shore);
      float ripple=0.;
      float x=uv.x;
      vec3 current=vec3(0.);
      if(z>0.){
        vec2 q=vec2(x*ratio,uv.y);
        for(int i=0;i<8;i++){
          float k=float(i);
          vec2 hit=vec2((.497+.414*sin(k*17.38+seed))*ratio,shore+.166+.141*cos(k*7.57+seed));
          ripple+=rings(q-hit,mod(t+.34*k,2.72));
        }
        vec2 flow=vec2(x*ratio*8.,34.*log(z+.166));
        current=loam(flow+vec2(t*.243,t*.91));
        x+=z*(current.r*.097+ripple*.131);
      }
      float reflection=shore-z*1.61+z*(current.g*.66+.39*ripple);
      float y=mix(uv.y,reflection,step(.00001,z));
      vec2 p=vec2(x,y);
      float edge=abs(x-.5);
      float distanceToBank=.5-edge;
      float open=smoothstep(-.01,2.25,t);
      // Reflected canopy uses only the unoccupied edges of the card.
      float strip=.037+distanceToBank*.59+.032*sin(t*.13);
      vec3 canopy=texture2D(photo,vec2(s<0.?strip:1.-strip,clamp(y*.813,0.,.591))).rgb;
      float haze=loam(p*vec2(4.91*ratio,6.)+vec2(time*.09,seed)).g;
      vec2 beam=vec2((distanceToBank-.19+.13*y)/(y+.399),t*.063);
      float rays=field(beam*vec2(39.,1.)).r+.56*field(beam*vec2(78.,.97)).g;
      float mist=bell(2.21*beam.x)*(.74+rays)*(.67+.71*haze)*exp(-2.39*y);
      vec3 sun=vec3(1.,.982,.633);
      vec3 canopyLight=vec3(.197,.224,.154)*(.57+haze);
      vec3 color=canopy*.797+canopyLight+sun*mist;
      color*=1.-.38*smoothstep(.31,.73,y);
      vec2 shoreUV=vec2(distanceToBank,y);
      vec3 clay=loam(shoreUV*vec2(26.*ratio,41.)+seed);
      float ground=smoothstep(.602,.717,y+.07*clay.r-.041*edge);
      color=mix(color,vec3(.13,.086,.047)+.15*clay.g,ground);
      float barkMask=0.;
      // Each horizontal cross section intersects the elliptic root bundles.
      // Keep the nearest surface and derive a local frame for grazing light.
      float nearest=-3.,depth=0.,along=0.,across=0.;
      for(int i=0;i<11;i++){
        float k=float(i);
        float phase=seed*s+3.38*k;
        float f=sin(phase*.733);
        float age=smoothstep(.21+.118*k,3.1+.199*k,t);
        float height=(.712-y)*1.386;
        float base=.099+.067*f;
        float turn=phase+height*(5.86+f*1.26);
        float arc=sin(turn+.29*sin(turn*1.72));
        float bend=.031*cos(phase*7.+height*12.2)+.009*sin(phase+height*24.);
        float growth=.89+.11*arc;
        float reach=smoothstep(.02,.43,height)*(.086+.066*f);
        float axis=base+.065*arc+.63*bend+.099*pow(max(0.,1.-height),5.)*(.65+sin(phase*2.));
        axis+=reach*step(7.,k)-.085*step(k,6.)*height;
        axis*=1.-.315*portrait;
        float a=(k<4.?.038:.018)*(1.-.32*portrait);
        float rad=a*(.45+.61*growth+.47*f)*(.73+.55*pow(abs(height-.68),2.));
        rad*=smoothstep(-.023,.191,age*1.28-height+.056*f);
        float section=(distanceToBank-axis+.009*clay.r)/max(.0001,rad);
        float rel=1.-abs(section);
        float arcZ=sqrt(max(0.,1.-section*section));
        float elevation=cos(turn)*.026+arcZ*rad-.0008*k;
        if(elevation>nearest&&rel>0.&&rad>.00069){
          nearest=elevation;across=section;depth=arcZ;
          along=k;
        }
      }
      if(nearest> -1.){
        float a=seed+along*2.671;
        vec2 barkUV=vec2(across*2.9,y*23.+a);
        vec3 grain=loam(barkUV+clay.rg*.38);
        vec3 moss=loam(shoreUV*vec2(87.*ratio,89.)+grain.gb*.23);
        float weather=field(shoreUV*vec2(627.*ratio,668.)).r;
        float fibre=sin(21.*across+3.29*grain.g+2.9*grain.r);
        float groove=smoothstep(.67,.98,fibre);
        float rough=.48*grain.g+.32*clay.b+.29*moss.b+.37*weather;
        float key=clamp(.27+.72*across+.42*depth+.41*rough,0.,1.);
        float rim=bell((across-.87)*13.)*(.66+grain.b);
        float wet=pow(max(0.,key+.14*grain.b),9.)*(.57+.74*weather);
        vec3 wood=mix(vec3(.028,.021,.014),vec3(.397,.273,.162),key);
        wood*=1.+rough-.49*groove;
        wood+=vec3(.33,.39,.43)*wet*depth;
        float fern=smoothstep(.012,.209,clay.r+.56*moss.r+.24*weather+.07*across);
        vec3 sod=mix(vec3(.079,.089,.034),vec3(.489,.532,.147),key);
        sod*=.73+.78*moss.g+.82*weather;
        wood=mix(wood,sod,fern);
        wood+=sun*rim*.41*(1.-fern)+vec3(.071,.105,.089)*mist;
        wood=mix(wood,canopyLight+.084,.27*(1.-smoothstep(-.027,.018,nearest)));
        color=mix(color,wood,smoothstep(.0,.177,depth));
        barkMask=1.;
      }
      if(z>0.){
        vec3 mirror=color*vec3(.61,.712,.687);
        float shimmer=clamp(.437+current.r+.47*ripple,0.,1.);
        vec3 silt=mix(vec3(.048,.043,.025),vec3(.277,.241,.124),shimmer);
        float alga=smoothstep(.19,.37,current.b+.33*clay.g);
        color=mix(mirror,silt,.33+alga*.46);
        color+=sun*(smoothstep(.72,.96,shimmer)*(.31+.83*current.b)+max(0.,ripple)*.74);
        color+=vec3(.16,.211,.176)*bell((z-.003)*208.);
      }
      float flank=smoothstep(.071,.367,abs(uv.x-.5));
      float opacity=open*(.087+.89*flank);
      opacity=max(opacity,open*barkMask*smoothstep(.16,.328,abs(uv.x-.5))*.98);
      opacity+=step(.00001,z)*.17*(1.-flank)*spread;
      opacity*=1.-.37*portrait*bell((uv.y-.17)*14.);
      gl_FragColor=vec4(color*opacity,opacity);
    }
  `,seed,cardSampler());
  const roots=gl?[]:Array.from({length:18},(_,i)=>({
    side:i%2?1:-1,p:r(0,6.28),size:r(.011,.043),dist:r(.008,.21),start:r(0,1.45)
  }));
  function fallback(t,b){
    const Y=h*(.917-.227*smooth((t-.11)/3.51)+.031*Math.sin(t*.89));
    const sky=c.createLinearGradient(0,0,w,0);
    ['#43521adb','#89995100','#89995100','#405524e3'].forEach((col,i)=>sky.addColorStop([0,.41,.59,1][i],col));
    c.globalAlpha=smooth(t/1.8);c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.save();c.beginPath();c.rect(0,0,w,Y);c.clip();c.lineJoin='round';
    for(const root of roots){
      const reach=smooth((t-root.start)/3.6),n=Math.floor(reach*66);
      if(n<2)continue;
      c.save();c.translate(root.side===1?w:0,Y);c.scale(-root.side,-1);
      const width=unit*root.size;
      const path=[];
      for(let i=0;i<=n;i++){
        const q=i/66,phase=root.p+q*(6.1+Math.sin(root.p)*1.72);
        const x=w*(root.dist*(1-.31*narrow)+.053*Math.cos(phase)+.021*Math.sin(phase*1.83)+.072*(1-q)**4);
        path.push([x,Y*q,width*(.67+Math.sin(phase)*.23+.46*(1-q)**3)*smooth((reach-q)*7.)]);
      }
      for(let layer=0;layer<11;layer++){
        const k=layer*.088;
        c.beginPath();
        for(const [x,y,R] of path)c.lineTo(x+R*(-1+k*1.67),y);
        for(let i=n;i>=0;i--){
          const [x,y,R]=path[i];c.lineTo(x+R*(1-k*.33),y);
        }
        c.closePath();
        c.fillStyle=['#110d09','#1a150f','#241e16','#2c241b','#3c2d1d','#493722','#543e28','#61482e','#75583c','#806c44','#817755'][layer];
        c.fill();
      }
      for(let j=0;j<18;j++){
        c.beginPath();
        for(let i=0;i<=n;i++){
          const [x,y,R]=path[i];
          c.lineTo(x+R*((j-9)/10+.094*Math.sin(i*.51+j)),y);
        }
        c.lineWidth=.43+.81*Math.sin(j)**2;
        c.strokeStyle=j%3?'#07090981':'#c9b18169';c.stroke();
      }
      for(let i=1;i<n;i++){
        const [x,y,R]=path[i];
        if(Math.sin(i*.37+root.p)<.19)continue;
        for(let j=0;j<14;j++){
          const m=Math.sin(j*18.72+i*9.31);
          c.fillStyle=j%4===0?'#b0a74899':'#455616ed';
          c.fillRect(x+R*(.53+.52*m),y+Math.cos(m*82)*7,1.7+m,2.7+1.55*m);
        }
      }
      c.restore();
    }
    c.restore();
    c.globalAlpha=smooth(t/1.31);
    c.save();c.translate(0,Y);c.scale(1,-.63);
    const reflected=(h-Y)/.63;
    c.drawImage(c.canvas,0,(Y-reflected)*c.canvas.height/h,c.canvas.width,reflected*c.canvas.height/h,
      0,-reflected,w,reflected);
    c.restore();
    const pool=c.createLinearGradient(0,Y,0,h);
    pool.addColorStop(0,'#394026a3');pool.addColorStop(1,'#101c15b8');c.fillStyle=pool;c.fillRect(0,Y,w,h-Y);
    for(let i=0;i<12;i++){
      const q=(t*.49+i*.16)%1;
      c.strokeStyle='rgba(220,217,141,'+(.54-.54*q)+')';c.beginPath();
      c.ellipse(w*(.5+.417*Math.cos(seed+i*61)),Y+(h-Y)*(.51+.43*Math.sin(i*42)),unit*.162*q,unit*.029*q,0,0,6.29);
      c.stroke();
    }
  }
  const spores=Array.from({length:w<560?29:53},()=>({
    x:r(-.476,.476),y:r(.19,.719),v:r(.53,1.53),p:r(0,6.29),size:r(.77,2.28),start:r(.26,3.6)
  }));
  const drops=Array.from({length:22},()=>({x:r(0,1),p:r(0,5),size:r(.65,1.34)}));
  function firefly(x,y,R){
    const glow=c.createRadialGradient(x,y,0,x,y,11*R);
    glow.addColorStop(0,'#e3ff8ef1');glow.addColorStop(.22,'#bfff2b74');
    glow.addColorStop(1,'#c2da0900');
    c.fillStyle=glow;c.fillRect(x-11*R,y-11*R,22*R,22*R);
    c.fillStyle='#faffbd';c.beginPath();c.arc(x,y,R,0,6.29);c.fill();
  }
  return (t,b)=>{
    if(water)water(t,b);else fallback(t,b);
    const Y=h*(.917-.227*smooth((t-.11)/3.51)+.031*Math.sin(t*.89));
    c.globalCompositeOperation='lighter';
    for(const o of spores){
      if(t<o.start)continue;
      const phase=o.v*t+o.p;
      const x=w*(.50+o.x)+unit*(.034*Math.sin(phase)+.012*Math.cos(phase*2.9));
      const y=h*o.y+unit*(.046*Math.cos(phase*.56)+.016*Math.sin(phase*2.72));
      const flicker=.046+.91*(.5+.5*Math.sin(phase*2.42))**3;
      c.globalAlpha=flicker*smooth((t-o.start)/.78)*smooth((Math.abs(x-b.x)-.19*b.width)/(.39*b.width));
      firefly(x,y,o.size);
      if(y<Y&&y>Y-.23*h){
        c.globalAlpha*=.29;c.save();c.translate(x+Math.sin(t*7+o.p)*3,Y+(Y-y)*.64);
        c.scale(.81,2.51);firefly(0,0,o.size);c.restore();
      }
    }
    for(const o of drops){
      const q=(t*.34+o.p)%1,x=w*o.x;
      const y=.29*h+(Y-.29*h)*(q/.86)**2;
      if(q<.41)continue;
      c.globalAlpha=.58*smooth((Math.abs(x-b.x)-.41*b.width)/(.36*b.width))*smooth(t/2.3);
      c.strokeStyle='#e1f9ff9f';c.lineWidth=.75;c.beginPath();
      if(q<.86){c.moveTo(x,y);c.lineTo(x,y+6.7*o.size);}
      else{const k=(q-.86)/.14;c.globalAlpha*=1-k;c.ellipse(x,Y,unit*.046*k,unit*.009*k,0,0,6.29);}
      c.stroke();
    }
  };
});
