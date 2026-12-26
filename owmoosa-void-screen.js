// XLIX · 공허의 끝
'use strict';
ArmoryNature('void',({w,h,img,gl,ctx,random,smooth,program,quad,buffer,texture,noise})=>{
  const {sin,cos,min,max,exp,hypot,PI,log}=Math;
  const tau=PI*2,S=min(w,h),phone=w<h*.89,seed=random(1,53),turn=Math.random()<.5?-1:1;
  const lean=random(.123,.31)*turn,inc=random(.104,.179),collapse=random(9.76,10.28);
  const stones=[],streaks=[];
  for(let i=0;i<(phone?67:115);i++){
    stones.push({angle:random(0,tau),life:random(3.2,6.97),start:random(-.29,7.78),
      depth:random(.29,1.13),speed:random(.71,1.43),lean:random(-.4,.42),
      speedX:random(.84,3.5),speedY:random(.86,2.78),size:S*(.0016+.021*random(0,1)**3)});
  }
  for(let i=0;i<(phone?299:611);i++){
    streaks.push({angle:random(0,tau),phase:random(0,tau),start:random(-2.6,8.46),life:random(2.42,5.26),
      radius:S*random(.49,1.18),speed:random(.43,1.81),tilt:random(.18,.96),size:random(.31,1.62)});
  }
  const flat=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
  const sky=`
    precision highp float;
    varying vec2 uv;
    uniform vec2 view,center;
    uniform vec4 blade;
    uniform float t,radius,tilt,lean,seed,turn,power,charge;
    uniform sampler2D lattice,card;
    float bell(float x){return exp(-x*x);}
    vec3 n(vec2 p){
      vec2 f=fract(p);return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    vec3 skyDust(vec2 p){
      vec3 a=n(p);
      vec3 b=n(p*2.13+a.xz*1.47);
      vec3 c=n(p*5.24+b.xy*1.46+a.rg*.61);
      vec3 d=n(p*12.07+c.zx*1.63);
      return a+.66*b+.38*c+.29*d+.17*n(p*27.1+d.zx);
    }
    vec3 stars(vec2 p){
      vec3 s=texture2D(lattice,(floor(p)+.5)/256.).rgb;
      vec2 delta=fract(p)-.5-.74*(s.xy-.5);
      float flare=bell(length(delta)*14.)+.047*bell(length(delta)*3.);
      return mix(vec3(.55,.69,1.),vec3(1.,.77,.57),s.g)*flare*pow(s.z,5.);
    }
    // Inverse light path through an inclined disc. Sample the near-side
    // crossing and the secondary image bent around the far side. A finite
    // thickness keeps the bright inner edge visible at grazing angles.
    vec3 gas(float r,float phi,float y,float speed){
      float v=turn*t*speed;
      float orbit=phi+v*.89/pow(max(1.,r),1.31);
      vec2 q=vec2(r*14.+.49*v+seed,orbit);
      vec2 az=vec2(cos(orbit),sin(orbit));
      vec3 a=n(vec2(q.x*.34,4.15*az.x)+az.y);
      vec3 b=n(vec2(q.x,7.1*az.y)+a.zy*.76+az.x*1.71);
      vec3 c=n(vec2(q.x*2.51,19.7*az.x)+b.xz*.96+az.y*5.);
      vec3 d=n(vec2(q.x*7.49,32.41*az.y)+c.rg*1.14);
      vec3 vorticity=a+.71*b+.51*c+.37*d;
      float turbulent=.86+.51*vorticity.g+.31*vorticity.b;
      float ring=bell((r-2.01)*3.22)+.47*bell((r-2.49)*6.81);
      float gate=smoothstep(1.43,1.93,r)*(1.-smoothstep(3.,8.9,r));
      float glow=.91*exp(-.61*max(0.,r-2.))+ring*.61;
      float beam=.88+.36*turn*cos(phi);
      float streak=.48+.54*abs(c.b)+.43*smoothstep(.11,.54,b.r+.74*d.z);
      vec3 hot=mix(vec3(.52,.34,.84),vec3(1.,.854,.743),.59+.36*a.r+.26*y);
      return hot*gate*glow*max(.09,turbulent)*streak*beam;
    }
    void main(){
      vec2 px=uv*view;
      vec2 q=(px-center)/radius;
      float c=cos(lean),s=sin(lean);
      vec2 p=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);
      float b=max(.001,length(p));
      vec2 dir=p/b;
      float aa=clamp(.95/radius,.006,.12);
      float hole=1.-smoothstep(1.-aa,1.+aa,b);
      float arc=bell((b-1.024)*min(93.,.83*radius));
      float photon=bell((b-1.048)*16.)*.62+bell((b-1.04)*4.7)*.26;
      float pull=1./max(.036,b-1.);
      float alpha=power*(.86+.11*exp(-.43*b));
      float S=min(view.x,view.y);
      vec2 field=q*radius/S*(1.-1.89*pull/max(1.,b));
      field+=vec2(.006*t,seed);
      vec3 a=skyDust(field*7.6);
      float lane=bell(3.81*(field.y-seed-.49*field.x+.19*a.r));
      vec3 background=vec3(.018,.013,.032)+vec3(.13,.092,.24)*lane*(.53+.81*a.g);
      background+=vec3(.061,.053,.097)*smoothstep(-.29,.72,a.b);
      background+=stars(field*44.)+.61*stars(field*97.+seed);
      vec2 cardUV=(center+q*radius*(1.-1.62/max(1.,b*b)) - blade.xy)/blade.zw;
      float border=min(min(cardUV.x,1.-cardUV.x),min(cardUV.y,1.-cardUV.y));
      float lens=smoothstep(.0,.093,border)*smoothstep(1.14,2.04,b);
      vec3 under=texture2D(card,clamp(cardUV,0.,1.)).rgb;
      vec3 col=mix(background,under,lens*.82);
      float reveal=1.-smoothstep(.0,.34,power);
      float wave=power*(.87+.09*cos(3.27*t+b));
      if(b<8.8&&b>.984){
        vec2 hit=normalize(vec2(dir.y,tilt));
        float u=(hit.y+(.19245/b)*(1.-hit.x)*(1.-hit.x)+.044/(b*b))/b;
        float r=1./max(.008,u);
        float phi=atan(hit.x,dir.x*hit.y);
        float bend=1.-smoothstep(1.24,1.54,b);
        float inner=1.81+6.58*abs(b-1.13)+.28*abs(dir.y);
        vec3 disk=gas(r,phi,dir.y,3.41);
        vec3 secondary=gas(inner,phi+3.14159,-dir.y,2.37);
        float beam=bell((p.y-.08)/(.067+.058*abs(p.x)))*exp(-.34*abs(p.x));
        col+=wave*(disk*1.32+secondary*bend*.71+vec3(.641,.403,.931)*beam);
      }
      col+=vec3(.798,.687,.932)*(arc*1.51+photon)*(.77+.29*dir.x*turn)*wave;
      col+=vec3(.384,.211,.723)*exp(-1.19*abs(b-1.))*charge;
      col*=1.-hole;
      // Light emitted between the observer and the horizon remains visible.
      // Its near arc travels across the silhouette and joins the outer disc.
      if(abs(p.x)<3.36&&p.y>-.25&&p.y<1.72){
        vec2 nearP=vec2(p.x,p.y/tilt);
        float r=length(nearP),a=atan(nearP.y,nearP.x+.00001);
        float gate=smoothstep(-.09,.46,p.y)*(1.-smoothstep(.72,3.35,abs(p.x)));
        vec3 flare=gas(r,a,0.,3.41)*wave;
        col+=gate*(flare*1.83+vec3(.28,.146,.45)*bell((p.y-tilt*2.)*5.41));
      }
      float opacity=max(alpha,mix(hole,max(hole,lens),power));
      gl_FragColor=vec4(col*max(alpha,wave),opacity*(1.-reveal*.42));
    }`;
  const vertex=`
    attribute vec3 pos,normal;
    attribute vec2 extra;
    varying vec3 N,P;
    varying vec2 M;
    uniform vec2 view;
    void main(){
      N=normal;P=pos;M=extra;
      gl_Position=vec4(pos.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-.53*pos.z/min(view.x,view.y),1.);
    }`;
  const rock=`
    precision highp float;
    varying vec3 N,P;
    varying vec2 M;
    uniform sampler2D lattice;
    uniform vec2 center;
    uniform float radius;
    void main(){
      vec2 xy=P.xy-center;
      if(length(xy)<radius)discard;
      vec3 L=normalize(vec3(-xy,-P.z));
      vec3 rough=texture2D(lattice,(P.xy*.38+M.x)*.00390625).rgb-.5;
      vec3 normal=normalize(N+.53*rough);
      float facing=max(0.,dot(L,normal));
      float edge=pow(1.-abs(normal.z),4.);
      float flash=pow(max(0.,dot(normalize(L+vec3(0.,0.,1.)),normal)),14.);
      vec3 col=vec3(.018,.014,.031);
      col+=vec3(.771,.691,.924)*(.38*edge+.21*facing+.72*flash)*(.87+rough.r)*M.y;
      gl_FragColor=vec4(col,1.);
    }`;
  const tracks=gl?new Float32Array(stones.length*8*8*3):null;
  function renderer(){
    const bg=program(flat,sky),chunks=program(vertex,rock);
    if(!bg||!chunks||!img.naturalWidth)throw new Error('Void renderer unavailable');
    function locations(p,names){
      gl.useProgram(p);
      gl.uniform2f(gl.getUniformLocation(p,'view'),w,h);
      return Object.fromEntries(names.split(' ').map(k=>[k,gl.getUniformLocation(p,k)]));
    }
    const r=locations(chunks,'center radius');
    const u=locations(bg,'center blade t radius tilt lean power charge');
    gl.uniform1f(gl.getUniformLocation(bg,'seed'),seed);
    gl.uniform1f(gl.getUniformLocation(bg,'turn'),turn);
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.activeTexture(gl.TEXTURE1);
    const tex=texture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.uniform1i(gl.getUniformLocation(bg,'card'),1);gl.activeTexture(gl.TEXTURE0);
    const vb=buffer(),slots=['pos','normal','extra'].map(k=>gl.getAttribLocation(chunks,k));
    return(t,b,x,y,radius,tilt,slant,power,charge,length)=>{
      gl.disable(gl.DEPTH_TEST);gl.useProgram(bg);
      gl.uniform2f(u.center,x,y);
      gl.uniform4f(u.blade,b.x-b.width*.5,b.y,b.width,b.height);
      gl.uniform1f(u.t,t);gl.uniform1f(u.radius,radius);gl.uniform1f(u.tilt,tilt);
      gl.uniform1f(u.lean,slant);gl.uniform1f(u.power,power);gl.uniform1f(u.charge,charge);
      quad(bg);
      if(!length)return;
      gl.enable(gl.DEPTH_TEST);gl.useProgram(chunks);
      gl.uniform2f(r.center,x,y);gl.uniform1f(r.radius,radius);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,tracks.subarray(0,length),gl.STREAM_DRAW);
      slots.forEach((slot,i)=>{
        gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,i===2?2:3,gl.FLOAT,false,32,i*12);
      });
      gl.drawArrays(gl.TRIANGLES,0,length/8);
      for(const slot of slots)gl.disableVertexAttribArray(slot);
      gl.disable(gl.DEPTH_TEST);
    };
  }
  const draw=gl?renderer():null;
  const star=document.createElement('canvas');star.width=star.height=80;
  const c=star.getContext('2d'),g=c.createRadialGradient(40,40,0,40,40,40);
  g.addColorStop(0,'#f7eaff');g.addColorStop(.15,'#decaff9c');
  g.addColorStop(.51,'#925fff3d');g.addColorStop(1,'#36197500');
  c.fillStyle=g;c.fillRect(0,0,80,80);
  function light(x,y,r,alpha,ry=r){
    ctx.globalAlpha=min(1,alpha);ctx.drawImage(star,x-r,y-ry,r*2,ry*2);
  }
  return(t,b)=>{
    const birth=smooth(t/2.54),pull=smooth((t-.41)/2.72),end=smooth((collapse+1.51-t)/1.49);
    const power=birth*end,charge=exp(-(((t-collapse-.89)*4.7)**2))+.43*exp(-(((t-2.62)*2.1)**2));
    const radius=max(.35,min(S*(phone?.112:.092),b.height*.214)*(.051+.949*pull)*end*(1+.048*sin(t*3.14)+charge*.19));
    const cx=b.x,cy=b.y+b.height*(.2+.144*pull*end);
    const slant=lean+.057*sin(t*.72+seed),tilt=inc+.03*sin(t+seed);
    const co=cos(slant),si=sin(slant);
    if(!draw){
      ctx.globalAlpha=power;ctx.fillStyle='#08050fa8';ctx.fillRect(0,0,w,h);
      ctx.save();ctx.translate(cx,cy);ctx.rotate(slant);ctx.globalCompositeOperation='lighter';
      light(0,0,radius*5.87,power*.73,radius*1.91);
      for(let i=0;i<63;i++){
        const f=i/63,r=radius*(1.057+f*3.4);
        ctx.globalAlpha=power*(1-f)*(.24+.14*cos(i*2.43+t));
        ctx.strokeStyle=i%4?'#b599e6':'#ffdbbf';ctx.lineWidth=max(.47,radius*.044);
        ctx.beginPath();ctx.ellipse(0,0,r,tilt*r,0,0,tau);ctx.stroke();
        ctx.beginPath();ctx.ellipse(0,0,r,radius*(1+f*.88),0,PI,tau);ctx.stroke();
      }
      ctx.restore();ctx.fillStyle='#010105';ctx.strokeStyle='#e4d6ff';
      ctx.beginPath();ctx.arc(cx,cy,radius,0,tau);ctx.fill();ctx.stroke();
      ctx.save();ctx.translate(cx,cy);ctx.rotate(slant);
      ctx.globalCompositeOperation='lighter';light(0,tilt*radius*1.87,3.12*radius,power*.97,radius*.138);
      ctx.restore();
    }
    let next=0;
    for(const p of stones){
      const k=(t-p.start)/p.life;
      if(k<=0||k>=1)continue;
      const phase=p.angle+turn*p.speed*(.413*k-1.33*log(1.036-k));
      const R=S*(1-k)**.86;
      const x=R*cos(phase),y=R*sin(phase)*(p.depth*(1-k)+k*tilt)+p.lean*R;
      const X=cx+x*co-y*si,Y=cy+y*co+x*si,Z=R*sin(phase)*.73;
      const size=p.size*power*smooth(k*8)*min(1,k*1.14+.37)*(1+.67*sin(phase));
      if(size<.19||hypot(x,y)<radius*.91||X<-size||Y<-size||X>w+size||Y>h+size)continue;
      if(!draw){
        ctx.save();ctx.globalAlpha=power;ctx.translate(X,Y);ctx.rotate(phase*1.8);
        ctx.fillStyle='#120f1a';ctx.strokeStyle='#9e8daf';ctx.beginPath();
        ctx.moveTo(-size,0);ctx.lineTo(0,-size*.77);ctx.lineTo(size,.27*size);
        ctx.lineTo(size*.27,size*.56);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();continue;
      }
      const ax=t*p.speedX,ay=t*p.speedY;
      const A=[cos(ax),sin(ax),0],B=[-sin(ax)*cos(ay),cos(ax)*cos(ay),sin(ay)];
      const C=[sin(ax)*sin(ay),-cos(ax)*sin(ay),cos(ay)];
      const p0=[X,Y,Z];
      for(const i of [-1,1])for(const j of [-1,1])for(const l of [-1,1]){
        const normal=A.map((v,m)=>(v*i*.81+B[m]*j*1.28+C[m]*l)*.558);
        for(const [axis,d] of [[A,i>0?1.32:-.96],[B,j>0?.71:-.81],[C,l>0?.89:-.76]]){
          for(let m=0;m<3;m++)tracks[next++]=p0[m]+axis[m]*d*size;
          for(const n of normal)tracks[next++]=n;
          tracks[next++]=p.angle;tracks[next++]=.49+.51*k;
        }
      }
    }
    if(draw)draw(t,b,cx,cy,radius,tilt,slant,power,charge,next);
    ctx.globalCompositeOperation='lighter';
    for(const p of streaks){
      const u=(t-p.start)/p.life;
      if(u<=0||u>=1)continue;
      const a=p.angle+turn*p.speed*(.57*u-.91*log(1.012-u));
      const r=p.radius*(1-u)**.77;
      const x=r*cos(a),y=r*sin(a)*(tilt+(p.tilt-tilt)*(1-u));
      const X=cx+x*co-y*si,Y=cy+y*co+x*si;
      const strength=sin(u*PI)*(.73+.24*sin(t*4.1+p.phase))*power*smooth((hypot(x,y)-radius)/8);
      if(strength<.013)continue;
      light(X,Y,p.size*3.24,strength);
      ctx.globalAlpha=.69*strength;ctx.lineWidth=p.size*.76;ctx.strokeStyle='#f2e2ff';
      ctx.beginPath();ctx.moveTo(X,Y);
      const tail=turn*u*p.speed*(.021+.046*u);
      for(let i=1;i<4;i++){
        const phi=a-tail*i,R=r+i*S*.0018;
        const vx=R*cos(phi),vy=R*sin(phi)*(tilt+(p.tilt-tilt)*(1-u));
        if(hypot(vx,vy)<radius)break;
        ctx.lineTo(cx+vx*co-vy*si,cy+vy*co+vx*si);
      }
      ctx.stroke();
    }
    ctx.save();ctx.translate(cx,cy);ctx.rotate(slant);
    for(const side of [-1,1])light(side*radius*1.43,radius*tilt*1.7,radius*1.28,power*.58,radius*.097);
    light(0,0,S*.879,charge*.94,S*.015);
    ctx.restore();
  };
});
