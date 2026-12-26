// XXXIV · 월광의 기도
'use strict';
ArmoryNature('lunar',({w,h,ctx,gl,atmosphere,random:r,smooth})=>{
  const {sin,cos,min,max,exp,PI}=Math,S=min(w,h),seed=r(.1,58),hand=sin(seed)<0?-1:1;
  const night=gl&&atmosphere(`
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
    }`,seed);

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
    // Seven successive phases follow the same arc as the seven blade inlays.
    for(let i=0;i<7;i++){
      const u=i/6,k=smooth((t-1.23-i*.35)/1.05),inward=smooth((t-6.58-.44*i)/1.68);
      if(!k||inward>=1)continue;
      const px=b.x-hand*((.17+.212*sin(PI*u))*w+.018*S*sin(t+3*u))*(1-inward);
      const py=(.148+.469*u+portrait*(.13-.1*u))*h*(1-inward)+inward*(b.y+H*(.331+.03*i));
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
});
