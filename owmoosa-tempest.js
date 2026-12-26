(() => {
  'use strict';
  const screen=document.createElement('div');
  const sky=document.createElement('canvas'),weather=document.createElement('canvas');
  screen.className='tempest-screen';
  screen.dataset.effect='tempest';
  screen.setAttribute('aria-hidden','true');
  screen.append(sky,weather);
  document.body.append(screen);

  const ctx=weather.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {cos,sin,sqrt,exp,min,max,PI,pow,abs}=Math;
  const random=(a,b)=>a+(b-a)*Math.random(),tau=2*PI;
  const clamp=x=>min(1,max(0,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=x=>exp(-x*x);
  const fract=x=>x-Math.floor(x);
  let scene,frame,gl,uniforms;

  const vertex=`
    attribute vec2 point;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(point,0.,1.);
      uv=point*vec2(.5,-.5)+.5;
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D grain;
    uniform float time,hand,gust,flash;
    uniform vec2 seed,view;
    uniform vec3 blade;

    float bell(float x){return exp(-x*x);}
    mat2 turn(float a){
      float c=cos(a),s=sin(a);return mat2(c,s,-s,c);
    }
    // Layers xy and zw are two independent 3D fields. Adjacent z slices
    // share samples so the shape evolves continuously between depths.
    vec2 field(vec3 p){
      vec3 g=fract(p);
      g=g*g*(3.-2.*g);
      vec3 cell=floor(p);
      vec2 xy=cell.xy+cell.z*vec2(37.,17.)+g.xy;
      vec4 v=texture2D(grain,(xy+.5)/256.);
      return mix(v.xz,v.yw,g.z)-.5;
    }
    vec2 fbm(vec3 p){
      vec2 sum=vec2(0.);
      float amp=.64;
      for(int k=0;k<6;k++){
        vec2 v=field(p);
        sum+=v*amp;
        p.xy=mat2(1.76,1.08,-1.08,1.76)*p.xy+v*.63;
        p.z=2.04*p.z+.23;
        amp*=.53;
      }
      return sum;
    }
    vec4 layer(vec3 color,float alpha){return vec4(color*alpha,alpha);}
    vec4 over(vec4 a,vec4 b){return a+(1.-a.a)*b;}

    // The high cloud deck is tilted toward the viewer. Its outer bands
    // lag the eye, shearing the cloud mass into broken spiral arms.
    vec4 anvil(vec2 pos,float t){
      vec2 p=pos*vec2(1.,1.18);
      p.y+=p.x*.18*hand;
      p.x+=.029*cos(t*.83+seed.x);
      float r=length(p);
      vec2 u=turn(hand*(1.18*r+t*.34+.085*gust)+seed.y)*p;
      vec3 q=vec3(u*5.8+seed,t*.21);
      vec2 warp=field(q*.75);
      vec2 edge=field(q*1.64+vec3(warp*1.28,t*.09));
      vec2 a=fbm(q+vec3(warp*1.48+.38*edge,0.));
      vec2 streak=turn(hand*(r*4.21+.28*t)+seed.x)*p;
      float arms=streak.y/(r+.001)+a.x*.75;
      vec2 detail=fbm(vec3(streak*vec2(5.8,10.5)+seed+edge*.77,t*.29));
      float curl=.67*a.x+.31*detail.y+.31*edge.y;
      vec2 wisp=fbm(vec3(u*24.7+seed+.93*detail+.8*a,t*.49));
      curl+=wisp.x*.34;
      float cloud=.22+.26*arms*arms+.79*curl+.22*detail.x;
      float front=t-.46-2.1*r+.56*warp.x+.62*arms;
      float age=smoothstep(0.,1.72,front)*(1.-smoothstep(8.56,11.7,t-1.1*r+.62*curl));
      float rim=smoothstep(.136,.46,r+.088*curl);
      float opacity=smoothstep(.04,.64,cloud)*rim;
      float highlights=smoothstep(-.3,.49,.65*detail.x+.74*a.y+.51*warp.y+.16*arms+.55*wisp.y);
      float silver=smoothstep(.095,.51,curl+.29*detail.x);
      float light=bell((streak.y+.16)*4.6)+.35*bell((streak.y-.41)*3.6);
      vec3 color=mix(vec3(.035,.047,.081),vec3(.38,.42,.515),highlights);
      color+=vec3(.37,.39,.43)*silver+vec3(.24,.16,.54)*(light+.12)*flash;
      color+=vec3(.16,.17,.24)*bell((cloud-.34)*5.)*highlights;
      return layer(color,age*(.84*opacity+.13*rim));
    }
    // Cross-sections through a turbulent helix. Twisted wind coordinates
    // follow rising air, back-facing wisps pass behind the steel.
    vec4 vortex(vec2 b,float t){
      float height=b.y;
      float lift=clamp(height,0.,1.27);
      float radius=.083+.12*lift+.22*lift*lift;
      float centre=sin(5.1*height-t*1.07+seed.x)*radius*.25+.026*sin(11.*height+t*.76);
      float x=(b.x-centre)/radius;
      if(abs(x)>2.55||height<-.155||height>1.75)return vec4(0.);
      float arrival=smoothstep(-.17,.81,t-height*1.43);
      float fading=1.-smoothstep(8.11,10.32,t-height*1.3);
      float base=smoothstep(-.14,.068,height)*(1.-smoothstep(.97,1.69,height));
      float edge=1.-smoothstep(1.64,2.5,abs(x));
      float trans=1.;
      vec3 outColor=vec3(0.);
      float clock=t*2.23+.43*gust;
      float h=height*14.3-3.64*lift*lift;
      float swirl=hand*(clock-h)+seed.y;
      vec2 radial=vec2(sin(swirl),cos(swirl));
      float steel=bell(b.x*17.)*smoothstep(-.012,.1,height)*(1.-smoothstep(.80,.89,height));
      for(int i=0;i<5;i++){
        float z=1.4-.70*float(i);
        vec2 section=vec2(x,z);
        float r=length(section);
        vec2 flow=turn(hand*(clock+.39*r-.97*height))*section;
        vec3 q=vec3(flow*1.74+seed,(height-t*.155)*6.17);
        q.yz+=field(q*.74)*1.07;
        vec2 n=fbm(q);
        float dist=length(section-radial*(.99+.32*n.y));
        float second=length(section+radial*.8);
        float band=bell(dist*1.59)+.48*bell(second*1.73)+.24*bell((r-.9)*1.92);
        float cover=band+1.25*n.x+.53*n.y;
        float density=smoothstep(.32,.96,cover)*(1.-smoothstep(.58,2.33,r*.89));
        float light=clamp(.43-.23*x+.91*n.y+.57*n.x+.13*z,0.,1.);
        float glow=bell((r-.61)*1.95)*(.51+.49*sin(height*13.-t*3.28));
        vec3 color=mix(vec3(.083,.08,.145),vec3(.85,.875,1.),light);
        color+=vec3(.48,.27,1.)*glow*(.24+flash*.93);
        color+=vec3(.39,.41,.50)*bell((cover-.55)*6.)*light;
        float visible=1.-steel*(z<0.?1.:.81);
        float alpha=density*visible*.78;
        outColor+=trans*alpha*color;
        trans*=1.-alpha;
      }
      return vec4(outColor,1.-trans)*arrival*fading*base*edge*.81;
    }
    void main(){
      float t=time;
      vec2 b=(uv*view-blade.xy)*vec2(1.,-1.)/blade.z;
      vec2 p=uv-vec2(.5,.475);
      p.x*=clamp(view.x/view.y,.73,1.55);
      vec4 storm=anvil(p,t);
      vec4 twister=vortex(b,t);
      vec4 clouds=over(twister,storm);
      float ground=bell(b.x*3.15)*bell(b.y*8.);
      vec2 mist=vec2(0.);
      if(ground>.001)mist=fbm(vec3(b*vec2(4.83,8.45)+vec2(-hand*t*.91,t*.52)+seed,t*.26));
      float contact=smoothstep(.12,1.22,t)*(1.-smoothstep(8.5,10.83,t));
      float spray=smoothstep(-.36,.61,mist.x+.45*mist.y+.09);
      vec3 vapor=mix(vec3(.27,.30,.42),vec3(.79,.76,.94),spray);
      clouds=over(layer(vapor,contact*ground*spray*.83),clouds);
      float air=bell(b.x*6.7)*bell((b.y-.44)*2.7);
      float arc=bell((abs(b.x)-.036)*72.)*smoothstep(.0,.18,b.y)*(1.-smoothstep(.53,.65,b.y));
      clouds.rgb+=vec3(.31,.17,.68)*(air*.37+.63*arc+.28*ground)*contact*(.37+flash);
      float gap=bell((b.y+.113)*15.)*bell(b.x*3.9);
      float engraving=bell((b.y-.615)*15.)*bell(b.x*6.2);
      gl_FragColor=clouds*(1.-.87*gap-.31*engraving);
    }`;

  function createSky(){
    gl=sky.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return;
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return;}
    gl.useProgram(p);
    const point=gl.getAttribLocation(p,'point');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    const data=new Uint8Array(256*256*4);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const a=(x+256*y)*4,b=(((x-37)&255)+256*((y-17)&255))*4;
      data[a]=data[b+1]=random(0,256);data[a+2]=data[b+3]=random(0,256);
    }
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    return Object.fromEntries(['time','hand','flash','gust','blade','seed','view']
      .map(name=>[name,gl.getUniformLocation(p,name)]));
  }

  // Build the convex hull of each wet basalt chip only once. A rotating
  // shard keeps its own strata, pits and chipped edges throughout the flight.
  function makeGrit(w,h,handedness){
    const {min,max,sin,cos,hypot,pow}=Math,short=min(w,h),rnd=(a,b)=>a+Math.random()*(b-a);
    const sat=x=>min(1,max(0,x));
    function shard(){
      const sx=rnd(.71,1.14),sy=rnd(.51,.94),sz=rnd(.5,1.);
      const verts=Array.from({length:13},(_,i)=>{
        const y=1-(i+.5)/6.5,r=Math.sqrt(1-y*y),a=i*2.4+rnd(-.56,.56);
        return [sx*r*cos(a)*rnd(.63,1.27),sy*y*rnd(.65,1.26),sz*r*sin(a)*rnd(.71,1.25)];
      });
      const faces=[];
      for(let i=0;i<11;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<13;k++){
        const a=verts[i],b=verts[j].map((v,l)=>v-a[l]),c=verts[k].map((v,l)=>v-a[l]);
        let x=b[1]*c[2]-b[2]*c[1],y=b[2]*c[0]-b[0]*c[2],z=b[0]*c[1]-b[1]*c[0];
        const d=x*a[0]+y*a[1]+z*a[2],sign=d>0?1:-1;
        if(verts.some(v=>(v[0]*x+v[1]*y+v[2]*z-d)*sign>.00001))continue;
        const m=sign/hypot(x,y,z);
        const pits=Array.from({length:11},()=>{
          const u=Math.sqrt(Math.random()),v=u*Math.random();
          return [1-u,u-v,v,rnd(.016,.103),Math.random()];
        });
        faces.push({i,j,k,n:[x*m,y*m,z*m],albedo:rnd(.64,1.08),pits});
      }
      return {verts,faces};
    }
    const particles=Array.from({length:w<650?153:244},(_,i)=>{
      const large=i<26,near=large&&i%5===2;
      return {mesh:large?shard():null,start:large? .63+(i+Math.random())*.29:rnd(.56,8.91),
        life:large?rnd(2.4,3.71):rnd(.74,2.86),phi:rnd(-3.14,3.14),spin:rnd(1.7,4.1),
        yaw:rnd(-4,4),tilt:rnd(-4,4),drift:rnd(.67,1.32),lift:rnd(.71,1.28),
        scale:large?(near?rnd(.018,.024):rnd(.008,.017))*min(1080,max(585,short)):rnd(.41,2.2),
        radius:large?rnd(.24,.44):rnd(.095,.385),stretch:rnd(.72,1.92)};
    });
    function rock(ctx,p,pulse){
      const {mesh,age,r}=p,a=p.phi+p.yaw*age,b=p.tilt*age+p.spin;
      const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
      const rotate=([x,y,z])=>[ca*x+sa*z,cb*y-sb*(ca*z-sa*x),sb*y+cb*(ca*z-sa*x)];
      const points=mesh.verts.map(rotate);
      ctx.lineWidth=.6/r;ctx.lineJoin='round';
      for(const f of mesh.faces){
        const [nx,ny,nz]=rotate(f.n);
        if(nz<=0)continue;
        const A=points[f.i],B=points[f.j],C=points[f.k];
        const key=max(0,-.49*nx-.86*ny+.13*nz),rim=pow(1-nz,3);
        const wet=pow(max(0,-.32*nx-.6*ny+.73*nz),26);
        const bounce=max(0,-nx*Math.sign(p.xOffset)*.81-ny*.32+nz*.48)*pulse;
        const v=(10+key*48+rim*33+wet*143)*f.albedo;
        ctx.fillStyle=ctx.strokeStyle='rgb('+(v+44*bounce)+','+(v+2+32*bounce)+','+(v*1.09+6+89*bounce)+')';
        ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.lineTo(C[0],C[1]);ctx.closePath();
        ctx.fill();ctx.stroke();
        if(r<4)continue;
        for(const [u,v,q,size,grain] of f.pits){
          const x=A[0]*u+B[0]*v+C[0]*q,y=A[1]*u+B[1]*v+C[1]*q;
          ctx.fillStyle=grain<.56?'#040509a8':grain>.87&&key+rim+bounce>.54?'#ede3dabc':'#b2aebc46';
          ctx.fillRect(x,y,size*1.26,size*.69);
        }
        if(key+.68*rim+bounce>.77){
          ctx.strokeStyle='#efebff9c';ctx.lineWidth=.77/r;
          ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(A[0]*.42+.58*B[0],A[1]*.42+.58*B[1]);ctx.stroke();
          ctx.lineWidth=.6/r;
        }
      }
    }
    return function drawGrit(ctx,t,card,pulse){
      if(t<.56||t>=10.67)return;
      const active=[],base=card.top+.847*card.h;
      for(const p of particles){
        const age=t-p.start,u=age/p.life;
        if(u<=0||u>=1)continue;
        // The updraft widens as rubble escapes the foot of the sword.
        const angle=p.phi+handedness*p.spin*age*(1-.24*u)+.17*sin(t*3.2+p.tilt);
        const radius=card.h*.067+p.radius*min(w,short*1.54)*(1-Math.exp(-3.17*u));
        const z=cos(angle)*radius/short,zoom=1/(1-.74*z);
        const xOffset=zoom*sin(angle)*radius;
        const rise=age*p.lift*(card.h*.34+short*.034);
        p.x=card.x+xOffset;p.xOffset=xOffset;p.z=z;p.age=age;
        p.y=base-rise+(zoom-1)*(card.h*.41-rise)+zoom*(card.h*.039*sin(angle+p.phi)+short*.015*sin(p.drift*7*age));
        p.r=p.scale*zoom;
        if(p.y<-p.r*2||p.x<-p.r*2||p.x>w+p.r*2)continue;
        const clear=sat((Math.abs(xOffset)/card.h-.028)*11);
        p.alpha=sat(age*5)*sat((1-u)*4.5)*sat((10.67-t)*1.28)*(.74+.26*sat(z*3))*
          (clear+(1-clear)*(z<0? .015:.29));
        active.push(p);
      }
      active.sort((a,b)=>a.z-b.z);
      ctx.save();ctx.globalCompositeOperation='source-over';
      for(const p of active){
        ctx.globalAlpha=p.alpha;
        ctx.save();ctx.translate(p.x,p.y);
        if(p.mesh){ctx.scale(p.r,p.r);rock(ctx,p,pulse);}
        else{
          ctx.rotate(p.phi+p.tilt*p.age);
          ctx.fillStyle='#0a0b10';ctx.fillRect(-p.r*.5,-p.r*.5,p.r*p.stretch,p.r);
          if(p.r>1){ctx.fillStyle='#cdc5dd96';ctx.fillRect(-p.r*.5,-p.r*.5,p.r,.54);}
        }
        ctx.restore();
      }
      ctx.restore();
    };
  }

  function sprite(stops){
    const c=document.createElement('canvas');
    c.width=c.height=128;
    const g=c.getContext('2d'),fill=g.createRadialGradient(64,64,0,64,64,64);
    for(const [u,color] of stops)fill.addColorStop(u,color);
    g.fillStyle=fill;g.fillRect(0,0,128,128);
    return c;
  }
  const flare=sprite([[0,'#fff'],[.078,'#e4e2ffb6'],[.24,'#a99dff68'],[.51,'#7c66ef26'],[1,'#7669d900']]);
  const glint=sprite([[0,'#fff'],[.19,'#efeaffdb'],[.49,'#d5d4ff61'],[1,'#cfd3ff00']]);
  function glow(img,x,y,r,h,a){
    if(a<=.003)return;
    ctx.globalAlpha=clamp(a);
    ctx.drawImage(img,x-r,y-h,r*2,h*2);
  }

  // Build a granular bank of vapour once for the foreground eddies, with
  // additional banks for the 2D renderer when WebGL is not available.
  function vapor(){
    const c=document.createElement('canvas');
    const size=c.width=c.height=192;
    const g=c.getContext('2d'),pixels=g.createImageData(size,size);
    const data=Float32Array.from({length:16384},Math.random);
    const read=(x,y)=>data[(x&127)+((y&127)<<7)];
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
      return (1-b)*((1-a)*read(i,j)+a*read(i+1,j))+b*((1-a)*read(i,j+1)+a*read(i+1,j+1));
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const px=x/size,py=y/size,edge=clamp(1-(px*2-1)**2-(py*2-1)**2);
      if(!edge)continue;
      let u=px*5,v=py*6,n=0;
      for(let k=0;k<6;k++){
        const value=noise(u,v);
        n+=(value-.5)*pow(.63,k);
        const a=u;
        u=1.85*a-1.01*v+value;
        v=a+1.85*v+value;
      }
      const i=(x+y*size)*4,l=clamp(.36+.74*n-.45*(py-.5));
      pixels.data[i]=61+184*l;pixels.data[i+1]=65+178*l;pixels.data[i+2]=91+164*l;
      pixels.data[i+3]=240*pow(edge,1.7)*smooth(.59+n);
    }
    g.putImageData(pixels,0,0);
    return c;
  }
  let cloudlet;
  function bands(t,card,pulse){
    const {w,h,hand,seed}=scene;
    const power=smooth((t-.2)/2.25)*smooth((11.8-t)/2.65);
    if(!power)return;
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    const R=Math.hypot(w*.58,h*.61);
    const count=uniforms?52:103;
    for(let i=0;i<count;i++){
      const a=i*2.4+seed[1];
      const rad=.29+.68*fract(i*.3271);
      const phase=hand*(t*(.79-.33*rad)+rad*4.42+a);
      const spread=R*rad;
      const x=card.x+sin(phase)*spread;
      const y=.48*h+cos(phase)*spread*.54+.092*h*sin(t*.63+a);
      const s=R*(.19+.22*rad)*(.79+.18*sin(phase*2.3+a));
      const alpha=power*(uniforms?.22:.58)*smooth((t-rad*2.32)*.81)*(.68+.32*sin(a+1.72*t));
      if(x<-s||x>w+s||y<-s||y>h+s||alpha<.001)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(-.73*phase-.31*sin(a+t*.83));
      glow(cloudlet,0,0,s,s*(.32+.16*abs(cos(a))),alpha);
      ctx.restore();
    }
    if(!uniforms){
      for(let i=0;i<116;i++){
        const a=i*.618;
        const v=fract(a+.18*t);
        const radius=(.088+v*.34)*card.h,phase=hand*(2.1*t-12.1*v)+seed[1]+sin(i)*.32;
        const y=card.top+card.h*(.847-v),s=radius*(1.27+.38*sin(i*3.71));
        const x=card.x+radius*sin(phase);
        const alpha=power*smooth((t-v*1.56)*1.42)*smooth(v*9)*smooth((1-v)*6);
        ctx.save();ctx.translate(x,y);ctx.rotate(.63*hand*cos(phase)+.39*sin(a*3+t));
        glow(cloudlet,0,0,s,s*.56,alpha*(.44+.24*cos(phase)));
        if(i%12===0)glow(flare,0,0,s,s*.51,alpha*pulse*.41);
        ctx.restore();
      }
      // Thin the fallback cloud column over the metal just as the 3D
      // renderer occludes rear samples where the blade passes through.
      ctx.globalCompositeOperation='destination-out';
      ctx.globalAlpha=1;
      ctx.translate(card.x,card.top+.49*card.h);
      ctx.scale(.31*card.h,.77*card.h);
      const eye=ctx.createRadialGradient(0,0,0,0,0,1);
      eye.addColorStop(0,'#000e');eye.addColorStop(.46,'#000b');eye.addColorStop(1,'#0000');
      ctx.fillStyle=eye;ctx.fillRect(-1,-1,2,2);
    }
    ctx.restore();
  }

  function buildRain(w,h){
    const n=min(1110,Math.floor(231+w*h/1230)),span=max(h,460);
    return Array.from({length:n},()=>{
      const z=pow(Math.random(),1.85);
      return {x:random(0,1),y:random(0,1),speed:(.64+1.58*z)*span*random(.78,1.32),z,
        phase:random(0,tau),width:(.43+1.06*z)*random(.56,1.16),delay:random(.28,3.4)};
    });
  }
  function squall(t,power,card){
    const {rain,w,h,hand}=scene;
    const span=w*1.32;
    const end=smooth((11.22-t)/1.76);
    if(!end)return;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const d of rain){
      const age=t-d.delay;
      if(age<=0)continue;
      const drift=d.z*.14+sin(d.phase)*.047;
      const y=fract(d.y+age*d.speed/(h+108))*(h+108)-42;
      // Integrated gust velocity keeps individual drops from teleporting
      // when the wind shifts. Near drops have longer motion blur.
      const angle=d.phase+t*1.18;
      const dx=hand*(scene.fetch+.095*sin(angle)+age*drift);
      const x=fract(d.x+dx*d.speed/span)*span-w*.16;
      if(x<-100||x>w+100)continue;
      const vx=d.speed*hand*(scene.wind+.112*cos(angle)+drift);
      const streak=.005+.015*d.z;
      const shade=min(1,abs(x-card.x)/card.h*3.3+.19);
      const blink=.72+.28*cos(2.61*t+d.phase);
      const fade=end*smooth(age/.67)*shade*blink*(.7+.34*power);
      ctx.strokeStyle=d.z>.72?'#d3daff':'#b6c5ed';
      ctx.lineWidth=d.width;ctx.globalAlpha=fade*(.155+.255*d.z);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-vx*streak,y-d.speed*streak);ctx.stroke();
      if(d.z>.91){
        ctx.globalAlpha=fade*.12;ctx.lineWidth=d.width*3.1;ctx.stroke();
        ctx.globalAlpha=fade*.042;ctx.lineWidth=d.width*5.35;ctx.stroke();
      }
    }
    ctx.restore();
  }

  function strikes(){
    const out=[];
    for(let i=0;i<7;i++){
      const time=.8+1.34*i+random(-.29,.23),side=i%2?-1:1;
      const path=[],height=random(.17,.68),r=random(.096,.27);
      for(let j=0;j<=42;j++){
        const u=j/42;
        path.push([side*(.022+u*r+random(-.009,.009)),.847-height*u+.018*sin(9*u)+random(-.019,.019)]);
      }
      out.push({time,path,intensity:random(.57,.98)});
    }
    return out;
  }
  function ionize(t,card,pulse){
    const {x,top,h}=card;
    const base=top+.847*h,guard=top+.234*h;
    const charge=smooth(t/.43)*smooth((11.58-t)/2.61);
    ctx.save();ctx.globalCompositeOperation='lighter';
    const a=charge*(.34+pulse*.56+.11*sin(t*3.36));
    glow(flare,x,base,h*.35,h*.141,a*.88);
    glow(flare,x,guard,h*.245,h*.19,a*.74);
    glow(flare,x,top+h*.52,h*.087,h*.48,a*.62);
    glow(glint,x,guard,h*.15,h*.008,a*.66);
    glow(glint,x,guard,h*.022,h*.026,a*.92);
    glow(glint,x,base,h*.083,h*.016,a*.79);
    glow(glint,x,top+h*.05,h*.031,h*.04,a*.77);
    for(const strike of scene.strikes){
      const age=t-strike.time;
      if(age<0||age>.79)continue;
      const u=smooth(age/.28),strength=charge*strike.intensity*smooth(age/.16)*smooth((.79-age)/.56);
      ctx.beginPath();ctx.moveTo(x,base);
      let last;
      for(let j=0;j<strike.path.length*u;j++){
        last=strike.path[j];
        ctx.lineTo(x+last[0]*h,top+last[1]*h);
      }
      if(!last)continue;
      ctx.lineWidth=5.6;ctx.globalAlpha=.115*strength;ctx.strokeStyle='#8254ff';ctx.stroke();
      ctx.lineWidth=2.25;ctx.globalAlpha=.29*strength;ctx.strokeStyle='#ac7aff';ctx.stroke();
      ctx.lineWidth=.64;ctx.globalAlpha=.86*strength;ctx.strokeStyle='#eee7ff';ctx.stroke();
      glow(flare,x+last[0]*h,top+last[1]*h,h*.17,h*.14,strength*.71);
    }
    ctx.restore();
  }

  function render(t){
    const {w,h,img,seed,strikes}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const card={x:rect.left+rect.width*.5,top:rect.top,h:rect.height};
    const pulse=strikes.reduce((f,s)=>max(f,s.intensity*bell((t-s.time-.28)/.28)),0);
    const gust=sin(t*2.77+seed[0])*.34+.53*sin(t*1.21+seed[1]);
    scene.wind=.43+.368*gust;
    scene.fetch=.43*t-.368*(.34/2.77*cos(t*2.77+seed[0])+.53/1.21*cos(t*1.21+seed[1]));
    ctx.clearRect(0,0,w,h);
    if(uniforms){
      gl.uniform1f(uniforms.time,t);
      gl.uniform1f(uniforms.gust,gust);
      gl.uniform1f(uniforms.flash,pulse);
      gl.uniform3f(uniforms.blade,card.x,card.top+.847*card.h,card.h);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    bands(t,card,pulse);
    ionize(t,card,pulse);
    scene.grit(ctx,t,card,pulse);
    squall(t,pulse,card);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    scene=null;
    sky.width=sky.height=weather.width=weather.height=1;
  }
  function draw(now){
    if(!scene)return;
    const t=(now-scene.start)/1000;
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.22);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.55)*smooth((2.2-t)/.81));
    }else{
      screen.style.opacity=String(smooth(t/.27)*smooth((12-t)/1.85));
      render(t);
    }
  }
  function play(){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/tempest.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,hand=Math.random()<.5?-1:1;
    const seed=[random(0,71),random(0,51)];
    const scale=min(devicePixelRatio||1,2,sqrt(1550000/(w*h)));
    weather.width=Math.round(w*scale);weather.height=Math.round(h*scale);
    ctx.setTransform(weather.width/w,0,0,weather.height/h,0,0);
    if(!uniforms)uniforms=createSky();
    if(uniforms){
      const r=min(1.16,sqrt(588000/(w*h)));
      sky.width=Math.round(w*r);sky.height=Math.round(h*r);
      gl.viewport(0,0,sky.width,sky.height);
      gl.uniform2f(uniforms.view,w,h);
      gl.uniform1f(uniforms.hand,hand);
      gl.uniform2fv(uniforms.seed,seed);
    }
    if(!cloudlet)cloudlet=vapor();
    scene={w,h,img,seed,hand,rain:buildRain(w,h),grit:makeGrit(w,h,hand),strikes:strikes(),last:0,start:performance.now()};
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  sky.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();uniforms=null;});
  sky.addEventListener('webglcontextrestored',()=>{uniforms=null;});
  document.addEventListener('armory:tempest',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  reduce.addEventListener('change',stop);
})();
