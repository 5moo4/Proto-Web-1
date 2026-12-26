// XXXVII · 거울의 미궁
'use strict';
ArmoryNature('mirror',({w,h,img,ctx,gl,random:r,smooth,atmosphere,buffer,program,texture,invalidate})=>{
  const {cos,sin,PI,min,max,abs,hypot}=Math,S=min(w,h),seed=r(0,49),tau=PI*2;
  if(!img.complete)img.addEventListener('load',invalidate,{once:true});
  const shade=gl&&atmosphere(`
    void main(){
      vec2 b=(uv*view-blade.xy)/blade.z;
      float side=2.*abs(uv.x-.5);
      vec2 p=(uv-.5)*view/min(view.x,view.y);
      vec3 field1=field(p*3.+vec2(seed,time*.22));
      float a=atan(p.y,abs(p.x)+.015);
      float fan=field(vec2(a*26.,seed-.31*time)).g;
      float ray=field(vec2(a*78.,seed)).b;
      float shaft=field(vec2(uv.x*49.+sin(time*.86+uv.y*.54),seed)).x;
      vec3 sky=mix(vec3(.024,.04,.083),vec3(.38,.51,.71),clamp(.18+.32*field1.r+.29*fan+.13*ray+.46*shaft,.0,1.));
      float safe=smoothstep(.054,.32,abs(b.x)+max(.0,abs(b.y-.5)-.3));
      float mist=safe*smoothstep(.01,1.31,time-.71*length(p))*(.59+.21*side);
      float y=.46+.376*sin(1.97*time+seed);
      float flare=bell((b.y-y)*69.)*bell(b.x*5.)+bell(b.x*27.)*bell((b.y-y)*14.);
      vec3 rainbow=.67+.33*cos(vec3(.0,1.8,3.6)+b.x*28.);
      gl_FragColor=vec4(sky*mist+rainbow*flare*.69,mist);
    }`,seed);
  const vert=`
    attribute vec3 pt,normal;
    attribute float face;
    uniform vec2 view;
    uniform vec4 pose,origin;
    varying vec3 N,P;
    varying float cut;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 turn(vec3 p){
      p.yz=rot(pose.x)*p.yz;
      p.xz=rot(pose.y)*p.xz;
      p.xy=rot(pose.z)*p.xy;
      return p;
    }
    void main(){
      P=pt;cut=face;N=turn(normal);
      vec3 v=turn(pt);
      float depth=1.-.31*v.z;
      vec2 pixel=origin.xy+origin.z*v.xy/depth;
      gl_Position=vec4(pixel/view*vec2(2.,-2.)+vec2(-1.,1.),origin.w-v.z*.15,1.);
    }`;
  const frag=`
    precision highp float;
    varying vec3 N,P;
    varying float cut;
    uniform sampler2D photo,lattice;
    uniform vec4 pose;
    uniform vec3 data;
    uniform float time,ready;
    float bell(float x){return exp(-x*x);}
    vec2 mirror(vec2 p){return 1.-abs(mod(p,2.)-1.);}
    void main(){
      vec3 n=normalize(N);
      if(n.z<0.)n=-n;
      vec3 eye=normalize(vec3(P.xy*.19,-1.));
      vec3 ref=reflect(eye,n);
      float grazing=pow(max(0.,1.-abs(dot(n,eye))),3.);
      vec3 dust=texture2D(lattice,P.xy*.89+P.z).rgb-.5;
      vec2 env=vec2(.5,data.x)+vec2(-P.x*1.34,P.y)*pose.w;
      env+=vec2(-ref.x,ref.y)*vec2(.42,.35)*data.y;
      float shift=.0015+.008*grazing+.015*cut;
      vec3 c=vec3(texture2D(photo,mirror(env+vec2(shift,0.))).r,
                  texture2D(photo,mirror(env)).g,
                  texture2D(photo,mirror(env-vec2(shift,0.))).b);
      float sky=smoothstep(-.51,.61,-ref.y);
      float window=bell((ref.x+.29*ref.y+.43*sin(.76*time))*10.);
      float pane=bell((ref.y-.37*ref.x-.61)*13.);
      vec3 noon=mix(vec3(.054,.082,.12),vec3(.56,.67,.85),sky);
      vec3 spectrum=.57+.43*cos(vec3(0.,2.,4.)+ref.x*5.+ref.y*11.+time);
      c=mix(noon,c,ready*.95);
      c*=vec3(.89,.96,1.08)*(.83+.31*sky);
      c+=noon*.053+vec3(.84,.91,1.)*(.086*window+.13*pane+.23*grazing);
      c+=dust*.023+spectrum*.033;
      if(cut>.5){
        float spec=bell((ref.x+.37*ref.y-.53*sin(1.1*time))*7.);
        vec3 metal=mix(vec3(.038,.063,.086),vec3(.72,.84,.96),sky);
        c=.42*c+metal*(.34+.23*cut)+vec3(.82,.93,1.)*(window+pane+spec)*.84+spectrum*.18;
        if(cut>1.5)c+=vec3(.54,.52,.48);
      }
      gl_FragColor=vec4(c*data.z,data.z);
    }`;
  // Draw a front plate, back silvering and a continuous series of bevel
  // bands. Narrow hairline cuts have their own normals and catch the light.
  function mesh(polys){
    const data=[];
    function face(a,b,c,d,m){
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      const X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2];
      const N=[y*Z-z*Y,z*X-x*Z,x*Y-y*X],length=hypot(...N)||1;
      const n=N.map(x=>x/length);
      for(const p of d?[a,b,c,c,d,a]:[a,b,c])data.push(...p,...n,m);
    }
    for(const m of polys){
      m.first=data.length/7;
      const bevel=m.hero?.018:.054;
      const depth=m.hero?.011:.036;
      const point=(i,d,z)=>[m.points[i][0]*(1-d),m.points[i][1]*(1-d),z];
      for(let j=0;j<m.points.length;j++){
        const k=(j+1)%m.points.length;
        for(const s of [-1,1]){
          const z=s*depth;
          face([0,0,z],point(j,bevel,z),point(k,bevel,z),null,0);
          face(point(j,bevel,z),point(k,bevel,z),point(k,.002,z*.4),point(j,.002,z*.4),1);
          face(point(j,.002,z*.4),point(k,.002,z*.4),point(k,0,0),point(j,0,0),2);
        }
      }
      m.count=data.length/7-m.first;
    }
    const vb=buffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    return vb;
  }
  const shards=[];
  for(const side of [-1,1]){
    for(let k=0;k<3;k++){
      const width=k===0?.241:r(.178,.213);
      const points=[[-width,-r(.22,.45)],[r(-.11,.11),-.54],[width,-.29],
        [width*.72,r(.25,.42)],[r(-.13,.1),.55],[-width,.267]];
      shards.push({hero:true,side,k,points,z:.36-k*.068,phase:r(0,tau),wait:.59*k+.49+.32*side});
    }
    for(let k=0;k<(w<680?26:48);k++){
      const width=r(.14,.44),q=r(-.18,.18);
      const points=[[q,-.57],[width,r(-.16,.12)],[r(-.19,.11),.54],[-width,r(-.24,.22)]];
      if(k%3===0){
        points.splice(2,1);points[1][1]=r(.14,.41);points[2][1]=r(.15,.32);
      }
      shards.push({side,k,points,z:r(.45,.96),phase:r(0,tau),wait:r(.06,3.71),X:r(.135,.56),
        Y:r(-.08,1.12),speed:r(.52,1.75),R:r(.036,.159),life:r(4.76,7.71)});
    }
  }
  function gpu(){
    const p=program(vert,frag);
    if(!p)throw Error('Mirror facets unavailable');
    const vb=mesh(shards);
    const attr=['pt','normal','face'].map(n=>gl.getAttribLocation(p,n));
    const loc=n=>gl.getUniformLocation(p,n);
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);
    gl.uniform1i(loc('lattice'),0);gl.uniform1i(loc('photo'),1);
    const origin=loc('origin'),pose=loc('pose'),data=loc('data'),time=loc('time'),ready=loc('ready');
    gl.uniform1f(ready,0);
    const reflection=texture();
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,reflection);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([64,72,83,255]));
    gl.activeTexture(gl.TEXTURE0);
    let uploaded=false;
    return (t,b,list)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);shade(t,b);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
      gl.useProgram(p);gl.uniform1f(time,t);
      if(!uploaded&&img.complete&&img.naturalWidth){
        uploaded=true;gl.activeTexture(gl.TEXTURE1);
        try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.uniform1f(ready,1);}
        catch{gl.uniform1f(ready,0);}
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      attr.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,i*12);});
      for(const m of list){
        gl.uniform4f(origin,m.x,m.y,m.size,.73-1.52*m.z);
        gl.uniform4f(pose,m.pitch,m.yaw,m.roll,m.zoom);
        gl.uniform3f(data,m.offset,m.reflection,m.a);
        gl.drawArrays(gl.TRIANGLES,m.first,m.count);
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  function fallback(t,b,list){
    ctx.fillStyle='#10223784';ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();ctx.globalAlpha=m.a;ctx.translate(m.x,m.y);ctx.rotate(m.roll);
      ctx.scale(m.size*cos(m.yaw),m.size*cos(m.pitch));
      ctx.beginPath();for(const [x,y] of m.points)ctx.lineTo(x,y);
      ctx.closePath();ctx.fillStyle='#506177';ctx.fill();
      ctx.lineWidth=.009;ctx.strokeStyle='#bcd9fa';ctx.stroke();ctx.clip();
      if(img.complete&&img.naturalWidth){
        ctx.scale(-1,1);ctx.drawImage(img,-.373/m.zoom,-m.offset/m.zoom,.746/m.zoom,1/m.zoom);
      }
      const g=ctx.createLinearGradient(-.3,-.3,.2,.16);
      g.addColorStop(0,'#9fcaff61');g.addColorStop(.64,'#fff4');g.addColorStop(.69,'#fffa');g.addColorStop(1,'#fff0');
      ctx.fillStyle=g;ctx.fillRect(-.7,-.75,1.4,1.5);ctx.restore();
    }
  }
  const draw=gl?gpu():fallback;
  const glitter=document.createElement('canvas');glitter.width=glitter.height=72;
  const g=glitter.getContext('2d'),halo=g.createRadialGradient(36,36,0,36,36,36);
  halo.addColorStop(0,'#fff');halo.addColorStop(.13,'#ecf5ffdc');halo.addColorStop(.33,'#abdcff85');halo.addColorStop(1,'#72bbff00');
  g.fillStyle=halo;g.fillRect(0,0,72,72);
  function glow(x,y,s,d,a){ctx.globalAlpha=min(1,max(0,a));ctx.drawImage(glitter,x-s,y-d,2*s,2*d);}
  return (t,b)=>{
    const list=[];
    for(const m of shards){
      const u=t-m.wait,phi=m.phase,s=m.side;
      if(u<0)continue;
      if(m.hero){
        const k=m.k;
        const form=smooth(u/2.36),shatter=smooth((t-7.22-.43*k)/2.91);
        const span=w<680?.342:.26;
        m.size=min(h*(.58-.078*k),w*((w<680?.467:.391)-.06*k));
        m.x=b.x+s*w*((span+k*(w<680?.126:.1)+.021*sin(t*.92+phi))*form+.41*shatter);
        m.y=b.y+b.height*.43+(h*(.45+.076*cos(t*.84+phi)+s*(k-1)*(w<680?.116:.169))-b.y-b.height*.43)*form;
        m.pitch=.16*sin(1.17*t+phi)+.71*(1-form)+shatter*2.;
        m.yaw=s*(.31+.16*cos(t*1.27+phi)+1.18*(1-form)+3.*shatter);
        m.roll=s*(.17+.23*sin(.87*t+phi)+.8*(1-form)+shatter*1.7);
        m.zoom=.79+.16*sin(t*.96+phi);
        m.offset=.42+.076*cos(t*.79+phi);
        m.reflection=.037+.37*(1.-form)+.151*shatter;
        m.a=smooth(u/1.57)*(1.-shatter)*(.94-.12*k);
      }else{
        const form=smooth(u/2.12),v=u/m.life;
        const q=u*m.speed+phi;
        m.x=b.x+s*w*(m.X+.091*sin(q))*form;
        m.y=b.y+b.height*(.23+.45*cos(phi)**2)*(1-form)+h*(m.Y+.099*cos(q*.78)+.19*(v-.6))*form;
        m.size=S*m.R*(.57+.69*m.z);
        m.pitch=sin(q)*1.33;m.yaw=phi+u*m.speed*.76;m.roll=u*s*.58+phi;
        m.a=smooth(u/.97)*smooth((1-v)*3.4)*(.48+.51*m.z);
        m.zoom=.49;m.offset=.29+.14*sin(q);m.reflection=.77;
      }
      if(m.a<.004)continue;
      const x=abs(m.x-b.x)/w;
      m.a*=.12+.88*max(smooth((x-.089)/.17),smooth((m.y-b.y)/47)*smooth((b.y+b.height-m.y)/47)*smooth((x-.021)/.133));
      list.push(m);
    }
    list.sort((a,b)=>a.z-b.z);draw(t,b,list);
    ctx.globalCompositeOperation='lighter';
    for(const m of list){
      const a=m.a*(.5+.5*cos(t*3.19+m.phase))**13;
      if(a<.05)continue;
      const [u,v]=m.points[0],z=m.hero?.011:.036;
      const dz=v*sin(m.pitch)+z*cos(m.pitch);
      const scale=m.size/(1-.31*(u*sin(m.yaw)+dz*cos(m.yaw)));
      const x=scale*(u*cos(m.yaw)-dz*sin(m.yaw)),y=scale*(v*cos(m.pitch)-z*sin(m.pitch));
      const px=m.x+x*cos(m.roll)-y*sin(m.roll),py=m.y+x*sin(m.roll)+y*cos(m.roll);
      const R=m.hero?min(m.size*.145,62):min(m.size*.39,32);
      glow(px,py,R*.74,R*.74,a);glow(px,py,R*1.72,R*.059,a);glow(px,py,R*.094,R*1.12,a);
    }
    const y=b.y+b.height*(.46+.376*sin(1.97*t+seed));
    glow(b.x,y,b.height*.139,b.height*.139,.72);
    glow(b.x,y,b.height*.54,b.height*.011,.77);
  };
});
