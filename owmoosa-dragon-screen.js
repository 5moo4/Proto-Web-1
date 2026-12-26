// XL · 흑룡의 역린
'use strict';
ArmoryNature('dragon',({w,h,gl,ctx,random,smooth,program,buffer,quad,noise})=>{
  const {cos,sin,hypot,min,max,PI}=Math;
  const S=min(w,h),phone=w<h*.89,seed=random(1,81),sign=Math.random()<.5?-1:1;
  const tau=2*PI,phase=random(0,tau),size=min(w*(phone?.272:.228),h*.286);
  const level=random(.289,.332),angle=random(.081,.18),rake=random(.31,.522);
  const second=random(6.87,7.68),breaths=[random(2.98,3.41),second];
  const sparks=Array.from({length:phone?182:315},()=>({
    x:random(0,1),speed:random(.51,1.65),delay:random(-1,7.7),phase:random(0,tau),
    life:random(2.51,6.29),size:S*random(.00041,.00275),spread:random(-.23,.26)
  }));
  const flat=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
  const fire=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D wind;
    uniform vec2 view,mouth,target;
    uniform float t,seed,breath,head;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(wind,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    vec3 smoke(vec2 p){
      vec3 a=n(p);
      vec3 b=n(p*2.16+a.rg*2.22+t*.34);
      vec3 c=n(p*4.33+b.rb*1.71+a.gb);
      vec3 d=n(p*9.46+c.rg*1.59+a.rg*3.-.72*t);
      vec3 e=n(p*18.92+d.rg*1.39+c.rg*2.);
      return a+.61*b+.42*c+.28*d+.17*e;
    }
    vec3 heat(float r){
      return vec3(1.07,.126,.003)*r+vec3(.91,.52,.045)*r*r+vec3(.16,.263,.5)*r*r*r;
    }
    void main(){
      float S=min(view.x,view.y);
      vec2 px=uv*view;
      vec2 q=(px-mouth)/S;
      vec2 dir=normalize(target-mouth);
      float x=dot(q,dir),y=dot(q,vec2(-dir.y,dir.x));
      float extent=length(target-mouth)/S;
      float edge=smoothstep(.05,.41,abs(uv.x-.5));
      vec2 p=px/S*vec2(5.63,3.7)+vec2(seed,.62*t);
      vec3 veil=smoke(p+vec2(.33*sin(t*.48),0.));
      float soot=smoothstep(-.52,.74,veil.g);
      float ash=uv.y+.165*veil.x-.93+.127*breath;
      float wake=smoothstep(.06,2.22,t)*smoothstep(-.24,.31,ash);
      float blaze=wake*(.21+soot)*smoothstep(-.041,.26,ash)*edge;
      vec3 col=vec3(.151,.072,.058)*soot*edge+heat(blaze);
      float alpha=(.31+.39*soot)*edge;
      if(breath>.001){
        // Jet coordinates follow the lower jaw. Eddies convect away from
        // the throat, breaking up and lifting as the plume loses velocity.
        float plume=max(0.,x);
        float r=.031+plume*.34;
        vec2 f=vec2(x*9.4-8.93*t,y*14.7+seed);
        vec3 drift=n(f*.57+.14*t);
        vec3 curl=smoke(f+drift.xy*.84);
        float front=smoothstep(-.18,.12,head*1.23-x+.086*curl.y);
        float gate=smoothstep(-.089,.004,x)*front;
        float reach=1.-smoothstep(extent-.018,extent+.57,plume-.11*curl.x);
        float d=abs(y/r+.54*curl.z+.61*plume*plume);
        float vapor=exp(-d*d*.48)*gate;
        float white=clamp(1.11-.81*d-.92*plume+.79*curl.r+.54*curl.g,0.,1.44);
        float strength=gate*reach*breath;
        float center=1.-.73*exp(-pow(abs(uv.x-.5)*15.,2.));
        col+=(heat(white)+vec3(.67,.09,.012)*vapor)*strength*center;
        col+=vec3(.34,.081,.012)*vapor*breath*.43;
        alpha+=(1.-alpha)*vapor*breath*.61*center;
      }
      gl_FragColor=vec4(col,alpha);
    }`;
  const vertex=`
    attribute vec3 local,normal;
    attribute vec4 info;
    uniform vec2 view,center,spin,yaw,gape;
    uniform float size,side;
    varying vec3 P,N,Q;
    varying vec4 M;
    vec2 turn(vec2 p,vec2 a){return vec2(p.x*a.x-p.y*a.y,p.x*a.y+p.y*a.x);}
    vec3 pose(vec3 p){
      p.xz=turn(p.xz,yaw);
      p.xy=turn(p.xy,spin);
      p.x*=side;
      return p;
    }
    void main(){
      vec3 q=local;
      vec3 n=normal;
      if(info.y>.5){
        vec2 pivot=vec2(-.056,.094);
        q.xy=turn(q.xy-pivot,gape)+pivot;
        n.xy=turn(n.xy,gape);
      }
      Q=q;M=info;N=pose(n);
      P=pose(q);
      gl_Position=vec4((center+P.xy*size)/view*vec2(2.,-2.)+vec2(-1.,1.),-P.z*.32,1.);
    }`;
  const scales=`
    precision highp float;
    varying vec3 P,N,Q;
    varying vec4 M;
    uniform sampler2D wind;
    uniform float seed,side,t,anger;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(wind,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    void main(){
      vec2 q=Q.xy+vec2(-.386,.593)*Q.z+seed;
      vec3 a=n(q*7.71),b=n(q*21.1+a.rb*.57);
      vec3 c=n(q*57.47+b.rg*.86),d=n(q*188.+c.xz*.73);
      vec3 stone=a+.74*b+.56*c+.37*d;
      float scar=1.-smoothstep(.014,.087,abs(b.g+.257*c.g+.129*d.g));
      float enamel=step(1.5,M.x)*(1.-step(2.5,M.x));
      float horn=step(.5,M.x)*(1.-step(1.5,M.x));
      float fracture=scar*smoothstep(.089,.46,a.g);
      float plates=step(5.5,M.x);
      float scale=fract((Q.x+.037*b.x)*9.2+abs(fract(Q.y*6.88)-.5));
      float groove=(1.-smoothstep(.0,.092,scale))*(1.-plates);
      float sheen=smoothstep(.074,.72,stone.b);
      vec3 norm=normalize(N+(.163*b+.27*c+.278*d)*(.61+.41*scar));
      vec3 V=vec3(0.,0.,1.);
      vec3 L=normalize(vec3(-side*.51,-.84,.37));
      vec3 G=normalize(vec3(.94*side,.317,.073)-P);
      float rim=pow(1.-clamp(dot(norm,V),0.,1.),3.);
      float moon=max(0.,dot(norm,L));
      float lava=max(0.,dot(norm,G));
      float white=pow(max(0.,dot(normalize(V+L),norm)),39.);
      float spark=pow(max(0.,dot(normalize(V+G),norm)),24.);
      float ridges=.75+.25*sin(108.*M.w+1.5*c.r);
      float ao=clamp(M.z*(.92+.23*stone.r-.54*fracture-.47*groove),.08,1.36);
      vec3 skin=mix(vec3(.073,.066,.069),vec3(.289,.242,.228),.31+.51*sheen);
      skin=mix(skin,vec3(.207,.171,.144)*ridges,horn);
      skin=mix(skin,vec3(.728,.597,.381)*(.48+.51*M.w),enamel);
      vec3 col=skin*(vec3(.112,.133,.166)+vec3(1.13,1.2,1.39)*moon);
      col+=vec3(.47,.56,.69)*(rim*(.17+.71*moon)+white*.78);
      col+=vec3(1.,.242,.057)*(.21+.95*anger)*(spark+.83*lava)*(.45+.61*max(0.,Q.x));
      col*=ao;
      col+=vec3(.97,.052,.003)*fracture*(.047+.58*anger)*smoothstep(-.19,.28,stone.x);
      if(M.x>2.5&&M.x<3.5)col=vec3(.18,.012,.009)*(.45+.73*stone.r)
        +vec3(.64,.092,.012)*anger*M.z*(.49+.57*lava+.27*stone.g);
      if(M.x>3.5&&M.x<4.5){
        float pupil=1.-smoothstep(.005,.019,abs(Q.x-.259-.21*Q.y));
        col=vec3(1.96,.711,.089)*(1.-.96*pupil)*(.91+.27*anger)+white;
      }
      if(M.x>4.5&&M.x<5.5)col=vec3(.026,.009,.009)+vec3(.68,.058,.003)*anger*M.z;
      float fade=smoothstep(-2.27,-.32,Q.x);
      col=mix(vec3(.023,.017,.028),col,.16+.84*fade);
      gl_FragColor=vec4(col,1.);
    }`;
  const mesh=[],triangles=[],parts=[];
  const unit=([x,y,z])=>{const length=hypot(x,y,z)||1;return [x/length,y/length,z/length];};
  const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  // Loft sculpted elliptical sections along the brow, snout, neck and
  // individual keratin blades. Recompute smooth normals after ridging.
  function loft(path,kind=0,jaw=0,ambient=1,steps=18){
    const start=mesh.length/10,ring=[],count=path.length;
    for(let j=0;j<count;j++){
      const [x,y,z,r,s]=path[j];
      const axis=unit(diff(path[min(j+1,count-1)],path[max(j-1,0)]));
      const A=unit(cross([0,0,1],axis)),B=cross(axis,A);
      for(let i=0;i<steps;i++){
        const f=i*tau/steps;
        const ridge=1+(kind===6?.135:.036)*cos(f*4)+.036*cos(f*7+.21*j);
        const U=r*cos(f)*ridge,V=s*sin(f)*ridge;
        ring.push([x+U*A[0]+V*B[0],y+U*A[1]+V*B[1],z+U*A[2]+V*B[2]]);
      }
    }
    for(let j=0;j<count;j++)for(let i=0;i<steps;i++){
      const at=j*steps+i,l=j*steps+(i+steps-1)%steps,r=j*steps+(i+1)%steps;
      const v=diff(ring[min(j+1,count-1)*steps+i],ring[max(j-1,0)*steps+i]);
      const n=unit(cross(diff(ring[r],ring[l]),v));
      const k=j/(count-1);
      mesh.push(...ring[at],...n,kind,jaw,ambient*(.67+.34*sin(PI*k)),k);
      if(j>0)triangles.push(start+at,start+r,start+r-steps,start+at,start+r-steps,start+at-steps);
    }
    if(!gl)parts.push({start,steps,count,jaw,kind});
  }
  loft([[-2.31,.13,-.58,.51,.68],[-1.53,.42,-.56,.55,.563],[-.92,.36,-.462,.444,.478],
    [-.66,.148,-.254,.348,.441],[-.39,-.079,-.168,.351,.412],[-.17,-.142,-.06,.294,.33]],0,0,.81,32);
  loft([[-.74,-.127,-.048,.037,.07],[-.48,-.15,-.036,.294,.363],[-.242,-.162,0,.383,.477],
    [.012,-.129,0,.394,.475],[.213,-.097,0,.313,.399],[.41,-.029,0,.234,.316],
    [.575,-.011,0,.182,.224],[.814,.028,0,.143,.182],[.937,.075,0,.14,.179],
    [1.044,.128,0,.091,.124],[1.077,.231,0,.004,.009]],0,0,.97,32);
  loft([[-.218,.091,0,.122,.271],[.013,.184,0,.141,.333],[.261,.237,0,.114,.294],
    [.592,.243,0,.081,.194],[.792,.244,0,.074,.147],[.965,.216,0,.079,.134],
    [1.017,.188,0,.014,.028]],0,1,.86,28);
  loft([[.012,.126,0,.087,.296],[.372,.165,0,.036,.227],[.738,.183,0,.044,.163],[.957,.191,0,.016,.12]],3);
  loft([[0,.14,0,.091,.28],[.31,.177,0,.069,.256],[.686,.183,0,.069,.154],[.929,.177,0,.049,.065]],3,1,.89);
  for(const side of [-1,1]){
    const shape=(path,...rest)=>loft(path.map(([x,y,z,r,s])=>[x,y,z*side,r,s]),...rest);
    // Recessed eye, curved orbital ridge, nostril and barbed cheek guard.
    shape([[.101,-.096,.412,.012,.021],[.19,-.062,.413,.086,.068],[.301,-.018,.39,.073,.064],
      [.406,.009,.35,.011,.016]],5,0,.1);
    shape([[.145,-.097,.463,.001,.003],[.215,-.048,.47,.035,.028],[.288,-.022,.446,.051,.042],
      [.354,-.009,.414,.009,.008]],4);
    shape([[.43,-.016,.303,.018,.041],[.319,-.091,.409,.066,.076],
      [.177,-.165,.437,.083,.091],[-.029,-.274,.448,.083,.109],[-.327,-.467,.592,.003,.008]],6,0,1.12);
    shape([[.381,.037,.322,.012,.041],[.218,.013,.427,.04,.054],
      [.031,-.028,.447,.068,.075],[-.217,-.138,.534,.007,.012]],6);
    shape([[.956,.083,.156,.007,.013],[.894,.03,.177,.042,.032],[.828,.014,.163,.008,.011]],5,0,.45);
    shape([[.96,.057,.145,.024,.025],[.884,-.008,.16,.04,.044],[.713,-.065,.193,.002,.008]],6);
    shape([[.213,-.24,.29,.092,.117],[-.089,-.341,.343,.177,.17],
      [-.368,-.444,.412,.148,.131],[-.606,-.598,.46,.092,.089],
      [-.728,-.738,.511,.053,.059],[-.737,-.987,.53,.002,.002]],1,0,1.13,23);
    shape([[.109,-.196,.359,.09,.109],[-.157,-.337,.429,.133,.131],[-.324,-.453,.44,.004,.01]],6);
    shape([[.039,-.045,.38,.094,.11],[-.185,-.11,.497,.101,.112],
      [-.427,-.161,.61,.089,.084],[-.713,-.295,.748,.009,.009]],1);
    for(let i=0;i<4;i++){
      const x=.24-.047*i,y=.087+.062*i;
      shape([[x,y,.33,.048,.05],[x-.144,y-.021,.391,.101,.096],
        [x-.348,y-.049,.422,.09,.072],[x-.467,y-.036,.451,.071,.052],
        [x-.708+.072*i,y-.141+.081*i,.613,.002,.002]],6,i>2?1:0);
    }
    for(let i=0;i<10;i++){
      const x=.322+i*.069+random(-.012,.012),y=.103+x*.045,z=.273-.171*x;
      const length=i===8?.203:i===2?.126:random(.071,.122);
      const r=.028+(i===8?.014:0);
      shape([[x,y-.084,z,r,r],[x+.005,y+.027,z,r*.93,r*.94],[x-.014,y+length*.76,z,.012,.016],
        [x-.041,y+length,z-.014,.001,.002]],2,0,.88,11);
      shape([[x-.029,.224,z-.012,r,r],[x-.024,.173,z-.014,r*.8,r*.86],
        [x-.061,.173-.73*length,z-.023,.001,.003]],2,1,.79,11);
    }
    for(let i=0;i<8;i++){
      const x=.017-i*.151,y=-.222+.48*smooth(i/6),z=.416-i*.077;
      for(let j=0;j<4;j++){
        const Y=y+j*.144;
        shape([[x,Y,z,.009,.017],[x-.114,Y-.018,z+.047,.091,.076],
          [x-.19,Y-.022,z+.082,.104,.064],[x-.366,Y-.071+j*.026,z+.152,.003,.002]],6,0,.94,12);
      }
    }
  }
  for(let j=0;j<12;j++){
    const x=.82-.184*j,y=-.087-.31*smooth(j/4)+.45*smooth((j-5)/5);
    const r=.033+.115*sin(PI*j/12),height=r*(j===4?3.47:2.59);
    loft([[x+.043,y+.074,0,r,r],[x-.046,y-.021,0,r*.81,r*.87],
      [x-.118,y-height*.44,0,r*.61,r*.43],[x-.194,y-height,0,.001,.002]],6);
  }
  function renderer(){
    const sky=program(flat,fire),head=program(vertex,scales);
    if(!sky||!head)throw new Error('Dragon shader unavailable');
    gl.activeTexture(gl.TEXTURE0);noise();
    const uniforms=p=>{
      const vars={};
      gl.useProgram(p);
      for(const name of ['view','center','spin','yaw','gape','target','mouth','side','t','seed','anger','breath','head','size']){
        vars[name]=gl.getUniformLocation(p,name);
      }
      gl.uniform2f(vars.view,w,h);gl.uniform1f(vars.seed,seed);
      return vars;
    };
    const a=uniforms(sky),b=uniforms(head);
    gl.uniform1f(b.side,sign);
    const vb=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW);
    const slots=['local','normal','info'].map(key=>gl.getAttribLocation(head,key));
    return (t,X,Y,s,yaw,spin,jaw,mx,my,bx,by,anger,breath,reach)=>{
      gl.disable(gl.DEPTH_TEST);gl.useProgram(sky);
      gl.uniform1f(a.t,t);gl.uniform1f(a.breath,breath);gl.uniform1f(a.head,reach);
      gl.uniform2f(a.mouth,mx,my);gl.uniform2f(a.target,bx,by);quad(sky);
      gl.enable(gl.DEPTH_TEST);gl.useProgram(head);
      gl.uniform1f(b.size,s);gl.uniform1f(b.anger,anger);gl.uniform2f(b.center,X,Y);
      gl.uniform2f(b.spin,cos(spin),sin(spin));gl.uniform2f(b.yaw,cos(yaw),sin(yaw));
      gl.uniform2f(b.gape,cos(jaw),sin(jaw));
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
      slots.forEach((slot,i)=>{
        gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,i===2?4:3,gl.FLOAT,false,40,i*12);
      });
      gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0);
      for(const slot of slots)gl.disableVertexAttribArray(slot);
      gl.disable(gl.DEPTH_TEST);
    };
  }
  const draw=gl?renderer():null;
  const img=document.createElement('canvas');img.width=img.height=80;
  const star=img.getContext('2d'),g=star.createRadialGradient(40,40,0,40,40,40);
  g.addColorStop(0,'#fffddb');g.addColorStop(.103,'#ffac28dc');g.addColorStop(.36,'#eb41079f');
  g.addColorStop(1,'#f31b0500');star.fillStyle=g;star.fillRect(0,0,80,80);
  const light=(x,y,r,a,ry=r)=>{
    if(a<.001)return;
    ctx.globalAlpha=min(1,a);ctx.drawImage(img,x-r,y-ry,2*r,2*ry);
  };
  return(t,b)=>{
    const enter=smooth((t-.23)/2.14)*smooth((11.91-t)/1.83);
    const age=t-(t>second-1.49?second:breaths[0]);
    const anger=smooth((age+1.09)/1.29)*smooth((3.19-age)/.86);
    const breath=smooth(age/.49)*smooth((2.71-age)/.65);
    const reach=smooth(age/1.24);
    const jaw=.065+.37*anger+.094*breath+.034*sin(t*4.7);
    const a=t*1.53+phase;
    const yaw=rake+.102*cos(.84*a);
    const spin=angle+.041*sin(a)+.064*anger-.07*breath;
    const s=size*(.87+.13*enter+.032*sin(a));
    const X=w*(.5-(phone?.345:.324)*sign)+sign*s*(.024*sin(a)+.032*anger)-(1-enter)*(w*.208+s*1.31)*sign;
    const Y=h*level+s*(.04*cos(a*1.37)-.071*anger+.237*(1-enter));
    function project(x,y,z){
      const u=x*cos(yaw)-z*sin(yaw);
      return [X+sign*s*(u*cos(spin)-y*sin(spin)),Y+s*(y*cos(spin)+u*sin(spin))];
    }
    const [mx,my]=project(.798,.18+.384*jaw,0),tx=b.x,ty=b.y+b.height*(.534+.144*sin(a*.943));
    if(draw)draw(t,X,Y,s,yaw,spin,jaw,mx,my,tx,ty,anger,breath,reach);
    else{
      const bg=ctx.createLinearGradient(0,0,0,h);
      bg.addColorStop(0,'#1e0f1146');bg.addColorStop(.55,'#0b080805');bg.addColorStop(1,'#fc490345');
      ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(let j=0;j<53;j++){
        const u=j/34,yr=sin(8*u-4*t)*.04*u*S;
        light(mx+(tx-mx)*u,my+(ty-my)*u+yr,S*(.039+.133*u),.203*breath*smooth((reach*1.7-u)*4));
      }
      ctx.restore();
      // Project the same sculpted sections for the Canvas fallback.
      parts.sort((a,b)=>mesh[a.start*10+2]-mesh[b.start*10+2]);
      for(const {start,count,steps,kind,jaw:lower} of parts){
        const colors=['#211f26','#615146','#bca886','#c63701','#ffca5c','#080706','#433938'];
        ctx.beginPath();
        for(let i=0;i<count*2;i++){
          const k=i<count?i:count*2-i-1,j=10*(start+steps*k+(i<count?0:steps/2|0));
          let [x,y,z]=[mesh[j],mesh[j+1],mesh[j+2]];
          if(lower){
            const u=x+.056,v=y-.094;
            x=u*cos(jaw)-v*sin(jaw)-.056;y=u*sin(jaw)+v*cos(jaw)+.094;
          }
          ctx.lineTo(...project(x,y,z));
        }
        ctx.closePath();ctx.fillStyle=colors[kind];ctx.fill();ctx.strokeStyle='#917d625a';ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='lighter';
    const [ex,ey]=project(.255,-.033,.469);
    light(ex,ey,s*.221,.54+.22*anger);light(ex,ey,s*.574,.53,s*.009);
    light(mx,my,s*.53,anger*.64);light(mx,my,s*.72,breath*.48);
    for(let i=0;i<sparks.length;i++){
      const p=sparks[i];
      if(i%3===0){
        const u=(p.x+t*p.speed*.63)%1;
        const x=mx+(tx-mx)*u*1.62,y=my+(ty-my)*u*1.62+S*(u*p.spread+.037*sin(p.phase+t*2.71));
        light(x,y,p.size*3.2,breath*sin(PI*u)*smooth(4*(reach-u)),p.size);
      }else{
        const u=(t-p.delay)/p.life;if(u<=0||u>=1)continue;
        const x=p.x*w+.113*S*sin(p.speed*t+p.phase),y=h*(1.12-1.24*u);
        light(x,y,p.size*2.31,sin(PI*u)*(.72+.27*cos(p.phase+t*7)),p.size*4.32);
      }
    }
    const H=b.height;
    for(let i=0;i<17;i++){
      const u=i/17;
      light(b.x,b.y+H*(.278+.634*u),H*.058,anger*(.36+.39*cos(u*17.-t*5.7)));
    }
    for(const side of [-1,1])light(b.x+side*H*.015,b.y+H*.221,H*.036,.7+.26*anger);
  };
});
