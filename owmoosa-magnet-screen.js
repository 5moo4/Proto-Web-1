// IX · 철의 지배자 — iron filings trace the field before the steel locks into place.
(() => {
'use strict';
const screen=document.createElement('div');
screen.className='magnet-screen';
screen.dataset.effect='magnet';
screen.setAttribute('aria-hidden','true');
const [flux,steel,fire]=Array.from({length:3},()=>screen.appendChild(document.createElement('canvas')));
document.body.append(screen);
const field=flux.getContext('2d'),light=fire.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
if(!field||!light)return;
const rand=(a,b)=>a+Math.random()*(b-a),tau=2*Math.PI,{sin,cos}=Math;
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x),mix=(a,b,t)=>a+(b-a)*t;
let w,h,dpr,unit,card,cx,cy,ch,time,frame=0,start,last,renderer,pieces,arcs,dust,bursts,spines,polarity;

// Each billet has two independently sheared ends, a ground bevel and broken corners.
// Keep the same faceted geometry for hardware rendering and the Canvas fallback.
function billet(){
  const shape=[[-.7,-1],[.8,-1],[1,-.62],[1,.72],[.68,1],[-.74,1],[-1,.65],[-1,-.65]];
  const ends=[-1,1].map(sign=>{
    const slope=rand(-.32,.32),taper=sign<0?rand(.15,.65):rand(.75,1.16);
    return shape.map(([y,z])=>[sign*.46+slope*y+rand(-.04,.04),y*taper*.5,z*rand(.4,.51)]);
  });
  const faces=[];
  function face(pts){
    const [a,b,c]=pts,sub=v=>v.map((n,i)=>n-a[i]),[x,y,z]=sub(b),[i,j,k]=sub(c);
    const normal=[y*k-z*j,z*i-x*k,x*j-y*i];
    const center=a.map((_,i)=>pts.reduce((s,p)=>s+p[i],0)/pts.length);
    faces.push({pts:[...pts,center],normal});
  }
  face(ends[0].slice().reverse());face(ends[1]);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    face([ends[0][i],ends[0][j],ends[1][j],ends[1][i]]);
  }
  return faces;
}
const shapes=Array.from({length:12},billet);

function forge(){
  const gl=steel.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl||gl.isContextLost())return null;
  const program=gl.createProgram();
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,`
    attribute vec3 xyz,n;
    attribute vec4 surface;
    varying vec3 normal,eye;
    varying vec4 mat;
    uniform vec2 view;
    void main(){
      gl_Position=vec4(xyz.xy/view*vec2(2.,-2.)-vec2(1.,-1.),-xyz.z,1.);
      normal=n;
      eye=vec3((view*.5-xyz.xy)/view.y,1.6-xyz.z);
      mat=surface;
    }
  `);
  compile(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec3 normal,eye;
    varying vec4 mat;
    uniform sampler2D forgeMap;
    uniform float t;
    float hash(vec2 p){
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    void main(){
      vec2 uv=mat.xy;
      float grain=hash(floor(uv*vec2(.36,2.4)));
      float scratch=hash(floor(uv*vec2(.08,1.8)));
      vec3 N=normalize(normal+vec3(.003*grain,.012*(scratch-.5),0.));
      vec3 V=normalize(eye),R=reflect(-V,N);
      float rim=pow(1.-clamp(dot(N,V),0.,1.),4.);
      float bevel=1.-smoothstep(.0,.13,mat.z);
      vec3 metal=mix(vec3(.79,.89,.98),vec3(1.,.52,.20),mat.w);
      vec3 env=texture2D(forgeMap,.5+R.xy*.485,-1.4).rgb;
      float warm=dot(R,normalize(vec3(.9,.58+.08*sin(t*5.),.32)));
      float cold=dot(R,normalize(vec3(-.55,-.73,.64)));
      float band=R.y+.26*R.x-.12*R.z;
      vec3 sky=vec3(.47,.74,1.)*(.43*smoothstep(.2,.98,cold)+2.4*pow(max(.0,cold),24.)+
               1.25*exp(-abs(band+.36)*20.));
      vec3 flame=vec3(1.,.4,.12)*(.67*smoothstep(.23,1.,warm)+3.8*pow(max(.0,warm),21.)+
               1.7*exp(-abs(band-.57)*17.));
      vec3 reflected=vec3(.038,.041,.06)+env*env*1.68+sky*.84+flame*.85;
      vec3 color=mix(metal,vec3(1.),rim)*reflected*(.83+.16*grain+.13*scratch);
      color+=(.13*rim+.39*bevel)*(metal+.52*(sky+flame));
      gl_FragColor=vec4(color,1.);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const map=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,map);
  // The selected card itself is the reflection probe, sampled on the rotating faces.
  const image=document.createElement('canvas'),ctx=image.getContext('2d');
  image.width=image.height=512;
  if(card?.naturalWidth&&location.protocol!=='file:')ctx.drawImage(card,0,0,512,512);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  const view=gl.getUniformLocation(program,'view'),clock=gl.getUniformLocation(program,'t');
  const data=gl.createBuffer(),indices=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,data);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  for(const [name,size,offset] of [['xyz',3,0],['n',3,12],['surface',4,24]]){
    const id=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(id);gl.vertexAttribPointer(id,size,gl.FLOAT,false,40,offset);
  }
  // Shared topology: 58 distinct face vertices per chip. One draw call for the batch.
  const topology=[];
  let base=0;
  for(let i=0;i<128;i++)for(const face of shapes[0]){
    const n=face.pts.length-1;
    for(let j=0;j<n;j++)topology.push(base+j,base+(j+1)%n,base+n);
    base+=n+1;
  }
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(topology),gl.STATIC_DRAW);
  const vertices=new Float32Array(base*10);
  let cursor=0;
  return {
    vertex(x,y,z,nx,ny,nz,u,v,edge,tint){
      vertices[cursor++]=x;vertices[cursor++]=y;vertices[cursor++]=z;
      vertices[cursor++]=nx;vertices[cursor++]=ny;vertices[cursor++]=nz;
      vertices[cursor++]=u;vertices[cursor++]=v;vertices[cursor++]=edge;vertices[cursor++]=tint;
    },
    draw(){
      gl.viewport(0,0,steel.width,steel.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(view,w,h);gl.uniform1f(clock,time);
      gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,cursor),gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES,cursor/580*144,gl.UNSIGNED_SHORT,0);
      cursor=0;
    }
  };
}

function shrapnel(p,x,y,z,a,tilt,roll,bind){
  const ca=cos(a),sa=sin(a),ct=cos(tilt),st=sin(tilt),cr=cos(roll),sr=sin(roll);
  const ax=ca*ct,ay=sa*ct,az=st;
  const bx=-sa*cr-ca*st*sr,by=ca*cr-sa*st*sr,bz=ct*sr;
  const dx=sa*sr-ca*st*cr,dy=-ca*sr-sa*st*cr,dz=ct*cr;
  const l=p.length/(1-z)/(1+bind*2),b=l*p.width,d=b*p.thickness;
  for(const {pts,normal} of p.shape){
    let i=normal[0]/l,j=normal[1]/b,k=normal[2]/d;
    const norm=Math.hypot(i,j,k);
    const nx=(i*ax+j*bx+k*dx)/norm,ny=(i*ay+j*by+k*dy)/norm,nz=(i*az+j*bz+k*dz)/norm;
    if(!renderer){
      if(nz<0)continue;
      const shine=Math.min(1,.09+Math.pow(Math.abs(.79*ny+.48*nx+.39*nz),4)*1.3);
      field.fillStyle='rgb('+[shine*255,shine*(p.tint?134:236),shine*(p.tint?75:255)].join(',')+')';
      field.beginPath();
    }
    for(let q=0;q<pts.length;q++){
      const [u,v,r]=pts[q],edge=+(q===pts.length-1);
      const px=x+u*l*ax+v*b*bx+r*d*dx,py=y+u*l*ay+v*b*by+r*d*dy;
      if(renderer)renderer.vertex(px,py,z+(u*l*az+v*b*bz+r*d*dz)/(w+h),nx,ny,nz,u*l,(v+r)*b,edge,p.tint);
      else if(!edge)field.lineTo(px,py);
    }
    if(!renderer){
      field.closePath();field.fill();field.strokeStyle='rgba(224,235,255,.52)';field.lineWidth=.55;field.stroke();
    }
  }
}

function seed(){
  pieces=[];arcs=[];dust=[];bursts=[];spines=[];polarity=Math.random()<.5?-1:1;
  const count=w<640?6:9;
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const band=(i+rand(.25,.85))/count;
    const arc={side,band,reach:w*(.028+.54*band),phase:rand(0,tau),speed:rand(.018,.044),rise:rand(.92,1.23),fall:rand(.84,1.14)};
    arcs.push(arc);
    for(let n=0;n<(w<640?190:340);n++){
      const u=Math.random();
      dust.push({arc,u,phase:rand(0,tau),offset:rand(-1,1)**3*unit*rand(4,29),size:rand(1.2,6)*unit,
        born:rand(0,.82)+band*.7+Math.min(u,1-u)*1.75,delta:rand(-1,1)});
    }
  }
  for(let n=0;n<(w<640?62:108);n++){
    const arc=arcs[n%arcs.length],hero=n%7===0,born=rand(.02,3.2);
    const snap=rand(5.25,10.9),end=rand(.26,.78),phase=rand(0,tau);
    pieces.push({arc,shape:shapes[n%shapes.length],born,snap,end,phase,u:rand(.07,.93),
      depth:hero?rand(.25,.45):rand(-.37,.15),tilt:rand(-.6,.6),spin:rand(-6,6),
      length:unit*(hero?rand(35,69):rand(9,39)),width:rand(.115,.38),thickness:rand(.34,.96),
      tint:Math.random()<.29?1:0,x:cx+arc.side*(w*rand(.53,.68)+70),y:rand(-h*.2,h*1.2)});
    if(n%3===0)burst(snap,end,arc.side);
  }
  pieces.sort((a,b)=>a.depth-b.depth);
  for(let n=0;n<580;n++){
    const y=rand(.265,.78),phase=rand(0,tau);
    spines.push({side:n%2?1:-1,y,phase,size:rand(.007,.09)**1.12,tilt:rand(-.23,.23),
      birth:.26+Math.abs(y-.5)*6+rand(0,1)+.7*sin(phase)});
  }
  for(let i=0;i<24;i++)burst(rand(.16,5.7),rand(.29,.77),i%2?1:-1);
  for(let i=0;i<(w<640?340:850);i++){
    bursts.push({born:rand(-2.3,10.8),life:rand(1.4,3.2),x:rand(0,w),y:rand(0,h*1.3),vx:rand(-80,80),vy:rand(-175,-48),size:rand(.3,1.7)*unit,phase:rand(0,tau)});
  }
}
function burst(born,end,side){
  for(let i=0;i<14;i++)bursts.push({born:born+rand(0,.035),life:rand(.18,.63),side,end,
    vx:rand(40,430)*side*unit,vy:rand(-370,160)*unit,size:rand(.5,1.9)*unit,phase:rand(0,tau)});
}

// Dipole loops run from the guard to the tip. Higher flux lines curl outside
// the viewport. Opposite sides carry luminous pulses in opposite directions.
function path(arc,u,out){
  const s=sin(Math.PI*u),c=cos(Math.PI*u);
  const height=mix(arc.rise,arc.fall,ease(u))*h*.39*arc.band**1.2;
  const x=arc.reach*(1+.045*sin(time*2.1+arc.phase));
  out.x=cx+arc.side*(ch*(.089-.056*u)+s*x);
  out.y=cy+ch*(.515-.288*c)-2*s*c*height;
  out.a=Math.atan2(.288*ch*s-2*(c*c-s*s)*height,arc.side*(c*x-.018*ch));
}
function glow(ctx,x,y,r,rgb,strength){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'rgba('+rgb+','+strength+')');
  g.addColorStop(.33,'rgba('+rgb+','+strength*.38+')');
  g.addColorStop(1,'rgba('+rgb+',0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
const hot='255,107,24',cool='115,190,255';
function lines(){
  field.fillStyle='rgba(8,14,24,.24)';field.fillRect(0,0,w,h);
  glow(field,0,h*.24,w*.63,cool,.3);
  glow(field,w,h*.79,w*.7,hot,.37);
  const pt={};
  field.globalCompositeOperation='lighter';
  for(const arc of arcs){
    const gain=ease((time-.78*arc.band)/1.9),motion=polarity*arc.side;
    for(let k=0;k<3;k++){
      field.beginPath();
      for(let i=0;i<=96;i++){
        const u=i/96;
        path(arc,u,pt);
        const offset=k*unit*sin(u*6+arc.phase+time*.65)*5;
        if(Math.min(u,1-u)<.5*gain)field.lineTo(pt.x+offset,pt.y+offset*.6);
        else field.moveTo(pt.x+offset,pt.y+offset*.6);
      }
      const hue=motion>0?hot:cool;
      field.lineWidth=(k===0?8:k===1?1:.6)*unit;
      field.strokeStyle='rgba('+hue+','+gain*(k===0?.052:.32)+')';field.stroke();
    }
  }
  field.globalCompositeOperation='source-over';
  const batches=Array.from({length:6},()=>new Path2D());
  for(const p of dust){
    const age=time-p.born;
    if(age<=0)continue;
    const {arc,phase}=p,lock=ease(age/1.1);
    const u=(p.u+1+age*arc.speed*arc.side*polarity)%1;
    path(arc,u,pt);
    const displace=p.offset+unit*(sin(phase+time*4)*1.5+(1-lock)*p.delta*125);
    const x=pt.x-sin(pt.a)*displace,y=pt.y+cos(pt.a)*displace;
    const a=pt.a+phase*(1-lock)+p.delta*.25,l=p.size*ease(age/.38);
    const dx=cos(a)*l,dy=sin(a)*l;
    const pulse=cos(u*9-arc.side*polarity*time*3.5+arc.phase);
    const shiny=sin(phase+a*2+time*2.6)*.6+pulse*.4;
    const batch=batches[shiny>.77?5:shiny>.37?4:shiny>.05?3:shiny>-.52?2:1];
    batches[0].moveTo(x,y+unit);batches[0].lineTo(x+dx,y+dy+unit);
    batch.moveTo(x,y);batch.lineTo(x+dx,y+dy);
  }
  const palette=['#01060cca','#363b47','#7d8c9c','#c2d9ed','#ffbd72','#ffefc4'];
  batches.forEach((b,i)=>{field.strokeStyle=palette[i];field.lineWidth=(i===0?2.2:i===5?1.55:1.03)*unit;field.stroke(b);});
  // Ferrofluid-like needles rise in clusters at the blade as the field saturates.
  const ridges=new Path2D(),edges=new Path2D();
  for(const p of spines){
    const build=ease((time-p.birth)/1.1)*ease((11.9-time)/2);
    if(!build)continue;
    const wave=.82+.38*cos(p.y*116+p.side*1.7)+.19*sin(p.y*41-time*4);
    const l=ch*p.size*wave*build*(1+.48*ease((time-5)/5));
    const a=(.51-p.y)*2.6+p.tilt+.11*sin(p.phase+time*4.8);
    const x=cx+p.side*ch*.023,y=cy+ch*p.y,dx=cos(a)*l*p.side,dy=sin(a)*l;
    ridges.moveTo(x,y-2*unit);ridges.lineTo(x+dx,y+dy);ridges.lineTo(x,y+2*unit);
    if(sin(p.phase+time*1.7)>.05){edges.moveTo(x+.15*dx,y-.9*unit+.15*dy);edges.lineTo(x+dx,y+dy);}
  }
  field.fillStyle='#10131bd1';field.fill(ridges);
  const sheen=field.createLinearGradient(cx,cy+ch*.27,cx,cy+ch*.77);
  sheen.addColorStop(0,'#b0d9ff');sheen.addColorStop(.5,'#858a92');sheen.addColorStop(1,'#ffb86f');
  field.lineWidth=.63*unit;field.strokeStyle=sheen;field.stroke(edges);
}
function fragments(){
  const pt={};
  for(const p of pieces){
    const age=time-p.born;
    if(age<=0||time>=p.snap)continue;
    const lock=ease(age/1.63),spin=p.spin*(1-lock),snap=ease((time-p.snap+.77)/.77)**2;
    const u=p.u+.053*sin(time*1.3+p.phase);
    path(p.arc,u,pt);
    const side=p.arc.side;
    const x=mix(mix(p.x,pt.x,lock),cx+side*ch*.029,snap),y=mix(mix(p.y,pt.y,lock),cy+ch*p.end,snap);
    const z=mix(-.65,p.depth+.1*sin(p.phase+time*1.7),lock);
    const a=mix(pt.a+spin+sin(time*3+p.phase)*.135,side*(.51-p.end)*2.6,snap);
    const tilt=p.tilt+.33*cos(p.phase+time*1.43);
    const roll=p.phase+time*.87+spin+snap*2;
    shrapnel(p,x,y,z,a,tilt,roll,snap);
    if(p.length>32*unit){
      const gleam=Math.max(0,cos(roll*2))**15;
      if(gleam>.06)glow(light,x,y,p.length*1.2,p.tint?hot:cool,gleam*.74);
    }
  }
  if(renderer)renderer.draw();
}
function embers(){
  light.globalCompositeOperation='lighter';
  const pulse=.5+.5*sin(time*5);
  for(const side of [-1,1]){
    glow(light,cx+side*ch*.096,cy+ch*.23,ch*.2,cool,.4+.21*pulse);
    glow(light,cx+side*ch*.026,cy+ch*.795,ch*.17,hot,.37+.22*pulse);
    for(const pole of [0,1]){
      const x=cx+side*ch*(pole?.026:.096),y=cy+ch*(pole?.795:.23),hue=pole?hot:cool;
      const q=.64+.31*cos(time*5+side+pole);
      glow(light,x,y,ch*.032,hue,q);
      light.save();light.translate(x,y);light.scale(1,.029);
      glow(light,0,0,ch*.32,hue,q);glow(light,0,0,ch*.11,'255,244,223',q);
      light.restore();
    }
  }
  for(const p of bursts){
    const t=time-p.born;
    if(t<=0||t>=p.life)continue;
    const contact=!!p.side;
    const x=(contact?cx+p.side*ch*.026:p.x+sin(t*4+p.phase)*15)+p.vx*t;
    const y=(contact?cy+ch*p.end+315*t*t:p.y)+p.vy*t;
    if(x<0||x>w||y<0||y>h)continue;
    const intensity=contact?1-t/p.life:sin(Math.PI*t/p.life)**2;
    if(contact&&t<.12)glow(light,x,y,unit*44,hot,.24*(1-t/.12));
    const trail=contact?.027:.013;
    light.beginPath();light.moveTo(x,y);light.lineTo(x-p.vx*trail,y-(p.vy+(contact?630*t:0))*trail);
    light.lineWidth=p.size*4;light.strokeStyle='rgba(255,89,4,'+intensity*.27+')';light.stroke();
    light.lineWidth=p.size;light.strokeStyle='rgba(255,194,79,'+intensity+')';light.stroke();
  }
  light.globalCompositeOperation='source-over';
}
function stop(){
  if(!frame)return;
  cancelAnimationFrame(frame);frame=0;
  screen.classList.remove('is-active');screen.style.opacity='0';
  for(const layer of [flux,steel,fire])layer.width=layer.height=1;
  pieces=arcs=bursts=spines=dust=null;
}
function draw(now){
  const elapsed=(now-start)*.001,still=reduce.matches;
  if(elapsed>=(still?2.2:12)||document.hidden){stop();return;}
  frame=requestAnimationFrame(draw);
  screen.style.opacity=still?ease(elapsed/.29)*ease((2.2-elapsed)/.45):ease(elapsed/.64)*ease((12-elapsed)/1.72);
  if(last&&(still||now-last<21))return;
  last=now;time=still?4.9:elapsed;
  const box=card?.getBoundingClientRect();
  if(box?.height){cx=box.left+box.width*.5;cy=box.top;ch=box.height;}
  field.clearRect(0,0,w,h);light.clearRect(0,0,w,h);
  lines();fragments();embers();
}
function play(){
  stop();if(document.hidden)return;
  w=innerWidth;h=innerHeight;
  unit=Math.min(1.45,Math.max(.62,Math.sqrt(w*h/1240000)));
  dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(1700000/(w*h)));
  card=document.querySelector('.weapon-card img[data-src$="/magnet.webp"]');
  cx=w*.5;cy=h*.25;ch=h*.5;
  for(const layer of [flux,steel,fire]){
    layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr);
  }
  for(const ctx of [field,light])ctx.setTransform(dpr,0,0,dpr,0,0);
  if(!renderer)renderer=forge();
  seed();last=0;start=performance.now();
  screen.classList.add('is-active');
  frame=requestAnimationFrame(draw);
}
steel.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer=null;stop();});
steel.addEventListener('webglcontextrestored',()=>{renderer=null;});
document.addEventListener('armory:magnet',play);
document.addEventListener('armory:clear-effect',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
window.addEventListener('resize',stop);
window.addEventListener('pagehide',stop);
reduce.addEventListener('change',stop);
})();
