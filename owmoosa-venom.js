(() => {
  'use strict';
  const screen=document.createElement('div');
  const liquid=document.createElement('canvas'), motes=document.createElement('canvas');
  screen.className='venom-screen';
  screen.dataset.effect='venom';
  screen.setAttribute('aria-hidden','true');
  screen.append(liquid,motes);
  document.body.append(screen);
  const ctx=motes.getContext('2d'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {min,max,sin,cos,exp,sqrt,PI}=Math;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const clamp=x=>min(1,max(0,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=x=>exp(-x*x);
  const film=new Image();
  let scene,gl,shader,frame;

  const vertex=`
    attribute vec2 corner;
    uniform vec2 view;
    uniform vec4 bounds;
    varying vec2 uv, screenUV;
    void main(){
      uv=corner;
      screenUV=(bounds.xy+corner*bounds.zw)/view;
      gl_Position=vec4(screenUV*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv,screenUV;
    uniform sampler2D lattice,glass,sky;
    uniform vec2 view,seed;
    uniform vec3 blade;
    uniform vec4 bounds,drop;
    uniform float time,flip;
    uniform bool bead;
    float sq(float x){return x*x;}
    float bell(float x){return exp(-x*x);}
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    // Each band is advected by the curls above it. Two moving layers
    // enclose the brighter ribbon of vapour rising from the metal.
    vec2 eddy(vec2 p,float t){
      p.y+=t;
      vec3 a=n(p*.71+t*.08);
      p+=a.gb*.92;
      vec3 b=n(p*1.67+vec2(t*.126,-t*.23));
      p+=b.rg*.63;
      vec3 c=n(p*3.59+vec2(-t*.17,t*.21));
      p+=c.gb*.212;
      vec3 d=n(p*7.64+t*.38);
      p+=d.gr*.098;
      vec3 e=n(p*15.41+d.gb*.32);
      vec3 f=n(p*33.9+e.br*.39);
      return .52*a.rg+.31*b.rg+.165*c.gb+.09*d.gr+.056*e.gb+.031*f.rg;
    }
    vec4 vapour(){
      vec2 edge=min(uv,1.-uv);
      vec2 p=uv*view/min(view.x,view.y);
      vec2 b=(uv*view-blade.xy)/blade.z;
      float h=.83-b.y;
      float r=abs(b.x);
      float side=1.-smoothstep(.0,.36,edge.x);
      float skirt=bell((1.-uv.y)*3.16)*(.24+.79*side);
      float age=time-1.36*(1.-uv.y)-.86*edge.x;
      float wake=smoothstep(.05,2.61,age)*(1.-smoothstep(8.19,11.72,time));
      float cloud=side*.72+skirt;
      float heat=smoothstep(.0,.61,time)*(1.-smoothstep(9.61,11.63,time));
      float charge=heat*smoothstep(-.05,.33,time-.98*b.y);
      float point=bell(r*5.28)*bell(h*13.);
      float steel=bell((r-.026)*55.)*smoothstep(.202,.35,b.y)*(1.-smoothstep(.78,.89,b.y));
      float root=bell(h*4.54)*bell(r*3.64);
      float trail=exp(-r*7.41)*bell((h-.306)*2.31);
      float plume=(.46*trail+.75*root+.3*point)*smoothstep(.01,.061,r+.038*bell(h*10.));
      float pulse=.83+.12*sin(time*3.27)+.05*cos(time*7.28+seed.x);
      float density=cloud*wake*.83+plume*charge;
      vec3 glow=vec3(.23,.73,.037)*pulse*charge*(.43*steel+.104*trail+.49*point);
      vec4 gas=vec4(0.);
      if(density>.016){
        vec2 far=eddy(p*vec2(6.4,4.83)+seed,time*.85);
        vec2 near=eddy(p*vec2(10.7,7.63)+seed.yx+.95*far,time*1.41);
        float m=far.r*.87+near.g*.46;
        float ridge=bell((near.r-.04+.37*far.g)*11.)*.46+bell((m-.09)*22.)*.31;
        float filled=smoothstep(-.31,.27,m+.11);
        float lit=smoothstep(-.16,.27,far.g+near.r*.46);
        float back=.55+.35*sin(seed.y+p.x*5.8+time*.51);
        float a=clamp(density*(.27+filled*.71+ridge*.41),0.,.93);
        vec3 vapor=mix(vec3(.008,.057,.019),vec3(.45,.83,.167),(.18+.66*lit)*filled);
        vapor+=vec3(.32,.51,.165)*ridge*filled;
        vapor*=.65+back*.61+root*.29;
        gas=vec4(vapor*a,a);
        glow+=vec3(.07,.21,.037)*density*(.58+back*.25);
      }
      gas.rgb+=glow;
      gas.a=max(gas.a,glow.g*.41);
      float caption=bell((b.y-.96)*14.)*bell(r*3.56);
      return gas*(1.-.91*caption);
    }
    vec4 meniscus(){
      float x=mix(uv.x,1.-uv.x,flip);
      float y=uv.y;
      float edge=min(x,1.-x);
      // Keep the macro lens texture proportionate in portrait view.
      float k=clamp(1.5*view.y/view.x,.89,1.73);
      float scale=mix(k,1.,smoothstep(.08,.39,edge));
      float yy=y*scale;
      float age=time-.65-1.41*edge-.37*cos(x*11.+seed.x);
      float flow=yy*(5.26+.42*sin(seed.y+x*26.));
      float arrival=age-flow;
      float live=smoothstep(-.06,.25,arrival)*(1.-smoothstep(8.65,11.76,time-yy));
      if(live<.001||yy>=1.)return vec4(0.);
      vec2 st=vec2(x,yy);
      vec2 grad=n(st*vec2(84.,42.)-vec2(0.,time*.96)).rg;
      vec4 wet=texture2D(glass,st);
      if(wet.a<.012)return vec4(0.);
      float glint=bell((arrival-.21)*6.)+.44*bell((time-4.-flow*.72)*3.1);
      float l=dot(wet.rgb,vec3(.26,.61,.13));
      float spec=smoothstep(.74,.99,l);
      vec3 color=wet.rgb*vec3(.62,1.14,.71)+vec3(.02,.12,.025)*l;
      color+=vec3(.74,.74,.63)*spec+vec3(.40,.72,.08)*glint*l;
      color+=vec3(.12,.25,.05)*grad.r*l;
      float a=wet.a*live;
      return vec4(min(color,1.)*a,a);
    }

    // A pendant bead draws out a narrow filament before breaking away.
    // The cross section also drives the normals for refraction and glints.
    float radius(float y,float stretch){
      float cap=sqrt(max(0.,1.-sq(y)));
      float neck=.17*exp(-.28*abs(y+1.))+.20*bell((y+1.)*1.89);
      float join=cap+.29*bell((y+.89)*4.6);
      return mix(cap,mix(join,neck,1.-smoothstep(-1.14,-.76,y)),stretch);
    }
    vec4 pearl(){
      float stretch=drop.z;
      float phase=drop.x;
      vec2 q=vec2(uv.x*2.-1.,1.-(1.-uv.y)*bounds.w/bounds.z*2.);
      float r=radius(q.y,stretch);
      if(r<.001||abs(q.x)>r)discard;
      float u=q.x/r;
      float slope=(radius(q.y-.003,stretch)-radius(q.y+.003,stretch))/.006;
      vec3 N=normalize(vec3(u,slope,sqrt(max(.0001,1.-u*u))));
      vec3 I=vec3(0.,0.,-1.);
      vec3 R=reflect(I,N),T=refract(I,N,.72);
      vec2 mirror=.5+.497*sin(R.xy*3.19+screenUV*2.3+vec2(phase,.15*time));
      vec2 lens=.5+.48*sin(T.xy*4.08+vec2(phase,time*.31));
      vec3 skyLight=texture2D(sky,mirror).rgb;
      vec3 inside=texture2D(sky,lens).rgb;
      float rim=pow(1.-N.z,1.67);
      float glint=pow(max(0.,dot(R,normalize(vec3(-.34,-.77,.37)))),34.);
      float line=bell((R.x-.51-.21*cos(phase+.84*time))*18.)*smoothstep(.1,.83,-R.y);
      float focus=bell((q.y-.61)*5.9)*bell((q.x+.14)*1.9);
      float edge=bell((N.z-.25)*10.);
      vec3 color=vec3(.026,.15,.002)+inside*vec3(.84,1.28,.23);
      color+=skyLight*(.65+rim);
      color+=vec3(.59,.84,.092)*(focus+.32*edge+.38*rim);
      color+=vec3(.96,1.,.85)*(1.35*glint+.61*line+.67*rim);
      float a=smoothstep(0.,1.36,(r-abs(q.x))*bounds.z)*drop.y;
      a*=mix(.96,.37+.55*rim+.38*focus+.72*glint,drop.w);
      a=min(1.,a);
      return vec4(min(color,1.)*a,a);
    }
    void main(){
      if(bead){gl_FragColor=pearl();return;}
      vec4 surface=meniscus();
      gl_FragColor=surface+(1.-surface.a)*vapour();
    }`;

  function renderer(){
    gl=liquid.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return null;
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,source);gl.compileShader(part);gl.attachShader(p,part);gl.deleteShader(part);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return null;}
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(p,'corner');
    gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attr);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const [i,key] of ['lattice','glass','sky'].entries()){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.uniform1i(gl.getUniformLocation(p,key),i);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      if(!i){
        const grain=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
      }
    }
    return Object.fromEntries(['view','bounds','seed','time','bead','drop','blade','flip'].map(key=>[key,gl.getUniformLocation(p,key)]));
  }
  function texture(i,img){
    if(!shader)return;
    gl.activeTexture(gl.TEXTURE0+i);
    if(img.naturalWidth&&location.protocol!=='file:'){
      if(shader[i]===img)return;
      let map=img;
      if(i===2){
        // Mipmaps prevent the inverted silver blade from flickering in tiny beads.
        map=document.createElement('canvas');map.width=map.height=512;
        map.getContext('2d').drawImage(img,0,0,512,512);
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
      if(i===2){
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      }
      shader[i]=img;
    }else{
      const blank=i===1?new Uint8Array(4):Uint8Array.of(89,123,46,255);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,blank);
    }
  }
  function quad(x,y,w,h){
    gl.uniform4f(shader.bounds,x,y,w,h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }

  function sprite(stops){
    const c=document.createElement('canvas');c.width=c.height=128;
    const pen=c.getContext('2d'),g=pen.createRadialGradient(64,64,0,64,64,64);
    for(const [at,color] of stops)g.addColorStop(at,color);
    pen.fillStyle=g;pen.fillRect(0,0,128,128);return c;
  }
  const glow=sprite([[0,'#eaffbb'],[.063,'#bcff73eb'],[.18,'#97ff357e'],[.49,'#57d71435'],[1,'#24930800']]);
  const haze=sprite([[0,'#99fa54b8'],[.37,'#58da3387'],[1,'#16520800']]);
  function radiance(img,x,y,r,alpha,ry=r){
    if(alpha<=.002||r<=.05)return;
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(img,x-r,y-ry,r*2,ry*2);
  }
  function pearl(x,y,r,neck,phase,alpha,bubble=0){
    if(alpha<.016||r<.25||y-r-neck>scene.h||y+r<0)return;
    if(shader){
      gl.uniform4f(shader.drop,phase,alpha,min(1,neck/r),bubble);
      quad(x-r,y-r-neck,2*r,2*r+neck);
      return;
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=alpha;
    if(neck){
      ctx.beginPath();ctx.moveTo(x,y-r-neck);ctx.lineTo(x,y);
      ctx.strokeStyle='#abf16d';ctx.lineWidth=r*.25;ctx.stroke();
    }
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,bubble?'#38671930':'#4e8d13');
    g.addColorStop(.64,bubble?'#58972049':'#749f1c');
    g.addColorStop(.87,'#a1ef5e');g.addColorStop(1,'#163812');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
    ctx.fillStyle='#f5ffe7';ctx.beginPath();ctx.arc(x-r*.26,y-r*.48,r*.21,0,2*PI);ctx.fill();
  }

  function emitters(w,h,size,flip){
    const falls=[],spray=[],bubbles=[],fog=[];
    // Calibrated against the fang tips, quillons and notches on the actual sword.
    const sites=[[-.09,.263],[.087,.28],[-.036,.317],[.032,.327],[-.036,.417],[.03,.468],[-.031,.65]];
    for(const [x,y] of sites){
      for(let start=rnd(.02,1.1)+y;start<9.66;start+=rnd(1.33,2.76)){
        falls.push({x,y,start,r:rnd(.004,.009),hold:rnd(.46,1.26),phase:rnd(0,12),edge:false});
      }
    }
    const ratio=max(.89,min(1.73,1.5*h/w));
    for(const [u,v] of [[.055,.22],[.21,.08],[.36,.032],[.754,.092],[.921,.31],[.982,.47],[.034,.68]]){
      const x=flip?1-u:u;
      const y=v/(1+(ratio-1)*(1-smooth((min(x,1-x)-.08)/.31)));
      const birth=1.18+v*5.68+rnd(.01,.61);
      for(let start=birth;start<9.82;start+=rnd(2.61,4.64)){
        falls.push({x,y,start,r:rnd(.008,.017),hold:rnd(.75,1.86),phase:rnd(0,20),edge:true});
      }
    }
    for(let j=0;j<4;j++){
      const t=1.23+j*2.31+rnd(-.25,.21);
      const sign=j%2?1:-1;
      for(let i=0;i<42;i++){
        const z=rnd(.04,.89);
        const side=i%3?sign:-sign;
        spray.push({start:t+rnd(.0,.27),speed:rnd(.14,.62)*side,up:rnd(.51,1.26),
          drag:rnd(.65,1.34),z,r:rnd(.85,3.92),phase:rnd(0,15)});
      }
    }
    for(let i=0;i<min(222,99+w*.07);i++){
      const z=Math.random()**2;
      const x=(i%2?1:-1)*rnd(.16,.57);
      const start=rnd(.86,9.77);
      bubbles.push({x,start,z,life:rnd(1.42,4.19),phase:rnd(0,19),speed:rnd(.11,.38),
        r:(.002+z*.016)*size*rnd(.34,1.18)});
    }
    if(!shader)for(let i=0;i<55;i++){
      fog.push({x:rnd(.0,.27)*(i%2?1:-1),y:rnd(.0,1.29),r:rnd(.15,.42)*size,v:rnd(.013,.096),phase:rnd(.1,7.2)});
    }
    return {falls,spray,bubbles,fog};
  }

  function drops(t,cx,top,H){
    const {w,h,size,falls,spray,bubbles}=scene;
    const power=smooth(t/.64)*smooth((11.74-t)/1.74);
    for(const f of bubbles){
      const age=t-f.start;
      if(age<=0||age>=f.life)continue;
      const a=power*smooth(age/.48)*smooth((f.life-age)/.79);
      const x=w*(.5+f.x)+size*(.048*sin(f.phase+age*1.33)+.024*cos(2.46*age+f.phase));
      const y=h*1.04-age*size*f.speed;
      const r=f.r*(1.+.23*age);
      if(y-r>h||y+r<0)continue;
      radiance(glow,x,y,r*4,.21*a);
      pearl(x,y,r,0,f.phase,a*(.59+f.z*.37),1);
    }
    for(const f of falls){
      const age=t-f.start;
      if(age<0)continue;
      const x=f.edge?w*f.x:cx+f.x*H;
      const base=f.edge?h*f.y:top+f.y*H;
      const dt=max(0,age-f.hold);
      const r=f.r*(f.edge?size:H)*(.21+.79*smooth(age/f.hold));
      const y=base+r*smooth(age/f.hold)*3.3+dt*dt*(f.edge?h*.97:H*1.65);
      const neck=2.74*r*smooth(age/f.hold)*(1.-smooth(dt/.184));
      const a=power*smooth(age/.21)*(f.edge?1:smooth((top+.85*H-y)/(.03*H)));
      pearl(x,y,r,neck,f.phase,a);
      radiance(glow,x,y+r*.53,r*3.7,a*.43);
    }
    for(const f of spray){
      const age=t-f.start;
      if(age<=0||age>2.06)continue;
      const u=(1-exp(-f.drag*age))/f.drag;
      const zoom=1/(1-.84*u*f.z);
      const x=cx+size*f.speed*u*zoom;
      const y=top+.823*H+size*(.53*age*age-f.up*u)*zoom;
      if(x<0||x>w||y>h||y<0)continue;
      const a=power*smooth(age/.093)*smooth((1.88-age)/.83);
      const r=f.r*zoom;
      pearl(x,y,r,0,f.phase,a);
      radiance(glow,x,y+r*.5,r*3.9,a*.41);
    }
  }
  function bloom(t,cx,top,H){
    const charge=smooth(t/.41)*smooth((11.62-t)/1.71);
    const flow=top+H*(.23+.61*smooth(t/1.26));
    const gem=top+H*.234;
    const pulse=bell((t-.31)/.37)+.46*bell((t-5.63)/.64);
    const a=charge*(.54+.19*sin(t*2.3)+.37*pulse);
    radiance(glow,cx,flow,.4*H,.73*bell((t-.71)/.69));
    radiance(glow,cx,gem,.18*H,a);
    radiance(glow,cx+H*.005,top+H*.037,.091*H,a);
    radiance(glow,cx,gem,.59*H,pulse,.006*H);
    radiance(haze,cx,top+H*.55,H*.14,a*.45,H*.41);
    const tip=top+H*.824;
    radiance(haze,cx,tip,H*.44,a*.65,H*.086);
    for(let j=0;j<4;j++){
      const hit=bell((t-scene.spray[42*j].start-.11)/.23);
      radiance(glow,cx,tip,.28*H,hit*.77,.11*H);
    }
    for(const side of [-1,1]){
      for(let i=0;i<8;i++){
        const y=top+H*(.296+i*.072);
        const peak=sin(t*2.6-i*.85+side);
        radiance(glow,cx+H*side*.027,y,.061*H,a*max(0,peak)**7);
      }
    }
  }
  function fallback(t){
    const {w,h,size,fog,flip}=scene;
    const a=smooth(t/2.21)*smooth((11.3-t)/2.16);
    if(film.naturalWidth){
      ctx.save();
      ctx.globalCompositeOperation='source-over';
      if(flip){ctx.translate(w,0);ctx.scale(-1,1);}
      ctx.globalAlpha=a*.86;
      ctx.drawImage(film,0,0,w,h);
      ctx.globalCompositeOperation='destination-in';
      const y=h*(t-.48)*.181,grad=ctx.createLinearGradient(0,y-h*.21,0,y+h*.11);
      grad.addColorStop(0,'#fff');grad.addColorStop(1,'#fff0');
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);ctx.restore();
    }
    for(const f of fog){
      const x=f.x*w+(f.x<0?w:0)+size*.09*sin(t+f.phase);
      const y=(f.y-t*f.v)*h;
      radiance(haze,x,y,f.r,a*(.071+.06*cos(f.phase+t)),f.r*1.37);
    }
  }
  function render(t){
    const {w,h,img}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const cx=rect.left+rect.width*.5,top=rect.top,H=rect.height;
    ctx.clearRect(0,0,w,h);
    if(shader){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(shader.blade,cx,top,H);
      gl.uniform1f(shader.time,t);
      gl.uniform1i(shader.bead,0);
      quad(0,0,w,h);
      gl.uniform1i(shader.bead,1);
    }else fallback(t);
    drops(t,cx,top,H);
    bloom(t,cx,top,H);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);scene=null;
    screen.classList.remove('is-active');
    liquid.width=liquid.height=motes.width=motes.height=1;
  }
  function update(now){
    if(!scene)return;
    const t=(now-scene.start)/1000;
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(update);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.58);scene.still=true;}
      screen.style.opacity=String(.66*smooth(t/.53)*smooth((2.2-t)/.74));
    }else{
      screen.style.opacity=String(smooth(t/.12)*smooth((12-t)/1.53));
      render(t);
    }
  }
  function play(){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/venom.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,size=min(w,h),flip=Math.random()<.5;
    if(!film.src)film.src='./assets/armory/venom-overlay.webp';
    const scale=min(devicePixelRatio||1,2,sqrt(1550000/(w*h)));
    motes.width=Math.round(w*scale);motes.height=Math.round(h*scale);
    ctx.setTransform(motes.width/w,0,0,motes.height/h,0,0);
    if(!shader)shader=renderer();
    if(shader){
      const ratio=min(scale,sqrt(1190000/(w*h)));
      liquid.width=Math.round(w*ratio);liquid.height=Math.round(h*ratio);
      gl.viewport(0,0,liquid.width,liquid.height);
      gl.uniform2f(shader.view,w,h);
      gl.uniform2f(shader.seed,rnd(0,88),rnd(0,88));
      gl.uniform1f(shader.flip,flip?1:0);
    }
    scene={w,h,size,img,flip,...emitters(w,h,size,flip),start:performance.now(),last:0};
    const pending=scene;
    [film,img].forEach((image,index)=>{
      texture(index+1,image);
      if(!image.naturalWidth)image.decode().then(()=>{
        if(scene===pending){texture(index+1,image);scene.still=false;}
      }).catch(()=>{});
    });
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(update);
  }
  liquid.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();shader=null;});
  liquid.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:venom',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
