(() => {
  'use strict';

  const screen=document.createElement('div');
  const glass=document.createElement('canvas'), light=document.createElement('canvas');
  screen.className='crystal-screen';
  screen.dataset.effect='crystal';
  screen.setAttribute('aria-hidden','true');
  screen.append(glass,light);
  document.body.append(screen);
  const ctx=light.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,PI,min,max,abs,pow,sqrt}=Math;
  const random=(a,b)=>a+Math.random()*(b-a);
  const clamp=x=>max(0,min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const pulse=(x,s)=>Math.exp(-x*x/(s*s));
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=v=>v.map(x=>x/Math.hypot(...v));
  const offset=(p,v,k)=>p.map((x,i)=>x+v[i]*k);
  const mix=(a,b,f)=>a+(b-a)*f;

  // A single convex cut is used for both the visible mesh and its internal optics.
  // Each row of facets is offset from the previous one like the diamonds on the blade.
  function createCut(){
    const planes=[],vertices=[],faces=[];
    for(let i=0;i<6;i++){
      const a=i*PI/3, cap=2.65+.32*sin(i*4.1);
      planes.push([cos(a), .39, sin(a), .98],
                  [cos(a+.49),-.46,sin(a+.49),.96],
                  [cos(a+.18),cap,sin(a+.18),cap],
                  [cos(a+.77),-2.3,sin(a+.77),2.3]);
    }
    for(const face of planes){
      const n=unit(face.slice(0,3)), center=n.map(c=>c*face[3]/Math.hypot(...face.slice(0,3)));
      const u=unit(cross(n,[0,1,0])),v=cross(n,u);
      let ring=[[-3,-3],[3,-3],[3,3],[-3,3]].map(([x,y])=>offset(offset(center,u,x),v,y));
      for(const cut of planes){
        if(cut===face)continue;
        const next=[];
        ring.forEach((p,j)=>{
          const q=ring[(j+1)%ring.length];
          const a=dot(cut,p)-cut[3],b=dot(cut,q)-cut[3];
          if(a<=1e-6)next.push(p);
          if((a>1e-6)!==(b>1e-6))next.push(p.map((x,k)=>mix(x,q[k],a/(a-b))));
        });
        ring=next;
      }
      if(ring.length<3)continue;
      faces.push({ring,n});
      const mid=[0,1,2].map(i=>ring.reduce((s,p)=>s+p[i],0)/ring.length);
      ring.forEach((p,i)=>{
        const q=ring[(i+1)%ring.length];
        if(Math.hypot(...p.map((x,k)=>x-q[k]))<1e-5)return;
        // In a triangle fan only the edge opposite the centre is a real cut.
        vertices.push(...p,...n,0,...q,...n,0,...mid,...n,1);
      });
    }
    return {planes:new Float32Array(planes.flat()),mesh:new Float32Array(vertices),faces};
  }

  const vertex=`
    attribute vec3 point, normal;
    attribute float rim;
    uniform vec3 origin, size;
    uniform vec2 view;
    uniform mat3 basis;
    uniform float focal;
    varying vec3 local, face, world;
    varying float edge;
    void main(){
      local=point; face=normal; edge=rim;
      world=origin+basis*(point*size);
      gl_Position=vec4(world.xy*2./view, -world.z/focal, 1.-world.z/focal);
    }`;
  const fragment=`
    precision highp float;
    varying vec3 local, face, world;
    varying float edge;
    uniform vec4 cuts[24];
    uniform vec3 origin, size;
    uniform vec2 view, lamp;
    uniform mat3 basis;
    uniform float focal, time, opacity, phase;
    uniform sampler2D cave;
    // Local-space plane clipping finds the next surface without fixed ray steps.
    vec3 nextSurface(inout vec3 p, vec3 ray){
      vec3 d=ray/size;
      float farHit=1.e5;
      vec3 hit=vec3(0.,0.,-1.);
      for(int i=0;i<24;i++){
        vec4 plane=cuts[i];
        float den=dot(d,plane.xyz);
        if(den>0.000001){
          float t=(plane.w-dot(p,plane.xyz))/den;
          if(t>0.0001 && t<farHit){farHit=t;hit=plane.xyz;}
        }
      }
      p+=d*farHit;
      return normalize(hit/size);
    }
    // Sample the same stone, cool skylight and bright inclusions as the sword.
    vec3 surroundings(vec3 d, vec3 p, float spread){
      vec2 st=vec2(d.x+.48*d.z, -d.y+.27*d.x);
      st+=p.xy*.16+p.zy*.09+world.xy/view*.32;
      st+=vec2(.023*sin(time*.73+phase),.025*cos(time*.45));
      vec2 uv=.5+.493*sin(st*3.1+vec2(phase,1.7));
      vec2 shift=vec2(.003,.00145)*spread;
      vec3 center=texture2D(cave,uv).rgb;
      vec3 c=mix(center,vec3(texture2D(cave,uv-shift).r,center.g,texture2D(cave,uv+shift).b),.74);
      float sky=dot(d,normalize(vec3(.48,.75,.4)));
      float slit=abs(dot(d,normalize(vec3(-.56,.26,.72)))+.09*sin(time*.91));
      c=c*c*1.62+vec3(.025,.038,.075);
      c+=vec3(.6,.79,1.)*(smoothstep(.55,.94,sky)*.86+.75*exp(-slit*21.));
      c+=vec3(1.,.91,.78)*smoothstep(.95,.985,sky)*1.7;
      return c;
    }
    void main(){
      vec3 incoming=normalize(world-vec3(0.,0.,focal))*basis;
      vec3 n=normalize(face/size);
      vec3 front=reflect(incoming,n);
      float f=.048+.952*pow(clamp(1.+dot(n,incoming),0.,1.),5.);
      vec3 ray=refract(incoming,n,1./1.56);
      vec3 p=local, outRay=ray;
      float bounces=0.;
      for(int i=0;i<3;i++){
        vec3 exitNormal=nextSurface(p,ray);
        outRay=refract(ray,-exitNormal,1.56);
        if(dot(outRay,outRay)>.1)break;
        ray=reflect(ray,exitNormal);
        outRay=ray;
        bounces+=1.;
      }
      vec3 ref=basis*front;
      vec3 transmission=surroundings(basis*outRay,p,1.+bounces*.8);
      vec3 reflection=surroundings(ref,local,.4);
      vec3 color=mix(transmission,reflection,min(.95,f+.13));
      // Small caustics travel independently of the source and of the embedded grain.
      vec3 L=normalize(vec3(lamp-world.xy,view.y*.33));
      float spec=clamp(dot(ref,L),0.,1.);
      float band=sin(local.y*3.4+local.x*2.+phase+time*1.34);
      vec3 spectral=.5+.5*cos(vec3(0.,2.094,4.189)+6.*(p.x+p.z)+phase);
      color+=spectral*(.036+.5*pow(max(0.,band),26.))*(.16+color.g);
      color+=vec3(.89,.95,1.)*(pow(spec,18.)*.56+pow(spec,270.)*6.);
      float ridge=EDGE_LIGHT;
      float glint=.25+pow(max(0.,cos(local.y*4.1+time*2.2+phase)),12.);
      color+=ridge*(vec3(.57,.76,1.)+spectral*.45)*glint;
      // Compress bright facets together so they keep their spectral colour.
      float peak=max(max(color.r,color.g),color.b);
      color=pow(max(vec3(0.),color)/(1.+.64*max(0.,peak-.72)),vec3(.70));
      gl_FragColor=vec4(color*opacity,opacity);
    }`;

  let gl,shader,cut,scene,frame=0;
  function createRenderer(){
    gl=glass.getContext('webgl',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true});
    if(!gl||gl.isContextLost()||gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)<40)return null;
    const program=gl.createProgram();
    const ridge=gl.getExtension('OES_standard_derivatives');
    const frag=(ridge?'#extension GL_OES_standard_derivatives : enable\n':'')+
      fragment.replace('EDGE_LIGHT',ridge?'1.-smoothstep(0.,max(.0001,fwidth(edge)*1.18),edge)':'1.-smoothstep(0.,.045,edge)');
    for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,code);gl.compileShader(part);
      gl.attachShader(program,part);gl.deleteShader(part);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,cut.mesh,gl.STATIC_DRAW);
    for(const [name,width,start] of [['point',3,0],['normal',3,3],['rim',1,6]]){
      const slot=gl.getAttribLocation(program,name);
      if(slot<0)continue;
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,width,gl.FLOAT,false,28,start*4);
    }
    gl.uniform4fv(gl.getUniformLocation(program,'cuts[0]'),cut.planes);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return Object.fromEntries(['view','focal','lamp','time','origin','size','basis','phase','opacity']
      .map(key=>[key,gl.getUniformLocation(program,key)]));
  }

  // A power-of-two environment map lets distant crystals sample a filtered
  // reflection instead of flickering as fine details cross the facet.
  function reflectSword(img){
    if(shader.loaded)return;
    if(img.naturalWidth&&location.protocol!=='file:'){
      const map=document.createElement('canvas');
      map.width=map.height=512;
      map.getContext('2d').drawImage(img,0,0,512,512);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
      shader.loaded=true;
    }else{
      const stone=Uint8Array.of(60,75,99,255,215,226,250,255,27,31,48,255,104,123,151,255);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2,2,0,gl.RGBA,gl.UNSIGNED_BYTE,stone);
    }
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  // Axes of the crystal in camera space. The local y axis points along its growth.
  function axes(angle,tilt,roll){
    const x=[cos(angle),-sin(angle),0];
    const y=[sin(angle)*cos(tilt),cos(angle)*cos(tilt),sin(tilt)];
    const z=cross(x,y);
    return [...x.map((v,i)=>v*cos(roll)-z[i]*sin(roll)),...y,...z.map((v,i)=>v*cos(roll)+x[i]*sin(roll))];
  }
  function project(origin,basis,size,point){
    const q=point.map((v,i)=>v*size[i]);
    const transform=i=>origin[i]+basis[i]*q[0]+basis[i+3]*q[1]+basis[i+6]*q[2];
    const scale=1/(1-transform(2)/scene.focal);
    return [scene.w*.5+transform(0)*scale,scene.h*.5-transform(1)*scale];
  }
  function drawGem(origin,basis,size,phase,alpha){
    if(shader){
      gl.uniform3fv(shader.origin,origin);
      gl.uniform3fv(shader.size,size);
      gl.uniformMatrix3fv(shader.basis,false,basis);
      gl.uniform1f(shader.phase,phase);
      gl.uniform1f(shader.opacity,alpha);
      gl.drawArrays(gl.TRIANGLES,0,cut.mesh.length/7);
      return;
    }
    // The same projected facets remain available with hardware acceleration off.
    const eye=[-origin[0],-origin[1],scene.focal-origin[2]];
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=alpha*.94;
    for(const {ring,n} of cut.faces){
      const normal=unit(n.map((x,i)=>x/size[i]));
      const N=[0,1,2].map(i=>normal[0]*basis[i]+normal[1]*basis[i+3]+normal[2]*basis[i+6]);
      if(dot(N,eye)<=0)continue;
      const a=project(origin,basis,size,ring[0]), b=project(origin,basis,size,ring[Math.floor(ring.length/2)]);
      const brightness=20+72*pow(abs(sin(N[0]*3+N[1]*5+phase)),4);
      const g=ctx.createLinearGradient(...a,...b);
      g.addColorStop(0,'hsl('+(202+N[0]*26)+',39%,'+brightness+'%)');
      g.addColorStop(.72,'hsl(226,36%,'+brightness*.55+'%)');
      g.addColorStop(1,'hsl(215,60%,'+min(99,brightness+21)+'%)');
      ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(...a);
      for(let i=1;i<ring.length;i++)ctx.lineTo(...project(origin,basis,size,ring[i]));
      ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(221,241,255,.52)';ctx.lineWidth=.75;
      ctx.stroke();
    }
    ctx.globalCompositeOperation='lighter';
  }

  // Cluster roots are just outside the viewport. Individual buds open at
  // different times and advance along independent 3D axes.
  function growGarden(w,h){
    const short=min(w,h),wide=w>h, roots=[],gems=[];
    const strong=Math.random()<.5?1:-1;
    for(const side of [-1,1]){
      for(const up of [-1,1]){
        const hero=side*up===strong;
        const length=short*(hero?random(.43,.54):random(.30,.4))*(up>0?1:.76);
        const x=side*(w*.5-short*(wide?random(.045,.14):random(.006,.038))),y=-up*(h*.5+length*.09);
        const slope=wide?random(.29,.66):random(.14,.32);
        roots.push({x,y,length,angle:up>0?-side*slope:PI+side*slope,start:random(.28,1.35)+(up>0?0:.83),count:hero?17:12});
        const at=up>0?random(.18,.32):random(.65,.78);
        const reach=short*(wide?random(.15,.24):random(.13,.19));
        roots.push({x:side*(w*.5+reach*.13),y:(.5-at)*h,length:reach,angle:-side*PI/2+side*up*random(.1,.62),start:random(1.35,2.7),count:8});
      }
    }
    for(const root of roots){
      const count=shader?root.count:Math.ceil(root.count*.45);
      for(let k=0;k<count;k++){
        const f=k/count,hero=k===0;
        const length=root.length*(hero?1:random(.53,.88)*(1-.8*f));
        const drift=hero?0:random(-.84,.84)*(wide?1:.66);
        const angle=root.angle+drift;
        const lateral=root.length*(hero?0:drift*.28+random(-.14,.14));
        const x=root.x+cos(root.angle)*lateral,y=root.y-sin(root.angle)*lateral;
        const tilt=random(-.48,.53);
        gems.push({x,y,z:short*(random(-.07,.045)+f*.11),length,tilt,angle,
          width:length*random(.095,.195),roll:random(0,PI),phase:random(0,6.28),
          start:root.start+random(0,.64)+f*.85,duration:random(1.4,2.45)*(1-.35*f),
          end:random(8.1,9.7)+.46*(1-f),hero});
      }
    }
    return gems.sort((a,b)=>a.z-b.z);
  }

  // Pre-bake optical point-spread functions once, not once per particle.
  function sprite(colors){
    const image=document.createElement('canvas');
    image.width=image.height=192;
    const c=image.getContext('2d'),g=c.createRadialGradient(96,96,0,96,96,96);
    for(const [at,color] of colors)g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,192,192);
    return image;
  }
  const halo=sprite([[0,'#faffff'],[.08,'#c8eaffc4'],[.27,'#8fc4fd6b'],[.58,'#7374e023'],[1,'#4849aa00']]);
  const star=sprite([[0,'#fff'],[.08,'#fafffff8'],[.32,'#caeaff7f'],[.62,'#91d9ff25'],[1,'#5894ff00']]);
  const mist=sprite([[0,'#93dfff87'],[.35,'#7db7f33c'],[.74,'#677de40d'],[1,'#5057fc00']]);
  function shine(img,x,y,r,alpha,ry=r){
    if(alpha<.005||r<=0)return;
    ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(img,x-r,y-ry,2*r,2*ry);
  }
  function sparkle(x,y,r,amount,angle){
    if(amount<.025)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    shine(halo,0,0,r*.76,amount*.6);
    shine(star,0,0,r*.14,amount);
    shine(star,0,0,r,amount,r*.027);
    ctx.rotate(PI*.5);
    shine(star,0,0,r*.64,amount*.91,r*.031);
    ctx.rotate(.78);
    shine(star,0,0,r*.36,amount*.56,r*.021);
    ctx.restore();
  }
  // A slit of light splits into a fan, with a much softer secondary caustic.
  function prism(x,y,angle,length,strength,spread){
    if(strength<.015)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const colors=['#bb96ff','#75b6ff','#6eeaff','#89ffd7','#fff5b8','#ffae85','#ff7994'];
    for(let i=0;i<colors.length;i++){
      ctx.rotate((i===0?-3:1)*spread);
      const l=length*(.83+.16*cos(i*1.5));
      const width=l*spread*1.45;
      const g=ctx.createLinearGradient(0,0,l,0);
      g.addColorStop(0,colors[i]+'fe');g.addColorStop(.32,colors[i]+'66');g.addColorStop(1,colors[i]+'00');
      ctx.globalAlpha=clamp(strength);ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(l,-width);ctx.lineTo(l,width);ctx.fill();
    }
    ctx.restore();
  }
  function garden(t,card){
    const {w,h,gems,short}=scene;
    for(const gem of gems){
      const {x,y,z,start,duration,angle,tilt,roll,phase,width,end,hero}=gem;
      const life=(t-start)/duration;
      const alpha=smooth(life*5)*smooth((end+1.74-t)/1.74);
      if(alpha<=.001)continue;
      const growth=smooth(life);
      const radius=width*(.07+.93*smooth(life*1.62));
      const length=gem.length*(.04+.96*growth);
      const basis=axes(angle,tilt,roll+.042*sin(t*.88+phase));
      const origin=offset([x,y,z],basis.slice(3,6),length*.39);
      const size=[radius,length*.61,radius*.84];
      drawGem(origin,basis,size,phase,alpha);
      const [tx,ty]=project(origin,basis,size,[0,1,0]);
      const glint=alpha*(.08+.77*pulse(life-.69,.3)+.9*pow(max(0,cos(t*2.2+phase)),24));
      const r=min(130,gem.length*.3);
      shine(halo,tx,ty,r,glint*.42);
      sparkle(tx,ty,r*.82,glint,phase+.06*t);
      if(hero){
        const direction=Math.atan2(card.guard-ty,card.x-tx);
        shine(mist,tx,ty,short*.46,alpha*(.27+.14*sin(t+phase)));
        prism(tx,ty,direction,short*.45,.2*glint,.017);
        const [sx,sy]=project(origin,basis,size,[.49,.73,.48]);
        sparkle(sx,sy,r*.66,alpha*pow(max(0,sin(t*2.5+phase)),18),.4+phase);
      }
    }
  }
  function makeFragments(w,h,short){
    const pieces=[];
    const count=shader?(w<600?34:56):20;
    for(let i=0;i<count;i++){
      const sign=i%2?-1:1;
      const start=random(.5,5.3);
      pieces.push({sign,x:sign*w*random(.22,.59),y:h*random(.06,1.02),z:short*random(-.31,.22),
        start,end:min(10.7,start+random(3.7,7.5)),phase:random(0,PI*2),radius:random(.005,.017)*short,
        ratio:random(1.28,2.8),speed:sign*random(.24,1.04),land:random(.24,.86)});
    }
    return pieces.sort((a,b)=>a.z-b.z);
  }
  function flight(f,age,card){
    const {w,h,short}=scene;
    const pull=pow(clamp(age/(f.end-f.start)),3.4);
    const dest=card.y+card.height*f.land;
    return [mix(f.x+short*.07*sin(f.phase+age*1.1),card.x-w*.5,pull),
      h*.5-mix(f.y-short*(.04*age+.087*sin(f.phase+age*.78)),dest,pull),
      (f.z+short*.086*cos(f.phase+age))*(1-pull)];
  }
  function fragments(t,card){
    const {pieces,short}=scene;
    for(const f of pieces){
      const {start,end,phase,speed,ratio,sign}=f;
      if(t<start||t>end+.36)continue;
      const age=t-start;
      const progress=clamp(age/(end-start));
      const pull=pow(progress,3.4);
      const dest=card.y+card.height*f.land;
      const alpha=smooth(age*1.8)*smooth((end-t)*4);
      const radius=f.radius*(1-.85*pull);
      const origin=flight(f,age,card);
      if(alpha>.01){
        const basis=axes(phase+age*speed,.57*sin(phase+t*.62),phase+age*speed*1.43);
        const size=[radius,radius*ratio,radius*.92];
        if(pull>.23){
          // Expose the last fraction of a second as the shard speeds up.
          const at=project(origin,basis,size,[0,0,0]);
          const past=project(flight(f,age-.23,card),basis,size,[0,0,0]);
          const dx=past[0]-at[0],dy=past[1]-at[1];
          ctx.save();ctx.translate(...at);ctx.rotate(Math.atan2(dy,dx));
          const len=Math.hypot(dx,dy);
          shine(halo,len*.16,0,len*.78,alpha*pull*.62,max(1.4,radius*.65));
          shine(star,len*.18,0,len*.56,alpha*pull*.77,1.5);
          ctx.restore();
        }
        drawGem(origin,basis,size,phase,alpha);
        const [u,v]=project(origin,basis,size,[0,1,0]);
        const flash=alpha*pow(max(0,sin(phase+age*speed*3.4)),14);
        shine(halo,u,v,radius*6,.23*alpha);
        sparkle(u,v,radius*5.1,flash,phase+.14*t);
      }
      sparkle(card.x+sign*card.height*.016,dest,short*.056,pulse(t-end,.115)*.8,phase);
    }
  }
  function blade(t,card){
    const {short,h,w}=scene;
    const {x,y,height,guard}=card;
    const charge=smooth(t/.36)*smooth((11.9-t)/1.36);
    const flash=pulse(t-1.42,.34)+.6*pulse(t-9.83,.53);
    const r=min(height*.56,short*.41);
    const sweep=y+height*(.883-.66*smooth(t/1.46));
    const current=charge*(.48+.21*cos(t*2.44)+.3*flash);
    shine(halo,x,sweep,r*.95,pulse(t-.72,.62)*.71);
    sparkle(x,sweep,r*.65,pulse(t-.72,.81),.12+t*.4);
    shine(halo,x,y+height*.54,height*.13,current*.5,height*.56);
    shine(star,x,y+height*.54,height*.021,charge*.51,height*.4);
    shine(mist,x,guard,min(w*.75,h*.82),charge*(.39+flash*.44));
    shine(halo,x,guard,r*1.47,charge*(.2+flash*.53));
    shine(star,x,guard,w*.46,charge*(.17+flash*.65),max(4,r*.036));
    sparkle(x,guard,r*(.74+flash*.44),current*.66+flash,.26+.14*sin(.8*t));
    for(const side of [-1,1]){
      const wing=x+height*.112*side;
      const beat=pulse(t-1.64,.36)+pow(max(0,sin(t*2.2+side)),14)*.88;
      sparkle(wing,guard,r*.36,charge*beat,.1+side*.42);
      prism(wing,guard,(side===1?0:PI)+side*(-.36+.14*sin(t*.7)),short*.76,charge*(.04+.19*flash+.06*beat),.021);
    }
    sparkle(x,y+height*.044,r*.45,charge*(pulse(t-1.83,.37)+pow(max(0,cos(t*2.5)),8)),.74);
    for(let i=0;i<9;i++){
      const v=(i+.5)/9;
      const k=pow(max(0,sin(t*2.4+v*8.1)),11)*charge;
      const px=x+height*.018*cos(i*3.4),py=y+height*(.28+v*.56);
      sparkle(px,py,r*(.15+.115*cos(i*3)),k,.83+i*.45);
      if(i===2||i===6)prism(px,py,i===2?-.43:2.67,r*1.07,k*.39,.018);
    }
  }
  function dust(t,card){
    const {w,h,short,motes}=scene;
    for(const m of motes){
      const a=t-m.start;
      if(a<0)continue;
      const drift=a*m.velocity;
      const pull=smooth((t-m.gather)/2.7);
      const alpha=smooth(a*1.5)*smooth((1-pull)*2.3);
      const x=mix(w*m.x+short*.042*sin(m.phase+drift*1.9),card.x,pull);
      const y=mix(m.y*h-short*.083*drift,card.y+m.land*card.height,pull);
      const glimmer=.28+.72*pow(max(0,sin(m.phase+t*m.velocity*3.2)),4);
      shine(m.soft?mist:star,x,y,m.r,alpha*glimmer*(m.soft?.54:1));
      if(!m.soft)shine(halo,x,y,m.r*3,alpha*glimmer*.29);
    }
  }
  // Build an articulated fan of the same 24-plane optical cuts as the blade.
  // Long primaries share a bowed leading edge. The shorter row turns later,
  // covering their roots while the tips retain independent inclinations.
  function feathers(w,h){
    const lead=Math.random()<.5?-1:1;
    const cuts=[],count=shader?(w<h?10:13):7;
    for(const side of [-1,1]){
      for(let layer=0;layer<2;layer++){
        const n=count-layer*2;
        for(let j=0;j<n;j++){
          const k=(j+.21*layer)/n;
          const lag=side===lead?0:.23;
          cuts.push({side,layer,k,phase:random(0,PI*2),slant:random(-.126,.182),
            length:random(.96,1.047),spin:random(2.54,5.94),thickness:random(.88,1.097),
            start:.76+lag+1.38*k+.92*layer+random(-.083,.137),
            end:8.31+.69*k+.34*layer+lag*.6+random(-.13,.088)});
        }
      }
    }
    return {lead,cuts};
  }
  function cathedral(t,card){
    const {w,h,short,cuts}=scene;
    const compact=w<h*.86,wide=min(w*.475,h*.728);
    const root=min(w*.131,card.height*.095);
    const span=wide-root,height=compact?short*.69:min(h*.555,span*1.18);
    const rise=card.guard+(compact?.044:.032)*card.height;
    const crest=pulse(t-5.48,.26)+.62*pulse(t-6.08,.2);
    for(const f of cuts){
      const {k,phase,layer,side}=f;
      const age=t-f.start,release=t-f.end;
      if(age<=0||release>2.09)continue;
      const open=smooth(age/(1.58+.67*k)),spread=smooth((age-.18)/2.26);
      const breakaway=smooth(release/1.14),fall=smooth(release/2.06);
      const alpha=smooth(age/.43)*smooth((2.07-release)/.66);
      const flap=.09*sin(t*1.61+side*.22)+.045*sin(4*t-k*4)+.13*crest;
      const rootX=root+span*(.02+.37*pow(1-k,1.28))*spread;
      const rootY=height*(.17*sin(k*PI)-.092*k+.038*layer+.26*flap)*(1-.49*layer);
      const reach=f.length*(1-.42*layer),vane=pow(1-k,.82);
      const tx=root+span*(.105+.817*vane)*reach;
      const ty=height*(.327*pow(1-k,3.22)-.775*pow(k,1.28)+.066*sin(k*PI)+flap)*reach;
      const bend=.044*sin(t*1.7+phase);
      const dx=max(span*.06,tx-rootX*(1-.23*layer));
      const dy=ty-rootY;
      const angle=side*(mix(.16+.19*k,Math.atan2(dx,dy),spread)+.019*sin(t*2.+phase)+breakaway*f.spin);
      const tilt=f.slant+.14*sin(t*1.64-k*3.2+side*.2)+.094*layer+breakaway*.99;
      const basis=axes(angle,tilt,phase+.39*t+.49*flap+side*breakaway*f.spin);
      const len=Math.hypot(dx,dy)*(.097+.903*open)*(1-.94*breakaway);
      const width=min(span*.062,height*.051)*f.thickness*(1-.18*layer)*(.09+.91*smooth(age/.91))*(1-.71*breakaway);
      const depth=short*(-.071+layer*.086+.048*k+bend*.51+.067*flap);
      const rootPos=[card.x-w*.5+side*rootX*(1-.23*layer),h*.5-rise+rootY*open,depth];
      const origin=offset(rootPos,basis.slice(3,6),len*.457);
      const push=sin(PI*fall);
      if(release>0){
        // First break away from the fan, then re-enter the crystal seam at
        // different points. Keep the return orbit off the silhouette.
        const q=smooth((release-.74)/1.29);
        origin[0]=mix(origin[0],card.x-w*.5,q)+side*(tx*.52*push+span*.18*push*sin(phase+fall*6));
        origin[1]=mix(origin[1],h*.5-card.y-card.height*(.311+.48*k),q)+height*push*(.56*cos(phase+fall*3)-.12);
        origin[2]+=short*.29*push*cos(phase);
      }
      const size=[width,len*.569,width*.774];
      drawGem(origin,basis,size,phase,alpha);
      const [x,y]=project(origin,basis,size,[0,1,0]);
      const trace=pulse(t-3.52-k*1.13-layer*.76,.157)+pulse(t-5.46-k*.56,.136);
      const glint=alpha*(.47*pulse(age-.8,.27)+.69*trace+.46*pulse(release,.23)+.53*pow(max(0,sin(phase+t*2.16)),24));
      shine(halo,x,y,short*.144,glint*.51);
      sparkle(x,y,short*(.066+.057*trace),glint,phase+t*.11);
      if(layer===0){
        const shaft=Math.atan2(card.guard-y,card.x-x);
        prism(x,y,shaft,span*.81,glint*.32,.012+.006*k);
        const [sx,sy]=project(origin,basis,size,[0,-.71,0]);
        const a=alpha*(.043+.214*trace+.126*crest);
        shine(mist,sx,sy,width*4.5,a);
        if(a>.105){
          ctx.save();ctx.translate(sx,sy);ctx.rotate(Math.atan2(y-sy,x-sx));
          const run=Math.hypot(x-sx,y-sy);
          shine(star,run*.5,0,run*.68,a,width*.31);
          ctx.restore();
        }
      }
    }
    const flash=pulse(t-3.5,.19)+.68*crest+pulse(t-8.57,.22);
    if(flash>.006){
      shine(halo,card.x,card.guard,short*.34,.44*flash);
      shine(star,card.x,card.guard,wide,.66*flash,short*.006);
    }
  }
  function render(t){
    const {w,h,focal,img}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const card={x:rect.left+rect.width*.5,y:rect.top,guard:rect.top+rect.height*.222,height:rect.height};
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    if(shader){
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(shader.view,w,h);gl.uniform1f(shader.focal,focal);
      gl.uniform2f(shader.lamp,card.x-w*.5,h*.5-card.guard+sin(t*1.45)*.16*h);
      gl.uniform1f(shader.time,t);
    }
    garden(t,card);
    cathedral(t,card);
    fragments(t,card);
    dust(t,card);
    blade(t,card);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    scene=null;
    glass.width=light.width=1;
    glass.height=light.height=1;
  }
  function draw(now){
    if(!scene)return;
    const elapsed=(now-scene.start)/1000;
    if(document.hidden||elapsed>=(reduced.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<(shader?15:30))return;
    scene.last=now;
    if(reduced.matches){
      if(!scene.still){render(4.86);scene.still=true;}
      screen.style.opacity=String(.77*smooth(elapsed/.5)*smooth((2.2-elapsed)/.68));
    }else{
      screen.style.opacity=String(smooth(elapsed/.16)*smooth((12-elapsed)/.94));
      render(elapsed);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/crystal.webp"]');
    if(document.hidden||!img||!ctx)return;
    if(!cut)cut=createCut();
    if(!shader)shader=createRenderer();
    const w=innerWidth,h=innerHeight,short=min(w,h);
    const scale=min(devicePixelRatio||1,shader?2:1,sqrt(1700000/(w*h)));
    glass.width=light.width=Math.max(1,Math.round(w*scale));
    glass.height=light.height=Math.max(1,Math.round(h*scale));
    ctx.setTransform(light.width/w,0,0,light.height/h,0,0);
    if(shader){
      gl.viewport(0,0,glass.width,glass.height);
      reflectSword(img);
    }
    const motes=Array.from({length:min(380,Math.round(w*h/2700)+70)},()=>{
      const soft=Math.random()<.09;
      return {x:Math.random(),y:random(.03,1.16),start:random(.24,5.2),gather:random(6.2,9.2),
        r:soft?random(7,25):random(1.6,4.7),phase:random(0,PI*2),velocity:random(.18,.95),land:random(.23,.86),soft};
    });
    scene={w,h,short,focal:max(w,h)*1.23,img,motes,gems:growGarden(w,h),pieces:makeFragments(w,h,short),...feathers(w,h),start:performance.now(),last:0};
    if(event.detail&&!reduced.matches){
      const s=scene.lead;
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.75,.2*s],[1.36,-.31*s],[3.51,.34*s],[4.62,-.33*s],[5.47,.08*s],
        [6.07,-.19*s],[8.53,.34*s],[9.58,-.31*s],[10.9,0],[12,0]];
    }
    const playing=scene;
    if(shader&&!img.naturalWidth)img.decode().then(()=>{
      if(scene===playing&&shader){reflectSword(img);playing.still=false;}
    }).catch(()=>{}); // Keep the stone texture if the card has not loaded.
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  glass.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();shader=null;});
  glass.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:crystal',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduced.addEventListener('change',stop);
})();
