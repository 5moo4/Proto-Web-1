// XXVIII · 강철의 포화
'use strict';
{
const shared=`
    precision highp float;
    uniform sampler2D field;
    uniform float t,seed;
    uniform vec2 view;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float d){return exp(-d*d);}
    const vec3 gold=vec3(1.,.45,.065),hot=vec3(1.,.93,.61);
  `;
const skyVertex=`
    varying vec2 uv;
    attribute vec2 corner;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
const clouds=shared+`
    varying vec2 uv;
    uniform vec3 blade;
    uniform float ignition;
    void main(){
      vec2 b=(uv*view-blade.xy)/blade.z;
      float safe=smoothstep(.035,.27,abs(b.x)+max(0.,abs(b.y-.52)-.35));
      vec2 p=(uv-.5)*view/min(view.x,view.y);
      float side=abs(uv.x-.5)*2.;
      vec2 drift=vec2(seed+.17*t,.28*t);
      vec3 cloud=n(p*5.+drift);
      vec3 vapor=n(p*11.+cloud.xy*1.48+drift*1.72);
      vec3 ash=n(p*29.+vapor.gb*1.3+drift*3.44);
      float f=cloud.r+.57*vapor.g+.24*ash.x;
      float fog=smoothstep(-.41,.52,f);
      float dusk=bell((uv.y-.72-.18*f)*6.);
      float fire=smoothstep(.58,.97,uv.y+.21*f);
      float strength=smoothstep(.01,1.72,t-.7*length(b-vec2(0.,.45))*.38);
      float shade=safe*(.51+.23*side)*strength;
      vec3 colour=mix(vec3(.044,.047,.065),vec3(.21,.276,.33),fog);
      colour+=vec3(.21,.26,.31)*bell((uv.y-.17)*2.9)*(.41+.41*cloud.y);
      colour+=side*(vec3(.22,.126,.075)*dusk+fire*gold*(.26+fog*.41))*(.57+ignition*.87);
      colour+=vec3(.48,.32,.22)*bell((side-.84)*6.)*bell((uv.y-.44)*3.)*(.42+f*.37);
      float charge=bell((b.y-.61+.26*sin(t*3.4)) * 19.);
      float slit=bell(b.x*99.)*(.29+.56*charge);
      float line=bell(b.x*18.)*(.11+.42*charge);
      float aura=smoothstep(.21,.32,b.y)*(1.-smoothstep(.85,.94,b.y));
      gl_FragColor=vec4(colour*shade+(hot*slit+gold*line)*aura*strength,shade);
    }`;
const flightVertex=`
    attribute vec3 point,normal;
    attribute float alloy;
    varying vec3 P,N;
    varying float surface;
    uniform vec4 base;
    uniform vec3 angle;
    uniform vec2 view;
    mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 rotate(vec3 p){
      p.xz=spin(-angle.x)*p.xz;
      p.yz=spin(angle.y)*p.yz;
      p.xy=spin(angle.z)*p.xy;
      return p;
    }
    void main(){
      P=point;N=rotate(normal);
      surface=alloy;
      vec3 pos=rotate(P);
      vec2 px=base.xy+base.z*pos.xy/(1.-pos.z*.4);
      gl_Position=vec4(px/view*vec2(2.,-2.)+vec2(-1.,1.),base.w-pos.z*.25,1.);
    }`;
const metal=shared+`
    varying vec3 P,N;
    varying float surface;
    uniform float ignition;
    void main(){
      vec3 m=normalize(N);
      vec3 ref=reflect(vec3(0.,0.,-1.),m);
      vec3 light=normalize(vec3(cos(t*.82+seed),-.88,.47));
      float rim=pow(1.-abs(m.z),3.);
      vec3 dust=texture2D(field,(P.xy+P.z*.67)*.83).rgb;
      float brush=texture2D(field,vec2(P.x*.071,P.y*2.9)).x;
      float sky=smoothstep(-.31,.68,-ref.y);
      float strip=bell((ref.x+.32*ref.y+.18*sin(t*1.4))*10.);
      float spec=pow(max(0.,dot(ref,light)),31.);
      float steel=surface<.5?.29:surface<1.5?.9:.14;
      vec3 col=mix(vec3(.079,.084,.1),vec3(.65,.73,.84),sky)*steel;
      col+=vec3(.93,.94,1.)*(.62*spec+.42*strip+rim*.27);
      col+=gold*max(0.,ref.y)*(.079+.31*ignition);
      col*=.67+.29*dust.x+.21*brush;
      if(surface>2.5)col=(gold*.87+hot*.35)*(.86+.41*ignition);
      if(surface>3.5)col=vec3(1.,.96,.72);
      gl_FragColor=vec4(col,1.);
    }`;
const vaporVertex=`
    attribute vec4 samplePoint;
    attribute vec4 state;
    varying vec2 local;
    varying vec4 flow;
    uniform vec2 view;
    void main(){
      local=samplePoint.zw;flow=state;
      gl_Position=vec4(samplePoint.xy/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
const smoke=shared+`
    varying vec2 local;
    varying vec4 flow;
    void main(){
      float age=flow.x,phase=flow.y;
      vec2 p=vec2(local.x*2.22+phase,local.y*26.+age*.88);
      vec3 eddy=n(p);
      vec3 fine=n(p*2.74+.97*eddy.xy);
      vec3 dust=n(p*6.3+fine.rg*1.22);
      float f=eddy.r+.51*fine.g+.26*dust.x;
      float x=local.x+.26*f;
      float cover=smoothstep(0.,.58,.69-abs(x)+.39*f);
      float side=.48+.38*x+.37*eddy.y+.24*fine.z;
      float jet=exp(-age*17.);
      float heat=exp(-age*5.6);
      float opacity=cover*(1.-smoothstep(.038,1.46,age))*(.43+.44*flow.z);
      vec3 plume=mix(vec3(.139,.153,.182),vec3(.85,.9,.92),side)*(.9+.21*dust.z);
      vec3 fire=gold*heat*1.43+hot*jet*2.31;
      gl_FragColor=vec4((plume+fire)*opacity,opacity);
    }`;
const directorSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float fin=smoothstep(.17,.38,abs(p.x));
      R=roll(sign(p.x)*(.09*motion.z+.032*sin(8.*t))*fin);
      p=R*p;
    }`,`
    vec3 sparks(){return vec3(1.,.57,.18);}
    vec4 shade(){
      vec3 gold=vec3(1.,.43,.085);
      vec3 cool=vec3(.63,.79,1.);
      vec3 sun=normalize(vec3(-motion.x,.88,.31));
      vec3 bounce=normalize(vec3(motion.x,-.61,.47));
      float facing=sat(dot(N,sun)),fire=sat(dot(N,bounce));
      float metal=spec(sun,91.)+.77*spec(bounce,41.)+.34*spec(sun,12.);
      vec3 c=albedo*(vec3(.4,.46,.57)+1.1*facing*cool+fire*gold*(.68+motion.y));
      c+=cool*(.61*metal+.58*pow(rim,3.)+.32*spec(vec3(0.,1.,.0),168.));
      vec3 q=vec3(abs(local.x),local.yz);
      float glass=bell(length((q-vec3(0.,.023,.243))*vec3(27.,45.,29.)));
      float engine=bell(length((q-vec3(.082,.07,-.454))*vec3(30.,30.,14.)));
      float marking=smoothstep(.25,.29,q.x)*bell((q.z-(q.x*.44-.24))*142.);
      c+=gold*(glass*(1.51+motion.y)+engine*2.+.61*marking);
      c+=gold*light.x*bell(length((q-vec3(.17,-.06,.065))*vec3(6.,8.,6.)));
      c+=vec3(.54,.64,.74)*.17*light.y;
      return vec4(c,swordGap(.038,.261,.084));
    }`];
ArmoryNature('arsenal',({w,h,actor,landmark,spatial,ctx,gl,random:r,smooth,program,buffer,noise,quad})=>{
  const {sin,cos,hypot,atan2,min,max,PI}=Math;
  const S=min(w,h),tau=2*PI,seed=r(0,53),wind=r(-.067,.067);
  const hand=Math.random()<.5?1:-1;
  const jets=[];
  for(let stage=0;stage<4;stage++){
    const beat=.48+stage*2.49;
    for(let k=0;k<8;k++){
      const side=hand*(k%2?1:-1);
      const u=k>>1;
      const origin=(u===1||u===3)?'wall':'blade';
      jets.push({stage,side,origin,k,phase:r(0,tau),alt:r(.34,.82),
        start:beat+k*.257+r(-.088,.085),duration:r(1.53,2.37),arc:r(.045,.105),
        nozzle:r(.040,.057),reach:r(.21,.52),depth:r(.29,.86)});
    }
  }
  // A convoy arrives broadside, banks toward the blade and reverses thrust.
  function ship(t,side){
    const angle=seed+2.62*side;
    const arrived=smooth((t-.45+.31*side)/2.28)*(1.-smooth((t-8.23-.39*side)/2.39));
    const lift=.36+.082*sin(t*1.32+angle)+.022*sin(3.63*t+angle);
    const x=w*(.5+side*(.79-.478*arrived+.043*sin(1.77*t+angle)));
    const y=h*(lift+.19*(1.-arrived)+(director?.ready?.()?.176:0));
    const size=min(S*.408,w*.353)*(director?.ready?.()?.76:1)*(.68+.32*arrived+.083*cos(t*1.94+angle));
    return {x,y,size,yaw:-side*(.38+.31*cos(1.65*t+angle)),roll:side*.17*sin(t*1.93+angle),tilt:.19+.097*sin(1.7*t)};
  }
  // Every plume is evaluated at its actual launch positions. Older parcels
  // decelerate, spread out, then rise and drift independently in the wind.
  function at(j,b,u,age=0){
    const a=j.side,H=b.height;
    const m=smooth(u/.66);
    const wave=sin(u*4.4+j.phase)-sin(j.phase);
    let x,y;
    const mounted=j.rack&&director?.ready?.();
    if(mounted){
      x=j.rack[0]+j.vector*w*((.145+.04*j.side)*u+.021*sin(PI*2*u))+S*wave*u*.19;
      y=j.rack[1]+(1.24*h-j.rack[1])*(.42*u+.58*u*u)+S*j.arc*sin(PI*u);
    }else if(j.origin==='blade'){
      x=b.x+a*(j.nozzle*H+w*(j.reach*u+.059*wave*u));
      y=b.y+H*j.alt-(b.y+H*j.alt+S*.32)*(.47*u+.53*u*u)-S*j.arc*sin(PI*u);
    }else{
      x=w*(.5+a*(.36+.08*sin(j.phase)+.19*u-j.arc*wave));
      y=1.18*h-1.45*h*(.62*u+.38*u*u);
    }
    x+=S*(wind*age+.029*sin(j.phase+u*10.+age*1.1)*age);
    y-=S*.047*age*age;
    const size=S*(mounted?.073+.114*m:j.origin==='blade'?.043+.111*m:.144+.035*sin(j.phase)-.062*u)*(.82+.53*j.depth);
    return {x,y,size};
  }
  // A lathed missile and a pair of armoured scouts share the same metal
  // shader. Coordinates for the missile point up, the scout lens faces +Z.
  function model(){
    const data=[];
    function vertex(p,n,m){data.push(...p,...n,m);}
    function face(a,b,c,d,m){
      const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((q,i)=>q-a[i]);
      const n=[y*w-z*v,z*u-x*w,x*v-y*u];
      if(n[2]<0)for(let i=0;i<3;i++)n[i]*=-1;
      for(const p of [a,b,c,c,d,a])vertex(p,n,m);
    }
    function tube(x,y,z,rows,axis=1,sides=20){
      for(let i=1;i<rows.length;i++){
        const [a,ra]=rows[i-1],[b,rb,m]=rows[i];
        for(let j=0;j<sides;j++){
          const v=tau*j/sides,k=tau*(j+1)/sides;
          for(const [d,u,radius] of [[v,a,ra],[k,a,ra],[k,b,rb],[k,b,rb],[v,b,rb],[v,a,ra]]){
            const px=cos(d),py=sin(d),h=ra-rb;
            vertex(axis===1?[x+radius*px,y+u,z+radius*py]:[x+radius*px,y+radius*py,z+u],
              axis===1?[px*(b-a),h,py*(b-a)]:[px*(b-a),py*(b-a),h],m);
          }
        }
      }
    }
    tube(0,0,0,[[-.55,.001],[-.355,.066,1],[-.327,.069,2],[-.243,.072,0],
      [-.206,.072,3],[-.188,.073,0],[-.16,.077,1],[-.131,.072,2],[.193,.072,0],
      [.22,.078,1],[.293,.077,0],[.32,.067,2],[.41,.066,1],[.43,.052,3],[.46,.065,0],[.46,.001,3]]);
    for(let i=0;i<4;i++){
      const u=cos(i*PI*.5),v=sin(i*PI*.5);
      face([.054*u,.033,.054*v],[.144*u,.291,.144*v],[.169*u,.452,.169*v],[.055*u,.327,.055*v],1);
      face([.147*u,.313,.147*v],[.151*u,.331,.151*v],[.067*u,.224,.067*v],[.067*u,.19,.067*v],0);
    }
    const missile=data.length/7;
    // Tapered wing spars use bevels, dark undersides and separately lit nose edges.
    function spar(x1,x2,y1,y2,r1,r2,z1,z2,m){
      const make=(x,y,r,z)=>[[x,y-r,z-.012],[x,y-r*.76,z+r*.7],[x,y+r*.48,z+r*.64],
        [x,y+r,z],[x,y+r*.67,z-r*.78],[x,y-r*.86,z-r*.71]];
      const a=make(x1,y1,r1,z1),b=make(x2,y2,r2,z2);
      for(let j=0;j<6;j++)face(a[j],a[(j+1)%6],b[(j+1)%6],b[j],j===0?1:j===1?m:2);
    }
    for(const s of [-1,1]){
      spar(.041*s,.421*s,-.026,.016,.088,.027,-.068,-.113,0);
      spar(.369*s,.564*s,.015,.058,.035,.005,-.096,-.136,1);
      spar(.171*s,.355*s,-.027,.005,.011,.009,.007,-.076,1);
      spar(.233*s,.317*s,-.017,-.004,.006,.004,.015,-.058,3);
      tube(.398*s,.006,-.08,[[-.071,.01],[-.062,.041,0],[-.041,.043,1],[.055,.033,0],[.087,.042,1],
        [.106,.034,2],[.117,.026,3],[.124,.026,0],[.135,.029,1],[.135,.002,3]]);
      for(const d of [-1,1])spar(.4*s,.4*s+d*.132,-.067,-.08,.004,.001,-.07,-.074,0);
      tube(.175*s,.009,-.02,[[-.05,.043],[.039,.048,0],[.048,.052,1],[.048,.04,0],[.053,.032,2],[.054,.006,3]],2,12);
    }
    tube(0,0,0,[[-.158,.061],[-.065,.148,0],[.014,.161,1],[.045,.151,0],[.053,.135,2],[.079,.131,1],
      [.098,.118,0],[.112,.121,1],[.116,.103,0],[.126,.086,2],[.141,.088,1],[.143,.079,2],
      [.143,.06,0],[.149,.054,3],[.159,.049,2],[.177,.031,0],[.181,.018,3],[.187,.001,4]],2,18);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      tube(.103*cos(a),.103*sin(a),.1,[[.002,.009],[.017,.008,1],[.017,.001,i%3?0:3]],2,6);
    }
    const vb=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    return {vb,missile,total:data.length/7};
  }
  const trail=new Float32Array(8*6*48*jets.length);
  function renderer(){
    const bg=program(skyVertex,clouds),vehicle=program(flightVertex,metal),gas=program(vaporVertex,smoke);
    if(!bg||!vehicle||!gas)throw Error('Arsenal shaders unavailable');
    const mesh=model(),vb=buffer();
    const attributes=(p,names)=>names.map(name=>gl.getAttribLocation(p,name));
    const hull=attributes(vehicle,['point','normal','alloy']),exhaust=attributes(gas,['samplePoint','state']);
    gl.activeTexture(gl.TEXTURE0);noise();
    function uniforms(p){
      gl.useProgram(p);
      const loc=k=>gl.getUniformLocation(p,k);
      gl.uniform1i(loc('field'),0);gl.uniform1f(loc('seed'),seed);gl.uniform2f(loc('view'),w,h);
      const time=loc('t'),power=loc('ignition');
      return (t,s)=>{gl.useProgram(p);gl.uniform1f(time,t);gl.uniform1f(power,s);};
    }
    const sky=uniforms(bg),engine=uniforms(vehicle),smog=uniforms(gas);
    const blade=gl.getUniformLocation(bg,'blade'),base=gl.getUniformLocation(vehicle,'base'),angle=gl.getUniformLocation(vehicle,'angle');
    return (t,b,craft,rockets,count,power)=>{
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);sky(t,power);
      gl.uniform3f(blade,b.x,b.y,b.height);quad(bg);
      command(t,b,power);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);smog(t,power);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,trail.subarray(0,count),gl.DYNAMIC_DRAW);
      exhaust.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,32,i*16);});
      gl.drawArrays(gl.TRIANGLES,0,count/8);
      for(const a of exhaust)gl.disableVertexAttribArray(a);
      gl.enable(gl.DEPTH_TEST);engine(t,power);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);
      hull.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,12*i);});
      for(const p of craft){
        gl.uniform4f(base,p.x,p.y,p.size,.16);gl.uniform3f(angle,p.yaw,p.tilt,p.roll);
        gl.drawArrays(gl.TRIANGLES,mesh.missile,mesh.total-mesh.missile);
      }
      for(const p of rockets){
        gl.uniform4f(base,p.x,p.y,p.size,-p.depth);gl.uniform3f(angle,p.spin,.14,p.turn);
        gl.drawArrays(gl.TRIANGLES,0,mesh.missile);
      }
      for(const a of hull)gl.disableVertexAttribArray(a);
    };
  }
  const spark=document.createElement('canvas');
  spark.width=spark.height=72;
  const g=spark.getContext('2d'),grad=g.createRadialGradient(36,36,0,36,36,36);
  grad.addColorStop(0,'#fff');grad.addColorStop(.16,'#fff2c5f7');grad.addColorStop(.42,'#ff9e2a9b');
  grad.addColorStop(.74,'#ff57131f');grad.addColorStop(1,'#ff4a0000');
  g.fillStyle=grad;g.fillRect(0,0,72,72);
  function glow(x,y,rx,ry,a){
    ctx.globalAlpha=min(1,max(0,a));ctx.drawImage(spark,x-rx,y-ry,2*rx,2*ry);
  }
  function fallback(t,b,craft,rockets,count){
    ctx.fillStyle='#35425363';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#c5ccdb';
    for(let i=0;i<count;i+=48){
      const x=(trail[i]+trail[i+8])*.5,y=(trail[i+1]+trail[i+9])*.5;
      const size=hypot(trail[i]-x,trail[i+1]-y);
      ctx.globalAlpha=.46*(1-smooth(trail[i+4]/1.5));
      ctx.beginPath();ctx.arc(x,y,size*.66,0,tau);ctx.fill();
    }
    ctx.globalAlpha=1;
    for(const p of craft){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.roll);ctx.scale(p.size,p.size);
      ctx.fillStyle='#141619';ctx.strokeStyle='#8e949b';ctx.lineWidth=.007;
      ctx.beginPath();ctx.moveTo(-.55,.062);ctx.lineTo(0,-.11);ctx.lineTo(.55,.062);ctx.lineTo(0,.014);ctx.closePath();ctx.fill();ctx.stroke();
      for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(0,0,.148-i*.043,0,tau);ctx.fill();ctx.stroke();}
      ctx.restore();
    }
    for(const p of rockets){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.turn);ctx.scale(p.size,p.size);
      const g=ctx.createLinearGradient(-.075,0,.075,0);
      g.addColorStop(0,'#464957');g.addColorStop(.23,'#e0e4ef');g.addColorStop(.57,'#1c1e24');g.addColorStop(1,'#858994');
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-.55);ctx.lineTo(.071,-.32);ctx.lineTo(.071,.11);ctx.lineTo(.155,.43);
      ctx.lineTo(-.155,.43);ctx.lineTo(-.071,.11);ctx.lineTo(-.071,-.32);ctx.closePath();ctx.fill();
      ctx.fillStyle='#ffbc50';ctx.fillRect(-.072,-.21,.144,.031);ctx.restore();
    }
  }
  const paint=gl?renderer():fallback;
  const debris=Array.from({length:w<680?197:369},()=>({x:r(0,w),v:r(.17,1.14),phase:r(0,5),r:r(.59,2.9),life:r(1.15,3.42)}));
  // A director banks between two firing stations. Record the hardpoint
  // at ignition: smoke already in the air must not move with the aircraft.
  const director=gl&&actor(...directorSurface)('arsenal-drone');
  const focus=1.48*max(w,h),vertical=w<h*.92,base=r(.252,.293),dive=r(.095,.151);
  spatial([[0,0],[.65,-hand*.29],[1.9,-hand*.41],[3.25,-hand*.22],[4.7,.12*hand],[5.75,.41*hand],[8.05,.29*hand],[9.45,-.32*hand],[12,0]]);
  function formation(t){
    const appear=smooth((t-.31)/1.75),swap=smooth((t-4.0)/1.37),exit=smooth((t-8.71)/1.75);
    const side=hand*(2*swap-1);
    const cross=sin(swap*PI);
    const approach=appear*(1-.68*exit);
    const x=w*(.5+side*(base+.035*sin(t*2.12+seed)+.52*(1-appear)+.58*exit));
    const y=h*((vertical?.338:.234)+.032*sin(t*2.76+seed)+.023*cos(t*1.38)-(vertical?.239:.156)*cross-dive*(1-appear)+.086*exit);
    const yaw=-side*(.644+.23*cos(1.78*t+seed))+.63*hand*cross+hand*1.89*exit;
    const pitch=.54+.132*sin(t*2.12+seed)+.24*cross-.24*exit;
    const roll=side*(.29+.21*sin(t*2.15))-.78*hand*cross+.54*hand*exit;
    const depth=S*(-.66+.83*approach-.51*cross+.066*cos(2*t));
    return [[x,y,depth,S*(vertical?.449:.518)],[yaw,pitch,roll,1]];
  }
  function mount(t,s){
    const [place,pose]=formation(t);
    return landmark(place,pose,focus,.173*s,-.064,.07);
  }
  const launches=jets.filter(j=>j.k===4||j.k===5);
  for(const j of launches){
    const [x,y]=mount(j.start,j.side);
    j.rack=[x,y];
    j.vector=x<w*.5?1:-1;
  }
  function command(t,b,power){
    if(!director?.ready?.())return;
    const [place,pose]=formation(t);
    const lock=smooth((t-1.01)/.75)*(1-smooth((t-8.64)/.54));
    const recoil=launches.reduce((a,j)=>max(a,Math.exp(-((j.start-t)**2)*118)),0);
    const light=.57*power+.66*recoil;
    const shown=director(t,b,place,pose,[(b.x-place[0])/w,light,pose[2],0],[recoil,1-lock,0,0],smooth((t-.28)*1.93),focus);
    if(!shown)return;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const wing of [-1,1]){
      let prev;
      for(let i=0;i<27;i++){
        const u=i/26,age=u*.39;
        const [q,p]=formation(t-age);
        const [x,y,L]=landmark(q,p,focus,.081*wing,.072,-.443-.52*u);
        const a=shown*(1-u)**1.82;
        if(prev){
          ctx.lineCap='round';
          ctx.globalAlpha=a*.097;ctx.strokeStyle='#dea76d';ctx.lineWidth=L*(.065+.085*u);
          ctx.beginPath();ctx.moveTo(...prev);ctx.lineTo(x,y);ctx.stroke();
          ctx.globalAlpha=a*.72;ctx.strokeStyle='#ffdda1';ctx.lineWidth=L*.014*(1-u)+.15;ctx.stroke();
        }
        if(i<8)glow(x,y,L*.084,L*.068,a*(.254+.057*sin(32*t+i)));
        prev=[x,y];
      }
      const [wx,wy,L]=mount(t,wing);
      glow(wx,wy,L*.19,L*.16,shown*.93*recoil);
      const [tipX,tipY]=landmark(place,pose,focus,wing*.365,-.055,-.14);
      const flash=max(0,cos(t*5.14+wing))**17;
      glow(tipX,tipY,L*.052,L*.039,shown*(.37+.62*flash));
    }
    const [x,y,L]=landmark(place,pose,focus,0,.026,.242);
    const target=b.y+b.height*(.259+.12*(1-power)*(.56+.45*sin(t*2.72)));
    const scan=lock*shown*smooth((Math.abs(place[0]-b.x)/w-.084)*8);
    const brush=ctx.createLinearGradient(x,y,b.x,target);
    brush.addColorStop(0,'#ffb242d9');brush.addColorStop(.67,'#ff7d2d24');brush.addColorStop(1,'#ffdb90b3');
    ctx.globalAlpha=scan*(.17+.37*light);ctx.fillStyle=brush;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(b.x,target+.025*b.height*(1-power));ctx.lineTo(b.x,target-.025*b.height*(1-power));ctx.fill();
    ctx.lineWidth=.94;ctx.strokeStyle=brush;ctx.globalAlpha=scan*(.52+.45*light);
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(b.x,target);ctx.stroke();
    glow(x,y,L*.13,L*.104,shown*(.74+.32*light));
    glow(x,y,L*.31,L*.008,shown*(.5+.46*power));
    glow(b.x,target,S*.089,S*.057,scan*(.63+.42*light));
    ctx.restore();
  }
  return (t,b)=>{
    const craft=[ship(t,-1),ship(t,1)],rockets=[];
    let count=0,power=0;
    for(const j of jets){
      const elapsed=t-j.start,u=elapsed/j.duration;
      if(elapsed<0||elapsed>j.duration+1.54)continue;
      const head=at(j,b,min(1,u));
      const next=at(j,b,min(1,u)+.009);
      const turn=atan2(next.x-head.x,head.y-next.y);
      if(u<=1){
        rockets.push({...head,turn,spin:j.phase+t*2.44,depth:j.depth});
        power=max(power,1.-smooth(elapsed/.39));
      }
      const end=min(1,u),start=max(0,(elapsed-1.51)/j.duration);
      if(start>=end)continue;
      let prev;
      for(let k=0;k<=48;k++){
        const v=end-(end-start)*k/48,age=elapsed-v*j.duration;
        const p=at(j,b,v,age),q=at(j,b,v+.008,age);
        const dx=q.x-p.x,dy=q.y-p.y,length=max(.01,hypot(dx,dy));
        const spread=p.size*.104+S*(.069+wind*.21)*age;
        const point=s=>[p.x-p.size*.418*dx/length-s*dy/length*spread,
          p.y-p.size*.418*dy/length+s*dx/length*spread,s,v,age,j.phase,j.depth,0];
        const pair=[point(1),point(-1)];
        if(prev)for(const sample of [prev[0],prev[1],pair[0],pair[0],prev[1],pair[1]]){
          trail.set(sample,count);count+=8;
        }
        prev=pair;
      }
    }
    paint(t,b,craft,rockets,count,power);
    ctx.globalCompositeOperation='lighter';
    for(const p of craft){
      const z=.187*p.size,x=z*sin(p.yaw),y=-z*sin(p.tilt)*cos(p.yaw);
      const ex=p.x+(x*cos(p.roll)-y*sin(p.roll))*1.07,ey=p.y+(x*sin(p.roll)+y*cos(p.roll))*1.07;
      glow(ex,ey,p.size*.146,p.size*.146,.81+.14*sin(6*t));
      glow(ex,ey,p.size*.41,p.size*.008,.43+.33*power);
    }
    for(const p of rockets){
      ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.turn);
      const q=p.size,f=1+.16*cos(39*t+p.spin);
      glow(0,q*.52,q*.26,q*.31,.91);
      glow(0,q*.66,q*.125,q*.38*f,.97);
      glow(0,q*.94,q*.078,q*.54*f,.65);
      ctx.restore();
    }
    for(const d of debris){
      const u=((t+d.phase)%d.life)/d.life;
      const x=d.x+S*(.07*sin(u*4+d.phase)+wind*u);
      const y=h*(1.07-u*d.v+.27*u*u);
      glow(x,y,d.r,d.r*(1.7+d.v),sin(PI*u)*(.54+.29*cos(t*7.+d.phase)));
    }
    const H=b.height,y=b.y+H*.262;
    glow(b.x,y,H*(.107+.092*power),H*.127,.61+.34*power);
    glow(b.x,y,H*.44,H*.009,.52+.41*power);
  };
},({actor,program})=>{
  actor(...directorSurface);
  program(skyVertex,clouds);
  program(flightVertex,metal);
  program(vaporVertex,smoke);
});
}
