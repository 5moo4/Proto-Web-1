// LII • Sulphur. Dense vapour tumbles off the sword, hugs the ground and
// rolls forward in sheets. Each sheet shadows the next along the sunbeam.
'use strict';
ArmoryNature('miasma',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const seed=r(2,79)*(Math.random()<.5?1:-1),unit=Math.min(w,h);
  const gas=gl&&atmosphere(`
    vec3 smoke(vec2 p){
      vec3 n=vec3(0.);
      float a=.55;
      for(int i=0;i<6;i++){
        n+=a*field(p);a*=.538;
        p=mat2(1.53,-1.44,1.44,1.53)*p+15.;
      }
      return n;
    }
    void main(){
      float t=time,s=sign(seed);
      vec2 px=uv*view;
      vec2 sword=(px-blade.xy)/blade.z;
      float ratio=view.x/view.y;
      float x=(px.x-blade.x)/view.x;
      float y=uv.y;
      float span=max(.77,ratio);
      float age=smoothstep(0.,1.8,t);
      float fall=smoothstep(.16,2.9,t);
      float recession=smoothstep(8.81,11.92,t);
      float reach=.124+.691*smoothstep(.27,4.57,t);
      float rim=smoothstep(.051,.302,abs(x));
      vec2 p=vec2(x*span,y);
      vec2 light=vec2((.326+.038*sin(seed))*s*span,.159);
      vec2 rays=p-light;
      float r=length(rays);
      float shafts=(rays.x+.126*rays.y*s)/(rays.y+.45);
      float beams=field(vec2(shafts*32.+seed,time*.033)).r+
                  .46*field(vec2(shafts*96.,seed)).r;
      vec2 cellar=vec2(p.x*4.,y*4.3)+seed;
      vec3 haze=smoke(cellar+vec2(t*.074,.051*t));
      vec3 swirl=smoke(cellar*1.52+haze.rg*.84+vec2(s*t*.11,-t*.074));
      float lightCone=bell(shafts*4.4)*exp(-2.46*r);
      float sun=exp(-r*10.3)+.62*bell(r*18.);
      float veil=.46+beams*.56+.38*haze.g;
      vec3 sky=vec3(.11,.107,.095)*(.7+haze.b)+vec3(1.,.949,.776)*(sun+lightCone*veil);
      // Broken arches, ribs and wall fragments around the backlight.
      float stoneX=abs(p.x)-abs(light.x);
      float lintel=length(vec2(abs(stoneX)+.044,min(0.,y-.206)))-.131;
      float blocks=field(vec2(floor(stoneX*66.),floor(y*39.))+seed).r;
      float arch=smoothstep(.0,.003,lintel+blocks*.008);
      float wall=arch*(1.-smoothstep(.117,.209,abs(stoneX)+blocks*.016));
      float joints=bell(fract(y*32.)*12.);
      float carving=bell((lintel-.011)*334.)+bell((lintel-.022)*264.);
      vec3 stone=vec3(.087,.088,.079)*(.73+haze.r+blocks*.27+.62*carving-.29*joints);
      stone+=vec3(.34,.32,.25)*bell(lintel*160.);
      sky=mix(sky,stone,wall*exp(-max(0.,y-.217)*4.));
      sky+=vec3(1.,.989,.854)*(.29*sun+.37*lightCone*(.68+beams));
      float alpha=age*(.07+.63*rim);
      vec3 col=sky*alpha;
      // Ground fog begins at the foot of the blade. Advect each successive
      // slice at a different velocity, with a delayed, lower leading edge.
      float baseY=.879-.278*fall+.154*recession;
      float pool=smoothstep(-.061,.094,reach-abs(x)+swirl.r*.182);
      float jet=bell((abs(sword.x)-.123-.044*swirl.b)*9.)*bell((sword.y-.608)*2.81);
      float billow=bell((abs(x)-.317+haze.b*.061)*7.4);
      if(y>.07||jet>.04){
        for(int i=0;i<5;i++){
          float k=float(i)*.25;
          float f=.93+k*1.66;
          float floorY=baseY+.332*k-.162*billow*fall;
          float drift=(.33+.24*k)*t;
          vec2 u=p*vec2(4.1,4.7)*f+seed+vec2(k*7.5,k*11.7);
          u.x-=drift*x*.96+.28*drift*s;
          u.y+=.177*t*(.59+k);
          vec2 bend=field(u*.66+vec2(0.,t*.13)).rb;
          u+=bend*.81+swirl.gb*.76;
          vec3 n=smoke(u);
          float height=y-floorY+.248*haze.r+.223*n.b+.071*swirl.g;
          float cloud=smoothstep(-.124,.056,height)*pool*fall;
          cloud+=jet*smoothstep(-.051,.116,.016+.225*n.b)*age*(1.-k);
          float density=clamp(cloud*(.66+.53*n.g+.31*swirl.r),0.,.94);
          // Difference towards the high key models self-shadowing of the
          // thick folds without a second ray march.
          vec3 back=field(u*.94+vec2(.145*s,-.173));
          float scatter=.71+1.22*(n.r-.49*back.r)+.26*haze.g-.46*k;
          scatter-=.62*smoothstep(.0,.26,height);
          scatter+=.33*bell((height-.038)*14.)+.35*lightCone+.15*beams;
          float hot=clamp(scatter,.0,1.38);
          vec3 sulphur=mix(vec3(.133,.121,.041),vec3(.648,.651,.156),smoothstep(.02,.7,hot));
          sulphur=mix(sulphur,vec3(1.07,.992,.491),smoothstep(.63,1.31,hot));
          sulphur+=vec3(.31,.273,.125)*bell((height-.012)*36.)*max(0.,n.g+.46);
          density*=.39+.61*rim;
          density*=1.-.52*recession;
          col=mix(col,sulphur,density);
          alpha=mix(alpha,1.,density);
        }
      }
      float protect=smoothstep(.124,.312,abs(x));
      float attenuate=mix(.206,1.,protect);
      attenuate*=1.-.35*bell((uv.y-.149)*13.)*(1.-smoothstep(.58,1.,ratio));
      float bladeMist=jet*age*max(0.,.36+swirl.r);
      col=col*attenuate+vec3(.67,.614,.113)*bladeMist;
      gl_FragColor=vec4(max(col,vec3(0.)),alpha*attenuate);
    }
  `,seed);
  // Cached billows for browsers without WebGL. Their edges have the same
  // irregular turbulence as their lit cores.
  function puff(){
    const canvas=document.createElement('canvas'),n=160;
    canvas.width=canvas.height=n;
    const cx=canvas.getContext('2d'),image=cx.createImageData(n,n);
    const values=Float32Array.from({length:n*n},()=>r(-1,1));
    const sample=(x,y)=>{
      const i=Math.floor(x)+n*Math.floor(y),u=smooth(x%1),v=smooth(y%1);
      return (values[i]*(1-u)+values[i+1]*u)*(1-v)+(values[i+n]*(1-u)+values[i+n+1]*u)*v;
    };
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      let noise=0;
      for(let d=32;d>=2;d/=2)noise+=sample(i/d,j/d)*Math.sqrt(d)*.091;
      const m=Math.hypot(i-80,j-80)/80;
      const k=smooth(.876-j*.004+.72*noise);
      const a=smooth((.87-m+.197*noise)*2.5);
      image.data.set([55+k*194,53+k*180,13+k*76,a*211],(i+j*n)*4);
    }
    cx.putImageData(image,0,0);return canvas;
  }
  const tiles=!gl&&Array.from({length:5},puff);
  const bank=!gl&&Array.from({length:75},(_,i)=>({
    x:r(-.63,.63),y:r(.56,1.131),size:r(.122,.351),a:r(0,6.29),img:tiles[i%5]
  })).sort((a,b)=>a.y-b.y);
  function fallback(t,b){
    c.save();
    c.globalAlpha=smooth(t/2.6);
    const X=w*(seed>0?.826:.174),Y=h*.163;
    const g=c.createRadialGradient(X,Y,0,X,Y,unit*.43);
    g.addColorStop(0,'#fff7dfff');g.addColorStop(.36,'#e9e1a451');g.addColorStop(1,'#dbdb9200');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const o of bank){
      const age=t-2.84*Math.abs(o.x);
      if(age<0)continue;
      const k=smooth(age/2.31),x=b.x+o.x*w+Math.sin(o.a+t*.83)*unit*.067;
      const y=h*(o.y+(1-k)*.161+.044*Math.cos(t*.85+o.a));
      const R=o.size*unit;
      c.save();c.globalAlpha=k*(.19+.79*smooth((Math.abs(x-b.x)-w*.054)/(.191*w)));
      c.translate(x,y);c.rotate(Math.sin(o.a+t*.47)*.35);
      c.drawImage(o.img,-R*1.2,-R,R*2.4,R*2);c.restore();
    }
    const mask=c.createLinearGradient(0,0,w,0);
    for(const [p,alpha] of [[0,1],[.19,.93],[.415,.19],[.5,.078],[.585,.19],[.81,.93],[1,1]]){
      mask.addColorStop(p,'rgba(0,0,0,'+alpha+')');
    }
    c.globalCompositeOperation='destination-in';c.globalAlpha=1;c.fillStyle=mask;c.fillRect(0,0,w,h);
    c.restore();
  }
  const specks=Array.from({length:w<620?146:321},()=>({
    x:r(0,1),y:r(.11,1.13),p:r(0,6.29),v:r(.031,.129),size:.26+3.4*Math.random()**6,
    dark:Math.random()<.39,near:Math.random()<.1
  }));
  return (t,b)=>{
    if(gas)gas(t,b);else fallback(t,b);
    for(const o of specks){
      const z=o.p+t*.87;
      const q=(o.y-t*o.v+2.42)%1.18;
      const y=q*h,x=o.x*w+Math.sin(z+q)*.085*unit;
      const strength=smooth((t-.7*o.x)/1.62)*smooth((Math.abs(x-b.x)/w-.05)/.18);
      const k=strength*smooth(q/.43)*(.63+.34*Math.sin(z*3.66));
      if(k<.03)continue;
      c.globalAlpha=k;
      c.globalCompositeOperation=o.dark?'source-over':'lighter';
      if(!o.dark&&o.near){
        const R=o.size*5;
        const g=c.createRadialGradient(x,y,0,x,y,R);
        g.addColorStop(0,'#fff68870');g.addColorStop(.36,'#e3d55444');g.addColorStop(1,'#e6da2e00');
        c.fillStyle=g;c.fillRect(x-R,y-R,R*2,R*2);
      }else{
        c.fillStyle=o.dark?'#221e04':'#fae772';
        c.beginPath();c.ellipse(x,y,o.size*(.49+.31*Math.sin(z)),o.size,z*2,0,6.29);c.fill();
      }
    }
  };
});
