// XLII · 황금왕의 탐욕
'use strict';
ArmoryNature('avarice',({w,h,gl,ctx,random:r,smooth,program,buffer,texture,atmosphere})=>{
  const {PI,cos,sin,min,max,abs,exp}=Math,S=min(w,h),tau=2*PI,seed=r(0,48);
  const sky=gl&&atmosphere(`
    void main(){
      vec2 b=(uv*view-blade.xy)/blade.z;
      vec2 p=uv*view/min(view.x,view.y);
      float side=2.*abs(uv.x-.5);
      vec3 f=field(p*4.+vec2(seed,-.34*time));
      vec3 g=field(p*11.+1.53*f.xy+vec2(seed,-.64*time));
      vec3 z=field(p*27.+1.74*g.xy-.21*time);
      float d=f.x+.47*g.y+.18*z.z;
      float light=field(vec2(uv.x*36.-uv.y*8.,seed+time*.12)).r;
      float mask=smoothstep(.035,.26,abs(b.x)+max(0.,abs(b.y-.49)-.36));
      float a=smoothstep(.01,1.67,time-.42*side)*mask*.79;
      vec3 gold=vec3(1.,.604,.118);
      vec3 col=vec3(.143,.045,.017)+gold*(.23+.31*d+.22*light)*(1.-.56*uv.y);
      float edge=uv.y+.074*d+.061*side-(1.13-.191*smoothstep(.71,3.11,time));
      float fluid=smoothstep(-.024,.005,edge);
      float wave=19.*d+51.*edge+1.61*g.z+1.61*z.g;
      float hot=bell((cos(wave)-.86)*7.)+.39*bell((sin(wave*1.66)+.59)*9.);
      vec3 melt=gold*(.46+.34*sin(wave)+.18*z.y)+vec3(1.,.91,.68)*hot;
      col+=fluid*melt*.72+gold*bell(edge*14.)*.33;
      float drips=bell((abs(b.x)-.034-.005*g.x)*229.)*smoothstep(.215,.31,b.y)*(1.-smoothstep(.82,.94,b.y));
      float glow=bell(length(b-vec2(0.,.217))*19.)*(.65+.32*sin(time*4.));
      gl_FragColor=vec4(col*a+gold*drips*(.5+.42*sin(43.*b.y-time*5.))+vec3(.047,.81,.41)*glow,a);
    }`,seed);
  // Relief die, raised beading and laurel. A height gradient lights the
  // portrait from the same source as the reeded rim while a coin tumbles.
  function mint(){
    const die=document.createElement('canvas');die.width=die.height=512;
    const c=die.getContext('2d');
    c.fillStyle='#222';c.fillRect(0,0,512,512);c.translate(256,256);
    function ring(d,w,c0){
      c.lineWidth=w;c.strokeStyle=c0;c.beginPath();c.arc(0,0,d,0,tau);c.stroke();
    }
    ring(227,8,'#e2e2e2');ring(203,4,'#cecece');ring(157,4,'#aaa');
    c.fillStyle='#ddd';
    for(let i=0;i<80;i++){
      c.beginPath();c.ellipse(0,-215,3,6,0,0,tau);c.fill();c.rotate(tau/80);
    }
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      for(let i=0;i<19;i++){
        c.fillStyle=i%2?'#aaa':'#eee';c.beginPath();c.ellipse(0,181,13,5,.52,0,tau);c.fill();
        c.beginPath();c.ellipse(0,171,12,4,-.48,0,tau);c.fill();c.rotate(-PI/19);
      }
      c.restore();
    }
    const king=new Path2D('M-101 108 Q-39 84 -47 37 Q-98 14 -77 -57 L60 -61 L71 -16 L91 7 L73 12 L74 29 L68 36 Q71 64 47 61 L24 57 L29 78 L82 117 Q-9 141 -101 108 Z');
    c.lineWidth=7;c.strokeStyle='#fff';c.fillStyle='#979797';c.fill(king);c.stroke(king);
    c.fillStyle='#e6e6e6';
    c.fill(new Path2D('M-79 -68 L-98 -106 L-48 -86 L-35 -133 L-4 -102 L28 -136 L43 -92 L84 -113 L61 -60 Z'));
    c.fillRect(-79,-55,143,10);
    c.fill(new Path2D('M6 32 Q33 9 70 21 Q37 28 12 55 L2 41 L-2 76 L-38 45 L-3 3 L3 8 Z'));
    c.fill(new Path2D('M18 -27 L64 -26 L46 -11 L39 -17 Z'));
    for(let i=0;i<10;i++){
      c.strokeStyle=i%2?'#ddd':'#666';c.lineWidth=7;c.beginPath();
      c.arc(-34-2*i,-24+i*6,21,.09,PI*1.22);c.stroke();
    }
    c.strokeStyle='#fff';c.lineWidth=5;c.beginPath();c.moveTo(-51,58);c.lineTo(36,94);c.stroke();
    return die;
  }
  const die=mint();
  const vs=`
    attribute vec3 p,n;
    uniform vec4 center;
    uniform vec3 angle;
    uniform vec2 view;
    varying vec3 P,N,X,Y;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    vec3 turn(vec3 v){
      v.xy=rot(angle.x)*v.xy;v.xz=rot(angle.y)*v.xz;v.yz=rot(angle.z)*v.yz;
      return v;
    }
    void main(){
      P=p;N=turn(normalize(n));X=turn(vec3(1.,0.,0.));Y=turn(vec3(0.,1.,0.));
      vec3 v=turn(p);
      vec2 pix=center.xy+center.z*v.xy/(1.-.13*v.z);
      gl_Position=vec4(pix/view*vec2(2.,-2.)+vec2(-1.,1.),center.w-v.z*.064,1.);
    }`;
  const fs=`
    precision highp float;
    uniform sampler2D grain,die;
    varying vec3 P,N,X,Y;
    uniform float t,opacity;
    float bell(float x){return exp(-x*x);}
    float stamp(vec2 p){return texture2D(die,p).r;}
    void main(){
      float d=length(P.xy);
      vec3 n=normalize(N);
      vec3 dust=texture2D(grain,P.xy*.52+P.z).rgb-.5;
      float raised=.54;
      if(d<.912){
        vec2 u=.5+P.xy*.5,x=vec2(.006,.0),y=x.yx;
        raised=stamp(u);
        n+=X*(stamp(u-x)-stamp(u+x))*.84+Y*(stamp(u-y)-stamp(u+y))*.84;
      }else if(d>.982){
        float ridges=sin(atan(P.y,P.x)*82.);
        n+=(-P.y*X+P.x*Y)*ridges*.43;
      }
      n=normalize(n+dust*.029);
      vec3 R=reflect(vec3(0.,0.,-1.),n);
      float hot=pow(max(0.,dot(R,normalize(vec3(sin(t),-.8,.61)))),22.);
      float window=bell((R.x+.31*R.y-.38*sin(t*.86))*7.);
      float line=bell((abs(R.y)-.58)*20.);
      float caustic=.5+.5*sin(R.y*8.+R.x*4.+.89*t+P.x*1.68+P.y);
      vec3 gold=vec3(.92,.501,.081);
      vec3 col=gold*(.33+.48*caustic+.26*raised+.12*dust.x+.06*cos(d*107.));
      col*=.58+.52*raised+.21*max(0.,-n.y);
      col+=vec3(1.,.911,.68)*(.56*hot+.31*window+.29*line+.21*max(0.,-R.y));
      gl_FragColor=vec4(col*opacity,opacity);
    }`;
  function gpu(){
    const p=program(vs,fs);
    if(!p)throw Error('Gold mint unavailable');
    const vertices=[],rings=[[0,.083],[.91,.083],[.941,.112],[.974,.112],[1,.081],[1,-.081],[.974,-.112],[.941,-.112],[.91,-.083],[0,-.083]];
    for(let k=1;k<rings.length;k++){
      const [a,u]=rings[k-1],[b,v]=rings[k];
      for(let i=0;i<48;i++){
        const x=tau*i/48,y=tau*(i+1)/48;
        for(const [d,z,q] of [[a,u,x],[a,u,y],[b,v,y],[a,u,x],[b,v,y],[b,v,x]]){
          vertices.push(d*cos(q),d*sin(q),z,(u-v)*cos(q),(u-v)*sin(q),b-a);
        }
      }
    }
    const vb=buffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    const loc=k=>gl.getUniformLocation(p,k),attr=['p','n'].map(k=>gl.getAttribLocation(p,k));
    gl.useProgram(p);gl.uniform2f(loc('view'),w,h);gl.uniform1i(loc('grain'),0);gl.uniform1i(loc('die'),1);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,die);gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    const angle=loc('angle'),base=loc('center'),opacity=loc('opacity'),time=loc('t');
    return (t,b,list)=>{
      gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);sky(t,b);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(p);gl.uniform1f(time,t);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      attr.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,i*12);});
      for(const m of list){
        gl.uniform4f(base,m.x,m.y,m.size,.78-1.56*m.z);
        gl.uniform3f(angle,m.roll,m.pitch,m.yaw);gl.uniform1f(opacity,m.a);
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/6);
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  function fallback(t,b,list){
    ctx.fillStyle='#68320766';ctx.fillRect(0,0,w,h);
    for(const m of list){
      ctx.save();ctx.globalAlpha=m.a;ctx.translate(m.x,m.y);ctx.rotate(m.roll);
      ctx.scale(m.size,m.size*(.11+.89*abs(cos(m.yaw)*cos(m.pitch))));
      const g=ctx.createLinearGradient(-.81,-.78,.81,.74);
      ['#b8780d','#ffeab0','#d27811','#ffe9ab','#743404'].forEach((v,i)=>g.addColorStop(i/4,v));
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill();ctx.clip();
      ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.68*m.a;ctx.drawImage(die,-1,-1,2,2);ctx.restore();
    }
  }
  const coins=Array.from({length:w<680?92:174},(_,i)=>({
    side:i%2?1:-1,birth:r(.11,9.44),v:r(.19,.58),spin:r(2.5,6.3),phase:r(0,tau),
    z:r(.04,.81),X:r(.128,.491),R:r(.014,.064),floor:r(.898,1.042),arc:i%4===1||i%4===2
  }));
  for(const side of [-1,1])coins.push({hero:true,side,birth:r(.53,1.02),phase:r(0,tau),z:.96});
  const paint=gl?gpu():fallback;
  return (t,b)=>{
    const list=[];
    for(const m of coins){
      const u=t-m.birth,s=m.side,q=m.phase;
      if(u<0)continue;
      if(m.hero){
        const a=smooth(u/2.22),out=smooth((t-7.85-.32*s)/2.65);
        m.size=S*(.125+.013*sin(q+t));m.a=a*(1-out);
        m.x=b.x+w*s*((.313+.044*cos(t*.94+q))*a+.32*out);
        m.y=(b.y+b.height*.22)*(1-a)+h*(.463+.121*s+.079*sin(1.34*t+q))*a+h*.74*out;
        m.pitch=s*(.37+.52*sin(1.47*t+q)+5.9*(1-a)+6.8*out);m.yaw=.42*cos(1.33*t+q);
        m.roll=.33*sin(1.27*t+q)+2.33*(1-a);
      }else{
        if(u>4.51)continue;
        m.size=S*m.R*(.39+.92*m.z);
        const y0=m.arc?(b.y+b.height*.32)/h:-.14;
        const v0=m.arc?-.71*m.v-.29:.18,gravity=.48+.36*m.v;
        const impact=(Math.sqrt(v0*v0+4*gravity*(m.floor-y0))-v0)/(2*gravity);
        let elapsed=u-impact,speed=(v0+2*gravity*impact)*.44;
        m.y=h*(y0+v0*u+gravity*u*u);
        if(elapsed>0){
          for(let i=0;i<3&&elapsed>speed/gravity;i++){elapsed-=speed/gravity;speed*=.42;}
          m.y=h*(m.floor+min(0,elapsed*(gravity*elapsed-speed)));
        }
        const spread=m.arc?smooth(u/1.58):1;
        m.x=b.x+w*s*(m.X*spread+.082*sin(u*1.16+q)*spread);
        m.a=smooth(u/.32)*smooth((4.51-u)/1.01)*(.63+.43*m.z);
        m.a*=.13+.87*smooth((abs(m.x-b.x)/w-.056)/.144);
        m.roll=u*m.spin*.57+q;m.pitch=.73*cos(q+u);m.yaw=q+u*m.spin;
        if(u>impact){
          const settle=smooth((u-impact)/1.17),omega=q+impact*m.spin;
          m.yaw+=(PI*.419+tau*Math.ceil((omega-PI*.419)/tau)-m.yaw)*settle;
          m.roll-=(u-impact)*m.spin*.57*settle;m.pitch*=1-settle;
        }
      }
      if(m.a>.005)list.push(m);
    }
    list.sort((a,b)=>a.z-b.z);paint(t,b,list);
    ctx.globalCompositeOperation='lighter';
    for(const m of list){
      const a=m.a*(.5+.5*cos(3.67*t+m.phase))**19;
      if(a<.054)continue;
      const R=m.size*.83,x=m.x+.59*R,y=m.y-.85*R;
      const g=ctx.createRadialGradient(x,y,0,x,y,R);
      g.addColorStop(0,'#ffffef');g.addColorStop(.14,'#ffd0819b');g.addColorStop(1,'#efa71900');
      ctx.globalAlpha=a;ctx.fillStyle=g;ctx.fillRect(x-R,y-R,R*2,R*2);
      ctx.fillStyle='#fff3bd';ctx.fillRect(x-R*.66,y-.6,R*1.32,1.2);ctx.fillRect(x-.6,y-R*.48,1.2,R*.96);
    }
  };
});
