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
let w,h,dpr,unit,card,cx,cy,ch,time,frame=0,scene,renderer,pieces,arcs,dust,bursts,spines,polarity;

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

// Build a continuous forged link with two semicircular shoulders, a
// flattened run and a chamfered, slightly irregular oval cross-section.
function castLink(){
  const vertices=[],triangles=[];
  const ring=32,sections=10;
  for(let j=0;j<=ring;j++){
    const u=j/ring;
    const straight=u<.25||u>=.5&&u<.75;
    const middle=u<.5?1:-1;
    const angle=straight?-middle*Math.PI/2:(u-(u<.5?.25:.75))*tau*2+(u<.5?-Math.PI/2:Math.PI/2);
    const x=straight?middle*((u%.5)*8-1)*.196:middle*.196+.209*cos(angle);
    const y=.209*sin(angle);
    const shoulder=straight?1:1+.025*sin(4*angle)**2;
    for(let k=0;k<=sections;k++){
      const beta=k/sections*tau;
      const radius=shoulder*(.083+.0031*sin(u*tau*11+beta*2)+.0019*sin(u*tau*20-beta*3));
      const nx=cos(angle)*cos(beta),ny=sin(angle)*cos(beta),nz=sin(beta);
      vertices.push(x+radius*nx,y+radius*ny,radius*.96*nz,nx,ny,nz,u,k/sections,0,0);
      if(j<ring&&k<sections){
        const a=j*(sections+1)+k,b=a+sections+1;
        triangles.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(triangles)};
}

const vertex=`
    attribute vec3 xyz,n;
    attribute vec4 surface;
    varying vec3 normal,eye;
    varying vec4 mat;
    uniform vec2 view;
    uniform float lens;
    uniform bool linked;
    uniform mat3 basis;
    uniform vec4 center;
    void main(){
      // Perspective projection at the vertex (including the inside of each link).
      vec3 p=xyz;
      float clip=1.;
      if(linked){
        vec3 local=basis*xyz*center.w;
        p=center.xyz+vec3(local.xy,local.z/lens);
        clip=1.-p.z;
      }
      vec2 screen=p.xy/view*vec2(2.,-2.)-vec2(1.,-1.);
      gl_Position=vec4(screen,-.29*p.z,clip);
      normal=linked?basis*n:n;
      eye=vec3((view*.5-p.xy)/lens,clip);
      mat=surface;
    }
  `;
const fragment=`
    precision highp float;
    varying vec3 normal,eye;
    varying vec4 mat;
    uniform sampler2D forgeMap;
    uniform float t;
    uniform bool linked;
    uniform vec3 linkParams;
    float hash(vec2 p){
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float grain3(vec2 p){
      vec2 f=fract(p),i=floor(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                 mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    vec4 iron(){
      float u=mat.x,v=mat.y;
      vec2 uv=vec2(u*4.8,v)+linkParams.z;
      float rust=grain3(uv*5.3);
      float grain=grain3(uv*35.);
      float pit=grain3(uv*16.+grain*.48);
      float nick=grain3(uv*vec2(4.,96.));
      float scratch=smoothstep(.77,.96,nick);
      vec3 N=normalize(normal+vec3(grain-.5,pit-.5,nick-.5)*(.145+.125*rust));
      vec3 V=normalize(eye);
      if(dot(N,V)<.0)N=-N;
      vec3 R=reflect(-V,N);
      float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
      float furnace=clamp(.36+.65*R.x+.37*R.y,.0,1.);
      vec3 probe=texture2D(forgeMap,.5+R.xy*.485,-.7).rgb;
      vec3 steel=vec3(.625,.666,.704);
      vec3 gold=vec3(.76,.58,.39);
      vec3 warm=vec3(1.,.558,.308);
      vec3 ice=vec3(.51,.739,1.);
      float roof=dot(R,normalize(vec3(-.65,-.72,.47)));
      float forge=dot(R,normalize(vec3(.8,.6+.13*sin(t*4.1),.34)));
      vec3 base=mix(steel,gold,.76*smoothstep(.58,.91,rust+.12*pit));
      float dome=exp(-abs(.65*R.y+.33*R.x+.3*R.z+.19)*20.);
      float fire=exp(-abs(R.y-.38*R.x-.48)*24.);
      vec3 light=mix(vec3(.084,.112,.151),vec3(.169,.122,.101),furnace)+probe*probe*1.35;
      light+=warm*(1.83*pow(max(.0,forge),24.)+.74*fire+.27*max(.0,forge));
      light+=ice*(1.69*pow(max(.0,roof),14.)+.83*dome+.54*max(.0,roof));
      float high=exp(-abs(roof-.94)*53.)+.54*exp(-abs(forge-.89)*74.);
      light+=vec3(1.,.945,.89)*(1.18*high+pow(max(.0,roof),55.));
      float seam=pow(abs(cos((u-.125)*6.2832)),12.);
      float ao=1.-.68*pow(abs(sin((u-.125)*6.2832)),9.)*pow(max(0.,-cos(v*6.2832)),1.6);
      float polish=.67+.27*grain+.206*pit+.34*scratch;
      vec3 color=base*light*polish*ao+rim*(.14+.16*pit)*mix(ice,warm,furnace);
      float line=exp(-abs(abs(fract(u*2.+.25)-.5)-.105)*93.);
      float brass=step(.67,fract(linkParams.z*.76));
      color=mix(color,color*vec3(1.57,1.12,.61)+vec3(.34,.197,.073)*(.32+dome+fire+high),brass*line);
      vec3 flash=mix(vec3(.14,.54,1.),vec3(1.,.265,.058),linkParams.y);
      color+=flash*linkParams.x*(.15+.78*rim+.219*scratch+.81*line+.29*seam);
      return vec4(color,1.);
    }
    void main(){
      if(linked){gl_FragColor=iron();return;}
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
  `;
const prepare=armoryPipeline(steel,[[vertex,fragment]]);
function forge(){
  const state=prepare();
  if(!state)return null;
  const {gl,programs:[program]}=state;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const map=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,map);
  // The selected card itself is the reflection probe, sampled on the rotating faces.
  const image=document.createElement('canvas'),ctx=image.getContext('2d');
  image.width=image.height=512;
  if(card?.naturalWidth&&location.protocol!=='file:'&&new URL(card.src,document.baseURI).origin===location.origin){
    ctx.drawImage(card,0,0,512,512);
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  const lens=gl.getUniformLocation(program,'lens');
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
  const link=castLink(),rings=gl.createBuffer(),strip=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,rings);
  gl.bufferData(gl.ARRAY_BUFFER,link.vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,strip);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,link.indices,gl.STATIC_DRAW);
  const attributes=['xyz','n','surface'].map(s=>gl.getAttribLocation(program,s));
  const linked=gl.getUniformLocation(program,'linked');
  const center=gl.getUniformLocation(program,'center'),basis=gl.getUniformLocation(program,'basis');
  const linkParams=gl.getUniformLocation(program,'linkParams');
  function bind(buffer,elements){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
    attributes.forEach((a,i)=>gl.vertexAttribPointer(a,i===2?4:3,gl.FLOAT,false,40,i*12));
  }
  const matrix=new Float32Array(9);
  let cursor=0;
  return {
    startLinks(){bind(rings,strip);gl.uniform1i(linked,1);},
    link(x,y,z,l,a,tilt,roll,pulse,heat,seed){
      const ca=cos(a),sa=sin(a),ct=cos(tilt),st=sin(tilt),cr=cos(roll),sr=sin(roll);
      matrix[0]=ca*ct;matrix[1]=sa*ct;matrix[2]=st;
      matrix[3]=-sa*cr-ca*st*sr;matrix[4]=ca*cr-sa*st*sr;matrix[5]=ct*sr;
      matrix[6]=sa*sr-ca*st*cr;matrix[7]=-ca*sr-sa*st*cr;matrix[8]=ct*cr;
      gl.uniformMatrix3fv(basis,false,matrix);
      gl.uniform4f(center,x,y,z,l);gl.uniform3f(linkParams,pulse,heat,seed);
      gl.drawElements(gl.TRIANGLES,link.indices.length,gl.UNSIGNED_SHORT,0);
    },
    vertex(x,y,z,nx,ny,nz,u,v,edge,tint){
      vertices[cursor++]=x;vertices[cursor++]=y;vertices[cursor++]=z;
      vertices[cursor++]=nx;vertices[cursor++]=ny;vertices[cursor++]=nz;
      vertices[cursor++]=u;vertices[cursor++]=v;vertices[cursor++]=edge;vertices[cursor++]=tint;
    },
    draw(){
      bind(data,indices);gl.uniform1i(linked,0);
      gl.viewport(0,0,steel.width,steel.height);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(view,w,h);gl.uniform1f(lens,scene.lens);gl.uniform1f(clock,time);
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
  scene.chains=rig();
  for(const chain of scene.chains){
    const power=chain.hit>9?8:5;
    for(let i=0;i<power;i++)burst(chain.hit+rand(-.012,.097),chain.y+rand(-.017,.017),chain.side,chain.heat);
  }
  const count=w<640?7:11;
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const band=(i+rand(.25,.85))/count;
    const arc={side,band,reach:w*(.028+.54*band),phase:rand(0,tau),speed:rand(.018,.044),rise:rand(.92,1.23),fall:rand(.84,1.14)};
    arc.height=h*.39*arc.band**1.2;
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
function burst(born,end,side,heat=true){
  for(let i=0;i<14;i++)bursts.push({born:born+rand(0,.035),life:rand(.18,.63),side,end,heat,
    vx:rand(86,779)*side*unit,vy:rand(-538,182)*unit,size:rand(.41,1.69)*unit,phase:rand(0,tau)});
}

// Dipole loops run from the guard to the tip. Higher flux lines curl outside
// the viewport. Opposite sides carry luminous pulses in opposite directions.
function path(arc,u,out){
  const s=sin(Math.PI*u),c=cos(Math.PI*u);
  const height=mix(arc.rise,arc.fall,ease(u))*arc.height;
  const x=arc.width;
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
    const current=time*(.267+arc.speed*2.1)+arc.phase*.067;
    arc.front=motion>0?current%1:1-current%1;
    arc.width=arc.reach*(1+.045*sin(time*2.1+arc.phase));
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
      field.strokeStyle='rgba('+hue+','+gain*(k===0?.061:.26)+')';field.stroke();
    }
  }
  field.globalCompositeOperation='source-over';
  const batches=Array.from({length:8},()=>new Path2D());
  for(const p of dust){
    const age=time-p.born;
    if(age<=0)continue;
    const {arc,phase}=p,lock=ease(age/1.1);
    const u=(p.u+1+age*arc.speed*arc.side*polarity*1.54)%1;
    path(arc,u,pt);
    const displace=p.offset+unit*(sin(phase+time*4)*1.5+(1-lock)*p.delta*125);
    const x=pt.x-sin(pt.a)*displace,y=pt.y+cos(pt.a)*displace;
    const a=pt.a+phase*(1-lock)+p.delta*.25,l=p.size*ease(age/.38);
    const dx=cos(a)*l,dy=sin(a)*l;
    const pulse=cos(u*9-arc.side*polarity*time*3.5+arc.phase);
    const shiny=sin(phase+a*2+time*2.6)*.6+pulse*.4;
    const contact=Math.abs(arc.front-u)<.043*lock&&shiny>-.35;
    const batch=batches[contact?(arc.side*polarity>0?6:7):shiny>.77?5:shiny>.37?4:shiny>.05?3:shiny>-.52?2:1];
    batches[0].moveTo(x,y+unit);batches[0].lineTo(x+dx,y+dy+unit);
    batch.moveTo(x,y);batch.lineTo(x+dx,y+dy);
  }
  const palette=['#01060cca','#363b47','#7d8c9c','#c2d9ed','#ffbd72','#ffefc4','#ffad51','#9bd2ff'];
  batches.forEach((b,i)=>{field.strokeStyle=palette[i];field.lineWidth=(i===0?2.2:i>=5?1.55:1.03)*unit;field.stroke(b);});
  // Each pole sends a front of current into the filings. Long lines
  // carry the charge more slowly, so their brightest sections split apart.
  field.globalCompositeOperation='lighter';
  for(const arc of arcs){
    const u=arc.front;
    const q=ease((time-arc.band*.78)/1.9)*sin(u*Math.PI);
    if(q<.06)continue;
    path(arc,u,pt);
    field.save();field.translate(pt.x,pt.y);field.rotate(pt.a);field.scale(1,.33);
    glow(field,0,0,unit*83,arc.side*polarity>0?hot:cool,q*.39);
    glow(field,0,0,unit*36,'255,234,201',q*.42);
    field.restore();
  }
  field.globalCompositeOperation='source-over';
  // Ferrofluid-like needles rise in clusters at the blade as the field saturates.
  const ridges=new Path2D(),edges=new Path2D();
  for(const p of spines){
    const build=ease((time-p.birth)/1.1)*ease((11.9-time)/2);
    if(!build)continue;
    const wave=.82+.38*cos(p.y*116+p.side*1.7)+.19*sin(p.y*41-time*4);
    const l=ch*p.size*wave*build*(1+.51*ease((time-5)/5));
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
// Each contact sends a tension pulse back down the line. March at constant
// arc length instead of stretching links to bridge a changing distance.
function rig(){
  const maxLength=Math.min(w,h)*.158;
  const hits=[1.55,2.95,5.45,7.95,10.0];
  return hits.flatMap((hit,i)=>{
    const left=polarity*(i%2?-1:1);
    const pair=i>=2;
    return (pair?[left,-left]:[left]).map((side,k)=>{
      const y=[.27,.759,.35,.665,.508][i]+rand(-.029,.026);
      const pitch=[-.48,.5,-.22,.19,.015][i]+rand(-.075,.072);
      const diagonal=i<2?rand(.58,.82):i<4?rand(.60,.85):rand(.81,.97);
      const length=maxLength*diagonal;
      const links=Math.ceil((w*.65+h*Math.abs(pitch)*.54)/(.55*length))+7;
      const speed=rand(.74,1.3);
      return {side,length,hit:hit+(k?rand(.043,.135):0),y,pitch,speed,
        hold:[4.5,4.26,4.72,2.5,1.35][i],heat:i===1||i===3||i===4&&k===1,
        sag:rand(.09,.19),angle:rand(-.83,.83),phase:rand(.0,tau),
        approach:rand(.29,.48),tilt:rand(.47,.77)+(i===4?.143:0),
        links:Array.from({length:links},()=>({metal:rand(0,33),tilt:rand(-.104,.104)}))
      };
    });
  });
}
function bindChains(){
  const size=Math.min(w,h);
  for(const chain of scene.chains){
    const {side,hit,y,pitch,length,hold,phase,sag,heat,speed}=chain;
    const dt=time-hit,drop=Math.max(0,dt-hold);
    if(dt< -1.53||drop>1.18)continue;
    const entry=ease((dt+1.53)/1.53);
    const lock=entry**1.69;
    const root=cx+side*(ch*.022+length*.343+(1-lock)*(.66*w+length*1.6));
    const pivot=cy+ch*y+(1-lock)*size*(sag*2.4+pitch*.43);
    const hue=heat?hot:cool;
    const backlash=Math.max(0,dt)*speed;
    const recoil=dt>0?sin(21.*backlash)*Math.exp(-4.9*backlash):0;
    const wave=dt<0?.0:Math.exp(-4.8*backlash);
    const vx=drop*drop*(.81*size);
    let z=.014+(1-lock)*chain.approach;
    let wx=cx+(root-cx+side*vx)*(1-z),wy=h*.5+(pivot-h*.5+drop*drop*h*1.19)*(1-z);
    const twist=chain.angle+.26*cos(phase+time*1.44)+recoil;
    const shadow=new Path2D();
    const total=chain.links.length;
    for(let j=0;j<total;j++){
      const item=chain.links[j];
      const distance=j*length*.626;
      const r=distance/(.42*w);
      const segment=dt-r*.43;
      const strike=segment>0?sin(14.*segment)*Math.exp(-4.85*segment):0;
      const drag=1-ease(segment/.37+.97);
      const sway=.121*cos(4.7*r-2.41*time+phase)+.042*sin(10.*r-3.*time);
      const bend=(1.-2.*r)*sag*(.29+drag*2.36);
      const slope=pitch*h/w+bend+sway+strike*.53+drop*(.42+.46*cos(4*r+phase));
      const lean=(chain.tilt+.137*sin(r*4.+time+phase)-.16*strike)*(.63+.37*ease(r*3))*(1-ease((z-.51)/.18));
      const step=length*.635;
      const l=length/(1-z);
      const x=w*.5+(wx-w*.5)/(1-z),py=h*.5+(wy-h*.5)/(1-z);
      const heading=Math.atan2(slope,side);
      const roll=twist+item.tilt+j*Math.PI*.5+.31*sin(r*4.-time*1.47)+.75*strike+.64*r;
      const pulse=Math.exp(-((segment-.025)**2)*72.)+.67*Math.exp(-((time-10.03-r*.45)**2)*69.);
      if(x> -l&&x<w+l&&py> -l&&py<h+l){
        if(renderer){
          renderer.link(wx,wy,z,length,heading,lean,roll,pulse,+heat,item.metal);
        }else{
          field.save();field.translate(x,py);field.rotate(heading);
          const thick=l*.21*Math.abs(cos(roll));
          const dx=.401*l*cos(lean);
          const metal=field.createLinearGradient(0,-thick-.09*l,0,thick+.09*l);
          metal.addColorStop(0,'#7796b3');metal.addColorStop(.112,'#e2efff');metal.addColorStop(.245,'#374c5f');
          metal.addColorStop(.45,'#171925');metal.addColorStop(.8,'#442920');
          metal.addColorStop(.9,'#ffb974');metal.addColorStop(1,'#1e1719');
          field.beginPath();field.ellipse(0,0,dx,thick,0,0,tau);
          field.lineWidth=l*.176;field.strokeStyle='#11131c';field.stroke();
          field.lineWidth=l*.149;field.strokeStyle=metal;field.stroke();
          field.lineWidth=l*.022;field.strokeStyle='#ffdca454';field.stroke();
          field.restore();
        }
        if(pulse>.062)glow(light,x,py,.72*l,hue,.28*pulse);
        shadow.moveTo(x-.32*l*cos(heading),py-.32*l*sin(heading)+unit*5);
        shadow.lineTo(x+.32*l*cos(heading),py+.32*l*sin(heading)+unit*5);
      }
      if((x-cx)*side>w*.64+length*2)break;
      wx+=cos(heading)*cos(lean)*step;wy+=sin(heading)*cos(lean)*step;
      z+=sin(lean)*step/scene.lens;
    }
    if(renderer){
      field.strokeStyle='#080a0f53';field.lineWidth=length*.37;
      field.lineCap='round';field.stroke(shadow);
    }
    if(dt>0&&dt<.65){
      glow(light,root,pivot,length*2.4,hue,wave*.89);
      light.save();light.translate(root,pivot);light.rotate(.09*side);light.scale(1,.07);
      glow(light,0,0,size*.56,hue,wave*.87);glow(light,0,0,size*.25,'255,250,238',wave*.88);
      light.restore();
    }
  }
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
  // The iron edge takes the impact first. A pressure mark moves to the
  // matching pole before the remanent glow decays.
  for(const chain of scene.chains){
    const dt=time-chain.hit;
    if(dt<=0||dt>1.48)continue;
    const x=cx+chain.side*ch*.023,y=cy+ch*chain.y;
    const heat=chain.heat?hot:cool;
    const strength=ease((1.48-dt)/1.48);
    const a=mix(y,cy+ch*(chain.heat?.793:.231),ease(dt/1.19));
    const g=light.createLinearGradient(x,Math.min(y,a)-1,x,Math.max(y,a)+1);
    g.addColorStop(0,'rgba('+heat+','+strength*(y>a?.94:.15)+')');
    g.addColorStop(1,'rgba('+heat+','+strength*(y>a?.15:.94)+')');
    light.beginPath();light.moveTo(x,y);light.lineTo(x,a);
    light.strokeStyle=g;light.lineWidth=unit*3;light.stroke();
    light.save();light.translate(x,a);light.scale(.23,1);
    glow(light,0,0,ch*.16,heat,.63*strength);light.restore();
    glow(light,x,a,ch*.032,'255,245,216',.91*strength);
  }
  for(const side of [-1,1]){
    glow(light,cx+side*ch*.096,cy+ch*.23,ch*.2,cool,.4+.21*pulse);
    glow(light,cx+side*ch*.026,cy+ch*.795,ch*.17,hot,.37+.22*pulse);
    for(const pole of [0,1]){
      const x=cx+side*ch*(pole?.026:.096),y=cy+ch*(pole?.795:.23),hue=pole?hot:cool;
      const q=.45+.24*cos(time*5+side+pole);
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
    if(contact&&t<.12)glow(light,x,y,unit*29,p.heat?hot:cool,.112*(1-t/.12));
    const trail=contact?.039:.013;
    light.beginPath();light.moveTo(x,y);light.lineTo(x-p.vx*trail,y-(p.vy+(contact?630*t:0))*trail);
    light.lineWidth=p.size*4;light.strokeStyle='rgba('+(p.heat===false?cool:hot)+','+intensity*.27+')';light.stroke();
    light.lineWidth=p.size;light.strokeStyle='rgba('+(p.heat===false?'176,220,255':'255,194,79')+','+intensity+')';light.stroke();
  }
  light.globalCompositeOperation='source-over';
}
function stop(){
  if(!scene)return;
  scene=null;
  cancelAnimationFrame(frame);frame=0;
  screen.classList.remove('is-active');screen.style.opacity='0';
  for(const layer of [flux,steel,fire])layer.width=layer.height=1;
  pieces=arcs=bursts=spines=dust=null;
}
function render(t){
  time=t;
  const box=card?.getBoundingClientRect();
  if(box?.height){cx=box.left+box.width*.5;cy=box.top;ch=box.height;}
  field.clearRect(0,0,w,h);light.clearRect(0,0,w,h);
  lines();fragments();
  renderer?.startLinks();bindChains();
  embers();
}
function draw(now){
  if(!scene)return;
  const t=Math.max(0,(now-scene.start)/1000);
  if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
  frame=requestAnimationFrame(draw);
  screen.style.opacity=reduce.matches?ease(t/.29)*ease((2.2-t)/.45):ease(t/.51)*ease((12-t)/1.29);
  if(scene.last&&(reduce.matches||now-scene.last<16))return;
  scene.last=now;render(reduce.matches?5.57:t);
}
function play(event){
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
  scene={last:0,lens:Math.max(.9*Math.min(w,h),.53*w)};seed();
  scene.start=performance.now();
  if(event.detail&&!reduce.matches){
    const pan=polarity*rand(.18,.30);
    event.detail.start=scene.start;
    event.detail.pan=[[0,0],[.8,pan*.81],[1.55,pan],[2.95,-pan],[4.72,pan*.64],
      [5.45,pan],[5.73,-pan],[7.95,-pan*.79],[8.26,pan],[9.49,pan*.42],[10,0],[10.57,-pan*.73],[11.88,0]];
  }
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
