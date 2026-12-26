// XLIII · 청색 지성의 칼날
'use strict';
ArmoryNature('logic',({w,h,gl,ctx,random:r,smooth,program,buffer,atmosphere})=>{
  const {PI,cos,sin,min,max,abs,hypot}=Math,S=min(w,h),seed=r(0,47),tau=2*PI;
  const board=gl&&atmosphere(`
    void main(){
      vec2 b=(view*uv-blade.xy)/blade.z;
      float side=abs(uv.x-.5)*2.;
      float safe=smoothstep(.032,.25,abs(b.x)+max(0.,abs(b.y-.5)-.33));
      vec2 p=(uv-.5)*view/min(view.x,view.y);
      vec2 q=p*(9.-uv.y*2.)+seed;
      vec2 k=floor(q),u=fract(q)-.5;
      vec3 n=field(k*13.);
      vec3 metal=field(p*156.);
      float seam=smoothstep(.425,.491,max(abs(u.x),abs(u.y)));
      float row=fract((u.y+max(.0,u.x-.12))*16.+n.x);
      float strip=bell((row-.47)*9.);
      float lines=strip*(1.-seam)*smoothstep(.11,.28,n.y);
      float pin=bell((length(abs(u)-.341)-.029)*62.);
      float light=bell((side+.44*uv.y-1.-.37*cos(1.67*time))*8.);
      vec3 pcb=vec3(.021,.045,.081)+vec3(.068,.092,.128)*(.54+n.y+.28*metal.z+light*.67);
      pcb+=vec3(.53,.38,.21)*(.34*lines+.57*pin);
      pcb*=1.-seam*.86;
      float t=time-1.71*length(p)+n.z*.32;
      float scan=bell((fract(.27*time+side*.61+.24*uv.y)-.41)*18.);
      vec3 cyan=vec3(.04,.67,1.);
      pcb+=cyan*(.17*scan+.19*light+.084*seam);
      float a=smoothstep(.0,.91,t)*safe*.93;
      float charge=bell(length(b-vec2(.0,.208))*21.)*(.63+.22*sin(9.*time));
      float slit=bell(b.x*161.)*smoothstep(.21,.26,b.y)*(1.-smoothstep(.74,.89,b.y));
      gl_FragColor=vec4(pcb*a+cyan*(charge+slit*(.37+.57*sin(time*9.-b.y*27.))),a);
    }`,seed);
  const vert=`
    attribute vec3 pos,norm;
    attribute float layer;
    uniform vec4 base;
    uniform vec2 angle,view;
    varying vec3 N,P;
    varying float metal;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 turn(vec3 p){p.yz=rot(angle.x)*p.yz;p.xz=rot(angle.y)*p.xz;return p;}
    void main(){
      P=pos;N=turn(norm);metal=layer;
      vec3 v=turn(pos);
      vec2 px=base.xy+v.xy*base.z/(1.-v.z*.29);
      gl_Position=vec4(px/view*vec2(2.,-2.)+vec2(-1.,1.),base.w-v.z*.34,1.);
    }`;
  const material=`
    precision highp float;
    varying vec3 N,P;
    varying float metal;
    uniform float time,power,fade;
    uniform sampler2D lattice;
    float bell(float x){return exp(-x*x);}
    void main(){
      vec3 ref=reflect(vec3(0.,0.,-1.),normalize(N));
      vec3 dust=texture2D(lattice,P.xy*.84+P.z).rgb-.5;
      float sky=smoothstep(-.65,.66,-ref.y);
      float window=bell((ref.x-.43*ref.y+.42*cos(time*1.71)+P.x*.65)*9.);
      float spec=pow(max(0.,dot(ref,normalize(vec3(.44,-.81,.91)))),35.);
      float x=max(abs(P.x),abs(P.y));
      vec3 silver=vec3(.76,.843,.98),gold=vec3(.93,.622,.171),cyan=vec3(.025,.61,1.);
      vec3 base=metal<.5?vec3(.044,.063,.092):metal<1.5?gold:metal<2.5?silver:cyan;
      float steel=metal<.5?.18:.89;
      vec3 col=base*(.28+.64*sky+.19*dust.y)+silver*(.72*spec+.57*window)*steel;
      if(metal<.5){
        float mark=bell((fract((P.x+max(.0,x-.19))*59.)-.54)*6.);
        col+=silver*.071*mark+cyan*bell((x-.271)*117.)*(.37+.53*power);
      }
      if(metal>2.5){
        float gate=fract(21.*(P.x+P.y)-time*.76);
        col=cyan*(.33+.77*power+.48*window+.29*gate)+vec3(.52,.87,1.)*power*bell(x*7.);
      }
      gl_FragColor=vec4(col*fade,fade);
    }`;
  // Ceramic substrate, metallized bevels, offset pins and a glazed logic die.
  function processor(){
    const data=[];
    function face(a,b,c,d,n,m){for(const p of [a,b,c,c,d,a])data.push(...p,...n,m);}
    function slab(x,y,z,X,Y,Z,m,edge=.006){
      const row=(w,h,d)=>[[-w,-h],[w,-h],[w,h],[-w,h]].map(([a,b])=>[x+a,y+b,d]);
      const bottom=row(X,Y,z),lip=row(X,Y,z+Z-edge),top=row(X-edge,Y-edge,z+Z);
      face(...top,[0,0,1],m);
      for(let i=0;i<4;i++){
        const j=(i+1)%4,n=[sin(PI*i/2),-cos(PI*i/2),0];
        face(bottom[i],bottom[j],lip[j],lip[i],n,m);
        face(lip[i],lip[j],top[j],top[i],[n[0],n[1],1],m);
      }
    }
    slab(0,0,-.106,.48,.48,.136,0,.018);
    slab(0,0,.031,.43,.43,.042,1,.009);
    slab(0,0,.073,.415,.415,.044,0,.017);
    slab(0,0,.117,.209,.209,.013,2);
    slab(0,0,.131,.188,.188,.029,0);
    slab(0,0,.16,.152,.152,.042,3,.023);
    for(let i=-8;i<=8;i++)for(const s of [-1,1]){
      const u=i*.051;
      slab(u,.531*s,-.09,.012,.077,.043,1,.004);
      slab(.531*s,u,-.09,.077,.012,.043,1,.004);
      if(abs(i)>5)continue;
      for(const swap of [0,1]){
        const x=swap?.341*s:u,y=swap?u:.341*s;
        slab(x,y,.117,swap?.033:.013,swap?.013:.033,.016,i%4?1:3,.004);
      }
    }
    const vb=buffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    return {vb,n:data.length/7};
  }
  function gpu(){
    const p=program(vert,material);if(!p)throw Error('Logic substrate unavailable');
    const mesh=processor(),attr=['pos','norm','layer'].map(k=>gl.getAttribLocation(p,k));
    const loc=k=>gl.getUniformLocation(p,k),angle=loc('angle'),base=loc('base'),fade=loc('fade'),power=loc('power'),time=loc('time');
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);gl.uniform1i(loc('lattice'),0);
    return (t,b,list)=>{
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);board(t,b);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
      gl.useProgram(p);gl.uniform1f(time,t);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);
      attr.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,12*i);});
      for(const m of list){
        gl.uniform4f(base,m.x,m.y,m.size,m.z);gl.uniform2f(angle,m.pitch,m.yaw);
        gl.uniform1f(fade,m.a);gl.uniform1f(power,m.power);
        gl.drawArrays(gl.TRIANGLES,0,mesh.n);
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  function fallback(t,b,list){
    ctx.fillStyle='#07182cbd';ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();ctx.globalAlpha=m.a;ctx.translate(m.x,m.y);ctx.scale(m.size*cos(m.yaw),m.size*cos(m.pitch));
      ctx.fillStyle='#bda477';
      for(let i=0;i<4;i++){
        for(let j=-8;j<=8;j++)ctx.fillRect(j*.052,.44,.019,.16);
        ctx.rotate(PI*.5);
      }
      for(const [d,c] of [[.48,'#050914'],[.41,'#ac7936'],[.392,'#162747'],[.24,'#cfcebd'],[.22,'#121521'],[.16,'#42cdff']]){
        ctx.fillStyle=c;ctx.fillRect(-d,-d,2*d,2*d);
      }
      ctx.restore();
    }
  }
  const paint=gl?gpu():fallback,chips=[];
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const primary=j===0,y=(w<680?[.399,.144,.786,.299,.612]:[.467,.146,.807,.323,.636])[j];
    const X=[.271,.418,.417,.473,.46][j]+r(-.021,.021);
    chips.push({s,j,X:w<680&&primary?.327:X,Y:y+r(-.034,.034),phase:r(0,tau),z:primary?-.34:.13,
      size:min(S*(primary?.243:.117),w*(primary?.207:.104)),birth:.75+.51*j+.34*s});
  }
  const spark=document.createElement('canvas');spark.width=spark.height=80;
  const c=spark.getContext('2d'),grad=c.createRadialGradient(40,40,0,40,40,40);
  grad.addColorStop(0,'#fff');grad.addColorStop(.11,'#befaffed');grad.addColorStop(.32,'#15caff98');grad.addColorStop(.99,'#0072ff00');
  c.fillStyle=grad;c.fillRect(0,0,80,80);
  function flare(x,y,d,h,a){ctx.globalAlpha=a;ctx.drawImage(spark,x-d,y-h,2*d,2*h);}
  // Walk by arc length so packets cross bends without changing speed.
  function line(points,progress,packet,intensity){
    let length=0;
    for(let i=1;i<points.length;i++)length+=hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
    function walk(start,end){
      let at=0,X,Y;ctx.beginPath();
      for(let i=1;i<points.length;i++){
        const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y,d=hypot(dx,dy)||.01;
        if(at<end&&at+d>start){
          const u=max(0,(start-at)/d),v=min(1,(end-at)/d);
          ctx.moveTo(x+u*dx,y+u*dy);X=x+v*dx;Y=y+v*dy;ctx.lineTo(X,Y);
        }
        at+=d;
      }
      ctx.stroke();return [X,Y];
    }
    ctx.globalAlpha=.53*intensity;ctx.lineWidth=.87;ctx.strokeStyle='#49a5d4';walk(0,length*progress);
    const head=length*min(packet,progress);
    if(head<1)return;
    ctx.globalAlpha=.24*intensity;ctx.lineWidth=5;ctx.strokeStyle='#0085ff';walk(head-47,head);
    ctx.globalAlpha=.79*intensity;ctx.lineWidth=1.41;ctx.strokeStyle='#65efff';const [x,y]=walk(head-33,head);
    flare(x,y,9,9,intensity);
  }
  return (t,b)=>{
    const list=[];
    for(const m of chips){
      const u=t-m.birth,a=smooth(u/1.5)*(1-smooth((t-9.41-.14*m.j)/1.67));
      if(!a)continue;
      m.x=w*(.5+m.s*(m.X+.3*(1-a)));m.y=h*(m.Y+.028*sin(t*1.14+m.phase));
      m.pitch=.31+.19*cos(t*.96+m.phase)+.76*(1-a);
      m.yaw=m.s*(.41+.25*cos(t*1.47+m.phase)+.56*(1-a));
      m.a=a;m.power=.49+.49*sin(t*4.+m.phase);list.push(m);
    }
    paint(t,b,list);ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const m of list){
      const u=t-m.birth,Sz=m.size;
      const root=chips[m.s<0?0:5];
      const sourceX=m.j?root.x+m.s*root.size*.51:b.x;
      const sourceY=m.j?root.y:b.y+b.height*.208;
      const cap=w<680?3:m.j?3:6;
      for(let i=-cap;i<=cap;i++){
        const q=i*min(8,Sz*.045),x=m.x-m.s*Sz*.556*cos(m.yaw),y=m.y+q;
        const a=sourceX,c=sourceY+q,d=x-a,f=y-c;
        const bend=min(abs(d)*.4,abs(f)*.56);
        const mid=a+d*.481+q*.68;
        const next=mid+Math.sign(d)*bend;
        const points=[[a,c],[mid,c],[next,c+Math.sign(f)*bend],[next,y],[x,y]];
        line(points,smooth((u-.04*abs(i))/.99),(u*.61+.149*i+.053*m.phase+4)%1,m.a*(i%2?.61:.93));
        const startX=m.x+m.s*Sz*.563*cos(m.yaw);
        const lift=q*2.91+sin(m.phase+i)*.053*h;
        line([[startX,y],[startX+m.s*Sz*.21,y],[startX+m.s*(Sz*.21+abs(lift)),y+lift],[m.s>0?w:0,y+lift]],
             smooth((u-.55)/.94),(u*.79+.13*i+4)%1,m.a*.73);
      }
      const coreX=m.x-.211*Sz*sin(m.yaw),coreY=m.y-.213*Sz*sin(m.pitch);
      flare(coreX,coreY,Sz*.43,Sz*.43,m.a*(.52+.39*m.power));
      flare(coreX,coreY,Sz*.93,Sz*.021,m.a*m.power);
    }
    const Y=b.y+b.height*.208;
    flare(b.x,Y,S*.154,S*.154,.67);flare(b.x,Y,S*.33,S*.009,.74);
  };
});
