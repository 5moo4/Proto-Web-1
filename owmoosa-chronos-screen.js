// XXXII · 시간의 잔향
'use strict';
{
const vertex=`
    attribute vec3 pt,nor;
    attribute float alloy;
    uniform vec2 view,pose;
    uniform vec4 axle;
    uniform float angle;
    varying vec3 n,p;
    varying float metal;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 turn(vec3 q){
      q.xy=rot(angle)*q.xy;
      q.xz=rot(pose.x)*q.xz;
      q.yz=rot(pose.y)*q.yz;
      return q;
    }
    void main(){
      p=pt;n=turn(normalize(nor));metal=alloy;
      vec3 v=turn(pt);
      vec2 screen=axle.xy+v.xy*axle.z/(1.-v.z*.097);
      gl_Position=vec4(screen/view*vec2(2.,-2.)+vec2(-1.,1.),axle.w-v.z*.28,1.);
    }`;
const fragment=`
    precision highp float;
    varying vec3 n,p;
    varying float metal;
    uniform float time,fade;
    uniform sampler2D noise;
    float band(float x){return exp(-x*x);}
    void main(){
      vec3 grain=texture2D(noise,p.xy*.84+p.z*.67).rgb-.5;
      float d=length(p.xy);
      vec2 rad=p.xy/max(.001,d);
      float brush=sin(d*724.)*.026+.071*grain.r;
      vec3 N=normalize(n+vec3(rad*brush,.0)+grain*.049);
      vec3 R=reflect(vec3(0.,0.,-1.),N);
      vec3 L=normalize(vec3(.79*sin(.85*time),-.83,.58));
      float window=band((R.x+.39*R.y-.5*cos(time*1.31))*7.);
      float hot=pow(max(0.,dot(R,L)),38.);
      float line=band((abs(R.y)-.46)*18.);
      float stripe=.5+.5*sin(atan(rad.y,rad.x)*5.+time+4.*R.x);
      vec3 base=mix(vec3(.82,.41,.103),vec3(.21,.108,.057),step(.5,metal));
      if(metal>1.5)base=vec3(.93,.64,.29);
      if(metal>2.5)base=vec3(.29,.295,.31);
      vec3 col=base*(.19+.51*max(0.,dot(N,L))+.24*stripe+.16*grain.y+.08*sin(154.*d));
      col+=vec3(1.,.84,.51)*(hot*.85+window*.35+line*.29+.3*max(.0,-R.y));
      col+=vec3(.74,.83,1.)*band((R.x-.59)*18.)*.43;
      col*=1.+brush+.24*grain.x;
      col*=.61+.39*smoothstep(-.02,.08,p.z);
      gl_FragColor=vec4(col*fade,fade);
    }`;
const shadeSky=`
    void main(){
      vec2 b=(uv*view-blade.xy)/blade.z;
      vec2 p=uv-.5;
      vec3 haze=field(p*5.+vec2(seed,time*.16));
      vec3 smoke=field(p*13.+haze.xy*1.72-time*.31);
      float u=uv.x+.31*uv.y+.018*sin(time*.97);
      float beam=field(vec2(u*24.,seed)).r+.41*field(vec2(u*76.,time*.12)).g;
      float hot=bell((time-5.6)*2.3);
      vec3 sun=vec3(1.,.69,.32);
      float edge=smoothstep(.04,.29,abs(b.x)+max(0.,abs(b.y-.5)-.4));
      float a=smoothstep(0.,1.7,time-.65*length(p))*edge*.74;
      vec3 colour=vec3(.068,.047,.042)+sun*(.28+beam*.36+haze.r*.24+smoke.g*.12)*(1.-uv.y*.89);
      float rad=length(b-vec2(0.,.195));
      float wave=bell((rad-(time-5.25)*.94)*14.);
      float light=bell(b.x*21.)*bell((b.y-.54)*3.1)*(.19+.37*hot);
      gl_FragColor=vec4(colour*a+sun*(.36*wave+light+.18*hot*edge),a);
    }`;
const vesselSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){}
    `,`
    uniform sampler2D manuscript;
    vec3 sparks(){return vec3(1.,.58,.24);}
    vec3 unturn(vec3 v){
      vec3 c=cos(pose.xyz),s=sin(pose.xyz);
      v.xy=mat2(c.z,-s.z,s.z,c.z)*v.xy;
      v.yz=mat2(c.y,-s.y,s.y,c.y)*v.yz;
      v.xz=mat2(c.x,s.x,-s.x,c.x)*v.xz;
      return v;
    }
    vec4 shade(){
      float radial=length(local.xz);
      float clock=motion.x,hot=motion.y;
      vec3 key=normalize(vec3(-.74,.69,.41)),sun=vec3(1.,.665,.234);
      vec3 R=reflect(-V,N);
      vec3 gold=albedo*vec3(1.07,.895,.69)*(.44+.86*sat(dot(N,key)));
      gold+=sun*(.78*spec(key,77.)+.78*spec(normalize(vec3(.56,.39,.61)),61.)+.38*rim*rim);
      gold+=vec3(1.,.86,.54)*bell((R.x+.43*R.y-.53*sin(clock))*18.)*.53;
      gold+=sun*(.29+.53*hot)*bell(R.y*6.);
      float gap=swordGap(.035,.201,.106);
      if(radial>.144||abs(local.y-.009)>.351)return vec4(gold,gap);
      vec3 F=normalize(face);
      float cosine=sat(dot(V,F));
      float fresnel=.046+.954*pow(1.-cosine,4.85);
      vec3 through=refract(-V,F,.67);
      vec3 D=unturn(through);
      vec2 tc=vec2(pos.x/view.x,1.-pos.y/view.y);
      vec2 bend=(through+V).xy*at.w/view*.28;
      vec4 env=texture2D(manuscript,clamp(tc+bend,.001,.999));
      vec3 glass=env.rgb+vec3(.194,.113,.059)*(1.-env.a);
      vec3 ray=reflect(-V,F);
      float streak=bell((ray.x+.27*ray.y-.32)*21.)+.47*bell((ray.x+.27*ray.y-.59)*44.);
      float flame=pow(sat(dot(ray,key)),97.)+.14*pow(sat(dot(ray,key)),6.);
      float lens=bell((abs(ray.y)-.62)*14.);
      float fill=smoothstep(-.05,5.38,clock);
      float top=.307-.209*fill,base=-.314+.177*fill;
      float opacity=0.;
      vec3 grains=vec3(0.);
      float depth=.0;
      // Trace a gravity-aligned bed, its conical surface and a stream of
      // accelerated grains through the refracted ray in local coordinates.
      for(int j=0;j<14;j++){
        vec3 p=local+D*depth;
        float radius=length(p.xz);
        float pile=base+max(0.,.064-.69*radius)*(.41+.59*fill);
        float hollow=top-.023*bell(radius*35.);
        float solid=p.y<.01?pile-p.y:hollow-p.y;
        float body=smoothstep(-.001,.006,solid);
        float bulb=.117*sqrt(max(.0,1.-pow(min(1.,abs(abs(p.y-.01)-.203)/.169),2.)));
        bulb=max(bulb,.016+.49*(.10-abs(p.y)));
        float inner=1.-smoothstep(bulb-.011,bulb+.001,radius);
        float stream=bell(radius*142.)*(.69+.31*sin(86.*clock-149.*sqrt(max(0.,.01-p.y))));
        float weight=sat(body*inner+.85*stream)*(1.-opacity);
        float grain=noiseAt(p.xy*335.+p.z*359.+floor(clock*12.)*.036).r;
        float caustic=bell((p.x-.051+.03*p.y+.031*sin(5.*clock))*71.);
        vec3 sand=mix(vec3(.53,.24,.045),vec3(1.,.72,.34),sat(.43+grain*1.46+p.z*2.3));
        grains+=weight*(sand*(.82+.49*caustic+.31*hot)+sun*(.73*stream+.29*bell(solid*128.)));
        opacity+=weight;
        depth+=.016;
      }
      vec3 colour=glass*(1.-opacity)*.84+grains;
      colour+=vec3(1.,.83,.56)*(fresnel*.67+.84*flame+.43*lens+.62*streak);
      colour+=vec3(.63,.81,1.)*(.23*bell((ray.x+.55)*25.)+.23*fresnel);
      return vec4(colour,gap*sat(.62+.37*opacity+fresnel));
    }`];
ArmoryNature('chronos',({w,h,actor,landmark,spatial,texture,gl,ctx,random:r,smooth,atmosphere,program,buffer})=>{
  const {PI,cos,sin,min,max,floor}=Math,tau=PI*2,S=min(w,h),seed=r(0,31);
  const shade=gl&&atmosphere(shadeSky,seed);
  // Brass wheels, with a turned shoulder on either side of each tooth.
  function wheel(teeth){
    const vertices=[];
    function face(a,b,c,d,m){
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      const X=d[0]-a[0],Y=d[1]-a[1],Z=d[2]-a[2];
      const n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];
      if(n[2]<0)for(let i=0;i<3;i++)n[i]*=-1;
      for(const p of [a,b,c,c,d,a])vertices.push(...p,...n,m);
    }
    function turn(profile,steps=64,x=0,y=0){
      const point=([radius,z],u)=>[x+radius*cos(u),y+radius*sin(u),z];
      for(let j=1;j<profile.length;j++)for(let i=0;i<steps;i++){
        const a=profile[j-1],b=profile[j],u=tau*i/steps,v=tau*(i+1)/steps;
        face(point(a,u),point(a,v),point(b,v),point(b,u),b[2]);
      }
    }
    const pitch=1.32/teeth;
    const profile=[[0,1-pitch],[.17,1-pitch],[.29,1+pitch],[.71,1+pitch],[.83,1-pitch],[1,1-pitch]];
    for(let k=0;k<teeth;k++){
      function point(i,z,m=0){
        const [v,u]=profile[i],q=tau*(k+v)/teeth;
        return [(u-m)*cos(q),(u-m)*sin(q),z];
      }
      for(let i=1;i<profile.length;i++){
        face(point(i-1,-.089),point(i,-.089),point(i,.065),point(i-1,.065),1);
        face(point(i-1,.065),point(i,.065),point(i,.081,.014),point(i-1,.081,.014),2);
        face(point(i-1,.081,.014),point(i,.081,.014),point(i,.081,pitch*2.2),point(i-1,.081,pitch*2.2),0);
      }
    }
    turn([[.71,-.071],[.71,.059,1],[.738,.092,2],[.765,.092,0],[.78,.073,1],[.82,.073,0],[.829,.082,2],[.842,.082,2],[.86,.067,1],[1-pitch,.067,0],[1-pitch,-.074,1]]);
    turn([[.241,-.08],[.241,.074,1],[.214,.104,2],[.177,.104,0],[.168,.093,1],[.142,.093,1],[.126,.139,2],[.094,.154,0],[.085,.158,2],[.077,.178,3],[.051,.19,2],[.001,.19,0]],40);
    for(let j=0;j<8;j++){
      const a=tau*j/8,C=cos(a),D=sin(a);
      const cross=(d,w,z)=>[d*C-w*D,d*D+w*C,z];
      const section=[[-.081,-.04],[-.081,.041],[-.062,.062],[-.044,.062],[-.037,.049],[.037,.049],[.044,.062],[.062,.062],[.081,.041],[.081,-.04]];
      for(let i=1;i<section.length;i++){
        const p=(n,d)=>cross(d,section[n][0]*(d>.4?.78:1),section[n][1]);
        face(p(i-1,.19),p(i,.19),p(i,.744),p(i-1,.744),[1,1,2,0,2,1,2,0,2,1][i]);
      }
      turn([[.031,.068],[.026,.102,2],[.018,.109,3],[.001,.109,1]],8,.79*C,.79*D);
    }
    const vb=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    return {vb,n:vertices.length/7};
  }
  function gpu(){
    const p=program(vertex,fragment);
    if(!p)throw Error('Chronos gears unavailable');
    const wheels=new Map([16,24,40].map(n=>[n,wheel(n)]));
    const loc=k=>gl.getUniformLocation(p,k),attr=['pt','nor','alloy'].map(k=>gl.getAttribLocation(p,k));
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);gl.uniform1i(loc('noise'),0);
    const axle=loc('axle'),pose=loc('pose'),angle=loc('angle'),fade=loc('fade'),time=loc('time');
    return (t,b,list)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);shade(t,b);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(p);gl.uniform1f(time,t);
      for(const m of list){
        const mesh=wheels.get(m.n);
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);
        attr.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,12*i);});
        gl.uniform4f(axle,m.x,m.y,m.radius,m.z);gl.uniform2f(pose,m.tilt,m.yaw);
        gl.uniform1f(angle,m.spin);gl.uniform1f(fade,m.alpha);gl.drawArrays(gl.TRIANGLES,0,mesh.n);
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  function fallback(t,b,list){
    ctx.fillStyle='#4f2b1255';ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();ctx.translate(m.x,m.y);ctx.scale(m.radius*cos(m.tilt),m.radius);ctx.rotate(m.spin);
      const g=ctx.createLinearGradient(-.87,-.43,.8,1);
      ['#704014','#ffeaac','#885623','#321d0c','#d79853'].forEach((c,i)=>g.addColorStop(i/4,c));
      ctx.globalAlpha=m.alpha;ctx.strokeStyle=ctx.fillStyle=g;
      for(let j=0;j<m.n;j++){ctx.fillRect(-.93/m.n,.836,1.86/m.n,.212);ctx.rotate(tau/m.n);}
      for(let j=0;j<8;j++){ctx.fillRect(-.062,0,.124,.81);ctx.rotate(tau/8);}
      for(const d of [.874,.192,.051]){ctx.beginPath();ctx.arc(0,0,d,0,tau);ctx.lineWidth=d*.084+.067;ctx.stroke();}
      ctx.restore();
    }
  }
  const paint=gl?gpu():fallback;
  const gears=[];
  for(const s of [-1,1]){
    const shift=r(-.032,.032),phase=r(0,tau);
    const size=min(.186*S,.159*w)*r(.94,1.04);
    const Y=h*(.49+.138*s+shift);
    const X=w*(.5+s*.362);
    gears.push({s,n:40,X,Y,radius:size,phase,z:.17,start:.32+.21*s});
    for(const [j,n] of [16,24,16].entries()){
      const a=[-1.48,.98,2.08][j]+r(-.128,.128);
      const x=X+s*(1+n/40)*size*cos(a),y=Y+(1+n/40)*size*sin(a);
      const u=s===1?a:PI-a;
      gears.push({s,n,X:x,Y:y,radius:size*n/40,phase:u+PI+(PI+(u-phase)*40)/n,z:.19,start:.89+.48*j+.31*s});
    }
    gears.push({s,n:24,X:w*(.5+.482*s),Y:h*(.48-.41*s),radius:size*1.41,phase,z:.53,start:1.43});
  }
  gears.sort((a,b)=>b.z-a.z);
  const sand=Array.from({length:w<680?1320:2460},(_,i)=>({s:i%2?1:-1,y:r(0,1),u:r(-1,1)**3,v:r(.28,.54),phase:r(0,tau),radius:r(.42,1.57)}));
  const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
  function dial(m,clock){
    ctx.save();ctx.translate(m.x,m.y);ctx.scale(m.radius*cos(m.tilt),m.radius*cos(m.yaw));
    ctx.globalAlpha=.94*m.alpha;ctx.lineCap='round';
    const g=ctx.createLinearGradient(-.64,-.68,.72,.94);
    ['#936333','#fff4b8','#99601c','#633707','#ffdb88'].forEach((c,i)=>g.addColorStop(i/4,c));
    ctx.strokeStyle=g;ctx.fillStyle='#ffe3a4';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.strokeStyle='#21140f';ctx.lineWidth=.17;ctx.beginPath();ctx.arc(0,0,.533,0,tau);ctx.stroke();ctx.strokeStyle=g;
    for(let j=0;j<60;j++){
      ctx.beginPath();ctx.moveTo(0,-.694);ctx.lineTo(0,j%5?-.659:-.618);ctx.lineWidth=j%5?.008:.017;ctx.stroke();
      if(j%5===0){ctx.save();ctx.scale(.001,.001);ctx.font='bold 118px Georgia,serif';ctx.fillText(numerals[j/5],0,-533);ctx.restore();}
      ctx.rotate(tau/60);
    }
    for(const d of [.892,.718,.42]){ctx.beginPath();ctx.arc(0,0,d,0,tau);ctx.lineWidth=.011;ctx.stroke();}
    const beats=clock*3,step=floor(beats)+smooth((beats-floor(beats))/.24);
    for(const [u,len,wide] of [[.42*clock,.46,.041],[step*tau/60*3,.82,.016]]){
      ctx.save();ctx.rotate(u+seed);ctx.beginPath();ctx.moveTo(0,-len);ctx.lineTo(wide,-len*.76);ctx.lineTo(0,.23);
      ctx.lineTo(-wide,-len*.76);ctx.closePath();ctx.fillStyle='#ffdc8b';ctx.lineWidth=.009;ctx.strokeStyle='#5e2a11';ctx.fill();ctx.stroke();ctx.restore();
    }
    ctx.beginPath();ctx.arc(0,0,.038,0,tau);ctx.fill();
    ctx.restore();
  }
  // Sample the actual gears behind the glass. The winding crown and the
  // rails use the bronze atlas; only the two bulbs transmit the background.
  const focus=max(w,h)*1.68,side=Math.random()<.5?-1:1;
  const vessel=gl&&actor(...vesselSurface)('chronos-hourglass');
  const sceneMap=gl&&texture();
  if(gl){
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sceneMap);
    for(const n of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,n,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.drawingBufferWidth,gl.drawingBufferHeight,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.activeTexture(gl.TEXTURE0);
  }
  spatial([[0,0],[.64,-.18*side],[2.18,.28*side],[4.63,.36*side],[5.6,0],[6.85,-.25*side],[7.71,.31*side],[8.95,.22*side],[12,0]]);
  function rewind(t,b,clock){
    if(!vessel?.ready?.())return;
    const incoming=smooth((t-1.29)/2.32),out=smooth((t-8.73)/2.28),lift=incoming-out;
    if(lift<=.003)return;
    const hot=Math.exp(-((t-5.6)**2)*3.87);
    const phone=w<h*.88;
    const x=w*(.5+side*(phone?.293:.203)+side*.019*sin(.83*clock+seed));
    const y=h*(.5-side*(phone?.158:.211)-side*(.667*(1-lift)+.022*cos(clock*1.37+seed)));
    const L=S*(phone?.576:.478),z=S*(.1-.29*(1-lift));
    const at=[x,y,z,L];
    const pose=[side*(seed+.61*clock+1.42*(1-lift)),.149*sin(.93*clock+seed),side*(.096*cos(.75*clock+seed)+.94*(1-lift)),1];
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sceneMap);
    const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
    const x0=max(0,floor((x-L*.42)*W/w)),x1=min(W,Math.ceil((x+L*.42)*W/w));
    const y0=max(0,floor((h-y-L*.53)*H/h)),y1=min(H,Math.ceil((h-y+L*.53)*H/h));
    if(x1>x0&&y1>y0)gl.copyTexSubImage2D(gl.TEXTURE_2D,0,x0,y0,x0,y0,x1-x0,y1-y0);
    gl.activeTexture(gl.TEXTURE0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const seen=vessel(t,b,at,pose,[clock,hot,0,0],[0,0,0,0],smooth(2*lift),focus);
    if(!seen)return;
    const [cx,cy,size]=landmark(at,pose,focus,0,.01,0);
    ctx.save();ctx.globalCompositeOperation='lighter';
    const halo=ctx.createRadialGradient(cx,cy,0,cx,cy,size*.25);
    halo.addColorStop(0,'#fff1b9');halo.addColorStop(.18,'#ffac42b5');halo.addColorStop(1,'#fd6c1800');
    ctx.globalAlpha=seen*(.23+hot*.57);ctx.fillStyle=halo;
    ctx.fillRect(cx-size*.26,cy-size*.26,size*.52,size*.52);
    ctx.fillStyle='#fff3ae';
    for(let i=0;i<123;i++){
      const u=(i*.618+clock*.77+3)%1;
      const a=clock*2.81+12.87*i;
      const radius=.181+.083*sin(PI*u);
      const [px,py]=landmark(at,pose,focus,cos(a)*radius,.39-u*.78,sin(a)*radius);
      const r=S*(.0013+.0013*sin(a)**6);
      ctx.globalAlpha=seen*sin(PI*u)*(.32+.53*cos(i+clock*4)**4);ctx.fillRect(px,py,r,r);
    }
    ctx.restore();
  }
  return (t,b)=>{
    const u=t-5.6;
    // Smooth deceleration through zero followed by an accelerated rewind.
    const clock=5.6-Math.hypot(.36,u)*(.97+.34*smooth(u/2));
    const list=[];
    for(const m of gears){
      const a=smooth((t-m.start)/1.81)*(1-smooth((t-9.31-.49*m.start)/1.95));
      if(!a)continue;
      m.x=m.X+m.s*S*(1-a)*.61;
      m.y=m.Y+S*(.023*sin(t*.91+m.s)+.18*(1-a));
      m.tilt=m.s*(.28+.152*sin(t*.83+seed+m.s)+.93*(1-a));m.yaw=.124*cos(t*.75+m.s);
      m.spin=m.phase+m.s*clock*(m.n===40?.71:-.71*40/m.n);
      m.alpha=a*(m.z>.4?.52:.98);list.push(m);
    }
    paint(t,b,list);
    rewind(t,b,clock);
    for(const m of list)if(m.n===40)dial(m,clock);
    ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ffe3a0';
    const density=smooth(t/1.56)*smooth((11.5-t)/1.6);
    for(const p of sand){
      const v=(p.y+clock*p.v+3)%1;
      const x=w*(.5+p.s*.194)+S*(.038*p.u+.012*sin(5*v+p.s*clock)+.008*cos(p.phase+clock));
      ctx.globalAlpha=density*(.23+.53*sin(p.phase+t*2.3)**4);
      ctx.fillRect(x,v*h,p.radius,p.radius*(1+.82*smooth(Math.abs(u)/.8)));
    }
    const R=min(b.height*.26,w*.22)*(.71+.25*sin(3*t)**2);
    const g=ctx.createRadialGradient(b.x,b.y+b.height*.195,0,b.x,b.y+b.height*.195,R);
    g.addColorStop(0,'#fff6de');g.addColorStop(.21,'#ffc3628d');g.addColorStop(1,'#ee931200');
    ctx.fillStyle=g;ctx.globalAlpha=.4+.53*Math.exp(-u*u*4);ctx.fillRect(0,0,w,h);
  };
},({atmosphere,actor,program})=>{
  atmosphere(shadeSky);
  actor(...vesselSurface);
  program(vertex,fragment);
});
}
