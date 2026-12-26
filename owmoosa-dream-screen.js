// XXXIX • A double ascent through opaline cloud. Stair treads, cornices and
// handrails share a helix so that their joins stay aligned as the view turns.
'use strict';
ArmoryNature('dream',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const seed=r(0,72),portrait=1-smooth((w/h-.56)/.52);
  const sky=gl&&atmosphere(`
    float clouds(vec2 p){
      float a=.54,n=0.;
      for(int i=0;i<6;i++){
        n+=a*field(p).r;
        p=mat2(1.47,-1.52,1.52,1.47)*p+35.;
        a*=.54;
      }
      return n;
    }
    void main(){
      vec2 px=uv*view;
      vec2 q=vec2((px.x-blade.x)/view.x,uv.y-.44);
      float l=time;
      float sky=1.-smoothstep(.04,.341,abs(q.x));
      float opening=smoothstep(-.1,2.62,l+q.y*1.39);
      float glow=exp(-abs(q.x)*6.)*(1.-sky);
      float sun=bell((q.y+.31)*5.)*bell((abs(q.x)-.31)*5.);
      vec3 color=mix(vec3(.145,.156,.49),vec3(.53,.85,1.),sun);
      color=mix(color,vec3(.96,.61,.82),smoothstep(.01,.46,q.y)*.81);
      float opacity=.65;
      vec2 p=px/min(view.y,view.x*1.37);
      vec2 ray=vec2((abs(q.x)-.35)/(.36+uv.y),uv.y);
      float shaft=field(vec2(ray.x*39.,l*.056)).b;
      color+=vec3(.43,.52,.69)*shaft*bell((abs(q.x)-.35)*4.);
      for(int i=0;i<2;i++){
        float k=float(i);
        vec2 u=p*(2.43+1.18*k)+vec2(seed+l*(.044-.09*k),.046*l+6.*k);
        u.y+=.141*sin(u.x*3.+seed)*k;
        vec2 whirl=field(u).rg*.57;
        float bank=clouds(u+whirl);
        float normal=clouds(u+whirl-vec2(.017,.026));
        float height=bank+uv.y*(.28+.33*k)-.3*k;
        float lit=clamp(.32+(bank-normal)*6.2+bank*1.6,0.,1.);
        float density=smoothstep(.021,.238,height);
        vec3 shadow=mix(vec3(.31,.31,.68),vec3(.62,.46,.81),smoothstep(0.,.7,q.y));
        vec3 pearl=mix(vec3(.89,.96,1.),vec3(1.15,.795,.84),smoothstep(.22,.86,uv.y));
        vec3 cumulus=mix(shadow,pearl,lit);
        cumulus+=vec3(.28,.23,.24)*bell((height-.18)*10.)*lit;
        color=mix(color,cumulus,density*(.93-.19*k));
        opacity=mix(opacity,.95,density*.71);
      }
      color+=vec3(.36,.28,.27)*sun;
      float edge=smoothstep(.05,.42,abs(q.x));
      float band=bell((abs(q.x)-.325)*5.5);
      float mist=mix(.064,.94,max(edge*.66,band));
      float strength=opening*mist;
      vec2 sword=(px-blade.xy)/blade.z;
      float glint=bell(sword.x*11.)*bell((sword.y-.52)*4.);
      color=color*opacity*strength+vec3(.24,.17,.39)*glint*(.63+.31*sin(sword.y*14.+l));
      gl_FragColor=vec4(color,opacity*strength);
    }
  `,seed);

  const motes=Array.from({length:w<600?64:159},()=>({
    x:r(0,w),y:r(0,h),size:.4+5.5*Math.pow(Math.random(),7),v:r(4,31),p:r(0,6.28)
  }));
  const flights=[-1,1].map(s=>({
    s,phase:r(-.56,.42)+(s>0?Math.PI:0),twist:r(10.5,12.7),count:w<600?58:78,
    stone:Array.from({length:80},()=>r(-8,7))
  }));
  const wisps=Array.from({length:137},(_,i)=>({
    x:r(-.19,.19),y:r(-.077,.077),size:r(.026,.121),k:i%6,v:r(0,6.28)
  }));
  function polygon(points,ink){
    c.beginPath();c.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)c.lineTo(points[i][0],points[i][1]);
    c.closePath();c.fillStyle=ink;c.fill();
  }
  function stroke(a,b,color,width){
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();
  }
  function climb(f,b,t){
    const span=f.s>0?w-b.x:b.x,N=f.count;
    const center=b.x+f.s*span*(.655+.145*portrait);
    const radius=span*(.302-.089*portrait);
    const phase=f.phase+.53*Math.sin(t*.297+f.s)+.08*t;
    const stride=h*1.23/N;
    // Intersections along the inner and outer rail. The vanishing point
    // lies above the sword and the nearest steps lean toward the viewer.
    const trace=(i,side,tread,dz)=>{
      const q=i/N,A=phase+f.twist*q;
      const R=1+side*.356;
      const depth=R*Math.sin(A)*.195;
      const perspective=1/(.98+q*.48-depth);
      const X=radius*perspective*R*Math.cos(A);
      const Y=1.15-1.33*tread/N+depth*.28;
      return [center+f.s*X,h*Y+dz*stride*perspective,perspective];
    };
    for(let i=0;i<N;i++){
      const q=i/N,u=(t-.07-Math.max(0,q-.113)*3.11-(f.s>0?.18:0))/.81;
      if(u<=0)break;
      const reveal=smooth(u);
      const dy=(1-reveal)*3.6;
      const at=(offset,side,dz)=>trace(i+offset,side,i,dz+dy);
      const a=at(0,1,0),b1=at(0,-1,0),d=at(1,1,0),e=at(1,-1,0);
      if(a[1]>h+42||a[1]<-h*.26)continue;
      const A=phase+q*f.twist;
      const depth=a[2],light=.5+.5*Math.sin(A+f.s*.97+t*.14);
      const width=Math.max(.72,Math.min(1.28,w/1000)*depth);
      const tone=f.stone[i];
      const alpha=smooth((Math.abs(a[0]-b.x)-b.width*.19)/(b.width*.34));
      c.globalAlpha=reveal*(.96-.24*q)*(.16+.84*alpha);
      const pos=inner=>inner? -1:1;
      const front=Math.sin(A)<0;
      const near=pos(front),far=-near;
      const start=at(0,near,0),end=at(1,near,0);
      const color=(v,fog=.74)=>{
        const j=light*37+tone+v;
        return 'rgb('+(j+42*q*fog)+','+(j-13+73*q*fog)+','+(j+59+30*q*fog)+')';
      };
      const gradient=(p,q,A,B)=>{
        const g=c.createLinearGradient(p[0],p[1],q[0],q[1]);
        g.addColorStop(0,A);g.addColorStop(1,B);return g;
      };
      const rails=side=>{
        const base=at(0,side,0),cap=at(0,side,-2.97),next=trace(i+1,side,i+1,-2.97+dy);
        if(i%2===0){
          stroke(base,cap,color(59),3.1*width);
          stroke(base,cap,'#fdd5db',.93*width);
          c.fillStyle='#fff3d8';c.beginPath();c.arc(cap[0],cap[1],1.75*width,0,6.29);c.fill();
        }
        stroke(cap,next,'#826492',width*2.85);
        stroke(cap,next,'#ffe5cc',width*1.06);
      };
      // Piers become slender as they dissolve in the lower cloud bank.
      if(i%7===0){
        const ab=at(0,0,1.66),bb=at(1,0,1.55);
        const midX=(ab[0]+bb[0])*.5;
        const W=Math.max(width*4,Math.abs(bb[0]-ab[0])*.54);
        const bottom=ab[1]+depth*stride*14;
        const pier=gradient(ab,[midX,bottom],color(70),'rgba(156,137,225,0)');
        polygon([[midX-W,ab[1]],[midX+W,ab[1]],[midX+W*.63,bottom],[midX-W*.63,bottom]],pier);
        stroke([midX-W*.75,ab[1]],[midX-W*.41,bottom],gradient(ab,[midX,bottom],'#ffdcc4','#ded4ff00'),2*width);
      }
      rails(far);
      const foot=at(0,near,2.67),toe=at(1,near,1.69);
      polygon([start,end,toe,foot],gradient(start,foot,color(91),color(31)));
      stroke(foot,toe,'#b79fb7',width*.96);
      polygon([a,d,e,b1],gradient(b1,a,color(143),color(218,.53)));
      polygon([a,b1,at(0,-1,1.53),at(0,1,1.49)],gradient(b1,a,color(72),color(146)));
      stroke(a,b1,'#fff1dc',width*1.27);
      stroke(start,end,'#ffe4cc',width*.83);
      rails(near);
    }
  }
  function halo(x,y,r,bright,soft){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,bright);g.addColorStop(.53,soft);g.addColorStop(1,'#c6bfff00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  return (t,b)=>{
    if(sky)sky(t,b);
    else{
      c.globalAlpha=smooth(t/1.77);
      for(const s of [-1,1]){
        halo(w*(.5+s*.38),h*.29,w*.34,'#9ed9ffff','#8a7ae1af');
        halo(w*(.5+s*.38),h*.73,w*.39,'#fec7ebeb','#9488ecc1');
      }
    }
    for(const f of flights)climb(f,b,t);
    for(const o of wisps){
      const side=o.k%2?1:-1;
      const X=w*(.5+side*(.362+o.x*(1-portrait*.53)+Math.sin(o.v+t*.33)*.038));
      const Y=h*(.129+Math.floor(o.k/2)*.369+o.y+.056*Math.sin(t*.32+o.k));
      const size=o.size*Math.min(w*.76,h);
      c.globalAlpha=(sky?.37:.74)*smooth((t-.15)/2.8)*smooth((Math.abs(X-b.x)-b.width*.31)/(b.width*.6));
      halo(X,Y,size,o.v<3?'#fff2eaff':'#ccd6ffdc','#c6c2ff5d');
    }
    c.globalCompositeOperation='lighter';
    for(const o of motes){
      const X=o.x+17*Math.sin(o.p+t*.7),Y=(o.y+h-o.v*t)%h;
      const k=(.5+.5*Math.cos(2.73*t+o.p))**3;
      const R=o.size*(.44+.73*k);
      c.globalAlpha=(.22+.74*k)*smooth(t/.54);
      if(R>1.91){
        halo(X,Y,R*3.8,'#ffadcd89','#9773ff2f');
        polygon([[X-R,Y],[X-R*.17,Y-R*.17],[X,Y-R*2.19],[X+R*.17,Y-R*.17],[X+R,Y],
          [X+R*.17,Y+R*.17],[X,Y+R*2.19],[X-R*.17,Y+R*.17]],'#ffe7e1');
      }else{
        c.fillStyle='#fff6d5';c.beginPath();c.arc(X,Y,R,0,6.29);c.fill();
      }
    }
  };
});
