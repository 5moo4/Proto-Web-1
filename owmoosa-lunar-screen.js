// XXXIV · 월광의 기도
'use strict';
{
const nightSky=`
    vec3 clouds(vec2 p){
      vec3 sum=vec3(0.);
      float k=.66;
      for(int i=0;i<6;i++){
        sum+=k*field(p);
        p=mat2(1.72,-1.13,1.13,1.72)*p+2.13;
        k*=.54;
      }
      return sum;
    }
    // Each impact has a dark floor, a lit lip and radial ejecta.
    float crater(vec2 p,vec2 light){
      vec3 pick=texture2D(lattice,(floor(p)+.5)/256.).rgb;
      vec2 v=fract(p)-.5-(pick.xy-.5)*.38;
      float d=length(v)/(.045+.249*pick.z*pick.z);
      float slope=dot(v,light)/max(length(v),.0001);
      return (.19-.64*slope)*bell((d-.86)*5.)-.17*bell(d*1.45)
           +(.075+.13*slope)*bell((d-1.)*2.4);
    }
    vec3 moon(vec2 p,float phase){
      float z=sqrt(max(0.,1.-dot(p,p)));
      vec3 normal=vec3(p,z);
      vec3 light=vec3(sin(phase)*.986,-.165,cos(phase)*.986);
      float l=dot(normal,light);
      vec2 q=p*(1.+.28*(1.-z));
      q=mat2(.951,.309,-.309,.951)*q+seed;
      vec3 rough=clouds(9.5*q);
      vec3 maria=clouds(2.7*q+rough.xy*.81);
      float basins=smoothstep(.035,.19,maria.x+.21*rough.z+.12*maria.y);
      float relief=crater(q*4.8+3.,light.xy)+.75*crater(q*13.,light.xy)+.68*crater(q*41.,light.xy);
      float albedo=.98-.31*basins+.27*rough.y+.14*field(q*125.).b+.32*relief;
      vec2 tycho=p-vec2(-.19,.53);
      float ray=field(vec2(atan(tycho.y,tycho.x+.00001)*36.,seed)).g;
      albedo+=.31*bell(length(tycho)*4.)*(.71+ray)+.17*bell(length(tycho)*49.);
      float lit=smoothstep(-.034,.07,l+.083*relief+.064*rough.r);
      float falloff=.36+.7*sqrt(clamp(l,0.,1.));
      vec3 rock=mix(vec3(.035,.081,.16),vec3(.93,.956,1.)*falloff,lit);
      return albedo*rock+vec3(.33,.59,1.)*(.32+.6*lit)*pow(1.-z,4.);
    }
    // Layers of broken, snowlit peaks behind a wind-ruffled alpine lake.
    vec3 ranges(vec3 sky,vec2 p,float level,float offset,float haze){
      vec2 q=vec2(p.x*4.9+offset,seed);
      float y=p.y-level;
      float profile=0.,k=.164;
      for(int i=0;i<7;i++){
        profile+=k*abs(field(q).x);
        k*=.54;q=q*2.12+3.9;
      }
      float depth=y+profile;
      vec3 stone=clouds(vec2(p.x+.38*y,y)*vec2(49.,11.)+offset);
      float snow=smoothstep(-.1,.18,stone.g+.56*stone.x-7.*depth+profile*1.51);
      vec3 rock=vec3(.012,.032,.071)+vec3(.42,.65,.97)*(.089*stone.r+.29*snow+.2*haze+.3*smoothstep(.01,.16,depth));
      return mix(sky,rock,smoothstep(-.001,.001,depth));
    }
    void main(){
      float s=min(view.x,view.y),t=time;
      vec2 d=(uv*view-blade.xy)/blade.z;
      vec2 p=uv*view/s;
      float hand=sign(sin(seed));
      p.x=(uv.x-.5)*view.x/s*hand;
      float horizon=.723*view.y/s;
      float height=p.y-horizon;
      float phase=2.61-5.26*smoothstep(-1.2,12.7,t);
      float strength=.5+.5*cos(phase);
      float rad=.161+.016*sin(seed*4.12);
      float portrait=1.-smoothstep(.65,1.1,view.x/view.y);
      vec2 origin=vec2((.302-.003*t)*view.x/s,(.403-(.15-.092*portrait)*smoothstep(0.,6.2,t)+.035*smoothstep(7.,12.,t))*view.y/s);
      vec2 m=(p-origin)/rad;
      float dist=length(m);
      vec3 tint=vec3(.37,.63,1.);
      vec2 wind=vec2(seed-.093*t,.013*t);
      vec3 mist=clouds(p*vec2(3.6,7.8)+wind);
      vec3 billow=clouds(p*vec2(7.,21.)+wind*1.67+.92*mist.xy);
      vec3 col=vec3(.009,.024,.075)+tint*(.18*uv.y+.21*bell(height*3.));
      float bloom=.29+.71*strength;
      col+=tint*bloom*(.35*bell(dist*.66)+.13*bell(dist*.29));
      vec2 st=p*187.;
      vec3 star=texture2D(lattice,(floor(st)+.5)/256.).rgb;
      vec2 dv=fract(st)-.18-.64*star.xy;
      col+=smoothstep(.88,1.,star.z)*(.57+.22*sin(st.x*.07+t*2.))*exp(-dot(dv,dv)*56.);
      if(dist<1.01)col=mix(col,moon(m,phase),1.-smoothstep(.992,1.003,dist));
      col+=tint*bloom*(.17*bell((dist-1.)*6.)+.4*bell((dist-1.)*83.));
      float cloud=smoothstep(.06,.55,mist.y+.59*billow.r+.164*bell((m.y-.52)*2.1)+.17*uv.y);
      float edge=.2+.44*bloom*bell(dist*.61);
      col=mix(col,vec3(.023,.053,.117)+tint*(edge*(.58+billow.g+.6*mist.z)+.06),.84*cloud);
      float line=bell((p.x-origin.x)*2.4);
      if(height<.0&&height>-.39){
        col=ranges(col,p,horizon-.119,9.13+t*.008,.76);
        col=ranges(col,p,horizon-.038,3.7+t*.019,.12);
        col+=tint*(.08+.23*bloom*line+.11*mist.z)*bell(height*14.);
      }
      if(height>=0.){
        float z=height+.038;
        vec2 q=vec2((p.x-origin.x)*1.4/z,4./z);
        vec3 swell=field(q+wind*3.2);
        vec3 fine=field(3.8*q+2.5*swell.xy+vec2(0.,time*1.51));
        float water=swell.x+.54*fine.y+.23*field(q*10.+fine.yz*3.-t).z;
        float path=(p.x-origin.x+.08*water)/(.081+.25*z);
        float reflection=bell(path)*bloom;
        float specular=smoothstep(.04,.49,water+.18*reflection);
        col=vec3(.008,.032,.081)+tint*(.13+.19*water+.09*fine.g+.17*bell(height*14.));
        col+=vec3(.64,.84,1.)*reflection*(.12+1.38*specular*specular)*(1.-.73*portrait);
        col+=tint*(.16+.21*specular)*line*bloom;
      }
      float emerge=smoothstep(-.32,1.38,t-.81*abs(p.x)-.48*mist.g);
      float keep=.065+.935*smoothstep(.042,.391,abs(d.x)+max(0.,abs(d.y-.46)-.401));
      float a=keep*emerge;
      gl_FragColor=vec4(col*a,(.88+.117*bell(dist*.62))*a);
    }`;
const foxSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float limb=floor(-normal.w*5.+.5);
      if(limb>0.&&limb<4.5){
        float gait=motion.x+(limb==1.?0.:limb==2.?3.14159:limb==3.?1.57:4.71239);
        float knee=smoothstep(.122,.336,-p.y)*motion.y;
        float lift=max(0.,cos(gait)),push=mix(sin(gait),.644*asin(.998*sin(gait)),smoothstep(.47,.6,.5-.5*cos(gait)))*knee;
        p+=vec3(-.022*push,.058*lift*lift*knee,.066*push);
        R=pitch(.24*push);
      }
      float tail=smoothstep(.226,.483,-point.z)*smoothstep(.018,.13,point.x);
      float swish=t*2.97+light.x+point.z*6.8;
      p.x+=tail*.095*sin(swish);
      p.y+=tail*(.067+.07*cos(swish*.88));
      float head=smoothstep(.018,.142,p.y)*smoothstep(.101,.277,p.z);
      vec3 neck=vec3(-.142,.11,.254);
      mat3 turn=pitch(-motion.w*head)*yaw(motion.z*head);
      R=turn*R;
      p=turn*(p-neck)+neck;
      p.y+=smoothstep(-.31,.0,p.y)*(.011*sin(2.*motion.x)*motion.y+.007*sin(3.47*t+light.x));
      p.y+=smoothstep(.274,.35,p.y)*.012*cos(t*3.3+p.x*14.+light.x);
      energy=light.y+.39*p.z-.26*p.x+.19*p.y;
      if(motes!=0){
        float a=hash(point),q=hash(point.yzx+23.);
        float u=clamp(-energy*2.+.12*q,.0,1.);
        gl_PointSize=1.+a*a*3.;
        p.y+=u*(.08+.76*a);
        p.x+=u*(.79*q-.44);
        p.z+=u*(.42*q+.18*cos(5.*u+q*7.+t)+.067*t);
        energy=a>.88?.91*sin(u*3.14159)*(.52+.48*cos(t*5.+a*17.)):0.;
      }else if(light.w>.5){
        p.y=-p.y-.712;
        p.z+=.057*smoothstep(.355,.662,-p.y)*sin(p.y*163.+p.x*13.-t*4.);
      }
    }`,`
    vec3 sparks(){return vec3(.34,.65,1.07);}
    vec4 shade(){
      vec3 cold=vec3(.37,.69,1.);
      vec2 q=local.zy*vec2(37.,53.)+light.x;
      vec3 seam=noiseAt(q+vec2(-t*1.7,t*3.4));
      float rock=tex.w+.158*seam.x+.086*noiseAt(q*3.1).b;
      if(rock<-.032)discard;
      vec3 L=normalize(vec3(pose.w*.74,.69,-.51));
      float direct=sat(dot(N,L)*.65+.42);
      float sky=sat(.37+.61*N.y);
      float coat=sat(dot(albedo,vec3(.31,.47,.22)));
      vec3 col=mix(vec3(.008,.019,.05),vec3(.49,.65,.88),coat*coat);
      col*=.32+.52*sky+.67*direct;
      col+=vec3(.51,.74,1.)*(.09+.56*spec(L,mix(38.,7.,rough))+.32*rim*rim);
      col+=vec3(.78,.91,1.)*pow(rim,3.)*(.13+direct*.68)*light.z;
      col+=cold*(1.24*bell(rock*25.)+.14*bell(rock*7.));
      col*=.43+.57*smoothstep(-.363,-.173,local.y);
      float alpha=smoothstep(-.03,.04,rock)*swordGap(.033,.236,.1);
      if(light.w>.5){
        vec3 swell=noiseAt(pos*vec2(.052,.73)+vec2(.51*t,-3.71*t));
        float streak=smoothstep(-.29,.3,swell.g+.31*swell.b);
        alpha*=streak*(.32+.55*smoothstep(-.27,.36,-local.y));
        col*=vec3(.41,.74,1.);
      }
      return vec4(col,alpha);
    }`];
ArmoryNature('lunar',({w,h,actor,landmark,spatial,ctx,gl,atmosphere,random:r,smooth})=>{
  const {sin,cos,min,max,exp,PI}=Math,S=min(w,h),seed=r(.1,58),hand=sin(seed)<0?-1:1;
  const night=gl&&atmosphere(nightSky,seed);

  const radius=S*(.161+.016*sin(seed*4.12));
  const stars=Array.from({length:w<650?440:930},(_,i)=>({
    x:r(0,w),y:r(0,h),a:r(0,2*PI),rate:r(.45,1.4),size:r(.7,2.6),start:r(.3,7.8),stream:i%3
  }));
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=96;
  const brush=atlas.getContext('2d'),glint=brush.createRadialGradient(48,48,0,48,48,48);
  for(const [d,c] of [[0,'#fff'],[.09,'#e1f6ff'],[.24,'#add9ff88'],[.44,'#6daeff30'],[1,'#5587ff00']])glint.addColorStop(d,c);
  brush.fillStyle=glint;brush.fillRect(0,0,96,96);
  function spark(x,y,size,k,flare=false){
    if(k<.008)return;
    ctx.globalAlpha=min(1,k);
    ctx.drawImage(atlas,x-size,y-size,size*2,size*2);
    if(flare){
      ctx.drawImage(atlas,x-size*2.9,y-size*.088,5.8*size,.176*size);
      ctx.drawImage(atlas,x-size*.088,y-size*1.73,.176*size,3.46*size);
    }
  }
  // The inner arc is the projected terminator, so both horns meet the limb.
  function phaseDisk(x,y,R,a,light){
    ctx.save();ctx.translate(x,y);ctx.scale(a>0?1:-1,1);
    ctx.globalAlpha=min(light,.93);
    ctx.beginPath();ctx.arc(0,0,R,0,2*PI);
    ctx.fillStyle='#081935';ctx.fill();
    const m=cos(a),g=ctx.createRadialGradient(.47*R,-.31*R,0,0,0,1.32*R);
    g.addColorStop(0,'#ffffff');g.addColorStop(.67,'#bddbff');g.addColorStop(1,'#5c8ed0');
    ctx.fillStyle=g;
    ctx.beginPath();ctx.arc(0,0,R,-PI/2,PI/2);
    ctx.ellipse(0,0,max(.0001,R*Math.abs(m)),R,0,PI/2,-PI/2,m<0);
    ctx.fill();ctx.restore();
  }
  // The fox follows a track measured in strides. Its reflection shares the
  // same skeleton and camera, with an inverted surface at the soles.
  const fox=gl&&actor(...foxSurface)('lunar-fox');
  spatial([[0,0],[.34,-.18*hand],[3.45,-.35*hand],[4.25,.03*hand],[5.2,.31*hand],
    [6,-.25*hand],[6.75,.17*hand],[8,-.25*hand],[9.2,-.07*hand],[12,0]]);
  const paws=[[.099,-.084],[-.055,-.164],[-.216,.263],[-.097,.298]];
  const strides=r(2.58,3.17),track=r(.276,.291),stop=r(4.13,4.69);
  const focus=max(w,h)*1.72;
  function walk(t,portrait){
    const p=smooth((t-.65)/(stop-.65)),size=S*(.608-.147*portrait);
    const gait=PI*2*strides*p,pace=smooth((1-p)*8)*smooth(p*10);
    const x=w*(.5-hand*track)-hand*size*.267*strides*(1-p);
    const y=h*(.81-.028*portrait)-.356*size;
    return {at:[x,y,0,size],pose:[hand*(1.328+.032*sin(seed+1.34*t)),0,0,hand],gait,pace};
  }
  const prints=[];
  // Contact is the end of the forward swing, including the last settling step.
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const d=(j+.25-[0,.5,.25,.75][i])/strides;
    if(d<0||d>.93)continue;
    const u=.5-sin(Math.asin(1-2*d)/3);
    prints.push({i,time:.65+(stop-.65)*u});
  }
  function pilgrim(t,b,portrait){
    if(!fox?.ready?.()||t<.76||t>11.1)return;
    const {at,pose,gait,pace}=walk(t,portrait),[x,y,,size]=at;
    const breathe=.011*sin(2*gait)*pace+.007*sin(3.47*t+seed);
    const lift=smooth((t-4.21)/2.01)-.79*smooth((t-7.08)/1.9);
    const pan=-.26+.17*pace-.45*smooth((t-3.72)/1.02)+.53*lift+.07*sin(1.73*t+seed);
    const tilt=.055+.51*lift-.135*pace+.035*cos(2.8*t);
    const veil=-.271+.64*smooth((t-.76)/2.33)-.71*smooth((t-8.16)/2.71);
    const glow=1.05+.6*lift+.21*sin(t*1.84+seed);
    const opacity=smooth((t-.76)/1.4)*smooth((11.1-t)/.9);
    const motion=[gait,pace,pan,tilt],light=[seed,veil,glow,1];
    gl.clear(gl.DEPTH_BUFFER_BIT);
    fox(t,b,at,pose,motion,light,opacity,focus);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    light[3]=0;
    const shown=fox(t,b,at,pose,motion,light,opacity,focus,veil<.32);
    if(!shown)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    ctx.lineWidth=max(.74,size*.0023);
    ctx.strokeStyle='#adddff';
    for(const {i,time} of prints){
      const a=(t-time)/1.83;
      if(a<=0||a>=1)continue;
      const step=walk(time,portrait),[u,z]=paws[i];
      const [px,py,L]=landmark(step.at,step.pose,focus,u-.022*step.pace,-.356,z+.066*step.pace);
      for(let j=0;j<3;j++){
        const rad=(.021+.214*a**.73-.028*j)*L;
        if(rad<=0)continue;
        ctx.globalAlpha=.66*shown*(1-a)**2*(1-.25*j);
        ctx.beginPath();ctx.ellipse(px,py,rad,rad*.126,0,.4*j,6.1-.8*j);ctx.stroke();
      }
      spark(px,py,L*.078,shown*(1-a)**3);
    }
    const face=([fx,fy,fz])=>{
      const u=fx+.142,v=fy-.11,d=fz-.254,q=d*cos(pan)-u*sin(pan);
      return landmark(at,pose,focus,u*cos(pan)+d*sin(pan)-.142,
        v*cos(tilt)+q*sin(tilt)+.11+breathe,q*cos(tilt)-v*sin(tilt)+.254);
    };
    const lightUp=shown*smooth((veil+.09)*8);
    const [ex,ey,L]=face([-.176,.216,.436]);
    spark(ex,ey,L*.033,lightUp*(.54+.21*lift),true);
    const [nx,ny]=face([-.115,.15,.486]);
    // Breath drifts upward from the moving muzzle into the procession of moons.
    for(let i=0;i<33;i++){
      const age=(t*.76+i/33)%1;
      const u=nx+hand*L*age*(.106+.034*sin(72*i+age*7));
      const v=ny-L*age*(.071+.193*age+.022*cos(7*i+age*4));
      spark(u,v,L*(.037+.109*age),lightUp*lift*.138*sin(age*PI));
      if(i%3===0)spark(u,v,L*.013,lightUp*lift*.83*sin(age*PI));
    }
    spark(x,y,size*.81,.23*lightUp);
    ctx.restore();
  }
  return (t,b)=>{
    const portrait=1-smooth((w/h-.65)/.45);
    const x=w*(.5+hand*(.302-.003*t)),y=h*(.403-(.15-.092*portrait)*smooth(t/6.2)+.035*smooth((t-7)/5));
    const phase=2.61-5.26*smooth((t+1.2)/13.9);
    if(night)night(t,b);
    else{
      const g=ctx.createLinearGradient(0,0,w,0);
      g.addColorStop(0,'#06132cea');g.addColorStop(.5,'#152d541a');g.addColorStop(1,'#06132cea');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
      spark(x,y,radius*2.94,.79);
      phaseDisk(x,y,radius,phase,smooth(t/1.5));
      ctx.fillStyle='#a0c9ff';
      for(let i=0;i<190;i++){
        const z=i/190,a=sin(i*71+seed+t*1.9),dx=radius*(sin(i*42.39)*.4+.18*a);
        ctx.globalAlpha=(.17+.14*a)*(1-z*.64);
        ctx.fillRect(x+dx,h*(.712+.291*z),radius*(.034+.18*z),.64+z*1.08);
      }
    }
    pilgrim(t,b,portrait);
    const H=b.height,tip=b.y+.871*H;
    ctx.globalCompositeOperation='lighter';
    // Scatter in two curved streams, then focus at the tip in depth order.
    for(const s of stars){
      const u=smooth((t-s.start)/3.6),k=sin(u*PI);
      const a=s.a+u*6.28+t*.7,z=sin(a);
      const from=s.stream?s.x:x+radius*(.87+.24*s.rate)*cos(s.a);
      const top=s.stream?s.y:y+radius*(.87+.24*s.rate)*sin(s.a);
      const px=from+(b.x-from)*u+k*H*(.22*cos(a)+.18*hand*(1-2*(s.stream%2)));
      const py=top+(tip-top)*u-H*(.31+.14*z)*k+cos(a)*8;
      const power=smooth(t/1.1)*(.35+.65*k)*(.69+.31*sin(t*2.7*s.rate+s.a))*smooth((1-u)*11);
      spark(px,py,s.size*(2.4+k*2.4+z),power,s.size>2.48);
    }
    const guide=fox?.ready?.();
    // Seven successive phases follow the same arc as the seven blade inlays.
    for(let i=0;i<7;i++){
      const u=i/6,k=smooth((t-1.23-i*.35)/1.05),inward=smooth((t-6.58-.44*i)/1.68);
      if(!k||inward>=1)continue;
      const px=b.x-hand*((.17+.212*sin(PI*u))*w+.018*S*sin(t+3*u))*(1-inward);
      const arc=guide ? .248*u-.075*u**6 : .469*u;
      const py=(.148+arc+portrait*(.13-(guide ? .012 : .1)*u))*h*(1-inward)
        +inward*(b.y+H*(.331+.03*i))-(guide ? .135*S*u*u*sin(inward*PI) : 0);
      const rad=S*(.009+.012*sin(PI*u))*(1-.56*inward);
      spark(px,py,rad*5.6,k*.39);
      ctx.globalCompositeOperation='source-over';
      phaseDisk(px,py,rad,(2.38-u*4.76+.16*sin(t))*hand,k*.89);
      ctx.globalCompositeOperation='lighter';
      spark(b.x,b.y+H*(.329+i*.031),H*.076,.92*exp(-((t-8.26-.44*i)**2)*4));
    }
    spark(b.x,tip,H*.22,.87*smooth((t-3)/5),true);
    spark(b.x,b.y+.236*H,H*.132,.74*exp(-((t-4.7)**2)*.31),true);
  };
},({atmosphere,actor})=>{
  atmosphere(nightSky);
  actor(...foxSurface);
});
}
