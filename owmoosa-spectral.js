(() => {
  'use strict';
  const screen=document.createElement('div'), veil=document.createElement('canvas'), sparks=document.createElement('canvas');
  screen.className='spectral-screen';
  screen.dataset.effect='soul';
  screen.setAttribute('aria-hidden','true');
  screen.append(veil,sparks);
  document.body.append(screen);

  const ctx=sparks.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,min,max,sqrt,PI}=Math;
  const random=(a,b)=>a+Math.random()*(b-a);
  const smooth=t=>{t=min(1,max(0,t));return t*t*(3-2*t);};
  let scene,frame,gl,program;

  // The same lost souls engraved in the card provide only the local density
  // and shadow detail of each apparition. Coordinates are in a 1232 x 1650 frame.
  const faces=[[529,458,78,112,-1],[695,655,78,118,1],[522,886,87,136,-1],[692,1162,75,131,1]];
  const hands=[[734,494,63,81,1],[764,900,78,74,1],[471,286,54,61,-1]];

  const vertex=`
    attribute vec2 vertex;
    uniform vec4 rect;
    uniform vec2 view;
    varying vec2 pixel;
    void main(){
      pixel=rect.xy+vertex*rect.zw;
      gl_Position=vec4(pixel/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 pixel;
    uniform sampler2D field,portrait;
    uniform vec2 view;
    uniform vec3 blade;
    uniform vec4 shape,head,atlas;
    uniform vec2 source;
    uniform float time,seed;
    uniform bool spirit;
    float bell(float x){return exp(-x*x);}
    // The R/B and G/A channel pairs are consecutive depth slices.
    vec2 wind(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec4 n=texture2D(field,(i.xy+f.xy+vec2(37.,17.)*i.z+.5)/256.);
      return mix(n.rg,n.ba,f.z)-.5;
    }
    vec2 eddy(vec3 p){
      vec2 d=wind(p);
      p.xy=mat2(1.76,1.28,-1.28,1.76)*p.xy;
      d+=.49*wind(p+13.);
      p.xy=mat2(1.96,-.98,.98,1.96)*p.xy;
      d+=.24*wind(p+27.);
      return d+.105*wind(2.13*p);
    }
    vec4 mist(vec2 p){
      float t=time;
      vec2 uv=pixel/view;
      vec2 q=p*vec2(3.6,2.1)+vec2(seed,t*.39);
      vec2 flow=eddy(vec3(q,t*.18));
      vec2 r=eddy(vec3(q*2.67+flow*2.65,5.+t*.25));
      vec2 hairs=wind(vec3(q*9.+flow*8.7+r*4.,t*.36));
      float wall=1.-smoothstep(.025,.39,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
      float fade=smoothstep(.0,2.8,t);
      float fog=wall*(.11+.89*fade)*smoothstep(-.46,.57,flow.y+.55*r.x+.12*hairs.y);
      float x=abs(p.x);
      float column=bell((p.x+.04*flow.x)*11.)*bell((p.y+.02)*3.);
      float wake=abs(x-.054-.085*flow.x-.042*r.y-.012*hairs.x);
      float braid=bell(wake*26.)+.75*bell(wake*187.);
      float line=bell((flow.y+.32*r.x+.085*hairs.y)*13.);
      float glow=fog*(.27+.3*line+.39*max(0.,r.y));
      glow+=column*.37+braid*bell(p.y*2.7)*(.27+.32*r.y);
      float flash=bell((t-2.25)*5.)+.87*bell((t-3.95)*4.)+.8*bell((t-5.85)*5.)
                  +bell((t-7.63)*4.)+bell((t-9.43)*5.);
      float flare=bell((p.y+.272)*24.);
      glow=(glow+flash*(.31*flare*bell(x*3.)+.36*braid*bell(p.y*3.)))*(smoothstep(.009,.042,x)+.1);
      glow+=flash*flare*bell(x*20.)*.31;
      vec3 tint=vec3(.31,.82,1.)*glow+vec3(.45,.28,.18)*glow*glow;
      float a=(.42*wall+.34*fog)*fade+glow*.42;
      return vec4(tint+vec3(.008,.022,.041)*a,min(.93,a));
    }
    vec4 wraith(){
      // Follow a curved wake back to the blade. At the leading edge, a
      // material front condenses into a face, tears apart and becomes smoke.
      float age=shape.x,phase=shape.y;
      vec2 p=(pixel-head.xy)*vec2(head.w,1.)/head.z;
      vec2 back=(source-head.xy)*vec2(head.w,1.)/head.z;
      float len=max(.02,length(back));
      vec2 axis=back/len;
      float u=dot(p,axis)/len;
      float along=clamp(u,0.,1.);
      float lateral=dot(p,vec2(axis.y,-axis.x));
      if(abs(lateral)>1.44 || u*len< -1.48 || u*len>max(1.48,1.1*len))return vec4(0.);
      float t=time;
      vec2 q=vec2(lateral*2.23,u*len*1.36+t*.65);
      vec2 swirl=eddy(vec3(q+phase,t*.31));
      vec2 stream=eddy(vec3(q*2.5+swirl*2.74,t*.41+phase));
      vec2 lace=wind(vec3(q*10.+swirl*10.+stream*4.6,t*.54));
      float n=swirl.x+.38*stream.y+.11*lace.x;
      float shift=sin(6.28*along+phase+t*1.2)*sin(along*3.14159);
      float bend=lateral+.29*shift+.57*n;
      float taper=.48-.31*along;
      float d=bend/taper;
      float body=bell(d)*(.28+.53*stream.x+.26*swirl.y);
      body+=.23*bell(d*5.)+.14*bell((d+sin(11.*u+phase)*.6)*11.);
      body+=.12*bell(d*.71)*bell(16.*(stream.x+.28*lace.y));
      body*=smoothstep(-.32,.21,u)*(1.-smoothstep(.81,1.1,u));
      float dissolve=smoothstep(.58,.98,age);
      float form=smoothstep(.0,.36,age);
      vec2 v=mat2(cos(shape.z),sin(shape.z),-sin(shape.z),cos(shape.z))*p;
      v*=vec2(1.,atlas.z/atlas.w);
      v+=swirl*(.038+.27*(1.-form)+.38*dissolve)+stream*(.008+.11*dissolve);
      float radius=length(v);
      float mask=1.-smoothstep(.29,.515,radius);
      float front=smoothstep(-.53,.06,form-dissolve-.48+.47*n-v.y*.33);
      float density=texture2D(portrait,(atlas.xy+v*atlas.zw)/vec2(1232.,1650.)).g;
      float detail=smoothstep(.17,.89,density);
      float anatomy=mask*front;
      float halo=bell(length(p+.35*swirl+.13*stream)*1.72);
      float cloud=halo*(.27+.2*n+.28*stream.y+.27*bell(14.*(n-.03)));
      float emission=(body+cloud)*(1.-.93*anatomy)+anatomy*(.03+detail*(.8+.32*detail));
      float visibility=shape.w;
      vec3 tint=vec3(.31,.84,1.)*emission+vec3(.54,.28,.2)*emission*emission;
      float a=max(.88*anatomy,.62*emission);
      return vec4(tint+vec3(.006,.04,.072)*a,min(1.,a))*visibility;
    }
    vec4 shroud(){
      vec2 p=(pixel-head.xy)*vec2(head.w,1.)/head.z;
      vec2 end=(source-head.xy)*vec2(head.w,1.)/head.z;
      float k=clamp((p.y+.22)*.85,0.,1.);
      vec2 q=vec2(p.x*3.6+k*p.y,p.y*2.+time*.56);
      vec2 a=eddy(vec3(q+shape.y,time*.31));
      vec2 b=eddy(vec3(q*2.43+a*2.56,shape.y+.46*time));
      vec2 c=wind(vec3(q*9.+a*8.63+b*5.1,time*.67));
      float n=a.x+.4*b.y+.19*c.x;
      vec2 hood=p-vec2(.0,-.65);
      float edge=length(hood+.24*a+.07*b);
      float silk=bell(18.*(n-.05));
      float collar=bell(5.8*(edge-.38))*(1.-bell(length(hood)*3.7));
      float braid=bell(4.8*(p.x-k*k*end.x+.51*n+.15*sin(p.y*7.+time*2.1)));
      float shroud=braid*bell((p.y-.55)*2.73);
      float ribbon=bell(10.*(p.y+.12+.27*sin(p.x*4.+time*1.7)-n*.79))*bell(1.35*p.x);
      float wisp=bell(13.*(edge-.45))*smoothstep(-.06,.61,a.x+.1*c.y);
      float volume=(collar*.54+shroud*1.36+.65*ribbon)*(.31+.18*b.x+.23*a.y+.39*silk)+.38*wisp;
      volume*=shape.w*(1.-smoothstep(.94,1.37,length(p*vec2(1.,.91))));
      return vec4(vec3(.15,.69,.93)*volume+vec3(.33,.29,.19)*volume*volume,.39*volume);
    }
    void main(){
      if(spirit&&shape.x<0.)gl_FragColor=shroud();
      else if(spirit) gl_FragColor=wraith();
      else gl_FragColor=mist((pixel-blade.xy)/blade.z);
    }`;

  // A bound spirit has two local pivots (neck and shoulders). The trailing
  // cloth is advected more slowly and remains tethered to the steel.
  const knightVertex=`
    attribute vec3 position;
    attribute vec4 normal;
    attribute vec2 uv;
    uniform vec2 view;
    uniform vec4 origin,motion,pose,life;
    uniform bool embers;
    varying float mote;
    uniform vec3 tether;
    varying vec3 world,N,anatomy;
    varying vec2 st;
    varying float rough;
    mat2 turn(float a){
      float c=cos(a),s=sin(a);
      return mat2(c,s,-s,c);
    }
    void main(){
      vec3 p=position,n=normal.xyz;
      mote=0.;
      // Open the lower jaw as the whisper crests.
      float jaw=smoothstep(.44,.53,p.y)*(1.-smoothstep(.55,.64,p.y))
        *(1.-smoothstep(.051,.126,abs(p.x-.014)))*smoothstep(-.19,-.104,p.z);
      p.y-=.036*jaw*(.45+.55*sin(5.7*motion.x));
      anatomy=p;rough=normal.w;st=uv;
      float time=motion.x,side=origin.w;
      float arm=smoothstep(-.17,.30,p.z)*smoothstep(.08,.24,abs(p.x));
      float raised=step(.0,-p.x);
      vec3 shoulder=mix(vec3(.34,.39,-.26),vec3(-.32,.44,-.23),raised);
      float reach=arm*(pose.y+(1.-raised)*.15*sin(time*2.3));
      mat2 lift=turn(reach*(.62-.9*raised));
      mat2 grasp=turn(arm*pose.z*(.5+raised));
      p.yz=lift*(p.yz-shoulder.yz)+shoulder.yz;
      n.yz=lift*n.yz;
      p.xz=grasp*(p.xz-shoulder.xz)+shoulder.xz;
      n.xz=grasp*n.xz;
      float head=smoothstep(.43,.65,p.y)*(1.-smoothstep(.12,.25,abs(p.x)))*(1.-arm);
      mat2 yaw=turn(head*pose.x);
      mat2 nod=turn(head*pose.w);
      p.xz=yaw*(p.xz-vec2(.022,-.33))+vec2(.022,-.33);
      n.xz=yaw*n.xz;
      p.yz=nod*(p.yz-vec2(.50,-.28))+vec2(.50,-.28);
      n.yz=nod*n.yz;
      float tail=1.-smoothstep(-.88,.22,position.y);
      float wave=time*3.4+7.*p.y+4.*p.x+2.7*p.z;
      p.xz+=tail*(vec2(.155,.085)*sin(wave)+.046*cos(2.3*wave));
      p.y+=.052*tail*cos(wave);
      mat2 orbit=turn(motion.y),lean=turn(motion.z);
      p.z+=.25;
      p.xz=orbit*p.xz;n.xz=orbit*n.xz;
      p.xy=lean*p.xy;n.xy=lean*n.xy;
      p.x*=side;n.x*=side;
      float depth=1.-p.z*motion.w;
      world=p;
      vec2 pixel=origin.xy+p.xy*vec2(1.,-1.)*origin.z/depth;
      float pull=tail*tail*(.5+tether.z*.43);
      pixel=mix(pixel,tether.xy,pull);
      if(embers){
        // Release sparks from the actual faltering surface, not a screen mask.
        vec3 hash=fract(vec3(uv.xyx)*vec3(372.11,759.92,273.36));
        hash+=dot(hash,hash.yzx+13.7);
        vec3 key=fract((hash.xxy+hash.yzz)*hash.zyx);
        float a=clamp((1.-life.y)*1.63-.47*key.x-.31*position.y+.13,0.,1.);
        float spiral=sin(a*3.14159);
        vec2 curl=vec2(.29*cos(7.8*a+key.x*6.28)+.19*key.y,
                       (key.y-.72)*.71+.13*sin(key.z*6.28+11.*a));
        vec2 goal=mix(tether.xy,vec2(tether.x,origin.y-origin.z*.5),key.x);
        pixel=mix(pixel,goal,smoothstep(.0,1.,a))+spiral*origin.z*curl;
        mote=spiral*smoothstep(.88,1.,key.z)*smoothstep(-.7,.12,position.y)*life.z;
        gl_PointSize=clamp(.74+origin.z*(.004+.019*key.x*key.x)*spiral,1.,16.);
        if(mote<.03)pixel=vec2(-900.);
      }
      world.xy=(pixel-origin.xy)*vec2(1.,-1.)*depth/origin.z;
      N=n;
      gl_Position=vec4((pixel/view*vec2(2.,-2.)+vec2(-1.,1.))*depth,-.43*p.z,depth);
    }`;
  const knightFragment=`
    precision highp float;
    uniform sampler2D field,patina;
    uniform bool embers;
    varying float mote;
    uniform vec4 origin,motion,life;
    varying vec3 world,N,anatomy;
    varying vec2 st;
    varying float rough;
    vec2 air(vec3 p){
      vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      vec4 v=texture2D(field,(i.xy+f.xy+vec2(37.,17.)*i.z+.5)/256.);
      return mix(v.rg,v.ba,f.z)-.5;
    }
    float lamp(vec2 q){return exp(-dot(q,q));}
    void main(){
      if(embers){
        float glow=lamp((gl_PointCoord-.5)*4.);
        gl_FragColor=vec4(vec3(.17,.66,.86)*glow+vec3(.64,.42,.24)*glow*glow,.0)*mote;
        return;
      }
      vec3 v=anatomy;
      vec3 q=world*vec3(5.8,2.9,4.3)+vec3(life.w,-motion.x*.79,motion.x*.24);
      vec2 curl=air(q);
      vec2 f=air(2.74*q+vec3(curl*2.71,curl.y));
      vec2 streak=air(q*7.9+vec3(5.*curl+3.*f,0.));
      float eddy=curl.x+.55*f.y+.23*streak.x;
      float form=life.x-.48+.55*eddy+.45*v.y-.17*world.z-.23*abs(v.x);
      float tear=life.y-.61+.54*eddy+.60*v.y+.15*world.z;
      float density=min(form,tear);
      float opacity=smoothstep(-.15,.18,density)*smoothstep(-.88,.18,v.y)*life.z;
      if(opacity<.006)discard;
      float edge=1.-smoothstep(.0,.27,density);
      vec3 n=normalize(N);
      vec3 eye=normalize(vec3(0.,0.,1./motion.w)-world);
      if(dot(n,eye)<0.)n=-n;
      vec3 l=normalize(vec3(-origin.w*1.26,.76+.74*sin(motion.x*1.65),.93)-world);
      vec3 b=normalize(vec3(origin.w*.91,.65,-.42));
      vec3 map=texture2D(patina,st).rgb;
      float albedo=dot(map,vec3(.30,.58,.12));
      float lambert=max(0.,dot(n,l));
      float rim=pow(1.-max(0.,dot(eye,n)),2.7);
      float spec=pow(max(0.,dot(reflect(-l,n),eye)),mix(52.,12.,rough));
      float incise=pow(max(0.,dot(n,b)),2.3);
      float veil=.33+.19*eddy+.29*streak.y;
      float bones=smoothstep(.16,.59,albedo);
      float shine=albedo*(.46+lambert*1.17+.31*incise)+.025*lambert;
      shine+=(1.13-.83*rough)*spec*(.40+albedo);
      shine+=incise*(.2+veil)+rim*(.35+.43*lambert+.30*f.x);
      shine+=edge*(.49+veil)+(.1+.25*rim)*lamp(vec2(14.*(eddy+.15*f.x),0.));
      // The two pale coals sit inside the sockets and turn with the skull.
      vec2 left=(v.xy-vec2(-.015,.754))*vec2(41.,56.);
      vec2 right=(v.xy-vec2(.089,.740))*vec2(41.,56.);
      float sockets=(lamp(left)+lamp(right))*smoothstep(-.25,-.14,v.z)*(1.-smoothstep(.0,.16,v.z));
      shine+=sockets*(2.21+.48*sin(motion.x*6.));
      vec3 tint=mix(vec3(.07,.58,.81),vec3(.62,.95,1.),bones*.79);
      vec3 color=vec3(.006,.027,.049)+shine*tint+vec3(.29,.14,.085)*shine*shine;
      color+=vec3(.30,.84,.95)*(edge*.46+rim*.17);
      float a=clamp(.76+.16*albedo+.06*rim+.1*f.x,.0,.96);
      color+=vec3(.095,.29,.36)*lamp(vec2((eddy+.18*streak.y)*14.,2.*v.y))*.64;
      color*=.83+.16*smoothstep(.09,.67,v.y)+.085*curl.y;
      gl_FragColor=vec4(color,a)*opacity;
    }`;

  const prepare=armoryPipeline(veil,[[vertex,fragment],[knightVertex,knightFragment]]);
  function renderer(){
    const state=prepare();
    if(!state)return null;
    gl=state.gl;
    const [pipeline,p]=state.programs;
    const knight=p?{p,
      attrs:Object.fromEntries(['position','uv','normal'].map(n=>[n,gl.getAttribLocation(p,n)])),
      uniforms:Object.fromEntries(['view','origin','motion','pose','tether','field','patina','life','embers'].map(n=>[n,gl.getUniformLocation(p,n)]))
    }:null;
    gl.useProgram(pipeline);
    const plane=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,plane);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(pipeline,'vertex');
    gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attr);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const noise=new Uint8Array(256*256*4);
    for(let i=0;i<65536;i++){
      const next=(((i+17*256)&65280)|((i+37)&255))*4;
      noise[next]=noise[4*i+2]=Math.random()*256;
      noise[next+1]=noise[4*i+3]=Math.random()*256;
    }
    for(const [i,name] of ['field','portrait'].entries()){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.uniform1i(gl.getUniformLocation(pipeline,name),i);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      const size=i?1:256;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,i?new Uint8Array(4):noise);
    }
    return {pipeline,plane,attr,knight,...Object.fromEntries(['view','rect','blade','shape','atlas','head','source','time','seed','spirit'].map(k=>[k,gl.getUniformLocation(pipeline,k)]))};
  }

  function awaken(){
    const active=program;
    if(!active?.knight||active.mesh||active.loading)return;
    active.loading=true;
    loadArmoryRelic(gl,'soul-warden',2,()=>program===active).then(mesh=>{
      if(!mesh||program!==active)return;
      active.mesh=mesh;
      if(scene){scene.arrival=performance.now();scene.still=false;}
    }).catch(()=>{}).finally(()=>{active.loading=false;});
  }

  function apparition(t,knight){
    const {w,h,size,seed}=scene;
    const {side,peak,angle,drift,scale}=knight;
    const age=t-peak;
    if(age< -2.49||age>2.12)return null;
    const rise=smooth((age+2.49)/2.29);
    const rush=smooth((age+.96)/1.48);
    const depart=smooth((age-.11)/2.04);
    const sway=sin(t*1.29+angle);
    const portrait=min(1,w/(h*.98));
    const anchor=scene.anchor;
    const height=min(w*.685,h*.69);
    const reach=(.23+.071*rise+.021*sway)*min(w,h*1.75)*drift;
    const x=anchor.x+side*(reach*(.34+.66*rise)-.04*size*rush+.105*size*depart);
    const y=anchor.y+size*(.23-.135*rise-.066*depart+.023*cos(2.33*t+angle))+(1-portrait)*h*knight.lane;
    const r=height*scale*(.325+.18*rise+.092*rush);
    const power=smooth((age+2.38)/1.39)*smooth((2.03-age)/1.3);
    const turn=.69-.68*smooth((age+2.2)/1.65)+.11*sway-.23*depart;
    return {x,y,r,power,rise,rush,depart,side,turn,sway,age,seed:seed+angle};
  }
  function warband(t,cx,top,H){
    if(!program?.mesh)return;
    const {w,h}=scene;
    const {knight,mesh,pipeline,plane,attr}=program;
    const spirits=scene.knights.map(k=>apparition(t,k)).filter(Boolean);
    if(!spirits.length)return;
    const {uniforms:u,attrs:a}=knight;
    const fade=scene.materialize;
    gl.useProgram(knight.p);
    gl.uniform2f(u.view,w,h);
    gl.uniform1i(u.field,0);gl.uniform1i(u.patina,2);
    mesh.bind(a.position,a.uv,a.normal);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    for(const ghost of spirits){
      const {x,y,r,power,rise,rush,depart,side,turn,sway,age,seed}=ghost;
      const appear=smooth((age+2.43)/1.89),vanish=1.-smooth((age-.08)/1.98);
      const opacity=power*fade;
      if(opacity<.003)continue;
      gl.uniform1i(u.embers,0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(u.origin,x,y,r,side);
      gl.uniform3f(u.tether,cx,top+H*.71,1.-rush*.51);
      gl.uniform4f(u.motion,t,turn,.13+.095*sway-.21*depart,.23+.167*rush);
      gl.uniform4f(u.pose,-.21+.4*rise-.29*rush,-.44+.53*rush+.22*cos(t*2.31+seed),-.08+.24*rush+.089*sway,.19-.28*rise+.12*cos(t*2.73));
      gl.uniform4f(u.life,1.2*appear,1.24*vanish,opacity,seed);
      // A depth prepass prevents the cloak shining through the front plate.
      gl.colorMask(false,false,false,false);mesh.draw();
      gl.colorMask(true,true,true,true);mesh.draw();
      if(vanish<.95){
        gl.uniform1i(u.embers,1);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.POINTS,0,mesh.points);
        gl.enable(gl.DEPTH_TEST);
      }
      ctx.globalCompositeOperation='lighter';
      glow(x-side*r*.03,y-r*.695,r*.43,opacity*.16);
      glow(x-side*r*.24,y-r*.14,r*1.23,opacity*.17);
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    }
    gl.disable(gl.DEPTH_TEST);
    for(const key of Object.values(a))gl.disableVertexAttribArray(key);
    gl.useProgram(pipeline);gl.bindBuffer(gl.ARRAY_BUFFER,plane);
    gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
    for(const {x,y,r,side,power,seed} of spirits){
      gl.uniform4f(program.shape,-1,seed,0,power*fade);
      gl.uniform4f(program.head,x,y,r,side);
      gl.uniform2f(program.source,cx,top+.71*H);
      quad(x-r*1.4,y-r*1.6,r*2.8,r*3.2);
    }
  }

  function quad(x,y,w,h){
    gl.uniform4f(program.rect,x,y,w,h);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }

  function spiritWaves(){
    const waves=[];
    const flip=random(0,1)<.5?1:-1;
    const pick=Math.floor(random(0,4));
    for(let i=0;i<10;i++){
      const hand=i%3===2;
      const image=hand?hands[(pick+Math.floor(i/3))%hands.length]:faces[(pick+i)%faces.length];
      waves.push({
        image,side:flip*(i%2?1:-1),phase:random(-.4,6.5),birth:i?i*1.08+random(-.33,.17):0,
        span:random(3.58,4.5),reach:random(.36,.49),
        lift:hand?random(.14,.4):random(.26,.56),low:(i+pick)%4<2,
        height:random(.36,.66),size:random(.124,.186)*(hand?.83:1),
        angle:random(-.36,.22)
      });
    }
    return waves;
  }

  function glow(x,y,r,a){
    ctx.globalAlpha=min(1,max(0,a));
    ctx.drawImage(scene.flare,x-r,y-r,r*2,r*2);
  }
  function fallback(ghost,x,y,size,alpha,angle,side,bx,by,t){
    const {img,mask}=scene;
    const [u,v,w,h]=ghost.image;
    for(let i=0;i<43;i++){
      const p=i/43;
      const dx=size*sin(p*10+ghost.phase+t)*.19*sin(p*PI);
      glow(x+(bx-x)*p+dx,y+(by-y)*p,size*(.8-p*.52),alpha*.12);
    }
    if(!img.naturalWidth)return;
    mask.globalCompositeOperation='source-over';
    mask.clearRect(0,0,256,256);
    mask.drawImage(img,(u-w*.5)*img.naturalWidth/1232,(v-h*.5)*img.naturalHeight/1650,w*img.naturalWidth/1232,h*img.naturalHeight/1650,0,0,256,256);
    mask.globalCompositeOperation='destination-in';mask.fillRect(0,0,256,256);
    ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=alpha;
    ctx.translate(x,y);ctx.scale(side,1);ctx.rotate(angle);
    ctx.drawImage(mask.canvas,-size/2,-size*h/w/2,size,size*h/w);
    ctx.restore();
  }

  function apparitions(t,cx,y0,H){
    const {w,h,size,waves}=scene;
    for(const ghost of waves){
      const age=(t-ghost.birth)/ghost.span;
      if(age<=0||age>=1)continue;
      const {image,side,phase}=ghost;
      const drift=Math.pow(age,.68),depth=.72+.53*drift+.11*sin(age*4+phase);
      const scale=ghost.size*size*depth;
      const angle=ghost.angle+.17*sin(t*1.4+phase);
      const bx=cx+side*.043*H,by=y0+(ghost.height+(ghost.low?.117:0))*H;
      const x=bx+side*drift*(ghost.reach*w+.05*size*sin(7*age+phase));
      const lift=ghost.lift*min(h,1.52*size)*(ghost.low?.51:.77);
      const y=by-drift*lift+drift*.074*size*sin(8*age+phase);
      let weight=1;
      if(program?.mesh){
        const fade=scene.materialize;
        weight-=fade*.28;
        for(const k of scene.knights)if(k.side===side)weight-=.65*fade*smooth((t-k.peak+2.37)/.89)*smooth((k.peak+2.05-t)/.76);
      }
      const alpha=smooth(age/.24)*smooth((1-age)/.34)*max(0,weight);
      if(program){
        gl.uniform4f(program.head,x,y,scale,image[4]*side);
        gl.uniform2f(program.source,bx,by);
        gl.uniform4f(program.shape,age,phase,angle,alpha);
        gl.uniform4f(program.atlas,image[0],image[1],image[2],image[3]);
        const pad=scale*1.51;
        quad(min(bx,x)-pad,min(by,y)-pad,Math.abs(bx-x)+pad*2,Math.abs(by-y)+pad*2);
      }else fallback(ghost,x,y,scale,alpha,angle,image[4]*side,bx,by,t);
      glow(x,y,scale*1.43,alpha*.31);
    }
  }
  function lights(t,cx,top,H){
    const {particles,w,h,size,seed}=scene;
    ctx.globalCompositeOperation='lighter';
    const activation=smooth(t/1.72);
    const wave=.5+.5*cos(t*3.7);
    glow(cx,top+.208*H,.22*H,.43+.27*wave);
    glow(cx,top+.81*H,.29*H,.29+.17*wave);
    for(const p of particles){
      const u=(p.start+t*p.speed)%1;
      const depth=.55+.45*sin(u*4.6+p.phase);
      const side=p.side;
      const x=cx+side*(u*u*p.spread*w+H*(.041+.097*sin(p.phase+7*u)+.04*cos(18*u+seed)));
      const y=top+H*(.86+p.lane)-u*h*.93+.056*size*cos(15*u+p.phase);
      const a=smooth(u/.22)*smooth((1-u)/.36)*(.48+.37*cos(p.phase+6*t))*(.25+depth)*activation;
      const r=p.r*(.5+depth);
      glow(x,y,6*r,.41*a);
      glow(x,y,1.41*r,a);
    }
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
  }
  function render(t){
    const {w,h,img}=scene;
    const rect=img.getBoundingClientRect(),H=rect.height;
    if(!H)return;
    const cx=rect.left+rect.width*.497,top=rect.top;
    ctx.clearRect(0,0,w,h);
    if(program){
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(program.blade,cx,top+H*.48,H);
      gl.uniform1f(program.time,t);
      gl.uniform1i(program.spirit,0);quad(0,0,w,h);
      gl.uniform1i(program.spirit,1);
    }else{
      for(let i=0;i<64;i++){
        const p=i/64;
        glow(cx+.11*H*sin(11*p+t+scene.seed),top+p*H,H*.26,.066);
      }
    }
    scene.materialize=scene.arrival&&!reduce.matches?smooth((performance.now()-scene.arrival)/490):1;
    apparitions(t,cx,top,H);
    scene.anchor={x:cx,y:top+.50*H};
    warband(t,cx,top,H);
    lights(t,cx,top,H);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);scene=null;
    screen.classList.remove('is-active');
    veil.width=veil.height=sparks.width=sparks.height=1;
  }
  function update(now){
    if(!scene)return;
    const t=Math.max(0,(now-scene.start)/1000);
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(update);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(3.88);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.53)*smooth((2.2-t)/.74));
    }else{
      screen.style.opacity=String(smooth(t/.38)*smooth((12-t)/1.53));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/soul.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,size=min(w,h),seed=random(0,81);
    const scale=min(devicePixelRatio||1,2,sqrt(1490000/(w*h)));
    sparks.width=Math.round(w*scale);sparks.height=Math.round(h*scale);
    ctx.setTransform(sparks.width/w,0,0,sparks.height/h,0,0);
    if(!program&&location.protocol!=='file:')program=renderer();
    if(program){
      const ratio=min(scale,sqrt(1620000/(w*h)));
      veil.width=Math.round(w*ratio);veil.height=Math.round(h*ratio);
      gl.viewport(0,0,veil.width,veil.height);
      gl.uniform2f(program.view,w,h);
      gl.uniform1f(program.seed,seed);
    }
    const flare=document.createElement('canvas');flare.width=flare.height=96;
    const pen=flare.getContext('2d'),g=pen.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'#efffff');g.addColorStop(.2,'rgba(149,239,255,.76)');
    g.addColorStop(.53,'rgba(55,180,226,.23)');g.addColorStop(1,'rgba(25,147,255,0)');
    pen.fillStyle=g;pen.fillRect(0,0,96,96);
    const mask=document.createElement('canvas').getContext('2d');
    mask.canvas.width=mask.canvas.height=256;
    const edge=mask.createRadialGradient(128,128,52,128,128,128);
    edge.addColorStop(0,'#fff');edge.addColorStop(1,'transparent');mask.fillStyle=edge;
    const particles=Array.from({length:Math.round(min(370,size*.51))},()=>({
      start:Math.random(),speed:random(.1,.28),lane:random(-.32,.48),phase:random(0,2*PI),
      side:Math.random()<.5?1:-1,spread:random(.16,1.18),r:random(.64,2.5)
    }));
    scene={w,h,size,img,seed,particles,mask,flare,waves:spiritWaves(),start:performance.now(),last:0};
    const hand=Math.random()<.5?1:-1;
    scene.knights=[3.96,7.62,9.45].map((peak,i)=>({
      side:i===1?-hand:hand,peak,drift:random(.87,1.05),
      scale:random(.89,1.08)*(i===2?.8:1),lane:i===1?-.31:.30,angle:random(0,PI*2)
    }));
    if(event.detail&&!reduce.matches){
      const side=hand*random(.19,.29);
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.35,-side],[1.35,side*.38],[2.25,0],[3.3,side*.7],[4.05,side],
        [5.85,-side*.41],[7.6,-side],[9.4,side],[10.8,-side*.27],[11.88,0]];
    }
    awaken();
    const pending=scene;
    function upload(){
      if(scene!==pending||!program||program.loaded)return;
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      program.loaded=true;
      scene.still=false;
    }
    if(img.naturalWidth)upload();
    else img.decode().then(upload).catch(()=>{});
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(update);
  }
  veil.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();program=null;});
  veil.addEventListener('webglcontextrestored',()=>{program=null;});
  document.addEventListener('armory:soul',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
