// XVI · 태고의 회로
'use strict';
ArmoryNature('rune',({w,h,actor,landmark,spatial,ctx,gl,random:r,smooth,program,buffer,texture,noise,quad})=>{
  const {min,max,PI,cos,sin,exp,abs}=Math, tau=2*PI, S=min(w,h);
  const phase=r(0,tau),hand=Math.random()<.5?-1:1,focus=max(w,h)*1.24;
  const R=min(w*.428,h*.417), bell=x=>exp(-x*x);
  // A seal cut into each key. Red is the incision, green the diffuse fringe.
  // Bake the lettering once per invocation instead of tracing paths per pixel.
  function inscriptions(){
    const plate=document.createElement('canvas');
    plate.width=1024;plate.height=128;
    const c=plate.getContext('2d');
    c.fillStyle='#000';c.fillRect(0,0,1024,128);
    c.strokeStyle=gl?'#f00':'#aafff8';c.shadowColor=gl?'#0f0':'#08dfd9';c.shadowBlur=8;
    c.lineJoin='miter';c.lineWidth=5;
    const strokes=[
      'M36 96L36 32 67 55 36 73M52 65L79 95M76 29L90 44 76 59 62 44Z',
      'M32 33L64 63 96 33M64 29V99M45 80L64 62 84 80',
      'M37 93L74 33 88 55 49 55 82 95M33 30L47 42',
      'M37 79L64 30 92 79 64 65Z M64 51V98M34 41H51M78 41H94',
      'M32 36L66 64 33 91M92 36L59 64 92 91M62 28L48 42 62 57 76 42Z',
      'M39 95V33L91 63 39 81M89 95V33M57 90L67 100 76 90',
      'M64 26L41 52 64 74 86 52ZM64 46V101M34 65L64 90 94 65',
      'M37 98L84 31V96L39 31Z M27 65H48M77 65H100'
    ];
    for(const glyph of strokes){
      const path=new Path2D(glyph);
      c.stroke(path);c.stroke(path);
      c.translate(128,0);
    }
    return plate;
  }
  const script=inscriptions();
  const rings=[
    // radius, arch width, key count, inclination, roll, turning speed, arrival
    [1,.140,32,.44,-.24,.135,.38],
    [.852,.042,24,-.38,.26,-.189,.12],
    [1.14,.049,36,.69,.31,-.09,.92],
    [1.32,.026,18,-1.14,-.31,.233,1.45],
    [1.7,.168,38,.38,-.58,-.053,1.85]
  ].map(([radius,width,n,tilt,roll,speed,delay],k)=>({
    radius,width,n,tilt,roll:roll*hand,speed:speed*hand,k,init:r(0,tau),
    cells:Array.from({length:n},(_,i)=>({
      i,birth:delay+r(0,.28)+(.5+.5*cos(i*tau/n*2+phase))*(k===4?1.58:1.11),
      scatter:r(.37,.98),lift:r(-.26,.43),twist:r(-1.15,1.15),glyph:Math.floor(r(0,8))
    }))
  }));
  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(2.*uv.x-1.,1.-2.*uv.y,0.,1.);}`;
  const vapour=`
    precision highp float;
    varying vec2 uv;
    uniform vec2 view;
    uniform vec3 origin;
    uniform float t,phase;
    uniform sampler2D dust;
    vec3 field(vec2 p){
      vec2 a=fract(p);
      return texture2D(dust,(floor(p)+a*a*(3.-2.*a)+.5)/256.).rgb-.5;
    }
    void main(){
      vec2 p=(uv*view-origin.xy)/origin.z;
      float d=length(p);
      vec2 a=vec2(d*4.-t*.19,d*2.);
      vec2 q=p*3.+vec2(phase,-t*.19);
      vec3 n=field(q);
      vec3 c=field(2.36*q+n.xy*1.8+a*.27);
      vec3 b=field(4.2*q+c.zy+1.3*n.xz+vec2(t*.21,0.));
      float air=.49+.63*n.r+.34*c.y+.17*b.g+.08*field(q*11.+b.xy).b;
      float open=smoothstep(-.42,1.72,t-d*.98+air*.54);
      float cone=(uv.x-.5)/(uv.y+.29);
      float slit=field(vec2(cone*53.+cos(.22*t),phase)).x;
      float beams=pow(max(0.,.51+field(vec2(cone*17.,t*.21)).b+.24*slit),3.);
      float curtain=(.46+beams)*air*exp(-uv.y*1.92);
      float fog=air*smoothstep(.22,.92,d);
      float aura=exp(-5.*abs(d-.98+.085*n.g));
      float corona=exp(-9.*abs(d-.97+.118*c.r));
      float filaments=.23+.67*air+field(p*19.+n.xy*4.).z*.24;
      vec3 col=vec3(.018,.095,.115)*fog+vec3(.18,.5,.55)*curtain;
      col+=vec3(.015,.46,.44)*(aura*.44+corona*.52)*filaments;
      gl_FragColor=vec4(max(col,vec3(0.)),.14*curtain+.67*fog)*open;
    }`;
  const keyVS=`
    attribute vec3 coord,normal;
    uniform vec3 view,origin,flight;
    uniform vec4 key,turn;
    varying vec3 N,P;
    varying vec2 st;
    void main(){
      // Form an arc, bank the arriving key about its tangent, then tilt the plane.
      float a=key.x+coord.x*key.y;
      vec2 u=vec2(cos(a),sin(a));
      vec2 v=vec2(-u.y,u.x);
      float c=cos(flight.x),s=sin(flight.x);
      mat2 bank=mat2(c,s,-s,c);
      vec2 crossSection=bank*coord.yz*key.w;
      vec2 nn=bank*normal.yz;
      vec3 p=vec3(u*(key.z+crossSection.x+flight.y),crossSection.y+flight.z);
      vec3 localN=vec3(nn.x*u+v*normal.x,nn.y);
      vec2 cx=vec2(cos(turn.x),sin(turn.x)),cy=vec2(cos(turn.y),sin(turn.y));
      mat3 M=mat3(cy.x,cy.y,0.,-cy.y,cy.x,0.,0.,0.,1.)*
        mat3(1.,0.,0.,0.,cx.x,cx.y,0.,-cx.y,cx.x);
      N=M*localN;
      P=M*p*origin.z;
      st=coord.xy;
      float scale=1.-P.z/view.z;
      vec2 screen=2.*origin.xy/view.xy-1.+P.xy*2./view.xy/scale;
      gl_Position=vec4(screen*vec2(1.,-1.)*scale,-.57*P.z/view.z,scale);
    }`;
  const keyFS=`
    precision highp float;
    varying vec3 N,P;
    varying vec2 st;
    uniform vec3 view,origin;
    uniform vec4 patina,turn;
    uniform sampler2D dust,letters;
    float bell(float x){return exp(-x*x);}
    void main(){
      vec2 uv=st*.5+.5;
      float y=abs(st.y),x=abs(st.x),k=patina.w;
      vec3 grain=texture2D(dust,uv*vec2(.76,.42)).rgb-.5;
      vec3 wear=texture2D(dust,uv*vec2(.065,.052)+patina.x*.35).rgb-.5;
      vec3 nor=normalize(N+.094*grain+.088*wear);
      vec3 eye=normalize(vec3(-P.xy,view.z-P.z));
      vec3 ray=reflect(-eye,nor);
      float sky=clamp(.38-.61*ray.y+.18*ray.z,.0,1.);
      float slit=abs(dot(ray,normalize(vec3(.85,.38,.22)))+.16*sin(turn.z));
      float window=bell(slit*8.)+.44*bell((slit-.25)*19.);
      float gold=step(.66,y)+step(.89,x);
      float border=bell((y-.67)*32.)+bell((x-.895)*45.);
      float trim=bell((y-.554)*63.)+.5*bell((y-.935)*46.);
      float light=max(0.,dot(nor,normalize(vec3(-.56,-.74,.65))));
      vec3 steel=mix(vec3(.048,.084,.10),vec3(.45,.29,.128),min(gold,1.));
      steel*=.33+.83*light+.48*sky+.34*grain.x+.28*wear.g;
      steel+=vec3(.40,.59,.75)*sky*sky*.36;
      steel+=mix(vec3(.45,.69,.85),vec3(1.,.78,.49),min(gold,1.))*window*(.53+.27*grain.b);
      steel*=1.-.88*clamp(border,0.,1.);
      steel+=vec3(.93,.69,.37)*trim;
      float edge=pow(1.-max(.0,dot(eye,nor)),4.);
      float socket=0.,bloom=0.;
      if(k<.5||k>3.5){
        // Alternate engraved sigils and convex gems in gilded diamond sockets.
        if(patina.x>7.5){
          vec2 q=st*vec2(1.18,1.);
          float d=abs(q.x)+abs(q.y);
          steel=mix(steel,vec3(.013,.023,.042),1.-smoothstep(.57,.74,d));
          steel+=vec3(.91,.64,.25)*bell((d-.59)*26.);
          socket=(1.-smoothstep(.32,.40,d))*(.88+.36*sign(q.x)*sign(q.y)-.37*sign(q.y));
          bloom=exp(-3.*d);
        }else{
          vec2 cuts=texture2D(letters,vec2((uv.x+patina.x)/8.,uv.y)).rg;
          socket=cuts.r;bloom=cuts.g;
        }
      }else{
        socket=bell(st.y*7.)+bell((x-.71)*33.)*(1.-smoothstep(.3,.62,y));
        bloom=exp(-3.*y);
        if(k<1.5)socket+=step(.6,cos(st.x*29.))*(1.-smoothstep(.24,.39,y));
      }
      float energy=patina.y;
      float seam=bell((y-.79)*29.)*(.34+.68*energy);
      float power=energy*(socket+.45*bloom+.13)+seam;
      vec3 cyan=vec3(.045,1.,.88);
      vec3 col=steel*(1.-.61*min(1.,socket))+cyan*(power+.37*edge)+vec3(.69,.99,1.)*power*power*.64;
      vec2 at=P.xy/(1.-P.z/view.z);
      float text=(1.-smoothstep(.27,.46,abs(at.x)/min(view.x,810.)))*
                 smoothstep(.35,.49,abs(at.y)/turn.w);
      float alpha=patina.z*(1.-text*.84);
      gl_FragColor=vec4(col*alpha,alpha);
    }`;

  function foundry(){
    const sky=program(vertex,vapour),metal=program(keyVS,keyFS);
    if(!sky||!metal)return null;
    // Rails meet along a chamfer. Extra sections at each end model the cut edge.
    const rows=[[-1,-.21],[-1,.12],[-.87,.24],[-.71,.24],[-.61,.15],[.61,.15],[.71,.24],[.87,.24],[1,.12],[1,-.21],[-1,-.21]];
    const verts=[];
    for(let j=0;j<rows.length-1;j++){
      const [y,z]=rows[j],[b,c]=rows[j+1],v=z-c,n=b-y,l=Math.hypot(n,v);
      for(let i=0;i<5;i++){
        const x=2*i/5-1,a=x+.4;
        for(const p of [[x,y,z],[a,y,z],[a,b,c],[x,y,z],[a,b,c],[x,b,c]])verts.push(...p,0,v/l,n/l);
      }
      for(const side of [-1,1])verts.push(side,0,0,side,0,0,side,y,z,side,0,0,side,b,c,side,0,0);
    }
    const buf=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    function locations(p,keys){return Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(p,k)]));}
    const A=locations(sky,['view','origin','t','phase']),B=locations(metal,['view','origin','turn','key','flight','patina','letters']);
    const pos=gl.getAttribLocation(metal,'coord'),normal=gl.getAttribLocation(metal,'normal');
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,script);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    return {
      begin(t,x,y){
        gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
        gl.useProgram(sky);gl.uniform2f(A.view,w,h);gl.uniform3f(A.origin,x,y,R);
        gl.uniform1f(A.t,t);gl.uniform1f(A.phase,phase);quad(sky);
        gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
        gl.useProgram(metal);gl.uniform1i(B.letters,1);
        gl.uniform3f(B.view,w,h,focus);gl.uniform3f(B.origin,x,y,R);
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
        gl.enableVertexAttribArray(normal);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);
      },
      plane(tilt,roll,t,H){gl.uniform4f(B.turn,tilt,roll,t,H);},
      key(a,span,radius,width,bank,dr,dz,glyph,lit,alpha,k){
        gl.uniform4f(B.key,a,span,radius,width);
        gl.uniform3f(B.flight,bank,dr,dz);
        gl.uniform4f(B.patina,glyph,lit,alpha,k);
        gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
      }
    };
  }
  const metal=gl&&foundry();
  if(gl&&!metal)return null;
  const shine=document.createElement('canvas');shine.width=shine.height=96;
  const pen=shine.getContext('2d'),flare=pen.createRadialGradient(48,48,0,48,48,48);
  for(const [p,c] of [[0,'#fff'],[.066,'#aefff9ef'],[.22,'#23fbe286'],[.5,'#07dfde2a'],[1,'#026fbb00']])flare.addColorStop(p,c);
  pen.fillStyle=flare;pen.fillRect(0,0,96,96);
  function glow(x,y,r,alpha,sy=r){
    ctx.globalAlpha=min(1,max(0,alpha));ctx.drawImage(shine,x-r,y-sy,2*r,2*sy);
  }
  function project(a,radius,z,tilt,roll){
    const d=radius*cos(a),e=radius*sin(a),dy=e*cos(tilt)-z*sin(tilt);
    const scale=R/(1-R*(e*sin(tilt)+z*cos(tilt))/focus);
    return [(d*cos(roll)-dy*sin(roll))*scale,(d*sin(roll)+dy*cos(roll))*scale,scale];
  }
  function fallback(a,span,radius,width,dz,glyph,lit,alpha,tilt,roll){
    const [x,y]=project(a,radius,dz,tilt,roll);
    const [x1,y1]=project(a+span,radius,dz,tilt,roll);
    const [x2,y2]=project(a,radius+width,dz,tilt,roll);
    ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=alpha;
    ctx.transform(x1-x,y1-y,x2-x,y2-y,x,y);
    const g=ctx.createLinearGradient(0,-1,0,1);
    for(const [p,c] of [[0,'#eec789'],[.12,'#674830'],[.25,'#192933'],[.65,'#091a21'],[.85,'#a07b4a'],[1,'#f6e6b1']])g.addColorStop(p,c);
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=min(1,alpha*lit);
    ctx.fillStyle='#37efee';
    if(width>.05){
      ctx.drawImage(script,glyph%8*128,0,128,128,-1,-1,2,2);
      ctx.fillRect(-.96,.62,1.92,.093);
    }else ctx.fillRect(-.98,-.19,1.96,.38);
    ctx.restore();
  }
  // A pulse follows the actual length of each conductor through its elbows.
  const leads=Array.from({length:w<620?22:38},(_,i)=>{
    const angle=tau*(i+r(-.26,.26))/(w<620?22:38),bend=r(-.28,.28);
    const start=i%4===0?.12:.85,steps=[start,.99,1.18,1.38,1.57,1.86,2.7];
    let run=0;
    const path=[];
    for(let j=0;j<steps.length;j++){
      let x=steps[j],y=j<2?0:j<4?bend:bend+.102;
      if(j)run+=Math.hypot(x-path[j-1].x,y-path[j-1].y);
      path.push({x,y,run});
    }
    return {angle,path,birth:r(.06,1.95)+start*.78,period:r(2.1,4.3),speed:r(.7,1.48)};
  });
  const motes=Array.from({length:w<650?210:440},()=>({x:r(-.58,.58),y:r(-.56,.67),offset:r(0,6),size:r(.36,1.42),speed:r(.012,.049)}));
  // Articulated palms draw power out of the outer dial. Bend the distal
  // phalanges first, leaving each brass hinge on its original pivot.
  const arm=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float thumb=step(.168,p.x-.048*p.y);
      float joint=.081-.37*max(-p.x-.046,0.)-.11*max(p.x,0.);
      float curl=(.52+.48*cos(motion.x+p.x*8.6))*motion.y;
      if(thumb<.5){
        for(int i=2;i>=0;i--){
          float y=joint+float(i)*(.134-.126*abs(p.x));
          mat3 A=pitch(smoothstep(y-.027,y+.023,p.y)*curl*(.65-.092*float(i)));
          vec3 center=vec3(p.x,y,-.051+.16*max(-p.x,.0));
          p=center+A*(p-center);R=A*R;
        }
      }else{
        float k=smoothstep(.173,.27,p.x)*motion.y;
        mat3 A=yaw(-.57*k)*roll(.42*k);
        p=vec3(.16,-.074,.036)+A*(p-vec3(.16,-.074,.036));R=A;
      }
      float j=smoothstep(-.379,-.281,p.y);
      mat3 A=pitch(.13*j*sin(motion.x*.51));
      p=A*(p+vec3(0.,.31,0.))-vec3(0.,.31,0.);R=A*R;
      float u=hash(point);
      energy=u;
      if(motes==1){
        float fly=motion.z*(.1+u);
        p.y+=fly*(.35+.28*u);
        p.xz+=fly*vec2(cos(u*51.),sin(u*51.))*.25;
        gl_PointSize=1.+u*u*2.6;
        energy*=.16*motion.z;
      }
    }`,`
    vec3 sparks(){return vec3(.06,.94,.85);}
    vec4 shade(){
      vec3 a=normalize(vec3(-light.x*.7,.53,.52));
      float n=dot(a,N);
      vec3 r=reflect(-V,N);
      float stripe=bell((r.y-.62+.13*r.x)*15.)+.42*bell((r.y+.45-.22*r.z)*26.);
      float stone=smoothstep(.012,.14,albedo.g-albedo.r)*smoothstep(.036,.18,local.z+.08);
      float gem=length((local.xy-vec2(-.018,-.118))*vec2(1.,.97));
      vec3 cold=vec3(.073,.95,.88);
      float cut=bell(55.*(local.y+.34-fract(.48*t+.21*light.x)*.91));
      vec3 metal=albedo*vec3(1.2,1.01,.83)*(.32+.91*max(n,0.));
      metal+=vec3(1.,.81,.54)*(.88*spec(a,37.)+.81*stripe)*(1.-.54*rough);
      metal+=cold*(.116*rim+.72*rim*rim*max(n,0.)+.112*cut+spec(normalize(vec3(light.x,.12,-.7)),25.));
      metal+=cold*light.y*(stone*(.64+1.25*cut)+bell(gem*17.)+.32*bell((gem-.07)*154.));
      float edge=local.y+.42+.22*noiseAt(local.xy*19.).r-motion.w;
      float rise=smoothstep(-.031,.041,edge);
      metal+=cold*bell(edge*49.)*1.6;
      return vec4(metal,rise*swordGap(.036,.218,.114));
    }`)('rune-hand');
  const contacts=[[-1,r(.16,.48),r(.0,.16)],[1,r(.16,.48),r(.0,.16)]];
  const chargeAt=(t,d)=>bell((t-d)*4.9);
  spatial([[0,0],[.61,.21*hand],[2.67,-.32*hand],[3.9,.14*hand],[4.8,.32*hand],
    [6.86,-.29*hand],[7.8,.12*hand],[9.02,.24*hand],[9.61,0],[12,0]]);
  function conduct(t,b,cx,cy){
    if(!arm)return;
    // The dials pass behind the wrists. The thread follows the moving jewel.
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(const [side,lag,turn] of contacts){
      const time=t-lag-(hand===side?.8:.1);
      const enter=smooth((time-.33)/1.97),leave=smooth((time-8.2)/2.15);
      if(enter<=0||leave>=1)continue;
      const swing=sin(time*1.63+phase+side);
      const hit=chargeAt(t,2.7)+chargeAt(t,4.76)+chargeAt(t,6.91)+chargeAt(t,9.01);
      const k=.58+hit*.48+.22*swing;
      const span=min(.478*h,.464*w);
      const reach=min(.321*w,.601*h)+span*((1-enter)*.31+leave*.25+.042*swing-.043*hit);
      const y=cy+span*(.29+.092*cos(.96*time+side)+(1-enter)*1.13+.74*leave);
      const at=[cx+side*reach,y,.061*S,span];
      const pose=[-side*(.43+turn+.26*swing),-.25+.16*cos(time),side*(.36+.16*swing),-side];
      const fade=arm(t,b,at,pose,[time*2.54,.38+.46*(1-hit)+.24*cos(time*2.),leave,1.06*(1-enter)+1.08*leave-.21],
        [side,k,0,0],smooth(enter*4)*smooth((1-leave)*2.1),focus,leave>.05);
      if(!fade)continue;
      const wrist=.13*sin(time*2.54*.51);
      const [px,py]=landmark(at,pose,focus,-.018,
        -.31+.192*cos(wrist)-.105*sin(wrist),.192*sin(wrist)+.105*cos(wrist));
      const x=px-cx,Y=py-cy;
      const a=fade*smooth((enter-.24)*2)*smooth((.8-leave)*2);
      glow(x,Y,span*.28,.68*a*k);
      glow(x,Y,span*.31,.78*a*k,span*.008);
      const step=(t-(side===hand?.59:2.69)+.79)/4.2,u=step-Math.floor(step);
      const reachTo=smooth(u/.193),tail=smooth((u-.195)/.18);
      if(enter<.43||tail===1||a<=.01)continue;
      const end=-.23*b.height;
      for(let n=0;n<4;n++){
        ctx.beginPath();
        for(let j=0;j<=52;j++){
          const q=tail+(reachTo-tail)*j/52;
          const wav=sin(q*PI),bend=sin(q*13+time*5.1+n*1.49);
          const ex=x*(1-q)+wav*span*(.033*bend+.021*sin(n*1.4+q*44+time*9.1));
          const ey=Y*(1-q)+q*end+span*wav*(.16+.085*cos(q*9+phase+n*.82-time*3.48)+.012*sin(q*75+t*14));
          if(!j)ctx.moveTo(ex,ey);else ctx.lineTo(ex,ey);
          if(j===52||j%11===3)glow(ex,ey,span*(j===52?.156:.051),a*(j===52?.42:.17));
        }
        ctx.globalAlpha=a;
        ctx.strokeStyle='#06cdbb32';ctx.lineWidth=span*.018;ctx.stroke();
        ctx.strokeStyle=n?'#62f7ee97':'#cdfffc';ctx.lineWidth=n?.74:1.54;ctx.stroke();
      }
      glow(0,end,span*.42,a*hit);
    }
  }
  return (t,b)=>{
    const H=b.height,cx=b.x,cy=b.y+.448*H,guard=-.235*H;
    if(metal)metal.begin(t,cx,cy);
    ctx.translate(cx,cy);ctx.globalCompositeOperation='lighter';
    if(!metal)glow(0,0,w*.84,.27,h*.85);
    for(const band of rings){
      const {radius,width,n,tilt,roll,k,init,speed}=band;
      const pitch=tilt+.134*sin(t*.88+k+phase),bank=roll+.118*cos(t*.6+k*.73);
      const turn=init+speed*(t+.27*sin(t*1.1));
      if(metal)metal.plane(pitch,bank,t,H);
      for(const key of band.cells){
        const age=t-key.birth,alpha=smooth(age/.48)*smooth((11.64-t-.23*key.birth)/1.32)*(k===4?.8:1);
        if(alpha<.01)continue;
        const loose=(1-smooth(age/1.21))**2+smooth((t-9.41-.34*key.birth)/2.01);
        const a=turn+key.i*tau/n+loose*key.twist*.27;
        const dr=loose*key.scatter+.021*sin(11*age)*exp(-2*abs(age-.82)),dz=loose*key.lift;
        const pulse=(.5+.5*cos(a*3.-t*2.68*hand+phase+k))**8;
        const lit=smooth((age-.34)*2.3)*(.42+1.1*pulse+.17*cos(t*3+key.i));
        const glyph=key.i%4===0?8:key.glyph,span=PI/n*(k===3?.79:.974);
        const [x,y,s]=project(a,radius+dr,dz,pitch,bank);
        const fade=alpha*(1-.95*(1-smooth((abs(x)-H*.07)/(H*.14)))*(1-smooth((abs(y)-H*.32)/(H*.16))));
        if(fade<.01)continue;
        if(metal)metal.key(a,span,radius,width*.5,loose*key.twist,dr,dz,glyph,lit,fade,k);
        else fallback(a,span,radius+dr,width*.5,dz,glyph,lit,fade*(abs(y)>.49*H&&abs(x)<.27*min(w,810)?.19:1),pitch,bank);
        if(lit>.1){
          glow(x,y,s*(width+.087),min(1,fade*lit*.33));
          if(glyph===8&&k===0)glow(x,y,s*.27,fade*pulse,.009*s);
        }
      }
    }
    conduct(t,b,cx,cy);
    for(const p of leads){
      const age=t-p.birth;
      if(age<0)continue;
      const head=(age%p.period)*p.speed,tail=max(0,head-.78);
      ctx.save();ctx.rotate(p.angle+.058*cos(t*.54+phase));ctx.scale(R,R);
      for(let j=1;j<p.path.length;j++){
        const a=p.path[j-1],b=p.path[j];
        if(a.run>=head||b.run<=tail)continue;
        const len=b.run-a.run,lo=max(0,(tail-a.run)/len),hi=min(1,(head-a.run)/len);
        const x=b.x-a.x,y=b.y-a.y,X=a.x+x*hi,Y=a.y+y*hi;
        ctx.globalAlpha=.48*smooth(age*4)*smooth((12-t)*.7);
        ctx.beginPath();ctx.moveTo(a.x+x*lo,a.y+y*lo);ctx.lineTo(X,Y);
        ctx.lineWidth=3.5/R;ctx.strokeStyle='#08b9bc50';ctx.stroke();
        ctx.lineWidth=.92/R;ctx.strokeStyle='#8affec';ctx.stroke();
        if(j<5&&hi===1){ctx.lineWidth=1/R;ctx.strokeRect(b.x-.009,b.y-.009,.018,.018);}
        if(hi<1)glow(X,Y,.045,.87);
      }
      ctx.restore();
    }
    for(const p of motes){
      const u=((t+p.offset)%6)/6,x=p.x*w+S*.022*sin(5*u+p.offset),y=p.y*h-S*p.speed*6*u;
      const alpha=.68*sin(PI*u)*smooth((t-p.offset*.26)*1.4);
      if(p.size>1.15)glow(x,y,p.size*4.72,alpha);
      else{ctx.fillStyle='#b9fff3';ctx.globalAlpha=alpha;ctx.fillRect(x,y,p.size,p.size*2.4);}
    }
    const pulse=.65+.32*cos(3*t);
    glow(-.004*H,guard,H*.149,pulse);
    glow(-.004*H,guard,H*.57,pulse,H*.009);
    for(let i=0;i<3;i++){
      const f=(i/3+t*.41)%1;
      glow(.008*H*sin(f*21),guard+f*H*.57,H*.04,.78*sin(f*PI),H*.104);
    }
    glow(0,H*.336,H*.24,.54,H*.066);
  };
});
