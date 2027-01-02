// XIII · 사막의 모래시계
'use strict';
ArmoryNature('sand',({w,h,ctx,gl,random,smooth,program,quad,buffer,noise,actor,spatial,cardSampler})=>{
  const {sin,cos,pow,PI,min}=Math;
  const seed=random(1,58),hand=Math.random()<.5?-1:1,tau=PI*2;
  const short=min(w,h),narrow=w<650;
  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(2.*uv.x-1.,1.-2.*uv.y,0.,1.);
    }`;
  const ground=`
    precision highp float;
    uniform sampler2D lattice;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float seed,t,hand;
    varying vec2 uv;
    float bell(float x){return exp(-x*x);}
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    // The slip face falls away sharply behind the crest. Crossing wind
    // ripples follow the local tangent, then disappear into its lee.
    vec4 dune(vec2 p,float band,float head,float exposure,float near){
      float x=p.x+(band*7.1+seed)*hand;
      float u=x*4.67+t*.103;
      float a=sin(u)+.28*sin(2.1*u+band*12.)+.092*cos(4.3*u-.5*t);
      float drift=.017*sin(t*1.5+band*6.3+p.x*11.);
      float cliff=1.-head*(.69+.35*a+.38*pow(abs(uv.x-.5)*2.,1.6))+drift;
      float d=(p.y-cliff)*view.y/min(view.x,view.y);
      if(d<-.092)return vec4(0.);
      float dx=cos(u)+.588*cos(2.1*u+band*12.)-.396*sin(4.3*u-.5*t);
      vec3 r=n(p*vec2(6.,13.)+band+seed);
      float slope=dx*hand+.34*r.y-.85+min(.85,max(d,0.)*6.2);
      float sun=smoothstep(-.53,.13,slope+.53);
      vec3 grit=texture2D(lattice,p*min(view.x,view.y)/203.+r.xy).rgb;
      float striae=353.*(p.y+.013*sin(16.*x+2.8*p.y)+.019*a+.024*r.y+.17*x);
      float ripple=sin(striae)+.55*sin(striae*2.+.8)+.18*cos(striae*3.-.7);
      float light=sun*(.72+.065*ripple+.34*r.y)+.12*(r.g+r.b);
      float ridge=bell(d*198.)*clamp(.44+.65*sun+.44*r.r,0.,1.);
      vec3 col=mix(vec3(.138,.059,.034),vec3(.98,.628,.265),clamp(light,0.,1.15));
      col+=vec3(1.,.74,.42)*(.18*bell(62.*d)+.77*ridge);
      col*=exposure*(.81+.37*grit.b);
      col+=vec3(.83,.56,.21)*(.014+.06*sun)*ripple;
      float sand=smoothstep(.9,.99,grit.r)*smoothstep(.72,.94,grit.g);
      col+=sand*vec3(.98,.77,.41)*(.34+sun)*(.65+.32*sin(x*21.+p.y*9.-t*2.42));
      float air=exp(-abs(d)*47.)*smoothstep(.12,.84,grit.y)*(.27+.6*r.b);
      float opacity=smoothstep(-.001,.002,d)*near;
      return vec4(max(col,vec3(0.))*opacity+vec3(.92,.63,.29)*air,opacity);
    }
    void main(){
      vec2 px=uv*view;
      vec2 p=vec2(px.x/min(view.x,view.y),uv.y);
      vec2 s=(px-blade.xy)/blade.z;
      float edge=abs(uv.x-.5)*2.;
      float rise=smoothstep(.15,3.6,t-.72*edge)*(1.-smoothstep(9.25,12.,t));
      float wind=hand*(.38*t+.085*sin(1.7*t));
      float side=smoothstep(0.,.86,edge);
      vec2 slope=vec2(p.x*hand,p.y);
      vec2 drift=vec2(wind,0.);
      vec2 field=slope*vec2(2.71,4.64)+vec2(seed,seed*.33)-vec2(t*.41,0.);
      vec3 a=n(field);
      vec3 b=n(field*2.36+a.gb*1.12-drift);
      vec2 strand=field*vec2(2.18,6.33)+a.xy*1.9+b.gb*1.07;
      vec3 c=n(strand-2.*drift);
      vec3 cloud=a+.57*b+.31*c+.19*n(strand*3.2+1.61*c.rg-drift);
      float mass=smoothstep(-.49,.61,cloud.x+.23*cloud.b);
      float sun=hand>0.?.82:.18;
      float altitude=(uv.x-sun)/(1.+uv.y*.57);
      float sunbeam=n(vec2(altitude*11.-t*.043,seed)).g+.44*n(vec2(altitude*43.,seed+t*.13)).b;
      float ray=smoothstep(-.38,.75,sunbeam)*bell(altitude*3.1);
      float glow=bell(altitude*5.)*bell((uv.y+.081)*3.03);
      float curtain=smoothstep(-.1,.7,side+.43*mass+.26*cloud.r-.14);
      float density=rise*(.16+.54*mass)*curtain*(.42+.61*side);
      float sandLight=ray*(.28+.45*mass)*rise+glow*rise;
      vec3 col=vec3(.16,.064,.031)*density+vec3(.81,.40,.103)*density*(mass+.13+cloud.b*.26);
      col+=vec3(.96,.57,.22)*sandLight*.57;
      float alpha=density*.84;
      // A slow sandfall at the grip and a more turbulent helix
      // winding up from the base share the phase of the particle stream.
      float lift=.85-s.y;
      float curl=15.3*lift-3.64*t+seed;
      float fall=bell((abs(s.x)-.027-.022*cloud.r)*29.)*smoothstep(.17,.29,s.y)*(1.-smoothstep(.78,.92,s.y));
      float awake=smoothstep(-.26,.34,t-1.67*max(0.,lift))*(1.-smoothstep(9.1,11.62,t));
      float str=bell((s.x-.074*sin(curl)*hand-.013*cloud.r)*53.)*(.59+.4*cos(curl));
      str*=smoothstep(.17,.32,s.y)*(1.-smoothstep(.76,.87,s.y));
      float point=bell((s.y-.859)*16.)*bell(s.x*3.46)+.5*bell((s.y-.222)*29.)*bell(s.x*8.);
      col+=vec3(1.,.59,.195)*awake*(.143*fall+.42*str+.42*point);
      for(int i=0;i<3;i++){
        float k=float(i);
        float height=(.209-.056*k)*rise-.062*(1.-rise);
        vec4 hill=dune(p,k,height,.73+.067*k,.82+.09*k)*rise;
        col=col*(1.-hill.a)+hill.rgb;
        alpha=alpha*(1.-hill.a)+hill.a;
      }
      float veil=smoothstep(.55,1.,uv.y)*side*rise*mass;
      col+=vec3(.53,.294,.115)*veil;
      gl_FragColor=vec4(col,min(.985,alpha+veil*.23));
    }`;
  const particles=`
    precision highp float;
    attribute vec4 grain;
    attribute vec4 gust;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float seed,t,hand,dpr;
    varying vec4 tint;
    void main(){
      float kind=grain.w;
      float theta=grain.y*6.283185;
      float k=grain.z;
      float len=min(view.x,view.y);
      float H=blade.z;
      float u=fract(grain.x+t*gust.x);
      float life=smoothstep(.0,.086,u)*(1.-smoothstep(.81,1.,u));
      vec2 p;
      float bright,age,z=.5;
      if(kind<.5){
        // A flaring cone of grains revolves around the blade, free at
        // its upper edge and narrowing to a thread at the waist.
        float lift=.89*u;
        float phase=lift*15.3-3.64*t+seed+gust.y*.34;
        float radius=.073+.038*gust.z+.47*pow(max(0.,u-.55),1.9);
        float angle=phase+theta*k*k*.69;
        float smear=sin(phase*.69+t*1.73+theta)*.016;
        z=cos(angle);
        p=blade.xy+H*vec2(hand*radius*sin(angle)+smear*k,.85-lift+.013*gust.y);
        p.x+=hand*view.x*.44*pow(max(0.,u-.61)*2.55,2.)*(.54+.51*gust.z);
        bright=(.16+.59*smoothstep(-.98,.76,z))*(.42+.58*k);
        age=t-1.65*lift;
      }else if(kind<1.5){
        // Falling veils split at the guard and accelerate towards the stone.
        float side=grain.y<.5?-1.:1.;
        float r=.036+.079*abs(gust.z)+.083*u*u*u;
        float fall=.225+.71*(.18*u+.82*u*u);
        p=blade.xy+H*vec2(side*(r+.018*sin(17.*fall+theta*.4+t*2.2)+.038*gust.y),fall);
        bright=.25+.56*abs(gust.y);age=t-.32-u*1.07;
      }else if(kind<2.5){
        // Side gusts are skewed around the source. The passing front
        // carries a thin leading edge and a wider, slower veil of fines.
        float side=grain.y<.5?-1.:1.;
        float angle=theta+seed;
        float stream=floor(gust.w*3.);
        float d=.075+.62*pow(u,1.17);
        float roll=d*7.2-t*1.7+stream*2.08+side*.89+seed;
        float wind=sin(roll*.76+.21*gust.z);
        float y=(.81-.35*u-.133*stream)*H-.23*view.y*wind*u;
        float size=.018+.053*u;
        y+=view.y*size*(gust.y+.28*sin(3.1*roll+angle*.72)+k*gust.z);
        p=vec2(blade.x+side*view.x*d,blade.y+y);
        bright=(.62+.31*cos(roll))*(.79+.31*gust.z);
        age=t-u*2.78-.29*stream;
        z=gust.z*.71+.31*cos(roll);
      }else{
        float gustTime=.7*t+theta;
        float d=u*1.4-.18;
        float y=.98-.89*k+.054*sin(d*8.+seed+t*1.3)+gust.y*.053;
        p=vec2(hand>0.?d:1.-d,y)*view;
        z=gust.z;
        bright=.57+.31*cos(gustTime*3.08);
        age=t-.73-1.36*u;
      }
      float cover=smoothstep(.0,.69,age)*life;
      if(kind>=1.5)cover*=1.-smoothstep(8.78,11.9,t-u*.68);
      float lum=.53+.21*sin(93.*grain.y+6.7*t+gust.z*14.);
      float glitter=pow(max(0.,sin(theta*87.+t*6.66+gust.y*23.)),14.);
      float flare=glitter*smoothstep(.78,.99,k);
      float cut=1.-smoothstep(.024,.072,abs(p.x-blade.x)/blade.z);
      float strength=cover*bright*(1.-.51*cut);
      float shape=(.53+.91*gust.w+.59*z)*(1.+flare*1.72);
      gl_PointSize=clamp(dpr*shape*clamp(len/862.,.71,1.6),1.,7.);
      gl_Position=vec4(p/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      vec3 c=mix(vec3(.79,.355,.089),vec3(1.,.847,.45),k);
      c+=vec3(1.,.92,.71)*flare*1.28;
      tint=vec4(c*(lum+flare)*strength,strength*.41);
    }`;
  const grains=`
    precision highp float;
    varying vec4 tint;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      gl_FragColor=tint*(1.-smoothstep(.0,1.,dot(q,q)));
    }`;

  // The paired scarabs open their articulated gold pinions, then crumble
  // from the wingtips inwards. The grains stay in the wings' moving frame.
  const scarab=gl?actor(`
    void deform(inout vec3 p,inout mat3 R,inout float e){
      float k=hash(point);
      float side=sign(p.x),r=abs(p.x);
      float feather=smoothstep(.159,.226,r)*(1.-smoothstep(.084,.187,p.y-.81*(r-.234)));
      float tip=smoothstep(.21,.93,r);
      vec3 joint=vec3(.166*side,-.015,.0);
      float phase=motion.x-1.2*tip+.44*p.y;
      float open=1.-motion.y;
      float flap=sin(phase)*(.59+.41*motion.w);
      R=yaw(side*feather*(open*1.28+motion.y*flap-.21))*
        roll(side*feather*(.22*cos(phase)-.89*open));
      p=joint+R*(p-joint);
      if(motes!=0){
        float u=fract(hash(point.yzx)*3.+(.46+.27*k)*t);
        float drift=motion.z*(1.+tip)+.14;
        p+=normal.xyz*.025+vec3(u*light.z*k*.89,-u*u*2.,u*.72)*drift;
        p.x+=.073*u*sin(17.*k+t*2.);
        e=step(.81,k)*sin(u*3.1416)*(.23+1.73*motion.z)*(.5+.45*sin(8.*t+37.*k));
        gl_PointSize=1.+3.5*hash(point.zxy);
      }
    }`,`
    vec3 sparks(){return vec3(1.38,.8,.29);}
    vec4 shade(){
      vec3 noise=noiseAt(26.*local.xy+2.4*local.z);
      float border=1.-.64*abs(local.x)+.48*local.y+.45*noise.g+.18*noise.r;
      float cut=border-1.63*motion.z;
      float fromRock=light.y-(.47+local.y-.211*noise.x+.13*abs(local.x));
      float veil=smoothstep(-.17,.092,fromRock)*smoothstep(-.11,.14,cut);
      if(veil<.002)discard;
      vec3 l=normalize(vec3(light.z*.67,1.,.59));
      float diff=sat(dot(l,N));
      vec3 reflected=reflect(-V,N);
      float sky=sat(.58+.72*reflected.y);
      float band=bell((reflected.y+.28+.14*sin(2.*reflected.x)) * 8.);
      float glint=spec(l,85.+62.*(1.-rough))+spec(normalize(vec3(-.76,.25,.92)),49.)*.69;
      float blue=smoothstep(-.03,.12,albedo.b-albedo.r);
      float dust=sat(.15+noise.b);
      vec3 gilt=albedo*vec3(1.08,.96,.81)*(.16+.43*diff+.54*sky+.29*band+.25*noise.g);
      vec3 lapis=vec3(.009,.087,.176)+albedo*(.71+.81*diff)+vec3(.021,.24,.31)*band;
      vec3 col=mix(gilt,lapis,blue);
      col*=vec3(.93,.93,.96)*(.83+.17*diff);
      col+=vec3(.08,.19,.35)*(.25+.69*blue)*pow(rim,2.1);
      col+=vec3(.11,.066,.033)*dust;
      col+=vec3(1.48,1.35,1.03)*(glint+.61*bell(cut*19.)+.55*bell(fromRock*27.));
      col+=pow(rim,2.68)*vec3(.75,.47,.23)*(.62+.55*dust);
      float sun=length(vec2(local.x,local.y-.336));
      col+=vec3(1.08,.54,.126)*(bell(sun*8.)+bell((sun-.142)*112.))*(.31+.68*light.x);
      col+=vec3(.32,.18,.05)*(.1+diff)*light.x;
      float guard=swordGap(.031,.235,.104);
      col=mix(col,vec3(.73,.395,.128),sat(.093-.66*world.z/focus));
      return vec4(col,guard*veil);
    }`)('sand-scarab'):null;
  const scale=min(h*.351,w*.477),focal=1.66*Math.max(w,h);
  const stroke=random(6.2,7.26),stagger=random(.35,.67),wind=random(.91,1.12);
  spatial([[0,0],[.68,-.28*hand],[2.3,.16*hand],[3.48,-.29*hand],[4.48,.29*hand],
    [5.58,.03*hand],[6.28,-.37*hand],[6.99,.24*hand],[8.09,.14*hand],[9.43,-.21*hand],[11.88,0]]);
  function guardians(t,b){
    const portrait=w<h*.84;
    for(const side of [-1,1]){
      const sign=side*hand,u=t-(side>0?stagger:0);
      const rise=smooth((u-1.43)/2.74),air=smooth((u-2.1)/1.61);
      const dissolve=smooth((u-8.14)/2.3);
      if(!rise||dissolve>=1)continue;
      const beat=u*stroke+side*seed,twist=smooth((u-5.21)/1.47);
      const wave=sin(2.06*u+seed+side);
      const x=w*(.5+sign*((portrait?.261:.297)+.038*wave+.017*cos(beat*.21)));
      const y=h*(.927-.52*rise+.16*twist+.046*cos(2.6*u+side)+.014*sin(beat)-.242*dissolve
        +(portrait?side*.162:side*.056));
      const z=focal*((portrait?.109:.058)+.066*wave+.067*twist);
      const size=min((portrait?.204:.155)*w,.268*h);
      scarab(t,b,[x,y,z,size],[-sign*(.39+.32*wave),.267*cos(u*2.93)-.45*(1-rise),sign*(.118+.34*cos(u*1.79)),1],
        [beat,air,dissolve,.5+.5*sin(u*3.11)],
        [.45+.52*sin(u*2.62)+.61*twist,1.36*smooth((u-1.51)/2.18),hand,0],
        smooth(rise*3.)*(1-dissolve*dissolve),focal,true);
    }
  }
  // Turn a glass vessel on its axle. Each grain keeps its identity through
  // the flip: the last layer deposited is first to drain on the return.
  function hourglass(){
    const vertex=`
      precision highp float;
      attribute vec4 ring;
      uniform vec2 view,center;
      uniform vec4 clock;
      uniform float size,focus,hand,seed,wind,t,dpr;
      uniform lowp int fill;
      varying vec3 P,V,N;
      varying vec4 mat;
      mat3 turn(float a,float b,float c){
        float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),cc=cos(c),sc=sin(c);
        return mat3(cc,sc,0.,-sc,cc,0.,0.,0.,1.)*
          mat3(1.,0.,0.,0.,ca,sa,0.,-sa,ca)*
          mat3(cb,0.,-sb,0.,1.,0.,sb,0.,cb);
      }
      float profile(float y){return .049+.535*smoothstep(.0,.737,abs(y));}
      void main(){
        float flip=clock.x;
        mat3 basis=turn(3.141593*flip+.164*sin(t*.78+seed),hand*(t*.29+.57*flip),hand*.34*sin(flip*3.14159));
        vec3 p,n;
        mat=ring;
        gl_PointSize=1.;
        if(fill==1){
          float back=step(.5,flip);
          float k=mix(ring.x,1.-ring.x,back),v=clock.y;
          // Drain successive horizontal strata. At mid-flip the previous
          // heap already has exactly the shape and phase of the new top.
          float dt=v-.762*k-.089;
          float release=smoothstep(-.085,.0,dt);
          float fall=clamp(dt/.149,0.,1.);
          float rest=.368+.241*sqrt(ring.z);
          float start=mix(rest,.826,k)*(1.-release)*(1.-.391*v);
          float end=mix(.826,rest,k);
          float y=start-end*fall*fall;
          float spiral=.36*sin(ring.x*12.+3.*t)+2.33*(release+back);
          float side=mix(1.,-1.,back);
          float a=ring.y*6.283185+hand*(.39*t*wind+spiral);
          float r=sqrt(ring.z)*profile(y)*.964*(1.-.52*release*(1.-fall));
          float stream=release*(1.-fall*fall);
          float heat=clock.z;
          float scatter=1.-smoothstep(-.14,.16,clock.w-.53*ring.x-.27*ring.z);
          r+=scatter*(.7+.67*ring.w);
          a+=scatter*3.31*hand;
          p=vec3(r*sin(a),side*y+scatter*(ring.w-.36),r*cos(a));
          n=normalize(vec3(sin(a),side*.47,cos(a)));
          mat=vec4(ring.w,stream,heat,1.-scatter);
          gl_PointSize=clamp(dpr*size/178.*(.69+ring.w*.85+stream*.4),1.,4.1);
        }else{
          float a=ring.x,y=ring.y,r=ring.z;
          vec3 normal=vec3(sin(a),0.,cos(a));
          p=vec3(.0,y,.0)+normal*r;
          if(ring.w<0.){
            n=vec3(0.,sign(ring.w+1.5),0.);
          }else if(ring.w<.5){
            p.xz*=profile(y)/r;
            float slope=(profile(y+.003)-profile(y-.003))/.006;
            n=normalize(normal-vec3(0.,slope,0.));
          }else if(ring.w>2.){
            float phi=ring.w-3.+.079*sin(3.6*y);
            float a2=a+.36*y;
            n=normalize(vec3(sin(a2),-.21*cos(phi-a2)*cos(y*8.),cos(a2)));
            float drum=.028+.012*smoothstep(.73,.84,abs(y))+.004*cos(y*50.);
            p=vec3(.637*sin(phi),y,.637*cos(phi))+drum*n;
          }else{
            float angle=ring.w-1.;
            n=normalize(normal*cos(angle*3.14)+vec3(0.,sin(angle*3.14),0.));
          }
        }
        N=basis*n;
        P=basis*p*size;
        P.xy+=center;
        V=vec3(0.,0.,focus)-P;
        gl_Position=vec4(2.*P.xy/view,-P.z/focus,1.-P.z/focus);
      }`;
    const fragment=`
      precision highp float;
      varying vec3 P,V,N;
      varying vec4 mat;
      uniform vec4 clock;
      uniform float t,hand,seed;
      uniform vec2 view,pixel;
      uniform vec3 blade;
      uniform sampler2D lattice,photo;
      uniform lowp int fill;
      float bell(float a){return exp(-a*a);}
      float sat(float x){return clamp(x,0.,1.);}
      void main(){
        vec2 px=gl_FragCoord.xy*pixel;
        px.y=view.y-px.y;
        vec2 st=(px-blade.xy)/blade.z;
        float width=(.024+.087*bell((st.y-.229)*38.))*(1.-smoothstep(.68,.86,st.y));
        float gap=smoothstep(width,width+.025,abs(st.x)+max(0.,abs(st.y-.403)-.401));
        vec3 light=normalize(vec3(.81*hand,1.,.35));
        float sun=sat(dot(normalize(N),light));
        if(fill==1){
          vec2 d=2.*gl_PointCoord-1.;
          float high=pow(max(0.,sin(6.*t+182.*mat.x)),52.);
          float vis=(1.-smoothstep(.08,1.,dot(d,d)))*mat.w*smoothstep(.01,.42,clock.w);
          vec3 col=mix(vec3(.53,.189,.033),vec3(1.18,.84,.37),mat.x);
          col*=.42+.56*sun+.37*mat.y+.31*mat.z;
          col+=vec3(1.,.87,.56)*high*.82;
          float a=vis*(.42+.46*mat.y)*(.076+.924*gap);
          gl_FragColor=vec4(col,1.)*a;
          return;
        }
        vec3 eye=normalize(V),n=normalize(N);
        float orientation=dot(n,eye);
        if(orientation<0.)n=-n;
        vec3 R=reflect(-eye,n);
        vec3 specular=texture2D(photo,vec2(.5)+.484*R.xy).rgb;
        float band=bell((R.x-.31*hand)*9.)+bell((R.y+.31)*14.)+.39*bell((R.x+.73*hand)*43.);
        float glint=pow(sat(dot(reflect(-light,n),eye)),61.);
        float edge=pow(1.-abs(orientation),3.);
        vec2 uv=vec2(mat.x*9.5+seed,108.*mat.y);
        float grain=texture2D(lattice,uv*.09).b;
        grain=mix(.5,grain,mat.w<.49?.78:.082);
        float reveal=clock.w*1.63-abs(mat.y)-.13*sin(mat.x*7.+seed)-grain*.16;
        if(reveal<-.12)discard;
        float alpha=gap*smoothstep(-.12,.22,reveal);
        vec3 c;
        if(mat.w>=0.&&mat.w<.5){
          // Warm reflection off the card and a cool inner reflection.
          vec3 glass=vec3(.79,.94,.991);
          float shine=.096*band+.49*edge+glint;
          c=mix(specular,glass,.65)*(.062+shine);
          c+=vec3(.96,.58,.173)*(.098+edge+.12*band)*(.45+.72*clock.z);
          c+=vec3(.97,.95,.86)*.13*bell((orientation-.39)*34.);
          gl_FragColor=vec4(c,.098+.47*shine)*alpha;
        }else{
          float enamel=.5+.5*sin(41.*mat.x+2.4*cos(157.*mat.y));
          float score=(mat.w<2.&&mat.w>.531&&mat.w<1.46)?.56+.44*smoothstep(.086,.52,enamel):.94;
          c=vec3(.842,.516,.196)*(.118+.64*sun+.178*band+.52*specular)*score;
          c+=vec3(1.,.79,.43)*(edge*.54+.31*grain*band+.97*glint+.19*clock.z);
          if(mat.w<0.){
            // Concentric repoussé bands and a rosette on the end plates.
            float r=mat.z;
            float star=.326+.109*cos(12.*mat.x)+.037*cos(24.*mat.x);
            float trim=bell((r-.57)*79.)+.79*bell((r-.52)*154.)+bell((r-.248)*108.)
              +bell((r-.465)*152.)+bell((r-.164)*96.);
            float petals=bell((star-r)*98.)*smoothstep(.18,.28,r);
            float studs=bell((r-.496)*183.)*smoothstep(-.17,.45,cos(48.*mat.x));
            float ray=.45+.47*cos(24.*mat.x+r*4.);
            float disk=smoothstep(.247,.258,r)*(1.-smoothstep(.443,.456,r));
            float enamel=bell((r-.202)*31.)+bell((r-.548)*51.);
            c=vec3(.264,.103,.038)*(.41+ray*disk+.61*specular);
            c=mix(c,vec3(.018,.116,.249)+specular*.208,.86*enamel);
            c+=vec3(1.,.63,.223)*(.86*trim+petals+studs+.22*disk*ray+bell(r*7.));
            c+=vec3(.96,.68,.36)*(.2*sun+.095*grain+1.26*glint);
          }
          gl_FragColor=vec4(c,1.)*alpha;
        }
      }`;
    const p=program(vertex,fragment);
    if(!p)return ()=>{};
    const points=[],steps=76;
    function lathe(rows){
      for(let i=1;i<rows.length;i++)for(let j=0;j<steps;j++){
        const a=tau*j/steps,b=tau*(j+1)/steps;
        const r=rows[i-1],s=rows[i];
        points.push(a,...r,b,...r,a,...s,a,...s,b,...r,b,...s);
      }
    }
    lathe(Array.from({length:65},(_,i)=>[.836*(i/32-1),1,0]));
    const crystal=points.length/4;
    for(const side of [-1,1]){
      lathe([[.838,.637,.5],[.854,.683,.81],[.873,.684,1],[.881,.629,1.13],
        [.916,.623,1],[.927,.683,.87],[.947,.682,1],[.964,.63,1.22]]
        .map(([y,r,n])=>[side*y,r,1+(n-1)*side]));
      for(const h of [.838,.964]){
        const radius=h===.838?.637:.63;
        const sign=side*(h===.838?-1:1);
        lathe([[h*side,0,sign>0?-1:-2],[h*side,radius,sign>0?-1:-2]]);
      }
    }
    for(let i=0;i<3;i++)lathe(Array.from({length:28},(_,j)=>[.84*(j/13.5-1),0,3+tau*i/3]));
    const gold=points.length/4-crystal;
    const count=narrow?43000:99000;
    const data=new Float32Array(points.length+4*count);
    data.set(points);
    for(let i=points.length;i<data.length;i++)data[i]=Math.random();
    const vb=buffer(),upload=cardSampler();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    gl.useProgram(p);
    const attr=gl.getAttribLocation(p,'ring'),u=name=>gl.getUniformLocation(p,name);
    gl.uniform2f(u('view'),w,h);
    gl.uniform2f(u('pixel'),w/gl.drawingBufferWidth,h/gl.drawingBufferHeight);
    gl.uniform1f(u('focus'),focal);gl.uniform1f(u('size'),scale);
    gl.uniform1f(u('seed'),seed);gl.uniform1f(u('hand'),hand);
    gl.uniform1f(u('wind'),wind);gl.uniform1f(u('dpr'),gl.drawingBufferWidth/w);
    gl.uniform1i(u('lattice'),0);gl.uniform1i(u('photo'),1);
    const time=u('t'),blade=u('blade'),pivot=u('center'),clock=u('clock'),fill=u('fill');
    return (t,b)=>{
      if(t<.52||t>11.87)return;
      const flip=smooth((t-5.48)/1.37);
      const portion=flip<.5?smooth((t-1.29)/4.28):smooth((t-6.61)/4.28);
      const energy=Math.exp(-(((t-6.21)*2.8)**2))+.1*sin(4*t)+.21;
      const show=smooth((t-.55)/2.08)*(1-smooth((t-9.48)/2.04));
      const height=h*.489+.042*(b.y+.5*b.height-.5*h);
      upload();
      gl.useProgram(p);
      gl.uniform1f(time,t);gl.uniform3f(blade,b.x,b.y,b.height);
      gl.uniform2f(pivot,b.x-w*.5,h*.5-height);
      gl.uniform4f(clock,flip,portion,energy,show);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr,4,gl.FLOAT,false,16,0);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);gl.uniform1i(fill,0);
      gl.colorMask(false,false,false,false);gl.drawArrays(gl.TRIANGLES,crystal,gold);
      gl.colorMask(true,true,true,true);gl.depthFunc(gl.LEQUAL);
      gl.drawArrays(gl.TRIANGLES,crystal,gold);gl.depthFunc(gl.LESS);
      gl.depthMask(false);gl.uniform1i(fill,1);
      gl.drawArrays(gl.POINTS,crystal+gold,count);
      gl.uniform1i(fill,0);
      gl.drawArrays(gl.TRIANGLES,0,crystal);
      gl.disableVertexAttribArray(attr);
      gl.depthMask(true);gl.disable(gl.DEPTH_TEST);
    };
  }
  const chronometer=gl?hourglass():null;
  function desert(){
    const air=program(vertex,ground),dust=program(particles,grains);
    if(!air||!dust)throw new Error('Sand program unavailable');
    gl.activeTexture(gl.TEXTURE0);noise();
    const variables=[air,dust].map(handle=>{
      gl.useProgram(handle);
      const loc=name=>gl.getUniformLocation(handle,name);
      gl.uniform2f(loc('view'),w,h);gl.uniform1f(loc('seed'),seed);
      gl.uniform1f(loc('hand'),hand);
      return {time:loc('t'),blade:loc('blade')};
    });
    gl.uniform1f(gl.getUniformLocation(dust,'dpr'),gl.drawingBufferWidth/w);
    const attr=['grain','gust'].map(name=>gl.getAttribLocation(dust,name));
    const count=narrow?36700:79900,layout=new Float32Array(count*8);
    const speeds=[.235,.49,.172,.226];
    for(let i=0;i<count;i++){
      const type=i<count*.18?0:i<count*.32?1:i<count*.86?2:3;
      const j=i*8;
      layout[j]=Math.random();layout[j+1]=Math.random();layout[j+2]=Math.random();
      layout[j+3]=type;layout[j+4]=speeds[type]*random(.7,1.39);
      layout[j+5]=(Math.random()+Math.random()+Math.random()-1.5)*.73;
      layout[j+6]=random(-1,1);layout[j+7]=Math.random();
    }
    const vb=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,layout,gl.STATIC_DRAW);
    return (t,b)=>{
      const apply=(handle,loc)=>{
        gl.useProgram(handle);
        gl.uniform1f(loc.time,t);gl.uniform3f(loc.blade,b.x,b.y,b.height);
      };
      gl.disable(gl.BLEND);apply(air,variables[0]);quad(air);
      chronometer(t,b);
      guardians(t,b);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      apply(dust,variables[1]);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      for(let i=0;i<2;i++){
        gl.enableVertexAttribArray(attr[i]);
        gl.vertexAttribPointer(attr[i],4,gl.FLOAT,false,32,i*16);
      }
      gl.drawArrays(gl.POINTS,0,count);
      for(const a of attr)gl.disableVertexAttribArray(a);
    };
  }
  const draw=gl?desert():null;
  const flecks=Array.from({length:gl?(narrow?480:930):(narrow?2150:4600)},(_,i)=>({
    u:Math.random(),v:random(.108,.35),phase:random(0,tau),z:random(.14,1),y:Math.random(),side:i%2?1:-1,
    bright:Math.random()>.74,r:random(.42,1.47),mode:i%5
  }));
  const flare=document.createElement('canvas');flare.width=flare.height=64;
  const g=flare.getContext('2d'),light=g.createRadialGradient(32,32,0,32,32,32);
  light.addColorStop(0,'#ffffee');light.addColorStop(.11,'#ffdda8dc');light.addColorStop(.33,'#fba53765');light.addColorStop(1,'#ea841800');
  g.fillStyle=light;g.fillRect(0,0,64,64);
  function dunes(t){
    const top=1.11-.31*smooth(t/3.4)+.29*smooth((t-8.7)/3.2);
    const filter=ctx.createLinearGradient(0,h*.12,0,h);
    filter.addColorStop(0,'#7e3d1050');filter.addColorStop(.46,'#aa550d23');filter.addColorStop(1,'#ffb13f85');
    ctx.fillStyle=filter;ctx.fillRect(0,0,w,h);
    for(let i=0;i<4;i++){
      const a=i*11+seed;
      const layer=ctx.createLinearGradient(0,h*(top-.087+.047*i),0,h);
      layer.addColorStop(0,'#eda950');layer.addColorStop(.4,'#965222');layer.addColorStop(1,'#30160a');
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<w+4;x+=4){
        const y=top+.047*i+.072*sin(x/short*5.6+a+t*.27)+.015*cos(x/short*19+a)-.072*pow(2*x/w-1,2);
        ctx.lineTo(x,y*h);
      }
      ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=layer;ctx.fill();
      ctx.strokeStyle='#ffce7999';ctx.lineWidth=1;ctx.stroke();
    }
  }
  return (t,blade)=>{
    if(draw)draw(t,blade);else dunes(t);
    const H=blade.height;
    ctx.globalCompositeOperation='lighter';
    for(const f of flecks){
      const u=(f.u+t*f.v)%1;
      const a=u*13.62-3.64*t+seed+f.phase*.15;
      const phase=sin(t*4.23+f.phase);
      let x,y;
      if(f.mode===0){
        x=blade.x+H*hand*sin(a)*(.047+u*.082)*(.67+.68*f.y);
        y=blade.y+H*(.85-u*.89);
      }else if(f.mode<3){
        x=blade.x+f.side*w*(.034+u*.62)+.032*short*phase;
        y=blade.y+H*(.84-u*.29-.18*f.mode)+short*u*(.16*cos(7*u-1.7*t+seed+f.side)+.27*(f.y-.5));
      }else{
        x=w*(hand>0?u:1-u);
        y=h*(f.y+.11*sin(6.5*u+f.phase+1.26*t));
      }
      if(x<0||y<0||x>w||y>h)continue;
      const fade=sin(u*PI)*smooth((t-u*2)/.88)*f.z;
      const size=f.r*(.65+f.z);
      ctx.globalAlpha=fade*(.69+.26*phase);
      ctx.fillStyle=f.bright?'#ffe6ad':'#e2932d';
      ctx.beginPath();ctx.arc(x,y,size*.53,0,tau);ctx.fill();
      if(f.bright&&phase>.16){
        ctx.globalAlpha=fade*phase;
        ctx.drawImage(flare,x-size*5,y-size*5,size*10,size*10);
      }
    }
    ctx.globalAlpha=.68+.19*cos(t*3.65);
    for(const k of [.224,.857]){
      const x=blade.x,y=blade.y+H*k;
      ctx.drawImage(flare,x-H*.18,y-H*.115,H*.36,H*.23);
      ctx.drawImage(flare,x-H*.44,y-H*.017,H*.88,H*.034);
    }
  };
});
