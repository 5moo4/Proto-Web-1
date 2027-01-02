// XVII · 여명의 성약
'use strict';
ArmoryNature('radiance',({w,h,actor,landmark,spatial,ctx,gl,program,quad,noise,buffer,random:r,smooth})=>{
  const {sin,cos,abs,min,max,PI,hypot,exp}=Math,tau=2*PI,short=min(w,h);
  const seed=r(1,96),sun=r(-.28,.28),span=min(w*.441,h*.83);
  const focus=max(w,h)*1.31, bell=x=>exp(-x*x);
  const skyVS=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(2.*uv.x-1.,1.-2.*uv.y,0.,1.);}`;
  const skyFS=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice;
    uniform vec2 view;
    uniform vec3 guard;
    uniform float seed,t,sun;
    float bell(float n){return exp(-n*n);}
    vec3 n(vec2 p){
      vec2 d=fract(p);
      return texture2D(lattice,(floor(p)+d*d*(3.-2.*d)+.5)/256.).rgb-.5;
    }
    // Curl and self-shadow the two banks of vapour independently.
    float vapour(vec2 p){
      vec3 wind=n(p);
      vec3 a=n(2.17*p+wind.xy*.68+vec2(.14*t,0.));
      vec3 b=n(4.63*p+a.xz*.45+wind.xy*1.32);
      return wind.x+.5*a.y+.29*b.z+.15*n(9.4*p+1.8*b.xy).z+.058*n(23.*p).x;
    }
    void main(){
      vec2 p=(uv*view-guard.xy)/guard.z;
      float d=length(p),r=abs(uv.x-.5)*2.;
      float rise=smoothstep(-.26,2.1,t-d*.35);
      vec2 origin=vec2(.5+sun,-.16);
      float slope=(uv.x-origin.x)/(.16+uv.y);
      vec2 aperture=vec2(slope*19.+seed+.44*sin(t*.52),t*.21);
      float rays=.5+n(aperture*.46).x+.44*n(aperture*1.49).y+.24*n(aperture*5.86).z;
      vec2 q=uv*vec2(1.,view.y/view.x)*min(8.,8.*view.x/view.y);
      q+=vec2(seed+t*.085,-t*.11);
      float f=vapour(q);
      float border=smoothstep(.28,1.13,r+.65*uv.y*uv.y-.14);
      float cloud=smoothstep(.15,.89,f*.72+border*.85+.23*uv.y);
      float lift=smoothstep(.24,3.4,t-1.5*(1.-uv.y)+.51*f);
      float shadow=vapour(q+normalize(uv-origin)*.063);
      float edge=clamp(.42+3.2*(f-shadow),.02,1.);
      float mist=cloud*lift*border;
      float light=bell((slope+sun*1.34)*1.09)*exp(-1.73*uv.y);
      float ray=light*(.32+1.23*pow(max(.0,rays),2.6))*(.92+.4*f);
      ray*=.43+.57*smoothstep(.04,.33,abs(p.x)+max(0.,abs(p.y-.23)-.36));
      float front=smoothstep(-.25,.44,(t-.09)*.86-uv.y+.17*f);
      vec3 lit=mix(vec3(.17,.172,.21),vec3(.98,.785,.499),edge)*(.83+light);
      vec3 col=lit*mist*.73+vec3(1.,.76,.43)*ray*front*.88;
      float alpha=mist*.73+ray*front*.26;
      vec2 dir=p/max(.0001,d);
      vec3 glints=n(dir*8.+seed+t*.11);
      float sunburst=pow(max(.0,.51+glints.y+.45*n(dir*38.+t*.19).x),3.);
      float falloff=exp(-d*1.76);
      float glow=falloff*(.36+sunburst*.65)*(.77+.22*cos(t*2.35));
      float lens=bell((d-.47)*94.)*.37+bell((d-.487)*265.)*.28;
      lens*=smoothstep(.37,.91,abs(dir.x))*(.67+.5*glints.x);
      col+=vec3(1.,.67,.235)*(glow+lens)*rise;
      alpha+=.19*glow*rise;
      gl_FragColor=vec4(col,clamp(alpha,.0,.98));
    }`;
  const quillVS=`
    attribute vec2 uv;
    attribute vec4 root,tip,arch,style;
    uniform vec3 view;
    varying vec2 st;
    varying vec3 surface;
    varying vec4 traits;
    void main(){
      float u=uv.x,v=uv.y;
      vec3 p=mix(mix(root.xyz,arch.xyz,u),mix(arch.xyz,tip.xyz,u),u);
      vec3 tangent=normalize(mix(arch.xyz-root.xyz,tip.xyz-arch.xyz,u));
      vec2 perp=vec2(-tangent.y,tangent.x)*style.w;
      float section=pow(max(.0,sin(3.14159265*pow(u,.81))),.674)*(.918-.26*v);
      float twist=arch.w+.51*(u-.44)+.16*sin(style.x+5.*u);
      float rise=.32-.51*abs(v)+.085*cos(3.*v)+v*sin(twist);
      float wid=section*root.w;
      p.xy+=perp*v*wid*cos(twist);
      p.z+=rise*wid;
      vec3 lateral=vec3(perp*cos(twist),sin(twist)-.51*sign(v)-.22*sin(3.*v));
      surface=normalize(cross(tangent,lateral))*style.w;
      float z=1.-p.z/view.z;
      gl_Position=vec4(2.*p.x/view.x-1.,1.-2.*p.y/view.y,-p.z/view.z,z);
      st=uv;
      traits=vec4(style.xyz,tip.w);
    }`;
  const quillFS=`
    precision highp float;
    varying vec2 st;
    varying vec3 surface;
    varying vec4 traits;
    uniform sampler2D lattice;
    uniform float t;
    void main(){
      float u=st.x,v=st.y,a=abs(v);
      // The vane is combed along curved barbs that split at irregular intervals.
      float strand=u-.13*a*(1.-.55*u)+.041*a*a+.009*sin(u*18.+traits.x)*a;
      vec2 coord=vec2(strand*traits.y,traits.x+sign(v)*.051);
      vec3 hair=texture2D(lattice,coord).rgb;
      vec3 tuft=texture2D(lattice,coord*vec2(.19,1.)).rgb;
      float crack=smoothstep(.67,.93,tuft.x)*smoothstep(.41,.61,hair.g);
      float margin=1.-a-.35*crack-.085*hair.b;
      float edge=smoothstep(.0,.133,margin);
      float rachis=exp(-a*46.)*(1.-u);
      float shadow=smoothstep(.14,.79,u)*(.72+.28*smoothstep(-.94,.34,v));
      vec3 N=normalize(surface);
      float light=dot(N,normalize(vec3(.15*sin(t*.63),-.86,.53)));
      float sheen=pow(max(.0,dot(N,normalize(vec3(-.1,-.46,.83)))),9.);
      float sun=pow(max(.0,dot(N,normalize(vec3(.19,-.69,.74)))),4.);
      float gilded=traits.z;
      vec3 pearl=mix(vec3(.33,.25,.218),vec3(1.,.956,.842),clamp(.24+.59*light+.26*shadow,0.,1.));
      vec3 brass=mix(vec3(.31,.122,.046),vec3(1.,.72,.34),.36+.55*light);
      vec3 col=mix(pearl,brass,gilded);
      col*=.55+.37*shadow+.165*(hair.r-.47)+.173*(tuft.b-.46);
      col+=vec3(1.,.886,.62)*(.14*sheen+.12*sun+.38*rachis+.09*a*a);
      col+=vec3(.33,.31,.27)*smoothstep(.82,.996,a)*(.44+hair.r);
      col+=vec3(.22,.174,.12)*smoothstep(.72,1.,u);
      col+=vec3(.22,.174,.087)*sin(12.*u+t*2.+traits.x)*gilded*.19;
      float alpha=traits.w*edge*smoothstep(.0,.11,u);
      if(alpha<.027)discard;
      gl_FragColor=vec4(col*alpha,alpha);
    }`;

  // Primary and secondary flight feathers, greater and lesser coverts.
  // Each row rides its own portion of the arm and folds over the row beneath it.
  const feathers=[];
  const rows=[[19,1,.075],[21,.742,.077],[22,.51,.069],[23,.318,.054],[23,.18,.048]];
  for(const side of [-1,1]){
    rows.forEach(([count,reach,thickness],layer)=>{
      for(let i=0;i<count;i++){
        const p=(i+r(.09,.9)*.36)/(count-.69),a=phaseOf(p,layer);
        const rootX=.035+p*.523,rootY=.018-.229*sin(p*1.86)-.036*p;
        const endX=.124+.91*p**1.12,endY=.421-.153*p+.057*sin(5.75*p)-.475*p**3-.181*p**11;
        const factor=reach*r(.95,1.04);
        feathers.push({p,side,layer,a,rootX,rootY,dx:(endX-rootX)*factor,dy:(endY-rootY)*factor,
          width:thickness*r(.91,1.1)*(.74+.33*sin(p*PI)),tilt:r(-.48,.53),
          birth:.18+layer*.094+p*.71+r(0,.29),gilded:(layer===4||i%8===3)?r(.44,.92):r(.0,.135)});
      }
    });
  }
  function phaseOf(p,layer){return 7*p+seed+1.41*layer+r(0,.53);}
  const drift=Array.from({length:w<600?18:33},(_,i)=>({
    side:i%2===0?-1:1,a:r(0,tau),x:r(.19,.566),birth:r(1.05,8.45),life:r(3.85,7),
    spin:r(.56,1.34),size:r(.068,.195)*(i%6===2?1.49:1),near:r(.02,.21)
  }));
  const stride=16,params=new Float32Array((feathers.length+drift.length)*stride);
  let count=0;
  function quill(x,y,z,size,tx,ty,tz,alpha,mx,my,mz,tilt,a,fibres,gold,side){
    if(alpha<.015)return;
    const j=count++*stride;
    params[j]=x;params[j+1]=y;params[j+2]=z;params[j+3]=size;
    params[j+4]=tx;params[j+5]=ty;params[j+6]=tz;params[j+7]=alpha;
    params[j+8]=mx;params[j+9]=my;params[j+10]=mz;params[j+11]=tilt;
    params[j+12]=a;params[j+13]=fibres;params[j+14]=gold;params[j+15]=side;
  }
  function pose(t,cx,cy){
    count=0;
    const unit=min(span,h*.68);
    for(const f of feathers){
      const {p,side,layer,a,rootX,rootY,dx,dy}=f,age=t-f.birth;
      if(age<0)continue;
      const beat=sin(1.51*t+.41*p+.02*a),sweep=sin(1.51*t-.83*p-.09*layer);
      const opened=smooth(age/(1.53+.47*p))*smooth((11.99-t-p*.68)/1.57);
      const tilt=(1.-opened)*1.04-.087*beat;
      const ex=cos(tilt),ey=sin(tilt);
      const sx=rootX*span,sy=rootY*unit+.061*unit*p*beat;
      const x=cx+side*(ex*sx-ey*sy),y=cy+ex*sy+ey*sx;
      const z=(.035*layer+p*.079*sweep)*unit;
      const angle=tilt+(1.-opened)*(.35-p*.71)+.106*sweep;
      const fx=dx*span,fy=dy*unit;
      const dx1=max(0,fx*cos(angle)-fy*sin(angle)),dy1=fx*sin(angle)+fy*cos(angle);
      const tx=x+side*dx1,ty=y+dy1;
      const tz=z+unit*(.022+.105*beat+.026*sin(a+3.28*t));
      const arc=unit*(.04+.101*p)*(.97-.2*layer);
      const mx=x+side*(.534*dx1+.83*arc),my=y+.46*dy1-.69*arc;
      const opacity=smooth(age/.71)*(.14+.86*smooth(age/1.65))*smooth((11.85-t-.38*p)/1.21);
      quill(x,y,z,unit*f.width,tx,ty,tz,opacity,mx,my,z+.1*unit,f.tilt+.27*beat,a,.65+abs(f.dy)*.44,f.gilded,side);
    }
    for(const f of drift){
      const u=(t-f.birth)/f.life;
      if(u<0||u>1)continue;
      const a=f.a+u*tau*f.spin,len=f.size*short;
      const x=cx+f.side*w*(f.x+.097*sin(a)),y=-.15*h+1.35*h*u+.041*h*sin(a*2);
      const z=f.near*focus+.043*focus*sin(a*2);
      const rot=sin(a*1.14)*1.06+f.side*1.72,dx=len*cos(rot),dy=len*sin(rot);
      const alpha=smooth(u*7)*smooth((1-u)*6);
      quill(x,y,z,.139*len,x+dx,y+dy,z+.28*len*sin(a),alpha,x+.46*dx-.22*dy,y+.45*dy+.22*dx,z+.12*len,
        1.35*sin(a*1.35),f.a,len/400,.09,f.side);
    }
  }
  function aviary(){
    const shaft=program(skyVS,skyFS),wing=program(quillVS,quillFS);
    if(!shaft||!wing)return null;
    gl.activeTexture(gl.TEXTURE0);noise();
    const grid=buffer(),index=buffer(),verts=[],faces=[],cols=6,steps=15;
    for(let i=0;i<=steps;i++)for(let j=0;j<=cols;j++){
      verts.push(i/steps,2*j/cols-1);
      if(i===steps||j===cols)continue;
      const a=i*(cols+1)+j;
      faces.push(a,a+1,a+cols+1,a+1,a+cols+1,a+cols+2);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,grid);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
    const loc=(p,keys)=>Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(p,k)]));
    const A=loc(shaft,['view','guard','t','seed','sun']),B=loc(wing,['view','t']);
    const [uv,root,tip,arch,style]=['uv','root','tip','arch','style'].map(k=>gl.getAttribLocation(wing,k));
    return (t,cx,cy,H)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
      gl.useProgram(shaft);gl.uniform2f(A.view,w,h);
      gl.uniform3f(A.guard,cx,cy,H);gl.uniform1f(A.seed,seed);gl.uniform1f(A.sun,sun);
      gl.uniform1f(A.t,t);quad(shaft);
      gl.useProgram(wing);
      gl.uniform3f(B.view,w,h,focus);gl.uniform1f(B.t,t);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER,grid);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
      gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,8,0);
      for(const loc of [root,tip,arch,style])gl.disableVertexAttribArray(loc);
      for(let i=0;i<count;i++){
        const j=i*stride;
        gl.vertexAttrib4f(root,params[j],params[j+1],params[j+2],params[j+3]);
        gl.vertexAttrib4f(tip,params[j+4],params[j+5],params[j+6],params[j+7]);
        gl.vertexAttrib4f(arch,params[j+8],params[j+9],params[j+10],params[j+11]);
        gl.vertexAttrib4f(style,params[j+12],params[j+13],params[j+14],params[j+15]);
        gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
      }
      gl.disableVertexAttribArray(uv);
    };
  }
  const render=gl&&aviary();
  if(gl&&!render)return null;
  function featherFallback(t,cx,cy,H){
    const g=ctx.createRadialGradient(w*(.5+sun),-.16*h,0,w*(.5+sun),-.16*h,h*1.36);
    g.addColorStop(0,'#fff5c9');g.addColorStop(.51,'#ffd0823f');g.addColorStop(1,'#c0853600');
    ctx.globalAlpha=smooth(t/2.42);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(let i=0;i<count;i++){
      const j=i*stride,x=params[j],y=params[j+1],dx=params[j+4]-x,dy=params[j+5]-y;
      const len=hypot(dx,dy),a=params[j+11],size=params[j+3]*cos(a),tip=params[j+14]>.4;
      if(len<1)continue;
      const mid=((params[j+9]-y)*dx-(params[j+8]-x)*dy)/len;
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
      ctx.globalAlpha=params[j+7];
      const sheen=ctx.createLinearGradient(0,mid*.5-size,0,mid*.5+size);
      sheen.addColorStop(0,tip?'#fffac9':'#fffef9');sheen.addColorStop(.47,tip?'#d0a55f':'#d4bea6');
      sheen.addColorStop(.5,'#fff7dd');sheen.addColorStop(.54,tip?'#b8843d':'#ba9a71');sheen.addColorStop(1,'#735037');
      ctx.fillStyle=sheen;ctx.beginPath();ctx.moveTo(0,0);
      ctx.quadraticCurveTo(len*.41,mid-size*2,len,0);ctx.quadraticCurveTo(len*.45,mid+size*1.57,0,0);ctx.fill();
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(len*.44,mid,len,0);
      ctx.strokeStyle='#fff6dfb2';ctx.lineWidth=.6;ctx.stroke();ctx.restore();
    }
    glow(cx,cy,H*.91,.64);
  }
  const motes=Array.from({length:w<600?244:540},(_,i)=>({
    x:r(-.54,.54),y:r(-.52,.64),size:i%17===0?r(6,17):r(.47,1.86),
    life:r(2.84,6.71),phase:r(0,9.5),start:r(.03,3.53),speed:r(.25,.73)
  }));
  const shine=document.createElement('canvas');shine.width=shine.height=128;
  const pen=shine.getContext('2d'),g=pen.createRadialGradient(64,64,0,64,64,64);
  for(const [p,c] of [[0,'#fff'],[.046,'#fff6dcee'],[.15,'#ffdf97b4'],[.43,'#f6b5433a'],[1,'#f3942100']])g.addColorStop(p,c);
  pen.fillStyle=g;pen.fillRect(0,0,128,128);
  function glow(x,y,rad,alpha,ry=rad){
    ctx.globalAlpha=min(1,max(0,alpha));
    ctx.drawImage(shine,x-rad,y-ry,rad*2,ry*2);
  }
  // Two carved attendants emerge through broken sunlight. The front flock
  // takes off from the altar in succession, independent from the great wings.
  const sunSide=sun<0?-1:1;
  const procession=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      if(motion.w<.5){
        // The bowed heads move very slightly, like waking stone.
        float neck=smoothstep(.255,.329,p.y)*(1.-smoothstep(.084,.128,abs(p.x)));
        R=pitch(neck*(.14*motion.x-.23*motion.y));
        vec3 hinge=vec3(0.,.287,.018);
        p=hinge+R*(p-hinge);
      }else{
        float d=abs(p.x),side=sign(p.x);
        float joint=smoothstep(.069,.128,d)*smoothstep(-.193,-.076,p.y);
        float lift=motion.x-.93*max(.0,d-.182)+p.z*.39;
        float elbow=(.54*sin(lift)-.385)*joint;
        float wrist=smoothstep(.184,.39,d)*sin(lift-1.05)*.36;
        vec3 h=vec3(.082*side,.013,0.);
        mat3 A=roll(wrist*side);
        vec3 k=vec3(.227*side,.092,.0);
        p=k+A*(p-k);
        R=roll(side*elbow)*pitch(joint*.15*cos(lift));
        p=h+R*(p-h);R=R*A;
        p.z+=.05*joint*cos(lift);
        p.y+=.013*cos(motion.x);
      }
      float u=hash(point);
      energy=u;
      if(motes==1){
        p.y+=motion.z*(.12+.61*u);
        p.xz+=motion.z*(.03+.14*u)*vec2(sin(u*131.),cos(u*131.));
        gl_PointSize=.75+2.4*u;
        energy*=.16*motion.z;
      }
    }`,`
    vec3 sparks(){return vec3(1.,.77,.34);}
    vec4 shade(){
      vec3 L=normalize(vec3(-light.x,.84,.39));
      float marble=1.-motion.w;
      float d=sat(dot(L,N)*.7+.34);
      float gilded=smoothstep(.15,.34,albedo.r-albedo.b);
      vec3 o=albedo*albedo*.68+.32*albedo;
      vec3 c=o*mix(vec3(.31,.219,.154),vec3(1.4,1.24,1.08),d);
      c+=o*vec3(1.,.8,.43)*(.7*rim*rim+.21*spec(L,18.));
      c+=vec3(1.,.91,.56)*spec(L,114.)*(gilded+1.24-rough);
      c+=vec3(1.,.87,.59)*motion.w*(.29*sat(.74-dot(L,N))+.1)*(1.-smoothstep(.02,.14,-local.y));
      float value=noiseAt(local.xy*8.+local.z*12.).r;
      float ray=noiseAt(vec2(27.*(local.x+.22*light.x*local.y)-1.05*t,light.w)).b;
      float u=local.y+.51-light.y+(.22*value+.15*ray)*marble;
      c+=vec3(1.,.73,.27)*marble*(bell(13.*u)*.88+light.z*(.17+.84*ray*ray));
      float alpha=smoothstep(-.11,.104,u);
      alpha*=mix(1.,smoothstep(-.485,-.29,local.y),marble);
      float fog=smoothstep(.14,.44,-world.z/focus);
      c=mix(c,vec3(.83,.628,.354),.43*fog);
      return vec4(c,alpha*swordGap(.035,.22,.113));
    }`);
  const statue=procession&&procession('radiance-seraph'),dove=procession&&procession('radiance-dove');
  const choirs=[[-1,r(.1,.34),r(.53,.77)],[1,r(.1,.34),r(.5,.78)]];
  const birds=Array.from({length:7},(_,i)=>({
    side:(i%2?1:-1)*sunSide,launch:[1.3,1.71,2.24,4.06,5.18,6.29,7.19][i]+r(-.16,.14),
    span:r(3.12,4.26),size:(i===3||i===6)?.26:r(.126,.188),
    flap:r(15,20),bank:r(.17,.32),phase:r(0,tau)
  }));
  spatial([[0,0],[.85,.19*sunSide],[2.05,-.29*sunSide],[3.7,.32*sunSide],
    [5.5,-.18*sunSide],[6.47,.318*sunSide],[8.92,-.28*sunSide],[10.24,.056*sunSide],[12,0]]);
  function blessing(t,b){
    if(!statue)return;
    const narrow=w<.95*h;
    for(const [side,lag,tilt] of choirs){
      const age=t-lag-(side===sunSide?.54:1.17);
      const rise=smooth(age/2.08),out=smooth((t-8.55-.44*side*sunSide)/2.31);
      if(rise<=0||out>=1)continue;
      const swell=.81*bell((t-2.76)*2)+bell((t-9)*1.84);
      const size=min(h*.63,w*.744);
      const reach=min(w*(narrow?.309:.298),.65*h);
      const x=b.x+side*reach*(1.04-.05*rise),y=.647*h+size*((1-rise)*.27-.099*out+.011*cos(t*1.45+lag));
      const at=[x,y,-.036*short,size];
      const rot=[-side*(tilt+.092*(1-rise)),.031,-side*.016,-side];
      const opacity=statue(t,b,at,rot,[rise,smooth((t-5.22)/2.34),out,0],
        [side,1.2*(1-rise)+1.22*out-.12,swell,lag],.986*smooth(4*rise)*smooth(4*(1-out)),focus,out>.06);
      if(!opacity)continue;
      const [X,Y,L]=landmark(at,rot,focus,0,.383,.056);
      const light=opacity*smooth((rise-.58)*3.1)*(1-out);
      glow(X,Y,L*.27,light*(.108+swell*.07));
      // Broken gold leaf in the aureoles reflects the great wing above it.
      ctx.save();ctx.translate(X,Y);ctx.scale(.84,1);
      for(let i=0;i<2;i++){
        ctx.strokeStyle=i?'#ffefd1':'#fce294';
        ctx.lineWidth=i?.78:1.46;
        ctx.globalAlpha=light*(.54+.27*swell);
        ctx.beginPath();ctx.arc(0,0,(.112+.012*i)*L,0,tau);ctx.stroke();
      }
      for(let i=0;i<56;i++){
        const a=i*tau/56+side*.098*t;
        const len=(.132+(i%7?.009:.031))*L;
        ctx.globalAlpha=light*(.24+.56*max(0,cos(3*a+t*1.61)));
        ctx.beginPath();ctx.moveTo(.124*L*cos(a),.124*L*sin(a));
        ctx.lineTo(len*cos(a),len*sin(a));ctx.stroke();
      }
      ctx.restore();
      const [px,py]=landmark(at,rot,focus,0,.237,.185);
      glow(px,py,.114*L,light*(.57+swell*.58));
      glow(px,py,.18*L,light*swell,.005*L);
    }
    const path=min(h,w*.97);
    for(const bird of birds){
      const u=(t-bird.launch)/bird.span;if(u<0||u>=1)continue;
      const a=bird.phase+u*PI*1.53,m=bird.side;
      const x=b.x+m*w*(.079+.421*u+.061*sin(a));
      const y=h*(.926-1.09*u+.053*sin(a-.54));
      const Z=(u*.58-.21)*focus;
      const at=[x,y,Z,bird.size*path];
      const pose=[m*(.49+.41*cos(a)),.26+.18*cos(t*2+bird.phase),m*bird.bank*sin(a),1];
      dove(t,b,at,pose,[bird.phase+u*bird.span*bird.flap,0,0,1],
        [m,-.3,1,bird.phase],smooth(6*u)*smooth(6*(1-u)),focus);
    }
  }
  return (t,b)=>{
    const H=b.height,x=b.x,y=b.y+.219*H;
    pose(t,x,y);
    (render||featherFallback)(t,x,y,H);
    ctx.globalCompositeOperation='lighter';
    blessing(t,b);
    for(const m of motes){
      if(t<m.start)continue;
      const f=(t-m.start)%m.life/m.life,a=m.phase+f*tau;
      const X=x+m.x*w+sin(a)*short*.045,Y=y+m.y*h+short*(.23-f*m.speed)+cos(1.7*a)*short*.018;
      const brightness=sin(f*PI)*(.32+.68*sin(a*2)**4);
      if(m.size>2)glow(X,Y,m.size,brightness*.54);
      else{
        ctx.fillStyle='#fff1ad';ctx.globalAlpha=brightness;
        ctx.beginPath();ctx.arc(X,Y,m.size*.67,0,tau);ctx.fill();
        if(m.size>1.34)glow(X,Y,6*m.size,brightness*.9);
      }
    }
    const power=.62+.27*sin(2.67*t)+.32*bell((t-2.75)*2.);
    for(const [dx,dy,rad] of [[0,0,.28],[-.133,.01,.042],[.133,.01,.042],[0,-.176,.08],[0,.65,.18]]){
      glow(x+dx*H,y+dy*H,rad*H,power);
    }
    glow(x,y,H*.994,power*.88,H*.014);
    glow(x,y,H*.015,.59,H*.414);
    for(let i=0;i<3;i++){
      const u=(t*.338+i/3)%1;
      glow(x,y+H*(.638-.621*u),H*.071,sin(PI*u)*.7,H*.17);
    }
    for(let i=0;i<2;i++){
      const f=(t*.19+i*.5)%1;
      glow(x+(x-w*(.5+sun))*(f+.24),y+H*f,H*.054,sin(PI*f)*.29);
    }
  };
});
