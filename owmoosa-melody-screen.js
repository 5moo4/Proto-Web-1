// L · 황금 현의 찬가 — the drifting notation is decorative.
'use strict';
ArmoryNature('melody',({w,h,gl,ctx,random:r,smooth,program,buffer,atmosphere})=>{
  const {cos,sin,min,max,PI,abs,exp,hypot}=Math,S=min(w,h),tau=PI*2,seed=r(0,53);
  const hall=gl&&atmosphere(`
    void main(){
      vec2 b=(uv*view-blade.xy)/blade.z;
      float side=abs(uv.x-.5)*2.;
      float safe=smoothstep(.05,.264,abs(b.x)+max(.0,abs(b.y-.49)-.34));
      vec2 q=(uv-.5)*view/min(view.x,view.y);
      float pipe=fract(q.x*23.+.027*sin(q.y*3.+time*.71));
      float u=uv.x-.217*uv.y+.041*cos(time*.72);
      float beam=field(vec2(u*29.,seed)).y+.43*field(vec2(u*71.,time*.3)).x;
      vec3 air=field(q*5.7+vec2(time*.31,seed));
      vec3 dust=field(q*18.+air.xy*1.76-.43*time);
      float goldPipe=bell((pipe-.19)*7.)*.61+.19*bell((pipe-.72)*16.);
      vec3 amber=vec3(1.,.61,.167);
      vec3 col=vec3(.163,.046,.029)+amber*(.29+.37*beam+.22*air.b+.14*dust.r)*(1.-.74*uv.y);
      col+=amber*goldPipe*smoothstep(.65,1.,side)*(.28+.27*sin(4.*q.y+air.g));
      float a=smoothstep(.0,1.71,time-.51*side)*safe*.81;
      float dist=length(b-vec2(0.,.202));
      float ring=fract(dist*2.4-time*.87+.5)-.5;
      float wave=bell(ring*27.)*smoothstep(.021,.179,dist)*bell(dist*.96);
      float cord=bell((b.x-.053*cos(41.*b.y-time*3.5))*183.)*(.5+.42*sin(41.*b.y-time*3.5));
      cord*=smoothstep(.231,.34,b.y)*(1.-smoothstep(.81,.92,b.y));
      gl_FragColor=vec4(a*col+amber*(.23*wave+.84*cord),a);
    }`,seed);
  const vs=`
    attribute vec3 position,normal;
    attribute float finish;
    uniform vec2 view;
    uniform vec4 origin;
    uniform vec3 pose;
    uniform float t;
    varying vec3 P,N;
    varying float surface,pulse;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 turn(vec3 p){
      p.yz=rot(pose.x)*p.yz;p.xz=rot(pose.y)*p.xz;p.xy=rot(pose.z)*p.xy;
      return p;
    }
    void main(){
      P=position;N=turn(normal);surface=finish;
      pulse=.0;
      if(finish>3.5){
        float x=fract(t*.69-.118*finish);
        float tension=sin(3.14159*clamp((P.y+.331)/.691,.0,1.));
        pulse=exp(-x*6.9);
        P.x+=tension*sin(142.*x)*.022*pulse;
        P.z+=tension*cos(109.*x)*.012*pulse;
      }
      vec3 p=turn(P);
      vec2 px=origin.xy+p.xy*origin.z/(1.-p.z*.315);
      gl_Position=vec4(px/view*vec2(2.,-2.)+vec2(-1.,1.),origin.w-p.z*.19,1.);
    }`;
  const fs=`
    precision highp float;
    varying vec3 P,N;
    varying float surface,pulse;
    uniform float t,alpha;
    uniform sampler2D grain;
    float bell(float x){return exp(-x*x);}
    void main(){
      vec3 patina=texture2D(grain,P.xy*.29).rgb-.5;
      vec3 n=normalize(N+.027*patina);
      vec3 ref=reflect(vec3(0.,0.,-1.),n);
      vec3 sun=normalize(vec3(.71*cos(.93*t),-.83,.66));
      float spec=pow(max(0.,dot(ref,sun)),34.);
      float rim=pow(max(0.,1.-abs(n.z)),2.);
      float lamp=bell((ref.x-.35*ref.y+.43*cos(t*.93))*9.);
      float slit=bell((abs(ref.y)-.67)*13.);
      float band=.5+.5*sin(13.*ref.x+ref.y*6.+P.x*3.+.79*t);
      vec3 gold=vec3(.971,.524,.091),ivory=vec3(1.,.873,.587);
      vec3 base=surface<.5?gold:surface<1.5?vec3(.265,.108,.049):surface<2.5?ivory:vec3(.143,.026,.015);
      if(surface>3.5)base=ivory;
      vec3 c=base*(.24+.57*max(.0,dot(n,sun))+.42*band+.11*patina.x);
      c+=ivory*(.82*spec+.77*lamp+.47*slit+.27*rim);
      if(surface>3.5)c+=ivory*(.32+1.73*pulse);
      gl_FragColor=vec4(c*alpha,alpha);
    }`;
  // Sweep round and fluted profiles through the carved arms, strings,
  // peg rail and note flags. All of them turn under one moving key light.
  function casting(){
    const vertices=[],indices=[];
    function add(p,n,m){vertices.push(...p,...n,m);}
    function stitch(start,sides){
      for(let i=0;i<sides;i++){
        const a=start+i,b=a+sides+1;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
    function tube(curve,m,rows=28,sides=10,flute=0){
      for(let i=0;i<=rows;i++){
        const u=i/rows,[x,y,z,radius]=curve(u);
        const a=curve(max(.0,u-.002)),b=curve(min(1,u+.002));
        const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const d=hypot(dx,dy,dz)||1,L=hypot(dx,dy)||.0001;
        const base=vertices.length/7;
        for(let j=0;j<=sides;j++){
          const q=j*tau/sides,c=cos(q),s=sin(q);
          const n=[(-dy*c-dx*dz*s/d)/L,(dx*c-dy*dz*s/d)/L,L*s/d];
          const R=radius*(1.+flute*sin(6*q+u*16.1));
          add([x+R*n[0],y+R*n[1],z+R*n[2]],n,m);
        }
        if(i)stitch(base-sides-1,sides);
      }
    }
    function orb(x,y,z,w,h,d,m,roll=0,facets=12){
      for(let i=0;i<=9;i++){
        const q=PI*i/9,a=sin(q),b=cos(q),base=vertices.length/7;
        for(let j=0;j<=facets;j++){
          const t=tau*j/facets,U=a*cos(t),V=a*sin(t),C=cos(roll),D=sin(roll);
          add([x+U*w*C-V*h*D,y+U*w*D+V*h*C,z+b*d],[U/w*C-V/h*D,U/w*D+V/h*C,b/d],m);
        }
        if(i)stitch(base-facets-1,facets);
      }
    }
    for(const s of [-1,1]){
      const arm=u=>s*(.087+.275*sin(1.99*u)+.086*sin(5.86*u));
      tube(u=>[arm(u),.397-.804*u,.026*sin(PI*u),.043+.023*cos(PI*u)],0,51,24,.081);
      for(const f of [-1,1]){
        tube(u=>[arm(u)+f*.023,.398-.798*u,.056+.026*cos(PI*u),.0067],f===1?2:1,39,7);
        tube(u=>[arm(u)+s*.018*cos(24*u+f),.393-.777*u,.067+.019*cos(PI*u),.004],0,65,5);
      }
      const tip=arm(1);
      tube(u=>[tip+s*((.095-.074*u)*cos(8.*u)-.095),-.407-(.095-.074*u)*sin(8.*u),0,.025-.014*u],0,58,13);
      orb(tip-s*.095,-.41,.012,.033,.036,.027,2);
      tube(u=>[s*(.067+.195*u),.401-.224*u*u,.04,.023-.017*u],2,18,8);
      tube(u=>[s*(.032+.175*u),.412-.168*u*u,.053,.011-.006*u],1,18,8);
    }
    tube(u=>[(u-.5)*.598,-.333,.006,.019+.007*cos(u*8*PI)],0,33,12);
    tube(u=>[.414*(u-.5),.303+.106*sin(PI*u),0,.026+.035*sin(PI*u)],0,32,14);
    orb(0,.373,.067,.081,.106,.031,2);
    orb(0,.371,.088,.067,.085,.023,1);
    orb(0,.368,.113,.049,.063,.018,3);
    for(let j=-4;j<=4;j++){
      const x=j*.045,end=.37-.0041*j*j;
      tube(u=>[x,-.333+u*(end+.333),.022,.0038],8+j,21,6);
      orb(x,-.333,.027,.012,.023,.014,2);
      orb(x,end,.038,.014,.013,.011,0);
    }
    const lyre=indices.length;
    orb(-.092,.132,0,.211,.137,.114,0,-.39,17);
    tube(u=>[.084,.132-.72*u,.014,.028-.007*u],0,11,9);
    const first=indices.length;
    tube(u=>[.084+.226*sin(2.26*u),-.581+.428*u,.035*sin(PI*u),.013+.041*sin(PI*u)],0,22,9);
    const vb=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {vb,ib,lyre,plain:first-lyre,flag:indices.length-lyre};
  }
  function gpu(){
    const p=program(vs,fs);if(!p)throw Error('Lyre shader unavailable');
    const mesh=casting(),attr=['position','normal','finish'].map(k=>gl.getAttribLocation(p,k));
    const loc=n=>gl.getUniformLocation(p,n),origin=loc('origin'),angle=loc('pose'),alpha=loc('alpha'),time=loc('t');
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);gl.uniform1i(loc('grain'),0);
    return (t,b,list)=>{
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);hall(t,b);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(p);gl.uniform1f(time,t);gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);
      attr.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,i*12);});
      for(const m of list){
        gl.uniform4f(origin,m.x,m.y,m.size,m.z);gl.uniform3f(angle,m.pitch,m.yaw,m.roll);
        gl.uniform1f(alpha,m.a);gl.drawElements(gl.TRIANGLES,m.lyre?mesh.lyre:m.flag?mesh.flag:mesh.plain,gl.UNSIGNED_SHORT,m.lyre?0:mesh.lyre*2);
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  function fallback(t,b,list){
    ctx.fillStyle='#5b2b136a';ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();ctx.globalAlpha=m.a;ctx.translate(m.x,m.y);ctx.rotate(m.roll);ctx.scale(m.size*cos(m.yaw),m.size*cos(m.pitch));
      const g=ctx.createLinearGradient(-.2,-.46,.32,.37);
      ['#c47b24','#fffccc','#bd751f','#fff7be','#aa6717'].forEach((c,i)=>g.addColorStop(.25*i,c));
      ctx.fillStyle=ctx.strokeStyle=g;ctx.lineCap='round';
      if(m.lyre){
        ctx.beginPath();ctx.moveTo(-.28,-.411);ctx.bezierCurveTo(-.099,-.14,-.53,.33,0,.444);
        ctx.bezierCurveTo(.53,.33,.099,-.14,.28,-.411);ctx.lineWidth=.071;ctx.stroke();
        ctx.beginPath();ctx.moveTo(-.24,-.33);ctx.lineTo(.24,-.33);ctx.lineWidth=.038;ctx.stroke();
        for(let j=-4;j<=4;j++){
          const x=j*.045;ctx.beginPath();ctx.moveTo(x,-.33);
          ctx.quadraticCurveTo(x+.017*sin(45*t+j),.06,x,.379-.005*j*j);ctx.lineWidth=.008;ctx.stroke();
        }
      }else{
        ctx.beginPath();ctx.ellipse(-.09,.13,.21,.14,-.39,0,tau);ctx.fill();
        ctx.beginPath();ctx.moveTo(.084,.13);ctx.lineTo(.084,-.57);ctx.lineWidth=.052;ctx.stroke();
        if(m.flag){ctx.quadraticCurveTo(.34,-.37,.25,-.19);ctx.stroke();}
      }
      ctx.restore();
    }
  }
  const paint=gl?gpu():fallback;
  const lyres=[-1,1].map(s=>({lyre:true,s,phase:r(0,tau),z:.19}));
  const notes=Array.from({length:w<680?26:48},(_,i)=>({
    s:i%2?1:-1,phase:r(0,tau),birth:r(.15,8.84),speed:r(2.71,5.33),line:r(-1.9,1.9),z:r(-.58,-.18),
    flag:Math.random()<.64,R:r(.043,.124),row:(i>>1)%2
  }));
  function stave(t,b,u,s,row){
    const band=row?1:-1;
    const y0=b.y+b.height*(row?.78:.214);
    const x=b.x+s*w*.566*u;
    const y=y0+(h*(.485+.204*band)-y0)*u;
    const wave=.071*sin(u*6.7+s*t*1.48+seed+row)+.038*sin(u*11.-t*1.33+row);
    return {x,y:y+S*wave*smooth(u*4),gap:S*(.004+.011*sin(PI*u)**2)};
  }
  function lines(t,b,s,row){
    const v=t-.21*row-.167*s,begin=smooth((v-8.51)/2.41),end=smooth(v/2.63);
    if(end<=begin)return;
    const g=ctx.createLinearGradient(b.x,0,b.x+s*w*.51,0);
    g.addColorStop(0,'#fff5b8');g.addColorStop(.25,'#b36816');g.addColorStop(.53,'#ffcf61');
    g.addColorStop(.69,'#f0a84f');g.addColorStop(.89,'#ffeea6');g.addColorStop(1,'#925516');
    const path=new Path2D();
    for(let j=-2;j<=2;j++){
      for(let i=0;i<=93;i++){
        const u=begin+(end-begin)*i/93,p=stave(t,b,u,s,row);
        if(!i)path.moveTo(p.x,p.y+j*p.gap);else path.lineTo(p.x,p.y+j*p.gap);
      }
    }
    ctx.strokeStyle=g;
    for(const [line,a] of [[8,.067],[3.41,.141],[1.18,.82]]){
      ctx.globalAlpha=a;ctx.lineWidth=line;ctx.stroke(path);
    }
  }
  const spark=document.createElement('canvas');spark.width=spark.height=80;
  const c=spark.getContext('2d'),grad=c.createRadialGradient(40,40,0,40,40,40);
  grad.addColorStop(0,'#fff');grad.addColorStop(.12,'#fff7bc');grad.addColorStop(.33,'#ffbc4f76');grad.addColorStop(1,'#f4740700');
  c.fillStyle=grad;c.fillRect(0,0,80,80);
  function glow(x,y,d,h,a){ctx.globalAlpha=a;ctx.drawImage(spark,x-d,y-h,2*d,2*h);}
  const dust=Array.from({length:w<680?111:230},()=>({x:r(0,w),p:r(0,tau),v:r(.024,.097),r:r(.9,3.9)}));
  return (t,b)=>{
    const list=[];
    for(const m of lyres){
      const s=m.s,a=smooth((t-.43-s*.23)/2.51)*(1-smooth((t-8.63+.24*s)/2.56));
      if(!a)continue;
      m.x=b.x+s*w*((w<680?.326:.294)+.041*cos(.99*t+m.phase)+.43*(1-a));
      m.y=h*(.467+.063*s+.037*sin(1.38*t+m.phase));
      m.size=min(w*.389,S*.417);m.pitch=.107+.16*sin(t+m.phase);
      m.yaw=s*(.34+.28*cos(t*1.34+m.phase)+.77*(1-a));m.roll=.14*cos(t*.9+m.phase)+s*(1-a)*.51;
      m.a=a;list.push(m);
    }
    for(const m of notes){
      const u=(t-m.birth)/m.speed;if(u<=0||u>=1)continue;
      const p=stave(t,b,u,m.s,m.row);
      m.size=S*m.R*(.63+.59*sin(PI*u));m.x=p.x;m.y=p.y+p.gap*m.line;
      m.pitch=.34*cos(t+m.phase);m.yaw=.76*sin(2.46*t+m.phase);m.roll=.18+.44*sin(2.77*t+m.phase);
      m.a=smooth(u*6.7)*smooth((1-u)*8.1);list.push(m);
    }
    paint(t,b,list);
    ctx.globalCompositeOperation='lighter';
    for(const s of [-1,1])for(let row=0;row<2;row++)lines(t,b,s,row);
    for(const m of list){
      if(!m.lyre){glow(m.x,m.y,m.size*.61,m.size*.61,m.a*.42);continue;}
      const R=m.size;
      for(let i=-4;i<=4;i++){
        const q=(t*.69-.118*(8+i)+3)%1;
        const x=R*i*.045*cos(m.yaw),y=R*(q*.583-.304);
        glow(m.x+x*cos(m.roll)-y*sin(m.roll),m.y+x*sin(m.roll)+y*cos(m.roll),R*.093,R*.154,m.a*exp(-4.9*q));
      }
      for(let j=0;j<3;j++){
        const v=(t*.61+j/3)%1;
        ctx.globalAlpha=m.a*.33*sin(v*PI)**2;ctx.strokeStyle='#ffdf91';ctx.lineWidth=1.6;
        for(const side of [0,PI]){
          ctx.beginPath();ctx.ellipse(m.x,m.y,R*(.334+.581*v),R*(.16+.48*v),m.roll,side-.71,side+.71);ctx.stroke();
        }
      }
    }
    for(const p of dust){
      glow(p.x+S*.072*sin(t*.72+p.p),h*((p.p+2-p.v*t)%1),p.r,p.r,.42+.4*sin(p.p+t*2.64));
    }
    const y=b.y+b.height*.205;glow(b.x,y,S*.134,S*.139,.79);glow(b.x,y,S*.371,S*.011,.69);
  };
});
