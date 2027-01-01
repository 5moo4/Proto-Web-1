(() => {
  'use strict';
  const screen=document.createElement('div');
  const liquid=document.createElement('canvas'), motes=document.createElement('canvas');
  screen.className='venom-screen';
  screen.dataset.effect='venom';
  screen.setAttribute('aria-hidden','true');
  screen.append(liquid,motes);
  document.body.append(screen);
  const ctx=motes.getContext('2d'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {min,max,sin,cos,exp,sqrt,PI}=Math;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const clamp=x=>min(1,max(0,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=x=>exp(-x*x);
  const film=new Image();
  let scene,gl,shader,frame;

  const vertex=`
    attribute vec2 corner;
    uniform vec2 view;
    uniform vec4 bounds;
    varying vec2 uv, screenUV;
    void main(){
      uv=corner;
      screenUV=(bounds.xy+corner*bounds.zw)/view;
      gl_Position=vec4(screenUV*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv,screenUV;
    uniform sampler2D lattice,glass,sky;
    uniform vec2 view,seed;
    uniform vec3 blade;
    uniform vec4 bounds,drop;
    uniform float time,flip;
    uniform bool bead;
    float sq(float x){return x*x;}
    float bell(float x){return exp(-x*x);}
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    // Each band is advected by the curls above it. Two moving layers
    // enclose the brighter ribbon of vapour rising from the metal.
    vec2 eddy(vec2 p,float t){
      p.y+=t;
      vec3 a=n(p*.71+t*.08);
      p+=a.gb*.92;
      vec3 b=n(p*1.67+vec2(t*.126,-t*.23));
      p+=b.rg*.63;
      vec3 c=n(p*3.59+vec2(-t*.17,t*.21));
      p+=c.gb*.212;
      vec3 d=n(p*7.64+t*.38);
      p+=d.gr*.098;
      vec3 e=n(p*15.41+d.gb*.32);
      vec3 f=n(p*33.9+e.br*.39);
      return .52*a.rg+.31*b.rg+.165*c.gb+.09*d.gr+.056*e.gb+.031*f.rg;
    }
    float fieldPath(vec2 p,vec2 warp){
      vec2 cell=p*8.36+warp*1.54+seed;
      float d0=5.,d1=5.;
      for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){
        vec2 c=vec2(float(j),float(k));
        vec2 d=c+.5+.93*n(floor(cell)+c).rg-fract(cell);
        float r=dot(d,d);
        d1=min(d1,max(d0,r));
        d0=min(d0,r);
      }
      return (sqrt(d1)-sqrt(d0))*.34;
    }
    // Two quillons release heavy drops in alternation. Displacement and
    // decay run from the instant of impact, in the plane of the rock.
    vec4 poison(vec2 b){
      vec4 outColor=vec4(0.);
      float speed=1.-smoothstep(9.8,11.71,time);
      if(b.y<.24 || b.y>1.05 || abs(b.x)>.58 || speed<.001)return outColor;
      vec2 local=b-vec2(0.,.846);
      vec2 base=vec2(local.x,local.y*3.74);
      float rad=length(base);
      vec2 w=eddy(base*7.1+seed,.052*time);
      float distortion=w.x*.066+w.y*.032;
      float wet=smoothstep(.93,3.73,time-3.51*rad);
      float film=(1.-smoothstep(.09,.235,rad+distortion))*wet;
      vec3 color=vec3(.026,.104,.004)*film;
      float opacity=film*.49;
      float hand=flip>.5?-1.:1.;
      for(int i=0;i<6;i++){
        float tick=i==0?1.255:i==1?2.178:i==2?4.853:i==3?5.826:i==4?8.15:9.407;
        float age=time-tick;
        if(age<-.03||age>2.24)continue;
        float dir=mod(float(i),2.)>.5?hand:-hand;
        vec2 hit=vec2(dir<0.?-.091:.087,dir<0.?.798:.807);
        vec2 q=(b-hit)*vec2(1.,3.56);
        float r=length(q);
        float noise=w.y+.54*w.x;
        float ring=r-.014-.275*(1.-exp(-2.51*age));
        float head=bell((ring+.021*noise)*75.)+.55*bell((ring+.046-.029*noise)*97.);
        float live=smoothstep(-.025,.091,age)*(1.-smoothstep(.29,1.11,age));
        float light=bell((age-.083)*6.61)*bell(r*8.7);
        color+=vec3(.46,.96,.072)*(head*live*max(.03,.282+.73*w.x)+.72*light);
        opacity+=live*.17*head+light*.13;
        vec2 gas=b-hit;
        gas.x+=.024*sin(.67*seed.y+age*4.8+gas.y*9.)+.038*age*dir;
        gas.y+=age*.154;
        float puff=bell(length(gas*vec2(15.,11.))/(.68+.47*age));
        float rise=smoothstep(.025,.33,age)*(1.-smoothstep(.57,2.22,age));
        if(puff*rise>.001){
          vec2 localSmoke=eddy(vec2(gas.x,gas.y)*13.4+seed+float(i)*vec2(.73,.49),age*.42);
          float glow=puff*rise*smoothstep(-.31,.28,localSmoke.x+noise*.36);
          color+=mix(vec3(.069,.18,.014),vec3(.59,1.,.184),smoothstep(-.18,.27,localSmoke.y))*glow;
          opacity+=.68*glow;
        }
      }
      // Branching capillary tracks spread slowly into the wet stone.
      float front=time-.71-rad*8.96+.43*w.y;
      float stone=texture2D(sky,vec2(.5+b.x/.7466,b.y)).g;
      float open=smoothstep(.0,.48,front)*(1.-smoothstep(.14,.33,rad))*
        (.24+.76*smoothstep(.03,.49,stone))*(1.-smoothstep(.914,.976,b.y));
      float path=fieldPath(base,w);
      float channels=bell(path*139.)*open;
      float halo=bell(path*31.)*open;
      float recharge=.35+.42*bell((time-4.92-rad*2.81)*4.)+.61*bell((time-8.23-rad*2.2)*4.);
      color+=vec3(.31,.79,.054)*(channels+.41*halo)*recharge;
      opacity+=.38*channels+.12*halo;
      return vec4(min(color,vec3(1.)),min(.84,opacity))*speed;
    }
    vec4 vapour(){
      vec2 edge=min(uv,1.-uv);
      vec2 p=uv*view/min(view.x,view.y);
      vec2 b=(uv*view-blade.xy)/blade.z;
      float h=.83-b.y;
      float r=abs(b.x);
      float side=1.-smoothstep(.0,.36,edge.x);
      float skirt=bell((1.-uv.y)*3.16)*(.24+.79*side);
      float age=time-1.36*(1.-uv.y)-.86*edge.x;
      float wake=smoothstep(.05,2.61,age)*(1.-smoothstep(8.19,11.72,time));
      float cloud=side*.72+skirt;
      float heat=smoothstep(.0,.61,time)*(1.-smoothstep(9.61,11.63,time));
      float charge=heat*smoothstep(-.05,.33,time-.98*b.y);
      float point=bell(r*5.28)*bell(h*13.);
      float steel=bell((r-.026)*55.)*smoothstep(.202,.35,b.y)*(1.-smoothstep(.78,.89,b.y));
      float root=bell(h*4.54)*bell(r*3.64);
      float trail=exp(-r*7.41)*bell((h-.306)*2.31);
      float plume=(.46*trail+.75*root+.3*point)*smoothstep(.01,.061,r+.038*bell(h*10.));
      float attack=bell((time-5.83)*2.8)+bell((time-8.13)*3.1);
      float pulse=.64+.13*sin(time*3.27)+.48*attack;
      float quiet=1.-.65*bell((time-3.91)*1.47);
      float density=(cloud*wake*.69+plume*charge*.53)*quiet;
      density+=.32*attack*bell((r-.24)*4.)*bell((b.y-.37)*4.);
      vec3 glow=vec3(.23,.73,.037)*pulse*charge*(.26*steel+.071*trail+.13*point);
      vec4 gas=vec4(0.);
      if(density>.016){
        vec2 far=eddy(p*vec2(6.4,4.83)+seed,time*.85);
        vec2 near=eddy(p*vec2(10.7,7.63)+seed.yx+.95*far,time*1.41);
        float m=far.r*.87+near.g*.46;
        float ridge=bell((near.r-.04+.37*far.g)*11.)*.46+bell((m-.09)*22.)*.31;
        float filled=smoothstep(-.31,.27,m+.11);
        float lit=smoothstep(-.16,.27,far.g+near.r*.46);
        float back=.55+.35*sin(seed.y+p.x*5.8+time*.51);
        float a=clamp(density*(.27+filled*.71+ridge*.41),0.,.93);
        vec3 vapor=mix(vec3(.006,.035,.023),vec3(.374,.747,.167),(.18+.66*lit)*filled);
        vapor+=vec3(.195,.31,.125)*ridge*filled;
        vapor*=.65+back*.61+root*.29;
        gas=vec4(vapor*a,a);
        glow+=vec3(.039,.097,.016)*density*(.58+back*.25);
      }
      gas.rgb+=glow;
      gas.a=max(gas.a,glow.g*.41);
      float caption=bell((b.y-.96)*14.)*bell(r*3.56);
      return gas*(1.-.91*caption);
    }
    vec4 meniscus(){
      float x=mix(uv.x,1.-uv.x,flip);
      float y=uv.y;
      float edge=min(x,1.-x);
      // Keep the macro lens texture proportionate in portrait view.
      float k=clamp(1.5*view.y/view.x,.89,1.73);
      float scale=mix(k,1.,smoothstep(.08,.39,edge));
      float yy=y*scale;
      float age=time-.65-1.41*edge-.37*cos(x*11.+seed.x);
      float flow=yy*(5.26+.42*sin(seed.y+x*26.));
      float arrival=age-flow;
      float live=smoothstep(-.06,.25,arrival)*(1.-smoothstep(8.65,11.76,time-yy));
      if(live<.001||yy>=1.)return vec4(0.);
      vec2 st=vec2(x,yy);
      vec2 grad=n(st*vec2(84.,42.)-vec2(0.,time*.96)).rg;
      vec4 wet=texture2D(glass,st);
      if(wet.a<.012)return vec4(0.);
      float glint=bell((arrival-.21)*6.)+.44*bell((time-4.-flow*.72)*3.1);
      float l=dot(wet.rgb,vec3(.26,.61,.13));
      float spec=smoothstep(.74,.99,l);
      vec3 color=wet.rgb*vec3(.62,1.14,.71)+vec3(.02,.12,.025)*l;
      color+=vec3(.74,.74,.63)*spec+vec3(.40,.72,.08)*glint*l;
      color+=vec3(.12,.25,.05)*grad.r*l;
      float a=wet.a*live*(.74-.37*bell((time-4.)*1.3));
      return vec4(min(color,1.)*a,a);
    }

    // A pendant bead draws out a narrow filament before breaking away.
    // The cross section also drives the normals for refraction and glints.
    float radius(float y,float stretch){
      float cap=sqrt(max(0.,1.-sq(y)));
      float neck=.17*exp(-.28*abs(y+1.))+.20*bell((y+1.)*1.89);
      float join=cap+.29*bell((y+.89)*4.6);
      return mix(cap,mix(join,neck,1.-smoothstep(-1.14,-.76,y)),stretch);
    }
    vec4 pearl(){
      float stretch=drop.z;
      float phase=drop.x;
      vec2 q=vec2(uv.x*2.-1.,1.-(1.-uv.y)*bounds.w/bounds.z*2.);
      float r=radius(q.y,stretch);
      if(r<.001||abs(q.x)>r)discard;
      float u=q.x/r;
      float slope=(radius(q.y-.003,stretch)-radius(q.y+.003,stretch))/.006;
      vec3 N=normalize(vec3(u,slope,sqrt(max(.0001,1.-u*u))));
      vec3 I=vec3(0.,0.,-1.);
      vec3 R=reflect(I,N),T=refract(I,N,.72);
      vec2 mirror=.5+.497*sin(R.xy*3.19+screenUV*2.3+vec2(phase,.15*time));
      vec2 lens=.5+.48*sin(T.xy*4.08+vec2(phase,time*.31));
      vec3 skyLight=texture2D(sky,mirror).rgb;
      vec3 inside=texture2D(sky,lens).rgb;
      float rim=pow(1.-N.z,1.67);
      float glint=pow(max(0.,dot(R,normalize(vec3(-.34,-.77,.37)))),34.);
      float line=bell((R.x-.51-.21*cos(phase+.84*time))*18.)*smoothstep(.1,.83,-R.y);
      float focus=bell((q.y-.61)*5.9)*bell((q.x+.14)*1.9);
      float edge=bell((N.z-.25)*10.);
      vec3 color=vec3(.026,.15,.002)+inside*vec3(.84,1.28,.23);
      color+=skyLight*(.65+rim);
      color+=vec3(.59,.84,.092)*(focus+.32*edge+.38*rim);
      color+=vec3(.96,1.,.85)*(1.35*glint+.61*line+.67*rim);
      float a=smoothstep(0.,1.36,(r-abs(q.x))*bounds.z)*drop.y;
      a*=mix(.96,.37+.55*rim+.38*focus+.72*glint,drop.w);
      a=min(1.,a);
      return vec4(min(color,1.)*a,a);
    }
    void main(){
      if(bead){gl_FragColor=pearl();return;}
      vec4 surface=meniscus();
      vec4 stone=poison((uv*view-blade.xy)/blade.z);
      vec4 gas=vapour();
      gl_FragColor=surface+(1.-surface.a)*(stone+(1.-stone.a)*gas);
    }`;

  // Separate depth-tested surfaces for the coils, skull, eyes and teeth.
  // UVs travel with each ring of the spine, even when the neck strikes.
  function viperProgram(){
    const vert=`
      precision highp float;
      attribute vec3 pos,normal;
      attribute vec4 surface;
      uniform vec3 blade;
      uniform vec2 view;
      varying vec3 N,P;
      varying vec4 skin;
      void main(){
        float D=1.-.86*pos.z;
        vec2 xy=blade.xy+(vec2(0.,.5)+(pos.xy-vec2(0.,.5))/D)*blade.z;
        vec2 ndc=xy/view*vec2(2.,-2.)+vec2(-1.,1.);
        gl_Position=vec4(ndc*D,-pos.z,D);
        N=normal;P=pos;skin=surface;
      }`;
    const frag=`
      precision highp float;
      varying vec3 N,P;
      varying vec4 skin;
      uniform vec2 seed;
      uniform float time,breath,life,extension;
      uniform sampler2D lattice,sky;
      float bell(float x){return exp(-x*x);}
      vec3 field(vec2 p){
        vec2 f=fract(p);
        return texture2D(lattice,(floor(p)+.5+f*f*(3.-2.*f))/256.).rgb-.5;
      }
      // Overlapping pointed scales with a raised median keel and
      // a polished lip. Change the pitch across the broad head shields.
      vec3 scales(vec2 st){
        vec2 c=st;
        c.x+=.5*mod(floor(c.y),2.);
        c=fract(c)-.5;
        c.y+=.41*abs(c.x);
        float s=length(c*vec2(1.86,1.43));
        vec2 d=c-vec2(sign(c.x)*.5,.86-.62*abs(c.x));
        if(length(d*vec2(1.86,1.43))<s)c=d;
        float r=length(c*vec2(1.86,1.47));
        float g=smoothstep(.64,.91,r);
        float spine=bell(c.x*12.)*smoothstep(-.51,.28,c.y);
        return vec3(c.x*.28+.14*spine*sign(c.x),c.y*.38+.19*g,.87+.23*spine-.44*g+.33*bell((r-.73)*21.));
      }
      void main(){
        float kind=skin.z;
        vec2 uv=skin.xy;
        vec3 norm=normalize(N);
        float front=smoothstep(-.049,.024,P.z);
        float mask=1.-(1.-front)*(1.-smoothstep(.019,.034,abs(P.x)));
        float progress=skin.w;
        vec3 V=normalize(vec3(-P.xy+vec2(0.,.5),1.16-P.z));
        vec3 K=normalize(vec3(-.48,-.85,.42));
        vec3 under=normalize(vec3(-P.x,.60-P.y,.02-P.z)+vec3(.0,.0,.004));
        vec3 grain=field(uv*vec2(39.,142.)+seed);
        float spirit=progress-extension+.048*grain.x;
        float appear=1.-smoothstep(-.13,.038,spirit);
        if(appear<.007 || mask<.007)discard;
        vec3 col;
        float alpha=1.;
        if(kind<1.5){
          bool head=kind>.5;
          vec2 coord=head?uv*vec2(29.,12.):uv*vec2(21.,153.);
          float phi=uv.x*6.2831853;
          float dorsal=cos(phi);
          float stripe=abs(sin(phi+.78*sin(uv.y*95.+seed.x)+.21*grain.b));
          float saddle=(1.-smoothstep(.29,.49,stripe))*smoothstep(-.54,.28,dorsal);
          vec3 scale=scales(coord+grain.rg*.25);
          float keel=scale.z;
          vec3 fine=field(coord*3.11+seed+grain.rg);
          vec3 mottling=field(coord*.47+seed);
          vec3 T=normalize(cross(norm,abs(norm.y)<.94?vec3(0.,1.,0.):vec3(1.,0.,0.)));
          vec3 B=cross(norm,T);
          vec3 n=normalize(norm+T*scale.x*.92+B*scale.y*.93+.208*fine);
          vec3 reflectDir=reflect(-V,n);
          vec3 env=texture2D(sky,vec2(.5,.45)+reflectDir.xy*vec2(.435,.39)).rgb;
          float key=max(0.,dot(n,K));
          float bounce=max(0.,dot(n,under));
          float edge=pow(1.-clamp(dot(V,n),0.,1.),2.7);
          float rim=pow(1.-clamp(dot(V,norm),0.,1.),2.);
          float wet=pow(max(.0,dot(reflectDir,K)),34.)+.84*pow(max(.0,dot(reflectDir,under)),71.);
          float shine=smoothstep(.44,.9,keel)*(.37+grain.r*.49);
          vec3 dark=vec3(.009,.015,.012),jade=vec3(.103,.18,.077);
          float flake=clamp(.29+.71*saddle-.46*mottling.g-.26*grain.b,0.,1.);
          vec3 base=mix(jade,dark,flake);
          if(head){
            float streak=bell((dorsal+.51-.61*uv.y)*4.28)*(1.-smoothstep(.48,.66,uv.y));
            float lip=smoothstep(.21,.63,-dorsal);
            base=mix(vec3(.159,.186,.083),dark,clamp(.29+.69*streak+.29*mottling.r,0.,1.));
            base+=vec3(.22,.175,.085)*lip*(.7+.67*fine.g);
          }else{
            base+=vec3(.18,.151,.059)*bell((stripe-.46)*13.);
            base=mix(base,vec3(.284,.286,.16)*(.68+.47*grain.x),smoothstep(.43,.88,-dorsal)*.81);
          }
          base*=keel*(.95+.34*grain.r+.57*fine.b);
          col=base*(.39+key*1.14+.37*bounce+.19*breath);
          col+=env*(.27*edge+.25*shine)+vec3(.76,.95,.73)*wet;
          col+=vec3(.61,.88,.42)*(.15*edge+.34*rim)*(.33+.88*key+.31*breath);
          col+=vec3(.14,.29,.011)*bounce*(.22+.26*keel+.23*breath);
          float vein=pow(max(.0,cos(11.*phi+4.1*sin(uv.y*72.+seed.x)+.68*fine.b)),17.);
          float travelling=bell((progress-.18*time+.39)*12.)+bell((progress-.23*time+.57)*14.);
          col+=vec3(.49,1.,.071)*(.14+breath*.41+travelling)*(.052+.99*vein)*shine;
          if(!head){
            float torn=field(P.xy*21.+seed+time*.42).g+.32*mottling.x;
            col+=vec3(.15,.42,.068)*(.21+rim)*max(0.,torn+.34);
            alpha=mix(.59,1.,smoothstep(-.42,.24,torn+.32*front));
          }
          if(head && kind>1.1)col=mix(vec3(.069,.089,.031),col,.82);
        }else if(kind<2.5){
          vec2 iris=uv;
          float rad=length(iris);
          float stripe=sin(atan(iris.y,iris.x+.00001)*38.+.6*sin(rad*24.)+grain.g*2.);
          col=mix(vec3(.76,.48,.039),vec3(.73,.98,.15),smoothstep(.28,.93,rad));
          col*=.93+.23*stripe+.19*grain.x+.3*breath;
          col=mix(col,vec3(.012,.031,.006),smoothstep(.63,.92,rad));
          float slit=length(iris*vec2(1./(.225-.065*breath),1.34));
          col*=.012+.988*smoothstep(.78,1.14,slit);
          col+=vec3(.92,1.,.94)*bell(length(iris-vec2(-.23,-.32))*5.8);
          col+=vec3(.54,.86,.39)*bell(length(iris-vec2(.42,.25))*10.);
        }else if(kind<3.5){
          float r=length(uv);
          col=mix(vec3(.003,.007,.004),vec3(.139,.159,.076),.61*smoothstep(.4,.99,r));
        }else if(kind<3.9){
          float rim=pow(max(0.,1.-abs(dot(norm,V))),3.);
          float ridge=.32+.41*abs(sin(15.*uv.x+2.8*uv.y))+.3*grain.x;
          float wet=pow(max(0.,dot(reflect(-V,norm),K)),26.);
          vec3 gum=vec3(.22,.069,.034)+vec3(.039,.091,.004)*grain.y;
          col=kind>3.8?gum*ridge:vec3(.024,.009,.002)+.36*gum*ridge;
          col+=vec3(.19,.186,.081)*rim*(.37+.25*grain.g)+vec3(.75,.6,.15)*wet;
        }else{
          float edge=pow(max(0.,1.-abs(dot(V,norm))),2.);
          if(kind<4.5){
            float enamel=clamp(dot(norm,K)*.52+.35+edge,0.,1.);
            col=mix(vec3(.274,.249,.128),vec3(.97,.96,.713),enamel)+breath*vec3(.08,.14,.024);
          }else col=vec3(.128,.054,.027)+vec3(.67,1.,.19)*(.28*edge+.58*max(0.,dot(norm,K)));
        }
        float back=smoothstep(-.197,.08,P.z);
        col=mix(vec3(.114,.238,.091),col,.4+.6*back);
        col+=vec3(.41,.98,.20)*bell((spirit+.068)*21.);
        float a=alpha*appear*mask*life*(.82+.18*back);
        gl_FragColor=vec4(min(vec3(1.),col)*a,a);
      }`;
    const p=gl.createProgram();
    for(const [kind,text] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const stage=gl.createShader(kind);
      gl.shaderSource(stage,text);gl.compileShader(stage);gl.attachShader(p,stage);gl.deleteShader(stage);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return null;}
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,'sky'),2);
    const locations=Object.fromEntries(['blade','view','time','seed','breath','life','extension'].map(k=>[k,gl.getUniformLocation(p,k)]));
    const attrs=['pos','normal','surface'].map(k=>gl.getAttribLocation(p,k));
    return {p,attrs,locations,verts:gl.createBuffer(),indices:gl.createBuffer()};
  }
  // A filamented wake behind the rising coils. Air gaps and cold
  // highlights travel up the scales, then dissolve back into vapour.
  function vaporBank(){
    const side=144,c=document.createElement('canvas');c.width=c.height=side;
    const brush=c.getContext('2d'),pixels=brush.createImageData(side,side);
    const random=Float32Array.from({length:4096},Math.random);
    const sample=(x,y)=>random[(Math.floor(x)&63)+64*(Math.floor(y)&63)];
    const noise=(x,y)=>{
      const s=smooth(x-Math.floor(x)),t=smooth(y-Math.floor(y));
      return (1-t)*((1-s)*sample(x,y)+s*sample(x+1,y))+t*((1-s)*sample(x,y+1)+s*sample(x+1,y+1));
    };
    for(let i=0;i<side;i++)for(let j=0;j<side;j++){
      const a=2*i/side-1,b=2*j/side-1;
      const edge=max(0,1-a*a-b*b);
      if(!edge)continue;
      let x=a*3.1,y=b*4.52,n=0;
      for(let k=0;k<6;k++){
        const v=noise(x,y)-.5;n+=v*.63**k;
        const oldX=x;
        x=x*1.36-y*1.54+v*.81;y=oldX*1.54+y*1.36+v;
      }
      const silver=smooth(.54+n),p=(i+j*side)*4;
      pixels.data[p]=46+123*silver;pixels.data[p+1]=133+102*silver;
      pixels.data[p+2]=6+59*silver;pixels.data[p+3]=198*edge*edge*smooth(.51+n);
    }
    brush.putImageData(pixels,0,0);
    return c;
  }
  let trail;
  function fumes(rings,x,y,H,t,life,extension,breath){
    const {hand,seed}=scene;
    ctx.save();
    const stop=rings.length-1;
    for(let j=0;j<137;j++){
      const s=(j+.37)/137;
      const along=s*.846;
      const age=extension-along;
      if(age<-.11)continue;
      const index=Math.floor(stop*s),point=rings[index];
      const [a,b,z]=point.p;
      const zoom=1/(1-.86*z),r=point.r*H*zoom;
      let xx=x+H*zoom*a,yy=y+H*(.5+(b-.5)*zoom);
      const arc=hand*(s*57.+t*1.94+seed[1]);
      const dir=(j%2?1:-1);
      const dissolve=bell((age-.031)*8.1)+(1-life)*.93;
      const glowPower=smooth((age+.11)*6.)*life;
      const g=smooth((.9-s)*11.)*(.37+.17*sin(arc))*(1.+breath*.17);
      const drift=.81*sin(arc)+.69*dir;
      const excess=1+sin(j*31.2+seed[0])*.39;
      xx+=r*drift;yy+=r*(.91*cos(arc)+.59*dir-.92*dissolve);
      const radius=r*(2.61+1.36*dissolve+.41*breath)*excess;
      ctx.save();ctx.translate(xx,yy);ctx.rotate(arc*.5+s*8.6);
      radiance(trail,0,0,radius,g*glowPower*(.44+.44*dissolve),radius*.68);
      ctx.restore();
      if(j%3===0){
        const age=(t*.66+4.33*s)%1.;
        const f=glowPower*sin(PI*age)*(.71+.23*cos(arc));
        const sx=xx+4*r*sin(j*21.+age*1.29)*age;
        const sy=yy-r*age*5.7;
        radiance(glow,sx,sy,6.9*excess,f);
      }
    }
    ctx.restore();
  }
  // Canvas fallback uses the very same projected anatomy. Sort a
  // coarser set of faces back-to-front and light them in view space.
  function drawViperMesh(vertices,parts,H,x,y,life,extension,breath){
    const faces=[];
    const project=(at)=>{
      const z=vertices[at+2],k=1/(1-.86*z);
      return [x+H*k*vertices[at],y+H*(.5+(vertices[at+1]-.5)*k),z];
    };
    const head=scene.hand;
    for(const {offset,m,n,tag} of parts){
      const step=tag===0?2:tag===2?1:2;
      for(let i=0;i<m;i+=step)for(let j=0;j<n;j+=step){
        const base=offset+i*(n+1)+j,I=min(m-i,step)*(n+1),J=min(n-j,step);
        const mid=(base+Math.floor(min(m-i,step)/2)*(n+1)+Math.floor(J/2))*10;
        const z=vertices[mid+2],nz=vertices[mid+5];
        if((tag===0||tag===1||tag===1.2||tag===2)&&nz<-.32)continue;
        const p=vertices[mid+9],delta=extension-p;
        if(delta<-.038)continue;
        const visible=z<0?smooth((Math.abs(vertices[mid])-.019)*64.):1.;
        if(!visible)continue;
        const pts=[base,base+I,base+I+J,base+J].map(v=>project(v*10));
        const key=clamp(-.44*vertices[mid+3]-.79*vertices[mid+4]+.31*nz);
        const rim=(1.-Math.abs(nz))**3;
        const u=vertices[mid+6],v=vertices[mid+7];
        const grain=sin(817*u+309*v+head),stripe=cos(13*u+sin(56*v));
        const glint=clamp(.52*key+.48*nz)**12;
        const light=clamp(.082+.35*key+.32*rim+.35*glint+.091*stripe+.043*grain+.12*breath);
        const amp=tag===0?.86:1;
        let color=[6+light*98,14+light*174,4+light*51];
        if(tag===2){
          const pupil=Math.hypot(u*4.3,v*1.29)<1;
          color=pupil?[6,12,1]:[189,236,48];
        }else if(tag===3)color=[6,13,5];
        else if(tag===3.7||tag===3.86)color=[26+light*29,11,8];
        else if(tag===4)color=[134+light*125,146+light*110,85+light*89];
        else if(tag===5)color=[97,98,21];
        const alpha=amp*visible*smooth((delta+.032)/.133);
        if(alpha>.01)faces.push({pts,alpha,z,color:'rgb('+color.map(Math.round).join(',')+')'});
      }
    }
    faces.sort((a,b)=>a.z-b.z);
    ctx.save();ctx.globalCompositeOperation='source-over';ctx.lineWidth=.75;ctx.lineJoin='round';
    for(const {pts,color,alpha} of faces){
      ctx.globalAlpha=clamp(alpha*life);
      ctx.fillStyle=ctx.strokeStyle=color;
      ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<4;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.restore();
  }
  // Sweep cross sections along the spine using a transported normal.
  // The jaw, sockets and fangs are assembled in the head's local frame.
  function familiar(w,h,hand){
    const add=(a,b,f=1)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
    const sub=(a,b)=>add(a,b,-1);
    const mult=(p,s)=>[p[0]*s,p[1]*s,p[2]*s];
    const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
    const unit=v=>mult(v,1/max(.000001,Math.hypot(...v)));
    const tau=2*PI,phone=w<650,rows=!shader?.viper?84:phone?107:146,sides=phone?14:18;
    const parts=[];
    const vertices=new Float32Array(10*9400),faces=new Uint16Array(6*9400);
    let count,index;
    function grid(m,n,point,tag,progress,tex){
      const offset=count,stride=n+1;
      if(!shader?.viper)parts.push({offset,m,n,tag});
      for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
        const u=i/m,v=j/n;
        const p=point(u,v,i,j);
        const data=count++*10;
        vertices.set(p,data);
        const coord=tex?tex(u,v):[v,u];
        vertices[data+6]=coord[0];vertices[data+7]=coord[1];vertices[data+8]=tag;
        vertices[data+9]=typeof progress==='number'?progress:progress(u);
        if(i&&j){
          const b=count-1,a=b-stride;
          faces[index++]=a-1;faces[index++]=a;faces[index++]=b;
          faces[index++]=a-1;faces[index++]=b;faces[index++]=b-1;
        }
      }
      const pointAt=(i,j)=>{
        const at=(offset+i*stride+j)*10;
        return [vertices[at],vertices[at+1],vertices[at+2]];
      };
      for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
        const f=sub(pointAt(min(m,i+1),j),pointAt(max(0,i-1),j));
        const a=sub(pointAt(i,j===n?1:j+1),pointAt(i,j===0?n-1:j-1));
        const nrm=unit(cross(a,f));
        vertices.set(nrm,(offset+i*stride+j)*10+3);
      }
    }
    const seed=rnd(1,22),reach=rnd(.269,.357),coil=rnd(.19,.29),twist=rnd(-.11,.1);
    const width=rnd(.93,1.063);
    const eyes=[];
    function headFrame(t,x,H){
      const squeeze=smooth((w/H-.39)/.53);
      const outer=.122+(.072+reach*.125)*squeeze,range=outer/(reach+.02);
      const strike=.72*bell((t-5.83)/.31)+bell((t-8.13)/.262);
      const sway=sin(t*1.75+seed);
      const turn=.932+.184*sin(t*1.42+seed)+twist-.36*strike;
      const dip=.174+.081*sin(t*1.63+seed+2.)+.146*strike;
      const length=.111*width*(.725+.275*squeeze)*min(1,(w/H)/.446);
      const head=[hand*(outer+.025*range*sway-(.036+.009*squeeze)*strike),
        .301+.041*cos(t*1.54+seed)+.054*strike,.105+.016*sway+.211*strike];
      // Reserve the projected cheek width, smoothly steering the neck
      // inwards before the face reaches a portrait display's edge.
      const half=min(x,w-x)/H;
      const limit=.864*half*(1.-.86*head[2])-.72*length;
      const excess=hand*head[0]-limit;
      head[0]-=.5*hand*(excess+sqrt(excess*excess+.000088));
      const forward=[-hand*sin(turn)*cos(dip),sin(dip),cos(turn)*cos(dip)];
      const right=unit(cross([0,1,0],forward)),down=cross(forward,right);
      const roll=hand*(.108+.137*sin(seed+t*1.27));
      const X=add(mult(right,cos(roll)),down,sin(roll)),Y=cross(forward,X);
      const skull=(a,b,c)=>add(add(add(head,X,a*length),Y,b*length),forward,c*length);
      return {squeeze,outer,range,strike,sway,length,head,skull};
    }
    // A bead forms right at each fang. Sample release in the moving jaw's
    // local frame, so a dropped frame cannot change the flight path.
    const bites=[5.83,8.13].flatMap(peak=>[-1,1].map(side=>({
      side,at:peak+.035+.035*sin(peak*7.+side*2.+seed),
      speed:.24+.06*cos(peak+side*5.+seed),phase:seed+side*2.2+peak
    })));
    function venom(t,x,top,H){
      for(const {side,at,speed,phase} of bites){
        const age=t-at;
        if(age<-.245||age>.597)continue;
        const dt=max(0,age),fill=smooth((age+.245)/.224);
        const {skull,length,strike}=headFrame(min(t,at),x,H);
        const tip=skull(.258*side,.131+.493*strike,.765);
        const z=tip[2]+dt*speed*.78,zoom=1/(1-.86*z);
        const r=H*zoom*length*.036*fill;
        const u=1.-exp(-3.8*dt);
        const a=fill*smooth((.597-age)/.231);
        const px=x+H*zoom*(tip[0]+(.036*side-.20*hand)*speed*u);
        const py=top+H*(.5+zoom*(tip[1]-.5+length*.105*fill+.15*dt+.805*dt*dt));
        const neck=r*2.75*(1.-smooth(dt/.073));
        pearl(px,py,r,neck,phase,a);
        radiance(glow,px,py,r*4.6,.52*a);
        if(dt>.024){
          const d=smooth((dt-.024)/.154);
          pearl(px+H*.008*side*d,py-H*.056*d,r*.41,r*.38*(1.-d),phase+.5,a*d);
        }
      }
    }
    return function pose(t,x,top,H,life,breath,extension){
      count=index=0;eyes.length=parts.length=0;
      const {squeeze,outer,range,strike,sway,length,head,skull}=headFrame(t,x,H);
      // Wind twice around the blade and peel away from its far side.
      // A uniform cubic spline at the transition prevents kinks when
      // the head lunges. The tail stays inside the glowing contact point.
      const spine=[];
      const size=.598+.402*squeeze;
      const drift=.018*sin(t*1.54+seed),wobble=.053*sin(t*1.094+seed);
      for(let i=0;i<=24;i++){
        const u=i/24;
        const theta=-1.51+u*13.06+.17*sin(8.3*u+seed+t*1.34);
        const radius=(.088+.092*u+.04*sin(4.71*u+seed+t*.88)+.22*(coil-.24))*smooth(u*9.1);
        const spiral=cos(theta)*radius+.009*sin(15*u+t*1.5);
        const z=sin(theta)*(.041+.65*radius);
        const y=.853-.41*u+(.024+.02*u)*sin(theta-.56)*smooth(10*u)+wobble*u*.49;
        spine.push([hand*size*spiral,y,z]);
      }
      const k=min(outer+.084*size,.850*min(x,w-x)/H-.026-.009*strike);
      spine.push([hand*(outer*.69+.005),.412+wobble*.52,-.129]);
      spine.push([hand*(outer*.96+.026*range),.428+.35*wobble,-.13]);
      spine.push([hand*(k+.41*drift),.406+drift*.48,-.106]);
      spine.push([hand*(k+.021*range+.36*drift),.338+drift,-.044+.032*strike]);
      spine.push([hand*(k+.024*sway*range),head[1]-.026,.041+.126*strike]);
      spine.push(skull(0,0,-.65),skull(0,0,-.28),skull(0,0,-.108));
      const last=spine.length-3;
      const rings=[];
      const bezier=(u)=>{
        const i=min(last-1,Math.floor(u*last)),q=u*last-i,v=1-q;
        const p0=spine[i],p1=spine[i+1],p2=spine[i+2],p3=spine[i+3];
        const f0=v*v*v/6,f1=(4-6*q*q+3*q*q*q)/6,f2=(4-6*v*v+3*v*v*v)/6,f3=q*q*q/6;
        return [p0[0]*f0+p1[0]*f1+p2[0]*f2+p3[0]*f3,p0[1]*f0+p1[1]*f1+p2[1]*f2+p3[1]*f3,
          p0[2]*f0+p1[2]*f1+p2[2]*f2+p3[2]*f3];
      };
      const axis=Array.from({length:rows+1},(_,i)=>bezier(i/rows));
      let normal=[0,-1,0],distance=0;
      for(let i=0;i<=rows;i++){
        const u=i/rows,p=axis[i],T=unit(sub(axis[min(i+1,rows)],axis[max(0,i-1)]));
        const side=unit(cross(T,normal));
        normal=cross(side,T);
        const r=(.004+.031*smooth(u*3.66)+.0018*sin(u*17.1+seed)-.007*smooth((u-.61)/.29))*
          (.731+.269*squeeze)*width*(1+.032*cos(t*3.-u*24.));
        if(i)distance+=Math.hypot(...sub(axis[i],axis[i-1]));
        rings.push({p,side,normal,r,dist:distance});
      }
      for(const ring of rings)ring.dist/=distance;
      grid(rows,sides,(u,v,i)=>{
        const {p,side,normal,r}=rings[i];
        const theta=v*tau+.15*sin(12*u+t*.77),keel=1.+.021*cos(6.*theta+.21*cos(u*64.));
        return add(add(p,normal,cos(theta)*r*keel),side,sin(theta)*r*keel);
      },0,u=>.846*u,(u,v)=>[v,rings[Math.round(u*rows)].dist]);
      const gape=.016+.012*breath+.62*strike;
      function profile(u){
        const nose=sqrt(max(.00001,1.-smooth((u-.875)/.127)));
        return (.268+.32*bell((u-.347)*4.43)+.043*bell((u-.677)*5.7))*
          nose*(.51+.49*smooth(u/.3));
      }
      function skullPart(u,v,jaw){
        const a=tau*v,side=sin(a),c=cos(a);
        let z=-.402+u*1.504;
        const front=smooth((u-.208)/.58);
        const round=sqrt(max(.0001,1.-smooth((u-.845)/.157)));
        let x=profile(u)*side;
        let y;
        const lip=.139-.046*front+.032*bell((u-.625)*7.);
        if(jaw){
          x*=.94;
          y=lip+.091*round-(.112-.02*front)*c*round;
          const length=max(.0,z-.025);
          y+=sin(gape)*length;
          z-=(1.-cos(gape))*length;
        }else{
          const brow=bell((u-.576)*11.)*bell((Math.abs(side)-.869)*4.);
          const thickness=.405+.105*bell((u-.342)*4.)-.069*front;
          const ridge=.042*bell((u-.71)*6.)*bell(side*4.);
          y=lip-((.50+.535*c)*thickness+.108*brow+ridge)*round;
          x*=1.082-.086*c-.128*bell((u-.592)*11.)*bell(c*4.);
        }
        return skull(x,y,z);
      }
      grid(33,32,(u,v)=>skullPart(u,v,false),1,.86);
      grid(21,24,(u,v)=>skullPart(u,v,true),1.2,.866);
      // Receding throat and reflected gum lines. Leave actual openings
      // between jaws and fangs so the background shows on either side.
      grid(14,28,(u,v)=>{
        const a=v*tau,open=sin(gape)*u;
        const z=-.224+.694*u;
        return skull((.481-.118*u)*sin(a),.124+.211*open-(.069+.264*open)*cos(a),
          z-.151*cos(a)*cos(a)*u);
      },3.7,.868);
      for(const lower of [0,1])grid(15,24,(u,v)=>{
        const a=v*tau,lip=.118+.038*bell((u-.33)*5.)-.019*u;
        const z=.105+.931*u,r=.85*profile((z+.402)/1.504);
        return skull(r*sin(a),lip+lower*z*sin(gape)+(.036+.018*sin(a*3.))*cos(a),
          lower?z*cos(gape):z);
      },3.86,.873);
      function oval(a,b,c,rx,ry,rz,tag,side=0){
        grid(12,18,(u,v)=>{
          const theta=(u-.5)*PI*.999,phi=v*tau;
          const x=rx*cos(theta)*sin(phi),y=-ry*cos(theta)*cos(phi),z=rz*sin(theta);
          const tilt=side*.65;
          return skull(a+cos(tilt)*x+sin(tilt)*z,b+y,c+cos(tilt)*z-sin(tilt)*x);
        },tag,.86,(u,v)=>[cos((u-.5)*PI)*sin(v*tau),-cos((u-.5)*PI)*cos(v*tau)]);
      }
      for(const side of [-1,1]){
        oval(.376*side,-.114,.465,.129,.106,.076,3,side);
        oval(.413*side,-.11,.503,.091,.076,.081,2,side);
        oval(.227*side,-.094,.971,.047,.032,.029,3,side);
        oval(.306*side,-.028,.785,.036,.029,.035,3,side);
        const p=skull(.448*side,-.109,.543);
        const zoom=1/(1-.86*p[2]);
        eyes.push([x+p[0]*zoom*H,top+(.5+(p[1]-.5)*zoom)*H,H*zoom*length]);
        if(strike>.012){
          const origin=.069,fang=.062+.493*strike;
          grid(13,9,(u,v)=>{
            const r=(1-u*.997)*.055;
            return skull((.233+.025*u)*side+r*sin(v*tau),origin+u*fang,
              .918+.052*sin(PI*u)-.153*u*u+r*cos(v*tau));
          },4,.87);
          for(let i=0;i<4;i++)grid(4,5,(u,v)=>{
            const r=.018*(1-u*.998);
            return skull(side*(.276+.021*i)+r*sin(v*tau),.139+.134*u*strike,.715-i*.083-.05*u+r*cos(v*tau));
          },4,.87);
        }
      }
      const dart=.81*bell((t-4.76)/.31)+.84*bell((t-6.68)/.34)+.68*bell((t-8.88)/.31);
      if(dart>.024){
        for(const sign of [-1,1])grid(16,7,(u,v)=>{
          const r=.014*(1-u*.94),branch=smooth((u-.59)/.41);
          return skull(r*sin(v*tau)+.131*sign*branch*dart+.07*sin(u*4.5+t*14.)*u*dart,
            .139+r*cos(v*tau)+dart*u*(.23+.071*sin(u*6.+t*21.)),1.022+u*dart*.83);
        },5,.88);
      }
      if(shader?.viper){
        const {p,locations,attrs,verts,indices}=shader.viper;
        gl.useProgram(p);
        gl.bindBuffer(gl.ARRAY_BUFFER,verts);
        gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,count*10),gl.DYNAMIC_DRAW);
        for(let i=0;i<3;i++){
          gl.enableVertexAttribArray(attrs[i]);
          gl.vertexAttribPointer(attrs[i],i===2?4:3,gl.FLOAT,false,40,12*i);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,faces.subarray(0,index),gl.DYNAMIC_DRAW);
        gl.uniform2f(locations.view,w,h);gl.uniform3f(locations.blade,x,top,H);
        gl.uniform2fv(locations.seed,scene.seed);gl.uniform1f(locations.time,t);
        gl.uniform1f(locations.life,life);gl.uniform1f(locations.breath,breath);
        gl.uniform1f(locations.extension,extension);
        gl.enable(gl.DEPTH_TEST);
        gl.colorMask(false,false,false,false);
        gl.depthFunc(gl.LESS);
        gl.drawElements(gl.TRIANGLES,index,gl.UNSIGNED_SHORT,0);
        gl.colorMask(true,true,true,true);
        gl.depthFunc(gl.LEQUAL);
        gl.drawElements(gl.TRIANGLES,index,gl.UNSIGNED_SHORT,0);
        gl.disable(gl.DEPTH_TEST);
        for(const attr of attrs)gl.disableVertexAttribArray(attr);
        gl.useProgram(shader.p);
        gl.bindBuffer(gl.ARRAY_BUFFER,shader.quad);
        gl.enableVertexAttribArray(shader.attr);
        gl.vertexAttribPointer(shader.attr,2,gl.FLOAT,false,0,0);
      }else drawViperMesh(vertices,parts,H,x,top,life,extension,breath);
      fumes(rings,x,top,H,t,life,extension,breath);
      for(const [x,y,r] of eyes)radiance(glow,x,y,r*.285,life*.29*(.49+.53*breath)*smooth((extension-.859)*10.));
      if(shader)gl.uniform1i(shader.bead,1);
      venom(t,x,top,H);
    };
  }

  function renderer(){
    gl=liquid.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true});
    if(!gl||gl.isContextLost()||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return null;
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,source);gl.compileShader(part);gl.attachShader(p,part);gl.deleteShader(part);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return null;}
    gl.useProgram(p);
    const plane=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,plane);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    const attr=gl.getAttribLocation(p,'corner');
    gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attr);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    for(const [i,key] of ['lattice','glass','sky'].entries()){
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.uniform1i(gl.getUniformLocation(p,key),i);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      if(!i){
        const grain=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
      }
    }
    const viper=viperProgram();
    gl.useProgram(p);
    return {p,attr,quad:plane,viper,...Object.fromEntries(['view','bounds','seed','time','bead','drop','blade','flip'].map(key=>[key,gl.getUniformLocation(p,key)]))};
  }
  function texture(i,img){
    if(!shader)return;
    gl.activeTexture(gl.TEXTURE0+i);
    if(img.naturalWidth&&location.protocol!=='file:'){
      if(shader[i]===img.currentSrc)return;
      let map=img;
      if(i===2){
        // Mipmaps prevent the inverted silver blade from flickering in tiny beads.
        map=document.createElement('canvas');map.width=map.height=512;
        map.getContext('2d').drawImage(img,0,0,512,512);
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,map);
      if(i===2){
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      }
      shader[i]=img.currentSrc;
    }else{
      shader[i]=null;
      const blank=i===1?new Uint8Array(4):Uint8Array.of(89,123,46,255);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,blank);
    }
  }
  function quad(x,y,w,h){
    gl.uniform4f(shader.bounds,x,y,w,h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }

  function sprite(stops){
    const c=document.createElement('canvas');c.width=c.height=128;
    const pen=c.getContext('2d'),g=pen.createRadialGradient(64,64,0,64,64,64);
    for(const [at,color] of stops)g.addColorStop(at,color);
    pen.fillStyle=g;pen.fillRect(0,0,128,128);return c;
  }
  const glow=sprite([[0,'#eaffbb'],[.063,'#bcff73eb'],[.18,'#97ff357e'],[.49,'#57d71435'],[1,'#24930800']]);
  const haze=sprite([[0,'#99fa54b8'],[.37,'#58da3387'],[1,'#16520800']]);
  function radiance(img,x,y,r,alpha,ry=r){
    if(alpha<=.002||r<=.05)return;
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=clamp(alpha);
    ctx.drawImage(img,x-r,y-ry,r*2,ry*2);
  }
  function pearl(x,y,r,neck,phase,alpha,bubble=0){
    if(alpha<.016||r<.25||y-r-neck>scene.h||y+r<0)return;
    if(shader){
      gl.uniform4f(shader.drop,phase,alpha,min(1,neck/r),bubble);
      quad(x-r,y-r-neck,2*r,2*r+neck);
      return;
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=alpha;
    if(neck){
      ctx.beginPath();ctx.moveTo(x,y-r-neck);ctx.lineTo(x,y);
      ctx.strokeStyle='#abf16d';ctx.lineWidth=r*.25;ctx.stroke();
    }
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,bubble?'#38671930':'#4e8d13');
    g.addColorStop(.64,bubble?'#58972049':'#749f1c');
    g.addColorStop(.87,'#a1ef5e');g.addColorStop(1,'#163812');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,2*PI);ctx.fill();
    ctx.fillStyle='#f5ffe7';ctx.beginPath();ctx.arc(x-r*.26,y-r*.48,r*.21,0,2*PI);ctx.fill();
  }

  function emitters(w,h,size,flip){
    const falls=[],spray=[],bubbles=[],fog=[];
    // Calibrated against the fang tips, quillons and notches on the actual sword.
    const events=[1.255,2.178,4.853,5.826,8.15,9.407].map((tick,i)=>{
      const side=(i%2?1:-1)*(flip?-1:1),x=side<0?-.091:.087;
      const y=side<0?.798:.807,anchor=side<0?.264:.278;
      const splashes=Array.from({length:i===4?74:37},()=>{
        const phi=rnd(0,2*PI),speed=rnd(.13,.83);
        return {delay:rnd(0,.084),life:rnd(.11,.73),vx:sin(phi)*speed,vz:cos(phi)*speed,
          r:rnd(.00055,.00327),phase:rnd(0,14)};
      });
      return {tick,x,y,anchor,side,fall:rnd(.42,.58),phase:rnd(.1,15),r:rnd(.006,.010),splashes};
    });
    const sites=[[-.036,.317],[.032,.327],[-.036,.417],[.03,.468],[-.031,.65]];
    for(const [x,y] of sites){
      for(let start=rnd(.02,1.1)+y;start<9.66;start+=rnd(1.33,2.76)){
        falls.push({x,y,start,r:rnd(.004,.009),hold:rnd(.46,1.26),phase:rnd(0,12),edge:false});
      }
    }
    const ratio=max(.89,min(1.73,1.5*h/w));
    for(const [u,v] of [[.055,.22],[.21,.08],[.36,.032],[.754,.092],[.921,.31],[.982,.47],[.034,.68]]){
      const x=flip?1-u:u;
      const y=v/(1+(ratio-1)*(1-smooth((min(x,1-x)-.08)/.31)));
      const birth=1.18+v*5.68+rnd(.01,.61);
      for(let start=birth;start<9.82;start+=rnd(2.61,4.64)){
        falls.push({x,y,start,r:rnd(.008,.017),hold:rnd(.75,1.86),phase:rnd(0,20),edge:true});
      }
    }
    for(let j=0;j<4;j++){
      const t=events[[0,1,3,4][j]].tick;
      const sign=j%2?1:-1;
      for(let i=0;i<42;i++){
        const z=rnd(.04,.68);
        const side=i%3?sign:-sign;
        spray.push({start:t+rnd(.0,.27),speed:rnd(.14,.68)*side,up:rnd(.33,.94),
          drag:rnd(.65,1.34),z,r:rnd(.67,3.47),phase:rnd(0,15)});
      }
    }
    for(let i=0;i<min(222,99+w*.07);i++){
      const z=Math.random()**2;
      const x=(i%2?1:-1)*rnd(.16,.57);
      const start=rnd(.86,9.77);
      bubbles.push({x,start,z,life:rnd(1.42,4.19),phase:rnd(0,19),speed:rnd(.11,.38),
        r:(.0015+z*.0081)*size*rnd(.33,1.12)});
    }
    if(!shader)for(let i=0;i<55;i++){
      fog.push({x:rnd(.0,.27)*(i%2?1:-1),y:rnd(.0,1.29),r:rnd(.15,.42)*size,v:rnd(.013,.096),phase:rnd(.1,7.2)});
    }
    return {falls,spray,bubbles,fog,events};
  }

  function spit(t,cx,top,H){
    const {events}=scene;
    for(const hit of events){
      const age=t-hit.tick;
      if(age<-1.56||age>1.71)continue;
      const x=cx+hit.x*H,y=top+hit.y*H;
      if(age<0){
        const hanging=smooth((age+1.41)/.84);
        const u=clamp((age+hit.fall)/hit.fall);
        const r=hit.r*H*(.27+.73*hanging);
        const thick=1-smooth(u*3.34);
        const gap=.031*hanging+(hit.y-hit.anchor-.031)*u*u;
        const height=top+H*(hit.anchor+gap);
        const neck=max(0,gap*H-r*.62)*thick;
        const opacity=smooth((age+1.45)*3.16);
        pearl(x,height,r,neck,hit.phase,opacity);
        radiance(glow,x,height,r*5.,opacity*.54);
        if(u>.24&&u<.98){
          const f=clamp((u-.21)/.82),d=height-H*hit.r*(1.72+u*.95);
          pearl(x+H*.0018*sin(f*9.),d,r*.33,r*.78*(1.-f),hit.phase+.2,opacity*smooth(f*6.));
        }
      }else{
        const contact=bell((age-.061)/.128);
        radiance(glow,x,y,H*.205,contact*.96,.067*H);
        radiance(glow,x,y,H*.064,contact*.92,.019*H);
        for(const s of hit.splashes){
          const dt=age-s.delay;
          if(dt<=0||dt>s.life)continue;
          const u=dt/s.life,fade=smooth((1-u)*2.63)*smooth(15*u);
          const v=(1-exp(-2.3*dt))*.435;
          const z=s.vz*v,zoom=1/(1.-z);
          const xx=x+H*s.vx*v*zoom,yy=y+H*(dt*(dt-s.life)*.93+.26*z)*zoom;
          const radius=H*s.r*zoom;
          pearl(xx,yy,radius,radius*(1.-smooth(u*3.56)),s.phase,fade*.96);
          if(s.r>.00172)radiance(glow,xx,yy,radius*5,fade*.34);
        }
        for(let i=0;i<3;i++){
          const u=age-i*.119;
          if(u<0||u>1.22)continue;
          const r=H*(.009+.122*(1.-exp(-2.9*u)));
          const fade=smooth(u/.092)*smooth((1.22-u)/.93);
          ctx.save();ctx.globalCompositeOperation='lighter';
          for(let n=0;n<7;n++){
            const a=n*.91+hit.phase+.03*u;
            ctx.strokeStyle=(n%2)?'#88f040':'#daff80';
            ctx.globalAlpha=fade*(shader?.26:.59)*(.69+.29*sin(n*7.19+hit.phase));
            ctx.lineWidth=max(.53,H*.00145)*(1-.41*u);
            ctx.beginPath();ctx.ellipse(x,y,r,.218*r,hit.side*.13,a,a+.37+.22*sin(i*4.8+n));ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
  }

  function drops(t,cx,top,H){
    const {w,h,size,falls,spray,bubbles}=scene;
    const power=smooth(t/.64)*smooth((11.74-t)/1.74);
    for(const f of bubbles){
      const age=t-f.start;
      if(age<=0||age>=f.life)continue;
      const a=power*smooth(age/.48)*smooth((f.life-age)/.79);
      const x=w*(.5+f.x)+size*(.048*sin(f.phase+age*1.33)+.024*cos(2.46*age+f.phase));
      const y=h*1.04-age*size*f.speed;
      const r=f.r*(1.+.23*age);
      if(y-r>h||y+r<0)continue;
      radiance(glow,x,y,r*4,.21*a);
      pearl(x,y,r,0,f.phase,a*(.59+f.z*.37),1);
    }
    for(const f of falls){
      const age=t-f.start;
      if(age<0)continue;
      const x=f.edge?w*f.x:cx+f.x*H;
      const base=f.edge?h*f.y:top+f.y*H;
      const dt=max(0,age-f.hold);
      const r=f.r*(f.edge?size:H)*(.21+.79*smooth(age/f.hold));
      const y=base+r*smooth(age/f.hold)*3.3+dt*dt*(f.edge?h*.97:H*1.65);
      const neck=2.74*r*smooth(age/f.hold)*(1.-smooth(dt/.184));
      const a=power*smooth(age/.21)*(f.edge?1:smooth((top+.85*H-y)/(.03*H)));
      pearl(x,y,r,neck,f.phase,a);
      radiance(glow,x,y+r*.53,r*3.7,a*.43);
    }
    for(const f of spray){
      const age=t-f.start;
      if(age<=0||age>2.06)continue;
      const u=(1-exp(-f.drag*age))/f.drag;
      const zoom=1/(1-.84*u*f.z);
      const x=cx+size*f.speed*u*zoom;
      const y=top+.823*H+size*(.53*age*age-f.up*u)*zoom;
      if(x<0||x>w||y>h||y<0)continue;
      const a=power*smooth(age/.093)*smooth((1.88-age)/.83);
      const r=f.r*zoom;
      pearl(x,y,r,0,f.phase,a);
      radiance(glow,x,y+r*.5,r*3.9,a*.41);
    }
  }
  function bloom(t,cx,top,H){
    const charge=smooth(t/.41)*smooth((11.62-t)/1.71);
    const flow=top+H*(.23+.61*smooth(t/1.26));
    const gem=top+H*.233;
    const pulse=bell((t-.31)/.37)+.46*bell((t-5.83)/.46)+.72*bell((t-8.15)/.28);
    const a=charge*(.54+.19*sin(t*2.3)+.37*pulse);
    radiance(glow,cx,flow,.4*H,.73*bell((t-.71)/.69));
    radiance(glow,cx,gem,.128*H,a*.61);
    for(const sign of [-1,1])radiance(glow,cx+sign*.0078*H,gem-.005*H,.022*H,a);
    radiance(glow,cx+H*.005,top+H*.037,.091*H,a);
    radiance(glow,cx,gem,.59*H,pulse,.006*H);
    radiance(haze,cx,top+H*.55,H*.14,a*.27,H*.41);
    const tip=top+H*.843;
    radiance(haze,cx,tip,H*.35,a*.38,H*.082);
    for(let j=0;j<4;j++){
      const hit=bell((t-scene.spray[42*j].start-.11)/.23);
      radiance(glow,cx,tip,.28*H,hit*.77,.11*H);
    }
    for(const side of [-1,1]){
      for(let i=0;i<8;i++){
        const y=top+H*(.296+i*.072);
        const peak=sin(t*2.6-i*.85+side);
        radiance(glow,cx+H*side*.027,y,.061*H,a*max(0,peak)**7);
      }
    }
  }
  function fallback(t){
    const {w,h,size,fog,flip}=scene;
    const a=smooth(t/2.21)*smooth((11.3-t)/2.16);
    if(film.naturalWidth){
      ctx.save();
      ctx.globalCompositeOperation='source-over';
      if(flip){ctx.translate(w,0);ctx.scale(-1,1);}
      ctx.globalAlpha=a*.86;
      ctx.drawImage(film,0,0,w,h);
      ctx.globalCompositeOperation='destination-in';
      const y=h*(t-.48)*.181,grad=ctx.createLinearGradient(0,y-h*.21,0,y+h*.11);
      grad.addColorStop(0,'#fff');grad.addColorStop(1,'#fff0');
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);ctx.restore();
    }
    for(const f of fog){
      const x=f.x*w+(f.x<0?w:0)+size*.09*sin(t+f.phase);
      const y=(f.y-t*f.v)*h;
      radiance(haze,x,y,f.r,a*(.071+.06*cos(f.phase+t)),f.r*1.37);
    }
  }
  function render(t){
    const {w,h,img}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const cx=rect.left+rect.width*.5,top=rect.top,H=rect.height;
    ctx.clearRect(0,0,w,h);
    if(shader){
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(shader.blade,cx,top,H);
      gl.uniform1f(shader.time,t);
      gl.uniform1i(shader.bead,0);
      quad(0,0,w,h);
    }else fallback(t);
    const life=smooth((t-1.51)/1.17)*smooth((10.38-t)/1.6);
    const breath=.52*bell((t-5.82)/.4)+bell((t-8.11)/.38)+.28*bell((t-4.82)/.36);
    const extension=1.12*smooth((t-1.51)/3.41)-.63*smooth((t-9.12)/1.42);
    if(life>.001)scene.pose(t,cx,top,H,life,breath,extension);
    else if(shader)gl.uniform1i(shader.bead,1);
    drops(t,cx,top,H);
    spit(t,cx,top,H);
    bloom(t,cx,top,H);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);scene=null;
    screen.classList.remove('is-active');
    liquid.width=liquid.height=motes.width=motes.height=1;
  }
  function update(now){
    if(!scene)return;
    const t=max(0,(now-scene.start)/1000);
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(update);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(6.16);scene.still=true;}
      screen.style.opacity=String(.66*smooth(t/.53)*smooth((2.2-t)/.74));
    }else{
      screen.style.opacity=String(smooth(t/.12)*smooth((12-t)/1.53));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/venom.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,size=min(w,h),flip=Math.random()<.5;
    const seed=[rnd(0,88),rnd(0,88)];
    if(!film.src)film.src='./assets/armory/venom-overlay.webp';
    const scale=min(devicePixelRatio||1,2,sqrt(1550000/(w*h)));
    motes.width=Math.round(w*scale);motes.height=Math.round(h*scale);
    ctx.setTransform(motes.width/w,0,0,motes.height/h,0,0);
    if(!shader)shader=renderer();
    if(shader){
      const ratio=min(scale,sqrt(1190000/(w*h)));
      liquid.width=Math.round(w*ratio);liquid.height=Math.round(h*ratio);
      gl.viewport(0,0,liquid.width,liquid.height);
      gl.uniform2f(shader.view,w,h);
      gl.uniform2fv(shader.seed,seed);
      gl.uniform1f(shader.flip,flip?1:0);
    }
    const hand=flip?-1:1;
    if(!trail)trail=vaporBank();
    scene={w,h,size,img,flip,seed,hand,...emitters(w,h,size,flip),pose:familiar(w,h,hand),last:0};
    const pending=scene;
    [film,img].forEach((image,index)=>{
      texture(index+1,image);
      if(!image.naturalWidth)image.decode().then(()=>{
        if(scene===pending){texture(index+1,image);scene.still=false;}
      }).catch(()=>{});
    });
    scene.start=performance.now();
    if(event.detail&&!reduce.matches){
      const side=hand*rnd(.19,.31);
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.42,-side*.41],[1.25,-side],[1.61,.13*side],[2.18,side],[3.54,.23*side],
        [4.85,-.73*side],[5.66,side],[6.04,side*.28],[6.93,-side*.61],[7.62,side],
        [8.15,side*.32],[8.79,-side],[9.41,side*.77],[10.42,-side*.26],[11.88,0]];
    }
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(update);
  }
  liquid.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();shader=null;});
  liquid.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:venom',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
