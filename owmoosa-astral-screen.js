// XXIII · 별을 잇는 밤
'use strict';
ArmoryNature('astral',({w,h,ctx,gl,atmosphere,smooth,random:r})=>{
  const {abs,min,max,sin,cos,PI,pow,exp}=Math,tau=2*PI,S=min(w,h);
  const seed=r(.3,60),side=sin(seed)<0?-1:1,mobile=w<650;
  const sky=gl&&atmosphere(`
    // A narrow sheet of interstellar gas, broken by crossing dust lanes.
    float stars(vec2 coord,float scale){
      vec2 p=coord*scale;
      vec3 s=texture2D(lattice,(floor(p)+.5)/256.).rgb;
      vec2 d=fract(p)-(.18+.64*s.xy);
      return smoothstep(.68,1.,s.z)*exp(-dot(d,d)*74.);
    }
    vec3 gas(vec2 p){
      vec3 c=vec3(.0);
      mat2 basis=mat2(1.66,-1.27,1.27,1.66);
      float strength=.63;
      for(int i=0;i<7;i++){
        c+=strength*field(p);
        p=basis*p+7.2;
        strength*=.59;
      }
      return c;
    }
    void main(){
      float hand=sign(sin(seed));
      float s=min(view.x,view.y);
      vec2 d=(uv*view-blade.xy)/blade.z-vec2(0.,.217);
      vec2 p=(uv-.5)*view/s;
      p.x*=hand;
      float t=time;
      float radius=length(d);
      vec2 q=mat2(.869,.495,-.495,.869)*p;
      q.y+=.024*sin(t*.45)+.019*t-.041;
      vec2 move=vec2(seed-.017*t,seed*.81);
      vec3 a=gas(q*3.4+move);
      vec3 b=gas(q*8.3+move*2.1+1.94*a.yz);
      float arc=q.y+.081*sin(4.*q.x+seed)+.057*q.x*q.x;
      float y=arc+.127*a.x+.051*b.z;
      float lane=bell(6.*y);
      float clouds=bell(2.15*y);
      float dust=smoothstep(.06,.58,.36+.72*a.z+.58*b.y);
      float fissure=bell((y+.029+.13*b.x)*24.);
      float dense=max(.0,(.39+a.y+.68*b.z));
      float birth=smoothstep(-.34,1.22,t-.8*radius-.64*a.z);
      float shine=smoothstep(.12,2.26,t-.65*abs(q.x)+.96*b.x);
      vec3 spectrum=mix(vec3(.19,.45,1.),vec3(.69,.24,.91),smoothstep(-.21,.42,a.x+q.y));
      vec3 col=vec3(.009,.018,.068)+.073*spectrum*clouds;
      col+=spectrum*(.18+.88*dense)*(.24*clouds+.68*lane)*shine;
      col+=vec3(1.,.69,.42)*pow(max(.0,lane*(.78+a.y+.42*b.z)),3.)*.63*shine;
      col*=1.-min(.91,.43*dust*lane+.88*dust*fissure);
      float speck=stars(q*1.6+move,174.)+.53*stars(q*1.12+move,349.);
      col+=vec3(.71,.77,1.)*speck*(.17+1.57*lane*dense)*shine;
      float alpha=.68+.24*clouds;
      // Moving gas giant. Trace the annulus separately, retaining its
      // occlusion of the planet and the planet's shadow on the far ring.
      float small=1.-smoothstep(.6,1.,view.x/view.y);
      float rad=mix(.151,.142,small);
      vec2 anchor=vec2(.291*view.x/s+.047*(1.-smoothstep(.0,4.4,t)),
                    mix(-.213,-.279*view.y/s,small)+.024*sin(seed+.42*t));
      vec2 P=(p-anchor)/rad;
      P=mat2(.94,.341,-.341,.94)*P;
      float disk=length(P),tilt=.225+.059*sin(.27*t+seed);
      float forming=smoothstep(.62,2.64,t+.47*P.y+.38*a.x);
      float ring=length(vec2(P.x,P.y/tilt));
      vec3 L=normalize(vec3(-.825,-.36,-.31+.2*sin(.6*t)));
      if(disk<1.42){
        vec3 N=vec3(P,sqrt(max(.0,1.-disk*disk)));
        float light=dot(N,L);
        float rim=max(.0,1.-N.z);
        vec2 rot=vec2(atan(N.z,P.x+.00001)+t*.097,P.y);
        float wav=field(rot*vec2(7.,13.)+seed).g;
        float bands=field(vec2(rot.x*1.15,P.y*39.+wav*.86)).x;
        float gold=.52+.33*cos(P.y*16.+wav)+.26*bands;
        vec3 rock=mix(vec3(.22,.37,.95),vec3(1.,.85,.68),gold);
        rock*=.79+.54*bands+.2*wav+.25*field(rot*145.).b;
        vec3 face=vec3(.014,.017,.067)+rock*(.038+.9*max(0.,light));
        face+=vec3(.23,.57,1.)*rim*rim*(.11+max(.0,light));
        face*=1.-.48*smoothstep(.0,.06,P.y-.225*N.z)*(1.-smoothstep(.07,.22,P.y-.225*N.z));
        float coverage=(1.-smoothstep(.989,1.,disk))*forming;
        col=mix(col,face,coverage);
        alpha=mix(alpha,1.,coverage);
        col+=forming*vec3(.38,.6,1.)*max(.0,light+.23)*
          (.97*bell((disk-.992)*67.)+.28*bell((disk-1.)*9.));
      }
      if(ring>1.16&&ring<1.94&&(disk>=1.||P.y>0.)){
        float grains=field(vec2(16.,ring*89.)).x;
        float rings=.55+.38*grains+.13*sin(ring*215.);
        rings*=smoothstep(1.16,1.38,ring)*(1.-smoothstep(1.74,1.94,ring));
        rings*=1.-.94*bell((ring-1.627)*63.);
        vec3 ray=vec3(P,P.y/tilt);
        float occlusion=length(ray-L*min(.0,dot(ray,L)));
        rings*=.14+.86*smoothstep(.94,1.16,occlusion);
        col=mix(col,vec3(1.,.83,.71)*(.84+grains*.48)+vec3(.0,.04,.21),forming*rings);
        alpha=min(1.,alpha+forming*rings);
      }
      float clearSword=smoothstep(.025,.34,abs(d.x)+max(.0,abs(d.y-.24)-.38));
      float cover=birth*(.1+.9*clearSword);
      float beam=bell(43.*d.x)*smoothstep(-.12,.04,d.y)*(1.-smoothstep(.49,.67,d.y));
      col+=vec3(.34,.53,.97)*beam*(.24+.17*sin(d.y*19.-t*5.));
      gl_FragColor=vec4(col*cover,alpha*cover);
    }`,seed);
  // An atlas of small diffraction patterns keeps the distant stars pin-sharp.
  function starTexture(colour){
    const c=document.createElement('canvas');c.width=c.height=128;
    const p=c.getContext('2d'),g=p.createRadialGradient(64,64,0,64,64,64);
    for(const [d,a] of [[0,'#fff'],[.03,'#fff'],[.064,colour+'fb'],[.13,colour+'61'],[.29,colour+'26'],[.55,colour+'0f'],[1,colour+'00']])g.addColorStop(d,a);
    p.fillStyle=g;p.fillRect(0,0,128,128);
    return c;
  }
  const atlas=['#8baeff','#ffe2b5','#e6e6ff','#bbaaff'].map(starTexture);
  function point(x,y,radius,light,k=0,flare=0){
    if(light<.002||radius<.13)return;
    ctx.globalAlpha=min(1,light);
    const img=atlas[k];
    ctx.drawImage(img,x-radius,y-radius,2*radius,2*radius);
    if(flare>0){
      ctx.globalAlpha=min(1,light*.74);
      ctx.drawImage(img,x-radius*flare,y-2,radius*flare*2,4);
      ctx.drawImage(img,x-2,y-radius*flare*.82,4,radius*flare*1.64);
    }
  }
  const dust=Array.from({length:mobile?970:2080},(_,i)=>({
    x:r(-.71,.71)*w,y:r(-.7,.7)*h,z:r(.4,2.9),phase:r(.0,tau),size:i%26?r(.43,1.53):r(2.,7.4),type:i%4
  }));
  // Familiar silhouettes of Cassiopeia, the Dipper, Cygnus, and Orion.
  const figures=[
    [[[0,.12],[.22,.8],[.52,.31],[.76,.76],[1,.19]],[[0,1],[1,2],[2,3],[3,4]]],
    [[[0,.19],[.22,.08],[.39,.15],[.56,.4],[.93,.32],[1,.85],[.67,.94]],[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,3]]],
    [[[0,.9],[.35,.57],[.57,.39],[.97,.02],[.33,.04],[.78,.82],[.93,.94]],[[0,1],[1,2],[2,3],[2,4],[2,5],[5,6]]],
    [[[0,.1],[.58,.01],[.55,.39],[.43,.45],[.3,.5],[.06,1],[.92,.91]],[[0,1],[1,2],[2,3],[3,4],[4,0],[4,5],[5,6],[6,2]]]
  ];
  const start=Math.floor(r(0,4));
  const signs=[[-1,-1],[1,1],[-1,1]].map(([sx,sy],i)=>{
    const [stars,edges]=figures[(i+start)%4];
    const a=r(-.59,.59),size=min(w*.31,h*.34)*r(.8,1.06);
    return {stars,edges,sx:sx*side,sy,angle:a,size,phase:r(0,tau),birth:.76+i*1.31+r(0,.32)};
  });
  const meteors=Array.from({length:16},(_,i)=>({
    x:r(-.35,1.2)*w,y:r(-.36,.73)*h,life:r(.55,1.45),date:.97+.59*i+r(-.4,.43),
    dx:-side*w*r(.21,.49),dy:h*r(.16,.52),size:r(.45,1.24)
  }));
  function chart(f,t,b){
    const age=t-f.birth;
    if(age<=0)return;
    const {size,sx,sy,phase}=f,ang=f.angle+.058*sin(t*.54+phase);
    const ox=w*(.5+sx*(.285+.019*cos(t*.47+phase))),oy=h*(.49+sy*(mobile?.268:.22)+.021*sin(.58*t+phase));
    const coords=f.stars.map(([x,y],i)=>{
      const dx=(x-.5)*size,dy=(y-.5)*size*.72;
      const z=1+.08*sin(i*2.+phase+t*.53)+.19*(1-smooth(age/3.));
      return [ox+(dx*cos(ang)-dy*sin(ang))*z,oy+(dx*sin(ang)+dy*cos(ang))*z];
    });
    const fade=smooth((11.35-t)/1.37);
    const source=[b.x,b.y+.216*b.height];
    const segments=[[-1,0],...f.edges];
    const lit=new Set();
    for(let i=0;i<segments.length;i++){
      const u=smooth((age-.31*i)/.43);
      if(!u)continue;
      const [from,to]=segments[i],a=from<0?source:coords[from],b1=coords[to];
      const x=a[0]+u*(b1[0]-a[0]),y=a[1]+u*(b1[1]-a[1]);
      const lum=(from<0?smooth(1.68-age):.72+.27*cos(age*1.9+i))*fade;
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(x,y);
      ctx.strokeStyle='#6682ff';ctx.globalAlpha=.19*lum;ctx.lineWidth=4;ctx.stroke();
      ctx.strokeStyle='#c3e2ff';ctx.globalAlpha=.87*lum;ctx.lineWidth=.81;ctx.stroke();
      if(u<1)point(x,y,21,lum,2,1);
      if(lit.has(to))continue;
      lit.add(to);
      const z=(.76+.26*sin(t*2.3+phase+to*3.31));
      const lumStar=z*fade*smooth((u-.61)/.39);
      point(...b1,(to%3===0?52:31)*min(1.16,.48+S/1340),lumStar, to%4,1.04);
      point(...b1,15,lumStar,2);
    }
  }
  return (t,b)=>{
    const cx=b.x,cy=b.y+.217*b.height;
    if(sky)sky(t,b);
    else{
      ctx.fillStyle='#02092d';ctx.globalAlpha=.65*smooth(t/2);ctx.fillRect(0,0,w,h);
      ctx.globalCompositeOperation='lighter';
      for(let j=-12;j<13;j++)point(w*(.5+j*.05),h*.5-side*j*h*.041+.05*h*sin(j+t*.39),S*.73,.33*smooth(t-abs(j)*.09),j%2?0:3);
    }
    ctx.globalCompositeOperation='lighter';
    for(const p of dust){
      const speed=.043+t*.032,parallax=1./max(.26,p.z-speed),dx=p.x*parallax,dy=p.y*parallax;
      const x=w*.5+dx,y=h*.5+dy;
      if(x<-10||x>w+10||y<-10||y>h+10)continue;
      const a=smooth(t*.91-abs(dx/w)-abs(dy/h))*(.47+.39*sin(p.phase+t*2.7));
      const size=p.size*min(2.1,parallax);
      if(size>2.4)point(x,y,size*1.71,a,p.type);
      else{ctx.fillStyle=p.type===1?'#ffe1b2':'#d1ddff';ctx.globalAlpha=a;ctx.fillRect(x,y,size,size);}
    }
    for(const f of signs)chart(f,t,b);
    for(const m of meteors){
      const u=(t-m.date)/m.life;if(u<=0||u>=1)continue;
      const x=m.x+m.dx*u,y=m.y+m.dy*u,life=sin(u*PI);
      const x1=x-m.dx*.57*life,y1=y-m.dy*.57*life;
      const g=ctx.createLinearGradient(x1,y1,x,y);
      g.addColorStop(0,'#7183ff00');g.addColorStop(.83,'#8393ff8a');g.addColorStop(1,'#fff');
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x,y);
      ctx.strokeStyle=g;ctx.globalAlpha=life;ctx.lineWidth=m.size*1.4;ctx.stroke();
      point(x,y,32*m.size,life,2,.71);
    }
    for(let j=0;j<108;j++){
      const u=(j*.618+t*.13)%1,a=j+t*1.91+u*10;
      point(cx+b.height*(.037+.093*u*u)*sin(a),cy+u*b.height*.61,3+4*cos(a)**2,sin(PI*u)*.94,j%4);
    }
    point(cx,cy,.24*b.height,.9+.09*sin(t*2.87),0,1.66);
    point(cx,cy,.097*b.height,1,1,1.2);
    point(cx,b.y+.85*b.height,.14*b.height,.6,3,1.28);
  };
});
