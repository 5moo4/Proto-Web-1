// XXIII · 별을 잇는 밤
'use strict';
ArmoryNature('astral',({w,h,actor,landmark,spatial,ctx,gl,atmosphere,smooth,random:r})=>{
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
    const fade=smooth((11.35-t)/1.37)*(steed?.ready?.()&&sx===-side&&sy===1?.21+.79*smooth((t-7.45)/2.81):1);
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
  // The flying constellation is a pose, not a fixed map of screen points.
  // The hooves and luminous joints use the same phases as the skinned mesh.
  const steed=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float phase=motion.x,gait=motion.y,rear=motion.z;
      float tail=step(.5,-normal.w);
      float front=step(.0,p.z),side=sign(p.x);
      float limb=(1.-tail)*smoothstep(-.052,.132,-p.y)*smoothstep(.073,.16,abs(p.z));
      float theta=phase+front*3.75+side*.54;
      float fold=mix(-.94,1.58,front)*max(.0,sin(theta))*gait+front*rear*(1.14+side*.32);
      float stride=.735*gait*cos(theta)-rear*mix(-.16,.87+side*.27,front);
      vec3 knee=vec3(0.,-.202,mix(-.281-.026*side,.195,front));
      mat3 bend=pitch(fold*limb*smoothstep(-.038,.042,knee.y-p.y));
      p=bend*(p-knee)+knee;
      vec3 hip=vec3(0.,.04,mix(-.233,.213,front));
      mat3 swing=pitch(stride*limb);
      p=swing*(p-hip)+hip;R=swing*bend;
      float wave=tail*smoothstep(.021,.213,.148-point.y);
      vec3 pivot=vec3(0.,.128,-.342);
      mat3 brush=pitch(wave*(.26+.65*gait+.2*sin(5.*t+point.y*14.)))*yaw(wave*.25*sin(3.15*t+point.y*11.+light.z));
      p=brush*(p-pivot)+pivot;R=brush*R;
      float neck=smoothstep(.095,.263,p.y)*smoothstep(.043,.215,p.z);
      vec3 lock=vec3(0.,.123,.171);
      mat3 nod=yaw(neck*(.126*sin(2.3*t)-.083))*pitch(neck*motion.w);
      p=nod*(p-lock)+lock;R=nod*R;
      if(motes!=0){
        float n=hash(point),f=clamp((light.y-point.z)*.84+.11*n,0.,1.);
        float wake=smoothstep(.64,.9,light.x);
        p+=vec3(.57*sin(n*64.),.76*cos(78.*n),-.88+sin(n*87.)*.5)*f;
        p.y+=.55*wake*f*f;
        energy=step(.893,n)*(.77*sin(3.141593*f)+.46*tail*abs(cos(t*4.3+143.*n)));
        gl_PointSize=1.25+3.4*fract(n*31.);
      }
    }`,`
    vec3 sparks(){return vec3(.53,.704,1.);}
    vec4 shade(){
      vec3 key=normalize(vec3(-light.w,.48,.67)),sky=normalize(vec3(light.w,.84,-.4));
      float plume=smoothstep(.34,.48,-local.z);
      float stars=noiseAt(local.xy*25.+local.zy*8.+vec2(-.28*t,light.z)).x;
      float quiver=noiseAt(local.zy*117.+local.x*7.).g;
      float reveal=local.z-light.y+.14*stars+.051*quiver;
      float line=bell(reveal*22.);
      float n=dot(N,key);
      vec3 glint=vec3(.38,.74,1.);
      vec3 c=albedo*vec3(.73,.78,1.)*(.57+.55*max(.0,n));
      c+=vec3(.84,.84,1.)*(.46*spec(key,42.)+spec(sky,70.));
      c+=glint*(.154+.42*max(.0,dot(N,sky))+.23*rim)*rim;
      c+=vec3(.316,.117,.711)*max(.0,.24+stars)*(1.-plume);
      c+=glint*(line*1.75+.18*plume+.22*light.x+1.92*smoothstep(.41,.473,quiver)*sat(.4+stars));
      return vec4(c,smoothstep(-.005,.083,reveal)*swordGap(.036,.214,.119));
    }`)('astral-courser');
  const arc=r(.09,.18),stride=r(7.2,8.09),twinkle=r(.18,.32);
  const track=[[.402,.281],[.311,.378],[.162,.155],[-.197,.124],[-.31,.051],
    [-.223,.012],[.176,-.048],[.23,.086],[.462,.173]];
  const linePairs=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,2],[7,8],[8,0]];
  const sparkAt=(t,time,width)=>exp(-(((t-time)/width)**2));
  spatial([[0,0],[.83,side*.21],[2.07,-side*.37],[3.45,-side*.22],[4.93,-side*.39],
    [6.16,-side*.13],[7.32,-side*.28],[9.01,side*.32],[10.4,0],[12,0]]);
  function gallop(t,b){
    if(!steed||t<.56||t>11.29)return;
    const rear=sparkAt(t,4.97,.81),launch=smooth((t-5.46)/3.77);
    const leap=sparkAt(t,7.29,.48),ease=smooth((t-1.4)/2.52);
    const walk=(.26+.74*ease)*(1-.96*rear-.46*leap);
    const phase=stride*(t-.43*smooth((t-4.62)/.915))+.149*cos(t*2.89+seed);
    const charge=.54*sparkAt(t,3.42,.28)+.62*sparkAt(t,4.94,.26)+.53*leap;
    const focal=1.67*max(w,h),size=min(w*.411,h*.611),dissolve=smooth((t-7.92)/2.63);
    const z=-.41+.433*ease+.16*launch-.24*dissolve;
    // Leave room for the muzzle at full gallop in front of a tall blade.
    const clearance=smooth((1.09-w/h)/.59)*(.038*ease+.042*launch);
    const x=w*.5-side*w*(.317-.042*ease-.048*launch+.019*cos(1.86*t+seed)-.042*dissolve+clearance);
    const y=h*(.458+.079*ease+.019*launch-.029*dissolve)+size*(.031*walk*sin(phase+.532)-.039*rear-.036*leap+.027*cos(t*.87+seed));
    const at=[x,y,z*focal,size*(.72+.28*ease+.221*launch)];
    const pose=[side*(1.19+.185*cos(t*.97+seed)-1.08*launch+.097*dissolve),
      -.022+.049*sin(phase)*walk-.102*launch,side*(arc+.076*walk*cos(phase)-.071+.588*rear+.135*leap),1];
    const head=-.087-.029*rear+.11*cos(phase+1.33)*walk+.031*sin(2.76*t);
    const edge=max(.68-1.44*smooth((t-1.57)/2.21),-.794+1.58*dissolve);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const seen=steed(t,b,at,pose,[phase,walk,rear,head],[charge*(1-dissolve)+.9*dissolve,edge,seed,side],
      smooth((t-.56)/.66)*smooth((11.29-t)/1.35),focal,true);
    if(!seen)return;
    const lit=seen*(1-.67*ease+.55*charge)*smooth((10.63-t)/1.78);
    const pts=track.map(([z,y])=>{
      const neck=smooth((y-.095)/.168)*smooth((z-.043)/.172);
      const tilt=neck*head,pan=neck*(.126*sin(2.3*t)-.083);
      const ax=-.047*side,ay=y-.123,az=z-.171;
      const v=ay*sin(tilt)+az*cos(tilt);
      return landmark(at,pose,focal,ax*cos(pan)+v*sin(pan),
        .123+ay*cos(tilt)-az*sin(tilt),.171+v*cos(pan)-ax*sin(pan));
    });
    for(let i=0;i<linePairs.length;i++){
      const [a,c]=linePairs[i],f=smooth((t-.68-.137*i)/.44);
      if(!f)continue;
      const [ax,ay,m]=pts[a],[cx,cy]=pts[c];
      const hot=sparkAt(t,1.44+i*.213,twinkle);
      ctx.globalAlpha=min(.89,lit*(.59+.41*hot));
      ctx.strokeStyle='#bddfff';ctx.lineWidth=.71;
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax+(cx-ax)*f,ay+(cy-ay)*f);ctx.stroke();
      point(ax,ay,m*(.048+.052*hot),lit*f*(.83+hot),2,1.43);
    }
    for(const front of [0,1])for(const leg of [-1,1]){
      const angle=phase+3.75*front+leg*.54;
      const fold=(front?1.58:-.94)*max(0,sin(angle))*walk+front*rear*(1.14+leg*.32);
      const lift=.735*walk*cos(angle)-rear*(front?.87+leg*.27:-.16);
      const z0=front?.195:-.281-.026*leg,hip=front?.213:-.233;
      const y1=-.194*cos(fold)-.031*sin(fold)-.242;
      const z1=z0-hip-.194*sin(fold)+.031*cos(fold);
      const [px,py,m]=landmark(at,pose,focal,leg*.078,.04+y1*cos(lift)-z1*sin(lift),hip+y1*sin(lift)+z1*cos(lift));
      const heat=smooth((-edge-.274)/.28)*seen*(.39+.51*max(0,cos(angle+1.53))+.36*charge);
      point(px,py,m*.087,heat,3,.98);
      for(let i=1;i<=21;i++){
        const u=((t*1.75+.047619*i)%1),ph=seed+37*i+leg;
        const ax=px-m*side*u*(.096+.16*(1-launch))+.048*m*u*sin(ph);
        const ay=py+m*u*(.126+.082*cos(ph)-.074*u);
        point(ax,ay,1.6+m*.008,heat*(1-u),i%2?0:3);
      }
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
    gallop(t,b);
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
