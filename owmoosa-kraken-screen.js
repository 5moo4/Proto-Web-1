// XXXVIII · 심해왕의 속박
'use strict';
ArmoryNature('kraken',({w,h,gl,ctx,random,smooth,atmosphere,program,buffer})=>{
  const {sin,cos,min,max,hypot,PI}=Math;
  const S=min(w,h),phone=w<h*.89,tau=PI*2,seed=random(.2,74),first=Math.random()<.5?-1:1;
  const arms=[],drift=[];
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const main=i===0,top=i===2,lag=side===first?0:.61;
      const y=main?random(.287,.358)+(side===first?-.033:.072):top?random(.17,.245):random(.602,.723);
      const x=main?random(.045,.098):top?random(.095,.152):random(.193,.249);
      arms.push({
        side,main,top,x,y,phase:random(0,tau),speed:random(.61,1.03),
        outer:S*(main?random(.132,phone?.151:.173):top?random(.061,.102):random(.08,phone?.097:.129)),
        size:S*(main?random(.082,.098):top?random(.023,.038):random(.045,.063)),
        coil:random(top?.39:.62,top?.84:1.24)*tau,
        start:lag+(main?.56:top?random(2.03,2.72):random(.1,.59)),
        duration:main?random(2.75,3.24):random(2.18,3.12),
        end:random(8.48,9.81),depth:main?.169:top?-.329:-.073
      });
    }
  }
  arms.sort((a,b)=>a.depth-b.depth);
  for(let i=0;i<(phone?159:316);i++){
    const bubble=i%4===0;
    drift.push({bubble,x:random(-.095,1.08),phase:random(0,tau),birth:random(-5,8),
      speed:random(.72,2.23),life:random(2.7,8.2),size:random(.001,.0035)*S*(bubble?random(1.42,4.21):1),
      alpha:random(.22,.89)});
  }
  const sea=gl?atmosphere(`
    void main(){
      vec2 p=uv*view;
      vec2 q=vec2((p.x-.5*view.x)/view.y,uv.y);
      vec3 warp=field(5.*q+vec2(.23*time,seed));
      float v=max(.03,.29+uv.y+.037*warp.g);
      vec2 s=vec2(q.x/v,1./v)*6.+vec2(.18*time,seed);
      vec3 a=field(s);
      vec3 b=field(2.76*s+a.xy*1.31+time*.21);
      vec3 c=field(6.4*s+b.rb+time*.36);
      float surface=smoothstep(-.48,.83,a.r+.62*b.g+.28*c.r);
      float caustic=pow(max(0.,1.-abs(a.b+.5*b.r+.32*c.r)),9.);
      float ray=q.x/(.64+uv.y)+.15*sin(seed+.53*time)+warp.x*.027;
      vec3 k=field(vec2(ray*21.+seed,.23*time));
      vec3 l=field(vec2(ray*67.+k.r*1.4,.31*time));
      float shafts=pow(smoothstep(-.44,.59,k.r+.39*l.g),2.)*exp(-uv.y*2.97);
      float lift=smoothstep(.0,1.92,time-.42*uv.y);
      float edge=smoothstep(.09,.41,abs(uv.x-.5));
      float margin=max(edge,1.-smoothstep(.0,.239,uv.y));
      float veil=(.16+.84*margin)*lift;
      vec3 col=vec3(.016,.116,.168)*(.91+.57*warp.r-.62*uv.y);
      col+=vec3(.24,.68,.91)*(shafts*.81+exp(-uv.y*8.)*(surface+caustic*.42));
      vec2 g=(p-blade.xy)/blade.z-vec2(0.,.23);
      float aura=exp(-dot(g,g)*42.)*(.65+.28*sin(time*4.5));
      col=col*veil+vec3(.04,.46,.71)*aura;
      gl_FragColor=vec4(col,veil*.78);
    }`,seed):null;
  const vertex=`
    attribute vec3 axis;
    attribute vec3 origin;
    attribute vec3 frame;
    attribute vec4 shape;
    attribute vec2 slope;
    uniform vec2 view;
    uniform float side;
    varying vec3 N,P,uv;
    varying vec2 cup;
    void main(){
      float r=frame.x,u=frame.y;
      vec3 T=normalize(axis);
      vec3 across=side*normalize(vec3(-T.y,T.x,0.));
      vec3 front=side*cross(T,across);
      float phi=frame.z+shape.z;
      vec3 up=front*cos(phi)+across*sin(phi);
      vec3 tangent=across*cos(phi)-front*sin(phi);
      vec3 R=tangent*shape.x+T*shape.y;
      float size=length(shape.xy);
      cup=vec2(size,shape.w);
      uv=vec3(u*10.,sin(shape.z),cos(shape.z));
      vec3 pos=origin+r*up;
      N=up;
      if(shape.w>.0){
        pos+=r*(R*.377+up*(shape.w-1.));
        N=up*slope.x+R*slope.y/max(.001,size);
        uv+=vec3(shape.y*.34,shape.x*.32,shape.w*.18);
      }else{
        pos+=r*up*(.023*sin(92.*u+shape.z*6.)+.009*cos(164.*u-9.*shape.z));
      }
      P=pos;
      gl_Position=vec4(pos.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-pos.z/min(view.x,view.y),1.);
    }`;
  const fragment=`
    precision highp float;
    uniform sampler2D water;
    uniform vec2 view;
    uniform float time,seed;
    varying vec3 N,P,uv;
    varying vec2 cup;
    vec3 field(vec2 p){
      vec2 f=fract(p);
      return texture2D(water,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    void main(){
      float S=min(view.x,view.y);
      vec2 q=uv.xy+vec2(.17,.91)*uv.z+seed;
      vec3 a=field(q*3.19),b=field(q*10.43+.85*a.xy);
      vec3 c=field(q*31.7+b.rg),d=field(q*74.6+c.gb*.53);
      vec3 v=a+.66*b+.48*c+.37*d;
      float papillae=smoothstep(.26,.57,c.z+.5*d.g);
      vec3 norm=normalize(N+.192*b+.291*c+.29*d+papillae*vec3(.11,-.18,.21));
      vec3 V=normalize(vec3(.5-P.xy/view,1.58));
      vec3 L=normalize(vec3(.51-P.x/view.x,-.83,.39));
      float light=max(0.,dot(norm,L));
      float rim=pow(1.-clamp(dot(V,norm),0.,1.),3.);
      float pulse=.5+.5*cos(uv.x*2.39-time*3.82+seed);
      float wet=pow(max(0.,dot(norm,normalize(V+L))),37.);
      float depth=smoothstep(-.39,.19,P.z/S);
      vec3 shine=field(P.xy/S*7.+vec2(seed,.49*time));
      float lace=bell((shine.g+.27*field(P.xy/S*23.+time*.41).r)*8.);
      float pale=smoothstep(-.049,.78,v.r+.38*v.g);
      vec3 skin=mix(vec3(.021,.016,.043),vec3(.186,.151,.194),pale);
      skin+=vec3(.17,.17,.119)*papillae;
      float under=smoothstep(.577,.99,uv.z);
      vec3 col=skin*(.31+1.12*light+.57*lace);
      col+=vec3(.052,.19,.193)*under*(.38+pulse*.71);
      if(cup.y>.0){
        float ring=bell((cup.x-.68)*5.);
        float opening=smoothstep(.1,.35,cup.x);
        float vein=bell((cup.x-.32)*21.);
        float energy=(.27+1.24*pulse*pulse)*(.86+.49*v.g);
        col=col*.78+vec3(.098,.297,.32)*light*ring;
        col+=vec3(.05,.66,.84)*(vein+.46*ring+.23*light)*energy;
        col*=.11+.89*opening;
        col*=.67+.33*smoothstep(.91,1.16,cup.y);
      }
      col+=vec3(.59,.87,1.)*(wet*.78+rim*(.074+.53*light)+lace*light*.24);
      vec3 haze=vec3(.029,.18,.249)*(1.08-P.y/view.y*.7);
      col=mix(haze,col,.24+.76*depth);
      gl_FragColor=vec4(col,1.);
    }`;
  // Each arm has a skin and two offset rows of suction cups. The concentric
  // sections turn back into the tissue at the aperture, creating actual depth.
  const stations=211,sectors=32,cups=phone?45:37,faces=16;
  const profile=[
    [.83,.87,-.35,.94],[1,1.097,.03,1],[.86,1.242,.67,.75],
    [.63,1.28,1,.02],[.4,1.211,.52,-.85],[.26,1.073,.12,-.98],[0,1.011,1,0]
  ];
  const grids=[],indices=[],sections=[];
  function section(u,n,add,join){
    const offset=grids.length/6;
    sections.push({u,offset,n});
    for(let j=0;j<n;j++){
      add(tau*j/n);
      if(join){
        const l=offset+j,r=offset+(j+1)%n;
        indices.push(l,r,r-n,r-n,l-n,l);
      }
    }
  }
  for(let i=0;i<stations;i++){
    section(i/(stations-1),sectors,theta=>grids.push(0,0,theta,0,0,0),i>0);
  }
  const lips=[];
  for(let i=0;i<cups;i++)for(const side of [-1,1]){
    const f=(i+.5+.16*side)/cups;
    const u=1-(1-f)**1.94,angle=.414*side;
    lips.push({u,angle});
    profile.forEach(([radius,elevation,a,b],j)=>{
      section(u,faces,t=>grids.push(cos(t)*radius,sin(t)*radius,angle,elevation,a,b),j>0);
    });
  }
  const data=gl?new Float32Array(grids.length/6*9):null;
  function renderer(){
    const p=program(vertex,fragment);
    if(!p)throw new Error('Kraken shader unavailable');
    const skin=buffer(),dynamic=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,skin);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(grids),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    const slots=['shape','slope','axis','origin','frame'].map(key=>gl.getAttribLocation(p,key));
    const loc=key=>gl.getUniformLocation(p,key),side=loc('side'),time=loc('time');
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);
    gl.uniform1f(loc('seed'),seed);
    return {
      begin(t,b){
        gl.disable(gl.DEPTH_TEST);sea(t,b);
        gl.useProgram(p);gl.uniform1f(time,t);gl.enable(gl.DEPTH_TEST);
        gl.bindBuffer(gl.ARRAY_BUFFER,skin);
        for(const n of slots)gl.enableVertexAttribArray(n);
        gl.vertexAttribPointer(slots[0],4,gl.FLOAT,false,24,0);
        gl.vertexAttribPointer(slots[1],2,gl.FLOAT,false,24,16);
        gl.bindBuffer(gl.ARRAY_BUFFER,dynamic);
        for(let i=0;i<3;i++)gl.vertexAttribPointer(slots[2+i],3,gl.FLOAT,false,36,12*i);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
      },
      arm(sign){
        gl.uniform1f(side,sign);
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      },
      end(){
        for(const n of slots)gl.disableVertexAttribArray(n);
        gl.disable(gl.DEPTH_TEST);
      }
    };
  }
  const draw=gl?renderer():null;
  function animate(g,t,k){
    const a=t*g.speed+g.phase,sign=g.side,dir=g.top?-1:1;
    const bend=.64,Y=g.y*h+S*.051*cos(a),X=g.x*w+S*.029*sin(a);
    const wind=g.coil+1.39*sin(a*1.6)+1.27*(1-k),R=g.outer*(.91+.13*sin(a));
    const dy=dir*(1-k)*(h*(g.top?g.y:1-g.y)+R*1.46);
    function path(u){
      let x,y;
      if(u<bend){
        const f=1-u/bend;
        const wave=g.main?.184:g.top?.087:phone?.077:.134;
        x=X+min(S*.93,w*.78)*wave*(1-cos(6.4*f))*(.53+.24*sin(4.9*f+a));
        x-=f*(g.main?.064:.143)*w;
        y=Y+((g.top?-.17:1.19)*h-Y)*f;
      }else{
        const f=(u-bend)/(1-bend),angle=wind*f;
        const r=R*(1-.82*f*f);
        x=X+R-r*cos(angle);y=Y-dir*r*sin(angle);
      }
      const z=S*(g.depth+.112*sin(u*11.4-a*.86));
      return [w*.5+sign*(w*.5-x),y+dy,z];
    }
    const frames=new Map();
    function sample(u){
      if(frames.has(u))return frames.get(u);
      const p=path(u),q=path(u-.004),v=path(u+.004);
      const r=g.size*(1-u)**.87*(1+.058*sin(u*28.-a*3.2));
      const twist=sign*dir*(.32+.89*sin(7.49*u+a*.71)+.32*sin(u*13.7-a));
      const state=[v[0]-q[0],v[1]-q[1],v[2]-q[2],...p,r,u,twist];
      frames.set(u,state);return state;
    }
    if(draw){
      for(const {u,offset,n} of sections){
        const f=sample(u);
        for(let j=0;j<n;j++)data.set(f,(offset+j)*9);
      }
      draw.arm(sign*dir);
    }else{
      for(let j=0;j<stations;j+=2){
        const [dx,dy,,x,y,,r]=sample(j/(stations-1));
        if(y<-r||y>h+r||r<.2)continue;
        const l=r/max(.001,hypot(dx,dy)),vx=-dy*l,vy=dx*l;
        const line=ctx.createLinearGradient(x-vx,y-vy,x+vx,y+vy);
        line.addColorStop(0,'#7ac4d5');line.addColorStop(.13,'#213b54');
        line.addColorStop(.55,'#111120');line.addColorStop(.86,'#2e4855');line.addColorStop(1,'#7ab7cc');
        ctx.strokeStyle=line;ctx.lineWidth=r*2;ctx.lineCap='round';ctx.beginPath();
        ctx.moveTo(x-dx*.8,y-dy*.8);ctx.lineTo(x+dx*.8,y+dy*.8);ctx.stroke();
      }
      for(const {u,angle} of lips){
        const [dx,dy,,x,y,,r,,twist]=sample(u),f=angle+twist;
        const distance=r*sin(f)*sign*dir/max(.001,hypot(dx,dy));
        if(cos(f)<.07||r<1)continue;
        ctx.save();ctx.translate(x-dy*distance,y+dx*distance);
        ctx.rotate(Math.atan2(dy,dx));ctx.scale(1,cos(f));
        ctx.strokeStyle='#74eaf7';ctx.fillStyle='#021d30';ctx.lineWidth=r*.124;
        ctx.beginPath();ctx.arc(0,0,r*.274,0,tau);ctx.fill();ctx.stroke();ctx.restore();
      }
    }
  }
  function sprite(bubble){
    const img=document.createElement('canvas');img.width=img.height=80;
    const c=img.getContext('2d'),g=c.createRadialGradient(40,40,0,40,40,40);
    const stops=bubble?[[0,'#6fdaff00'],[.57,'#31708c14'],[.8,'#6eb1c345'],[.91,'#85e1fb9b'],[.97,'#b9f6ffdd'],[1,'#40747700']]:
      [[0,'#ecffff'],[.15,'#4cecffba'],[.5,'#23a7cf41'],[1,'#19589100']];
    for(const [u,color] of stops)g.addColorStop(u,color);
    c.fillStyle=g;c.fillRect(0,0,80,80);
    if(bubble){
      c.strokeStyle='#eeffff';c.lineWidth=4.2;c.beginPath();c.arc(40,40,31,3.63,4.68);c.stroke();
      c.fillStyle='#c3e2ff';c.beginPath();c.ellipse(57,63,8,3.5,-.55,0,tau);c.fill();
    }
    return img;
  }
  const glow=sprite(false),bubble=sprite(true);
  function light(x,y,r,a){
    ctx.globalAlpha=min(1,a);ctx.drawImage(glow,x-r,y-r,r*2,r*2);
  }
  return (t,b)=>{
    if(draw)draw.begin(t,b);
    else{
      const g=ctx.createLinearGradient(0,0,0,h);
      g.addColorStop(0,'#4ed6ff9d');g.addColorStop(.33,'#1246675b');g.addColorStop(1,'#082240aa');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }
    for(const g of arms){
      const k=smooth((t-g.start)/g.duration)*smooth((g.end+2.17-t)/2.17);
      if(k>.013)animate(g,t,k);
    }
    if(draw)draw.end();
    ctx.globalCompositeOperation='lighter';
    for(const p of drift){
      const age=(t-p.birth)/p.life;
      if(age<0||age>1)continue;
      const phase=p.phase+t*p.speed,r=p.size*(.84+.28*age);
      const x=w*p.x+S*(.047*sin(phase)+.012*sin(3.47*phase));
      const y=h*(1.15-1.32*age)+S*.04*cos(phase*1.7);
      ctx.globalAlpha=sin(age*PI)*p.alpha;
      if(p.bubble){
        const squeeze=.92+.092*cos(phase*6.);
        ctx.drawImage(bubble,x-r,y-r*squeeze,r*2,r*2*squeeze);
      }else ctx.drawImage(glow,x-r,y-r,r*2,r*2);
    }
    const H=b.height;
    for(const y of [.041,.232])light(b.x,b.y+y*H,H*.091,.67+.27*cos(t*4.16+y*9));
    for(let j=0;j<32;j++){
      const f=(t*.27+j/32)%1,a=f*tau*4.51;
      if(cos(a)>0)light(b.x+H*.045*sin(a),b.y+H*(.864-.61*f),H*.018,
        (.54+.46*cos(f*14+t*3.7))*cos(a));
    }
  };
});
