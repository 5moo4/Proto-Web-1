// XXXIII • The twilight bloom. Rising convection lifts the incandescent crown,
// then exposes its darkening skin and the column of ash in its wake.
'use strict';
ArmoryNature('fallout',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const side=Math.random()<.5?1:-1,seed=r(1,82)*side,scale=Math.min(h,w*.9);
  const storm=gl&&atmosphere(`
    vec3 vapor(vec2 p){
      vec3 cloud=vec3(0.);
      float a=.58;
      for(int i=0;i<6;i++){
        cloud+=a*field(p); a*=.53;
        p=mat2(1.45,-1.51,1.51,1.45)*p+4.;
      }
      return cloud;
    }
    vec3 flame(float h){
      vec3 ember=vec3(.16,.047,.017);
      vec3 red=mix(ember,vec3(.97,.275,.015),smoothstep(.04,.54,h));
      vec3 gold=mix(red,vec3(1.35,.92,.19),smoothstep(.49,.83,h));
      return mix(gold,vec3(1.55,1.42,1.15),smoothstep(.78,1.17,h));
    }
    void main(){
      float s=sign(seed),scale=min(view.y,view.x*.9);
      vec2 pixel=uv*view;
      float portrait=1.-smoothstep(.49,1.,view.x/view.y);
      vec2 base=vec2(.5+s*(.287+.028*portrait),.688);
      vec2 q=(uv-base)*view/scale;
      float t=time, clock=max(0.,t-.32);
      float rise=1.-exp(-clock*.477);
      float age=smoothstep(4.6,10.,t);
      float drift=.041*sin(clock*.47)*sin(seed*.4)*(1.-.7*portrait);
      float height=(.29+.108*smoothstep(.9,4.,clock))*rise*(1.+1.24*portrait)+.009*clock;
      vec2 p=q+vec2(-drift,height);
      float size=(.036+.253*pow(rise,.64)+.028*age)*(1.-.31*portrait);
      float aspect=.96-(.39-.13*portrait)*smoothstep(.5,2.87,clock);
      vec2 u=p/vec2(size,size*aspect);
      float fade=smoothstep(0.,.45,t);
      float body=length(u);
      float dist=length(q);
      float front=1.4*(1.-exp(-clock*.68));
      float shock=bell((length(q*vec2(1.,2.9))-front)*85.)*exp(-clock*1.42);
      float flash=bell((t-.57)*3.21);
      vec2 air=q*vec2(2.8,4.21)+seed;
      air.y+=clock*.131;
      vec3 plume=vapor(air+field(air*.79).xy);
      float warmth=exp(-max(0.,dist-.25)*2.6)*rise;
      float haze=bell((q.y-.022+plume.x*.063)*11.);
      float backdrop=.29*rise+.45*warmth+flash*.26;
      float lights=pow(max(0.,.39+plume.g),2.);
      vec3 col=vec3(.26,.122,.09)*(.3+plume.r)+vec3(.69,.296,.02)*lights*warmth;
      col+=vec3(1.12,.615,.08)*haze*(.38+warmth);
      col*=backdrop;
      float alpha=backdrop;
      // Vertical billows narrow at the stem and fold into the torus.
      float trunk=min(1.,max(0.,-q.y/max(.035,height)));
      float center=q.x-drift*trunk-.035*plume.b;
      float flare=1.-smoothstep(.03,.26*(1.-.34*portrait),p.y);
      float width=size*(.213+.48*pow(1.-trunk,4.)+.62*flare);
      if(abs(center)<width+.17&&q.y<.085&&p.y>-.04){
        vec2 spin=vec2(center*11.,q.y*9.+clock*1.06)+seed;
        vec3 n=vapor(spin+plume.bg*1.43);
        float density=abs(center)/max(width,.01)+.94*n.g+.46*plume.b;
        float cover=(1.-smoothstep(.76,1.42,density))*smoothstep(-.036,.034,p.y)*min(1.,rise*1.52);
        cover*=1.-smoothstep(-.03,.06,q.y+.057*n.b);
        float heat=.16+.43*(1.-trunk)+.51*flare+n.r*.88-.17*age+.16*bell(density);
        vec3 cinder=mix(flame(heat),vec3(.15,.075,.05),smoothstep(.55,1.24,density)*.52);
        col=mix(col,cinder,cover);
        alpha=mix(alpha,1.,cover);
      }
      float turn=body+plume.g*.18;
      float glow=exp(-max(0.,turn-.78)*3.3)*(.88-.46*age);
      col+=glow*vec3(.67,.29,.069)*(.55+plume.g)*smoothstep(.01,.39,clock);
      if(body<1.75){
        // The lower rim rolls outwards, while the hot core boils upward.
        vec2 face=u;
        face.x-=.095*sin(t*.44+seed);
        face.y+=.18*bell(u.x*1.67);
        vec2 roll=vec2(abs(face.x)-.595,face.y-.24);
        float belt=bell(length(roll)*1.61);
        vec2 gas=face*vec2(4.8,2.84)+vec2(seed,.35*clock);
        gas.x-=face.x*belt*.64*rise;
        vec3 warp=vapor(gas*.87+plume.br);
        vec2 fuel=gas*2.73+warp.xy*1.72+vec2(0.,clock*.12);
        vec3 gas2=vapor(fuel);
        // Intersect billows of different radii. The local normal turns the
        // lower folds towards the light at the centre of the rising stem.
        vec2 v=face+warp.bg*.23+gas2.gb*.12;
        float d=length(v*vec2(1.29,1.19))-.93;
        float light=0.;
        for(int i=0;i<8;i++){
          float k=float(i);
          float x=(k-3.5)*.237;
          float phase=seed+k*13.97+clock*.77;
          float y=-.22+.49*abs(x)+.098*sin(phase);
          vec2 n=(v-vec2(x,y))*vec2(1.,aspect);
          float radius=.262+.089*cos(phase*1.3)+.099*(1.-abs(x));
          float ball=length(n)-radius;
          float blend=smoothstep(-.046,.046,d-ball);
          light=mix(light,dot(n,vec2(-x*.57,.73))/radius,blend);
          d=mix(d,ball,blend)-.04*blend*(1.-blend);
        }
        vec2 lip=vec2(v.x,v.y-.42);
        d=min(d,length(lip*vec2(.58,1.))-.49);
        float cloud=d+warp.r*.071+gas2.g*.082;
        float density=(1.-smoothstep(-.026,.057,cloud))*smoothstep(0.,.32,clock);
        float rim=bell((cloud+.016)*18.);
        float hot=.81-.31*age-.42*rise+gas2.b*.93+warp.g*.64;
        hot+=.16*light+.18*rim+.21*bell((u.y-.65)*3.7)-.14*bell(length(roll)*3.47);
        float shade=clamp(.48+warp.r*1.13+.38*light-.57*gas2.g,0.,1.);
        vec3 soot=mix(vec3(.085,.038,.029),vec3(.57,.295,.152),shade);
        vec3 coal=mix(soot,flame(hot),smoothstep(.06,.61,hot))*(.91+gas2.r*.46);
        coal+=vec3(.76,.43,.12)*bell((cloud-.014)*38.)*(.24+shade*.23);
        col=mix(col,coal,density);
        alpha=mix(alpha,1.,density);
      }
      // Secondary rolling bank of ash on the far side of the blade.
      if(q.x*s<-.1&&q.y>-.79&&q.y<.29){
        vec2 gust=vec2(uv.x*view.x/scale*3.62+clock*s*.21,q.y*3.65+clock*.15);
        vec3 smoke=vapor(gust+plume.rg*.76);
        float streak=q.y+.117+.51*max(0.,(uv.x-.5)*(-s))+.17*smoke.b+.17*plume.r;
        float rim=bell(streak*7.1);
        float cloud=smoothstep(-.19,.17,streak)*bell((q.y+.23)*3.95)*smoothstep(.3,.9,-q.x*s);
        float curl=clamp(.41+smoke.g*1.81+.82*plume.g,0.,1.);
        vec3 lit=flame(rim*.46+.37*curl+.66*haze);
        lit=mix(lit,vec3(.095,.051,.046),.57*(1.-haze));
        float mask=cloud*(.48+.51*curl)*smoothstep(.8,3.97,clock);
        col=mix(col,lit,mask);
        alpha=mix(alpha,1.,mask);
      }
      float ash=bell((q.y+.04+plume.r*.101)*18.)*smoothstep(.7,3.4,clock);
      float ring=abs(q.x)-front*.82;
      col+=vec3(1.24,.66,.08)*(shock*1.6+.93*ash*bell(ring*8.));
      col+=vec3(1.48,1.31,.79)*flash*exp(-dist*1.92);
      float support=smoothstep(.12,.45,abs((pixel.x-blade.x)/blade.z));
      float power=mix(.14,1.,support);
      vec2 sword=(pixel-blade.xy)/blade.z;
      float aura=bell(sword.x*16.)*smoothstep(.21,.28,sword.y)*(1.-smoothstep(.75,.94,sword.y));
      col*=power;
      col+=vec3(1.,.65,.07)*(.41+.42*plume.g)*aura;
      gl_FragColor=vec4(max(vec3(0.),col)*fade,alpha*power*fade);
    }
  `,seed);
  const ash=Array.from({length:w<600?187:415},()=>({
    x:r(0,1),y:r(0,1.12),size:(.3+Math.pow(Math.random(),6)*3.2)*Math.max(.74,scale/740),
    a:r(0,6.28),speed:r(.04,.26),start:r(0,4),burn:Math.random()
  }));
  // A bank of irregular cloud textures keeps the fallback turbulent too.
  function cloudTexture(){
    const canvas=document.createElement('canvas'),n=128;
    canvas.width=canvas.height=n;
    const brush=canvas.getContext('2d');
    const image=brush.createImageData(n,n),data=image.data;
    const grid=Float32Array.from({length:n*n},()=>r(-1,1));
    function noise(x,y){
      const i=Math.floor(x)+n*Math.floor(y);
      const u=smooth(x%1),v=smooth(y%1);
      return (grid[i]*(1-u)+grid[i+1]*u)*(1-v)+(grid[i+n]*(1-u)+grid[i+n+1]*u)*v;
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=(j*n+i)*4;
      const d=Math.hypot(i-64,j-64)/64;
      let a=0;
      for(let s=32;s>=2;s/=2)a+=noise(i/s,j/s)*Math.sqrt(s)/8;
      const hot=smooth(.17+.8*a+d*.69);
      data[k]=83+hot*194;data[k+1]=18+hot*201;
      data[k+2]=8+hot*hot*91;data[k+3]=255*smooth((.89-d+.18*a)*4);
    }
    brush.putImageData(image,0,0);
    return canvas;
  }
  const smoke=gl?null:Array.from({length:5},cloudTexture);
  const billows=gl?[]:Array.from({length:88},(_,i)=>({
    x:r(-1,1),y:r(-1,1),a:r(0,6.28),size:r(.04,.112),top:i>=32,texture:smoke[i%5]
  }));
  function gas(x,y,size,head,tail){
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,head);g.addColorStop(.69,tail);g.addColorStop(1,'rgba(113,37,5,0)');
    c.fillStyle=g;c.fillRect(x-size,y-size,2*size,2*size);
  }
  function fallback(t,X,Y,rise){
    const h0=.407*scale*rise*(1+1.24*(1-smooth((w/h-.49)/.51))),span=scale*rise;
    c.save();c.globalAlpha=smooth(t/.65);
    gas(X,Y-h0,.67*scale,'#ffed9f','#bf5b0933');
    c.globalAlpha*=.81;
    for(const o of billows){
      const bend=.21*Math.sin(t*.95+o.a);
      const x=X+span*(o.top?.24*o.x:.061*o.x)+span*bend*.12;
      const y=Y-h0*(o.top?1-o.y*.24+.12*(1-o.x*o.x):(.5+.5*o.y));
      const size=o.size*span*(1.26+bend);
      c.save();c.translate(x,y);c.rotate(o.a+t*.28);
      c.drawImage(o.texture,-size,-size,size*2,size*2);c.restore();
    }
    c.globalCompositeOperation='lighter';
    gas(X,Y-h0*.77,.29*scale,'#ffce44ab','#f361081b');
    gas(X,Y,.21*scale,'#ff832991','#fd67012b');
    c.restore();
  }
  return (t,b)=>{
    const X=w*(.5+side*(.287+.028*(1-smooth((w/h-.49)/.51)))),Y=h*.688;
    const rise=1-Math.exp(-Math.max(0,t-.32)*.477);
    if(storm)storm(t,b);else fallback(t,X,Y,rise);
    // Dust catches the leading pulse. Cooler flakes flutter into the frame later.
    const wave=scale*(1-Math.exp(-Math.max(0,t-.32)*.68))*1.4;
    for(const o of ash){
      const dt=t-o.start;
      if(dt<0)continue;
      const cold=o.burn>.59,sign=cold?1:-1;
      const x=o.x*w+Math.sin(o.a+dt*1.63)*34+side*scale*dt*.042;
      const y=o.y*h+sign*o.speed*dt*scale;
      const dist=Math.hypot(x-X,2.9*(y-Y));
      const kick=Math.exp(-Math.abs(dist-wave)*.016);
      const px=x+35*kick*Math.sign(x-X),py=y-19*kick;
      const xx=((px%(w+90))+(w+90))%(w+90)-45;
      const yy=((py%(h+60))+(h+60))%(h+60)-30;
      const twinkle=Math.sin(dt*6+o.a);
      const power=.15+.85*smooth((Math.abs(xx-b.x)/b.width-.16)/.44);
      c.globalAlpha=power*smooth(dt/.72)*(.69+.24*twinkle);
      c.globalCompositeOperation=cold?'source-over':'lighter';
      c.fillStyle=cold?'#2b1a16':(o.size>1.4?'#ff8421':'#ffcf63');
      c.beginPath();
      c.ellipse(xx,yy,o.size*(.43+.31*twinkle),o.size*(1.13+o.speed*3),cold?o.a+dt:.19*Math.cos(o.a+dt)+side*.29,0,Math.PI*2);
      c.fill();
      if(!cold&&o.size>1.5)gas(xx,yy,9*o.size,'#f96f0955','#e4430b0b');
    }
  };
});
