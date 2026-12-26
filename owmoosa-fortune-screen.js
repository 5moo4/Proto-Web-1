// XXXVI · 행운의 매듭
'use strict';
ArmoryNature('fortune',({w,h,gl,ctx,random:r,smooth,atmosphere,program,buffer})=>{
  const {PI,cos,sin,pow,min,max,hypot,abs}=Math,tau=PI*2,S=min(w,h),seed=r(0,59);
  const shade=gl&&atmosphere(`
    void main(){
      vec2 b=(uv*view-blade.xy)/blade.z;
      vec2 p=(uv-.5)*view/min(view.x,view.y);
      vec3 cloud=field(p*4.1+vec2(seed,.17*time));
      vec3 leaves=field(p*15.+cloud.xy*2.+vec2(.19*time,.06*time));
      vec3 fleck=field(p*39.+.57*leaves.yz);
      float u=uv.x+uv.y*.38+.043*sin(.63*time);
      float ray=field(vec2(22.*u,seed+time*.33)).r+.46*field(vec2(57.*u,.23*time)).g;
      float light=smoothstep(-.71,.98,cloud.x+.45*leaves.r+.76*ray+.29*fleck.g);
      vec3 dusk=vec3(.014,.067,.052),amber=vec3(1.,.704,.182);
      vec3 col=mix(dusk,vec3(.14,.27,.105),light*light);
      col+=amber*light*(.38+.37*ray)*smoothstep(.07,.81,1.-uv.y);
      float guard=smoothstep(.04,.24,abs(b.x)+max(0.,abs(b.y-.5)-.36));
      float veil=smoothstep(.0,1.64,time-.62*length(p)+.3*cloud.r)*guard*.79;
      float a=b.y*18.-time*3.;
      float bladeLight=bell((b.x-.063*cos(a))*122.)*(.57+.43*sin(a));
      bladeLight+=bell((b.x+.063*cos(a))*85.)*(.51+.49*cos(a));
      bladeLight*=smoothstep(.21,.32,b.y)*(1.-smoothstep(.83,.96,b.y));
      gl_FragColor=vec4(col*veil+amber*.87*bladeLight,veil);
    }`,seed);
  const vertex=`
    attribute vec3 pt,norm;
    attribute vec2 st;
    uniform vec2 view;
    uniform vec4 origin,motion;
    varying vec3 P,N;
    varying vec2 uv;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 rotate(vec3 p){
      p.xz=rot(motion.x)*p.xz;
      p.yz=rot(motion.y)*p.yz;
      p.xy=rot(motion.z)*p.xy;
      return p;
    }
    void main(){
      P=pt;uv=st;
      vec3 p=pt,n=norm;
      // The four leaflets hinge individually out from the same stem.
      if(st.x>=-.5){
        float fold=motion.w*(.91+.08*cos(9.*st.x));
        vec2 axis=normalize(pt.xy+vec2(.0001,0.));
        float nr=dot(n.xy,axis);
        vec2 next=rot(fold)*vec2(nr,n.z);
        n.xy+=axis*(next.x-nr);n.z=next.y;
        vec2 bent=rot(fold)*vec2(length(p.xy),p.z);
        p.xy=axis*bent.x;p.z=bent.y;
      }
      p=rotate(p);N=rotate(n);
      vec2 pixel=origin.xy+p.xy*origin.z/(1.-.18*p.z);
      gl_Position=vec4(pixel/view*vec2(2.,-2.)+vec2(-1.,1.),origin.w-p.z*.097,1.);
    }`;
  const material=`
    precision highp float;
    uniform sampler2D grain;
    uniform float t,tint,opacity;
    varying vec3 P,N;
    varying vec2 uv;
    float bell(float a){return exp(-a*a);}
    void main(){
      vec3 mottling=texture2D(grain,P.xy*.058).rgb-.5;
      vec3 speckle=texture2D(grain,P.xy*.47).rgb-.5;
      vec3 n=normalize(N+speckle*.095+mottling*.06);
      if(n.z<0.)n=-n;
      vec3 sun=normalize(vec3(.51*sin(t*1.13),-.79,.71));
      vec3 ref=reflect(vec3(0.,0.,-1.),n);
      float diffuse=dot(n,sun);
      float spec=pow(max(.0,dot(ref,sun)),28.);
      float rim=pow(max(.0,1.-n.z),2.);
      vec3 gold=vec3(1.,.69,.18),pale=vec3(1.,.98,.71);
      vec3 c;
      if(uv.x>=-.5){
        float u=uv.x,y=abs(uv.y);
        float band=bell((u-.612-.144*y+.043*mottling.y)*15.);
        float mainVein=bell(y*26.);
        float fan=fract((u-.15*y-.13*y*y+.019*mottling.g)*8.)-.5;
        float vein=(.29+.71*bell(fan*11.))*max(0.,1.-y*y);
        float edge=bell((1.-y)*33.)+bell((1.-u)*38.);
        vec3 low=vec3(.017,.153,.063),high=vec3(.37,.69,.128);
        float chlorophyll=.39+.29*uv.y+.27*mottling.r+.17*speckle.g+.25*u;
        vec3 leaf=mix(low,high,chlorophyll)*(.58+.61*diffuse);
        leaf+=vec3(.77,.91,.36)*(.21*band+.17*vein+.19*mainVein);
        leaf*=.4+.6*smoothstep(.02,.51,u);
        vec3 metal=gold*(.32+.49*diffuse+.12*mottling.r+.15*vein+.09*speckle.z);
        c=mix(leaf,metal,tint);
        c+=pale*spec*(.23+.68*tint)+gold*(.26*rim+.53*edge+.111*mainVein);
      }else{
        c=gold*(.28+.35*diffuse)+pale*spec*.47;
      }
      gl_FragColor=vec4(c*opacity,opacity);
    }`;
  // A cleft at each tip plus camber on both sides of the central vein.
  function clover(){
    const data=[],indices=[];
    function connect(i,count){
      for(let j=0;j<count;j++){
        const a=i+j,b=a+count+1;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
    for(let k=0;k<4;k++){
      const angle=k*PI*.5;
      const C=cos(angle),D=sin(angle);
      function point(u,v){
        const broad=pow(max(0,sin(.74*PI*u)),.82)*(.281+.152*u);
        const x=.028+u*(.79+.212*sin(PI*abs(v))-.143*v*v);
        const y=v*broad;
        const z=.218*sin(u*2.52)+.082*cos(k*2.1)*u*u+.071*abs(v)*sin(PI*u)+.029*sin(u*7.+v*3.);
        return [x*C-y*D,x*D+y*C,z];
      }
      for(let j=0;j<=21;j++){
        const base=data.length/8,u=.005+.99*j/21;
        for(let i=0;i<=18;i++){
          const v=i/9-1;
          const p=point(u,v),a=point(u+.002,v),b=point(u,v+.002);
          const [x,y,z]=a.map((q,k)=>q-p[k]),[X,Y,Z]=b.map((q,k)=>q-p[k]);
          const n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X],d=hypot(...n)||1;
          data.push(...p,...n.map(a=>a/d),u,v);
        }
        if(j)connect(base-19,18);
      }
    }
    for(let j=0;j<=19;j++){
      const u=j/19,base=data.length/8;
      for(let i=0;i<=6;i++){
        const x=cos(tau*i/6),y=sin(tau*i/6),radius=.024-.012*u;
        data.push(.522*u+x*radius,.94*u-.261*u*u+y*radius,-.42*u+.19*sin(u*5.),x,y,.11,-1,0);
      }
      if(j)connect(base-7,6);
    }
    const vb=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {vb,ib,n:indices.length};
  }
  function gpu(){
    const p=program(vertex,material);
    if(!p)throw Error('Fortune foliage unavailable');
    const mesh=clover(),attr=['pt','norm','st'].map(n=>gl.getAttribLocation(p,n));
    const loc=n=>gl.getUniformLocation(p,n);
    const origin=loc('origin'),motion=loc('motion'),time=loc('t'),tint=loc('tint'),opacity=loc('opacity');
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);gl.uniform1i(loc('grain'),0);
    return (t,b,list)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);shade(t,b);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
      gl.useProgram(p);gl.uniform1f(time,t);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);
      attr.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?2:3,gl.FLOAT,false,32,12*i);});
      for(const m of list){
        gl.uniform4f(origin,m.x,m.y,m.radius,.71-1.42*m.z);
        gl.uniform4f(motion,m.pitch,m.yaw,m.roll,m.fold);
        gl.uniform1f(tint,m.gold);gl.uniform1f(opacity,m.a);
        gl.drawElements(gl.TRIANGLES,mesh.n,gl.UNSIGNED_SHORT,0);
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  function fallback(t,b,list){
    ctx.fillStyle='#072b1e81';ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();ctx.globalAlpha=m.a;ctx.translate(m.x,m.y);ctx.rotate(m.roll);
      ctx.scale(m.radius*cos(m.pitch),m.radius*cos(m.yaw));
      const g=ctx.createLinearGradient(0,-.62,0,.94);
      g.addColorStop(0,m.gold>.5?'#ffeab2':'#85b43d');g.addColorStop(1,m.gold>.5?'#9e6619':'#123424');
      ctx.fillStyle=g;ctx.strokeStyle='#f2cd81';ctx.lineWidth=.019;
      for(let i=0;i<4;i++){
        ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-.78,-.68,-.14,-1.13,0,-.82);
        ctx.bezierCurveTo(.14,-1.13,.78,-.68,0,0);ctx.fill();ctx.stroke();
        ctx.lineTo(0,-.82);ctx.stroke();ctx.rotate(PI*.5);
      }
      ctx.restore();
    }
  }
  const paint=gl?gpu():fallback;
  const spark=document.createElement('canvas');spark.width=spark.height=80;
  const g=spark.getContext('2d'),G=g.createRadialGradient(40,40,0,40,40,40);
  G.addColorStop(0,'#fffde0');G.addColorStop(.19,'#ffdc87d4');G.addColorStop(.51,'#f6b22940');G.addColorStop(1,'#ff901000');
  g.fillStyle=G;g.fillRect(0,0,80,80);
  function glow(x,y,d,h,a){
    ctx.globalAlpha=min(1,max(0,a));ctx.drawImage(spark,x-d,y-h,d*2,h*2);
  }
  // Two gilded cords cross over and under in a four-loop knot, echoing the pommel.
  function knot(s,t){
    const cx=w*(.5+s*(w<680?.34:.291)),cy=h*(.463+s*.056),R=min(w*.162,S*.221);
    const born=.71+.37*s;
    const progress=smooth((t-born)/3.15),back=smooth((t-8.38+.28*s)/2.57);
    if(back>=progress)return;
    const theta=seed+s*t*.167;
    const C=cos(theta),D=sin(theta);
    const pieces=[];
    for(let strand=0;strand<2;strand++){
      let prev;
      for(let i=Math.floor(338*back);i<=338*progress;i++){
        const u=tau*i/338;
        const z=.51+.39*cos(3*u+strand*PI)+.091*cos(17*u-t);
        const along=R*cos(u),across=R*(.491*sin(u*2.)+.19*sin(u));
        const X=strand?across:along,Y=strand?along:-across;
        const x=cx+.89*X*C-Y*D,y=cy+.89*X*D+Y*C;
        const p={x,y,z,u};
        if(prev)pieces.push({p,prev,z});
        prev=p;
      }
      if(prev)glow(prev.x,prev.y,R*.18,R*.18,smooth((1-progress)*6));
    }
    pieces.sort((a,b)=>a.z-b.z);
    ctx.lineCap='round';
    const opacity=smooth((t-born)/.94)*(1-smooth((t-9.8)/1.41));
    for(const [width,colour] of [[.064,'#b2680c'],[.017,'#fdaf2d'],[.006,'#ffefb6']]){
      ctx.strokeStyle=colour;
      for(const {p,prev,z} of pieces){
        const glint=pow(.5+.5*cos(p.u*7.-t*2.7),9);
        ctx.globalAlpha=opacity*(.19+.51*z+.25*glint)*(width>.03?.12:.72);
        ctx.lineWidth=max(.6,R*width*(.61+.77*z));
        ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(p.x,p.y);ctx.stroke();
        if(width<.01){
          const d=R*.029;
          ctx.beginPath();ctx.moveTo(prev.x+d*cos(27*prev.u+t),prev.y+d*sin(27*prev.u+t));
          ctx.lineTo(p.x+d*cos(27*p.u+t),p.y+d*sin(27*p.u+t));ctx.stroke();
        }
        if(width<.01&&glint>.86)glow(p.x,p.y,R*.059,R*.059,.094*opacity);
      }
    }
  }
  const leaves=Array.from({length:w<680?31:52},(_,i)=>({
    hero:i<4,s:i%2?1:-1,j:i,phase:r(0,tau),drift:r(.97,1.24),speed:r(.69,1.31),scale:r(.015,.046),
    birth:i<4?.65+i*.41:r(.09,5.7),life:r(4.82,6.22),height:r(.15,.87),depth:r(0,1),
    X:r(.171,.527),gold:i>3&&Math.random()<.25?1:0
  }));
  const dust=Array.from({length:w<680?254:476},()=>({x:r(0,w),y:r(0,1),a:r(0,tau),v:r(.033,.152),size:r(.6,4.3)}));
  return (t,b)=>{
    const list=[];
    for(const m of leaves){
      const u=t-m.birth;
      if(u<=0)continue;
      const v=u/m.life,q=m.phase;
      const spread=smooth(u/(m.hero?2.47:1.74));
      const sweep=sin(1.41*t*m.speed+q);
      if(m.hero){
        m.x=b.x+w*m.s*(.298+.067*sweep)*spread;
        const y0=w<680?(m.j>1?.638:.345)+.033*cos(t*1.18+q):(m.j>1?.678:.302)+.078*cos(t*1.18+q);
        m.y=b.y+.22*b.height+(h*y0-b.y-.22*b.height)*spread;
        m.z=.82+.164*sin(u*m.drift+q);
        m.radius=min(S*.109,w*.092)*(.92+.19*cos(t*m.speed+q));
        m.yaw=.46*cos(t*1.31+q);
        m.pitch=.34*sin(1.71*t+q)+.37;
        m.a=smooth(u/.7)*(1-smooth((u-7.16)/1.64));
      }else{
        m.x=b.x+w*m.s*(m.X+.123*sweep)*spread;
        m.y=b.y+.61*b.height+(h*(m.height+.16*sin(q+t*1.5)-.33*v)-b.y-.61*b.height)*spread;
        m.z=m.depth*.65;m.radius=S*m.scale*(.78+.51*m.z);
        m.pitch=1.8*cos(t*m.speed+q);m.yaw=1.45*sin(t*1.21+q);
        m.a=smooth(u/.65)*smooth((1-v)*3.1)*(.47+.61*m.z);
      }
      if(m.a<.005)continue;
      m.roll=q+(m.hero?.44:1.42)*m.s*u*m.speed;
      m.fold=1.31*(1-smooth(u/1.87))+.132*cos(q+t*2.);
      m.a*=.22+.78*max(smooth((abs(m.x-b.x)/w-.115)/.15),smooth((m.y-b.y)/54)*smooth((b.y+b.height-m.y)/54));
      list.push(m);
    }
    list.sort((a,b)=>a.z-b.z);paint(t,b,list);
    ctx.globalCompositeOperation='lighter';knot(-1,t);knot(1,t);
    for(const p of dust){
      const x=p.x+S*.087*cos(.84*t+p.a),y=h*((p.y+3.-t*p.v)%1);
      const a=.16+.71*sin(p.a+t*1.81)**8;
      glow(x,y,p.size,p.size,a);
      if(a>.81&&p.size>3.5){glow(x,y,10,1,a*.53);glow(x,y,1,14,a*.56);}
    }
    const y=b.y+b.height*.218;
    glow(b.x,y,b.height*.145,b.height*.145,.66+.23*cos(t*3.19));
    glow(b.x,y,b.height*.38,b.height*.011,.47+.4*cos(t*2.6));
  };
});
