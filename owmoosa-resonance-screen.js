// X · 공명의 메아리 — acoustic pressure, airborne dust and resonant metal.
(() => {
  'use strict';
  const screen=document.createElement('div'),lens=document.createElement('canvas'),powder=document.createElement('canvas');
  screen.className='resonance-screen';
  screen.dataset.effect='resonance';
  screen.setAttribute('aria-hidden','true');
  screen.append(lens,powder);
  document.body.append(screen);
  const ctx=powder.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {min,max,sin,cos,sqrt,PI,exp,abs}=Math;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x);};
  const shop=new Image();
  let scene,gl,shader,frame,grain;

  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice,stage;
    uniform vec2 view,seed;
    uniform vec4 blade,pulses[4];
    uniform float t,energy;
    vec3 noise3(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    void main(){
      vec2 delta=uv*view-blade.xy;
      vec2 p=delta/blade.w;
      vec2 st=delta/blade.z;
      float distanceToAxis=length(p);
      vec2 dir=p/max(.0001,distanceToAxis);
      // Two advected fields break the specular lines up into thin wisps.
      vec2 advection=p*5.8+seed-dir*t*.46;
      vec3 air=noise3(advection)+.46*noise3(advection*2.32+vec2(.28,.57)*t);
      vec2 eddy=p*16.+air.yz*1.24+seed+t*vec2(.09,.23);
      vec3 mist=noise3(eddy)+.53*noise3(eddy*2.36)+.28*noise3(eddy*5.35)+.16*noise3(eddy*11.6);
      vec3 dust=noise3(p*355.+seed-t*dir*9.);
      vec3 light=vec3(0.);
      float compress=0.,shadow=0.,shift=0.,haze=0.;
      float rough=.0053*air.r+.0023*mist.y+.00089*dust.g;
      float rim=abs(dot(dir,vec2(-.788,-.616)));
      for(int i=0;i<4;i++){
        vec4 pulse=pulses[i];
        if(pulse.y<.001)continue;
        float r=length(p*vec2(1.,pulse.w));
        float d=(pulse.x-r);
        if(d<-.1||d>.35)continue;
        float facet=dot(dir,vec2(cos(pulse.z),sin(pulse.z)));
        float spread=.019+.014*pulse.x;
        float u=(d+rough*(.4+pulse.x)+.007*facet)/spread;
        // The reflected train lags behind the compression front. Its
        // wavelengths broaden as the wave gives up energy to the air.
        float tail=u-2.45-.29*air.y;
        float bow=bell(u*1.29);
        float echo=bell(tail*1.24);
        float ring=bell(u*7.6)+.57*bell((u-.35)*12.)+.55*bell(7.7*tail);
        float decay=bell((u-3.6)*.33)*smoothstep(1.,3.1,u);
        float phase=14.*sqrt(max(0.,u+1.))+.7*mist.g;
        float oscillation=sin(phase);
        float ribbon=decay*max(0.,oscillation);
        float sparkle=max(0.,.45+air.b+mist.r*.65);
        float angle=.25+.83*pow(abs(facet),5.)+.75*rim*rim;
        float strength=pulse.y*angle*(.5+.72*sparkle);
        float crest=(bow+.47*echo+ribbon*.39);
        float pressure=pulse.y*(u*bow+.43*tail*echo+.13*oscillation*decay);
        shift+=pressure*(.044+.013*air.x);
        compress+=pulse.y*(crest+.32*decay);
        shadow+=pulse.y*(bell((u-1.19)*1.7)+.24*bell((u-3.5)*1.4));
        haze+=strength*(.47*crest+.32*bell((u-.33)*.52));
        float caustic=ring*(.41+.61*sparkle)+.41*ribbon*ribbon*ribbon;
        vec3 tint=mix(vec3(.56,.79,1.),vec3(1.,.69,.31),smoothstep(-.34,.14,air.y+.32*mist.b));
        light+=strength*(tint*(.29*crest+.67*caustic)+vec3(.61,.53,.46)*ring*ring*.33);
      }
      // Only replace pixels within a pressure gradient. Split the three
      // wavelengths slightly where the curvature is greatest.
      vec2 off=(dir*shift+.0013*compress*mist.xy)*blade.w/view;
      vec4 colour=texture2D(stage,uv+off);
      colour.r=texture2D(stage,uv+off*1.095).r;
      colour.b=texture2D(stage,uv+off*.895).b;
      float cover=colour.a*clamp(compress*1.11+abs(shift)*9.,0.,.94);
      float dim=clamp(.43*shadow+.17*haze,0.,.71);
      vec3 hazeColor=vec3(1.,.62,.29)*haze*max(0.,.165+.16*mist.y+.18*air.r);
      float body=bell(st.x*16.)*(1.-smoothstep(.285,.344,abs(st.y-.024)));
      float fillet=bell((abs(st.x)-.021)*170.)*body;
      float knot=bell((st.y+.27)*27.)*bell(st.x*17.);
      light+=vec3(1.,.83,.55)*(energy*(.33*body+.98*fillet+1.57*knot));
      float fine=pow(max(0.,dot(dir,vec2(cos(.53*t+seed.x),sin(.53*t+seed.x)))),8.);
      light+=vec3(1.,.7,.34)*energy*(.5+air.g)*bell(length(st)*2.05)*(.27+.61*fine);
      float protect=.21+.79*smoothstep(.012,.110,abs(st.x)+max(0.,abs(st.y)-.29));
      cover*=protect;
      light*=.46+.33*protect;
      gl_FragColor=vec4(colour.rgb*cover*(1.-dim)+hazeColor+light,dim+(1.-dim)*cover);
    }`;

  // A vibrating torus of suspended brass powder. The normal modes have
  // opposite phase velocities and fold the same sheet through camera space.
  // Each grain keeps its own position on the sheet, lag and release time.
  const membraneVertex=`
    attribute vec4 strand,jitter;
    uniform vec4 blade;
    uniform vec2 view;
    uniform vec3 modes;
    uniform float t,hand,pitch,pixel;
    varying vec4 ink;
    varying float flare;
    float sq(float a){return a*a;}
    float strike(float a){return exp(-sq(a*3.3));}
    void main(){
      float theta=strand.x;
      float row=strand.y;
      float salt=strand.z;
      float seed=strand.w;
      float slip=jitter.x;
      float cloud=jitter.y;
      float id=jitter.z;
      float crystal=1.-smoothstep(.54,.7,id);
      float fine=1.-.937*crystal;
      float time=t-.041*salt*fine;
      float beat=strike(time-1.93)+.75*strike(time-3.98)+strike(time-5.54)
                +.8*strike(time-7.59)+.97*strike(time-9.43);
      // Two envelopes breathe, converge, tear and re-form; at the
      // transients the standing wave loses its hold on individual grains.
      float fall=smoothstep(4.23,5.68,time)*(1.-smoothstep(6.,7.9,time));
      float arm=hand*(.43*time+.219*sin(time*1.54));
      float a=theta+arm+row*.18+.083*sin(theta*3.+pitch+time*1.3);
      vec2 radial=vec2(cos(a),sin(a));
      vec2 tangent=vec2(-radial.y,radial.x);
      float roll=theta*modes.x+pitch+time*1.72+row*.61;
      float phase=theta*modes.y-pitch-time*1.83+row*1.23;
      float m=sin(roll)*.62+sin(phase)*.38;
      float n=cos(roll)*.62+cos(phase)*.38;
      float crest=theta*modes.z+3.*row+m*.8-time*2.2;
      float eddy=sin(crest)+.46*cos(crest*3.+theta+time*3.1);
      float gather=smoothstep(.18,1.56,time-.46*abs(sin(theta+pitch))-.43*id);
      float start=mix(5.59,9.48,step(7.87,time));
      float dt=time-start-.084*row-.136*id+.077*n;
      float drift=max(dt,0.);
      float bloom=drift*(1.-.23*drift);
      float free=smoothstep(.01,.35,drift);
      float next=smoothstep(6.05,7.52,time-.25*id-.26*abs(m));
      float survive=(1.-smoothstep(.43,1.66,drift+salt*.23));
      float hold=max(survive,next*(1.-step(7.87,time)));
      float reform=1.-smoothstep(.93,1.49,drift);
      float late=smoothstep(6.03,7.83,time);
      float amplitude=.85+.35*beat+.33*late;
      float depth=cos(theta*2.+row*2.1+pitch-time*1.61);
      float folded=row+.22*sin(row*6.283+theta*2.+time*2.);
      float filament=sin(m*8.+row*4.-time*2.32+theta);
      float turbulence=.64+1.49*abs(n)+beat;
      float fleck=(.0038*eddy+.009*jitter.w*turbulence+.007*filament)*fine+.0022*jitter.w;
      float r=.32+.032*sin(time*1.78+pitch)+.05*late-.058*fall
              +(.071*m+.042*n+.057*folded+.012*depth)*amplitude+fleck;
      float z=.097*n+.063*depth+.076*row+fine*(.011*eddy+.026*slip);
      float tilt=.51+.31*sin(time*1.1+pitch)+.29*late;
      float slant=hand*(.49*cos(time*.93+pitch)-.08*cos(theta*3.+time*.42));
      float throat=.5+.5*sin(phase+row*4.);
      float scatter=bloom*reform;
      r+=scatter*(.413+.095*m+.174*salt+.14*row+.057*eddy);
      z+=scatter*(.259+.166*slip+.226*depth+.17*n);
      vec2 ortho=radial*r+tangent*(.029*depth+.006*eddy*fine+scatter*(.147*slip+.06*cloud));
      vec3 p=vec3(ortho.x*cos(slant)+z*sin(slant),ortho.y,z*cos(slant)-ortho.x*sin(slant));
      p.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*p.yz;
      p.y+=fine*(.006*sin(theta*31.+time*2.)+.009*cloud)+scatter*(.17*cloud+.17*drift);
      vec3 startP=vec3(.026*sign(cos(theta)),.25*row-.093,.025*slip);
      float local=smoothstep(.08,1.49,time-.28*id-.45*abs(n));
      p=mix(startP,p,local);
      p.y+=.032*beat*cos(a*2.+time);
      float scale=min(blade.w,1.26*min(view.x,view.y));
      float cam=1.-p.z*.94;
      vec2 frag=blade.xy+p.xy*scale/max(.1,cam);
      vec2 ndc=frag/view*vec2(2.,-2.)+vec2(-1.,1.);
      gl_Position=vec4(ndc*cam,-p.z*.36,cam);
      vec2 st=(frag-blade.xy)/blade.z;
      float mask=smoothstep(.014,.054,abs(st.x)+max(0.,abs(st.y)-.302));
      float behind=smoothstep(-.052,.09,p.z);
      float bladeCover=mix(mask,.24+.76*mask,behind);
      float focal=abs(p.z-.047);
      float width=(.95+1.15*id+1.5*seed*seed*seed)*(1.+1.12*focal+free*reform*.57);
      float size=width*(scale/900.)*pixel/max(.4,cam);
      gl_PointSize=clamp(size,1.14,14.);
      float align=sin(phase+time*2.+id*13.+seed*19.);
      float spec=pow(max(0.,align),27.)*pow(abs(cos(roll+time*1.8)),6.);
      float edge=pow(abs(filament),8.);
      float halo=.48+.28*sin(a-.9+time*.8)+.22*depth;
      float diffuse=.26+.4*halo+.28*throat+.24*beat;
      float power=.39+.51*spec+.3*edge;
      float opacity=(.45+.22*crystal+.14*free*reform)*power*(.58+.47*id)*gather*hold*bladeCover;
      opacity*=min(1.,size*size)*(.68+.41*smoothstep(-.3,.26,p.z));
      opacity*=1.-smoothstep(.61,.89,p.z);
      vec3 metal=mix(vec3(.64,.291,.113),vec3(1.,.728,.341),smoothstep(-.71,.69,m+.45*slip));
      metal=mix(metal,vec3(.67,.78,.93),1.*smoothstep(.13,.67,-n+.28*row-.18));
      vec3 color=metal*diffuse*(1.42+.59*halo)+vec3(1.,.88,.66)*((.26+.12*crystal)*edge+.097*behind+2.83*spec);
      flare=clamp(.31+spec+.46*edge-.45*focal,.15,1.);
      ink=vec4(color*opacity,opacity*.74);
    }`;
  const grainFragment=`
    precision mediump float;
    varying vec4 ink;
    varying float flare;
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      float d=dot(uv,uv);
      float core=max(0.,1.-d);
      gl_FragColor=ink*core*(.56+.7*core*flare);
    }`;

  // Solid castings from a broken bell. Thickness, flared rims and torn
  // faces are modelled in cross section, not painted on the particle pass.
  const chimeVertex=`
    attribute vec4 face,datum,norm;
    uniform vec4 blade;
    uniform vec2 view;
    uniform float t,hand,pitch;
    varying vec3 normal,eye;
    varying vec4 stamp,light;
    varying float cover;
    mat2 turn(float a){
      float s=sin(a),c=cos(a);
      return mat2(c,s,-s,c);
    }
    float knock(float dt){return exp(-abs(dt)*5.)*cos(19.*dt);}
    void main(){
      float id=datum.x;
      float sector=datum.y;
      float seed=datum.z;
      float a=sector+pitch;
      float arrival=1.06+.71*(1.+sin(a))+.27*seed;
      float lift=smoothstep(arrival-.73,arrival+.36,t);
      float lag=.19*(.74+cos(a+.57))+.029*id;
      float age=t-lag;
      float hit=knock(age-1.84)+knock(age-3.99)+knock(age-5.55)
                +knock(age-7.51)+knock(age-9.45);
      // Successive impacts rock the segments on their long axis. The
      // final strike throws them out of tune and then out of the orbit.
      float flake=step(1.,seed);
      seed-=flake;
      float free=max(t-9.35-.26*seed,0.);
      float chime=max(t-5.53-.24*seed,0.);
      float burst=chime*exp(-chime*2.42)*.97;
      float swing=hand*(.21*t+.117*sin(t*1.74));
      float alpha=a+swing+.009*sin(age*2.9+seed*5.)+.047*burst+free*.13*id+flake*(.24*id+.053*t);
      float arc=face.x*datum.w;
      float lobe=sin(6.*a-1.7*t+pitch);
      float hum=.32*sin(age*6.+seed*6.)+.52*hit;
      float spread=.295+.028*lobe+.017*hum+.011*sin(t*1.97)+.15*burst
                  +.034*seed+.031*hit+free*(.28+.38*seed)+flake*(.086+id*.034+.031*hum);
      vec3 local=vec3(.32*sin(arc),face.y+.32*(cos(arc)-1.),face.z);
      vec3 N=norm.xyz;
      float flip=.23*sin(4.*a-.58*t)+.49*cos(t*2.1+a)+.65*hit+free*(id*2.15+2.)+burst*4.1*id;
      float spin=free*seed*3.6+(1.-lift)*id*3.1+.13*hum+.12*id+flake*(id*age*1.72+sin(a*2.+t));
      local.yz=turn(flip)*local.yz;
      N.yz=turn(flip)*N.yz;
      local.xz=turn(spin)*local.xz;
      N.xz=turn(spin)*N.xz;
      vec3 p=local;
      p.y+=spread;
      p.z+=.052*sin(4.*a-t*2.)-.027+.027*hum+burst*.32*id+free*(.72*seed-.18);
      // Local x runs along the arc, local y points outwards.
      p.xy=turn(alpha-1.5707963)*p.xy;
      N.xy=turn(alpha-1.5707963)*N.xy;
      float tilt=hand*(.528*sin(pitch+.84*t)+.153)+.976*burst;
      float nod=.438*cos(t*1.12+pitch)-.069;
      p.xz=turn(tilt)*p.xz;N.xz=turn(tilt)*N.xz;
      p.yz=turn(nod)*p.yz;N.yz=turn(nod)*N.yz;
      vec3 base=vec3(.15*cos(a),.36+.03*seed,.01*id);
      p=mix(base,p,lift);
      p.y+=free*free*.325;
      float scale=min(blade.w,1.23*min(view.x,view.y));
      float cam=1.-p.z*.94;
      vec2 frag=blade.xy+p.xy*scale/max(.1,cam);
      vec2 ndc=frag/view*vec2(2.,-2.)+vec2(-1.,1.);
      gl_Position=vec4(ndc*cam,-p.z*.36,cam);
      vec2 st=(frag-blade.xy)/blade.z;
      float clear=smoothstep(.022,.049,abs(st.x)+max(0.,abs(st.y)-.314));
      cover=smoothstep(.013,.76,lift)*(1.-smoothstep(.49,.79,p.z));
      cover*=mix(clear,.43+.57*clear,smoothstep(.01,.09,p.z));
      normal=N;
      eye=vec3(-p.xy,1.064-p.z);
      stamp=vec4(face.x,face.w,seed,norm.w);
      light=vec4(hit,lobe,id,p.z);
    }`;
  const chimeFragment=`
    precision highp float;
    varying vec3 normal,eye;
    varying vec4 stamp,light;
    varying float cover;
    uniform sampler2D lattice,stage;
    float shine(float y){return exp(-y*y);}
    void main(){
      if(cover<.01)discard;
      vec3 v=normalize(eye),n=normalize(normal);
      float u=stamp.x,vv=stamp.y,s=stamp.z;
      vec2 xy=vec2(u,vv);
      vec3 patina=texture2D(lattice,xy*vec2(.068,.078)+s).rgb;
      vec3 pits=texture2D(lattice,xy*vec2(.56,.74)+.18*patina.r+s).rgb;
      float scratch=texture2D(lattice,xy*vec2(.018,1.3)+s).g;
      float band=abs(vv-.5);
      float frame=step(.5,stamp.w);
      float wear=(smoothstep(.55,.95,pits.g)*.65+.35*patina.b);
      float gold=smoothstep(.12,.58,s+.54*patina.r-.27*patina.b);
      float inlay=1.-smoothstep(.012,.046,abs(band-.278));
      float rib=exp(-abs(band-.156)*54.);
      float wearLine=step(.82,scratch)*.25;
      float crest=shine((abs(fract(u*3.+.5)-.5)+band*1.37-.21)*26.);
      float vines=shine((vv-.5-.103*sin(9.43*u+s*3.))*51.)
                 +shine((vv-.5+.103*sin(9.43*u+s*3.))*51.);
      n=normalize(n+(pits-.5)*.12+vec3(.0,wearLine,.0)+.087*(patina-.5));
      if(dot(n,v)<0.)n=-n;
      vec3 r=reflect(-v,n);
      float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
      float top=max(0.,dot(r,normalize(vec3(-.64,-.79,.39))));
      float sun=max(0.,dot(r,normalize(vec3(.84,.44,.32))));
      float stripe=shine((r.y-.23*r.x+.18*r.z+.18)*8.7);
      vec3 probe=texture2D(stage,.5+r.xy*.439).rgb;
      vec3 albedo=mix(vec3(.52,.62,.705),vec3(.891,.573,.28),gold);
      vec3 spec=vec3(.14,.134,.142)+vec3(.65,.77,1.)*(1.28*pow(top,5.)+stripe)
                +vec3(1.,.71,.43)*(3.22*pow(sun,12.)+.62*shine((r.x-.47)*15.));
      float polish=.57+.31*pits.r+.24*scratch+.16*wearLine;
      float mark=frame*(.49*crest+.82*inlay+.41*vines+.38*rib);
      vec3 color=mix(albedo,vec3(.56,.26,.08),.46*wear)*spec*polish+probe*.43;
      color+=.15*rim*vec3(1.,.83,.704);
      color*=1.-.56*frame*shine((band-.221)*42.);
      color+=vec3(1.,.84,.58)*(.31*rim+.71*pow(top,21.));
      color+=vec3(1.,.62,.26)*(mark*(.54+.44*light.y)+.53*max(0.,light.x)*(.78+mark));
      color*=.97+.4*light.w;
      gl_FragColor=vec4(color*cover,cover);
    }`;
  function casting(){
    const data=[];
    const count=scene.w<640?18:24;
    const step=PI*2/count;
    for(let j=0;j<2*count;j++){
      const chip=j>=count;
      const sector=(j%count)*step+rnd(-.06,.06)*step;
      const seed=Math.random()+Number(chip),id=rnd(-1,1),web=step*(chip?rnd(.071,.18):rnd(.201,.481));
      const h=chip?rnd(.003,.008):(j%4===0?rnd(.019,.028):rnd(.008,.016));
      const d=chip?rnd(.002,.006):rnd(.008,.014);
      // Chamfered lip, raised bands and a recessed bronze centre.
      const outline=[[-1,-.64],[-.86,-1],[.86,-1],[1,-.64],[1,.52],[.85,.9],
        [.74,.9],[.64,.66],[.55,.66],[.46,.8],[-.46,.8],[-.55,.66],
        [-.64,.66],[-.74,.9],[-.85,.9],[-1,.52]];
      const L=outline.length;
      const slices=chip?2:7;
      const shape=[];
      for(let k=0;k<=slices;k++){
        const u=k/slices*2-1;
        const tear=k===0||k===slices;
        const angle=tear?rnd(-.33,.33):0;
        const row=outline.map(([y,z])=>[
          u+angle*y+(tear?rnd(-.073,.073):0),y*h*(1-.13*u*u+.12*sin(u*8+id*3.1))+rnd(-.0004,.0004),
          z*d+rnd(-.00021,.00021),y*.5+.5
        ]);
        shape.push(row);
      }
      function face(a,b,c,ny,nz,kind,nx=0){
        const r=Math.hypot(nx,ny,nz);
        for(const p of [a,b,c]){
          const ang=p[0]*web;
          const x=(nx*cos(ang)+ny*sin(ang))/r,y=(ny*cos(ang)-nx*sin(ang))/r;
          data.push(...p,id,sector,seed,web,x,y,nz/r,kind);
        }
      }
      for(let k=0;k<slices;k++){
        for(let i=0;i<L;i++){
          const at=(i+1)%L;
          const a=shape[k][i],b=shape[k][at],c=shape[k+1][at],q=shape[k+1][i];
          const y=b[2]-a[2],z=a[1]-b[1];
          face(a,b,c,y,z,+(i>3));face(c,q,a,y,z,+(i>3));
        }
      }
      for(const k of [0,slices]){
        const sign=k===0?-1:1;
        for(let i=0;i<L;i++){
          const a=shape[k][i],b=shape[k][(i+1)%L];
          face(a,b,[sign,0,0,.5],rnd(-.17,.17),rnd(-.12,.12),0,sign);
        }
      }
    }
    return new Float32Array(data);
  }

  const prepare=armoryPipeline(lens,[[vertex,fragment],[membraneVertex,grainFragment],[chimeVertex,chimeFragment]],false);
  function mount(program,attributes){
    if(!program)return null;
    const buffer=gl.createBuffer(),slots=attributes.map(name=>gl.getAttribLocation(program,name));
    const uniforms={program,buffer,slots};
    for(const name of ['view','blade','t','modes','hand','pitch','pixel','stage'])uniforms[name]=gl.getUniformLocation(program,name);
    return uniforms;
  }
  function prepareDust(){
    const {w,h,hand}=scene;
    const {sheet,brass}=shader;
    const pitch=rnd(0,PI*2);
    if(brass){
      const segments=casting();
      gl.useProgram(brass.program);
      gl.uniform2f(brass.view,w,h);
      gl.uniform1f(brass.hand,hand);gl.uniform1f(brass.pitch,pitch);
      gl.uniform1i(brass.stage,1);
      gl.bindBuffer(gl.ARRAY_BUFFER,brass.buffer);
      gl.bufferData(gl.ARRAY_BUFFER,segments,gl.STATIC_DRAW);
      brass.count=segments.length/12;
      gl.useProgram(shader.program);
    }
    if(!sheet)return;
    const count=scene.count=w<650?58900:114200;
    const data=new Float32Array(count*8);
    for(let i=0;i<count;i++){
      const j=i*8;
      const row=rnd(-1,1);
      const line=Math.round(row*4)/4;
      const scatter=rnd(-1,1);
      data[j]=rnd(0,2*PI);
      data[j+1]=i%3===0?row:line+.008*scatter;
      data[j+2]=rnd(-1,1);
      data[j+3]=Math.random();
      data[j+4]=rnd(-1,1);
      data[j+5]=rnd(-1,1);
      data[j+6]=Math.random();
      data[j+7]=scatter**3*(i%7?1:3.83);
    }
    gl.useProgram(sheet.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,sheet.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    gl.uniform2f(sheet.view,w,h);
    gl.uniform1f(sheet.pixel,lens.width/w);
    const order=3+Math.floor(rnd(0,3));
    gl.uniform3f(sheet.modes,order,order+(Math.random()<.5?2:3),order*3+1);
    gl.uniform1f(sheet.pitch,pitch);
    gl.uniform1f(sheet.hand,hand);
    gl.useProgram(shader.program);
  }
  function resonate(x,y,size,t){
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    for(const pass of [shader.brass,shader.sheet]){
      if(!pass)continue;
      const powder=pass===shader.sheet;
      gl.useProgram(pass.program);
      gl.uniform4f(pass.blade,x,y,size,scene.unit);
      gl.uniform1f(pass.t,t);
      gl.bindBuffer(gl.ARRAY_BUFFER,pass.buffer);
      pass.slots.forEach((slot,i)=>{
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot,4,gl.FLOAT,false,16*pass.slots.length,i*16);
      });
      if(powder){
        gl.depthMask(false);
        gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
        gl.drawArrays(gl.POINTS,0,scene.count);
        gl.depthMask(true);
      }else{
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLES,0,pass.count);
      }
      for(const id of pass.slots)gl.disableVertexAttribArray(id);
    }
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,shader.vertices);
    gl.enableVertexAttribArray(shader.corner);
    gl.vertexAttribPointer(shader.corner,2,gl.FLOAT,false,0,0);
    gl.useProgram(shader.program);
  }
  function init(){
    const state=prepare();
    if(!state)return;
    gl=state.gl;
    const [program,powderProgram,brassProgram]=state.programs;
    const vertices=gl.createBuffer();
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,2,0,0,2]),gl.STATIC_DRAW);
    const corner=gl.getAttribLocation(program,'corner');
    gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    const data=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(program,'stage'),1);
    const uniforms={program,vertices,corner,
      sheet:mount(powderProgram,['strand','jitter']),
      brass:mount(brassProgram,['face','datum','norm'])};
    for(const name of ['t','view','seed','blade','energy','pulses[0]'])uniforms[name]=gl.getUniformLocation(program,name);
    return uniforms;
  }
  // Rebuild the optical surface only after a carousel/scroll movement or
  // image load. UI labels are separate, always available to pointer input.
  function capture(rect){
    const {w,h,atlas}=scene;
    const g=atlas.getContext('2d');
    const ready=el=>location.protocol!=='file:'&&el.naturalWidth>0&&new URL(el.src,document.baseURI).origin===location.origin;
    g.setTransform(atlas.width/w,0,0,atlas.height/h,0,0);
    g.clearRect(0,0,w,h);
    const cinema=document.documentElement.classList.contains('cinematic');
    if(!cinema&&ready(shop)){
      const s=max(w/shop.naturalWidth,h/shop.naturalHeight);
      const sw=shop.naturalWidth*s,sh=shop.naturalHeight*s;
      g.drawImage(shop,(w-sw)/2,(h-sh)/2,sw,sh);
      const veil=g.createLinearGradient(0,0,0,h);
      veil.addColorStop(0,'#07090ba6');veil.addColorStop(.45,'#0b0d1099');veil.addColorStop(1,'#100c09cb');
      g.fillStyle=veil;g.fillRect(0,0,w,h);
    }
    const cards=[...document.querySelectorAll('.weapon-card:not([hidden]) img')];
    cards.sort((a,b)=>a.parentElement.style.zIndex-b.parentElement.style.zIndex);
    for(const img of cards){
      if(!ready(img))continue;
      const r=img.getBoundingClientRect(),parent=img.parentElement;
      if(r.right<0||r.left>w)continue;
      g.globalAlpha=Number(parent.style.opacity);
      g.drawImage(img,r.left,r.top,r.width,r.height);
      // The gallery captions and shop are absent from the cinematic reflection.
      if(cinema)continue;
      g.fillStyle='#080a0f';g.globalAlpha*=Number(parent.querySelector('.card-shade').style.opacity);
      g.fillRect(r.left,r.top,r.width,r.height);
      g.globalAlpha=1;
      const shade=g.createLinearGradient(0,r.bottom-58,0,r.bottom);
      shade.addColorStop(0,'#06090d00');shade.addColorStop(1,'#06090de6');
      g.fillStyle=shade;g.fillRect(r.left,r.bottom-58,r.width,58);
    }
    try{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    }catch{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    scene.sample=rect;
  }

  function score(){
    return [.23,1.86,3.94,5.48,7.53,9.37].map((start,i)=>({
      start:start+rnd(-.018,.021),speed:rnd(.179,.217),angle:rnd(0,2*PI),ecc:rnd(.936,1.056),
      fall:[.82,.98,.93,1.23,.9,1.16][i],sweep:rnd(-.61,.61),r:0,k:0
    }));
  }
  function spray(unit,w,h){
    // Layers at different focal depths. All dust is seeded once, not
    // re-drawn at random positions, so individual grains ride each crest.
    return Array.from({length:w<650?1750:3670},(_,i)=>{
      const a=rnd(0,2*PI),d=rnd(.04,.73),z=rnd(-.23,.38);
      const near=i%38===0;
      return {x:cos(a)*d*w/unit,y:sin(a)*d*h/unit,z,
        life:rnd(1.91,4.76),offset:rnd(0,6),a,
        size:near?rnd(2,5.2):rnd(.28,1.34),lit:Math.random(),near};
    });
  }
  function haloSprite(){
    const c=document.createElement('canvas');
    c.width=c.height=96;
    const g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);
    r.addColorStop(0,'#fffff4');r.addColorStop(.065,'#fff5d3');
    r.addColorStop(.17,'#ffe2acaa');r.addColorStop(.42,'#ffb24a42');r.addColorStop(1,'#ec8c1700');
    g.fillStyle=r;g.fillRect(0,0,96,96);
    return c;
  }
  function halo(x,y,w,h,a){
    ctx.globalAlpha=min(1,max(0,a));
    ctx.drawImage(grain,x-w,y-h,2*w,2*h);
  }
  function disturbance(x,y,u,t){
    // Impulse, inertial travel and damped recoil are evaluated per grain
    // from the local arrival time, including the offset through depth.
    const {dust,active}=scene;
    for(const d of dust){
      const age=(t+d.offset)%d.life/d.life;
      const a=d.a+t*.41;
      const dx=d.x+.014*sin(a+age*4.);
      const dy=d.y-.049*age+.009*cos(a*3.);
      const radius=sqrt(dx*dx+dy*dy)+.0001;
      let gain=0,shift=0,smear=0;
      for(const wave of active){
        const front=wave.r-sqrt(dx*dx+(dy*wave.ecc)**2+d.z*d.z*.19);
        if(front<-.047||front>.23)continue;
        const b=max(0,front),speed=exp(-12*b);
        const factor=wave.k*smooth((front+.047)/.071);
        const strength=factor*speed;
        shift+=strength*sin(21*b+.58)*(.037+.047*d.lit);
        gain+=strength*(1.57+.64*cos(52*b));
        smear+=strength;
      }
      const fade=sin(PI*age)*smooth((t-radius*1.93)/.81);
      const power=min(1,(.18+gain*.82)*fade*(.45+d.lit));
      if(power<.02)continue;
      const travel=u*(1+shift/radius);
      const px=x+dx*travel,py=y+dy*travel+u*shift*d.z;
      const size=d.size*(1+d.z+.31*gain);
      if(d.near){
        halo(px,py,size*3.6,size*3.6,power*.57);
      }else{
        ctx.globalAlpha=power;
        ctx.fillStyle=d.lit>.3?'#ffe2b4':'#c0deff';
        ctx.beginPath();ctx.arc(px,py,size*.62,0,PI*2);ctx.fill();
        if(smear>.23&&d.lit>.5){
          const speed=size*smear*6.2/radius;
          ctx.lineWidth=size*.64;ctx.strokeStyle='#ffe6babb';
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px-dx*speed,py-dy*speed);ctx.stroke();
        }
      }
    }
  }
  function arcs(x,y,unit,t){
    for(const wave of scene.active){
      const angle=wave.angle+wave.sweep*(t-wave.start);
      const radius=unit*wave.r;
      for(let i=0;i<8;i++){
        const a0=angle+(i%2?PI:0)+sin(i*11+wave.angle)*.79;
        const r=radius-unit*(i<2?0:(.016+.015*(i%4))*(1+wave.r*.64));
        if(r<4)continue;
        const width=.52+.38*cos(i*79+angle);
        const alfa=wave.k*smooth(r/(unit*.061))*(i<2?.64:.38);
        for(let j=0;j<3;j++){
          const path=new Path2D();
          const arc=width*(1-j*.25);
          for(let k=0;k<=56;k++){
            const a=a0+arc*(k/28-1);
            const n=.0033*sin(a*11+t*1.37)+.0012*cos(a*47-4.1*t+i)+.00064*sin(92*a-t*1.3);
            const d=r+unit*(n+.002*j+.007*cos(a-wave.angle));
            path.lineTo(x+cos(a)*d,y+sin(a)*d/wave.ecc);
          }
          ctx.strokeStyle=j?'#ffe2b1':'#ffe0b5';
          ctx.lineWidth=(j===0?.015:j===1?.0031:.0009)*unit;
          ctx.globalAlpha=alfa*(j===0?.12:j===1?.46:.86);
          ctx.stroke(path);
        }
        if(i<2){
          const px=x+cos(a0)*r,py=y+sin(a0)*r/wave.ecc;
          halo(px,py,unit*.11,unit*.11,alfa*.74);
        }
      }
      // When GPU rendering is unavailable, keep the travelling shadows
      // and translucent return waves with a continuous radial gradient.
      if(!shader){
        ctx.save();ctx.translate(x,y);ctx.scale(1,1/wave.ecc);
        ctx.globalCompositeOperation='source-over';
        const spread=unit*(.16+.055*wave.r);
        const g=ctx.createRadialGradient(0,0,max(0,radius-spread),0,0,radius+spread*.17);
        g.addColorStop(0,'#ffcc8800');g.addColorStop(.24,'#ebc59455');
        g.addColorStop(.29,'#aeceff09');g.addColorStop(.47,'#ffe5ae9a');
        g.addColorStop(.54,'#e7a96226');g.addColorStop(.7,'#25171290');
        g.addColorStop(.8,'#facc8182');g.addColorStop(.845,'#ffefc7d0');
        g.addColorStop(.86,'#fbe9c556');g.addColorStop(1,'#e9c88600');
        ctx.globalAlpha=wave.k;ctx.fillStyle=g;
        ctx.fillRect(-radius-spread,-radius-spread,2*(radius+spread),2*(radius+spread));ctx.restore();
      }
    }
  }
  function render(t){
    const {img,unit,w,h,waves,active,values,sample}=scene;
    const rect=img.getBoundingClientRect();
    const x=rect.left+rect.width/2,size=rect.height,y=rect.top+size*.487;
    active.length=0;values.fill(0);
    let energy=.18+.075*sin(t*4.);
    for(const wave of waves){
      const age=t-wave.start;
      if(age<0)continue;
      wave.r=age*wave.speed+.051*(1-exp(-4.3*age));
      if(wave.r>1.02)continue;
      wave.k=wave.fall*smooth(age/.3)*smooth((1.02-wave.r)/.46);
      energy+=wave.fall*exp(-age*3.15);
      const i=active.length*4;
      values[i]=wave.r;values[i+1]=wave.k;values[i+2]=wave.angle+wave.sweep*age;values[i+3]=wave.ecc;
      active.push(wave);
    }
    if(shader){
      if(!sample||abs(rect.top-sample.top)+abs(rect.left-sample.left)+abs(rect.height-sample.height)>1.26)capture(rect);
      gl.uniform4f(shader.blade,x,y,size,unit);gl.uniform1f(shader.t,t);
      gl.uniform1f(shader.energy,energy);gl.uniform4fv(shader['pulses[0]'],values);
      gl.drawArrays(gl.TRIANGLES,0,3);
      resonate(x,y,size,t);
    }
    ctx.clearRect(0,0,w,h);
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    arcs(x,y,unit,t);
    disturbance(x,y,unit,t);
    // Brief reflected light at the guard and in the fractured stone.
    halo(x,y-size*.267,size*.66,size*.017,energy*.76);
    halo(x,y-size*.267,size*.153,size*.153,energy+.14);
    halo(x,y+size*.367,size*.37,size*.057,energy*.76);
    halo(x,y+size*.367,size*.17,size*.17,.63*energy+.12);
    if(!shader)halo(x,y,size*.09,size*.51,energy+.13);
    ctx.restore();
  }

  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');scene=null;
    lens.width=lens.height=powder.width=powder.height=1;
    if(shader)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  }
  function draw(now){
    if(!scene)return;
    const t=Math.max(0,(now-scene.start)/1000);
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(3.97);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.55)*smooth((2.2-t)/.81));
    }else{
      screen.style.opacity=String(smooth(t/.34)*smooth((12-t)/1.85));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/resonance.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,unit=sqrt(w*h);
    const ratio=min(devicePixelRatio||1,2,sqrt(1580000/(w*h)));
    powder.width=Math.round(w*ratio);powder.height=Math.round(h*ratio);
    ctx.setTransform(powder.width/w,0,0,powder.height/h,0,0);
    if(!grain)grain=haloSprite();
    if(!shader)shader=init();
    scene={w,h,img,unit,hand:Math.random()<.5?1:-1,waves:score(),dust:spray(unit,w,h),active:[],values:new Float32Array(16),last:0};
    if(shader){
      const scale=min(1.76,sqrt(1190000/(w*h)));
      lens.width=Math.round(w*scale);lens.height=Math.round(h*scale);
      gl.viewport(0,0,lens.width,lens.height);
      gl.uniform2f(shader.view,w,h);gl.uniform2f(shader.seed,rnd(1,200),rnd(1,200));
      prepareDust();
      const atlas=scene.atlas=document.createElement('canvas');
      atlas.width=lens.width;atlas.height=lens.height;
      if(!shop.src)shop.src='./assets/armory/shop.webp';
      const pending=scene;
      for(const el of [shop,...document.querySelectorAll('.weapon-card:not([hidden]) img')]){
        if(!el.naturalWidth)el.decode().then(()=>{
          if(scene===pending){scene.sample=null;scene.still=false;}
        }).catch(()=>{});
      }
    }
    scene.start=performance.now();
    if(event.detail&&!reduce.matches){
      const side=scene.hand*rnd(.19,.31);
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.32,side*.48],[1.91,side],[3.96,-side],[5.54,0],[6.22,side*.91],
        [7.56,-side],[9.46,side],[10.6,-side*.74],[11.88,0]];
    }
    screen.style.opacity='0';screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  lens.addEventListener('webglcontextlost',e=>{e.preventDefault();shader=null;stop();});
  lens.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:resonance',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  reduce.addEventListener('change',stop);
})();
