(() => {
  'use strict';
  const screen=document.createElement('div');
  const glass=document.createElement('canvas'),snow=document.createElement('canvas');
  screen.className='frost-screen';screen.dataset.effect='frost';
  screen.setAttribute('aria-hidden','true');screen.append(glass,snow);document.body.append(screen);
  const ctx=snow.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {cos,sin,min,max,abs,PI,sqrt}=Math;
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const clamp=x=>max(0,min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=(x,a)=>Math.exp(-x*x/(a*a));
  let scene,gl,program,frame;
  const textures=[new Image(),new Image()];

  const vertex=`
    attribute vec2 point;
    varying vec2 uv,screenUV;
    uniform vec2 view,base,axis,extent;
    void main(){
      uv=point;
      vec2 normal=vec2(axis.y,-axis.x);
      screenUV=(base+axis*(extent.y*point.y)+normal*(extent.x*point.x))/view;
      gl_Position=vec4(screenUV*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv,screenUV;
    uniform vec2 view,base,axis,extent;
    uniform vec3 blade,seed;
    uniform vec2 crown;
    uniform sampler2D grain,ice,sky;
    uniform float time,age,phase,opacity;
    uniform bool spike;

    // A repeatable density field. Its two channels advect one another.
    vec2 n(vec2 p){return texture2D(grain,p/256.).rg;}
    float density(vec2 p){
      mat2 a=mat2(1.77,-1.04,1.04,1.77);
      float f=.52*n(p).r;p=a*p;
      f+=.26*n(p).g;p=a*p;
      return f+.15*n(p).r+.07*n(a*p).g;
    }
    float sq(float a){return a*a;}
    float pulse(float t,float r){return exp(-sq(t/r));}
    vec4 over(vec4 top,vec4 back){return top+(1.-top.a)*back;}
    vec4 layer(vec3 color,float alpha){return vec4(color*alpha,alpha);}

    vec4 frost(){
      vec2 pixel=screenUV*view;
      float unit=min(view.x,view.y);
      vec2 p=pixel/unit;
      vec2 edge=min(screenUV,1.-screenUV);
      vec2 offset=(pixel-blade.xy)/blade.z;
      float vertical=smoothstep(.04,.33,offset.y)*(1.-smoothstep(.79,.98,offset.y));
      float centre=1.-.76*pulse(offset.x,.35);
      // Vapour rolls down, away from the cold steel, then billows near the rock.
      vec2 flow=p*4.4+seed.xy;
      flow.y-=time*.29;
      flow.x-=(.24*sign(offset.x)+.19*seed.z)*time;
      vec2 curl=n(flow*1.47+time*.21)+.37*n(flow*4.4-time*.22);
      float cloud=density(flow*2.+curl*1.9);
      float wisps=density(flow*6.+cloud*4.+curl*2.3);
      float body=smoothstep(.28,.83,cloud*.67+wisps*.55-.09);
      // Wind bends the advancing surface. Only the trailing plume drifts:
      // the partly frozen pattern stays in one place on the glass.
      vec2 world=(pixel-blade.xy-vec2(0.,blade.z*.484))/unit;
      vec2 fromRock=world-vec2(0.,blade.z*.326/unit);
      vec2 fromGem=world+vec2(0.,blade.z*.258/unit);
      vec2 wind=vec2(seed.z,-.23);
      vec2 noiseAt=p*3.81+seed.xy;
      vec2 coldAir=n(noiseAt+1.77*n(noiseAt*2.)-time*.32*wind);
      float waveNoise=.57*cloud+.28*coldAir.y+.15*wisps;
      float cutting=.14*(waveNoise-.5)+.045*(wisps-.5);
      float aura=length(world+(.031+.039*cloud)*(coldAir-.5));
      float crest=length(fromRock*vec2(.75,1.12))+cutting;
      float iceFront=length(fromGem*vec2(.74,1.))+.2*(coldAir.r-.5);
      float wake=pulse(iceFront-.47*(time-.54),.091)*pulse(time-1.48,.85);
      float shock=pulse(crest-.78*(time-3.02),.078)*pulse(time-3.48,.56);
      float release=pulse(aura+cutting-1.12*(time-6.6),.088)*pulse(time-6.99,.57);
      float vapour=pulse(crest-.52*(time-3.09),.16)*pulse(time-3.68,.82);
      float charge=smoothstep(.55,1.84,time)*(1.-smoothstep(7.,9.6,time));
      float run=smoothstep(.1,1.03,time)*(1.-smoothstep(3.05,3.88,time))*pulse(offset.y-.226-.594*smoothstep(.66,3.08,time),.154);
      float distanceToBlade=abs(offset.x);
      float cold=pulse(distanceToBlade-.082,.099)*vertical;
      float rolling=pulse(offset.y-.81,.106+cloud*.21)*exp(-distanceToBlade*1.93);
      float breath=clamp(.53*cold+.98*rolling+.4*pulse(edge.y,.21)*centre,0.,1.);
      float arrival=smoothstep(.19,2.74,time-1.61*distanceToBlade);
      float mist=body*breath*arrival*smoothstep(.009,.117,distanceToBlade);
      mist+=.36*run*body*pulse(distanceToBlade,.151)+.25*vapour*body;
      mist*=1.-smoothstep(8.42,11.92,time);
      vec3 fog=mix(vec3(.091,.205,.34),vec3(.71,.871,.97),smoothstep(.25,.812,wisps));
      vec4 atmosphere=layer(fog,min(.875,mist*.81));
      // Broken crescents of mist, the second shock radiating from the rock.
      float wave=.53*wake+.62*shock+.76*release;
      float fold=smoothstep(.27,.82,body*.66+wisps*.62);
      float sparks=pulse(crest-.78*(time-3.02),.017)*pulse(time-3.37,.43)
        +pulse(aura+cutting-1.12*(time-6.6),.012)*pulse(time-6.9,.45);
      float crackling=.27*sparks*smoothstep(.39,.78,wisps)*smoothstep(.03,.17,distanceToBlade);
      vec3 radiance=mix(vec3(.124,.48,.72),vec3(.81,.96,1.),fold);
      atmosphere=over(layer(radiance,min(.78,wave*fold*.51+crackling)),atmosphere);
      // The six ridges split light from the metal into soft shafts. The
      // angular pattern follows the actual crystal, not the viewport axes.
      float kindle=smoothstep(1.7,4.2,time)*(1.-smoothstep(6.69,7.82,time));
      if(kindle>.002){
        vec2 rayPos=offset-vec2(0.,.484);
        float d=length(rayPos)/crown.x;
        vec2 dir=rayPos/max(.001,length(rayPos));
        float phi=dot(dir,vec2(cos(crown.y),sin(crown.y)));
        float triple=4.*phi*phi*phi-3.*phi;
        float spectral=pow(min(1.,abs(triple)),5.);
        float turn=time*.062;
        vec2 rayUV=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*dir;
        vec2 sheets=n(13.*rayUV+seed.xy+time*.19);
        vec2 fine=n(42.*rayUV+seed.yx+sheets*.79);
        float scatter=smoothstep(.21,.79,sheets.r*.56+fine.r*.26+.18*body);
        float silver=smoothstep(.43,.92,sheets.g*.48+fine.g*.27+.25*wisps);
        float shafts=(.17+.83*spectral)*(.46*scatter+.78*silver)+.11*spectral;
        float lengthen=1.-smoothstep(.04,.61+1.27*kindle,d+.22*(cloud-.56));
        float bounce=kindle*lengthen*smoothstep(.01,.113,distanceToBlade)*(.33+.76*body);
        float fracture=pulse(time-6.62,.24)+.54*pulse(time-6.98,.29);
        float haze=(.43*shafts+.078)*bounce*(.85+1.86*fracture);
        vec3 beam=mix(vec3(.21,.56,.84),vec3(.76,.949,1.),silver);
        atmosphere.rgb+=beam*haze;
      }
      // A narrow silver lining travelling along the real blade silhouette.
      vec2 cardUV=offset*vec2(1.339,1.)+vec2(.5,0.);
      if(abs(offset.x)<.16&&offset.y>.029&&offset.y<.91){
        float masked=smoothstep(.28,.76,texture2D(sky,cardUV).b)*pulse(offset.x,.094);
        float fuel=run*1.36+charge*(.18+.21*wisps)+pulse(time-6.67,.31)*.79;
        atmosphere.rgb+=vec3(.52,.86,1.)*masked*fuel*(.12+.32*wisps);
      }
      // The glass photo supplies the fine branching and relief. Jitter the
      // magnification along each edge while keeping its outside edge pinned.
      vec2 flip=step(vec2(.5),fract(seed.xy));
      vec2 st=mix(uv,1.-uv,flip);
      vec2 drift=n(p*3.41+seed.xy)+.33*n(p*9.+seed.yx)-.665;
      st+=min(edge,vec2(.125))*(.53*drift+.22*sin(seed.yx+uv.yx*7.));
      vec4 rime=texture2D(ice,st);
      float borders=min(edge.x*1.42,edge.y);
      float grow=density(p*4.7+seed.yx);
      float frostTime=.74+1.26*length(fromGem*vec2(.74,1.))+11.64*borders+2.32*(grow-.5)+.56*sin(seed.x+p.x*6.+p.y*5.);
      frostTime+=.41*density(p*46.+seed.xy)-.54*rime.a;
      float ageHere=time-max(.63,frostTime);
      float fade=1.-smoothstep(7.83,10.00,time+.97*(grow-.5)-4.65*(.23-borders));
      float advance=smoothstep(-.044,.37,ageHere)*fade;
      float glint=pulse(ageHere-.23,.28)+.48*pulse(time-6.63-1.3*grow,.38);
      vec4 surface=vec4(0.);
      if(rime.a>.01&&advance>.0){
        vec2 stepUV=1./view;
        vec3 next=texture2D(ice,st+stepUV*vec2(.7,1.)).rgb;
        float relief=(rime.r-next.r)*2.6;
        float shade=smoothstep(.41,.97,rime.r+.34*relief);
        vec3 icy=mix(vec3(.065,.19,.32),vec3(.82,.935,1.),shade);
        icy+=vec3(.45,.79,1.)*(glint*.37+max(0.,relief)*.55);
        float weight=smoothstep(.04,.89,rime.a)*(.18+.6*shade);
        surface=layer(icy,weight*advance*(.21+.79*centre));
      }
      return over(surface,atmosphere);
    }

    // View-space cross section of growing ice. A wide shoulder freezes first,
    // followed by a tapering neck with much finer, uneven horizontal ridges.
    float radius(float v,float progress){
      float taper=1.-v;
      float rings=(.015*sin(v*(96.+.68*phase)+phase)+.059*n(vec2(phase,v*38.)).g)*taper;
      float edge=.026*(n(vec2(phase,v*89.)).r-.5);
      return max(.001,(.16+.83*pow(max(taper,0.),1.56)+rings+edge)
              *smoothstep(-.025,.185,progress-v)*smoothstep(-.05,.25,progress));
    }
    vec4 icicle(){
      float v=uv.y;
      float progress=smoothstep(.0,1.,age);
      float width=radius(v,progress);
      float x=(uv.x*2.-1.+.045*sin(v*12.+phase)*v)/width;
      if(abs(x)>=1.||v>progress)discard;
      vec2 p=vec2(x*.83,v*extent.y/extent.x)+phase;
      vec2 f=n(p*vec2(4.,3.));
      vec2 detail=n(p*vec2(24.,16.)+.25*f);
      float turn=asin(x);
      float grooves=sin(38.*v+phase+3.*f.x)+.6*sin((131.+.42*phase)*v+3.*detail.y);
      float slope=(radius(v-.002,progress)-radius(v+.002,progress))*extent.x/(.008*extent.y);
      float nx=turn+.09*(detail.x-.5)+.15*(f.r-.5)+.022*grooves;
      vec3 normal=normalize(vec3(sin(nx),slope*.43+.045*grooves,cos(nx)));
      vec3 eye=vec3(0.,0.,-1.);
      vec3 reflection=reflect(eye,normal);
      vec3 refraction=refract(eye,normal,1./1.31);
      vec2 mirror=.5+.495*sin(reflection.xy*3.7+vec2(phase,v*2.9)+time*.078);
      vec2 inside=.5+.482*sin(refraction.xy*4.7+screenUV*3.4+f*.27);
      vec3 outer=texture2D(sky,mirror).rgb,core=texture2D(sky,inside).rgb;
      float fresnel=.06+.84*pow(1.-max(0.,normal.z),3.);
      vec3 color=mix(core*vec3(.8,.94,1.12),outer,.18+fresnel*.76)+vec3(.014,.042,.078);
      float sparkle=dot(reflection,normalize(vec3(.73*sin(time*.7+phase),-.5,.59)));
      float stripe=abs(reflection.x-.53+.13*sin(phase+time*.52));
      float highlight=pow(max(sparkle,0.),42.)+exp(-stripe*14.);
      highlight+=.58*exp(-abs(normal.x+.47+.02*grooves)*23.);
      float rim=pow(abs(x),7.);
      vec2 sampleIce=vec2(.025+.06*f.r,.5+.45*sin(p.y*.66+x*.2));
      float crust=texture2D(ice,sampleIce).g;
      float bubbles=smoothstep(.7,.94,n(p*vec2(49.,78.)).g);
      color+=vec3(.84,.94,1.)*(.83*highlight+.68*rim+.25*bubbles+.19*sq(crust));
      color+=vec3(.36,.66,.87)*pulse(progress-v,.071)*(1.-smoothstep(.7,1.04,progress));
      float alpha=(.85+.15*rim)*opacity*smoothstep(.0,.075,age);
      alpha*=smoothstep(0.,1.68,(1.-abs(x))*width*extent.x);
      return layer(min(vec3(1.),color),alpha);
    }
    void main(){if(spike)gl_FragColor=icicle();else gl_FragColor=frost();}`;

  // A stellar ice crystal grows at the blade, with six related but distinct
  // growth sectors. All dimensions are CSS pixels relative to the sword.
  // g is the distance to the rock. Positive z points towards the viewer.
  function crystallize(size,bladeHeight,w,hand){
    const g=.326*bladeHeight;
    const span=min(.459*size,bladeHeight*.36,w*.384);
    const sectors=[],jets=[],splinters=[];
    const a0=rnd(.063,.292)*hand;
    const melt=rnd(6.48,6.6);
    const pick=~~rnd(0,6),habit=rnd(.85,1.08);
    const sideCount=~~rnd(4,7);
    const branchOrder=Array.from({length:sideCount},(_,k)=>({
      u:.212+k*(.596/(sideCount-1))+rnd(-.018,.018),length:rnd(.85,1.09),
      shape:rnd(.66,1.13),plate:rnd(.66,1.16)
    }));
    // Store a compact growth tree for WebGL tessellation and the 2D fallback.
    // The root of every daughter is a specific point on the parent.
    function stem(list,x,y,z,angle,length,lean,radius,kind,start,duration,fracture,flight){
      const dx=cos(angle)*length,dy=sin(angle)*length,dz=lean*length;
      const s={x,y,z,dx,dy,dz,radius,kind,start,duration,fracture,flight,
        roll:rnd(-.61,.61),phase:rnd(.2,89)};
      // Match the last visible instant of each material in the vertex shader.
      s.end=kind>=5?start+1.91+flight[2]:kind===4?fracture+1.61:fracture+.31;
      list.push(s);return s;
    }
    function daughter(s,k,a,list,r,l,slant,delay,duration,type,split,flight){
      return stem(list,s.x+k*s.dx,s.y+k*s.dy,s.z+k*s.dz,a,l,slant,r,type,
        s.start+s.duration*k+delay,duration,split,flight);
    }
    // Start at the jewel, and run a narrow channel down the metal.
    // The star branches only when the channel reaches the centre.
    for(let side=0;side<6;side++){
      const angle=a0+PI/3*side+rnd(-.018,.018);
      const length=span*rnd(.88,1.02);
      const start=rnd(1.47,1.89),duration=rnd(2.46,3.28);
      const tilt=.139*cos(angle+hand*.68)+rnd(-.068,.068);
      const order=(6+hand*(side-pick))%6;
      const split=melt+.119*min(order,6-order)+rnd(0,.073);
      const velocity=[rnd(.071,.147)*cos(angle),rnd(.074,.143)*sin(angle),rnd(-.04,.13),rnd(-1.1,1.1)];
      const width=length*rnd(.021,.032);
      const trunk=stem(sectors,0,0,-.024*size,angle,length,tilt,width,0,start,duration,split+.2,velocity);
      for(const sign of [-1,1]){
        const fork=angle+sign*(PI/3+rnd(-.028,.028));
        for(const bud of branchOrder){
          const u=bud.u+rnd(-.013,.013);
          const l=length*(.472-.408*u)*bud.length*habit*rnd(.91,1.07);
          const r=width*(.81-.425*u)*bud.shape;
          const birth=rnd(.022,.128),life=duration*l/length*rnd(1.,1.29);
          const tBreak=split+.22*(1-u)+rnd(-.052,.066);
          const flight=[velocity[0]+cos(fork)*.064,velocity[1]+sin(fork)*.064,
            rnd(-.065,.28),sign*rnd(.46,1.97)];
          const arm=daughter(trunk,u,fork,sectors,r,l,tilt*.53+rnd(-.17,.17),birth,life,1,tBreak,flight);
          // Paired branchlets with occasional broad hexagonal end plates.
          const n=max(2,Math.round(l/span*13));
          for(let j=0;j<n;j++){
            const v=.21+.68*j/n+rnd(-.029,.029);
            const len=min(.095*length,l*(.47-.24*v))*rnd(.6,1.32);
            const a=fork+sign*rnd(1.004,1.094);
            const leaf=daughter(arm,v,a,sectors,r*rnd(.16,.48)*bud.plate,len,rnd(-.22,.2),
              rnd(.03,.14),rnd(.23,.64),2,tBreak-.055,flight);
            if(j%2===0&&l>.24*length)daughter(arm,v,fork-sign*1.047,sectors,r*.292,len*.6,rnd(-.1,.17),
              .08,.31,2,tBreak,flight);
            if(j===n-1&&bud.plate>1.)daughter(leaf,.51,a-sign*1.047,sectors,r*.3,len*.4,0,.02,.33,2,tBreak,flight);
          }
          if(bud.plate>1.)daughter(arm,.63,fork,sectors,min(r*1.43,l*.14),l*.47,
            arm.dz/l,.09,.51,3,tBreak,flight);
        }
        for(let j=0;j<9;j++){
          daughter(trunk,.135+j*.093,angle+sign*rnd(.89,1.09),sectors,width*rnd(.097,.22),
            length*rnd(.045,.111),rnd(-.25,.21),.12,.46,2,split+.125,velocity);
        }
      }
      if(habit>.88)daughter(trunk,.77,angle,sectors,width*1.32,length*.245,tilt,.055,.88,3,split,velocity);
    }
    // Crystalline outcrops follow the uneven skyline of the rock in frost.webp.
    // Each carries a different number of narrow secondary needles.
    for(const sign of [-1,1]){
      const origin=sign<0?.77:.846;
      const count=~~rnd(6,10);
      for(let i=0;i<count;i++){
        const u=(i+rnd(.25,.86))/count;
        const x=sign*(.027+u*.205)*bladeHeight;
        const y=(.81-.484+u*(origin-.81)+rnd(-.003,.017))*bladeHeight;
        const z=rnd(-.026,.005)*bladeHeight;
        const a=-PI*.5+sign*(u*.72+rnd(-.09,.53));
        const l=bladeHeight*(.069+.107*bell(u-.44,.35))*rnd(.58,1.17);
        const thick=l*rnd(.063,.133);
        const start=2.87+u*rnd(1.24,1.88)+rnd(.0,.39);
        const dur=rnd(.34,1.34);
        const end=rnd(8.62,10.44);
        const shard=stem(jets,x,y,z,a,l,rnd(-.42,.4),thick,4,start,dur,end,[0,0,0,0]);
        for(let j=0;j<3;j++){
          const k=rnd(.0,.33);
          daughter(shard,k,a+rnd(-.57,.57),jets,thick*rnd(.15,.64),l*rnd(.28,.74),
            rnd(-.3,.3),rnd(.02,.46),rnd(.24,1.17),4,end-rnd(.0,.48),[0,0,0,0]);
        }
      }
    }
    // Break long ribs in place. Each piece starts inside its parent with the
    // same axis and roll, then tumbles from a separate centre of mass.
    for(const s of sectors){
      if(s.kind>1)continue;
      const len=Math.hypot(s.dx,s.dy),angle=Math.atan2(s.dy,s.dx);
      const n=max(2,Math.ceil(18*len/span));
      for(let j=0;j<n;j++){
        const u=(j+rnd(0,.27))/n;
        const flight=[s.flight[0]*rnd(.55,2.4)+rnd(-.09,.09),s.flight[1]*rnd(.91,2.46)+rnd(-.12,.04),
          rnd(-.29,.36),rnd(-5.8,5.8)];
        const chip=stem(splinters,s.x+u*s.dx,s.y+u*s.dy,s.z+u*s.dz,angle,len*rnd(.58,.97)/n,s.dz/len,
          s.radius*rnd(.5,1.02)*(1.-.49*u),6,s.fracture+.15*(1-u),.07,0,flight);
        chip.roll=s.roll;
      }
    }
    // Small free pieces inherit their point of origin from the large plates.
    for(let i=0;i<(w<660?144:238);i++){
      const s=sectors[~~rnd(0,sectors.length)];
      const u=rnd(.16,1.0),ax=s.x+s.dx*u,ay=s.y+s.dy*u;
      const atRock=i%4===0;
      const a=atRock?rnd(-2.84,-.32):Math.atan2(ay,ax)+rnd(-.77,.77);
      const speed=atRock?rnd(.17,.5):rnd(.099,.48);
      const sz=rnd(.005,.032)*size*(i%15?1:1.73);
      stem(splinters,atRock?rnd(-.05,.05)*bladeHeight:ax,atRock?g:ay,atRock?0:s.z+s.dz*u,
        rnd(0,PI*2),sz,rnd(-.44,.49),sz*rnd(.11,.39),5,
        atRock?3.02+rnd(0,.46):s.fracture+rnd(-.05,.11),.12,0,
        [cos(a)*speed,sin(a)*speed,rnd(-.23,.5),rnd(-6.8,6.8)]);
    }
    const beacons=sectors.filter(s=>s.kind===0||s.kind===1&&s.phase%1<.42)
      .concat(jets.filter(s=>Math.hypot(s.dx,s.dy)>.086*bladeHeight));
    return {sectors,jets,splinters,beacons,span,a0,melt,first:cos(a0+pick*PI/3),size,height:bladeHeight};
  }

  // The suspended crystal turns in the wind. Hold its final orientation
  // once the first branch breaks so the airborne pieces don't jump.
  function orient(tree,t,wind){
    const age=max(0,min(t,tree.melt)-1.54);
    const roll=wind*(.024*age-.061);
    const pitch=.27*wind*sin(age*.863-.74);
    tree.pose=[cos(roll),sin(roll),cos(pitch),sin(pitch)];
    tree.direction=tree.a0+roll;
  }
  function project(tree,x,y,z,scale,turn){
    if(turn){
      const [cr,sr,cp,sp]=tree.pose;
      const rx=cp*x-sp*z;
      z=sp*x+cp*z;
      x=cr*rx-sr*y;y=sr*rx+cr*y;
    }
    const k=scale/(1.-clampDepth(z*scale/tree.size)/1.74);
    return [k*x,k*y,k];
  }
  const clampDepth=z=>max(-.6,min(.78,z));

  // The same hexagonal envelope covers stellar ribs, plates, rock spires and
  // flying chips. A moving growth front exposes fresh facets at its tip.
  const shardVertex=`
    precision highp float;
    attribute vec4 section,root,branch,span,motion;
    attribute vec3 corner;
    attribute float detailRadius;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float time,unit,reach;
    uniform vec4 pose;
    varying vec3 position,N,uvw;
    varying vec4 detail,life;
    varying float facet;
    float sat(float x){return clamp(x,0.,1.);}
    vec3 orient(vec3 v){
      v.xz=mat2(pose.z,pose.w,-pose.w,pose.z)*v.xz;
      v.xy=mat2(pose.x,pose.y,-pose.y,pose.x)*v.xy;
      return v;
    }
    void main(){
      float kind=branch.w;
      float t=time-span.x;
      float release=span.z;
      float age=max(0.,time-release);
      float full=span.y,progress=sat(t/full);
      float melting=0.,alpha=smoothstep(.0,.09,t);
      float chip=step(4.5,kind),spire=step(3.5,kind)-chip;
      float loose=0.,fade=0.;
      if(kind>4.5){
        progress=1.;
        loose=max(0.,t);
        alpha*=1.-smoothstep(.64,1.91+motion.z,loose);
        fade=1.-alpha;
      }else if(kind>3.5){
        melting=smoothstep(0.,1.61,age);
        alpha*=1.-melting;
        progress*=1.-melting*.48;
      }else{
        loose=min(.056,age)*.31;
        fade=smoothstep(.069,.31,age);
        alpha*=1.-fade;
      }
      if(alpha<=.001||progress<.001){
        gl_Position=vec4(3.,3.,2.,1.);
        return;
      }
      float seed=span.w;
      float L=length(branch.xyz);
      vec3 D=branch.xyz/L;
      float slide=motion.w*loose;
      float turn=root.w+slide*1.27;
      // Ribbon rolls about its own axis as its centre of mass falls.
      mat2 spin=mat2(cos(slide),sin(slide),-sin(slide),cos(slide));
      vec3 dir=vec3(spin*D.xy,D.z);
      vec3 side=normalize(vec3(-dir.y,dir.x,0.));
      vec3 up=cross(dir,side);
      vec3 across=cos(turn)*side+sin(turn)*up;
      vec3 through=cos(turn)*up-sin(turn)*side;
      float v=section.x;
      float plate=step(2.5,kind)*(1.-step(3.5,kind));
      float thick=mix(.56,.92,spire)-.24*plate;
      float shoulder=mix(.756+.092*sin(seed),.624,plate);
      float r;
      if(v<.1)r=mix(.63,.19,plate)+.25*spire;
      else if(v<.4)r=mix(.93,1.02,plate);
      else if(v<.6)r=1.-.07*spire;
      else if(v<.9)r=mix(.76-.31*spire,1.,plate);
      else r=.024;
      float u=v>.6&&v<.9?shoulder:v;
      if(kind>4.5)r*=.72+.4*fract(sin(seed*7.2+v*3.7)*172.);
      float newIce=smoothstep(0.,.44,progress);
      float width=detailRadius*r*newIce;
      float taper=(v>.6?(1.-shoulder)*L:.4*L);
      float incline=section.w*detailRadius/max(.001,taper*max(.15,progress));
      vec3 normal=normalize(across*section.y+through*(section.z/thick)+dir*incline);
      vec3 offset=(across*corner.x+through*(corner.y*thick))*width;
      vec3 Q=root.xyz+dir*(L*progress*u)+offset+(D-dir)*(.5*L);
      if(kind<3.5||(chip>.5&&span.x>5.)){
        Q=orient(Q);
        normal=orient(normal);
      }
      // A drag-limited initial impulse and gravity, both in scene units.
      float travel=(1.-exp(-loose*1.73))*.578;
      Q+=unit*(motion.xyz*travel+vec3(0.,loose*loose*mix(.23,.35,chip),0.));
      float ratio=blade.z/reach;
      Q*=ratio;
      Q.z=clamp(Q.z,-unit*.6,unit*.78);
      float scale=1.-Q.z/(unit*1.74);
      vec2 pivot=blade.xy+vec2(0.,blade.z*.484);
      vec2 pixel=pivot*scale+Q.xy;
      gl_Position=vec4((pixel*2./view-scale)*vec2(1.,-1.),-Q.z/unit*.58,scale);
      position=Q;
      N=normal;
      uvw=vec3(corner.xy*r,u);
      facet=corner.z;
      detail=vec4(seed,kind,detailRadius,L);
      life=vec4(alpha,progress,fade,age);
    }`;
  const shardFragment=`
    precision highp float;
    varying vec3 position,N,uvw;
    varying vec4 detail,life;
    varying float facet;
    uniform sampler2D sky,ice,grain;
    uniform float time,unit;
    uniform vec3 blade;
    float sq(float a){return a*a;}
    float sat(float x){return clamp(x,0.,1.);}
    vec2 noise(vec2 q){return texture2D(grain,q/256.).rg;}
    vec3 environment(vec3 d,vec2 pt,float seeds){
      // Dark cliffs, cloud cover and two bright gaps in the sky.
      vec2 st=.5+.48*sin(vec2(d.x*.94+d.z*.35,d.y+pt.y*.39)*3.14+seeds+pt*.65);
      vec3 c=texture2D(sky,st).rgb;
      float ridge=smoothstep(.16,.84,-d.y);
      float slab=abs(dot(d,vec3(-.78,.54,.32))-.09*sin(time*.77));
      return c*c*1.46+vec3(.13,.27,.39)*ridge
        +vec3(.76,.92,1.)*(exp(-slab*43.)*1.15+.74*smoothstep(.55,.89,-d.y));
    }
    void main(){
      float seed=detail.x;
      float kind=detail.y;
      float chip=step(4.5,kind);
      float pillar=step(3.5,kind)-chip;
      float star=1.-step(3.5,kind);
      float z=uvw.z;
      float f=facet;
      float a=life.x;
      vec2 q=vec2(f, z*detail.w/max(.25,detail.z));
      vec2 grain1=noise(q*vec2(5.41,1.68)+seed*37.);
      vec2 grain2=noise(q*vec2(17.,15.3)+seed*31.+grain1*.79);
      vec2 grain3=noise(q*vec2(42.,39.)+grain2*.85);
      vec3 n=normalize(N+vec3((grain1-.5)*.118+(grain2-.5)*.043,0.));
      vec3 ray=normalize(position-vec3(0.,0.,unit*1.74));
      if(dot(ray,n)>0.)n=-n;
      vec3 refl=reflect(ray,n);
      vec3 through=refract(ray,n,.76336);
      float cosV=sat(-dot(ray,n));
      float fres=.019+.91*pow(1.-cosV,4.47);
      // The far wall of the pore is alternately transparent or a second mirror.
      vec3 reverseN=normalize(vec3(-n.xy,n.z)+.36*vec3(uvw.x,uvw.y,.23));
      vec3 exitRay=refract(through,reverseN,1.31);
      float trap=1.-step(.1,dot(exitRay,exitRay));
      exitRay=mix(exitRay,reflect(through,reverseN),trap);
      vec2 rp=position.xy/blade.z;
      vec3 reflected=environment(refl,rp,seed);
      vec3 transmitted=environment(exitRay,rp+uvw.xy*.36,seed*.93);
      vec3 origin=texture2D(sky,vec2(.5,.484)+rp*vec2(1.339,1.)+exitRay.xy*.081).rgb;
      float band=sin(uvw.x*7.8+uvw.y*3.7+z*11.+seed+grain1.g*.14);
      // Fresnel reflections, longitudinal caustics, and tiny entrained bubbles.
      vec2 coatUV=vec2(.014+.059*fract(.29*seed)+.016*uvw.x,.13+.57*fract(seed*.17)+.22*z);
      vec4 coat=texture2D(ice,coatUV+.0018*grain1);
      float side=min(f,1.-f)*max(.46,detail.z);
      float edge=exp(-abs(side)*2.35);
      float cap=exp(-max(0.,1.-z)*detail.w*.32);
      float nucleus=exp(-length(rp)*7.22);
      float flash=exp(-sq((time-3.1)/.19))+exp(-sq((time-6.59)/.18));
      float sparks=pow(sat(dot(refl,normalize(vec3(.54*cos(time*.81),-.58,.67)))),83.);
      float frost=smoothstep(.49,.92,coat.g)*coat.a;
      float bubbles=smoothstep(.84,.97,grain2.g*.46+grain3.r*.54);
      float vein=sin(q.x*16.-z*4.1+sin(seed+z*12.)*.42+grain1.x*.51);
      float striae=pow(abs(vein),14.)*(.12+.42*grain1.r);
      float flare=pow(max(.0,cos(z*6.+seed+time*2.4)),13.);
      float arriving=smoothstep(.73,.99,z)*(1.-smoothstep(.7,1.,life.y));
      float caustic=pow(sat(1.-abs(band-.51+grain2.x*.068)*7.5),4.);
      float sweep=exp(-sq((length(rp)*4.75+grain1.r*.08-(time-4.3))/.25));
      vec3 col=mix(mix(origin,transmitted,.21+.56*trap),reflected,.135+.78*fres);
      // Blue-green transmission and white reflected light are separate.
      col*=mix(vec3(.29,.62,.82),vec3(.81,.95,1.06),.47+.36*band+.17*grain1.r);
      col+=vec3(.23,.54,.72)*(.035+(.20+flash*.42)*nucleus+.16*striae)
        +vec3(.74,.92,1.)*(edge*(.27+frost*.41+.39*flare+.43*sweep)+frost*.52+bubbles*.66
        +.43*caustic+.18*cap+sparks*2.4+arriving*.99+flash*(.097+.21*flare)+.31*striae);
      col+=vec3(.46,.88,1.)*(.11*life.z+flash*.086+arriving*.26+sweep*(.18+frost*.39));
      col+=vec3(.79,.89,1.)*chip*(.08+.49*pow(sat(refl.z),9.)+.47*flare);
      col=col/(1.+.72*max(.0,max(col.r,max(col.g,col.b))-.82));
      float clarity=.53+.16*trap+.25*fres+.38*edge+.62*frost+.4*arriving+.26*chip+.32*cap;
      a*=sat(clarity)*smoothstep(0.,.24,life.y);
      a*=1.-pillar*(1.-smoothstep(.02,.33,z+grain1.r*.073));
      if(kind<3.5){
        float splinter=life.w-.15*(1.-z)+.046*(grain2.x-.5)+.065*(grain1.y-.5);
        col+=vec3(.57,.91,1.)*exp(-sq((splinter-.027)/.042))*smoothstep(.0,.057,life.w);
        a*=1.-smoothstep(.018,.132,splinter);
      }
      vec2 local=rp+vec2(0.,.484);
      float guard=smoothstep(.186,.22,local.y)*(1.-smoothstep(.242,.285,local.y));
      float bladeMask=1.-smoothstep(.024+.057*guard,.045+.077*guard,abs(local.x));
      a*=1.-(1.-chip)*bladeMask*(1.-smoothstep(.78,.822,local.y));
      a*=1.-.41*star*(1.-smoothstep(.026,.132,length(rp)));
      if(a<.008)discard;
      a=sat(a);
      gl_FragColor=vec4(col*a,a);
    }`;

  // Shared unit cross-section, one instance per branch. Keep the facet
  // normal constant across each side but interpolate the bevel at its ends.
  function crystalMesh(){
    const vertices=[];
    const rings=[0,.215,.49,.79,1];
    for(let i=0;i<6;i++){
      const centre=(i+.5)*PI/3;
      const add=(level,k,slope)=>{
        const angle=(i+k)*PI/3;
        vertices.push(rings[level],cos(centre),sin(centre),slope,cos(angle),sin(angle),k);
      };
      for(let j=0;j<4;j++){
        const tilt=[-.6,-.07,.39,.77][j];
        add(j,0,tilt);add(j,1,tilt);add(j+1,0,tilt);
        add(j,1,tilt);add(j+1,1,tilt);add(j+1,0,tilt);
      }
    }
    return new Float32Array(vertices);
  }
  let crystals;
  function compile(vs,fs){
    const p=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,code);gl.compileShader(s);
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
      if(!gl.isContextLost())console.warn('Frost effect fallback:',gl.getProgramInfoLog(p));
      gl.deleteProgram(p);return null;
    }
    return p;
  }
  function setupCrystals(){
    const p=compile(shardVertex,shardFragment);
    if(!p)return null;
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,'grain'),0);
    gl.uniform1i(gl.getUniformLocation(p,'sky'),2);
    gl.uniform1i(gl.getUniformLocation(p,'ice'),1);
    const fields=['section','corner','root','branch','span','motion','detailRadius'];
    const slots=fields.map(k=>gl.getAttribLocation(p,k));
    const uniforms=Object.fromEntries(['time','blade','view','unit','reach','pose'].map(k=>[k,gl.getUniformLocation(p,k)]));
    const mesh=gl.createBuffer(),instances=gl.createBuffer(),shape=crystalMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh);
    gl.bufferData(gl.ARRAY_BUFFER,shape,gl.STATIC_DRAW);
    return {p,mesh,instances,shape,slots,uniforms,inst:gl.getExtension('ANGLE_instanced_arrays')};
  }
  function uploadCrystals(tree){
    const parts=[...tree.sectors,...tree.jets,...tree.splinters];
    tree.parts=parts;
    if(!crystals)return;
    const {instances,shape,inst}=crystals;
    const n=shape.length/7,total=parts.length;
    const data=new Float32Array(inst?total*17:total*n*24);
    let k=0;
    for(const s of parts){
      const values=[s.x,s.y,s.z,s.roll,s.dx,s.dy,s.dz,s.kind,s.start,s.duration,s.fracture,s.phase,...s.flight,s.radius];
      if(inst){data.set(values,k);k+=17;}
      else for(let j=0;j<n;j++){
        data.set(shape.subarray(j*7,j*7+7),k);k+=7;
        data.set(values,k);k+=17;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  }
  function drawCrystals(tree,t,card){
    if(t<1.46)return;
    if(!crystals){paintFacets(tree,t,card);return;}
    // Draw only the active span of the mesh. Before impact, no ground ice
    // or loose fragments enter the GPU. After shattering, skip the branches.
    const parts=tree.parts;
    let first=0,last=parts.length;
    while(first<last&&(parts[first].start>t||parts[first].end<t))first++;
    while(last>first&&(parts[last-1].start>t||parts[last-1].end<t))last--;
    if(first===last)return;
    const {p,slots,mesh,instances,shape,inst,uniforms:u}=crystals;
    const {w,h}=scene;
    gl.useProgram(p);
    gl.uniform2f(u.view,w,h);gl.uniform1f(u.time,t);
    gl.uniform1f(u.unit,tree.size);gl.uniform1f(u.reach,tree.height);
    gl.uniform3f(u.blade,card.x,card.top,card.h);gl.uniform4fv(u.pose,tree.pose);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CW);
    gl.bindBuffer(gl.ARRAY_BUFFER,inst?mesh:instances);
    let pos=0;
    const counts=[4,3,4,4,4,4,1];
    for(let i=0;i<slots.length;i++){
      if(inst&&i===2){pos=17*first;gl.bindBuffer(gl.ARRAY_BUFFER,instances);}
      const stride=inst?(i<2?7:17):24;
      const slot=slots[i];
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot,counts[i],gl.FLOAT,false,stride*4,pos*4);
      if(inst&&i>=2)inst.vertexAttribDivisorANGLE(slot,1);
      pos+=counts[i];
    }
    const n=shape.length/7,count=last-first;
    if(inst)inst.drawArraysInstancedANGLE(gl.TRIANGLES,0,n,count);
    else gl.drawArrays(gl.TRIANGLES,n*first,n*count);
    for(let i=0;i<slots.length;i++){
      if(inst&&i>=2)inst.vertexAttribDivisorANGLE(slots[i],0);
      gl.disableVertexAttribArray(slots[i]);
    }
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
  }
  // Pre-render translucent faces on small canvases for machines without
  // WebGL. The narrow sides pick up the same hoarfrost as the screen.
  function crystalAtlas(rime){
    return Array.from({length:12},(_,i)=>{
      const img=document.createElement('canvas');
      img.width=208;img.height=44;
      const c=img.getContext('2d'),spike=i>=6,k=i%6;
      const gradient=c.createLinearGradient(0,1,0,43);
      const seam=.28+.41*k/5;
      gradient.addColorStop(0,'#ecfdff');gradient.addColorStop(.082,'#577c9c');
      gradient.addColorStop(seam-.05,'#14243f');gradient.addColorStop(seam,'#bfd8e8');
      gradient.addColorStop(seam+.063,k%2?'#638ca8':'#415d80');
      gradient.addColorStop(.9,'#2b4056');gradient.addColorStop(1,'#d0f2ff');
      c.beginPath();c.moveTo(0,spike?4:11);c.lineTo(57,2);c.lineTo(spike?134:166,spike?9:5);
      c.lineTo(205,22);c.lineTo(spike?144:166,spike?34:39);c.lineTo(52,42);c.lineTo(0,spike?40:33);
      c.closePath();c.fillStyle=gradient;c.fill();c.strokeStyle='#d6f5ff';c.lineWidth=1.67;c.stroke();
      c.clip();
      if(rime.naturalWidth){
        const w=rime.naturalWidth,h=rime.naturalHeight;
        c.globalCompositeOperation='screen';c.globalAlpha=.68;
        c.drawImage(rime,k*.133*w,0,.158*w,.056*h,0,0,208,44);
      }
      c.globalCompositeOperation='destination-in';c.globalAlpha=1;
      const mask=c.createLinearGradient(0,0,208,0);
      mask.addColorStop(0,spike?'#0000':'#000a');
      mask.addColorStop(.38,'#000b');mask.addColorStop(.87,'#000d');mask.addColorStop(1,'#fff');
      c.fillStyle=mask;c.fillRect(0,0,208,44);
      return img;
    });
  }
  function paintFacets(tree,t,card){
    const {size,height}=tree;
    const atlas=tree.atlas||(tree.atlas=crystalAtlas(scene.rime));
    const factor=card.h/height;
    ctx.save();
    ctx.translate(card.x,card.top+.484*card.h);
    ctx.scale(factor,factor);
    ctx.globalCompositeOperation='source-over';
    ctx.save();
    // A negative silhouette leaves the metal, grip and guard in front.
    ctx.beginPath();ctx.rect(-size,-height,size*2,height*2);
    ctx.rect(-height*.031,-height*.469,height*.062,height*.81);
    ctx.clip('evenodd');
    ctx.beginPath();ctx.rect(-size,-height,size*2,height*2);
    ctx.rect(-height*.099,-height*.276,height*.198,height*.057);
    ctx.clip('evenodd');
    const roll=tree.direction-tree.a0;
    let behind=true;
    for(const s of tree.parts){
      const {x,y,z,dx,dy,dz,kind,flight,radius,phase}=s;
      const chip=kind>=5;
      if(behind&&chip){ctx.restore();behind=false;}
      const elapsed=t-s.start;
      if(elapsed<=0||t>s.end)continue;
      const dt=chip?elapsed:0;
      const fade=chip?smooth((dt-.64)/(1.27+flight[2])):kind===4?
        smooth((t-s.fracture)/1.61):smooth((t-s.fracture)/.246);
      if(fade>.992)continue;
      const progress=chip?1:clamp(elapsed/s.duration)*(kind===4?1.-.48*fade:1);
      const travel=(1.-Math.exp(-dt*1.73))*.578*size;
      const turn=kind<4||(chip&&s.start>5);
      const midX=x+dx*.5,midY=y+dy*.5;
      const dxAir=flight[0]*travel,dyAir=flight[1]*travel+size*dt*dt*.35;
      const length=Math.hypot(dx,dy),width=radius*smooth(progress/.44);
      if(width<.12)continue;
      const angle=Math.atan2(dy,dx)+dt*flight[3]+(turn?roll:0);
      const [px,py,k]=project(tree,midX,midY,z+dz*.5+flight[2]*travel,factor,turn);
      const depth=k/factor;
      const light=.5+.49*cos(phase+t*1.58+dt*5.);
      const tile=atlas[~~phase%6+(kind>=4?6:0)];
      ctx.save();ctx.scale(depth,depth);ctx.translate(px/k+dxAir,py/k+dyAir);ctx.rotate(angle);
      ctx.globalAlpha=(.73+.25*light)*smooth(elapsed/.13)*(1-fade);
      ctx.drawImage(tile,-length*.5,-width,length*progress,2*width);
      ctx.restore();
    }
    if(behind)ctx.restore();
    ctx.restore();
  }

  // Reuse the photographed cloud banks at the base of the blade for
  // soft plume trails in the canvas path.
  function paintVapour(t,card){
    const {x,h,top}=card,{size,img,wind,seed}=scene;
    const cold=smooth((t-.18)/2.37)*smooth((11.7-t)/2.83);
    if(!img.naturalWidth||!cold)return;
    if(!scene.plume){
      const fog=document.createElement('canvas');
      fog.width=fog.height=160;
      const c=fog.getContext('2d');
      c.drawImage(img,.551*img.naturalWidth,.653*img.naturalHeight,.187*img.naturalWidth,.145*img.naturalHeight,0,0,160,160);
      c.globalCompositeOperation='destination-in';c.drawImage(mist,0,0);scene.plume=fog;
    }
    ctx.save();ctx.globalCompositeOperation='screen';
    for(let i=0;i<25;i++){
      const sign=i%2?1:-1,theta=seed[i%2]+2.39*i;
      const dt=t-(i%3?3.05:6.58);
      if(dt<-.13)continue;
      const u=dt>0?.54*(1.-Math.exp(-dt*2.36)):0;
      const shifted=i%4?u:.2+.079*sin(theta+.41*t);
      const tx=x+sign*size*(.06+shifted*(.67+.33*cos(theta)))+size*.04*wind*sin(theta+t);
      const ty=top+h*(i%3?.77:.49)+size*(.11*sin(theta)-.1*dt);
      const r=size*(.26+.126*sin(theta+t*.45));
      ctx.save();ctx.translate(tx,ty);ctx.rotate(theta+.34*t);
      glow(scene.plume,0,0,r,cold*smooth((dt+.13)/.21)*(.087+.35*bell(dt-.46,.47)),r*1.43);
      ctx.restore();
    }
    ctx.restore();
  }

  function renderer(){
    gl=glass.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:true});
    if(!gl||gl.isContextLost()||location.protocol==='file:')return null;
    const p=compile(vertex,fragment);
    if(!p)return null;
    crystals=setupCrystals();
    gl.useProgram(p);
    const point=gl.getAttribLocation(p,'point');
    const quad=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    ['grain','ice','sky'].forEach((key,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i?gl.CLAMP_TO_EDGE:gl.REPEAT);
      gl.uniform1i(gl.getUniformLocation(p,key),i);
      if(!i){
        const grain=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grain);
      }
    });
    return {p,point,quad,...Object.fromEntries(['view','base','axis','extent','time','age','phase','opacity','spike','seed','blade','crown']
      .map(key=>[key,gl.getUniformLocation(p,key)]))};
  }
  function upload(i,image){
    if(!program)return;
    gl.activeTexture(gl.TEXTURE0+i);
    if(image.naturalWidth){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    }else{
      const blank=Uint8Array.of(118,174,203,i===1?0:255);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,blank);
    }
  }
  function rectangle(x,y,angle,w,h){
    gl.uniform2f(program.axis,sin(angle),cos(angle));
    gl.uniform2f(program.base,x-.5*w*cos(angle),y+.5*w*sin(angle));
    gl.uniform2f(program.extent,w,h);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  function clusters(w,h,size){
    const spikes=[];
    for(const side of [-1,1]){
      const anchor=rnd(.052,.165);
      const roots=[anchor,anchor+rnd(.042,.115),rnd(.011,.085)];
      const origin=side<0?0:w;
      for(const [k,root] of roots.entries()){
        const shift=rnd(-.071,.08),count=~~rnd(6,13);
        const longest=size*(k?rnd(.127,.247):rnd(.27,.431));
        const form=.97+root*2.81+rnd(-.27,.43);
        for(let i=0;i<count;i++){
          const u=i?rnd(-.048,.06):0;
          const len=longest*(i?.106+.794*bell(u,.039)*rnd(.18,.98):1);
          const width=len*rnd(.1,.236);
          const angle=shift+rnd(-.028,.028);
          spikes.push({x:origin-side*w*(root+u),y:-.012*size,angle,len,width,
            start:form+abs(u)*9+rnd(0,.96),duration:rnd(1.25,2.95)+len/size*1.7,
            phase:rnd(1,89),end:rnd(8.36,9.48)});
        }
      }
    }
    return spikes.sort((a,b)=>b.len-a.len);
  }

  // Canvas-only devices reveal the same photograph along a frozen front.
  // Cache arrival times on a small grid, then interpolate the mask at display size.
  function buildFront(){
    const {w,h,seed}=scene;
    const mask=document.createElement('canvas');
    const scale=min(.45,226/max(w,h));
    const width=mask.width=max(1,Math.round(w*scale)),height=mask.height=max(1,Math.round(h*scale));
    const c=mask.getContext('2d'),pixels=c.createImageData(width,height);
    const starts=new Float32Array(width*height);
    for(let i=0;i<starts.length;i++){
      const x=(i%width)/width,y=Math.floor(i/width)/height;
      const edge=min(x*1.42,(1-x)*1.42,y,1-y);
      const wave=.64*sin(seed[0]+x*8+y*7)+.27*cos(seed[1]+x*26-y*32)
        +.15*sin(x*71+y*59+seed[2])+.13*Math.random();
      starts[i]=.86+12*edge+wave;
    }
    return {mask,c,pixels,starts};
  }
  function freezeGlass(t){
    const {rime,w,h,seed}=scene;
    const {mask,c,pixels,starts}=scene.front||(scene.front=buildFront());
    for(let i=0;i<starts.length;i++){
      const a=starts[i];
      pixels.data[4*i+3]=136*smooth((t-a)/.64)*smooth((11.67-t-.45*a)/1.64);
    }
    c.putImageData(pixels,0,0);
    ctx.save();
    ctx.globalAlpha=1;
    if(seed[0]%1>.5){ctx.translate(w,0);ctx.scale(-1,1);}
    ctx.drawImage(rime,0,0,w,h);
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0,w,h);
    ctx.restore();
  }
  function drawIce(t,card){
    const {w,h,seed,rime,spikes}=scene;
    if(program){
      gl.useProgram(program.p);
      gl.bindBuffer(gl.ARRAY_BUFFER,program.quad);
      gl.enableVertexAttribArray(program.point);
      gl.vertexAttribPointer(program.point,2,gl.FLOAT,false,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(program.view,w,h);
      gl.uniform3f(program.blade,card.x,card.top,card.h);
      gl.uniform3fv(program.seed,seed);
      gl.uniform2f(program.crown,scene.tree.span/scene.tree.height,scene.tree.direction);
      gl.uniform1f(program.time,t);gl.uniform1i(program.spike,0);
      rectangle(w*.5,0,0,w,h);
      gl.uniform1i(program.spike,1);
    }else{
      if(t>.54&&rime.naturalWidth)freezeGlass(t);
      paintVapour(t,card);
    }
    for(const s of spikes){
      const {x,y,angle,len,width,start,duration,end,phase}=s;
      const age=(t-start)/duration;
      const cold=smooth((end+1.84-t)/1.84);
      if(age<=0||cold<=0)continue;
      const growth=smooth(age);
      if(program){
        gl.uniform1f(program.phase,phase);gl.uniform1f(program.age,age);
        gl.uniform1f(program.opacity,cold);
        rectangle(x,y,angle,width,len);
      }else{
        ctx.save();ctx.translate(x,y);ctx.rotate(-angle);
        ctx.globalAlpha=.61*cold*smooth(age*4);
        const r=width*.42,tip=len*growth;
        const g=ctx.createLinearGradient(-r,0,r,0);
        ['#d2f6ff','#407495','#142943','#639fbc','#92d6f3','#e8feff'].forEach((c,i)=>g.addColorStop(i/5,c));
        ctx.fillStyle=g;
        ctx.beginPath();ctx.moveTo(-r,0);ctx.quadraticCurveTo(-.36*r,tip*.4,0,tip);
        ctx.quadraticCurveTo(.3*r,tip*.35,r,0);ctx.fill();ctx.restore();
      }
      const tx=x+len*growth*sin(angle),ty=y+len*growth*cos(angle);
      const light=bell(age-.83,.18)+Math.pow(max(0,sin(t*2.4+phase)),18);
      if(len>43)gleam(tx,ty,min(38,width*1.08),light*cold*.73,.18*sin(phase));
      const fall=t-end;
      if(len>64&&cos(angle)>.9&&fall>0&&fall<1.48){
        const dy=scene.size*.56*fall*fall;
        const radius=min(3,width*.086);
        glow(point,tx,ty+dy,radius,cold,radius*(1.+fall*3.4));
        glow(mist,tx,ty+dy,radius*3,.47*cold);
      }
    }
  }

  // Fine thermal fractures follow the thicker frozen bands. Secondary splits
  // start only when their parent crack reaches that particular junction.
  function fissures(w,h,size){
    const paths=[];
    function grow(x,y,angle,length,start,depth){
      const knots=[[x,y]],duration=rnd(.37,.66);
      const count=max(4,Math.round(length/6));
      let direction=angle;
      for(let i=1;i<=count;i++){
        direction+=rnd(-.23,.23)+(angle-direction)*.16;
        const step=direction+rnd(-.36,.36);
        x+=length/count*cos(step);y+=length/count*sin(step);
        knots.push([x,y]);
        if(depth&&i<count*.81&&Math.random()<4/count)
          grow(x,y,direction+(Math.random()<.5?1:-1)*rnd(.49,1.09),length*rnd(.14,.52),start+i/count*duration,depth-1);
      }
      paths.push({knots,start,duration,depth});
    }
    for(const side of [-1,1]){
      for(const pos of [.32,.68]){
        const angle=(side>0?PI:0)+rnd(-.61,.61);
        grow(side<0?0:w,h*(pos+rnd(-.067,.067)),angle,size*rnd(.2,.35),rnd(2.72,5.76),2);
      }
    }
    return paths;
  }
  function fracture(t){
    for(const {knots,start,duration,depth} of scene.cracks){
      const progress=(t-start)/duration;
      const end=Math.floor(clamp(progress)*(knots.length-1));
      if(end<1)continue;
      const strength=(.25+.19*depth)*smooth((9.84-t)/1.81);
      if(!strength)continue;
      ctx.save();
      ctx.globalAlpha=strength;
      ctx.beginPath();ctx.moveTo(...knots[0]);
      for(let i=1;i<=end;i++)ctx.lineTo(...knots[i]);
      ctx.strokeStyle='#081933';ctx.lineWidth=.63+depth*.52;ctx.stroke();
      ctx.translate(.31,.53);
      ctx.strokeStyle='#bbecff';ctx.lineWidth=.33+depth*.31;ctx.stroke();
      if(depth>0)gleam(...knots[end],11*depth,strength*bell(progress-.68,.4),.52);
      ctx.restore();
    }
  }

  function sprite(colors){
    const image=document.createElement('canvas');
    image.width=image.height=160;
    const c=image.getContext('2d'),g=c.createRadialGradient(80,80,0,80,80,80);
    for(const [at,color] of colors)g.addColorStop(at,color);
    c.fillStyle=g;c.fillRect(0,0,160,160);return image;
  }
  const mist=sprite([[0,'#99efff'],[.15,'#62c8ff96'],[.52,'#418df128'],[1,'#214b9e00']]);
  const point=sprite([[0,'#fff'],[.19,'#e2ffffef'],[.41,'#a1e9ffa5'],[.71,'#68bffc33'],[1,'#5894ff00']]);
  function glow(sprite,x,y,r,a,h=r){
    if(a<.006||r<.1)return;
    ctx.globalAlpha=clamp(a);ctx.drawImage(sprite,x-r,y-h,2*r,2*h);
  }
  function gleam(x,y,r,a,angle){
    if(a<.02)return;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalCompositeOperation='lighter';
    glow(mist,0,0,r*.85,.58*a);
    glow(point,0,0,r*.13,a);
    glow(point,0,0,r,a,r*.033);ctx.rotate(PI*.5);
    glow(point,0,0,r*.76,a,r*.028);ctx.restore();
  }
  function illuminate(t,card){
    const {x,top,h}=card,guard=top+h*.226;
    const {tree,wind}=scene;
    const jewel=bell(t-.61,.31)+.42*bell(t-1.33,.34);
    const strike=bell(t-3.087,.173)+.4*bell(t-3.45,.25);
    const shatter=bell(t-6.59,.164)+.76*bell(t-6.95,.23);
    const charge=smooth(t/.67)*smooth((11.54-t)/2.73);
    const traverse=smooth((t-.66)/2.42);
    const surge=top+h*(.226+.594*traverse);
    const pulse=charge*(.34+.079*sin(t*1.67)+.26*jewel+.18*strike+.33*shatter);
    const running=bell(t-1.97,1.11);
    const core=top+h*.484,rock=top+h*.81;
    ctx.globalCompositeOperation='lighter';
    // Bloom only the active part of the edge. No white screen flash.
    glow(mist,x,surge,h*.237,running*.59);
    glow(point,x,surge,h*.008,running*.47,h*.103);
    glow(mist,x,guard,h*.28,pulse*.49+jewel*.39);
    glow(point,x,guard,h*.022,pulse*.5+jewel*.49);
    glow(mist,x,core,h*.24,pulse*.32,h*.49);
    glow(mist,x,rock,h*.46,pulse*.63+.79*strike,h*(.138+.078*strike));
    glow(point,x,rock,h*.166,.38*strike,h*.029);
    glow(mist,x,core,h*.43,.47*shatter+.13*bell(t-1.68,.5));
    glow(point,x,guard,h*.61,pulse*.19+jewel*.29+.097*shatter,h*.0058);
    gleam(x,guard,h*(.097+.093*jewel),.37*pulse+.76*jewel+.43*shatter,.3*wind);
    gleam(x,top+h*.041,h*.069,charge*bell(t-.47,.32)*.69,.21);
    gleam(x,rock,h*.174,strike*.78,-.1);
    gleam(x,core,h*.191,shatter*.84,.1*wind);
    for(const sign of [-1,1]){
      const a=charge*Math.pow(max(0,cos(t*2.17+sign+wind)),10);
      gleam(x+sign*h*.091,guard+h*.003,h*.078,a*.76,-.37*wind);
      for(let i=0;i<9;i++){
        const y=guard+h*(.057+i*.059);
        const glint=Math.pow(max(0,sin(t*1.55+i*2.57+sign*scene.seed[0])),19);
        const light=glint*.47*charge+.56*bell((y-surge)/h,.033)*running;
        gleam(x+sign*h*(.024+.006*cos(i)),y,h*.048,light,.6+.06*i);
      }
    }
    // Follow the moving tip in exactly the same projection as the mesh.
    const factor=h/tree.height;
    for(const s of tree.beacons){
      if(t<s.start||t>s.fracture+.36)continue;
      const u=clamp((t-s.start)/s.duration);
      const travel=1.-smooth((u-.89)/.11);
      const sharp=bell(t-s.fracture,.124);
      const turn=.33+.57*sin(.43*s.phase+t*.26);
      const twinkle=Math.pow(max(0,sin(s.phase+2.31*t)),11);
      const glowAmount=smooth(u/.21)*(.52*travel+.68*sharp+twinkle*.49)*smooth((s.fracture+.36-t)/.36);
      const [px,py]=project(tree,s.x+s.dx*u,s.y+s.dy*u,s.z+s.dz*u,factor,s.kind<4);
      const tx=x+px,ty=core+py;
      const dist=abs(tx-x)/h;
      const light=glowAmount*smooth((dist-.026)/.053)*(s.kind===0?.87:.46);
      const r=min(tree.size*.078,h*.072)*(.32+.64*light);
      glow(mist,tx,ty,r*2.33,light*.63);
      gleam(tx,ty,r,light*.78,turn);
    }
  }

  // The pressure pulse tears powder off the actual fronds. Coarse fragments
  // fall ballistically, while tiny grains remain suspended in the crosswind.
  function powder(tree){
    const motes=[];
    const {size,sectors,jets}=tree;
    for(let i=0;i<(size<650?278:492);i++){
      const base=i%4===0||i%7===1;
      const parts=base?jets:sectors,s=parts[~~rnd(0,parts.length)],u=rnd(.17,.99);
      const x=s.x+s.dx*u,y=s.y+s.dy*u;
      const a=(base?-PI*.5:Math.atan2(y,x))+rnd(-.93,.93);
      const speed=rnd(.071,.51);
      const late=base&&i%7===1;
      const at=base?(late?s.fracture:s.start+s.duration*u):s.fracture;
      motes.push({x,y,z:s.z+s.dz*u,turn:!base,at:at+rnd(-.009,.18),vx:speed*cos(a),vy:speed*sin(a),
        phase:rnd(0,6.28),drag:rnd(1.26,2.88),drift:rnd(.04,.18),
        radius:.36+2.61*Math.random()**3,life:rnd(1.43,late?2.68:3.98)});
    }
    return motes;
  }
  function windblown(t,card){
    const {tree,wind,motes}=scene;
    const {size,height}=tree,cx=card.x,cy=card.top+.484*card.h;
    if(t<2.77)return;
    const k=card.h/height;
    ctx.globalCompositeOperation='lighter';
    for(const p of motes){
      const dt=t-p.at;
      if(dt<=0||dt>=p.life)continue;
      const angle=p.phase+dt*2.1;
      const drag=(1.-Math.exp(-dt*p.drag))/p.drag;
      const [px,py,scale]=project(tree,p.x,p.y,p.z+.22*size*drag*sin(angle*.6),k,p.turn);
      const depth=scale/k;
      const sway=.021*min(dt,1);
      const dx=wind*p.drift*(dt-drag)+p.vx*drag+sway*cos(angle);
      const dy=p.vy*drag+sway*sin(angle)+dt*(dt-drag)*.027;
      const x=cx+px+scale*size*dx,y=cy+py+scale*size*dy;
      const glitter=.26+.74*Math.pow(cos(angle),8);
      const alpha=smooth(dt/.108)*smooth((p.life-dt)/1.53);
      const r=p.radius*depth;
      glow(point,x,y,r*1.17,alpha*(.49+.56*glitter),r*(1.+.45*sin(angle)));
      if(p.radius>1.6)glow(mist,x,y,r*4.61,alpha*glitter*.25);
    }
  }
  function snowfield(w,h,size){
    return Array.from({length:min(460,Math.round(w*h/2800)+137)},(_,i)=>{
      const near=Math.random()**2;
      const drift=rnd(0,PI*2);
      return {x:rnd(-.24,1.33)*w,y:rnd(-.63,.94)*h,start:rnd(.1,6.7),end:rnd(8.2,11.81),
        near,drift,phase:rnd(1,20),radius:(.89+near*4.36)*rnd(.64,1.42),vel:rnd(19,45)*(1+near),
        burst:i%4===0,range:rnd(.18,.68)*size};
    });
  }
  function drift(t,card){
    const {flakes,size,wind}=scene;
    ctx.globalCompositeOperation='lighter';
    for(const f of flakes){
      const age=t-f.start;
      if(age<0||t>f.end)continue;
      const a=smooth(age*2.5)*smooth((f.end-t)/1.55);
      const swirl=f.phase+age*(.82+f.near*.41);
      const dx=wind*f.vel*(age*.6+.35*sin(1.9*t+f.near))+.062*size*sin(swirl);
      const dy=f.vel*age+size*.046*cos(swirl*.62);
      const thrust=f.range*(1-Math.exp(-age*1.1));
      const x=f.burst?card.x+cos(f.drift)*thrust+dx*.36:f.x+dx;
      const y=f.burst?card.top+card.h*.57+sin(f.drift)*thrust+dy*.41:f.y+dy;
      const blink=.4+.6*Math.pow(sin(f.phase+age*1.24),6);
      if(f.near>.87){
        glow(point,x,y,f.radius*2.4,a*blink*.39);
      }else{
        glow(point,x,y,f.radius,a*blink);
        glow(mist,x,y,f.radius*3,a*blink*.28);
        if(f.burst)gleam(x,y,f.radius*4.1,a*Math.pow(blink,7)*.83,swirl);
      }
    }
  }
  function render(t){
    const {w,h,img}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const card={x:rect.left+rect.width*.5,top:rect.top,h:rect.height};
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='source-over';
    orient(scene.tree,t,scene.wind);
    drawIce(t,card);
    fracture(t);
    drawCrystals(scene.tree,t,card);
    illuminate(t,card);
    drift(t,card);
    windblown(t,card);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    if(crystals&&!gl.isContextLost()){
      gl.bindBuffer(gl.ARRAY_BUFFER,crystals.instances);gl.bufferData(gl.ARRAY_BUFFER,0,gl.DYNAMIC_DRAW);
    }
    scene=null;
    glass.width=snow.width=1;glass.height=snow.height=1;
  }
  function draw(now){
    if(!scene)return;
    const t=max(0,(now-scene.start)/1000);
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(5.4);scene.still=true;}
      screen.style.opacity=String(.73*smooth(t/.46)*smooth((2.2-t)/.65));
    }else{
      screen.style.opacity=String(smooth(t/.12)*smooth((12-t)/1.18));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/frost.webp"]');
    if(document.hidden||!img||!ctx)return;
    if(!program)program=renderer();
    const w=max(1,innerWidth),h=max(1,innerHeight),size=min(w,h);
    const portrait=h>w;
    const rime=textures[portrait?1:0];
    if(!rime.src||(rime.complete&&!rime.naturalWidth))rime.src='./assets/armory/frost-glass'+(portrait?'-portrait':'')+'-v2.webp';
    const scale=min(devicePixelRatio||1,2,sqrt(1660000/(w*h)));
    const gpuScale=min(scale,sqrt(1120000/(w*h)));
    snow.width=Math.round(w*scale);snow.height=Math.round(h*scale);
    ctx.setTransform(snow.width/w,0,0,snow.height/h,0,0);
    glass.width=Math.round(w*gpuScale);glass.height=Math.round(h*gpuScale);
    if(program)gl.viewport(0,0,glass.width,glass.height);
    const seed=[rnd(.1,87),rnd(.2,36),rnd(.32,.96)*(Math.random()<.5?-1:1)];
    scene={w,h,size,seed,rime,img,spikes:clusters(w,h,size),flakes:snowfield(w,h,size),cracks:fissures(w,h,size),
      wind:seed[2],start:performance.now(),last:0};
    scene.tree=crystallize(size,max(1,img.getBoundingClientRect().height),w,scene.wind>0?1:-1);
    scene.motes=powder(scene.tree);
    uploadCrystals(scene.tree);
    const pending=scene;
    [rime,img].forEach((image,index)=>{
      upload(index+1,image);
      if(!image.naturalWidth)image.decode().then(()=>{
        if(scene===pending){upload(index+1,image);scene.tree.atlas=null;scene.still=false;}
      }).catch(()=>{});
    });
    const {wind,tree}=scene;
    if(event.detail&&!reduce.matches){
      event.detail.start=scene.start;
      const crack=tree.first;
      event.detail.pan=[[0,0],[.74,-wind*.10],[1.72,wind*.18],[2.98,0],[3.25,wind*.06],
        [4.36,-wind*.21],[5.72,wind*.19],[6.57,crack*.32],[6.98,-crack*.28],
        [7.67,wind*.31],[9.74,-wind*.11],[11.86,0]];
    }
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  glass.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();program=null;crystals=null;});
  glass.addEventListener('webglcontextrestored',()=>{program=null;});
  document.addEventListener('armory:frost',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
