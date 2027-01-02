// XVIII · 황금늑대의 포효
'use strict';
ArmoryNature('beast',({w,h,actor,landmark,spatial,ctx,gl,random:r,smooth,program,buffer,texture,noise,quad,invalidate})=>{
  if(gl&&location.protocol==='file:')return null;
  const {sin,cos,PI,min,max,exp,hypot}=Math;
  const unit=min(w,h),seed=r(0,60),hand=Math.random()<.5?-1:1;
  // Local X always points from the spirit's mane towards the opposite wall.
  const size=min(w*.61,h*r(.64,.77)),offset=r(.012,.038),lift=r(-.054,.01);
  const first=r(3.07,3.42),second=r(6.85,7.26);
  const pulse=(d,k)=>exp(-d*d/(k*k));
  const aspect=1122/1402;
  const wolf=new Image();
  wolf.decoding='async';
  wolf.onload=invalidate;
  wolf.src='./assets/armory/beast-spirit-v1.webp';
  const shared=`
    precision highp float;
    uniform float t,seed,hand,roar;
    uniform sampler2D field;
    uniform vec2 view,beats;
    uniform vec3 anchor,sword;
    vec3 turbulence(vec2 p){
      vec2 f=fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    const vec3 gold=vec3(1.,.49,.091),cream=vec3(1.,.86,.56);
  `;
  const horizon=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const mist=shared+`
    varying vec2 uv;
    uniform float slope;
    // A roar travels through the airborne gold, leaving two rippling fronts.
    float echo(float dt,float distance){
      float lag=dt-distance;
      return (bell(lag*10.)+.4*bell((lag-.21)*16.))*smoothstep(0.,.22,dt)*(1.-smoothstep(.78,1.42,dt));
    }
    void main(){
      vec2 screen=uv*view;
      float scale=min(view.x,view.y);
      vec2 p=(screen-anchor.xy)*vec2(hand,1.)/anchor.z;
      vec2 b=(screen-sword.xy)*vec2(hand,1.)/sword.z;
      vec2 q=(screen-sword.xy)*vec2(hand,1.)/scale;
      vec2 m=vec2(1.+q.x,q.y);
      float clear=smoothstep(.05,.26,abs(b.x)+max(0.,abs(b.y-.54)-.37));
      vec3 gust=turbulence(vec2(m.x*3.3-t*.42+seed,m.y*5.-t*.36));
      vec2 flow=m*vec2(5.,11.)+vec2(-t*.87,seed)+gust.xy*1.37;
      vec3 eddy=turbulence(flow);
      vec3 grain=turbulence(flow*3.7+eddy.rg*2.-t*.32);
      vec3 fleck=turbulence(flow*11.2+grain.rg*2.+t*.63);
      float curl=eddy.g+grain.b*.37+gust.r*.7+fleck.r*.127;
      float haze=smoothstep(-.7,.57,curl);
      vec2 mouth=p-vec2(.2,.14);
      float radius=length(mouth*vec2(.75,1.));
      float delay=radius*anchor.z/view.x*1.55+curl*.042;
      float wave=(echo(t-beats.x,delay)+echo(t-beats.y,delay))*smoothstep(-.2,.63,mouth.x);
      float emerged=smoothstep(.08,1.35,t-length(q-vec2(0.,.24))*.93+curl*.27);
      float fog=bell((p.y+.026+.12*gust.y)*1.84)*bell(p.x*1.42);
      float fringe=bell((length(p*vec2(1.25,1.))-.43+curl*.12)*12.);
      float stream=bell((q.y-.23-.19*sin(q.x*5.1-seed+t*.77)-curl*.27)*5.);
      float wisp=bell((curl+.07*grain.r)*24.)+.42*bell((curl+.1)*42.);
      float low=bell((.93-uv.y+.16*curl+.06*sin(uv.x*7.+t*.64))*4.3);
      float glimmer=(.25+haze)*(.27*fringe+.15*low+.19*stream);
      vec3 glow=gold*(glimmer*(.69+wisp*(.52+grain.y)) +wave*(.33+.48*grain.y));
      glow+=cream*wave*(.3+wisp)*.47;
      glow+=vec3(1.,.53,.14)*fog*(.09+.37*haze+roar*.26);
      float breath=bell((mouth.y+.067*roar+.096*curl)*9.)*bell((mouth.x-.48)*3.1);
      glow+=(gold+cream*.16)*breath*(.27+wisp)*(.17+roar);
      vec3 base=vec3(.045,.019,.016)*(.64+.61*haze);
      float alpha=.45+.18*gust.r+.17*low;
      // The spirit's three cuts tear down through the far side in sequence.
      vec2 c=vec2((uv.x-.5)*hand*view.x/scale,(screen.y-anchor.y)/scale);
      float slash=0.,fire=0.,ash=0.;
      for(int i=0;i<3;i++){
        float j=float(i)-1.;
        float u=c.y+.5-j*.052;
        float claw=c.x-view.x/scale*.297-j*.064-slope*(u-.49)-.31*(u-.5)*(u-.5);
        float dust=turbulence(vec2(u*57.+seed,j*13.)).r*.004+grain.x*.004+fleck.b*.0044;
        float d=abs(claw+dust);
        float top=.085+.083*abs(j);
        float line=smoothstep(top,top+.157,u)*(1.-smoothstep(.74-.08*j,.94-.072*abs(j),u));
        float born=beats.x+.43+(j+1.)*.085+u*.63;
        float age=t-born;
        float hot=bell((age-.022)*7.)+.93*bell((t-beats.y-.6-u*.58)*5.);
        float edge=smoothstep(-.058,.043,age)*(1.-smoothstep(4.35,6.52,age+curl));
        float shape=.001+.012*line*(1.+dust*80.);
        float cut=bell(d/shape);
        float coals=.47+.36*gust.y+.21*sin(t*3.-u*8.+seed+j);
        slash+=edge*line*cut;
        fire+=line*edge*(bell((d-shape)*440.)*(.55+coals)+bell(d*39.)*(.58+hot))*coals;
        ash+=hot*line*edge*(cut+bell(d*33.)*.57);
      }
      vec3 col=(base*alpha+glow)*clear*emerged;
      col*=1.-.84*min(1.,slash);
      col+=clear*(vec3(1.,.61,.21)*fire+cream*ash*.84);
      alpha=clear*max(alpha*emerged,min(.93,slash*.94+fire*.24));
      // Blade filaments move along the matching illuminated grooves of the card.
      float spiral=b.y*21.+3.18*t+seed;
      float current=bell((b.x-.09*sin(spiral)-.042*grain.x)*94.)*(.45+.44*cos(spiral));
      current+=bell((abs(b.x)-.04+.017*curl)*155.)*(.31+.37*sin(b.y*15.+t*2.));
      float blade=smoothstep(.16,.34,b.y)*(1.-smoothstep(.8,.91,b.y));
      col+=gold*current*blade*emerged*(.7+roar);
      gl_FragColor=vec4(col,alpha);
    }`;
  const vertex=`
    attribute vec4 surface;
    attribute vec4 detail;
    uniform vec3 anchor;
    uniform vec2 view;
    uniform vec4 pose;
    uniform float t,hand,seed;
    varying vec2 st;
    varying vec3 normal;
    varying float ruff;
    mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      st=surface.xy;
      vec3 p=vec3((st-.5)*vec2(.800285,1.),surface.z-.055);
      normal=detail.xyz;
      // The lower jaw pivots around the hinge just behind the cheek.
      float jaw=surface.w*pose.w;
      vec2 hinge=vec2(.024,.017);
      p.xy=hinge+turn(jaw)*(p.xy-hinge);
      normal.xy=turn(jaw)*normal.xy;
      ruff=detail.w;
      // Roots stay planted. Only the ends of the guard hairs yield to the wind.
      float wind=sin(24.*st.y+7.*st.x+seed-3.*t)+.36*cos(46.*st.x+t*4.);
      p.xy+=ruff*vec2(.012*wind,.011*sin(t*2.7+st.x*18.+st.y*8.));
      p.xz=turn(pose.x)*p.xz;
      p.yz=turn(pose.y)*p.yz;
      p.xy=turn(pose.z)*p.xy;
      normal.xz=turn(pose.x)*normal.xz;
      normal.yz=turn(pose.y)*normal.yz;
      normal.xy=turn(pose.z)*normal.xy;
      float focal=1.-p.z*.52;
      vec2 px=anchor.xy+p.xy*vec2(hand,1.)*anchor.z/focal;
      gl_Position=vec4(px/view*vec2(2.,-2.)+vec2(-1.,1.),-p.z*.6,1.);
    }`;
  const spirit=shared+`
    varying vec2 st;
    varying vec3 normal;
    varying float ruff;
    uniform sampler2D coat;
    float iris(vec2 p){
      vec2 q=p*vec2(.8,1.);
      return .47*bell(length(q)*35.)+bell(q.x*12.)*bell(q.y*286.)*.38;
    }
    void main(){
      vec4 fur=texture2D(coat,st,-.56);
      if(fur.a<.003)discard;
      vec2 p=st*vec2(6.7,8.9)+vec2(seed,t*.22);
      vec3 a=turbulence(p);
      vec3 b=turbulence(p*3.1+1.47*a.xy+t*.25);
      vec3 c=turbulence(p*11.+1.78*b.yz);
      float vapor=a.y+.5*b.x+.21*c.x;
      float birth=t-.56-1.68*(1.-st.x)-.74*abs(st.y-.42)+vapor*.72;
      float death=11.47-t-2.22*(1.-st.x)+vapor*.96;
      float form=min(birth,death);
      float mask=smoothstep(-.19,.59,form);
      float edge=bell((form-.21)*6.);
      vec3 n=normalize(normal);
      vec3 light=normalize(vec3(.83+.38*cos(t*1.13),.53*sin(t*1.7),.41));
      float diffuse=max(0.,dot(n,light));
      float gloss=pow(max(0.,dot(reflect(vec3(0.,0.,-1.),n),light)),12.);
      float side=pow(1.-max(0.,n.z),2.);
      float eye=iris(st-vec2(.614,.389))+iris(st-vec2(.833,.421));
      float kindle=smoothstep(1.34,2.09,t)*(1.-smoothstep(9.07,10.72,t));
      float spark=bell((st.y-.396)*9.)*max(0.,cos(2.74*t+seed))*.16;
      vec3 colour=fur.rgb*(.78+diffuse*.43+spark);
      colour+=gold*((.31+roar*.54)*gloss+side*.52)*(.33+fur.r);
      colour+=mix(gold,cream,.43)*eye*(.54+roar*2.55)*kindle;
      float s=st.x+.4*st.y-.033*sin(12.*st.y+t*2.);
      float fibers=turbulence(vec2(s*120.+vapor*1.8,st.y*16.+t)).r;
      float fire=bell((vapor+fibers*.14)*28.)+.53*bell((vapor-.18)*16.);
      float mane=ruff*smoothstep(-.6,.39,vapor+.24);
      colour+=mix(gold,cream,.17)*(.17*ruff+(.29+fire*.62)*mane+.78*edge)*(.61+fur.r*.6);
      float density=fur.a*mask*mix(.98,.43+vapor*.36,ruff);
      gl_FragColor=vec4(colour*density+gold*edge*.36*fur.a,density);
    }`;
  // Dimensions are in head-height units, derived from the positions of the
  // ears, sockets, nasal bridge, canines and lower jaw on the portrait.
  function sculpt(){
    const nx=88,ny=108,mesh=[],triangles=[];
    function relief(x,y){
      const g=(a,b,c,d)=>pulse(x-a,c)*pulse(y-b,d);
      return .073*g(.51,.45,.36,.36)+.084*g(.69,.36,.24,.19)
        +.128*g(.836,.56,.144,.103)+.073*g(.633,.529,.172,.114)
        +.093*g(.69,.714,.115,.081)-.031*g(.67,.621,.104,.051)
        -.021*g(.612,.39,.049,.028)-.016*g(.832,.421,.039,.034)
        +.026*g(.413,.19,.114,.174)+.014*g(.86,.236,.089,.126);
    }
    for(let i=0;i<=ny;i++)for(let j=0;j<=nx;j++){
      const x=j/nx,y=i/ny;
      const dx=(relief(x+.004,y)-relief(x-.004,y))/(.008*aspect);
      const dy=(relief(x,y+.004)-relief(x,y-.004))/.008;
      const hinge=smooth((x-.47)/.139)*smooth((.865-x)/.105)*smooth((y-.557-(x-.56)*.25)/.088);
      const ruff=smooth((hypot((x-.645)*1.01,y-.44)-.245)/.25);
      mesh.push(x,y,relief(x,y),hinge,-dx,-dy,1,ruff);
      if(i<ny&&j<nx){
        const a=i*(nx+1)+j,b=a+(nx+1);
        triangles.push(a,a+1,b,b,a+1,b+1);
      }
    }
    const vb=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW);
    return {vb,ib,count:triangles.length};
  }
  const slope=r(-.46,-.31);
  function optics(){
    const sky=program(horizon,mist),head=program(vertex,spirit);
    if(!sky||!head)throw new Error('Wolf shaders unavailable');
    const mesh=sculpt();
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const surface=gl.getAttribLocation(head,'surface'),detail=gl.getAttribLocation(head,'detail');
    function setup(p){
      gl.useProgram(p);
      const loc=name=>gl.getUniformLocation(p,name);
      gl.uniform1i(loc('field'),0);gl.uniform1i(loc('coat'),1);
      gl.uniform2f(loc('beats'),first,second);
      gl.uniform1f(loc('slope'),slope);gl.uniform1f(loc('seed'),seed);gl.uniform1f(loc('hand'),hand);
      gl.uniform2f(loc('view'),w,h);
      const time=loc('t'),a=loc('anchor'),b=loc('sword'),roar=loc('roar'),pose=loc('pose');
      return (t,blade,power,x,y,angles)=>{
        gl.useProgram(p);gl.uniform1f(time,t);
        gl.uniform1f(roar,power);gl.uniform3f(a,x,y,size);
        gl.uniform3f(b,blade.x,blade.y,blade.height);gl.uniform4fv(pose,angles);
      };
    }
    const skyState=setup(sky),headState=setup(head);
    let loaded=false;
    return (t,blade,power,x,y,angles)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
      skyState(t,blade,power,x,y,angles);quad(sky);
      if(!wolf.complete||!wolf.naturalWidth)return;
      if(!loaded){
        gl.activeTexture(gl.TEXTURE1);
        // WebGL 1 needs power-of-two dimensions for mipmaps. Keep fine hair
        // from sparkling as individual strands slip below a screen pixel.
        const coat=document.createElement('canvas');
        coat.width=coat.height=1024;
        coat.getContext('2d').drawImage(wolf,0,0,1024,1024);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,coat);
        gl.generateMipmap(gl.TEXTURE_2D);
        loaded=true;
      }
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);
      headState(t,blade,power,x,y,angles);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);
      gl.enableVertexAttribArray(surface);gl.vertexAttribPointer(surface,4,gl.FLOAT,false,32,0);
      gl.enableVertexAttribArray(detail);gl.vertexAttribPointer(detail,4,gl.FLOAT,false,32,16);
      gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
      gl.disableVertexAttribArray(surface);gl.disableVertexAttribArray(detail);
    };
  }
  const halo=document.createElement('canvas');halo.width=halo.height=96;
  const g=halo.getContext('2d'),gradient=g.createRadialGradient(48,48,0,48,48,48);
  gradient.addColorStop(0,'#fffceb');gradient.addColorStop(.11,'#ffdd8cf5');
  gradient.addColorStop(.28,'#ffa034a3');gradient.addColorStop(.61,'#ef671325');gradient.addColorStop(1,'#e75c0000');
  g.fillStyle=gradient;g.fillRect(0,0,96,96);
  function glow(x,y,rx,ry,power){
    ctx.globalAlpha=min(1,max(0,power));
    ctx.drawImage(halo,x-rx,y-ry,rx*2,ry*2);
  }
  const scars=Array.from({length:3},(_,i)=>{
    const j=i-1;
    return Array.from({length:86},(_,k)=>{
      const u=.088+.08*Math.abs(j)+.0087*k;
      return {x:hand*(w*.297+unit*(j*.064+slope*(u-.49)+.31*(u-.5)**2+r(-.002,.002))),
        y:unit*(u-.5+j*.052),date:first+.43+(j+1)*.085+u*.63};
    });
  });
  function fallback(t,blade,power,x,y,angles){
    const opacity=smooth((t-.54)/1.92)*smooth((11.4-t)/1.94);
    ctx.fillStyle='#180f0ab5';ctx.globalAlpha=.69*opacity;ctx.fillRect(0,0,w,h);
    glow(x,y,size*.9,size*.72,.46*opacity);
    if(wolf.complete&&wolf.naturalWidth){
      ctx.save();ctx.translate(x,y);ctx.scale(hand,1);ctx.rotate(angles[2]);
      ctx.globalAlpha=.93*opacity;
      ctx.drawImage(wolf,-size*aspect*.5,-size*.5,size*aspect,size);
      ctx.globalCompositeOperation='lighter';
      glow(size*.091,-size*.111,size*.096,size*.038,(.6+power)*opacity);
      glow(size*.266,-size*.079,size*.079,size*.037,(.6+power)*opacity);
      ctx.restore();
    }
    ctx.globalCompositeOperation='lighter';
    for(const scar of scars){
      for(let i=0;i<scar.length;i++){
        const p=scar[i],u=t-p.date;
        if(u<0)break;
        const k=sin(PI*i/scar.length);
        glow(w*.5+p.x,y+p.y,unit*.032*k,unit*.021*k,.45*k*opacity);
        if(u<.11)glow(w*.5+p.x,y+p.y,unit*.064,unit*.04,(.11-u)*3.9);
      }
    }
  }
  const paint=gl?optics():fallback;
  const sparks=Array.from({length:w<640?355:735},(_,i)=>({
    scar:scars[i%3][Math.floor(r(0,86))],burst:i%5,phase:r(0,PI*2),life:r(.89,2.7),
    x:r(0,w),y:r(0,h),vx:r(-.08,.28),vy:r(-.29,.12),z:r(.45,1.55),size:r(.45,1.44)
  }));
  function motes(t,b,power,x,y){
    ctx.globalCompositeOperation='lighter';
    for(const p of sparks){
      let px,py,alpha,stretch=1;
      if(p.burst===0){
        const u=((t+p.phase)%(p.life*2))/(p.life*2);
        px=p.x+hand*p.z*unit*(.16*(u-.5)+.037*sin(p.phase+7*u));
        py=p.y+unit*p.z*(.19*(.5-u)+.029*cos(p.phase+5*u));
        alpha=sin(PI*u)*(.28+.42*sin(3.9*t+p.phase)**4);
      }else if(p.burst<3){
        const age=t-(p.burst===1?p.scar.date:p.scar.date+second-first);
        const u=age/p.life;
        if(u<0||u>=1)continue;
        px=w*.5+p.scar.x+unit*hand*(p.vx-.126)*u*p.z;
        py=y+p.scar.y+unit*p.z*(p.vy*u+.29*u*u);
        alpha=smooth((1-u)*2)*(.72+.24*cos(p.phase+6*u));stretch=1+2.2*(1-u);
      }else{
        const age=t-(p.burst===3?first:second)-.067*p.phase;
        const u=age/p.life;
        if(u<0||u>=1)continue;
        px=x+hand*(size*.224+w*(.75+p.vx)*u);
        py=y+size*(.143+.044*sin(p.phase))+unit*p.z*((p.vy+.063)*u+.037*sin(p.phase+9*u));
        alpha=smooth(11*u)*smooth((1-u)*3)*(.68+.31*sin(p.phase*3+u*7));
        stretch=1.15+2.45*(1-u);
      }
      if(px<0||px>w||py<0||py>h)continue;
      const s=p.size*p.z*2.26;
      glow(px,py,s*stretch,s,alpha);
      if(p.z>1.38)glow(px,py,s*4.6,s*4.6,alpha*.21);
    }
    const H=b.height;
    const focus=.5+power*.43+.13*sin(3.7*t);
    for(const v of [.195,.884]){
      glow(b.x,b.y+v*H,H*.157,H*.157,focus);
      glow(b.x,b.y+v*H,H*.32,H*.009,focus);
    }
    for(let i=0;i<14;i++){
      const u=(.153*t+i/14)%1;
      const angle=21*(.86-.61*u)+t*3.18+seed;
      glow(b.x+H*.09*sin(angle)*hand,b.y+(.86-.61*u)*H,H*.046,H*.035,sin(PI*u)*(.33+.28*cos(angle)));
    }
  }
  // The pack answers the first call. Each limb is rotated from its own
  // shoulder / hip, then folded at the carpus or hock on the return stroke.
  const runner=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float gait=motion.x,phase=motion.y,howl=motion.z,jump=motion.w;
      float tail=normal.w<0.?1.:smoothstep(.315,.413,-p.z)*(1.-smoothstep(.046,.074,abs(p.x)));
      float front=step(0.,p.z),side=sign(p.x);
      float leg=(1.-tail)*smoothstep(-.026,.119,-p.y)*smoothstep(.086,.16,abs(p.z));
      float cycle=phase+front*3.37+side*.63;
      float knee=mix(-.214,-.18,front);
      float bend=mix(.89,-.82,front)*max(0.,sin(cycle))*gait+.35*jump;
      float stretch=front*2.-1.;
      mat3 fold=pitch(bend*leg*smoothstep(.0,.053,knee-p.y));
      vec3 joint=vec3(0.,knee,mix(-.32,.195,front));
      p=fold*(p-joint)+joint;
      mat3 stepR=pitch(leg*(.67*gait*cos(cycle)-stretch*(.64*jump+.057*howl)));
      joint=vec3(0.,.02,mix(-.239,.192,front));
      p=stepR*(p-joint)+joint;
      R=stepR*fold;
      float tuft=tail*smoothstep(.293,.474,-point.z);
      mat3 brush=yaw(.29*tuft*sin(3.1*t+point.z*8.+light.z))*pitch(tuft*(.13*cos(4.3*t)+gait*.44+jump*.58));
      joint=vec3(0.,.078,-.27);
      p=brush*(p-joint)+joint;R=brush*R;
      float neck=smoothstep(.172,.33,point.z)*smoothstep(.025,.177,point.y);
      float lower=smoothstep(.374,.432,point.z)*(1.-smoothstep(.205,.233,point.y));
      mat3 jaw=pitch(lower*(.22*howl-.115+.052*sin(6.*t+light.z)));
      joint=vec3(0.,.2,.359);p=jaw*(p-joint)+joint;
      mat3 look=yaw(neck*light.y)*pitch(neck*(.33+.043*cos(3.*t)-.6*howl+.084*gait*cos(2.*phase)));
      joint=vec3(0.,.119,.222);p=look*(p-joint)+joint;R=look*jaw*R;
      p.y+=smoothstep(-.135,.16,point.y)*(.009*sin(4.1*t)+.012*howl);
      if(motes!=0){
        float r=hash(point),age=clamp((light.w-point.z)*1.23+.33*r,0.,1.);
        p+=vec3((r-.5)*.54,.46+.24*sin(r*59.),-.74)*age;
        energy=step(.948,r)*sin(3.14159*age);
        gl_PointSize=1.4+3.45*fract(r*53.);
      }
    }`,`
    vec3 sparks(){return vec3(1.,.43,.059);}
    vec4 shade(){
      vec3 key=normalize(vec3(-light.x,.9,.54));
      vec3 back=normalize(vec3(light.x,.71,-.86));
      vec3 fire=vec3(1.,.435,.097);
      float n=dot(N,key),hue=motion.z;
      float edge=local.z-light.w+noiseAt(local.zy*14.+.4*local.x).r*.185;
      float iris=length((vec3(abs(local.x),local.yz)-vec3(.034,.275,.397))*vec3(1.,1.16,.86));
      float mantle=noiseAt(vec2(local.z*25.-t*1.2,local.y*94.)).b;
      vec3 fur=albedo*vec3(1.08,.85,.61)*(.53+.61*max(n,0.)+.13*mantle);
      fur+=vec3(1.,.94,.81)*spec(key,31.)*.24;
      fur+=fire*(rim*rim*(.36+.49*hue)+max(.0,dot(N,back))*(.57+.46*mantle));
      fur+=vec3(1.,.67,.23)*(1.8*bell(edge*17.)+bell(iris*111.)*(1.7+hue));
      float dust=smoothstep(-.34,-.253,local.y);
      return vec4(fur,(.78+.22*dust)*smoothstep(-.025,.084,edge)*swordGap(.036,.195,.117));
    }`)('beast-wolf');
  const runIn=first-r(1.21,1.45),angle=r(1.03,1.28),stride=r(11.3,12.8),ledge=r(.784,.835);
  // Two fixed patches of suspended cinders. They stay on the ledge after
  // take-off instead of following the paws into the air.
  const embers=Array.from({length:w<640?64:136},(_,i)=>({
    rear:i%2,delay:r(-.14,.16),phase:r(0,2*PI),span:r(.47,1.18),
    vx:r(-.24,.26),vy:r(.034,.166),size:r(.0028,.0078)
  }));
  function footfall(t,at,pose,focal,arrive,opacity){
    const soil=opacity*arrive*smooth((10.01-t)/1.5);
    if(soil<.002)return;
    const patches=[landmark(at,pose,focal,0,-.344,.249),landmark(at,pose,focal,0,-.344,-.283)];
    const impact=pulse(t-second+1.76,.38)+pulse(t-8.37,.32);
    for(const [x,y,m] of patches){
      glow(x,y,m*.264,m*.087,soil*(.3+.39*impact));
      glow(x,y,m*.142,m*.019,soil*(.26+.26*impact));
    }
    for(const p of embers){
      const [x,y,m]=patches[p.rear];
      const wind=hand*p.vx,f=(t/p.span*.37+p.phase)%1;
      const shine=soil*sin(PI*f)*(.29+.46*sin(p.phase*3+4*t)**4);
      const u=x+m*(wind*.61+.051*sin(p.phase+f*6)),v=y-m*(p.vy*f*.68+.008*sin(6*f+p.phase));
      const d=m*p.size;
      if(p.size>.0068)glow(u,v,d*15,d*7,shine*.106);
      glow(u,v,d,d,shine);
      const age=(t-(t<7.64?second-1.84:8.2)+p.delay)/p.span;
      if(age<=0||age>=1)continue;
      const s=soil*sin(PI*age)**.7;
      const xx=x+m*(wind*(age+.13)+hand*age*(t<7.64?.08:-.161));
      const yy=y-m*(3.87*p.vy*age*(1.-age)-.021*cos(p.phase));
      glow(xx,yy,1.41*d,1.81*d,s);
      if(p.size>.0061)glow(xx,yy,d*9,d*8,.16*s);
    }
  }
  spatial([[0,0],[1.32,-hand*.27],[first,-hand*.36],[4.43,hand*.36],[second,hand*.2],
    [8.27,-hand*.18],[9.98,hand*.47],[12,0]]);
  function answer(t,b){
    if(!runner||t<runIn||t>10.72)return;
    const arrive=smooth((t-runIn)/(second-1.51-runIn)),jump=smooth((t-8.18)/2.12);
    const cry=pulse(t-second-.07,.65),bound=sin(PI*jump),crouch=pulse(t-8.12,.32);
    const speed=smooth(arrive*9)*smooth((1-arrive)*4),phase=stride*t+seed;
    const focal=max(w,h)*1.48,scale=min(w*.448,h*.699);
    const depth=-.96*(1-arrive),forward=depth+jump*.205;
    const path=.145+.15*arrive+.056*sin(arrive*PI);
    const height=scale*(.62+.38*arrive+.37*jump)/(1-forward);
    const groundY=h*(.596+(ledge-.596)*arrive-(w<h?.1*arrive:0));
    const edgeX=w*(.5+hand*path),x=edgeX+hand*w*.078*jump;
    const y=groundY-height*((.335-.109*jump)+speed*(.028-.039*cos(2*phase))+.071*bound-.035*crouch);
    const at=[x,y,focal*forward,height*(1-forward)];
    const pose=[hand*(.21-angle*arrive+1.5*jump),.035*sin(2*phase)*speed-.137*bound,.034*hand*bound,1];
    const dissolve=-.7+1.39*smooth((t-9.04)/1.38);
    const edge=max(.681-1.38*smooth((t-runIn)/1.52),dissolve);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const shown=runner(t,b,at,pose,[speed,phase,cry,bound],[hand,hand*(.21+.16*sin(t*1.84+seed)-.28*cry),seed,edge],
      smooth((t-runIn)*2)*smooth((10.72-t)/.85),focal,t>9.06||t<runIn+1.5);
    if(!shown)return;
    ctx.globalCompositeOperation='lighter';
    const anchor=[edgeX,groundY-scale*.335/(1-depth),focal*depth,scale];
    footfall(t,anchor,[pose[0]-hand*1.5*jump,0,0,1],focal,arrive,shown);
    const [u,v,m]=landmark(at,pose,focal,0,.18,.314);
    glow(u,v,m*.25,m*.264,shown*(.082+.23*cry));
  }
  return (t,b)=>{
    const power=pulse(t-first,.44)+pulse(t-second,.56);
    const gather=smooth(t/3.13),recede=smooth((t-8.34)/2.48);
    const x=w*.5-hand*(w*(.295+offset)+size*(.073*(1-gather)-.034*power+.053*recede+.009*cos(seed+t*1.82)));
    const y=h*(.492+lift)+size*(.077*(1-gather)-power*.033+.012*cos(t*1.36+seed));
    const angles=[.142*cos(t*1.24+seed)-power*.135,.079*sin(t*1.38+seed)+power*.198,
      -.041+.036*sin(t*1.49+seed)-power*.131,-.144+.232*power+.048*cos(t*3.9)];
    const sword={x:b.x-.033*b.width,y:b.y,height:b.height};
    paint(t,sword,power,x,y,angles);
    answer(t,sword);
    motes(t,sword,power,x,y);
  };
});
