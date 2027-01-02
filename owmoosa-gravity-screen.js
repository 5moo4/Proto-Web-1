(() => {
  'use strict';
  const screen=document.createElement('div');
  const gravity=document.createElement('canvas'),dust=document.createElement('canvas');
  screen.className='gravity-screen';
  screen.dataset.effect='gravity';
  screen.setAttribute('aria-hidden','true');
  screen.append(gravity,dust);document.body.append(screen);
  const ctx=dust.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {exp,sin,cos,min,max,PI,sqrt,hypot,pow}=Math;
  const rand=(a,b)=>a+Math.random()*(b-a),tau=PI*2;
  const clamp=x=>max(0,min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const mix=(a,b,v)=>a+v*(b-a);
  const bell=x=>exp(-x*x);
  let gl,shader,frame,scene,meshes,plinth,pattern;

  // A split block has a handful of shear planes, each chipped by smaller
  // fractures. Shared vertices keep adjacent faces joined at any rotation.
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const diff=(a,b)=>a.map((v,i)=>v-b[i]);
  const unit=a=>{const m=hypot(...a)||1;return a.map(v=>v/m);};
  function basalt(steps){
    const vertices=[],faces=[],grid=new Map();
    const planes=Array.from({length:13},()=>[unit([rand(-1,1),rand(-1,1),rand(-1,1)]),rand(.53,1.35)]);
    const scale=[rand(.63,1.19),rand(.88,1.56),rand(.75,1.12)];
    const wave=rand(0,17);
    function point(v){
      const key=v.join(',');
      if(grid.has(key))return grid.get(key);
      const n=unit(v);
      let radius=.98;
      for(const [normal,d] of planes)radius=min(radius,d/max(.01,dot(n,normal)));
      const rib=sin(n[1]*8+wave+2.5*n[0]+2.7*n[2])*cos(5*n[0]+2*n[2]);
      radius*=1+.086*rib+rand(-.095,.095);
      const vertex=n.map((a,i)=>a*radius*scale[i]);
      grid.set(key,vertex);
      return vertex;
    }
    function triangle(a,b,c){
      const n=unit(cross(diff(b,a),diff(c,a)));
      const tint=rand(.73,1.16);
      for(const p of [a,b,c])vertices.push(...p,...n,tint);
      faces.push({a,b,c,n,tint});
    }
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      function sample(u,v){
        const p=[0,0,0];p[axis]=sign*steps;
        p[(axis+1)%3]=sign*(u*2-steps);p[(axis+2)%3]=v*2-steps;
        return point(p);
      }
      for(let u=0;u<steps;u++)for(let v=0;v<steps;v++){
        const a=sample(u,v),b=sample(u+1,v),c=sample(u+1,v+1),d=sample(u,v+1);
        if(Math.random()<.5){triangle(a,b,c);triangle(a,c,d);}
        else{triangle(a,b,d);triangle(b,c,d);}
      }
    }
    return {vertices,faces};
  }
  function attitude(a,b,c){
    const x=[cos(a),sin(a),0],y=[-sin(a)*cos(b),cos(a)*cos(b),sin(b)],z=cross(x,y);
    return [...x.map((v,i)=>v*cos(c)-z[i]*sin(c)),...y,...z.map((v,i)=>v*cos(c)+x[i]*sin(c))];
  }

  const vertex=`
    attribute vec3 point,normal;
    attribute vec2 texcoord;
    varying vec2 tiles;
    attribute float tint;
    uniform mat3 basis;
    uniform vec3 center;
    uniform vec2 view;
    uniform float radius,focal;
    uniform bool stone;
    varying vec3 local,face,world;
    varying float shade;
    void main(){
      tiles=texcoord;local=point;face=normal;shade=tint;
      if(stone){
        world=center+basis*(point*radius);
        gl_Position=vec4(world.xy*2./view,-world.z*.54/focal,1.-world.z/focal);
      }else{
        world=vec3(point.xy*view*.5,0.);
        gl_Position=vec4(point.xy,0.,1.);
      }
    }`;
  const fragment=`
    precision highp float;
    uniform sampler2D grain,surface,backdrop,masonry;
    uniform vec4 orbit;
    uniform vec2 slope;
    uniform bool spire;
    varying vec2 tiles;
    uniform vec2 view,eye;
    uniform mat3 basis;
    uniform float focal,phase,time,opacity,charge,power,height;
    uniform bool stone;
    varying vec3 local,face,world;
    varying float shade;
    float bell(float x){return exp(-x*x);}
    vec3 noise(vec2 p){
      vec2 a=fract(p);a=a*a*(3.-2.*a);
      return texture2D(grain,(floor(p)+a+.5)/256.).rgb-.5;
    }
    vec2 cloud(vec2 p){
      vec2 sum=vec2(0.);
      float amp=.61;
      for(int i=0;i<5;i++){
        vec3 puffs=noise(p);
        sum+=amp*puffs.xy;
        p=mat2(1.72,1.19,-1.19,1.72)*p+puffs.yz*.85;
        amp*=.54;
      }
      return sum;
    }
    // Trace a tilted sheet of dust in world space. Its density depends on
    // the angle of incidence. The two halves straddle the sword in depth.
    vec4 debris(vec2 d){
      if(orbit.w<=0.)return vec4(0.);
      float r=orbit.x;
      vec2 q=(d-vec2(0.,orbit.y))/r;
      q.y-=q.x*slope.x;
      float tilt=max(.075,slope.y);
      q.y/=-tilt;
      vec2 sheet=q/(1.+clamp(q.y*r/focal,-.7,.77));
      float dist=length(sheet);
      if(dist<.38||dist>1.74)return vec4(0.);
      float angle=atan(sheet.y,sheet.x)-orbit.z;
      vec2 point=vec2(cos(angle),sin(angle));
      vec3 shear=noise(vec2(dist*21.-time*.65,dot(point,vec2(1.1,1.))*5.));
      vec3 spun=noise(point*15.+dist*5.)+.46*noise(point*43.+dist*11.)+.16*noise(point*131.);
      float spread=dist-1.+shear.z*.023+spun.x*.021;
      float line=bell(spread*9.4);
      float line2=bell((spread-.065)*11.);
      float strata=sin(81.*spread+spun.y*3.2+sin(angle*13.+time*2.));
      vec3 pebble=noise(point*560.+dist*124.);
      float dust=clamp(.54+.52*shear.y+.59*spun.z+.53*pebble.y,0.,1.);
      float ridge=bell((spread+.043+.012*spun.x)*176.)+.61*bell((spread-.066)*292.);
      float rays=bell((spread-.05)*3.58)*max(0.,spun.x+.29)*(.12+.84*max(0.,pebble.g));
      float glints=bell(spread*5.9)*smoothstep(.21,.52,pebble.r)*pow(max(.0,spun.y+.55),3.);
      float stream=pow(max(.0,cos(3.*angle+8.*spread+2.*time)),6.);
      float caustic=bell((spread-.031*spun.r)*85.)+.35*bell((spread+.083)*133.);
      float glow=rays+.52*ridge+(.46+.25*strata)*dust*line2+glints;
      glow+=line*(.13+.24*stream)+caustic*(.29+stream*1.3);
      float depth=smoothstep(-.64,.25,q.y+.053*spun.y);
      float mask=mix(smoothstep(.011,.06,abs(d.x)/height),1.,depth);
      float a=clamp((.31*line+.47*dust*line2+.15*ridge)*orbit.w*mask,0.,.84);
      vec3 color=vec3(.087,.071,.19)*a+vec3(.56,.48,.88)*glow*mask*orbit.w*(.77+.75*charge);
      color+=glow*glow*vec3(.21,.19,.14)*orbit.w;
      return vec4(color,a);
    }
    // Warp the neighbouring cards towards a vertical caustic. The central
    // sword behind the glass remains unwarped.
    vec4 lens(){
      vec2 d=world.xy-eye;
      vec2 p=d/height;
      float x=abs(p.x),y=p.y;
      vec2 u=vec2(d.x/(view.x*.5),d.y/(view.y*.5));
      float side=smoothstep(.05,.34,abs(u.x));
      float r=length(vec2(.81*u.x,u.y));
      float pull=power*(.81+.13*sin(time*1.63+phase)+.14*charge);
      float tide=side*pull*bell(r*1.12);
      float curve=sign(u.x)*pow(abs(u.x)+.01,.52);
      float b=y-.19+.58*exp(-x*3.9);
      vec2 uv=vec2(.5)+world.xy/view*vec2(1.,-1.);
      vec2 warped=uv+tide*vec2(curve*.237,-.30*bell(b*2.54)+.19*y);
      vec2 focus=(d-vec2(0.,orbit.y))*.95/orbit.x;
      vec2 pullDir=normalize(focus+.0001);
      float ripple=bell((length(focus)-.95)*5.1);
      vec2 shear=pullDir*orbit.w*(.036*ripple+.009*charge)*vec2(1.,-1.);
      warped+=shear*side;
      vec4 bent=texture2D(backdrop,clamp(warped,0.,1.));
      bent.r=mix(bent.r,texture2D(backdrop,clamp(warped+.11*shear,0.,1.)).r,orbit.w);
      bent.b=mix(bent.b,texture2D(backdrop,clamp(warped-.11*shear,0.,1.)).b,orbit.w);
      float weight=side*power*smoothstep(.02,.22,1.-r*.87);
      float alpha=bent.a*weight*.79;
      vec3 color=bent.rgb*alpha;
      vec2 pos=vec2(u.x*3.7,(b+u.y*.19)*2.91+time*.24);
      vec2 swirl=cloud(pos+phase);
      vec2 detail=cloud(vec2(u.x*8.,b*12.+time*.45)+.9*swirl+phase);
      float streak=bell((swirl.y+detail.x*.27)*14.)*.28;
      float mist=smoothstep(-.31,.48,swirl.x+.66*detail.y+.09);
      float haze=power*side*(.26+.19*mist+.54*streak)*(.55+.45*bell(b*2.));
      vec3 vapor=mix(vec3(.05,.039,.098),vec3(.62,.57,.75),mist*.83+streak);
      color=mix(color,vapor,haze);
      alpha+=haze*(1.-alpha);
      float beacon=.17+.06*sin(time*2.);
      float edge=bell((x-.025)*88.)*smoothstep(-.392,-.24,y)*(1.-smoothstep(.141,.231,y));
      float flare=bell((y+.32)*7.)*bell(x*2.29);
      float aura=bell((x-.059)*7.71)*bell(y*2.1);
      float jet=bell((b+.02)*16.)*(.21+.76*mist)*side;
      color+=vec3(.58,.48,.99)*power*(edge*.53+.39*flare+beacon*aura+.26*jet+mist*.13*side)*(.79+charge*.73);
      // Air and dust are compressed along a shell when the crown breaks.
      float fall=time-8.233;
      vec2 radial=vec2(d.x,d.y+.325*height)/min(view.x,view.y);
      float compression=length(radial*vec2(1.,2.8))+.049*swirl.x+.015*detail.y;
      float wave=(compression-.039-max(fall,.0)*1.36);
      float pressure=bell(wave*17.)+.53*bell((wave+.13)*25.);
      float flash=smoothstep(.0,.108,fall)*(1.-smoothstep(.03,.97,fall));
      color+=vec3(.63,.56,.91)*pressure*flash*(.63+.67*mist+streak);
      vec4 ring=debris(d);
      return vec4(color,alpha)*(1.-ring.a)+ring;
    }
    vec4 pinnacle(){
      vec3 ore=texture2D(masonry,tiles).rgb;
      vec3 N=normalize(basis*face);
      vec3 V=normalize(vec3(0.,0.,focal)-world);
      vec3 L=normalize(vec3(eye.x,eye.y+orbit.y,.0)-world);
      vec3 skylight=normalize(vec3(.73,.81,.13));
      float lit=max(.0,dot(N,skylight));
      float occlusion=.26+smoothstep(.013,.35,ore.g)*.74;

      float rim=pow(1.-clamp(dot(V,N),0.,1.),3.);
      float glint=pow(max(.0,dot(reflect(-V,N),L)),19.);
      float glow=.63+.51*charge;
      float faceLight=max(.0,dot(N,normalize(vec3(-.28,.43,.91))));
      vec3 color=ore*vec3(.96,.89,.89)*(.56+1.29*lit+.29*N.y+1.21*faceLight);
      color+=ore*ore*vec3(.54,.46,.38);
      vec3 lava=vec3(.42,.31,.89);
      color+=glow*lava*occlusion*(.72*max(.0,dot(N,L))+.34*rim+.62*glint);
      color+=rim*occlusion*lit*vec3(.74,.67,.56);
      float flash=bell((time-8.2+.34*local.y)*5.8);
      float band=bell((local.y+.54)*3.9)*(.39+max(.0,dot(N,L)));
      float seam=bell((noise(local.xy*8.1+phase).x+.21*noise(local.xz*52.).r)*14.);
      color+=glow*lava*(.69*band*seam+.22*flash+.12*band);
      float behind=1.-smoothstep(-.13,.06,world.z/orbit.x);
      float cut=abs(world.x-eye.x)/height;
      float shield=smoothstep(.018,.059,cut);
      float a=opacity*shield;
      if(a<.015)discard;
      color=mix(color,vec3(.31,.27,.42),.32*behind);
      return vec4(color*a,a);
    }
    // Triplanar grain from the broken plinth follows the stone, so facets
    // keep their veins and specular flecks even while tumbling.
    vec4 block(){
      vec3 p=local*.38+phase;
      vec3 w=pow(abs(face),vec3(3.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 ore=texture2D(surface,p.yz).rgb*w.x+texture2D(surface,p.xz).rgb*w.y+texture2D(surface,p.xy).rgb*w.z;
      vec3 grit=noise((local.xy+local.z*.61)*29.+phase);
      vec3 seam=noise(vec2(local.x+local.z*.32,local.y+.28*local.x)*vec2(4.,32.)+phase);
      float cut=smoothstep(-.28,.13,seam.x+.34*grit.g);
      vec3 N=normalize(basis*(face+grit*.55+seam*.31));
      vec3 V=normalize(vec3(0.,0.,focal)-world);
      vec3 L=normalize(vec3(eye.x,eye.y+height*(.13+.36*sin(time*1.23)),height*.22)-world);
      vec3 sun=normalize(vec3(.42,.87,.31));
      float ambient=.11+.18*N.y+.12*cut;
      float noon=max(0.,dot(sun,N));
      float bounce=max(0.,dot(L,N));
      float polish=pow(max(0.,dot(reflect(-V,N),sun)),21.);
      float lustre=pow(max(0.,dot(reflect(-V,N),L)),19.);
      float rim=pow(1.-clamp(dot(V,N),0.,1.),3.);
      float grainLight=clamp(ore.r*1.68+.074+.12*grit.z,0.,1.15);
      vec3 color=vec3(.036,.028,.04);
      color+=vec3(.95,.84,.76)*(ambient+noon*.91+polish*2.)*grainLight*shade;
      color+=vec3(.67,.60,.99)*(bounce*.63+lustre*1.97+rim*.4)*(.26+grainLight)*(.61+.48*charge);
      color+=rim*vec3(.35,.32,.39)*noon;
      color=mix(color,vec3(.25,.215,.29),clamp(-world.z/focal,0.,.37));
      color=clamp(color,vec3(.017,.013,.029),vec3(1.));
      float visibility=opacity*smoothstep(.01,.044,abs(world.x-eye.x)/height);
      if(visibility<.016)discard;
      return vec4(color*visibility,visibility);
    }
    void main(){
      if(stone)gl_FragColor=spire?pinnacle():block();else gl_FragColor=lens();
    }`;

  const prepare=armoryPipeline(gravity,[[vertex,fragment]]);
  function renderer(){
    const state=prepare();
    if(!state)return;
    gl=state.gl;
    const [program]=state.programs;
    gl.useProgram(program);
    const data=[-1,-1,0,0,0,1,1, 3,-1,0,0,0,1,1, -1,3,0,0,0,1,1];
    for(const m of meshes){
      m.start=data.length/7;
      for(const v of m.vertices)data.push(v);
    }
    const rock=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,rock);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    for(const [name,size,offset] of [['point',3,0],['normal',3,12],['tint',1,24]]){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,28,offset);
    }
    for(const [i,key] of ['grain','surface','backdrop'].entries()){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,i===1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      if(i===2){
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      }else if(i===0){
        const data=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
      }
      gl.uniform1i(gl.getUniformLocation(program,key),i);
    }
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const attributes=Object.fromEntries(['point','normal','texcoord','tint'].map(k=>[k,gl.getAttribLocation(program,k)]));
    gl.uniform1i(gl.getUniformLocation(program,'masonry'),3);
    return {rock,attributes,...Object.fromEntries(['spire','slope','orbit','stone','center','radius','focal','view','phase','eye','height','time','charge','opacity','power','basis']
      .map(key=>[key,gl.getUniformLocation(program,key)]))};
  }

  function textures(){
    const {img,w,h}=scene;
    scene.still=false;
    if(!plinth)plinth=document.createElement('canvas');
    const g=plinth.getContext('2d');
    const loaded=el=>el.naturalWidth&&location.protocol!=='file:'&&new URL(el.src,document.baseURI).origin===location.origin;
    plinth.width=plinth.height=256;
    g.fillStyle='#24222c';g.fillRect(0,0,256,256);
    if(loaded(img))g.drawImage(img,img.naturalWidth*.012,img.naturalHeight*.825,
      img.naturalWidth*.365,img.naturalHeight*.174,0,0,256,256);
    if(!shader){
      pattern=ctx.createPattern(plinth,'repeat');
      return;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,plinth);
    gl.generateMipmap(gl.TEXTURE_2D);
    const c=document.createElement('canvas'),background=c.getContext('2d');
    const scale=min(1,910/max(w,h));
    c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);
    background.setTransform(c.width/w,0,0,c.height/h,0,0);
    const cards=Array.from(document.querySelectorAll('.weapon-card:not([hidden]) img'));
    cards.sort((a,b)=>Number(a.parentElement.style.zIndex)-Number(b.parentElement.style.zIndex));
    for(const card of cards){
      if(!loaded(card))continue;
      const r=card.getBoundingClientRect();
      background.globalAlpha=card===img?1:.38;
      background.drawImage(card,r.left,r.top,r.width,r.height);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  }

  function summon(){
    const target=shader;
    if(!target||target.mesh||target.loading||location.protocol==='file:')return;
    target.loading=true;
    loadArmoryRelic(gl,'gravity-spire',3,()=>shader===target).then(mesh=>{
      if(!mesh||shader!==target)return;
      target.mesh=mesh;
      if(scene){scene.arrival=performance.now();scene.still=false;}
    }).catch(()=>{}).finally(()=>{target.loading=false;});
  }

  function relics(w){
    const n=(w<620?9:13);
    return Array.from({length:n},(_,i)=>({
      phase:i/n*tau,axis:rand(0,tau),height:rand(.88,1.07)*(i%2?.68:1),
      spin:rand(-2.7,2.7),sway:rand(.12,.51),edge:rand(-.2,.24),
      rise:rand(1.16,2.51),delay:rand(0,.55),angle:rand(-1.1,1.1)
    }));
  }

  function coronation(t){
    const {w,h,H,seed,hand}=scene;
    const small=w<h*.83;
    const lift=smooth((t-1.27)/3.72);
    const hold=smooth((t-5.76)/2.48);
    const snap=smooth((t-8.03)/.33);
    const fall=max(0,t-8.22);
    const orbit=min(.349*w,.474*h);
    const radius=orbit*(1.13-.19*lift+.048*sin(t*1.6+seed)-.246*hold+.34*snap+.15*fall);
    const y=H*(-.39+.55*lift-.127*hold)-h*.86*fall*fall;
    const roll=(.104+.068*cos(t*1.62+seed))*hand;
    const tilt=(small?.44:.29)+.143*cos(t*.87+seed);
    const rad=hand*(.48*t+.89*lift+2.9*hold+.4*fall)+seed;
    const power=smooth((t-1.13)/2.56)*smooth((9.45-t)/1.03);
    return {y,radius,roll,tilt,rad,power};
  }

  function crown(t){
    if(!shader.mesh)return;
    const {w,h,H,cx,cy,towers,ring,hand,focal}=scene;
    const {radius,rad,roll,tilt}=ring;
    const {attributes:a,mesh}=shader;
    const ready=scene.arrival&&!reduce.matches?smooth((performance.now()-scene.arrival)/590):1;
    gl.uniform1i(shader.spire,1);
    gl.disableVertexAttribArray(a.tint);
    mesh.bind(a.point,a.texcoord,a.normal);
    for(const s of towers){
      if(t<s.rise||t>9.96)continue;
      const lift=smooth((t-s.rise)/(4.91-s.rise));
      const drop=max(0,t-8.23-s.delay);
      const speed=t-s.rise;
      const phase=s.phase+rad+s.angle*(1.-lift)+drop*s.spin*.4;
      const orbit=radius*(1.+s.edge*(1.-lift)+.016*sin(t*2.56+s.axis)+.29*drop);
      const x=cos(phase)*orbit,z=sin(phase)*orbit;
      const height=s.height*min(w*.211,h*.135)*(1.-.169*smooth((t-6.)/2.2));
      const zoom=1.-z/focal;
      const y=roll*x-tilt*z+.72*height+.013*h*sin(phase*3.+t*1.7)
        +(mix(-.69*h,H*.16,lift)-H*.127*smooth((t-5.76)/2.48))*zoom-.94*h*drop*drop;
      const side=cos(phase);
      const bend=-side*(.34+.14*s.sway)+roll+s.spin*(1.-lift)+s.spin*drop*1.73;
      const nod=sin(phase)*.52+s.angle*(1.-lift)-drop*hand;
      const spin=s.axis+t*.49+.32*phase+s.spin*drop;
      const basis=attitude(bend,nod,spin);
      const center=[(cx-w*.5)*zoom+x,(h*.5-cy)*zoom+y,z];
      gl.uniform3fv(shader.center,center);
      gl.uniformMatrix3fv(shader.basis,false,basis);
      gl.uniform1f(shader.radius,height);
      gl.uniform1f(shader.phase,s.axis);
      gl.uniform1f(shader.opacity,smooth(speed/.68)*smooth((9.93-t)/.59)*ready);
      mesh.draw();
    }
    gl.disableVertexAttribArray(a.texcoord);
    gl.bindBuffer(gl.ARRAY_BUFFER,shader.rock);
    gl.enableVertexAttribArray(a.tint);
    gl.vertexAttribPointer(a.point,3,gl.FLOAT,false,28,0);
    gl.vertexAttribPointer(a.normal,3,gl.FLOAT,false,28,12);
    gl.vertexAttribPointer(a.tint,1,gl.FLOAT,false,28,24);
    gl.uniform1i(shader.spire,0);
  }

  function fragments(w,h){
    const small=w<650,count=small?69:110,hero=small?7:11,stagger=rand(0,1);
    const short=min(w,h);
    return Array.from({length:count},(_,i)=>{
      const near=i<hero,mid=i<count*.46,side=i%2?-1:1,low=!shader||!mid;
      const depth=near?rand(.08,.26):mid?rand(-.12,.135):rand(-.4,-.08);
      const radius=short*(near?rand(.028,.061):mid?rand(.009,.022):rand(.003,.01));
      const band=(Math.floor(i/2)+stagger+side*.5+2)%2;
      return {
        mesh:meshes[low?i%6:6+i%5],radius,side,depth,
        dstX:side*(near?rand(.25,.34)+(band>1 ? .136 : 0):rand(.072,.49))*w,
        dstY:h*(near?(.08+(Math.floor(i/2)+rand(-.19,.23))*1.65/hero):rand(.057,.91)),
        birth:near?rand(.04,1.67):rand(.12,3.19),lift:rand(2.32,4.36),
        base:near?rand(.49,1.39):rand(.12,1.12),speed:rand(.4,1.13),
        spin:rand(-1,1),a:rand(0,tau),b:rand(0,tau),c:rand(0,tau),
        force:rand(.16,.49),release:rand(8.21,9.24)
      };
    });
  }

  // Release all the stones at the same acceleration, with the nearer
  // fragments falling past the viewer faster through perspective.
  function position(stone,t){
    const {w,h,H,cx,cy,focal}=scene;
    const {dstX,dstY,birth,base,depth,speed,spin,a,b,c,side}=stone;
    const u=max(0,t-birth),lift=1-pow(1-clamp(u/stone.lift),2.25);
    const drop=max(0,t-stone.release),squeeze=smooth((t-5.7)/2.64)*stone.force;
    const hover=sin(u*speed+a)*.032+cos(u*.65+b)*.019;
    const z=(depth+.041*sin(u*.75+b)-.071*squeeze+.027*drop)*focal;
    const zoom=1/(1-z/focal);
    const tide=scene.hand*smooth((t-1.1)/2.8)*smooth((9.2-t)/.95);
    const x=cx+dstX*(mix(base,1,lift)-squeeze+.09*drop)+side*w*.029*sin(c+u*.97)
      +w*.057*tide*sin(1.73*t+b);
    const bed=base<.31?cy+.315*H:1.12*h;
    const y=mix(bed,dstY,lift)+h*hover+H*.21*squeeze+.476*h*drop*drop*zoom+.074*h*tide*cos(1.51*t+b);
    const spinTime=u*.20+lift*1.78+.39*drop;
    stone.matrix=attitude(a+spinTime*spin,b+.65*spinTime*speed,c+.6*spinTime*spin);
    // Heavy foreground pieces bank around the spires during the orbit.
    const range=scene.ring;
    const lane=bell((y-(cy-range.y+range.tilt*range.radius))/(.169*h));
    stone.alpha=smooth(u/.62)*(1.-.46*range.power*lane);
    stone.center=[(x-w*.5)/zoom,(h*.5-y)/zoom,z];
    stone.y=y;stone.x=x;
  }

  function drawGL(t,stones){
    const {w,h,cx,cy,focal,H,power,charge,seed}=scene;
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(shader.view,w,h);gl.uniform2f(shader.eye,cx-w*.5,h*.5-cy);
    gl.uniform1f(shader.height,H);gl.uniform1f(shader.focal,focal);
    gl.uniform1f(shader.power,power);gl.uniform1f(shader.charge,charge);
    gl.uniform1f(shader.time,t);gl.uniform1f(shader.phase,seed);
    const {radius,y,rad,power:amount,roll,tilt}=scene.ring;
    gl.uniform4f(shader.orbit,radius,y,rad,amount);gl.uniform2f(shader.slope,roll,tilt);
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.uniform1i(shader.stone,0);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
    gl.uniform1i(shader.stone,1);
    for(const s of stones){
      gl.uniformMatrix3fv(shader.basis,false,s.matrix);
      gl.uniform3fv(shader.center,s.center);gl.uniform1f(shader.phase,s.b);
      gl.uniform1f(shader.radius,s.radius);gl.uniform1f(shader.opacity,s.alpha);
      gl.drawArrays(gl.TRIANGLES,s.mesh.start,s.mesh.vertices.length/7);
    }
    crown(t);
  }

  function projected(s){
    const {w,h,focal,cx,cy}=scene;
    const {matrix:m,center,radius,alpha}=s;
    const rotate=([x,y,z])=>[0,1,2].map(i=>m[i]*x+m[i+3]*y+m[i+6]*z);
    const project=p=>{
      const [x,y,z]=rotate(p).map((v,i)=>center[i]+v*radius);
      return [w*.5+x/(1-z/focal),h*.5-y/(1-z/focal)];
    };
    const light=unit([cx-s.x,s.y-cy,h*.17]);
    const textured=pattern?.setTransform&&radius>10;
    if(textured){
      pattern.setTransform(new DOMMatrix().translate(s.x,s.y).rotate(Math.atan2(m[1],m[0])*180/PI)
        .scale(radius/83).translate(-128,-128));
    }
    ctx.globalAlpha=alpha;ctx.lineWidth=.55;ctx.lineJoin='round';
    for(const {a,b,c,n,tint} of s.mesh.faces){
      const N=rotate(n);
      if(dot(N,[-center[0],-center[1],focal-center[2]])<=0)continue;
      const key=max(0,dot(N,[.42,.87,.32]));
      const fill=max(0,dot(N,light));
      const value=(14+key*94+fill*46+pow(key,11)*66)*tint;
      ctx.fillStyle=ctx.strokeStyle='rgb('+value+','+value*.93+','+(value+13+fill*52)+')';
      ctx.beginPath();ctx.moveTo(...project(a));ctx.lineTo(...project(b));ctx.lineTo(...project(c));
      ctx.closePath();ctx.fill();ctx.stroke();
      if(textured){
        ctx.globalAlpha=alpha*.59;
        ctx.fillStyle=pattern;ctx.fill();
        ctx.globalAlpha=alpha;
      }
    }
  }

  function glow(x,y,width,height,alpha,rgb){
    ctx.save();ctx.translate(x,y);ctx.scale(width,height);
    const grd=ctx.createRadialGradient(0,0,0,0,0,1);
    grd.addColorStop(0,'rgba('+rgb+',1)');grd.addColorStop(.28,'rgba('+rgb+',.39)');
    grd.addColorStop(1,'rgba('+rgb+',0)');
    ctx.globalAlpha=clamp(alpha);ctx.fillStyle=grd;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }

  function currents(w,h){
    return Array.from({length:w<650?10:17},(_,i)=>({
      origin:rand(.36,.65)*w,side:i%2?1:-1,from:rand(.02,.83)*h,to:rand(-.27,.33),
      phase:rand(0,tau),delay:rand(0,2.4),period:rand(3.8,6.9),curl:rand(-.12,.17)*h,
      grit:Array.from({length:w<650?24:34},()=>({
        offset:Math.random(),size:rand(.31,1.5),dy:rand(-.09,.09)*h,dx:rand(-.024,.024)*w
      }))
    }));
  }
  // The diffuse trails and the grains bending along them share a field.
  function stream(s,t){
    const {cx,cy,H,charge,power}=scene;
    const u=(t-s.delay)/s.period;
    if(u<0)return;
    const endY=cy+H*(s.to+sin(t*.68+s.phase)*.029);
    const endX=cx+s.side*H*.027;
    const drift=s.curl+.042*H*sin(t*.73+s.phase);
    const point=v=>[endX+s.side*s.origin*(1-v*v),mix(s.from,endY,v**4)+drift*sin(v*PI)];
    const tail=clamp(u*2.3);
    const brightness=power*(.45+.34*charge+.21*sin(s.phase+t*1.49));
    ctx.beginPath();ctx.moveTo(...point(0));
    for(let i=1;i<=46;i++)ctx.lineTo(...point(tail*i/46));
    const grad=ctx.createLinearGradient(...point(0),...point(1));
    grad.addColorStop(0,'#b1a4f000');grad.addColorStop(.53,'#e2dcff88');grad.addColorStop(1,'#f6eeff');
    ctx.strokeStyle=grad;
    ctx.globalAlpha=brightness*.099;ctx.lineWidth=4.7;ctx.stroke();
    ctx.globalAlpha=brightness*.32;ctx.lineWidth=.71;ctx.stroke();
    ctx.strokeStyle='#e5deff';
    for(const p of s.grit){
      const v=(u+p.offset)%1;if(v>tail)continue;
      const dx=p.dx*(1-v),dy=p.dy*(1-v*.86);
      const [x,y]=point(v),[x0,y0]=point(v-.008);
      ctx.globalAlpha=clamp(brightness*sin(v*PI)*(.74+.26*cos(t*5+p.dy)));
      ctx.lineWidth=p.size;
      ctx.beginPath();ctx.moveTo(x+dx,y+dy);ctx.lineTo(x0+dx,y0+dy);ctx.stroke();
    }
  }

  // Stone chips collect into the crown band. When the pull reverses, each
  // shard follows a tangent before gravity takes over and it hits the ground.
  function rubble(w){
    const n=w<650?58:86;
    return Array.from({length:n},(_,i)=>({
      mesh:meshes[i%6],angular:tau*(i+Math.random())/n,spin:rand(-2.9,3.4),
      jitter:rand(-.036,.054),girth:rand(-.075,.036),mass:rand(.004,.019),
      b:rand(0,tau),birth:rand(.5,2.8),release:rand(8.21,8.62),kick:rand(.09,.38)
    }));
  }
  function orbitDebris(t,visible){
    const {cx,cy,w,h,focal,ring,belt}=scene;
    for(const s of belt){
      const age=t-s.birth;
      if(age<0)continue;
      const rise=1-smooth(age/(4.85-s.birth)),free=max(0,t-s.release);
      const theta=s.angular+ring.rad+rise*s.spin;
      const r=ring.radius*(1+s.girth+.27*rise+.56*free*s.kick);
      const x=r*cos(theta),z=r*sin(theta);
      const y=ring.y*(1-z/focal)-ring.tilt*z+ring.roll*x+s.jitter*r+.028*r*sin(theta*3.+age)
        -rise*h*(.31+.24*sin(s.b))+free*h*s.kick;
      const zoom=1-z/focal;
      s.x=cx+x/zoom;s.y=cy-y/zoom;
      const dx=s.x-cx;
      s.radius=min(w,h)*s.mass*(.86+.14*rise);
      if(s.y>h+3*s.radius||s.y< -3*s.radius)continue;
      s.center=[x+(cx-w*.5)*zoom,y+(h*.5-cy)*zoom,z];
      s.alpha=smooth(age/.91)*smooth((10.1-t)/1.22)*smooth((Math.abs(dx)-scene.H*.021)/(scene.H*.046));
      s.matrix=attitude(s.spin+t,theta+t*s.kick,age*s.spin);
      if(s.alpha>.01)visible.push(s);
    }
  }
  function aftershock(t){
    const {cx,cy,H,w,h,quakes}=scene;
    const short=min(w,h);
    for(const q of quakes){
      const time=t-q.t;
      if(time<=0||time>1.84)continue;
      const x=cx+w*q.x,y=cy+H*.338+(h-cy-H*.338)*q.y;
      const brightness=smooth(time/.09)*smooth((1.72-time)/1.67);
      glow(x,y,short*.49,short*.063,brightness*.48,'186,160,255');
      for(const p of q.spray){
        const k=time-p.delay;
        if(k<0)continue;
        const dx=short*p.v*k,high=short*(p.lift*k-.43*k*k);
        const px=x+dx,py=y-high+dx*.1;
        if(p.smoke){
          const density=brightness*smooth(k/.24)*smooth((1.62-k)/1.47);
          const size=short*(.025+.094*k)*p.r;
          ctx.globalAlpha=.119*density;
          ctx.drawImage(scene.haze,px-size,y-size*(.94+k*.78)+p.lift*size,size*2,size*1.81);
        }else if(high>.0){
          ctx.globalAlpha=brightness*smooth(high/(short*.045));
          ctx.fillStyle=p.bright?'#ebe4ff':'#17131f';
          ctx.beginPath();
          ctx.ellipse(px,py,p.r*1.57,p.r*.82,p.lift+8*k,0,tau);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha=1;
  }
  function collapse(hand){
    return [8.71,9.32,9.72,10.04,10.45,10.87].map((t,i)=>({
      t,x:i?hand*(i%2?1:-1)*rand(.14,.41):0,y:i?rand(.07,.83):0,
      spray:Array.from({length:114},(_,j)=>({
        v:rand(-.49,.49),lift:rand(.064,.432),delay:rand(0,.27),
        r:rand(.35,1.91),smoke:j<45,bright:Math.random()<.35
      }))
    }));
  }

  function render(t){
    const {w,h,img,stones,streams}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const H=rect.height,cx=rect.left+.5*rect.width,cy=rect.top+.51*H;
    const power=smooth(t/2.33)*smooth((11.72-t)/3.07);
    const charge=.57*bell((t-2.05)/.46)+.77*bell((t-4.97)/.57)+bell((t-8.25)/.37);
    Object.assign(scene,{cx,cy,H,power,charge});
    scene.ring=coronation(t);
    ctx.clearRect(0,0,w,h);
    const visible=[];
    for(const s of stones){
      if(t<s.birth)continue;
      position(s,t);
      if(s.y<h+3*s.radius&&s.y>-3*s.radius)visible.push(s);
    }
    orbitDebris(t,visible);
    visible.sort((a,b)=>a.center[2]-b.center[2]);
    if(shader)drawGL(t,visible);
    else{
      ctx.globalAlpha=power*.34;ctx.fillStyle='#493963';ctx.fillRect(0,0,w,h);
      glow(cx,cy,w*.62,h*.74,power*.42,'179,157,233');
      for(const s of visible)projected(s);
    }
    ctx.globalAlpha=1;
    aftershock(t);
    ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const s of streams)stream(s,t);
    const burst=power*(.24+charge*.42);
    const tip=cy+.331*H,gem=cy-.292*H;
    glow(cx,tip,H*.398,H*.029,burst,'191,161,255');
    glow(cx,tip,H*.105,H*.116,burst,'245,238,255');
    glow(cx,gem,H*.142,H*.108,burst,'169,140,255');
    glow(cx,gem,H*.23,H*.009,burst,'222,199,255');
    for(const sign of [-1,1])glow(cx+sign*H*.023,cy,H*.019,H*.366,burst,'197,176,255');
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);scene=null;
    screen.classList.remove('is-active');
    gravity.width=gravity.height=dust.width=dust.height=1;
  }
  function draw(now){
    if(!scene)return;
    const t=Math.max(0,(now-scene.start)/1000);
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.96);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.5)*smooth((2.2-t)/.72));
    }else{
      screen.style.opacity=String(smooth(t/.27)*smooth((12-t)/1.48));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/gravity.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,scale=min(devicePixelRatio||1,2,sqrt(1550000/(w*h)));
    dust.width=Math.round(w*scale);dust.height=Math.round(h*scale);
    ctx.setTransform(dust.width/w,0,0,dust.height/h,0,0);
    if(!meshes)meshes=Array.from({length:11},(_,i)=>basalt(i<6?2:6));
    if(!shader)shader=renderer();
    scene={w,h,img,seed:rand(1,53),focal:max(w,h)*1.32,
      stones:fragments(w,h),streams:currents(w,h),hand:Math.random()<.5?1:-1,towers:relics(w),last:0};
    if(shader){
      const r=min(1.85,sqrt(1720000/(w*h)));
      gravity.width=Math.round(w*r);gravity.height=Math.round(h*r);
      gl.viewport(0,0,gravity.width,gravity.height);
    }
    textures();
    if(!img.naturalWidth){
      const pending=scene;
      img.decode().then(()=>{if(scene===pending)textures();}).catch(()=>{});
    }
    scene.belt=rubble(w);
    scene.quakes=collapse(scene.hand);
    const haze=scene.haze=document.createElement('canvas');haze.width=haze.height=96;
    const pen=haze.getContext('2d'),grad=pen.createRadialGradient(48,48,0,48,48,48);
    grad.addColorStop(0,'#e2d9fa');grad.addColorStop(.46,'#b1aaca85');grad.addColorStop(1,'#bbaace00');
    pen.fillStyle=grad;pen.fillRect(0,0,96,96);
    summon();
    scene.start=performance.now();
    if(event.detail&&!reduce.matches){
      const side=scene.hand*rand(.2,.31);
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.7,-side*.65],[2.05,side*.42],[3.47,side],[4.97,0],[6.12,-side],
        [7.31,side],[8.25,0],[8.74,-side*.87],[9.73,side],[10.45,-side*.69],[10.93,side*.39],[11.88,0]];
    }
    screen.style.opacity='0';screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  gravity.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();shader=null;});
  gravity.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:gravity',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  reduce.addEventListener('change',stop);
})();
