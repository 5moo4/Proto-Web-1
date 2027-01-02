// XXX · 안개의 장막
'use strict';
{
const cloud=`
    float cloud(vec2 p,float z){
      vec2 q=p+z*vec2(-.66,.57);
      vec3 a=field(q);
      vec3 b=field(q*2.27+a.zy);
      vec3 c=field(q*5.19+.89*b.xz+1.34*a.xy);
      vec3 d=field(q*12.61+.75*b.xz+1.6*c.zy);
      return .63*a.x+.39*b.z+.22*c.r+.128*d.y+.066*field(q*27.+d.xy+c.xz).z;
    }
  `;
const volumeSky=`
    // Depth slices pass successively through the nave. Air in front of
    // the opening is brighter than air sheltered by the stone.
    ${cloud}
    // Recessed courses and fluted piers, in two receding ranks on each side.
    vec4 arch(vec2 p,float depth,float salt){
      float y=p.y;
      float x=p.x+.14*y;
      float tx=abs(x);
      float outer=length(vec2(tx+.52,min(.0,y)));
      float edge=outer-1.31;
      float offset=y>0.?tx-.79:edge;
      vec2 stone=vec2(offset,y>.0?y*7.:atan(min(y,.0),tx+.52)*8.);
      vec3 n=field(29.*p+salt);
      float top=-.96+.45*sin(4.2*x+salt)+.22*field(vec2(9.*x,salt)).y+.12*n.r;
      float cap=y-top;
      float cover=step(.0,cap)*smoothstep(-.014,.006,offset+.036*n.x);
      float ring=1.-smoothstep(.126,.15,offset);
      float face=.38+.167*sin(offset*129.)*ring+.125*cos(41.*offset);
      float reveal=smoothstep(.0,.056,offset);
      face+=.21*bell((offset-.093)*99.)-.33*bell((offset-.107)*77.);
      float course=stone.y+.016*n.y;
      float seam=1.-smoothstep(.0,.068,abs(fract(course)-.5));
      face+=.14*field(vec2(floor(course+.5),salt)).x-.22*seam;
      face+=.15*n.z+.16*field(p*81.).x;
      face*=.5+.5*reveal;
      face+=.5*bell(58.*offset)+.22*bell(99.*cap);
      vec3 colour=mix(vec3(.028,.043,.072),vec3(.159,.191,.23),face);
      colour+=vec3(.21,.243,.253)*depth;
      return vec4(colour,cover);
    }
    void main(){
      float hand=sign(sin(seed)),t=time;
      float size=min(view.x,view.y);
      vec2 p=(uv*view-blade.xy)/size;
      vec2 q=(uv-.5)*view/size;
      vec2 v=p*size/blade.z;
      v.y-=.53;
      float narrow=1.-smoothstep(.58,1.,view.x/view.y);
      float pulse=bell((t-5.43)*1.21)+.68*bell((t-8.02)*1.49);
      float open=smoothstep(.25,3.6,t);
      float slide=.073*sin(t*.66+seed);
      float cloudline=.56-.29*open+.037*sin(seed+4.7*uv.x+.86*t);
      vec2 wind=vec2(-hand*t*.152+seed,t*.093);
      vec2 base=q*3.9+wind;
      vec3 rough=field(base*1.04);
      float vapour=cloud(base+rough.xz*.72,.2);
      float back=smoothstep(.03,2.29,t+1.7*(uv.y-.6)+vapour);
      float ledge=.39*abs(uv.x-.5);
      vec2 sun=vec2(.5-.153*hand+.046*cos(seed),-.058);
      float slope=(uv.x-sun.x)/(.32+uv.y);
      float shafts=field(vec2(18.*slope+t*.13,seed)).x+.36*field(vec2(67.*slope+t*.19,seed)).x;
      float light=bell((slope+.39*sun.x)*1.67)*exp(-1.91*uv.y);
      float rays=light*(1.06+1.02*shafts);
      vec3 cold=vec3(.571,.66,.77),bright=vec3(1.,.982,.903);
      vec3 sky=mix(vec3(.099,.136,.186),vec3(.53,.604,.67),.45+.31*vapour+.27*uv.y);
      sky+=bright*light*(.61+.31*shafts);
      // Fissures and ribs become visible through openings in the cloud.
      vec2 stone=vec2(abs(uv.x-.5)*view.x/size,q.y);
      float scale=mix(.295,.209,narrow);
      float level=uv.x<.5?-.074:.026;
      vec4 ruins=arch((stone-vec2(.344*view.x/size+slide*.19,.106+level))/scale,.66,seed);
      sky=mix(sky,ruins.rgb,ruins.a*.73);
      vec4 nearWall=arch((stone-vec2(.338*view.x/size+slide*.24,-.19+level))/
        vec2(.126*view.x/size,.35+.17*narrow),.073,seed+3.5*sign(q.x));
      sky=mix(sky,nearWall.rgb,nearWall.a*.88);
      float wall=smoothstep(.093,.38,abs(uv.x-.5));
      float scene=wall*(.83+.17*open);
      float alpha=back*(.2+.67*scene);
      vec3 colour=sky*alpha;
      float transmission=1.;
      vec3 air=vec3(.0);
      // Integrate scattering from the front toward the rear, tracking
      // transmittance and the light reflected from the moving cloud edge.
      for(int j=0;j<8;j++){
        float z=float(j)*.142857;
        vec2 uvw=q*(1.+.8*z);
        float height=uv.y-cloudline-.18*cos(q.x*4.+t*.55+z*1.68);
        vec2 u=uvw*vec2(2.7,4.1)+wind*(.54+z)+vec2(z*8.3,seed);
        u+=rough.yz*.68;
        float flow=cloud(u,z*18.5);
        float fog=smoothstep(-.224,.454,flow+.31*vapour+.43*height+.51*ledge-.082);
        float density=(.05+.52*fog)*(.24+.76*fog);
        float shade=max(.0,flow-field(u+vec2(.0,.14)).x);
        float beam=bell((slope-.33*hand+z*.23)*1.4);
        vec3 scatter=mix(cold,bright,.33*beam)*(.29+.39*shade+.245*z+.15*height+.145*vapour);
        scatter+=vec3(.68,.72,.79)*rays*(.21+.25*z);
        air+=transmission*density*scatter;
        transmission*=1.-density;
      }
      float reveal=smoothstep(.0,.13,t-.45)+pulse*.37;
      float cover=smoothstep(-.36,1.75,t+1.43*(uv.y-.86)+1.7*vapour);
      float central=bell(v.x*4.24)*bell(v.y*1.9);
      float mixFog=cover*(.4+.6*wall+.28*pulse)*(1.-central*(.613-.56*pulse));
      float opacity=clamp((1.-transmission)*mixFog,.0,.96);
      colour=colour*(1.-opacity)+air*min(1.,mixFog);
      alpha=alpha*(1.-opacity)+opacity;
      // Cold vapour slips from the edge, twists around the fuller then
      // falls down over the plinth. The blade slips in and out of view.
      float dist=abs(v.x-.024*sin(v.y*11.2-2.81*t)-.053*vapour);
      float curl=cloud(v*vec2(7.,4.)+vec2(seed,t*.67),.46);
      float stream=bell(dist*(8.8-3.*pulse))*bell((v.y+.035)*2.13);
      float veil=stream*smoothstep(-.29,.43,curl+vapour+.11+.32*pulse);
      float bloom=bell((v.y-.32)*9.)*bell(v.x*3.);
      float roll=clamp((veil*.83+bloom*(.46+.78*curl))*reveal,.0,.93);
      vec3 white=vec3(.8,.89,1.)*(.78+curl*.44);
      colour=mix(colour,white,roll);
      alpha=mix(alpha,.998,roll);
      float edge=bell((dist-.069)*43.)*bell(v.y*3.91);
      colour+=vec3(.59,.74,1.)*edge*(.32+.42*pulse)*reveal;
      // The steel cuts a narrow channel through the vapour. Close this
      // channel during the crossing, then bring the engraving back into focus.
      float guard=bell((v.y+.304)*45.);
      float width=.027+.082*guard+.015*bell((v.y-.008)*4.);
      float steel=1.-smoothstep(width,width+.042,abs(v.x+.004*curl));
      float glade=steel*(.8-.51*pulse)*smoothstep(-.562,-.451,v.y)*(1.-smoothstep(.28,.41,v.y));
      gl_FragColor=vec4(colour,alpha)*(1.-glade);
    }`;
const raySurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float x=abs(p.x),edge=max(0.,x-.063),side=sign(p.x);
      float wave=motion.x-4.6*x+2.74*p.z;
      float a=.67*sin(wave)*smoothstep(.04,.49,x);
      float bend=.2*cos(wave)*smoothstep(.16,.49,x);
      R=roll(side*a)*pitch(bend);
      p.y+=edge*a*.76;
      p.x-=side*edge*a*a*.34;
      p.z+=edge*.09*sin(wave+1.);
      float tail=smoothstep(.092,.315,-p.z);
      p.x+=.066*tail*sin(motion.x*1.23+12.*p.z);
      p.y+=.053*tail*cos(motion.x+10.*p.z);
      p.y+=.013*max(0.,sin(motion.x*1.8))*smoothstep(.2,.31,p.z);
      if(motes!=0){
        float k=hash(point*528.5);
        float u=fract(t*.72+k*17.);
        p.z-=u*.31;
        p.x+=u*(.17*k-.09+.057*sin(t+u*5.));
        p.y-=u*u*(.31+.19*k);
        energy=sin(u*3.14)*smoothstep(.71,1.,k)*smoothstep(.224,.43,x)*.44;
        gl_PointSize=1.+k*2.3;
      }
    }`,`
    vec3 sparks(){return vec3(.66,.88,1.);}
    vec3 field(vec2 p){return noiseAt(p);}
    ${cloud}
    vec4 shade(){
      float size=min(view.x,view.y);
      vec2 q=(pos-view*.5)/size;
      vec2 wind=vec2(-motion.y*t*.152+motion.z,t*.093);
      vec3 roughAir=noiseAt((q*3.9+wind)*1.04);
      float vapour=cloud(q*3.9+wind+roughAir.xz*.72,.2);
      vec2 air=q*vec2(2.7,4.1)+wind*.54+vec2(0.,motion.z)+roughAir.yz*.68;
      float veil=cloud(air,0.)+.41*vapour+.16*noiseAt(q*43.+wind).x;
      float occlusion=smoothstep(-.27,.44,veil+.21*light.x-.125*light.y);
      vec3 high=normalize(vec3(-motion.y,.87,.39));
      float r=pow(rim,2.);
      float gill=bell((abs(local.x)-.055)*63.)*smoothstep(.081,.22,local.z);
      vec3 cool=vec3(.55,.78,.98);
      vec3 c=pow(albedo,vec3(1.32))*(vec3(.24,.32,.41)+cool*sat(dot(N,high))*1.12);
      vec3 eddy=noiseAt(pose.xy+local.xz*14.+vec2(.04*t,-.26*t));
      c+=vec3(.47,.73,.84)*(.12+eddy.x*.28)*sat(dot(N,high));
      c+=cool*(.88*spec(high,94.)+.51*spec(high,19.)+r*.62);
      vec2 p=vec2(abs(local.x),local.z);
      float trace=bell((p.y-.293+.39*p.x+.15*p.x*p.x+.009*sin(p.x*41.+t))*88.);
      float line=bell((p.y-.195+.32*p.x+.023*sin(p.x*19.+1.6*t))*92.);
      float ripples=smoothstep(.252,.43,noiseAt(p*161.).x+.095*sin(t*3.+p.x*57.));
      float star=bell((p.y-.215+.63*p.x)*10.)*ripples;
      c+=vec3(.53,.93,1.)*(.51*trace+.39*line+.25*gill+1.01*star+.11*rim)
        *(.54+.56*light.y);
      c=mix(c,vec3(.55,.639,.755)+.24*roughAir.y,.23*occlusion+.23*light.x);
      float a=(1.-.872*occlusion+.378*light.y*occlusion)*(1.-.22*light.x);
      a*=.83+.17*smoothstep(-.21,.06,.131-veil);
      return vec4(c,a*swordGap(.033,.224,.131));
    }`];
ArmoryNature('mist',({w,h,actor,landmark,spatial,ctx,gl,atmosphere,random:r,smooth})=>{
  const {PI,min,max,sin,cos,exp}=Math,unit=min(w,h);
  const seed=r(.17,51),wind=sin(seed)<0?-1:1,phone=w<h*.85;
  const volume=gl&&atmosphere(volumeSky,seed);
  // A stochastic bank of translucent wisps is also the canvas fallback.
  function sprite(size,stops){
    const c=document.createElement('canvas');c.width=c.height=size;
    const k=c.getContext('2d'),m=size*.5,g=k.createRadialGradient(m,m,0,m,m,m);
    for(const [p,col] of stops)g.addColorStop(p,col);
    k.fillStyle=g;k.fillRect(0,0,size,size);return c;
  }
  const fog=sprite(160,[[0,'#ecf4ff'],[.34,'#d3e2f898'],[.82,'#a1b2cf11'],[1,'#8fa2c000']]);
  const dew=sprite(32,[[0,'#fff'],[.25,'#ebfaffd9'],[.57,'#becfe57a'],[1,'#92a9c900']]);
  const eddies=Array.from({length:volume?42:138},()=>({
    x:r(0,1),y:r(.22,1.02),drift:r(.018,.094),z:r(.09,.329),phase:r(0,6.28)
  }));
  const spray=Array.from({length:phone?288:609},(_,i)=>({
    x:r(0,1),y:r(0,1),z:r(.21,1.2),speed:r(.05,.19),phase:r(0,6.28),size:i%23===1?r(3,9):r(.71,2.56)
  }));
  const drips=Array.from({length:26},(_,i)=>({
    origin:i%2?-.147:.146,birth:r(.74,10.3),length:r(.36,.87),radius:r(.008,.015),tilt:r(-.023,.024)
  }));
  const lens=sprite(64,[[0,'#43546e88'],[.59,'#91a6bd51'],[.76,'#15293fa3'],[.92,'#ecf6ffe1'],[1,'#edffff00']]);
  // Occlusion is evaluated in the same wind field as the eight layers
  // of mist. The near animal breaches first, leaving a curl at each tip.
  const ray=gl&&actor(...raySurface)('mist-manta');
  spatial([[0,0],[.6,-wind*.22],[2.95,-wind*.38],[4.74,-wind*.19],[5.46,0],[6.65,wind*.31],[7.48,wind*.41],[9.6,-wind*.14],[12,0]]);
  const focus=max(w,h)*1.57;
  const pod=Array.from({length:phone?3:4},(_,i)=>({
    phase:r(.0,6.28),y:r(.115,.21),speed:r(2.63,3.41),lead:i===0?0:r(-.6,.54)
  }));
  function passage(t,b){
    if(!ray?.ready?.())return;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(let k=pod.length-1;k>=0;k--){
      const {phase,y,speed,lead}=pod[k];
      const primary=k===0;
      const u=(t-.29+lead)/10.48,bank=smooth((t-4.71)/1.36);
      const opening=exp(-((t-3.53)**2)*.39)+exp(-((t-7.46)**2)*.45);
      const leg=primary?.5+wind*((u-.5)*(phone?.64:.715)+(phone?.086:.097)*(2*bank-1)+.071*((u-.5)*2)**3):.5-wind*((u-.47)*1.61-.14*(k-2.1));
      const df=primary?.053+.947*(1-opening):.67;
      const top=primary?.36+.269*bank+.075*sin(7.21*u+phase*.39):y+.047*sin(t*.8+phase)+.123*(k-1);
      const z=unit*(primary?.21-df*.69:-.57-.22*k);
      const place=[w*leg,h*top,z,unit*(primary?(phone?.61:.746):.424-.043*k)];
      const pose=[wind*(primary?.85-.34*opening+.16*sin(t):-.87),.49+.29*opening+.12*sin(2.2*t+phase),wind*(.39*sin(5.8*u+phase)+.24*(1-2*bank)),1];
      const seen=primary?smooth(u*5)*smooth((1.07-u)*5)*(1-.83*sin(PI*bank)):.6*smooth(t-1.26*k)*smooth(10.6-t);
      const wave=t*speed+phase;
      const shown=ray(t,b,place,pose,[wave,wind,seed,0],[df,opening,0,0],seen,focus,primary);
      if(!shown||!primary)continue;
      for(const s of [-1,1]){
        const lift=.67*sin(wave-4.6*.454+2.74*.132);
        const [x,y,L]=landmark(place,pose,focus,s*(.454-.133*lift*lift),.081+.297*lift,.132+.035*sin(wave-1.72));
        ctx.globalAlpha=shown*.23;ctx.drawImage(fog,x-L*.176,y-L*.093,L*.352,L*.186);
        ctx.globalAlpha=shown*.39*opening;ctx.drawImage(dew,x-.022*L,y-.022*L,.044*L,.044*L);
      }
    }
  }
  return (t,b)=>{
    if(volume){volume(t,b);passage(t,b);}
    else{
      const wash=ctx.createLinearGradient(0,0,0,h);
      wash.addColorStop(0,'#6477929a');wash.addColorStop(.52,'#abbbcb46');wash.addColorStop(1,'#475c78b2');
      ctx.fillStyle=wash;ctx.globalAlpha=smooth(t/2.1);ctx.fillRect(0,0,w,h);
    }
    const beat=exp(-((t-5.43)**2)*1.47)+.68*exp(-((t-8.02)**2)*2.19);
    for(const m of eddies){
      const life=(m.x+t*m.drift)%1;
      const x=w*(wind===1?life:1-life),y=h*m.y+unit*.126*sin(t*.71+m.phase);
      const size=m.z*unit*(1.1+.18*cos(t+m.phase));
      ctx.globalAlpha=(volume?.064:.26)*smooth(t-1.+m.y)*sin(life*PI);
      ctx.drawImage(fog,x-size*1.8,y-size*.64,size*3.6,size*1.28);
    }
    const H=b.height;
    for(let i=0;i<20;i++){
      const age=(i/20+.34*t)%1;
      const q=age*5.43+seed+i*2.15;
      const x=b.x+H*(.045+.25*age*age)*cos(q);
      const y=b.y+H*(.279+.74*age-.096*sin(q));
      const radius=H*(.066+.137*age);
      ctx.globalAlpha=sin(age*PI)*(.111+beat*.14)*smooth(t);
      ctx.drawImage(fog,x-radius,y-radius,radius*2,radius*2.31);
    }
    for(const p of drips){
      const age=t-p.birth;if(age<0||age>.47+p.length)continue;
      const f=max(0,age-.47),size=p.radius*H*smooth(age/.44);
      const x=b.x+H*(p.origin+p.tilt*f),y=b.y+H*(.246+1.92*f*f)+size*.5;
      const length=size*(1.41+f*.6);
      ctx.globalAlpha=.92*smooth((p.length-f)*3.4);
      ctx.drawImage(lens,x-size,y-length,2*size,2*length);
      ctx.drawImage(dew,x-size*.78,y-length*.83,size*.89,length*.68);
    }
    ctx.globalCompositeOperation='lighter';ctx.fillStyle='#e4f6ff';
    for(const p of spray){
      const v=(p.y+p.speed*t*p.z)%1;
      const x=w*((p.x+2+wind*p.z*t*.029+.012*cos(p.phase+t))%1);
      const y=v*h,rad=p.size*p.z;
      ctx.globalAlpha=(.18+.36*cos(t*.93+p.phase)**6)*smooth(t*1.29)*sin(v*PI);
      if(rad<1.5)ctx.fillRect(x,y,rad,rad*1.65);
      else ctx.drawImage(dew,x-rad,y-rad,2*rad,rad*2.34);
    }
    const cross=b.y+H*.227;
    ctx.globalAlpha=.71-.42*beat;
    ctx.drawImage(dew,b.x-.2*H,cross-.005*H,H*.4,.01*H);
    ctx.drawImage(fog,b.x-.125*H,cross-.125*H,.25*H,.25*H);
  };
},({atmosphere,actor})=>{
  atmosphere(volumeSky);
  actor(...raySurface);
});
}
