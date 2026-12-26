// XX · 혈월의 갈증
'use strict';
ArmoryNature('blood',({w,h,ctx,gl,random,smooth,program,buffer,texture,framebuffer,noise,quad})=>{
  const {abs,sin,cos,min,max,hypot,PI,floor,sqrt,exp,pow}=Math;
  const tau=2*PI,short=min(w,h),portrait=w<h*.88,hand=Math.random()<.5?1:-1;
  const seed=random(0,62),moonX=w*(.5+hand*random(.291,.333));
  const moonY=h*(portrait?.235:random(.182,.236)),radius=short*random(.124,.155);
  const scale=short*(portrait?1.27:1);
  const bell=x=>exp(-x*x);
  const clamp=x=>min(1,max(0,x));

  // Precompute the terrain once per invocation. Project crater rims and their
  // shadows onto the sphere, foreshortening them near the lunar limb.
  function moonMap(){
    const map=document.createElement('canvas');
    const size=map.width=map.height=min(512,max(192,Math.ceil(2.6*radius)));
    const c=map.getContext('2d'),pixels=c.createImageData(size,size);
    const field=Float32Array.from({length:65536},()=>Math.random()-.5);
    function sample(x,y){
      const a=floor(x),b=floor(y),d=(a&255)+((b&255)<<8);
      const u=smooth(x-a),v=smooth(y-b);
      return (field[d]*(1-u)+field[(d+1)&65535]*u)*(1-v)
        +(field[(d+256)&65535]*(1-u)+field[(d+257)&65535]*u)*v;
    }
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=(2*i+1)/size-1,y=(2*j+1)/size-1,d=x*x+y*y;
      if(d>1)continue;
      const z=sqrt(1-d),u=x*2.27+z*.87+41,v=y*2.27+z*.61+23;
      const hills=sample(u*3,v*3)+.75*sample(u*8,v*8)+.46*sample(u*22,v*22);
      const grain=sample(u*46,v*46)+.87*sample(u*110,v*110)+.56*sample(u*218,v*218);
      const mare=smooth(.32+1.45*sample(u,v)+hills*.62);
      const l=max(0,.78*z-.48*x*hand-.52*y);
      const point=.17+.77*sqrt(l)+.16*(1-z);
      const value=max(0,point*(.93-.33*mare+.14*hills+.2*grain));
      const k=(j*size+i)*4,rim=(1-z)**9;
      pixels.data[k]=24+265*value+rim*185;
      pixels.data[k+1]=2+75*value**2+rim*50;
      pixels.data[k+2]=8+37*value**2+rim*22;
      pixels.data[k+3]=255*clamp((1-d)*size*.25);
    }
    c.putImageData(pixels,0,0);
    c.translate(size/2,size/2);c.scale(size/2,size/2);
    c.beginPath();c.arc(0,0,1,0,tau);c.clip();
    for(let i=0;i<630;i++){
      const a=random(0,tau),d=sqrt(Math.random()),z=sqrt(1-d*d);
      const r=.004+.073*pow(Math.random(),9)*(i<50?1:.35);
      c.save();c.translate(d*cos(a),d*sin(a));c.rotate(a);c.scale(r*z,r);c.rotate(-a);
      const edge=c.createRadialGradient(.14*hand,.16,.06,0,0,1);
      edge.addColorStop(0,'#45122333');edge.addColorStop(.53,'#2a000c5e');
      edge.addColorStop(.7,'#ffb4785a');edge.addColorStop(1,'#ec581a00');
      c.fillStyle=edge;c.fillRect(-1,-1,2,2);c.restore();
    }
    return map;
  }
  const moon=moonMap();

  // Each branch releases a succession of linked sheets, then pinches into beads.
  // The split and rejoin phases move with the liquid rather than with the camera.
  const branches=[],drops=[],motes=[];
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const lower=i%2===0,wide=i<2;
      branches.push({side,angle:random(0,tau),drift:random(.67,1.06),
        x:w*(.5+side*(wide?random(.33,.51):random(.51,.61))),
        y:h*(lower?random(.95,1.19):random(-.17,.12)),
        arc:random(.077,.157)*short*(lower?-1:1),
        land:i===0?.22:i===1?.51:random(.3,.8),
        size:scale*(i===0?random(.034,.04):i===1?.024:random(.009,.014)),
        birth:random(.1,.93)+i*.71,travel:random(1.75,2.9),
        end:random(7.2,8.96),wide});
    }
  }
  for(let i=0;i<(portrait?170:300);i++){
    const side=i%2?1:-1;
    drops.push({side,r:scale*(.0018+.016*pow(Math.random(),5)),x:w*(.5+side*random(.12,.58)),
      y:random(-.13,1.08)*h,z:random(.4,1.5),phase:random(0,tau),birth:random(.1,7.1),
      duration:random(1.94,4.76),land:random(.24,.8),speed:random(.66,1.52)});
  }
  for(let i=0;i<(portrait?135:330);i++)motes.push({
    x:Math.random()*w,y:h*random(.03,1.34),phase:random(0,tau),depth:random(.2,1.4),
    land:random(.23,.79),birth:random(0,4),end:random(6.7,10.55)
  });

  // RGBA8 splats hold projected mass and its first radius moment. The field
  // merges colliding drops before a single surface is lit in the second pass.
  const splashVertex=`
    attribute vec4 ellipse,shape;
    attribute float volume;
    uniform vec2 view;
    varying vec2 local;
    varying float radius,weight;
    void main(){
      local=shape.zw;weight=volume;
      radius=length(shape.xy);
      vec2 pos=ellipse.xy+ellipse.zw*local.x+shape.xy*local.y;
      gl_Position=vec4(pos/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const splashFragment=`
    precision highp float;
    varying vec2 local;
    varying float radius,weight;
    void main(){
      float shape=max(0.,1.-dot(local,local));
      float mass=shape*shape*weight;
      gl_FragColor=vec4(mass,mass*radius/96.,0.,0.);
    }`;
  const fullVertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fullFragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D massMap,lunar,wind;
    uniform vec2 view,pixel;
    uniform vec3 blade,moon;
    uniform float seed,t,beat,side;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(wind,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    float sampleMass(vec2 p){return texture2D(massMap,p).r;}
    void main(){
      vec2 pos=uv*view;
      float len=min(view.x,view.y);
      vec2 axis=(pos-blade.xy)/blade.z;
      vec2 sky=(pos-moon.xy)/moon.z;
      float d=length(sky);
      float span=length(vec2(axis.x,axis.y*.36));
      float edge=smoothstep(.035,.39,span);
      float rise=smoothstep(-.48,1.54,t-.34*d);
      float dusk=1.-smoothstep(9.45,11.5,t);
      vec2 p=(pos/view.y)*vec2(3.4,6.6)+seed;
      p.x+=t*.125*side;
      vec3 drift=n(p);
      vec3 curl=n(p*2.47+drift.gb*1.87+vec2(0.,t*.29));
      vec2 plume=p*vec2(3.61,6.6)+2.9*drift.xy+1.49*curl.yz+vec2(.42*t,0.);
      vec3 silk=n(plume);
      vec3 strands=n(plume*2.5+silk.bg+cos(t*.49));
      float steam=.78*drift.b+.64*curl.g+.4*silk.x+.29*strands.g+.16*n(plume*5.83+strands.yx).b;
      float vapor=smoothstep(-.39,.57,steam);
      float shroud=rise*edge*(.36+.43*vapor);
      float fog=shroud*(.43+.15*beat+.29*silk.b);
      vec3 col=shroud*vec3(.028,.009,.043)+fog*vec3(.58,.026,.062)*vapor;
      float alpha=.79*shroud;
      // The umbra traverses the disc while two cloud layers shear past it.
      if(d<4.){
        float cover=smoothstep(-.83,.61,t*.815-1.-side*sky.x+.36*sky.y+.15*steam)*dusk;
        float mist=smoothstep(-.18,.72,steam+.28*silk.g+.09*strands.b);
        float halo=exp(-2.31*abs(d-1.))*.58+exp(-12.*abs(d-1.))*.4;
        col+=vec3(.9,.062,.018)*halo*rise*(.17+.6*cover)*(.66+steam*.35);
        if(d<1.015){
          vec4 surface=texture2D(lunar,.5+sky*.5);
          float shadow=.15+.85*cover;
          vec3 disk=surface.rgb*shadow*(.93+.15*beat);
          disk+=vec3(.87,.22,.08)*bell(99.*(1.-d))*cover;
          float a=surface.a*rise;
          col=mix(col,disk,a);
          alpha+=(1.-alpha)*a;
        }
        float cloud=rise*mist*(1.-smoothstep(1.,3.,d));
        vec3 ember=vec3(.93,.147,.087)*bell((d-.89)*3.)*(1.-mist)*(.38+.65*vapor)*cover;
        col=mix(col,vec3(.091,.009,.03)+ember,cloud*.93);
        alpha+=(1.-alpha)*cloud*.6;
      }
      // Backscatter from the guard lights the thinner clouds from within.
      float aura=bell(length(axis*vec2(2.17,1.53)))*(.26+.38*beat);
      col+=vec3(.72,.019,.011)*aura*(.45+vapor)*smoothstep(0.,1.26,t);
      vec2 st=vec2(uv.x,1.-uv.y);
      vec2 mass=texture2D(massMap,st).rg;
      if(mass.x>.032){
        float r=clamp(96.*mass.y/mass.x,2.,90.);
        float stride=clamp(r*.139/(pixel.x*view.x),1.,4.);
        vec2 dx=vec2(pixel.x*stride,0.),dy=vec2(0.,pixel.y*stride);
        vec2 slope=vec2(sampleMass(st-dx)-sampleMass(st+dx),
                        sampleMass(st+dy)-sampleMass(st-dy))/stride;
        vec3 N=normalize(vec3(.54*slope*r/(pixel.x*view.x)+.043*silk.xz+.033*strands.yz,
          .22+1.95*sqrt(max(.0,mass.x-.117))));
        vec3 V=normalize(vec3(.5-uv,1.8));
        vec3 L=normalize(vec3(moon.xy-pos,.41*len));
        vec3 G=normalize(vec3(blade.xy-pos,.18*len));
        vec3 R=reflect(-V,N);
        float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
        float glass=pow(max(0.,dot(R,L)),22.);
        float gleam=pow(max(0.,dot(R,G)),25.);
        // Grazing angles show red transmission and long cathedral reflections.
        float thin=exp(-mass.x*(2.27+.064*r));
        float sideLight=.5+.5*dot(N,L);
        float slit=bell((R.x+.57+.1*R.y)*10.)+.53*bell((R.x-.49)*21.)
          +.46*bell((R.y+.42+.27*R.x)*16.);
        slit*=smoothstep(-.81,-.09,R.z)*(.65+.35*bell((R.y+.12)*2.9));
        vec3 wine=mix(vec3(.135,.002,.022),vec3(.94,.009,.039),thin);
        wine*=.68+.58*sideLight+.15*beat;
        wine+=vec3(.5,.007,.019)*pow(max(0.,dot(-N,L)),3.);
        wine+=vec3(1.,.043,.018)*fres*(.21+.64*sideLight);
        wine+=vec3(1.,.78,.73)*slit*(.52+.54*fres);
        wine+=vec3(1.,.62,.46)*glass*1.43+vec3(1.,.17,.09)*gleam*(.62+beat);
        wine+=vec3(.85,.92,1.)*pow(max(0.,dot(R,normalize(vec3(.31,-.67,.8)))),75.)*.96;
        float aa=clamp(.62*length(slope),.018,.153);
        float opacity=smoothstep(.115-aa,.115+aa,mass.x);
        col=mix(col,wine,opacity);alpha+=(1.-alpha)*opacity;
      }
      gl_FragColor=vec4(col,alpha);
    }`;

  function renderer(){
    const density=program(splashVertex,splashFragment),surface=program(fullVertex,fullFragment);
    if(!density||!surface)throw new Error('Blood surface unavailable');
    const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
    const fb=framebuffer(),vb=buffer(),field=texture();
    function bind(unit,tex){
      gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    }
    bind(gl.TEXTURE0,field);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,field,0);
    const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    if(!complete)throw new Error('Blood field unavailable');
    bind(gl.TEXTURE1,texture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,moon);
    gl.activeTexture(gl.TEXTURE2);noise();gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(density);
    const pos=gl.getAttribLocation(density,'ellipse'),off=gl.getAttribLocation(density,'shape'),
      weight=gl.getAttribLocation(density,'volume');
    gl.uniform2f(gl.getUniformLocation(density,'view'),w,h);
    gl.useProgram(surface);
    const loc=name=>gl.getUniformLocation(surface,name);
    gl.uniform1i(loc('lunar'),1);gl.uniform1i(loc('wind'),2);gl.uniform1i(loc('massMap'),0);
    gl.uniform2f(loc('pixel'),1/width,1/height);gl.uniform2f(loc('view'),w,h);
    gl.uniform1f(loc('seed'),seed);gl.uniform1f(loc('side'),hand);
    const time=loc('t'),guard=loc('blade'),light=loc('moon'),pulse=loc('beat');
    return (t,b,y,beat)=>{
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(density);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      gl.bufferData(gl.ARRAY_BUFFER,splats.subarray(0,used),gl.STREAM_DRAW);
      gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(off);gl.enableVertexAttribArray(weight);
      gl.vertexAttribPointer(pos,4,gl.FLOAT,false,36,0);
      gl.vertexAttribPointer(off,4,gl.FLOAT,false,36,16);
      gl.vertexAttribPointer(weight,1,gl.FLOAT,false,36,32);
      gl.drawArrays(gl.TRIANGLES,0,used/9);
      gl.disableVertexAttribArray(pos);gl.disableVertexAttribArray(off);gl.disableVertexAttribArray(weight);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.useProgram(surface);
      gl.uniform1f(time,t);gl.uniform1f(pulse,beat);
      gl.uniform3f(guard,b.x,b.y+b.height*.223,b.height);
      gl.uniform3f(light,moonX,y,radius);quad(surface);
    };
  }

  const steps=190;
  const corners=[-1,-1,1,-1,-1,1,-1,1,1,-1,1,1];
  const splats=gl?new Float32Array(54*(branches.length*(steps+1)*3+drops.length)):null;
  let used=0;
  const paint=gl?renderer():null;
  function gradient(stops){
    const image=document.createElement('canvas');image.width=image.height=80;
    const c=image.getContext('2d'),g=c.createRadialGradient(40,40,0,40,40,40);
    for(const [k,color] of stops)g.addColorStop(k,color);
    c.fillStyle=g;c.fillRect(0,0,80,80);return image;
  }
  const flare=gradient([[0,'#fff3da'],[.11,'#ff8567ea'],[.29,'#ff2421b3'],[.63,'#cb00062b'],[1,'#87012300']]);
  const fog=gradient([[0,'#f417268e'],[.4,'#bd0b2f60'],[1,'#b0041200']]);
  const glass=gl?null:gradient([[0,'#400017'],[.41,'#62000d'],[.68,'#c41521'],[.89,'#ed4330'],[.965,'#750012'],[1,'#75001200']]);
  function shine(img,x,y,r,alpha,ry=r){
    if(alpha<.002||r<=0)return;
    ctx.globalAlpha=clamp(alpha);ctx.drawImage(img,x-r,y-ry,2*r,2*ry);
  }
  function blob(x,y,r,dx=0,dy=0,free=false){
    if(r<.56||x<-r||x>w+r||y<-r||y>h+r)return;
    if(gl){
      const length=hypot(dx,dy),nx=length?dx/length:1,ny=length?dy/length:0;
      const reach=free?r*(1+length):max(1.14*r,2.57*length);
      const weight=free?.42:.65*min(.45,length/reach);
      for(let i=0;i<12;i+=2){
        splats[used++]=x;splats[used++]=y;splats[used++]=nx*reach;splats[used++]=ny*reach;
        splats[used++]=-ny*r;splats[used++]=nx*r;
        splats[used++]=corners[i];splats[used++]=corners[i+1];
        splats[used++]=weight;
      }
    }else{
      const rad=r*.67;
      shine(glass,x,y,rad,1);
      if(rad>1.25){
        ctx.strokeStyle='#ffbb968c';ctx.lineWidth=rad*.098;
        ctx.beginPath();ctx.arc(x,y,rad*.82,.25,1.84);ctx.stroke();
        ctx.fillStyle='#ffceab';ctx.beginPath();ctx.arc(x-rad*.25,y-rad*.52,rad*.16,0,tau);ctx.fill();
      }
    }
  }
  function veil(t,my){
    const rise=smooth(t/2.1);
    ctx.fillStyle='#370017';ctx.globalAlpha=.43*rise;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    shine(fog,moonX,my,radius*2.64,rise);
    for(let i=0;i<12;i++){
      shine(fog,w*(.5+.5*sin(5*i+t*.21)),h*(.47+.41*cos(i+t*.65)),short*.42,rise*.18);
    }
    ctx.globalCompositeOperation='source-over';
    shine(moon,moonX,my,radius,rise);
  }
  // Trace both banks before shading the 2D fallback. Their changing normals
  // keep the glints attached to the liquid through sharp bends and necks.
  function ribbon(points,phase){
    const path=(width,color,gloss)=>{
      ctx.beginPath();
      for(let j=0;j<points.length;j++){
        const p=points[j],s=width+(gloss?.11*sin(j*.11+phase):0);
        ctx.lineTo(p.x+p.nx*s,p.y+p.ny*s);
      }
      for(let j=points.length-1;j>=0;j--){
        const p=points[j],s=gloss?width+.11*sin(j*.11+phase)-.098*pow(sin(j*.15+phase),2):-width;
        ctx.lineTo(p.x+p.nx*s,p.y+p.ny*s);
      }
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
    };
    ctx.globalAlpha=1;
    path(.77,'#ef3523');path(.704,'#ac0815');path(.56,'#6b0311');path(.37,'#390110');
    path(-.42,'#f57e6a92',true);path(.28,'#ffe4d2d5',true);
  }
  return (t,b)=>{
    used=0;
    const H=b.height,guard=b.y+H*.223;
    const my=moonY+radius*(.71*(1-smooth(t/3.9))-.032*t);
    const beat=pow(.5+.5*cos(t*4.24+seed),6)+.76*bell((t-10.02)*3.5);
    if(!gl)veil(t,my);
    for(const f of branches){
      const head=clamp((t-f.birth)/f.travel);
      const tail=smooth((t-f.end)/(10.81-f.end));
      if(tail>=head)continue;
      // Anchor samples along the path so advancing tips never quantise the
      // entire stream to a fresh set of positions on the next frame.
      const begin=floor(tail*steps),end=Math.ceil(head*steps);
      const dx=b.x-f.x,dy=b.y+f.land*H-f.y;
      const phase=t*f.drift+f.angle;
      const points=gl?null:[];
      let previousX,previousY,splitX,splitY;
      for(let i=begin;i<=end;i++){
        const u=i/steps,k=sin(u*PI);
        const wave=6.6*u-phase;
        const swing=sin(wave)*.67+.31*cos(2.35*wave+.72*phase);
        const filament=k*(1-u)*.019*short*sin(25*u-2.5*phase);
        const x=f.x+dx*u+f.side*k*short*(.087+.085*swing)+filament;
        const y=f.y+dy*u+k*(f.arc+short*(.082*cos(wave)+.037*swing))+filament*.51;
        const q=28*u-4.42*phase;
        const knot=pow(.5+.5*sin(q+.89*sin(1.57*q)),2);
        const taper=(.35+.65*smooth((1-u)*6))*smooth((u-tail)*13)*smooth((head-u)*54);
        const r=f.size*(.21+.72*knot+.29*sin(6.1*u+phase)**4)*taper;
        if(gl&&i>begin){
          const body=r*(.85+.15*sin(q*2.27+wave));
          blob(x,y,body,x-previousX,y-previousY);
          const split=sin(17*u+f.angle-2.12*t)*f.size*1.12*taper;
          const sx=x+split*.49,sy=y+split;
          if(f.wide&&i>begin+1)blob(sx,sy,body*.36,sx-splitX,sy-splitY);
          // Small satellites separate only where the sheet is under tension.
          const cast=sin(q*3.6+f.angle+wave)*.5+.5;
          const drift=sin(2.86*q+3.48*phase);
          const bead=f.size*taper*pow(cast,4)*(.078+.083*abs(drift))*smooth((1-u)*7);
          if(bead>.65)blob(x+f.side*drift*f.size*1.45,y+f.size*(1.3*drift+sin(q)),
            bead,.25*drift,.47*sin(q),true);
          splitX=sx;splitY=sy;
        }else if(i>begin){
          const ux=x-previousX,uy=y-previousY,k=r/max(.0001,hypot(ux,uy));
          points.push({x,y,nx:-uy*k,ny:ux*k});
        }
        previousX=x;previousY=y;
      }
      if(points)ribbon(points,phase);
    }
    for(const drop of drops){
      const u=(t-drop.birth)/drop.duration;
      if(u<=0||u>=1)continue;
      const life=smooth(u*7)*smooth((1-u)*6),pull=pow(u,2.45);
      const phase=drop.phase+t*drop.speed;
      const x=drop.x+(b.x-drop.x)*pull+short*.077*cos(phase)*(1-pull);
      const y=drop.y+(b.y+H*drop.land-drop.y)*pull+short*(.036*sin(phase)-.34*u)*(1-pull);
      const r=drop.r*drop.z*life*(1-.51*pull)*1.43;
      const stretch=.94*pull+.042*(1+sin(phase*3));
      const angle=Math.atan2(b.y+H*drop.land-y,b.x-x);
      blob(x,y,r,stretch*cos(angle),stretch*sin(angle),true);
    }
    if(paint)paint(t,b,my,beat);
    ctx.globalCompositeOperation='lighter';
    for(const m of motes){
      const age=t-m.birth;
      if(age<=0||t>=m.end)continue;
      const a=m.phase+age*m.depth,pull=pow(age/(m.end-m.birth),3.92);
      const x=m.x+(b.x-m.x)*pull+short*.05*cos(a)*(1-pull);
      const y=m.y+(b.y+H*m.land-m.y)*pull-short*(.044*age*m.depth+.019*sin(2*a))*(1-pull);
      const flash=(.4+.6*pow(.5+.5*cos(3.27*a),4))*smooth(age*3)*smooth((m.end-t)*5);
      const r=m.depth*max(1.6,.0043*scale);
      shine(flare,x,y,r,flash*.73);
      if(m.depth>1)shine(fog,x,y,r*2.8,flash*.48);
    }
    const charge=smooth(t/.5),pulse=beat*.31+.72*bell((t-10.02)*2.3);
    shine(fog,b.x,guard,H*.79,charge*(.28+.21*pulse));
    shine(flare,b.x,guard,H*(.103+.04*pulse),charge*(.55+.37*pulse));
    shine(flare,b.x,guard,H*(.26+.56*pulse),charge*(.29+.54*pulse),H*.009);
    shine(flare,b.x,b.y+H*.044,H*.09,.18+.26*beat);
    shine(flare,b.x,b.y+H*.549,H*.023,.38*charge,H*.41);
    for(let i=0;i<6;i++){
      const u=(t*.49+i*.37)%1;
      const y=b.y+H*(.904-u*.681);
      shine(flare,b.x+H*(i%2?-.027:.027)*sin(7*u),y,H*.035,.66*sin(PI*u),H*.1);
    }
  };
});
