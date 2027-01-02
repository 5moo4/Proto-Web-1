// XII · The spine of the earth. Faults travel from the blade to the
// surrounding rock; detached chips keep the impulse of their parent slab.
'use strict';
ArmoryNature('earth',({w,h,gl,ctx,img,random:rand,smooth,program,buffer,texture,noise,quad,actor,spatial})=>{
  const {cos,sin,max,min,sqrt,hypot,PI,abs,exp}=Math;
  const short=min(w,h),unit=min(1.4,sqrt(w*h/1130000)),seed=rand(0,64);
  const landscape=w/h>1.05,focus=max(w,h)*1.29;
  const blocks=[],chips=[],debris=[];
  const tau=2*PI,clamp=x=>min(1,max(x,0));
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const norm=v=>{const l=hypot(...v)||1;return v.map(x=>x/l);};
  const mul=(v,m)=>[0,1,2].map(i=>v[0]*m[i]+v[1]*m[i+3]+v[2]*m[i+6]);
  const bell=x=>exp(-x*x);
  const turn=(a,b,c)=>{
    const X=[cos(a),sin(a),0],Y=[-sin(a)*cos(b),cos(a)*cos(b),sin(b)],Z=cross(X,Y);
    return [...X.map((v,i)=>v*cos(c)+Z[i]*sin(c)),...Y,...Z.map((v,i)=>v*cos(c)-X[i]*sin(c))];
  };
  // Long shear planes meet a fractured end cap. Offset successive rings,
  // keeping corresponding vertices welded across adjacent facets.
  const data=[];
  function mesh(width,height,large){
    const faces=[],start=data.length/7;
    const n=large?(gl?10:7):6,rows=large?(gl?8:5):(gl?3:2),rotation=rand(-PI,PI),skew=rand(-.34,.34);
    const slope=rand(-.52,.52),depth=rand(.55,1.07);
    const corners=Array.from({length:n},(_,i)=>{
      const angle=tau*(i+rand(-.24,.24))/n+rotation,r=width*rand(.72,1.17);
      return [r*cos(angle),r*sin(angle)*depth,rand(-.16,.18)*width];
    });
    function tri(a,b,c){
      const normal=norm(cross(sub(b,a),sub(c,a))),shade=rand(.83,1.12);
      if(gl)for(const p of [a,b,c])data.push(...p,...normal,shade);
      else faces.push({a,b,c,normal,shade});
    }
    let last;
    for(let i=0;i<=rows;i++){
      const u=i/rows,r=(1-.18*u-.36*u**9)*rand(.92,1.08);
      const ring=corners.map(([ax,az,jitter])=>{
        const s=r*rand(.86,1.14),x=ax*s+width*u*skew,z=az*s;
        const y=height*(u-1)+min(width,height*.6)*(i===rows?-.09:0)
          +u**4*(x*slope+z*.36+jitter)+rand(-.3,.3)*height/rows;
        return [x,y,z];
      });
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        if(last){
          tri(last[j],ring[j],last[k]);
          tri(last[k],ring[j],ring[k]);
        }else tri(ring[j],ring[k],[0,-height,0]);
      }
      last=ring;
    }
    const cap=[width*skew,width*rand(.02,.25),0];
    for(let j=0;j<n;j++)tri(last[(j+1)%n],last[j],cap);
    return {start,count:data.length/7-start,faces};
  }
  // The foremost strata lag the initial impact. Larger masses displace a
  // growing trail of debris; fine rubble has a shorter, faster arc.
  function slab(u,v,rise,width,z,delay,tilt,large){
    const b={u,v,width,rise,z,delay,tilt,depth:rand(.12,.38),phase:rand(0,41),
      duration:rand(.8,1.63),shape:mesh(width,rise+width*1.37,large)};
    blocks.push(b);
    for(let i=0;i<(large?23:6);i++){
      const speed=rand(.29,1.06),time=delay+rand(.12,.77)*b.duration+(Math.random()<.24?rand(2.6,5.1):0);
      const x=rand(-.86,.86)*width,y=rand(.0,.31)*width,r=unit*rand(.34,1.86);
      const piece={b,time,x,y,r,phase:rand(0,31),u:Math.random(),v:Math.random(),
        vx:short*rand(-.18,.18),vy:short*speed*.54};
      if(i<2&&large){
        const radius=short*rand(.0036,.014);
        piece.shape=mesh(radius,rand(.92,2.01)*radius,false);
        chips.push(piece);
      }else debris.push(piece);
    }
  }
  for(const side of [-1,1]){
    // Far ridge, tall inclined flanks and a broken, lower scree apron.
    for(let i=0;i<7;i++){
      const u=.064+i*.074+rand(-.026,.026);
      const top=.757-u*.56+rand(-.096,.088);
      slab(.5+side*u,top,h*(1.06-top),w*rand(.057,.093),-.17*focus,.33+u*2.2,rand(-.1,.1),false);
    }
    const count=landscape?8:5,peak=rand(.33,.45);
    for(let i=0;i<count;i++){
      const u=.187+i*.36/count+rand(-.02,.02);
      const top=.846-.89*u-rand(.008,.084)-.085*bell((u-peak)*15);
      const tilt=side*rand(.056,.38)*(landscape?1:.68);
      slab(.5+side*u,top,h*(1.12-top),w*rand(.047,.085),rand(-.035,.05)*focus,
        .61+u*3+rand(-.32,.25),tilt,true);
    }
    for(let i=0;i<10;i++){
      const u=.101+i*.047+rand(-.017,.018),top=.927-u*.79+rand(-.088,.047);
      slab(.5+side*u,top,h*(1.09-top),w*rand(.047,.078),focus*rand(.083,.142),
        rand(.72,1.65)+u*3.6,side*rand(-.21,.08),true);
    }
    for(let i=0;i<16;i++){
      const u=.037+i*.032+rand(-.017,.017),top=.956-u*.41+rand(-.034,.06);
      slab(.5+side*u,top,h*(1.07-top),w*rand(.04,.081),focus*rand(.217,.29),
        rand(1.23,3.3)+u*3.17,rand(-.49,.49),false);
    }
  }
  blocks.sort((a,b)=>a.z-b.z);
  const noiseSource=`
    uniform sampler2D lattice;
    vec3 grain(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
  `;
  const airVS=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;gl_Position=vec4(2.*corner.x-1.,1.-2.*corner.y,0.,1.);
    }`;
  const airFS=`
    precision highp float;
    varying vec2 uv;
    uniform float time,seed;
    uniform vec2 view;
    uniform vec3 tip;
    ${noiseSource}
    void main(){
      vec2 p=(uv*view-tip.xy)/tip.z;
      float side=abs(uv.x-.5);
      float front=time-.17-side*2.8;
      float pulse=bell((front-1.48)*1.5)+.59*bell((front-5.03)*1.3);
      vec2 st=vec2(uv.x*view.x/view.y,uv.y)*5.+seed;
      st+=vec2(-sign(p.x)*time*.135,time*.38);
      vec3 a=grain(st),b=grain(st*1.96+.94*a.yz);
      vec2 warp=st*2.88+vec2(time*.23,-time*.31)+a.xy+1.15*b.yz;
      vec3 m=grain(warp)+.43*grain(warp*2.45)+.26*grain(warp*5.1)+.115*grain(warp*12.3);
      float density=smoothstep(-.45,.54,a.x+.74*b.r+.51*m.g);
      float high=uv.y-.68+.75*side+.14*a.g;
      float plume=smoothstep(-.64,.12,high)*smoothstep(-.34,1.56,front+high+1.8*a.y);
      float dust=plume*(.28+density*.59+.23*pulse);
      float shaft=(uv.x+.12)/(uv.y+.44);
      float beams=.5+grain(vec2(shaft*19.+seed,time*.064)).r;
      float light=bell((shaft-.61)*3.4)*(.6+beams)*smoothstep(0.,2.,time);
      float vein=bell((.13-m.r*.25-b.x)*7.);
      float rim=pulse*(.53+vein)*plume*max(.03,.63-high);
      float safe=smoothstep(.04,.39,abs(p.x)+max(0.,p.y));
      vec3 tint=mix(vec3(.073,.057,.053),vec3(.75,.56,.35),.74*density);
      vec3 rgb=tint*dust+vec3(.97,.62,.26)*.33*rim+vec3(.99,.9,.77)*light*(.081+.23*dust);
      gl_FragColor=vec4(rgb*safe,clamp(.86*dust,0.,.82)*safe);
    }`;
  const rockVS=`
    attribute vec3 point,normal;
    attribute float tint;
    uniform mat3 basis;
    uniform vec3 center;
    uniform vec2 view;
    uniform float focus;
    varying vec3 local,face,world;
    varying float shade;
    void main(){
      local=point;face=normal;shade=tint;
      world=center+basis*point;
      gl_Position=vec4(2.*world.xy/view,-world.z/focus,1.-world.z/focus);
    }`;
  const rockFS=`
    precision highp float;
    varying vec3 local,face,world;
    varying float shade;
    uniform float focus,scale,phase,impact;
    uniform mat3 basis;
    uniform sampler2D surface;
    ${noiseSource}
    void main(){
      vec3 q=local/scale;
      vec3 blend=pow(abs(face),vec3(4.));
      blend/=max(.001,blend.x+blend.y+blend.z);
      vec3 uv=q*.83+phase;
      vec3 ore=texture2D(surface,uv.zy).rgb*blend.x+texture2D(surface,uv.xz).rgb*blend.y+texture2D(surface,uv.xy).rgb*blend.z;
      // Sample each vein on the strongest local plane, so glancing
      // faces keep the same mineral scale as the forward-facing ones.
      vec2 slice=(blend.x>blend.z)?q.zy:q.xy;
      if(blend.y>max(blend.x,blend.z))slice=q.xz;
      slice=mat2(.93,.36,-.36,.93)*slice;
      vec3 grit=grain(slice*56.+phase),mid=grain(slice*21.+phase);
      vec3 cut=grain(slice*vec2(4.,2.)+phase)+mid*.24+grit*.115;
      vec3 N=normalize(basis*(face+cut*.22+mid*.37+grit*.33));
      vec3 V=normalize(vec3(0.,0.,focus)-world);
      vec3 L=normalize(vec3(-.68,.81,.25));
      vec3 H=normalize(L+V);
      vec3 bounce=normalize(vec3(-world.x,scale*.5,.15*scale-world.z*.27));
      float gloss=pow(max(0.,dot(N,H)),26.);
      float sun=max(.0,dot(L,N));
      float edge=pow(max(.0,1.-abs(dot(N,V))),3.);
      float facing=max(.0,dot(N,bounce));
      float lum=clamp(.105+1.42*ore.r+.09*grit.x+.11*mid.b,.015,1.2);
      float streak=abs(cut.x+.15*mid.b+.08*sin(q.y*8.));
      float crack=bell(streak*14.);
      float amber=bell(streak*45.)*smoothstep(-.12,.32,cut.z);
      float depth=exp(min(0.,q.y)*.67);
      vec3 ambient=vec3(.23,.244,.29)*(.58+.56*N.y);
      vec3 stone=ambient+vec3(.94,.84,.76)*(sun*.83+gloss*1.72+.31*edge*sun);
      stone+=vec3(.96,.68,.39)*facing*(.24+.59*impact);
      stone*=lum*shade*mix(.31,1.,depth)*(1.-.68*crack);
      stone+=vec3(1.42,.826,.27)*(amber*(.39+.34*depth+1.1*impact)+.18*impact*crack);
      stone+=vec3(.017,.014,.013)+max(0.,-world.z/focus)*vec3(.63,.53,.47);
      float pit=smoothstep(-scale*.4,scale*1.6,-world.y)*(1.-smoothstep(scale*.4,scale*1.26,abs(world.x)));
      stone*=mix(1.,.38,pit);
      stone/=1.+stone*.33;
      gl_FragColor=vec4(stone,1.);
    }`;

  const shardScale=short*.194;
  function rockFace(){
    const c=document.createElement('canvas');c.width=c.height=256;
    const pen=c.getContext('2d');
    pen.fillStyle='#3b342f';pen.fillRect(0,0,256,256);
    if(img.naturalWidth&&location.protocol!=='file:'&&new URL(img.src,document.baseURI).origin===location.origin){
      const W=img.naturalWidth,H=img.naturalHeight;
      // Mirror both edges of a field of fractured rock from the plinth.
      for(const x of [-1,1])for(const y of [-1,1]){
        pen.setTransform(x,0,0,y,128,128);
        pen.drawImage(img,.035*W,.78*H,.27*W,.201*H,0,0,128,128);
      }
    }
    return c;
  }
  // A deep, articulated bust and two independently timed granite gauntlets.
  // The eyes, gilded ore and the ground all pulse on the same impacts.
  const granite=gl?actor(`
    void deform(inout vec3 p,inout mat3 R,inout float e){
      if(motion.w<.5){
        float neck=smoothstep(-.32,.11,p.y);
        R=yaw(neck*motion.x)*pitch(neck*motion.y)*roll(motion.z*neck);
        vec3 pivot=vec3(0.,-.11,.11);
        p=R*(p-pivot)+pivot;
        p.y+=.026*light.x*abs(p.x)+.015*cos(2.4*t+p.x)*smoothstep(.21,.62,abs(p.x));
      }else{
        float bend=smoothstep(-.83,-.17,p.y);
        R=pitch(motion.y*bend)*roll(motion.z*bend);
        p.y+=.35;
        p=R*p;
        p.y-=.35;
      }
      if(motes!=0){
        float k=hash(point),u=fract(hash(point.zxy)*29.+t*(.35+k*.39));
        p.y-=.67*u*u;
        p+=.095*normal.xyz+u*vec3((k-.5)*.82,.11,.21);
        e=sin(u*3.14159)*step(.928,k)*(.33+.8*light.x)*(.63+.37*cos(3.*t+k*33.));
        gl_PointSize=1.+2.7*hash(point.yxz);
      }
    }`,`
    vec3 sparks(){return vec3(.97,.63,.27);}
    vec4 shade(){
      float body=1.-motion.w;
      float safe=swordGap(.026,.233,.092);
      // Granite dissolves into a wind-driven dust bank along the cut base.
      vec2 q=local.xy+local.z*vec2(.43,.35);
      vec3 grit=noiseAt(16.*q);
      vec3 ore=noiseAt(42.*q+.8*grit.yx);
      float fog=noiseAt(6.*q+vec2(light.z,.32*t)).g+.38*grit.x+.28*ore.r;
      float root=local.y+body*.11+fog*.21;
      float coverage=smoothstep(-.864,-.55,root)*safe;
      float wake=smoothstep(-.06,.16,light.y-(local.y+.8)*.43+fog*.18);
      float mask=coverage*wake;
      if(mask<.005)discard;
      vec3 key=normalize(vec3(-.76,1.,.48));
      vec3 bounce=normalize(vec3(-world.x/at.w,-1.,.28));
      float sun=sat(.15+.94*dot(key,N));
      float damp=sat(dot(N,bounce));
      float stripe=sin(5.7*local.x+2.7*local.y+.51*t+2.*grit.y);
      float gloss=spec(key,24.+76.*(1.-rough));
      vec3 base=pow(albedo,vec3(1.22));
      vec3 lightRock=vec3(.36,.42,.58)*(.88+.29*N.y)
        +vec3(1.42,1.17,.89)*(sun+.25*gloss);
      lightRock+=vec3(1.11,.61,.24)*(.44+light.x)*damp;
      vec3 col=base*lightRock;
      col+=vec3(1.,.82,.59)*(gloss*(.13+.14*stripe)+.28*pow(rim,3.)*sun);
      float gold=smoothstep(.052,.184,albedo.r-albedo.b)*smoothstep(.34,.84,albedo.r);
      float seam=abs(2.*grit.r+.72*ore.g+.17*sin(18.*q.y));
      float vein=bell(seam*26.)*smoothstep(.018,.34,grit.b+.36*ore.z);
      float wave=bell((local.y-.35*sin(t*2.7+light.z)+.17*grit.x)*5.);
      float hot=(.14+.56*wave+.81*light.x)*(.81+.24*stripe);
      col+=vec3(1.42,.74,.19)*hot*(gold+vein*.73);
      vec2 eyes=vec2(abs(local.x)-.111,local.y-.332);
      float lit=body*smoothstep(.29,.418,local.z)*light.w;
      float pupil=bell(eyes.x*23.)*bell(eyes.y*94.);
      float halo=bell(eyes.x*11.)*bell(eyes.y*27.);
      col+=vec3(2.2,1.13,.46)*lit*(1.8*pupil+.49*halo+gold*halo*.67);
      col+=vec3(.64,.39,.17)*damp*bell(10.*st.x)*(.44+light.x);
      col+=vec3(1.,.56,.19)*(.39+.53*light.x)*bell(61.*(abs(st.x)-.031-.006*grit.x))
        *smoothstep(.18,.32,st.y)*(1.-smoothstep(.68,.85,st.y));
      col+=vec3(.61,.42,.22)*sat(.53-root)*(.092+.31*light.x)*(.58+fog);
      float haze=sat(-.37*world.z/focus+.027*body+.29*(1.-coverage)+.061*fog);
      col=mix(col,vec3(.63,.48,.32)+.14*fog,haze);
      return vec4(col,mask);
    }`):null;
  const radius=min(.163*w,.21*h);
  const sleeves=gl?[-1,1].map(()=>Array.from({length:12},(_,i)=>{
    const a=i*2.4,r=i?.39:0;
    return {dx:cos(a)*r,dz:sin(a)*r,phase:rand(0,42),
      shape:mesh((i?rand(.184,.288):.62)*radius,h*rand(.48,.83),true)};
  })):[];
  const arms=[];
  function pillars(){
    for(const {x,y,z,side,pull,crush,weight} of arms){
      const slant=-side*(.04+.245*pull+.077*crush);
      const depth=.19+.11*pull,light=.26*pull+.78*crush;
      for(const chip of sleeves[side>0?1:0]){
        const step=radius/(1-z/focus);
        const offset=step*(.329+.07*sin(chip.phase));
        const x0=x+chip.dx*step+sin(slant)*offset;
        const y0=y+offset+step*(.023+.09*chip.dz)+(1-weight)*h*.52;
        paint.stone(chip,x0,y0,z+chip.dz*radius-.044*step,
          turn(slant+.086*chip.dx,depth+chip.dz*.144,chip.phase+pull*.64),light);
      }
    }
  }
  const titan=granite?.('earth-titan'),gauntlet=granite?.('earth-fist');
  const lead=Math.random()<.5?-1:1;
  const span=rand(.296,.318),tilt=rand(.075,.168);
  const strikes=[
    {at:3.75,side:lead,power:1},{at:5.35,side:-lead,power:.87},
    {at:7.65,side:lead,power:1.28},{at:7.82,side:-lead,power:1.15}
  ];
  spatial([[0,0],[.57,.11*lead],[2.51,-.15*lead],[3.67,.39*lead],[4.28,.22*lead],
    [5.29,-.37*lead],[6.43,0],[7.52,.28*lead],[7.86,-.22*lead],[8.31,0],[10.6,.074*lead],[11.9,0]]);
  function awaken(t,b){
    arms.length=0;
    if(t<.47||t>11.71)return;
    let slam=0,shiver=0;
    for(const s of strikes){
      const a=t-s.at;
      slam+=s.power*bell((a-.05)*6.7);
      if(a>0)shiver+=s.power*sin(27.*a)*exp(-4.3*a);
    }
    const origin=smooth((t-.43)/2.71),settle=smooth((t-8.59)/3.06);
    const awake=origin*(1-settle);
    const size=min(.57*h,.74*w);
    const breath=sin(1.98*t+seed)*.013;
    const lean=lead*tilt*(.68*bell((t-3.53)*2)-.71*bell((t-5.24)*1.4)+.26*cos(t*1.45));
    const lift=.507+.387*(1-origin)+.57*settle;
    const x=w*.5-(.48*lean+.014*cos(1.6*t))*size;
    const y=h*lift+size*(.015*shiver+breath+.041*slam-.038*bell(t-7.));
    const ember=smooth((t-2.06)/.61)*(.81+.39*slam+.13*cos(4.1*t+seed));
    const depth=focus*(-.18+.085*awake-.038*cos(1.24*t+.27));
    titan(t,b,[x,y,depth,size],[0,0,0,1],
      [lean,.51*(1-origin)+.026*sin(1.85*t)+.035+.037*slam-.136*bell((t-6.98)*2),.034*lead*sin(2.81*t),0],
      [slam,awake,seed,ember],.983*smooth(awake*3.6),focus,true);
    for(const side of [-1,1]){
      const rise=smooth((t-(side===lead?1.95:2.79))/1.32);
      let pull=0,crush=0,bounce=0;
      for(const s of strikes){
        if(s.side!==side)continue;
        const a=t-s.at;
        pull+=smooth((a+1.38)/.92)*(1-smooth((a+.295)/.295));
        crush+=smooth((a+.28)/.28)*(1-smooth(a/.58));
        if(a>0)bounce+=s.power*sin(15.*a)*exp(-6.7*a);
      }
      const dy=.653+.38*(1-rise)+.54*settle-.297*pull+.087*crush-.042*bounce;
      const X=w*(.5+side*(span+.043*pull-.058*crush+.017*sin(1.73*t+side+seed)));
      const Y=h*dy+size*.027*sin(2.45*t+side);
      const z=focus*(.097+.048*pull+.082*crush-.18*settle);
      const drawn=gauntlet(t,b,[X,Y,z,radius],[side*(2.47+.28*crush-.156*pull),.24+.07*pull,-side*(.017+.19*pull),side],
        [0,-.22*pull+.52*crush,(.16+.115*pull),1],
        [crush+.52*slam+.24*pull,rise*(1-settle),seed+side,0],rise*(1-settle),focus);
      if(drawn)arms.push({x:X,y:Y,z,side,pull,crush,weight:drawn});
    }
  }
  // Propagate each hit across the ridge, not across the viewport at once.
  const impacts=[];
  for(const s of strikes){
    const x=w*(.5+s.side*(span-.058+.017*sin(1.73*s.at+s.side+seed)));
    const y=.794*h;
    const spanX=min(.16*w,.21*h);
    const fragments=[];
    for(let i=0;i<(landscape?134:91);i++){
      const r=i<15?rand(.0044,.018):rand(.00059,.0034);
      const p={r:r*short,start:rand(-.035,.14),x:x+spanX*rand(-.83,.83),y:y+spanX*rand(-.23,.19),
        vx:rand(-.5,.5)*short,vy:rand(.22,1.18)*short*(s.power*.61+.23),
        phase:rand(0,42),z:focus*rand(.18,.38)};
      if(gl&&i<15)p.shape=mesh(p.r,rand(.91,2.02)*p.r,false);
      fragments.push(p);
    }
    impacts.push({...s,x,y,spanX,fragments});
  }
  function quake(t,b){
    let jolt=0,heat=0;
    for(const s of impacts){
      const travel=abs(s.x/w-b.u)*.78+.11*abs(b.z/focus);
      const q=t-s.at-travel;
      if(q<0||q>1.65)continue;
      jolt+=s.power*sin(21.*q)*exp(-4.63*q-travel*1.91);
      heat+=s.power*bell((q-.11)*6.6)*exp(-1.09*travel);
    }
    return {jolt,heat};
  }
  function castOff(t,stones){
    for(const {fragments,at,x,y,spanX,power} of impacts){
      const age=t-at;
      if(age<-.04||age>2.6)continue;
      if(!stones){
        ctx.save();
        ctx.globalCompositeOperation='lighter';
        const spread=spanX*(.45+1.52*smooth((age+.07)/.37));
        ctx.globalAlpha=clamp(.94*power*bell((age-.086)*7.4));
        ctx.drawImage(dust,x-spread,y-.36*spread,2*spread,.72*spread);
        ctx.globalCompositeOperation='source-over';
        for(let i=0;i<12;i++){
          const a=age-i*.022;
          if(a<=0)continue;
          const f=fragments[i],r=spanX*(.38+1.57*smooth(a/1.41));
          const dx=f.x+f.vx*a*.53,dy=f.y-a*(.17*short+f.vy*.24);
          ctx.globalAlpha=.186*smooth(a/.14)*smooth((1.45-a)/1.33);
          if(ctx.globalAlpha>0)ctx.drawImage(dust,dx-r,dy-r,r*2,r*2);
        }
        ctx.globalCompositeOperation='lighter';
      }
      for(const p of fragments){
        const a=age-p.start;
        if(!!p.shape!==stones||a<=0)continue;
        const dx=p.x+p.vx*a,dy=p.y-a*p.vy+short*.76*a*a;
        if(dy>h+17||dx< -17||dx>w+17)continue;
        if(stones)paint.stone(p,dx,dy,p.z,turn(a*5.32,p.phase+a*5.92,7.34*a),exp(-a*4));
        else{
          ctx.strokeStyle=p.phase>20?'#ffd398':'#cd761d';
          ctx.globalAlpha=.88*smooth((1.26-a)*1.38);
          ctx.lineWidth=max(.56,p.r);
          ctx.beginPath();ctx.moveTo(dx,dy);ctx.lineTo(dx-p.vx*.014,dy+(p.vy-a*short*1.52)*.014);ctx.stroke();
        }
      }
      if(!stones)ctx.restore();
    }
  }
  function renderer(){
    const air=program(airVS,airFS),rock=program(rockVS,rockFS);
    if(!air||!rock)throw new Error('Earth shader failed');
    const uniforms=(p,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,gl.getUniformLocation(p,k)]));
    const sky=uniforms(air,'view time tip seed lattice');
    const u=uniforms(rock,'view focus scale phase impact basis center surface lattice');
    const vbo=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    data.length=0;
    const inputs=['point','normal','tint'].map(name=>gl.getAttribLocation(rock,name));
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture());
    let prepared=false;
    function upload(){
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,rockFace());
      gl.generateMipmap(gl.TEXTURE_2D);prepared=!!img.naturalWidth;
    }
    upload();
    gl.useProgram(air);
    gl.uniform2f(sky.view,w,h);gl.uniform1f(sky.seed,seed);
    gl.uniform1i(sky.lattice,0);
    gl.useProgram(rock);
    gl.uniform1f(u.focus,focus);gl.uniform2f(u.view,w,h);
    gl.uniform1f(u.scale,shardScale);
    gl.uniform1i(u.surface,1);gl.uniform1i(u.lattice,0);
    return {
      sky(t,x,y,H,b){
        if(!prepared&&img.naturalWidth)upload();
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(air);gl.uniform1f(sky.time,t);gl.uniform3f(sky.tip,x,y,H);quad(air);
        awaken(t,b);
        gl.enable(gl.DEPTH_TEST);gl.useProgram(rock);
        gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
        inputs.forEach((loc,i)=>{
          gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,i===2?1:3,gl.FLOAT,false,28,12*i);
        });
      },
      stone(s,x,y,z,rotation,charge){
        const scale=1-z/focus;
        gl.uniformMatrix3fv(u.basis,false,rotation);
        gl.uniform3f(u.center,(x-w*.5)*scale,(h*.5-y)*scale,z);
        gl.uniform1f(u.phase,s.phase);gl.uniform1f(u.impact,charge);
        gl.drawArrays(gl.TRIANGLES,s.shape.start,s.shape.count);
      },
      finish(){for(const loc of inputs)gl.disableVertexAttribArray(loc);}
    };
  }
  function fallback(){
    const pattern=ctx.createPattern(rockFace(),'repeat');
    return {
      sky(t,x,y,H){
        const g=ctx.createRadialGradient(x,y,H*.07,x,y,max(w,h)*.7);
        g.addColorStop(0,'#99765a0a');g.addColorStop(.56,'#df97552d');g.addColorStop(1,'#130e0cde');
        ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      },
      stone(s,x,y,z,rotation,charge){
        const k=1-z/focus;
        if(pattern.setTransform)pattern.setTransform(new DOMMatrix().translate(x,y)
          .rotate(s.phase*32).scale(.82*unit/k));
        const pit=smooth((y/h-.53)/.3)*smooth((.28-abs(x/w-.5))/.21);
        const draw=p=>{
          const v=mul(p,rotation),perspective=1/(k-v[2]/focus);
          return [(v[0]+(x-w*.5)*k)*perspective+w*.5,h*.5-(v[1]+(h*.5-y)*k)*perspective];
        };
        for(const f of s.shape.faces){
          const [nx,ny,nz]=mul(f.normal,rotation);
          if(nz+.38*nx*(.5-x/w)+.38*ny*(y/h-.5)<0)continue;
          const [ax,ay]=draw(f.a),[bx,by]=draw(f.b),[cx,cy]=draw(f.c);
          const brightness=clamp(.19+.67*max(0,-nx*.68+ny*.81+nz*.25)+.13*ny);
          ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.lineTo(cx,cy);ctx.closePath();
          const v=brightness*f.shade*(1-.65*pit);
          ctx.fillStyle='rgb('+(v*142+14+24*charge)+','+(v*123+15+11*charge)+','+(v*111+14)+')';
          ctx.fill();ctx.lineWidth=.8;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();
          ctx.globalAlpha=.15+v*.33;ctx.fillStyle=pattern;ctx.fill();ctx.globalAlpha=1;
        }
      },
      finish(){}
    };
  }
  const paint=gl?renderer():fallback();
  function plume(){
    const c=document.createElement('canvas');c.width=c.height=192;
    const g=c.getContext('2d');
    for(let i=0;i<120;i++){
      const th=rand(0,tau),d=sqrt(Math.random())*62;
      const px=96+sin(th)*d,py=96+cos(th)*d,s=rand(16,31);
      const grad=g.createRadialGradient(px,py,0,px,py,s);
      grad.addColorStop(0,'#deb48548');grad.addColorStop(1,'#8e776400');
      g.fillStyle=grad;g.fillRect(px-s,py-s,2*s,2*s);
    }
    return c;
  }
  const dust=plume(),veins=[];
  function fissure(x,y,theta,d,birth,depth){
    const pts=[[x,y]],n=depth?26:11,scale=1/n,phase=rand(0,8);
    for(let i=1;i<=n;i++){
      const angle=theta+rand(-.62,.62)+.26*sin(i*.76+phase);
      x+=cos(angle)*d*scale;y+=sin(angle)*d*scale;
      pts.push([x,y]);
      if(depth&&i%6===0)fissure(x,y,angle+rand(.72,1.28)*(i%12?1:-1),d*rand(.17,.39),birth+i/n*.67,0);
    }
    veins.push({pts,birth,n,depth,phase});
  }
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const theta=-.75+i*.39;
    fissure(0,0,side===1?theta:PI-theta,rand(.28,.58)*w,rand(.02,.51),1);
  }
  function surge(t,tipX,tipY,H){
    ctx.save();ctx.translate(tipX,tipY);ctx.scale(1,.68);
    for(const {pts,birth,n,depth,phase} of veins){
      const age=t-birth,head=min(n,Math.floor(age*(depth?1.39:2.67)*n));
      const tail=max(0,Math.floor((age-1.77)*n));
      if(head<=tail)continue;
      ctx.beginPath();ctx.moveTo(...pts[tail]);
      for(let i=tail+1;i<=head;i++)ctx.lineTo(...pts[i]);
      const size=(depth?1.34:.69)*unit,fade=smooth(age*3)*smooth((2.84-age)/1.45);
      ctx.globalAlpha=fade;ctx.lineWidth=size*4.7;ctx.strokeStyle='#261812ab';ctx.stroke();
      ctx.globalAlpha=fade*(.81+.19*sin(phase+t*6));ctx.lineWidth=size*2.4;ctx.strokeStyle='#e48428b8';ctx.stroke();
      ctx.lineWidth=size;ctx.strokeStyle='#fff0bc';ctx.stroke();
    }
    ctx.restore();
    ctx.save();ctx.globalCompositeOperation='lighter';
    const pulse=.57+.35*cos(t*4.38)+.67*bell(1.4*(t-.6));
    for(const [dx,dy,sx,sy,alpha] of [[0,0,.34,.046,.62],[0,0,.129,.13,.69],[0,-.547,.069,.069,.58],[.009,-.254,.038,.36,.28]]){
      ctx.save();ctx.translate(tipX+dx*H,tipY+dy*H);ctx.scale(sx*H,sy*H);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'#ffe7ad');g.addColorStop(.23,'#ffc265ac');g.addColorStop(1,'#ff972000');
      ctx.globalAlpha=clamp(alpha*(.5+pulse));ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    ctx.restore();
  }

  function eject(p,t){
    const a=t-p.time;
    if(a<0||a>3)return false;
    const k=clamp((p.time-p.b.delay)/p.b.duration);
    const y0=p.b.v*h+p.b.rise*(1-k)**2;
    p.px=p.x+p.b.u*w+p.vx*a;
    p.py=p.y+y0-a*p.vy+.48*a*a*short;
    return p.py<h+short*.08;
  }
  return (t,blade)=>{
    const x=blade.x,H=blade.height,y=blade.y+.777*H;
    paint.sky(t,x,y,H,blade);
    if(gl)pillars();
    for(const b of blocks){
      const age=t-b.delay;
      if(age<=0)continue;
      const k=clamp(age/b.duration),scale=(1-(1-k)**2)*(1-smooth((t-8.4-(3.9-b.delay)*.42)/2.88));
      const kick=age-3.67+.22*sin(b.phase);
      const {jolt,heat}=quake(t,b);
      const shock=(kick>0?.72*sin(kick*18)*exp(-kick*3.9):0)+2.16*jolt;
      const offset=2.2*b.width*(1-scale)+b.rise*(1-scale)+
        b.width*(.16*sin(13*age)*exp(-1.82*age)-.097*shock+.071*(smooth(k)-scale));
      b.x=w*b.u+sin(b.tilt)*offset;
      b.y=h*b.v+offset-.026*short*jolt;
      const rotation=turn(b.tilt*(.58+.42*scale)+shock*.027,b.depth,b.phase+.18*scale);
      const charge=.72*bell((k-.85)*5.3)*smooth((2.12-age)*2)+.54*bell((kick-.15)*3.32)+1.48*heat;
      paint.stone(b,b.x,b.y,b.z,rotation,charge);
    }
    for(const p of chips){
      if(!eject(p,t))continue;
      const a=t-p.time;
      paint.stone(p,p.px,p.py,focus*.29,turn(p.phase+a*5.3,a*4.1,p.phase+a*2.4),exp(-a*3));
    }
    if(gl)castOff(t,true);
    paint.finish();
    surge(t,x,y,H);
    castOff(t,false);
    for(const b of blocks){
      const a=t-b.delay-b.duration*.38;
      if(a<=0)continue;
      const r=b.width*(1.12+1.95*smooth(a/1.67));
      const dx=b.x+b.width*(.87*sin(b.phase)+.18*a);
      const dy=b.y+b.width*(.38+cos(b.phase)*.36)-short*a*.044;
      ctx.globalAlpha=(landscape?.172:.34)*smooth(a/.32)*smooth((2.83-a)*.47)+.12*bell((a-3.7)*1.4);
      if(ctx.globalAlpha>.008)ctx.drawImage(dust,dx-r,dy-r*.68,r*2,r*1.36);
    }
    for(const p of debris){
      if(!eject(p,t))continue;
      const a=t-p.time;
      ctx.fillStyle=p.phase>21?'#f2c690':'#241914';
      ctx.globalAlpha=.8*smooth(a/.09)*smooth((2.06-a)*.74);
      ctx.beginPath();ctx.arc(p.px,p.py,p.r,0,tau);ctx.fill();
    }
    ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ffe3b3';
    for(const p of debris){
      const a=(t+p.phase)%5;
      const dustX=p.u*w+sin(p.phase+a*1.4)*w*.061;
      const dustY=h*(p.v+.33)-a*h*.112;
      ctx.globalAlpha=.67*sin(PI*a/5)**2*smooth(t/2);
      ctx.beginPath();ctx.arc(dustX,dustY,p.r*.57,0,tau);ctx.fill();
    }
  };
});
