// XXIX · 새싹의 성소. Each piece of broken marble returns to its own
// socket. The narrowest fissures close last, under a crown of new growth.
'use strict';
{
const skyV=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),.0,1.);}
  `;
const common=`
    precision highp float;
    uniform sampler2D lattice;
    uniform vec2 view;
    uniform float t,seed;
    vec3 n(vec2 q){
      vec2 f=fract(q);
      return texture2D(lattice,(floor(q)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
  `;
const skyF=common+`
    varying vec2 uv;
    uniform vec3 blade;
    void main(){
      vec2 q=(uv*view-blade.xy)/blade.z;
      float arm=(uv.x-.49)/(uv.y+.17);
      float side=abs(uv.x-.5)*2.;
      vec3 mist=n(uv*vec2(4.,5.)+vec2(seed,.143*t));
      vec3 fog=n(uv*vec2(11.,9.)+mist.gb*.91+vec2(.09,.23)*t);
      float rays=n(vec2(arm*28.+seed,t*.18)).g+.52*n(vec2(arm*67.,t*.32)).r;
      float shaft=bell(arm*2.73)*(.46+.63*rays)*exp(-uv.y*1.67);
      float pulse=1.-smoothstep(.28,.94,uv.y);
      float mass=(.41+.4*mist.g+.21*fog.y)*(.19+.76*side);
      float rise=smoothstep(.0,2.1,t-1.31*side);
      float crown=bell((q.y-.85)*11.)*bell(q.x*4.2);
      float aura=bell(q.x*6.)*bell((q.y-.53)*3.5);
      float light=rise*shaft*(.48+.43*pulse);
      float wave=.62+.38*sin(q.y*11.+t*2.65);
      vec3 col=vec3(.71,.97,.74)*(crown*.38+aura*.17*wave+light);
      col+=rise*mass*vec3(.14,.38,.244);
      gl_FragColor=vec4(col,rise*mass*.77+.25*light);
    }
  `;
const slabV=`
    attribute vec3 pos;
    attribute vec4 centre,face;
    uniform vec2 view;
    uniform float t;
    varying vec3 point,normal;
    varying vec4 state;
    void main(){
      float S=min(view.x,view.y);
      float lift=smoothstep(.0,1.94,t-centre.z);
      float healed=smoothstep(.0,2.14,t-centre.w);
      float gap=1.-healed;
      float wave=sin(t*1.42+face.w);
      vec2 p=pos.xy+(centre.xy-pos.xy)*(.066+.079*(1.-lift))*gap;
      p.x+=S*.018*gap*cos(face.w);
      p.y+=view.y*.62*(1.-lift)+S*(.023*wave*gap-.46*pos.z);
      point=vec3(pos.xy/S,pos.z);
      normal=face.xyz;
      state=vec4(lift,healed,wave,face.w);
      gl_Position=vec4(p/view*vec2(2.,-2.)+vec2(-1.,1.),.48-.61*pos.z,1.);
    }
  `;
const slabF=common+`
    varying vec3 point,normal;
    varying vec4 state;
    void main(){
      vec2 q=point.xy+vec2(point.z*.24,-point.z*1.27);
      vec3 A=n(q*8.+seed);
      vec3 B=n(q*23.+A.gb*1.06);
      vec3 C=n(q*68.+B.gb);
      vec3 grit=n(q*249.);
      float vein=abs(A.g+.36*B.b+.13*C.r+.046*grit.r);
      vec3 N=normalize(normal+.096*grit+.061*B);
      vec3 key=normalize(vec3(.48,-.91,.71));
      float diff=max(.0,dot(key,N));
      float shine=pow(max(.0,dot(N,normalize(key+vec3(0.,0.,1.)))),23.);
      float face=smoothstep(.17,.91,N.z);
      float albedo=.81+.13*A.b+.084*B.r+.061*grit.g-.27*exp(-vein*37.);
      vec3 marble=mix(vec3(.32,.376,.315),vec3(1.,.932,.764),face)*albedo;
      vec3 col=marble*(.48+.67*diff+.19*shine)+.08*face;
      float heal=bell((state.y-.57)*3.4)+.16*state.y;
      float seam=1.-smoothstep(.89,.99,N.z);
      col+=vec3(.69,1.,.62)*heal*(seam*.93+.82*exp(-vein*164.));
      col+=vec3(.23,.38,.13)*(.17+.16*state.z)*seam;
      gl_FragColor=vec4(col,1.);
    }
  `;
const plantV=`
    attribute vec2 uv;
    attribute vec4 form;
    attribute vec2 angle;
    uniform vec2 view;
    uniform float t;
    uniform vec4 base,life;
    varying vec3 normal;
    varying vec4 st;
    varying float young;
    vec3 stem(float u){
      float phase=life.x+u*4.;
      float wind=.046*sin(phase+t*1.28)+.084*cos(phase);
      return base.xyz+vec3(base.w*wind*u+life.y*u,-base.w*u,base.w*.044*sin(u*3.14+life.x));
    }
    vec3 leaf(vec2 q,float bud){
      float u=q.x,v=q.y;
      float a=angle.x*(.14+.86*bud)+.083*sin(t*1.51+form.w);
      float roll=angle.y+.215*cos(t*.94+form.w)+.21*u;
      vec3 along=vec3(sin(a),-cos(a),0.);
      vec3 crosswise=vec3(cos(a)*cos(roll),sin(a)*cos(roll),sin(roll));
      vec3 up=cross(along,crosswise);
      float y=max(.0,(u-.086)/.914);
      float arc=pow(max(.0,sin(3.14159*y)),.76);
      float width=.012+.296*arc*(1.28-.62*y)*(1.+.046*sin(59.*y+form.w));
      float fold=1.39-1.12*bud;
      float f=sin(3.14*u);
      float bend=.31*f*(1.-bud)+(.117+.033*cos(form.w+t))*f-.136*u*u;
      float ridge=width*(.25*v*v+.44*abs(v))*sin(fold);
      return along*u+crosswise*(v*width*cos(fold)+.055*f*sin(form.w))
        +up*(ridge+bend+.024*sin(u*18.+form.w)*v*f);
    }
    void main(){
      float growth=smoothstep(0.,life.w,t-life.z);
      float bud=smoothstep(0.,.97,(growth-form.x)*2.67+max(.0,t-life.z-life.w));
      vec3 world;
      if(form.y<0.){
        float u=uv.x*growth;
        float phi=uv.y*3.14159;
        vec3 tangent=normalize(stem(u+.001)-stem(u));
        vec3 side=normalize(cross(vec3(0.,0.,1.),tangent));
        normal=side*cos(phi)+cross(tangent,side)*sin(phi);
        world=stem(u)+normal*(.014*base.w*(1.15-.79*u)*growth);
        st=vec4(uv,form.w,-1.);
      }else{
        vec3 p=leaf(uv,bud);
        vec3 du=leaf(uv+vec2(.001,0.),bud)-p;
        vec3 dv=leaf(uv+vec2(0.,.001),bud)-p;
        normal=normalize(cross(du,dv));
        world=stem(form.x)+p*form.y*bud;
        st=vec4(uv,form.w,form.z);
      }
      young=1.-bud;
      float focal=max(view.x,view.y);
      float d=1.-world.z/(focal*3.1);
      gl_Position=vec4(((base.xy/view*2.-1.)*d+(world.xy-base.xy)*2./view)*vec2(1.,-1.),-world.z/focal,d);
    }
  `;
const plantF=common+`
    varying vec3 normal;
    varying vec4 st;
    varying float young;
    void main(){
      float x=st.x,y=st.y,a=abs(y),phase=st.z;
      vec3 L=normalize(vec3(.37+.42*cos(t*.73),-.88,.52));
      vec3 H=normalize(L+vec3(0.,0.,1.));
      vec3 N=normalize(normal);
      if(N.z<0.)N=-N;
      vec3 grain=n(st.xy*vec2(69.,22.)+phase);
      vec3 pulp=n(st.xy*vec2(9.,4.)+phase);
      float vein=x*6.9-.72*a-.24*a*a+.052*sin(phase+x*11.)+.056*pulp.g;
      float lat=bell((fract(vein+.5)-.5)*18.)*(1.-a);
      float rib=bell(y*33.);
      N=normalize(N+.11*grain+.059*pulp+vec3(.061*sin(vein*6.283),.0,.0));
      float sun=max(.0,dot(L,N)),transmit=max(.0,-dot(L,N));
      float spec=pow(max(.0,dot(H,N)),39.);
      vec3 col;
      if(st.w<0.){
        col=mix(vec3(.057,.133,.016),vec3(.57,.662,.139),sun);
        col+=.054*grain.r+.039*cos(y*31.+phase)+.13*spec;
      }else{
        float immature=clamp(young+.24+.34*x+.16*sin(phase)+.24*pulp.r,.0,1.);
        vec3 base=mix(vec3(.025,.19,.036),vec3(.67,.809,.136),immature);
        float cell=.87+.089*sin(vein*6.283)+.24*pulp.r+.17*grain.r;
        col=base*(.43+.73*sun+.39*transmit)*cell;
        col+=vec3(.73,.84,.312)*(.32*rib+.27*lat+.32*smoothstep(.89,1.,a));
        col+=vec3(.89,1.,.81)*(.5*spec+.37*pow(1.-N.z,3.)+.29*young);
        if(x<.091)col*=.71;
        // Convex dew lenses track the folded surface. The lower hemisphere
        // focuses a caustic in the leaf and the upper cap reflects the sky.
        vec2 q=st.xy*vec2(6.,1.89)+phase;
        vec3 jitter=n(floor(q));
        vec2 u=(fract(q)-.5-jitter.xy*.46)/(.19+.11*jitter.r);
        float d=dot(u,u);
        if(d<1.&&jitter.b>.16&&x>.15&&a<.88){
          vec3 drop=normalize(N*sqrt(1.-d)+vec3(u,0.));
          col*=.53+.51*max(0.,dot(drop,-L));
          col+=vec3(.83,1.,.72)*(.27*d*d+.91*bell(length(u-vec2(.07,.57))*3.7));
          col+=vec3(1.)*pow(max(0.,dot(drop,H)),16.)*1.63;
        }
      }
      gl_FragColor=vec4(col,1.);
    }
  `;
const flowerSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      p.y+=.046;
      float radial=length(p.xy),a=atan(p.y,p.x+.000001);
      float delay=.11*sin(a*3.)+.15*radial;
      float opening=smoothstep(delay,.87+delay,motion.x);
      float petal=smoothstep(.039,.19,radial);
      float cup=(1.-opening)*petal;
      float fold=-1.29*cup-.084*petal*sin(2.4*t+motion.y+a*3.);
      R=roll(a)*yaw(fold)*roll(-a);
      vec3 q=R*p;
      p=mix(q,vec3(p.xy*(.19+.09*sin(a*6.)),radial*.94+.013),cup*.75);
      p*=motion.z;
    }`,`
    vec3 sparks(){return vec3(1.,.92,.49);}
    vec4 shade(){
      vec3 key=normalize(vec3(-.55,.8,.38));
      float through=sat(dot(-N,key));
      float radial=length(local.xy);
      float cup=smoothstep(.0,.42,radial);
      vec3 wax=mix(vec3(.58,.78,.27),vec3(1.,.995,.94),.57*motion.x+.43*cup);
      vec3 c=albedo*wax*(.53+.43*sat(dot(N,key))+.23*through);
      c+=vec3(.96,1.,.73)*(.29*spec(key,43.)+.18*rim+.12*cup*through);
      c+=vec3(1.,.79,.27)*bell(radial*7.)*(.29+light.x*.5);
      return vec4(c,swordGap(.034,.225,.135));
    }`];
const birdSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float x=abs(p.x),s=sign(p.x);
      float wing=smoothstep(.077,.133,x)*(1.-smoothstep(.13,.171,p.z))*smoothstep(-.083,-.015,p.y);
      vec3 anchor=vec3(s*.084,.056,.041);
      float phase=motion.x-1.52*x;
      float up=.84*sin(phase)+.18;
      float twist=cos(phase)*.44;
      R=yaw(s*(.63+.28*sin(phase+.92))*wing)*roll(up*s*wing)*pitch(twist*wing);
      p=anchor+R*(p-anchor);
      p.y+=.036*sin(t*12.)*smoothstep(.10,.23,-point.z);
      energy=wing;
    }`,`
    vec3 sparks(){return vec3(.96,1.,.73);}
    vec4 shade(){
      vec3 key=normalize(vec3(light.x,.82,.33));
      vec3 sheen=mix(vec3(.09,.59,.48),vec3(.87,.75,.05),.5+.5*sin(9.*dot(V,N)+.86*t));
      float neck=smoothstep(.033,.17,local.y)*sat(albedo.g*3.-albedo.r*2.);
      vec3 c=pow(albedo,vec3(1.1))*(.58+.64*sat(dot(key,N)));
      c+=sheen*(.51*spec(key,8.)+.28*neck+.27*rim)*sat(albedo.g*2.4);
      c+=vec3(1.,.99,.69)*(.39*spec(key,68.)+.39*rim*rim);
      c+=vec3(.95,.75,.35)*tex.w*.21*sat(dot(-key,N));
      return vec4(c,(1.-tex.w*.13)*mix(swordGap(.034,.22,.098),1.,motion.y));
    }`];
ArmoryNature('renewal',({w,h,actor,landmark,spatial,ctx,gl,program,buffer,noise,quad,random:r,smooth})=>{
  const {sin,cos,PI,min,max,abs,hypot}=Math,S=min(w,h),tau=2*PI,narrow=w<650;
  const seed=r(1,73),stones=[],sprouts=[];
  // Clip the slab into complementary cells, retaining the top, bevel and
  // fracture walls of each piece. Adjacent edges coincide once healed.
  const step=max(1,S*(narrow?.206:.156),max(w,h)/32),sites=[];
  for(let y=-step;y<h+step;y+=step){
    for(let x=-step;x<w+step;x+=step){
      sites.push([x+step*r(.04,.95),y+step*r(.03,.97)]);
    }
  }
  function clip(points,x,y,nx,ny){
    const out=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const u=(a[0]-x)*nx+(a[1]-y)*ny,v=(b[0]-x)*nx+(b[1]-y)*ny;
      if(u<0)out.push(a);
      if((u<0)!==(v<0))out.push([a[0]+(b[0]-a[0])*u/(u-v),a[1]+(b[1]-a[1])*u/(u-v)]);
    }
    return out;
  }
  for(const [x,y] of sites){
    const edge=abs(x/w-.5)*2;
    if(edge<.41||y/h<1.045-.382*min(1,edge)**3.2-.074*sin(x/step+seed))continue;
    let poly=[[x-step*2,y-step*2],[x+step*2,y-step*2],[x+step*2,y+step*2],[x-step*2,y+step*2]];
    for(const [px,py] of sites){
      const dx=px-x,dy=py-y;
      if((!dx&&!dy)||abs(dx)>step*3||abs(dy)>step*3)continue;
      poly=clip(poly,x+.5*dx,y+.5*dy,dx,dy);
    }
    if(poly.length<3)continue;
    stones.push({x,y,poly,key:r(0,tau),birth:r(.18,1.06)+.53*edge,z:r(-.008,.013)*S,
      heal:r(2.26,3.18)+edge*2.28});
  }
  for(const side of [-1,1]){
    for(let i=0;i<(narrow?5:8);i++){
      const lead=i===0||i===2;
      const x=(.5+side*(.5-r(.02,narrow?.196:.293)))*w;

      const y=h*r(1.02,1.062);
      const height=h*(lead?r(.402,.594):r(.148,.388));
      const born=(lead?r(1.28,2.65):r(1.57,6.82))+.34*side;
      const leaves=[];
      const rows=lead?4:2;
      for(let j=0;j<rows;j++){
        const p=(j+.84)/rows;
        for(const sign of [-1,1]){
          const size=min(S*r(.107,.193),height*r(.32,.56))*(1.23-p*.58);
          leaves.push({p:p+r(-.035,.032),sign,size,angle:sign*r(.48,1.31),pitch:r(-.71,.37),phase:r(0,tau)});
        }
      }
      sprouts.push({rank:i,x,y,height,born,leaves,phase:r(0,tau),side,
        drift:r(-.066,.153)*S*-side,z:S*(.056+i*.014),duration:r(1.86,3.05)});
    }
  }

  function renderer(){
    const sky=program(skyV,skyF),slab=program(slabV,slabF),plant=program(plantV,plantF);
    if(!sky||!slab||!plant)throw Error('Renewal shader unavailable');
    const handles=[sky,slab,plant];
    const [a,b,c]=handles.map(p=>{
      const u=Object.fromEntries(['view','t','seed','blade','base','life'].map(k=>[k,gl.getUniformLocation(p,k)]));
      gl.useProgram(p);gl.uniform2f(u.view,w,h);gl.uniform1f(u.seed,seed);
      return u;
    });
    gl.activeTexture(gl.TEXTURE0);noise();
    function mesh(p,data,layout){
      const buf=buffer(),stride=layout.reduce((acc,[name,size])=>acc+size,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      const attrs=layout.map(([name,size])=>[gl.getAttribLocation(p,name),size]);
      return draw=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,buf);
        let offset=0;
        for(const [attr,size] of attrs){
          gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,size,gl.FLOAT,false,stride*4,offset);offset+=size*4;
        }
        draw(data.length/stride);
        for(const [attr] of attrs)gl.disableVertexAttribArray(attr);
      };
    }
    const slabData=[];
    for(const s of stones){
      const v=(p,z,n)=>slabData.push(...p,z+s.z/S,s.x,s.y,s.birth,s.heal,...n,s.key);
      for(let j=0;j<s.poly.length;j++){
        const p=s.poly[j],q=s.poly[(j+1)%s.poly.length];
        const dx=q[0]-p[0],dy=q[1]-p[1],len=hypot(dx,dy)||1;
        const normal=[dy/len,-dx/len,.14],bevel=[normal[0],normal[1],.92],top=[0,0,1];
        const pp=[s.x*.048+p[0]*.952,s.y*.048+p[1]*.952],qq=[s.x*.048+q[0]*.952,s.y*.048+q[1]*.952];
        v([s.x,s.y],0,top);v(pp,0,top);v(qq,0,top);
        v(pp,0,bevel);v(qq,0,bevel);v(p,-.009,bevel);
        v(p,-.009,bevel);v(q,-.009,bevel);v(qq,0,bevel);
        v(p,-.009,normal);v(q,-.009,normal);v(p,-.122,normal);
        v(q,-.009,normal);v(p,-.122,normal);v(q,-.122,normal);
      }
    }
    const drawSlab=mesh(slab,slabData,[['pos',3],['centre',4],['face',4]]);
    const plantData=[],indices=[];
    function grid(nx,ny,params){
      const base=plantData.length/8;
      for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++){
        plantData.push(j/nx,i/ny*2-1,...params);
        if(i===ny||j===nx)continue;
        const z=base+i*(nx+1)+j;
        indices.push(z,z+1,z+nx+1,z+1,z+nx+2,z+nx+1);
      }
    }
    for(const s of sprouts){
      s.first=indices.length;
      grid(27,8,[0,-1,-1,s.phase,0,0]);
      for(const leaf of s.leaves)grid(22,10,[leaf.p,leaf.size,leaf.sign+1,leaf.phase,leaf.angle,leaf.pitch]);
      s.count=indices.length-s.first;
    }
    const drawPlant=mesh(plant,plantData,[['uv',2],['form',4],['angle',2]]);
    const index=buffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return (t,blade)=>{
      gl.useProgram(sky);gl.uniform1f(a.t,t);gl.uniform3f(a.blade,blade.x,blade.y,blade.height);quad(sky);
      gl.enable(gl.DEPTH_TEST);gl.useProgram(slab);gl.uniform1f(b.t,t);
      drawSlab(count=>gl.drawArrays(gl.TRIANGLES,0,count));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);
      gl.useProgram(plant);gl.uniform1f(c.t,t);
      drawPlant(()=>{
        for(const s of sprouts){
          if(t<=s.born)continue;
          gl.uniform4f(c.base,s.x,s.y,s.z,s.height);gl.uniform4f(c.life,s.phase,s.drift,s.born,s.duration);
          gl.drawElements(gl.TRIANGLES,s.count,gl.UNSIGNED_SHORT,s.first*2);
        }
      });
      gl.disable(gl.DEPTH_TEST);
    };
  }

  function fallback(t,b){
    const g=ctx.createRadialGradient(b.x,b.y+.57*b.height,0,b.x,b.y+.57*b.height,h*.82);
    g.addColorStop(0,'#e5ffc524');g.addColorStop(.42,'#68945e5c');g.addColorStop(1,'#163c388f');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    for(const s of stones){
      const lift=smooth((t-s.birth)/1.94),gap=1-smooth((t-s.heal)/2.14);
      const c=ctx.createLinearGradient(-step*.5,0,step*.36,.44*step);
      c.addColorStop(0,'#d4c9ae');c.addColorStop(.4,'#acb3a0');c.addColorStop(1,'#788170');
      ctx.save();ctx.translate(s.x,s.y+h*.62*(1-lift));ctx.scale(1-.09*gap,1-.09*gap);
      ctx.beginPath();for(const p of s.poly)ctx.lineTo(p[0]-s.x,p[1]-s.y);
      ctx.closePath();ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#fff1ce';ctx.stroke();ctx.restore();
    }
    for(const s of sprouts){
      const age=t-s.born,growth=smooth(age/s.duration);
      if(growth<=0)continue;
      const node=u=>[s.x+u*(s.drift+.045*s.height*sin(u*4+s.phase+t)),s.y-u*s.height];
      ctx.lineWidth=s.height*.019;ctx.strokeStyle='#749440';ctx.beginPath();
      for(let j=0;j<=32;j++)ctx.lineTo(...node(growth*j/32));ctx.stroke();
      for(const l of s.leaves){
        const bud=smooth((growth-l.p)*2.67+max(0,age-s.duration));
        if(bud<=0)continue;
        ctx.save();ctx.translate(...node(l.p));ctx.rotate(l.angle*bud+.11*sin(t+l.phase));
        ctx.scale(l.size*bud,l.size*bud);
        const leaf=ctx.createLinearGradient(-.25,0,.25,-.13);
        leaf.addColorStop(0,'#bedc5a');leaf.addColorStop(.51,'#537c18');leaf.addColorStop(.54,'#b9da45');leaf.addColorStop(1,'#427039');
        ctx.fillStyle=leaf;ctx.beginPath();ctx.moveTo(0,0);
        ctx.bezierCurveTo(-.42,-.32,-.21,-.73,0,-1);ctx.bezierCurveTo(.21,-.74,.49,-.28,0,0);ctx.fill();
        ctx.strokeStyle='#d2e685';ctx.lineWidth=.009;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-1);
        for(let i=1;i<=5;i++){
          for(const k of [-1,1]){ctx.moveTo(0,-i*.14);ctx.lineTo(k*.16,-i*.14-.14);}
        }
        ctx.stroke();ctx.restore();
      }
    }
  }
  const mote=document.createElement('canvas');mote.width=mote.height=80;
  const brush=mote.getContext('2d'),g=brush.createRadialGradient(40,40,0,40,40,40);
  for(const [v,col] of [[0,'#ffffff'],[.14,'#edffd8bf'],[.37,'#a9ff8e76'],[1,'#79ff6100']])g.addColorStop(v,col);
  brush.fillStyle=g;brush.fillRect(0,0,80,80);
  const lights=Array.from({length:narrow?480:937},(_,i)=>({
    u:Math.random(),lane:i%6,phase:r(0,tau),spread:r(.004,.068),size:r(.32,1.68),velocity:r(.121,.23)
  }));
  function glow(x,y,R,power){
    if(power<.01)return;
    ctx.globalAlpha=min(1,power);ctx.drawImage(mote,x-R,y-R,R*2,R*2);
  }
  function shine(t,b){
    ctx.globalCompositeOperation='lighter';
    ctx.lineCap='round';ctx.strokeStyle='#efffd8';ctx.fillStyle='#ffffdf';
    const tip=b.y+b.height*.854;
    for(const s of stones){
      const age=(t-s.heal)/2.14;
      if(age<0||age>=1)continue;
      const fade=sin(age*PI);
      ctx.beginPath();ctx.moveTo(...s.poly.at(-1));
      for(const q of s.poly)ctx.lineTo(...q);
      ctx.lineWidth=2.1;ctx.globalAlpha=fade*.53;ctx.stroke();
      glow(s.x,s.y,step*.91,fade*.35);
    }
    const arc=(u,lane)=>{
      const side=lane%2?1:-1,pair=lane>>1;
      const phase=t*(.91+.19*pair)+u*(12+3*pair)+seed;
      const distance=pair?.5*w*u:.063*b.height,dither=side*.91+.28*sin(t+lane);
      const x=b.x+side*(pair?distance+.08*S*sin(phase+dither)*u:distance*sin(phase));
      const y=tip-(pair?h*(pair===1?.64:.19)*u:b.height*.645*u)+S*(pair?.086:.011)*sin(PI*u)*cos(phase*.53+dither*.73);
      return [x,y];
    };
    for(let lane=0;lane<6;lane++){
      const reach=smooth((t-.087*lane)/2.46);
      ctx.beginPath();
      for(let i=0;i<=86;i++)ctx.lineTo(...arc(reach*i/86,lane));
      ctx.lineWidth=6.8;ctx.globalAlpha=.084;ctx.stroke();
      ctx.lineWidth=.93;ctx.globalAlpha=.53;ctx.stroke();
    }
    for(const m of lights){
      const u=(m.u+t*m.velocity)%1,growth=smooth(t-.087*m.lane-2.06*u);
      if(growth<.001)continue;
      const phase=t*1.16+m.phase+7.1*u,[x,y]=arc(u,m.lane);
      const band=S*m.spread*(.29+1.35*u)*(m.lane<2?.48:1);
      const px=x+band*sin(phase),py=y+band*cos(phase);
      const power=growth*sin(u*PI)*(.19+.81*cos(phase*2)**4);
      ctx.globalAlpha=power;ctx.fillRect(px,py,m.size,m.size);
      if(m.size>1.1)glow(px,py,m.size*6,power*.81);
    }
    for(const s of sprouts){
      const u=smooth((t-s.born)/s.duration),power=sin(u*PI);
      glow(s.x+u*s.drift,s.y-u*s.height,.21*s.height,power*.64);
    }
    glow(b.x,tip,.22*b.height,.48+.16*sin(2.05*t));
    glow(b.x,b.y+b.height*.222,.138*b.height,.49+.19*sin(t*1.92));
  }
  const paint=gl?renderer():fallback;
  // Each corolla is rooted at the projected tip of a growing stem. The
  // six petals unfurl from the throat, with alternating inner/outer whorls.
  const flower=gl&&actor(...flowerSurface)('renewal-lily');
  const bird=gl&&actor(...birdSurface)('renewal-hummer');
  const focus=1.53*max(w,h),side=Math.random()<.5?-1:1;
  spatial([[0,0],[1.45,-side*.25],[3.76,side*.26],[5.2,side*.34],[6.85,side*.13],[7.94,-side*.34],[9.44,-side*.15],[12,0]]);
  const flowers=sprouts.filter(s=>s.rank===0||s.rank===2);
  for(const f of flowers){
    const main=f.rank===0;
    f.x=w*(.5+f.side*(main?r(.268,.301):r(.386,.415)));
    f.drift=0;
    f.height=h*(main?r(.473,.542):r(.306,.375));
    f.born=main?(f.side===side?1.39:2.1):r(2.45,3.92);
    f.duration=main?2.32:r(1.78,2.27);
    f.width=S*(main?(narrow?.238:.201):(narrow?.147:.125));
  }
  function blossom(s,t){
    const u=smooth((t-s.born)/s.duration),a=s.phase+u*4;
    const wind=.046*sin(a+t*1.28)+.084*cos(a);
    const z=s.z+s.height*.044*sin(u*3.14+s.phase);
    const d=1-z/(3.1*max(w,h));
    const x=s.x+(s.height*wind*u+s.drift*u)/d,y=s.y-s.height*u/d;
    const age=t-s.born-s.duration;
    const width=s.width*(.18+.82*smooth((age+.62)/1.2));
    const at=[x,y,z,width],pose=[-s.side*.31+.084*cos(t+s.phase),-.45+.104*sin(t*1.28+a),s.phase+.101*sin(1.56*t),1];
    const open=smooth((age+.18)/1.52);
    return {at,pose,age,open,tip:landmark(at,pose,focus,0,0,.158)};
  }
  function garden(t,b){
    if(!gl)return;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const swap=smooth((t-6.41)/1.32),cross=sin(PI*swap),arrive=smooth((t-2.49)/1.95),leave=smooth((t-9.61)/1.84);
    const sip=smooth((t-4.35)/.71)-smooth((t-5.81)/.63)+smooth((t-7.71)/.69)-smooth((t-9.21)/.58);
    const guest=side*(1-2*swap);
    let tx=0,ty=0;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const s of flowers){
      const {at,pose,age,open,tip}=blossom(s,t);
      const weight=s.rank===0?.5+.5*s.side*guest:0;
      tx+=tip[0]*weight;ty+=tip[1]*weight;
      if(age<-.6)continue;
      const pollinate=sip*weight;
      const shown=flower(t,b,at,pose,[open,s.phase,.42+.58*smooth((age+.57)/1.17),0],[pollinate,0,0,0],smooth((age+.6)*3),focus);
      if(!shown)continue;
      const [x,y,L]=tip;
      glow(x,y,L*.39,shown*open*(.26+pollinate*.4));
      for(let j=0;j<27;j++){
        const u=(j*.618+t*.62)%1,v=j*17+s.phase;
        const dx=L*(.1+.61*u)*sin(v+u*3.04),dy=-L*(u+.14*cos(v+u));
        glow(x+dx,y+dy,L*.022,shown*open*sin(u*PI)*(.34+.62*pollinate));
      }
    }
    ctx.restore();
    if(!bird?.ready?.()||t<2.4)return;
    const fly=arrive-leave;
    const x=tx-guest*S*.045*(1-sip)+side*w*(.46*(1-arrive)-.61*leave);
    const y=ty-S*(.12-.11*sip+.015*sin(t*7.23)*(1-.71*sip))-h*(.287*cross+.23*(1-fly));
    const pan=guest*1.33+.38+.16*cos(4.5*t)*(1-sip);
    const pose=[pan,.23+.17*sip+.095*sin(2.48*t),-(.21+.75*sip)*guest-.26*cross,1];
    const at=[x,y,S*(.132-.52*cross),S*(narrow?.366:.373)];
    // Invert the projected beak position to pin it to the moving stamen.
    const [bx,by,k]=landmark(at,pose,focus,-.124,.203,.232);
    const zoom=k*(focus-at[2])/(focus*at[3]);
    at[0]+=(x-bx)/zoom;at[1]+=(y-by)/zoom;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    bird(t,b,at,pose,[t*47.4+sin(4.7*t)*.91,smooth(2*cross),0,0],[-side,0,0,0],smooth(fly*2.1),focus);
  }
  return (t,b)=>{paint(t,b);garden(t,b);shine(t,b);};
},({actor,program})=>{
  actor(...flowerSurface);
  actor(...birdSurface);
  program(skyV,skyF);
  program(slabV,slabF);
  program(plantV,plantF);
});
}
