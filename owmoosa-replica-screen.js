// LI · 쌍생의 실험
'use strict';
ArmoryNature('replica',({w,h,gl,ctx,img,random:r,smooth,program,buffer,atmosphere,cardSampler})=>{
  const seed=r(0,41),size=Math.min(w*.59,h*.72),mobile=w<h*.83;
  const bath=gl&&atmosphere(`
    void main(){
      vec2 q=uv*view;
      vec2 p=(q-blade.xy)/blade.z;
      float ease=smoothstep(.4,3.3,time),late=smoothstep(9.,11.94,time);
      float clear=smoothstep(.115,.36,abs(p.x))+.2;
      float x=abs(uv.x-.5)-.305;
      float k=x*5.9;
      vec3 a=field(vec2(k*4.+seed,uv.y*3.+time*.27));
      vec3 b=field(vec2(k*9.+a.x,uv.y*6.+time*.29));
      float col=exp(-k*k*1.4);
      float vapor=.5+a.x*.49+b.x*.26+.21*field(uv*23.+b.y+time*.45).r;
      float ring=length(vec2(k,(uv.y-.48)*2.7));
      float roll=bell((ring-fract(time*.54)*1.9)*8.)*.44;
      float va=sin(uv.y*14.+a.y+time*2.);
      float ray=(.5+field(vec2(k*17.+seed,a.z+time*.24)).y);
      float pipe=abs(abs(k)-1.+a.y*.02);
      float line=bell(pipe*33.)*.41+bell(pipe*150.)+bell(pipe*9.)*.3;
      float beams=(1.1-uv.y)*(ray*ray+.33)*.44;
      float rise=smoothstep(.1,1.2,time-uv.y*1.6+a.y);
      vec3 scatter=vec3(.31,.89,.73)*(vapor*(.33+beams+roll)+.22)*col;
      vec3 c=vec3(.012,.043,.05)+(scatter+vec3(.6,.95,.88)*(line*(.22+ray*.45)+va*.035))*rise;
      float alpha=smoothstep(.0,1.3,time)*clamp(clear,.18,1.)*(.7+.16*ease)*(1.-late*.68);
      gl_FragColor=vec4(c*alpha,alpha);
    }`,seed);
  // Sweep the blade contours in the painting's coordinate system. The central
  // ridge, bevels and side walls have independent normals and depth.
  const sections=[
    [[7,595,597],[23,582,609],[53,557,634],[77,545,646],[89,562,629],[110,573,619],[121,570,622],[133,574,618],[250,566,625],[281,562,629],[322,539,651],[366,500,690],[389,493,697],[444,510,681],[525,521,671],[765,527,663],[1300,537,653],[1460,545,642],[1516,592,597]],
    [[292,594,596],[319,541,650],[333,509,679],[345,453,737],[360,427,762],[381,413,777],[398,404,785],[427,431,432]],
    [[356,123,124],[401,134,170],[457,148,207],[537,175,254],[644,214,307],[757,263,385],[883,320,442],[1027,384,484],[1177,451,529],[1310,506,545],[1400,545,547]]
  ];
  // Concave crossguard ends and the pair of flared auxiliary blades.
  sections[1].splice(6,2,[381,414,776],[386,409,781]);
  sections.push([[386,409,452],[397,404,440],[410,418,431],[427,430,431]]);
  for(const i of [2,3])sections.push(sections[i].map(([y,x,z])=>[y,1190-z,1190-x]));
  const shape=new Path2D(),verts=[];
  sections.forEach((rows,index)=>{
    const outline=rows.map(([y,x])=>[x,y]).concat(rows.slice().reverse().map(([y,,x])=>[x,y]));
    shape.moveTo(...outline[0]);
    for(const p of outline)shape.lineTo(...p);
    shape.closePath();
    const profile=[[-.001,-21,-1],[0,1,-.88],[.12,10,-.34],[.493,18,-.08],[.51,18,.12],[.88,10,.38],[1,1,.88],[1.001,-21,1]];
    const pt=(j,k)=>{
      const [y,l,z]=rows[j],[f,d,n]=profile[k];
      return [l+(z-l)*f,y,d*Math.min(1,(z-l)/46)+(index===1?18:0),n];
    };
    for(let j=1;j<rows.length;j++)for(let k=1;k<profile.length;k++){
      const a=pt(j-1,k-1),b=pt(j-1,k),c=pt(j,k-1),d=pt(j,k);
      verts.push(...a,...b,...c,...c,...b,...d);
    }
  });
  let draw,load;
  if(gl){
    load=cardSampler();
    const p=program(`
      attribute vec4 pos; uniform vec4 pose;uniform vec2 view;uniform float twist;
      varying vec3 v;
      void main(){
        vec3 q=pos.xyz-vec3(595.,758.,0.);
        float c=cos(twist),s=sin(twist),d=q.z*c-q.x*s;
        vec2 a=vec2(q.x*c+q.z*s,q.y);
        float m=cos(pose.w),n=sin(pose.w);
        vec2 px=pose.xy+mat2(m,n,-n,m)*a*pose.z*(1.+d*.00024);
        gl_Position=vec4(px/view*vec2(2.,-2.)+vec2(-1.,1.),-d*.001,1.);
        v=vec3(pos.xy,pos.w);
      }`,`
      precision highp float;varying vec3 v;uniform sampler2D photo;
      uniform float twist,t,amount;
      void main(){
        vec3 albedo=texture2D(photo,v.xy/vec2(1200.,1607.)).rgb;
        float grain=sin(v.y*.041+sin(v.x*.037+t*3.));
        float edge=amount-abs(v.y-359.)/1210.-abs(v.x-595.)*.00051+grain*.038;
        if(edge<0.)discard;
        float n=v.z+twist*.76;
        float beam=sin(v.y*.0051+t*2.7+v.x*.0009)+n*1.3;
        float glint=exp(-beam*beam*20.);
        float orb=distance(v.xy,vec2(595.,362.));
        float rim=pow(abs(v.z),6.);
        vec3 silver=albedo*(.87+.29*cos(n*3.)+.19*sin(t*2.+v.y*.006));
        silver+=vec3(.51,1.,.91)*(glint*(.095+.65*albedo.r)+rim*.21);
        silver=mix(silver,vec3(.045,.062,.071)+vec3(.23,.37,.32)*(glint+.28+.3*grain),smoothstep(.88,1.,abs(v.z)));
        silver+=vec3(.38,1.,.86)*(exp(-edge*19.)*2.7+exp(-abs(orb-48.)*.17)*(.68+.23*sin(t*4.)));
        gl_FragColor=vec4(silver,1.);
      }`);
    if(!p)throw Error('Replica geometry');
    const loc=name=>gl.getUniformLocation(p,name),a=gl.getAttribLocation(p,'pos'),buf=buffer();
    const pose=loc('pose'),twist=loc('twist'),clock=loc('t'),amt=loc('amount');
    gl.useProgram(p);gl.uniform1i(loc('photo'),1);gl.uniform2f(loc('view'),w,h);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    draw=(x,y,z,angle,turn,t,amount)=>{
      gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,0,0);
      gl.uniform4f(pose,x,y,z,angle);gl.uniform1f(twist,turn);
      gl.uniform1f(clock,t);gl.uniform1f(amt,amount);gl.drawArrays(gl.TRIANGLES,0,verts.length/4);
      gl.disableVertexAttribArray(a);
    };
  }
  const halo=document.createElement('canvas');halo.height=halo.width=128;
  const hc=halo.getContext('2d'),g=hc.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#eeffff');g.addColorStop(.1,'#74ffdeaa');g.addColorStop(.39,'#4fffcf50');g.addColorStop(1,'#27ecdf00');
  hc.fillStyle=g;hc.fillRect(0,0,128,128);
  const flare=(x,y,z,a,s=1)=>{ctx.globalAlpha=a;ctx.drawImage(halo,x-z,y-z*s,z*2,z*s*2);};
  const links=Array.from({length:54},()=>[r(-.38,.39),r(-.3,.3),r(-.23,.23),r(0,6),r(.1,.68)]);
  const spores=Array.from({length:mobile?90:186},()=>[r(0,w),r(0,1),r(12,85),r(0,6),r(.6,3.5)]);
  return (t,b)=>{
    const s=smooth((t-.42)/2.94)*(1-smooth((t-9.21)/2.75)),life=smooth(t/.63)*smooth((12-t)/1.92);
    const by=b.y+.225*b.height;
    if(gl){gl.disable(gl.DEPTH_TEST);load();bath(t,b);gl.enable(gl.DEPTH_TEST);}
    else{ctx.fillStyle='rgba(0,30,27,.52)';ctx.fillRect(0,0,w,h);}
    ctx.globalCompositeOperation='lighter';
    flare(b.x,by,size*.17,(.56+.27*Math.sin(t*5))*life);
    for(const dir of [-1,1]){
      const u=t+seed+dir*.68,angle=-dir*s*(.114+.113*Math.sin(u*1.72));
      const turn=dir*(.72*Math.sin(5.54*s)+.3*Math.cos(u*1.59))*s;
      const x=b.x+(.5*w-b.x+dir*w*(.305+.018*Math.sin(u*1.58)))*s;
      const y=by+396*b.height/1607+(h*(.49+.039*Math.sin(u*2.42))-by-396*b.height/1607)*s;
      const z=(b.height/1607*(1-s)+size/1509*s),orby=y-396*z*Math.cos(angle),orbx=x+396*z*Math.sin(angle);
      const amount=1.41*smooth((t-.17)/3.72)*smooth((11.84-t)/2.18);
      if(gl)draw(x,y,z,angle,turn,u,amount);
      else if(img.naturalWidth){
        ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
        ctx.translate(x,y);ctx.rotate(angle);ctx.scale(z*Math.cos(turn),z);ctx.translate(-595,-758);
        ctx.clip(shape);ctx.beginPath();ctx.rect(0,360-amount*1130,1200,amount*2260);ctx.clip();
        ctx.drawImage(img,0,0,1200,1607);ctx.restore();
      }
      ctx.strokeStyle='#92ffe0';
      for(const [off,a,c,phase,strength] of links){
        const v=u*1.61+phase,reach=Math.sin(v)*.061;
        const ax=b.x+dir*b.height*.016,ay=by+b.height*(.27+off*.51);
        const ex=x-Math.sin(angle)*off*size,ey=y+off*size;
        const dx=ex-ax;
        const y1=ay+(a+reach)*size,y2=ey+(c-reach)*size;
        ctx.globalAlpha=strength*s*.54;ctx.lineWidth=.35+strength;
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.bezierCurveTo(ax+dx*.48,y1,ex-dx*.21,y2,ex,ey);ctx.stroke();
        const f=(u*.46+phase)%1,j=1-f;
        const px=ax+dx*(1.44*f*j*j+2.37*j*f*f+f*f*f),py=ay*j*j*j+3*f*j*(y1*j+y2*f)+ey*f*f*f;
        flare(px,py,3+strength*7,s*strength);
      }
      flare(orbx,orby,size*.175,life*(.31+.21*Math.sin(u*3.4)));
      flare(orbx,orby,size*.29,life*(.28+.16*Math.cos(u*4.4)),.035);
      flare(x-744*z*Math.sin(angle),y+744*z*Math.cos(angle),size*.111,s*s*.82);
    }
    for(const [x,y,speed,a,z] of spores){
      const px=x+Math.sin(t*1.7+a)*24,py=((y-t*speed/h)%1+1)%1*h;
      ctx.globalAlpha=life*(.3+.15*Math.cos(a+t))*Math.min(1,.25+Math.abs(px-b.x)/b.width);
      ctx.lineWidth=z*.38;ctx.beginPath();ctx.arc(px,py,z*1.7,0,6.283);ctx.stroke();
      flare(px-z*.88,py-z,z*1.74,life*.79);
    }
  };
});
