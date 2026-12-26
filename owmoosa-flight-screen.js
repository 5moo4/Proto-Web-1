// XLVII · 창공의 날개
'use strict';
ArmoryNature('flight',({w,h,gl,ctx,random,smooth,atmosphere,program,buffer})=>{
  const {sin,cos,PI,min,max,abs,hypot,exp}=Math;
  const S=min(w,h),seed=random(.3,95),tau=2*PI,lean=random(-.079,.079);
  const beat=random(2.39,2.83),span=min(w*(w<h?.403:.431),.699*h),rise=min(h*.61,span*(w<h?1.09:.62));
  const feathers=[],drift=[];
  // Outer primaries, secondaries and three ranks of overlapping coverts.
  // The feather roots follow the humerus and wrist. Their tips trail the
  // downstroke by an increasing amount towards the distal joint.
  for(const [rank,n,ratio,width] of [[0,19,1,.062],[1,22,.707,.051],[2,28,.447,.038],[3,32,.27,.026],[4,36,.174,.016]]){
    for(let i=0;i<n;i++){
      const u=(i+random(.09,.86))/n;
      feathers.push({
        u,rank,phase:random(0,tau),width:span*width*random(.886,1.19),
        length:ratio*random(.943,1.043),tip:random(-.019,.021),
        twist:random(-.27,.16),tint:random(.892,1.053),bend:random(.83,1.19)
      });
    }
  }
  for(let i=0;i<157;i++)drift.push({
    side:i%2?1:-1,phase:random(0,tau),x:random(.04,.61),birth:random(.41,9.81),
    age:random(1.73,4.67),wave:random(.61,1.72),size:S*random(.006,.041),plume:i%5===0
  });
  const sky=gl?atmosphere(`
    float mass(vec2 q){
      vec3 a=field(q);
      vec3 b=field(q*2.19+a.rg*.81);
      vec3 c=field(q*4.35+b.rb*.94+a.rb*.53);
      vec3 d=field(q*9.63+c.rg*.81+b.gb*.57);
      vec3 e=field(q*19.13+d.gb*.91);
      return a.r+.63*b.g+.35*c.r+.18*d.g+.131*e.r;
    }
    void main(){
      vec2 p=uv*view;
      vec2 q=(p-blade.xy)/blade.z-vec2(0.,.205);
      float edge=smoothstep(.06,.42,abs(uv.x-.5));
      float lift=smoothstep(-.15,2.26,time);
      float v=uv.y+.2;
      float angle=(uv.x-.5)/v+.22;
      float ray=field(vec2(13.*angle+seed,.136*time)).r+
                .32*field(vec2(46.*angle,.202*time+seed)).g;
      vec2 st=p/min(view.x,view.y)*vec2(3.18,4.71)+vec2(seed-.09*time,-.46*time);
      float n=mass(st),sun=mass(st+vec2(.023,-.079));
      float bank=uv.y-.879+.29*edge+.427*n+.065*sin(time*.87);
      float cover=smoothstep(-.19,.097,bank);
      float glare=smoothstep(-.14,.44,n-sun+.078);
      float shaft=pow(smoothstep(-.37,.71,ray),2.)*exp(-uv.y*2.84);
      vec3 clouds=mix(vec3(.411,.571,.808),vec3(1.,.982,.901),glare);
      vec3 air=mix(vec3(.109,.334,.674),vec3(.523,.77,1.),uv.y);
      float veil=lift*(.076+.69*edge+.32*cover);
      vec3 col=mix(air,clouds,cover)*veil*.95;
      col+=vec3(.91,.892,.77)*(shaft*.48+.11*bell(uv.y*4.))*lift;
      float core=bell(length(q)*4.3)*(.34+.13*cos(time*3.16));
      col+=vec3(.47,.71,.94)*core;
      gl_FragColor=vec4(col,min(.87,veil));
    }`,seed):null;
  const vertex=`
    attribute vec2 param;
    attribute vec3 root,tip;
    attribute vec4 shape;
    attribute vec4 material;
    uniform vec2 view;
    uniform float side;
    varying vec4 tint;
    varying vec2 uv;
    varying vec3 N;
    void main(){
      uv=param;tint=material;
      float u=param.x,v=param.y;
      float width=shape.x,twist=shape.y;
      vec3 d=tip-root;
      vec2 n=normalize(vec2(-d.y,d.x))*side;
      vec3 curve=vec3(n*shape.z,shape.w);
      vec3 center=mix(root,tip,u)+curve*u*(1.-u);
      vec3 axis=normalize(d+curve*(1.-2.*u));
      vec3 T=normalize(vec3(-axis.y,axis.x,0.))*side;
      vec3 Z=cross(axis,T)*side;
      float phi=twist+.47*u-.36*v;
      vec3 across=cos(phi)*T+sin(phi)*Z;
      N=cos(phi)*Z-sin(phi)*T;
      float spread=pow(max(.00001,sin(3.141593*pow(u,.77))),.578);
      float vane=width*spread*(1.+.157*v);
      vec3 p=center+across*v*vane;
      p.z+=vane*.13*(1.-abs(v));
      gl_Position=vec4(p.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-p.z/min(view.x,view.y),1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec4 tint;
    varying vec2 uv;
    varying vec3 N;
    uniform float t,side;
    uniform sampler2D lattice;
    float noise(float a,float b){return texture2D(lattice,vec2(a,b)/256.).x-.5;}
    void main(){
      float u=uv.x,v=uv.y,s=abs(v),id=tint.x;
      float slope=(s*.094+.043*v*v)*(1.17-.43*u);
      float barb=(u-slope+.013*sin(6.1*u+id)*v)*tint.w;
      float line=noise(barb,id*137.);
      float gap=noise(.37*barb,47.+id*35.);
      float notch=smoothstep(.21,.49,gap)*(.13+.18*u);
      if(s>.997-.071*line-notch)discard;
      float rachis=(1.-smoothstep(.009,.043,s))*(1.-smoothstep(.58,.96,u));
      vec3 normal=normalize(N+vec3(side*.087*line,.14*gap,.07*line));
      vec3 L=normalize(vec3(side*.45,-.84,.78));
      float lit=max(0.,dot(normal,L));
      float rim=smoothstep(.843,.976,s);
      float tip=smoothstep(.46,.978,u);
      float occlusion=.59+.35*smoothstep(.056,.93,u)+.03*tip;
      float flash=.5+.5*sin(3.14*t-6.*tint.z+1.32*u);
      float shine=pow(max(0.,dot(normal,normalize(L+vec3(0.,0.,1.)))),14.);
      vec3 pearl=mix(vec3(.539,.667,.824),vec3(.996,.944,.828),.14+.66*lit+.2*flash);
      float light=.72+.19*lit+.23*line+.109*gap+.066*sign(v);
      vec3 col=pearl*light*tint.y*occlusion;
      col+=vec3(.88,.938,1.)*(.117*shine+.14*rim+.119*tip+.18*rachis);
      col+=vec3(.11,.126,.138)*flash*tip;
      gl_FragColor=vec4(col,1.);
    }`;
  const steps=19,across=7,n=across*steps,grid=[],indices=[];
  const dynamic=gl?new Float32Array(feathers.length*n*14):null;
  function renderer(){
    const p=program(vertex,fragment);
    if(!p)throw new Error('Wing program unavailable');
    for(let i=0;i<feathers.length;i++)for(let j=0;j<steps;j++)for(let k=0;k<across;k++){
      const a=grid.length/2;
      grid.push(j/(steps-1),k/(across-1)*2-1);
      if(k>0&&j>0)indices.push(a,a-1,a-across,a-across,a-1,a-across-1);
    }
    const vb=buffer(),params=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,params);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(grid),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.useProgram(p);gl.uniform2f(gl.getUniformLocation(p,'view'),w,h);
    const time=gl.getUniformLocation(p,'t'),side=gl.getUniformLocation(p,'side');
    const slots=['param','root','tip','shape','material'].map(key=>gl.getAttribLocation(p,key));
    return {
      begin(t,b){
        gl.disable(gl.DEPTH_TEST);sky(t,b);
        gl.enable(gl.DEPTH_TEST);gl.useProgram(p);gl.uniform1f(time,t);
        for(const slot of slots)gl.enableVertexAttribArray(slot);
        gl.bindBuffer(gl.ARRAY_BUFFER,params);gl.vertexAttribPointer(slots[0],2,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,vb);
        for(let i=1;i<=4;i++)gl.vertexAttribPointer(slots[i],i<3?3:4,gl.FLOAT,false,56,[0,0,12,24,40][i]);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
      },
      wing(sign){
        gl.uniform1f(side,sign);gl.bufferData(gl.ARRAY_BUFFER,dynamic,gl.STREAM_DRAW);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      },
      end(){
        for(const slot of slots)gl.disableVertexAttribArray(slot);
        gl.disable(gl.DEPTH_TEST);
      }
    };
  }
  const gpu=gl?renderer():null;
  function vane(x,y,dx,dy,r,bend,tone){
    const length=hypot(dx,dy);
    if(length<.4)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
    const g=ctx.createLinearGradient(0,0,length,bend);
    g.addColorStop(0,'#5e718a');g.addColorStop(.48,tone>.95?'#dddfdf':'#bfcadd');g.addColorStop(1,'#fffbea');
    ctx.fillStyle=g;ctx.strokeStyle='#52688463';ctx.lineWidth=.63;ctx.beginPath();ctx.moveTo(0,0);
    ctx.bezierCurveTo(length*.17,bend+r*1.6,length*.71,bend+r*.81,length,0);
    ctx.bezierCurveTo(length*.59,bend-r*1.01,length*.23,bend-r,0,0);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(length*.5,bend*1.46,length,0);
    ctx.strokeStyle='#ffffffb9';ctx.stroke();ctx.restore();
  }
  function wing(t,b,side){
    const heart=b.y+b.height*.202,X=b.x+side*b.height*.029;
    const scale=smooth((t-.26)/1.21)*smooth((11.76-t)/1.27);
    const lift=beat*t+side*lean;
    const shoulder=sin(lift)*.116,elbow=sin(lift-.55)*.22,wrist=sin(lift-1.39)*.33;
    const fold=smooth((t-.361)/2.02)*smooth((11.35-t)/1.91);
    let pos=0;
    for(const g of feathers){
      const {u,phase,rank}=g;
      const spread=smooth((t-.26-u*.47)/1.39)*smooth((11.88-u*.36-t)/1.53);
      const v=u*u;
      const arch=.199*sin(u*3.37)+.092*u;
      const ax=.019+.591*u-.071*v;
      const ay=-arch+shoulder*u+elbow*v*.59;
      const length=g.length*(.86+.14*fold);
      const ox=.091+.284*u+.17*v,oy=.401+.214*sin(3.74*u)-.529*v;
      const tx=ax+ox*length;
      const ty=ay+length*(oy+wrist*v+elbow*.12+g.tip+.032*cos(phase+t*4.11));
      const origin=.063+.101*rank+.062*u;
      const twist=g.twist+.25*elbow+.312*cos(lift-.8+u*2.14);
      const bend=-.179*span*length*g.bend*(.54+.84*v)*(1.-1.42*smooth((u-.61)/.32));
      const twistY=(1-fold)*(.29+.24*u);
      const x=X+side*span*scale*(ax*(.43+.57*fold));
      const y=heart+rise*scale*(ay*.98+twistY*u);
      const ex=X+side*span*spread*(tx*(.38+.62*fold));
      const ey=heart+rise*spread*(ty+twistY*(1.+u));
      const r=g.width*scale*(.897+.13*sin(phase+t*1.4))*(.77+.39*u);
      if(gpu){
        const z=S*.23*(origin+.26*sin(u*3.28+lift*.75));
        const points=[x,y,z,ex,ey,z-S*.158*length*(.63+.42*cos(lift-u)),
          r,twist,bend*scale,.057*S*length,phase,g.tint,u,max(39,hypot(ex-x,ey-y)*.72)];
        for(let i=0;i<n;i++){dynamic.set(points,pos);pos+=14;}
      }else vane(x,y,ex-x,ey-y,r,bend*.31*side*scale,g.tint);
    }
    if(gpu)gpu.wing(side);
  }
  const img=document.createElement('canvas');img.width=img.height=96;
  const c=img.getContext('2d'),star=c.createRadialGradient(48,48,0,48,48,48);
  star.addColorStop(0,'#ffffff');star.addColorStop(.19,'#c9fcffcd');
  star.addColorStop(.53,'#76c9ff47');star.addColorStop(1,'#1969c400');
  c.fillStyle=star;c.fillRect(0,0,96,96);
  function light(x,y,r,alpha,ry=r){
    ctx.globalAlpha=min(1,alpha);ctx.drawImage(img,x-r,y-ry,r*2,ry*2);
  }
  return(t,b)=>{
    if(gpu)gpu.begin(t,b);
    else{
      const g=ctx.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#2e82cf8d');g.addColorStop(.52,'#64799607');g.addColorStop(1,'#d0e7ff97');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }
    if(t>.261&&t<11.76){wing(t,b,-1);wing(t,b,1);}
    if(gpu)gpu.end();
    const H=b.height,y=b.y+H*.202;
    for(const p of drift){
      const age=(t-p.birth)/p.age;
      if(age<=0||age>=1)continue;
      const a=p.phase+t*p.wave;
      const x=b.x+p.side*w*(p.x+.103*sin(a)*age);
      const py=y+S*.19*sin(p.phase)+h*(1.07*age-.091)+S*.046*cos(a*2);
      const r=p.size;
      if(p.plume){
        ctx.globalAlpha=.97*sin(age*PI);
        vane(x,py,r*cos(a)*1.87,r*sin(a)*2.04,r*(.17+.24*abs(sin(2.32*a))),r*.37,1);
      }else light(x,py,r*.33,sin(age*PI)*.91);
    }
    ctx.globalCompositeOperation='lighter';
    const pulse=exp(-((t-2.24)**2)*4.2)+.39*exp(-((t-6.31)**2)*3.75);
    light(b.x,y,H*.30,.24+.27*pulse);
    light(b.x,y,span*.81,.41+.26*pulse,H*.012);
    light(b.x,y,H*.029,.28+.37*pulse,H*.648);
    light(b.x,b.y+H*.055,H*.045,.76);
    for(const side of [-1,1]){
      const edge=b.x+side*span*.61;
      light(edge,y+rise*(-.196+.116*sin(t*beat)),span*.379,.27+.38*pulse);
    }
  };
});
