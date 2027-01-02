// XXII · 군체의 군주
'use strict';
ArmoryNature('swarm',({w,h,actor,landmark,spatial,ctx,gl,random:r,smooth,program,buffer,noise,quad})=>{
  const {sin,cos,min,max,hypot,PI,atan2}=Math;
  const tau=PI*2,S=min(w,h),seed=r(0,56),sign=Math.random()<.5?-1:1;
  const skyVertex=`
    attribute vec2 corner;varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const amber=`
    precision highp float;
    varying vec2 uv;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float t,seed;
    uniform sampler2D field;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(field,(floor(p)+.5+f*f*(3.-2.*f))/256.).rgb-.5;
    }
    float bell(float d){return exp(-d*d);}
    vec3 gold=vec3(1.,.63,.21);
    // The three pairs of cell walls meet at rounded wax corners.
    vec3 hex(vec2 p){
      vec2 axis=vec2(.5,.8660254);
      vec2 h=abs(p);
      float d=dot(h,axis);
      float u=clamp(.5+(d-h.x)*5.6,0.,1.);
      vec2 dir=mix(vec2(1.,0.),axis,u)*(2.*smoothstep(vec2(-.052),vec2(.052),p)-1.);
      return vec3(dir,mix(h.x,d,u)+.0893*u*(1.-u));
    }
    vec4 comb(vec2 p,float side,vec3 breeze,float scale){
      // The two banks slope toward the sword and have independent thickness.
      float hand=sign(p.x);
      vec2 q=vec2(p.x*(1.+.25*side*side),p.y+.17*abs(p.x))*scale;
      q+=vec2(seed,.148*sin(t*.61))+.159*n(q*.79+seed).xy;
      vec3 pore=n(q*4.8);
      vec3 grain=n(q*21.+pore.xy*.54);
      q+=.041*pore.xy+.012*grain.gb;
      vec2 period=vec2(1.,1.73205);
      vec2 a=mod(q,period)-.5*period,b=mod(q+.5*period,period)-.5*period;
      vec2 k=dot(a,a)<dot(b,b)?a:b;
      vec3 vari=n((q-k)*16.+seed);
      float start=1.47+.72*abs(p.y)+2.34*(1.-side)+vari.r*1.5;
      float opacity=smoothstep(.58,.986,side+vari.g*.32+breeze.r*.24+.041*sin(t+p.y*4.))
        *smoothstep(0.,.83,t-start)*(1.-smoothstep(8.8,11.26,t+vari.r));
      if(opacity<.003)return vec4(0.);
      vec3 top=hex(k);
      float width=.411+.048*vari.x+.02*pore.g;
      float lip=smoothstep(width-.027,width+.025,top.z);
      float fill=smoothstep(-.21,.34,vari.r+.18*vari.g-.32+.38*smoothstep(.12,2.34,t-start));
      float height=.039+.22*(1.-fill)+.042*vari.b;
      vec2 offset=vec2(.58*hand+.18*sin(t*.83),.52+.13*cos(t*.67));
      vec2 floorP=k-offset*height;
      vec3 base=hex(floorP);
      float wall=smoothstep(width-.065,width+.021,base.z);
      float joint=top.z-width;
      vec2 lamp=normalize(vec2(-.66*hand+.49*cos(.73*t),-.97+.17*sin(t)));
      float facing=dot(top.xy,lamp);
      float sun=.5+.5*cos(q.x*.49+q.y*.31-t*1.2+3.*vari.g);
      float transmit=.4+.58*sun+.24*pore.r+.27*grain.g;
      vec2 bump=pore.bg*.34+grain.br*.29;
      // Translucent rough collar, glossy inside wall and a shadow cast by its rim.
      vec2 slant=top.xy*(1.25*sin(23.*joint-1.69))+.91*bump;
      vec3 waxN=normalize(vec3(slant,1.));
      vec3 light=normalize(vec3(lamp,.79));
      vec3 halfV=normalize(light+vec3(0.,0.,1.));
      float spec=pow(max(0.,dot(waxN,halfV)),37.);
      vec3 milk=vec3(1.,.815,.45);
      vec3 wax=vec3(.64,.296,.063)*(.33+.66*transmit+.33*max(0.,dot(waxN,light)));
      wax+=milk*(.12+.48*spec+.11*grain.y);
      wax*=.61+.41*bell((joint-.041)*16.)+.36*grain.r;
      vec3 shaft=vec3(.17,.058,.011)+vec3(.77,.35,.046)*(.42-.36*facing)*transmit;
      shaft*=.52+.64*bell((joint+.022)*18.)+.41*grain.b;
      shaft+=gold*(.23+.29*fill)*bell((base.z-.45)*46.)*(1.-facing);
      // Raised liquid meniscus with a curved skylight, a transmitted caustic
      // on the opposite side and tiny bubbles beneath the glossy surface.
      vec2 liquid=mix(floorP,k,fill*.56);
      float r=length(liquid);
      vec3 ripple=n(liquid*5.+vari.gb*29.+vec2(.18*t,.22*sin(t)));
      float rim=base.z-width+.072+.028*ripple.g;
      vec2 slope=liquid*1.28-base.xy*bell(rim*15.)*.91+.121*ripple.xy;
      vec3 wetN=normalize(vec3(slope,1.));
      vec3 ref=reflect(vec3(0.,0.,-1.),wetN);
      float glint=pow(max(0.,dot(wetN,halfV)),106.);
      float window=bell((ref.y+.67+.24*ref.x)*16.)*smoothstep(.05,.82,-ref.x*hand);
      float caustic=bell((r-.288+.054*ripple.z)*13.)*smoothstep(.023,.31,-dot(liquid,lamp));
      vec3 syrup=vec3(.38,.101,.012)*(.5+.74*transmit+.48*vari.b);
      syrup+=vec3(1.,.42,.046)*(.38*caustic+.24*(.55+.45*sin(21.*r+4.*ripple.b))*sun);
      syrup+=vec3(.96,.91,.73)*(.86*glint+.44*window+.21*bell(rim*46.)*(1.-facing));
      vec2 bubbles=liquid*6.7+vari.rg*13.;
      vec3 bubble=n(floor(bubbles)*9.);
      vec2 d=fract(bubbles)-.5-bubble.xy*.41;
      float bead=length(d)-.107-.12*bubble.z;
      syrup+=gold*bell(bead*21.)*smoothstep(.1,.44,bubble.z)*(.37-.32*dot(d,lamp)*6.);
      vec3 hollow=vec3(.043,.012,.008)+vec3(.29,.091,.01)*(.44+.66*transmit)*bell(rim*8.);
      vec3 inner=mix(mix(hollow,syrup,fill),shaft,wall);
      inner*=.69+.29*smoothstep(-.37,.16,-dot(liquid,lamp))+.16*grain.z;
      vec3 colour=mix(inner,wax,lip);
      float sparkle=pow(sun,17.)*smoothstep(.09,.43,vari.b);
      vec2 star=k-.437*vec2(hand*.499,-.86);
      colour+=milk*sparkle*(bell(star.x*53.)*bell(star.y*8.)+bell(star.y*69.)*bell(star.x*5.));
      return vec4(colour,opacity);
    }
    void main(){
      float S=min(view.x,view.y);
      vec2 s=(uv*view-blade.xy)/blade.z;
      vec2 p=(uv-.5)*view/S;
      vec3 breeze=n(p*vec2(4.,5.)+vec2(seed-.27*t,t*.15));
      vec3 dust=n(p*vec2(11.,18.)+breeze.xy*1.59-t*.31);
      float side=abs(uv.x-.5)*2.;
      float emerge=smoothstep(0.,1.6,t-length(s-vec2(0.,.41))*.68+.43*breeze.y);
      float center=smoothstep(.033,.25,abs(s.x)+max(0.,abs(s.y-.5)-.36));
      float shaft=uv.x+uv.y*.31+.018*sin(t*.77);
      float rays=.5+n(vec2(shaft*28.+seed,t*.14)).z+.29*n(vec2(shaft*65.,seed)).r;
      vec3 air=vec3(.096,.123,.081)+gold*(.27+.22*rays+.14*dust.x)*(.9+.72*breeze.z-uv.y*.7);
      float shade=(.51+.24*side)*center*emerge;
      vec3 col=air*shade;
      if(side>.25 && t>.62){
        vec4 cells=comb(p,side,breeze,S/view.x>.8?9.3:13.5);
        col=mix(col,cells.rgb,cells.a);
        shade=mix(shade,.92,cells.a);
      }
      float y=s.y-.52+.33*sin(1.91*t+.54);
      float spiral=s.x-.073*sin(s.y*16.+t*4.+seed);
      float flare=bell(y*13.)*bell(s.x*7.)+bell(spiral*115.)*(.58+.37*cos(s.y*16.+t*4.+seed));
      col+=gold*flare*emerge*.59*smoothstep(.14,.25,s.y)*(1.-smoothstep(.82,.94,s.y));
      gl_FragColor=vec4(col,shade);
    }`;
  const insectVertex=`
    attribute vec3 position,normal;
    attribute vec4 kind;
    uniform vec4 center,flight;
    uniform vec2 view;
    varying vec3 N,P;
    varying vec4 material;
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    void main(){
      vec3 p=position,n=normal;
      material=kind;
      if(abs(kind.w)>.5){
        float sweep=kind.w*flight.w;
        p.yz=rot(sweep)*p.yz;
        n.yz=rot(sweep)*n.yz;
      }
      P=p;
      n.yz=rot(flight.y)*n.yz;p.yz=rot(flight.y)*p.yz;
      n.xz=rot(flight.z)*n.xz;p.xz=rot(flight.z)*p.xz;
      n.xy=rot(flight.x)*n.xy;p.xy=rot(flight.x)*p.xy;
      N=n;
      float scale=1./(1.-p.z*.14);
      vec2 pix=center.xy+p.xy*center.z*scale;
      gl_Position=vec4(pix/view*vec2(2.,-2.)+vec2(-1.,1.),center.w-p.z*.084,1.);
    }`;
  const chitin=`
    precision highp float;
    varying vec3 N,P;
    varying vec4 material;
    uniform float t,fog;
    uniform sampler2D field;
    float bell(float v){return exp(-v*v);}
    void main(){
      vec3 n=normalize(N);
      vec3 ref=reflect(vec3(0.,0.,-1.),n);
      vec3 lamp=normalize(vec3(.63*cos(.87*t),-.9,.87));
      float rim=pow(max(0.,1.-abs(n.z)),2.);
      float metallic=max(0.,dot(lamp,ref));
      float glow=pow(metallic,16.)+.81*pow(metallic,150.);
      float line=bell((ref.y+ref.x*.37+.42)*10.);
      vec3 fleck=texture2D(field,P.xy*.38).rgb;
      float sky=smoothstep(-.35,.81,-ref.y);
      float hue=material.x;
      vec3 amber=vec3(.66,.357,.052),green=vec3(.037,.145,.096),iron=vec3(.037,.032,.032);
      vec3 shell=mix(iron,green,step(.5,hue));
      shell=mix(shell,amber,step(1.5,hue));
      shell=mix(shell,iron*.58,step(2.5,hue));
      float occlusion=.65+.35*smoothstep(-.035,.108,P.z+.026);
      float scales=bell((fract((P.x+.031*P.y)*18.)-.42)*8.);
      shell*=(.24+.92*max(0.,dot(n,lamp))+.38*fleck.x)*occlusion;
      shell*=1.-.21*scales;
      vec3 c=shell+vec3(.69,.83,.91)*(.12*sky+line*.32+.84*glow)*(.49+.62*fleck.y);
      c+=vec3(1.,.65,.24)*(rim*.52+bell((ref.x+.82)*8.)*.32);
      float alpha=1.;
      if(abs(material.w)>.5){
        vec2 uv=material.yz;
        float vein=bell((uv.y-.18-.25*uv.x)*69.)+.48*bell((uv.y-.6+.15*uv.x)*58.);
        vein+=bell((fract(uv.x*5.+uv.y*.44)-.5)*49.)*.53;
        float edge=bell((uv.y-.5-abs(uv.y-.5)+.96)*21.)+bell((uv.y-.986)*32.);
        vec3 sheen=.5+.5*cos(vec3(0.,2.,4.)+uv.x*7.+ref.y*3.);
        alpha=min(.95,.22+.39*vein+.39*edge+.22*sky+.17*glow);
        c=vec3(.44,.31,.19)+sheen*.24+vec3(1.,.86,.56)*(.19+line*.28+glow+edge*.44);
      }
      gl_FragColor=vec4(c*(alpha*fog),alpha*fog);
    }`;
  // Each profile is a series of elliptical cross sections. Slightly overlapping
  // shells leave a dark seam between adjacent abdominal plates.
  function hornet(){
    const data=[],idx=[];
    function ring(pos,normal,material,u=0,v=0,side=0){
      data.push(...pos,...normal,material,u,v,side);
    }
    function connect(base,n){
      for(let i=0;i<n;i++){
        const a=base+i,b=a+n+1;
        idx.push(a,a+1,b,b,a+1,b+1);
      }
    }
    function shell(x,y,z,X,Y,Z,m,steps=7,n=10){
      for(let i=0;i<=steps;i++){
        const a=PI*i/steps,c=cos(a),s=sin(a),base=data.length/10;
        for(let j=0;j<=n;j++){
          const b=tau*j/n,d=sin(b)*s,e=cos(b)*s;
          ring([x+X*c,y+Y*d,z+Z*e],[c/X,d/Y,e/Z],m);
        }
        if(i)connect(base-n-1,n);
      }
    }
    function limb(p,q,radius,tip,m=0){
      const [x,y,z]=q.map((a,j)=>a-p[j]);
      const d=hypot(x,y,z),h=hypot(x,y),base=data.length/10;
      for(const [pt,rad] of [[p,radius],[q,tip]])for(let i=0;i<=5;i++){
        const a=tau*i/5,u=cos(a),v=sin(a);
        const n=[(-y*u-x*z/d*v)/h,(x*u-y*z/d*v)/h,h*v/d];
        ring(n.map((b,j)=>pt[j]+rad*b),n,m);
      }
      connect(base,5);
    }
    shell(.074,0,.02,.161,.137,.138,1);
    shell(.303,0,.021,.111,.126,.105,0);
    shell(-.125,0,-.03,.099,.063,.056,0);
    for(let i=0;i<6;i++){
      const f=sin(.41+.486*i);
      shell(-.173-i*.062,0,-.035-.012*i,.087,.064+.057*f,.053+.05*f,i%2?0:2);
    }
    limb([-.493,0,-.091],[-.609,0,-.126],.028,.001);
    const body=idx.length;
    for(const s of [-1,1]){
      shell(.315,s*.089,.037,.079,.061,.081,3);
      limb([.341,s*.045,.056],[.409,s*.146,.18],.012,.008);
      limb([.409,s*.146,.18],[.517,s*.173,.133],.009,.003);
      limb([.338,s*.044,-.017],[.441,s*.079,-.034],.034,.01);
      for(let j=0;j<3;j++){
        const x=.16-.09*j,d=.12-.125*j;
        const foot=[x+d,s*(.207+.031*j),-.107];
        const ankle=[x+2*d-.05,s*(.274+.03*j),-.224];
        limb([x,s*.082,-.027],foot,.02,.013);
        limb(foot,ankle,.015,.01,2);
        limb(ankle,[ankle[0]-.099,s*(.31+.034*j),-.227],.011,.003);
      }
    }
    const wings=idx.length;
    for(const s of [-1,1])for(const fore of [true,false]){
      for(let i=0;i<=12;i++){
        const u=i/12,base=data.length/10;
        const wide=(fore?.119:.091)*sin(PI*u)**.56;
        for(let j=0;j<=5;j++){
          const v=j/5;
          const x=(fore?.148:.031)-(fore?.166:.366)*u+(v-.5)*2*wide;
          const y=s*(.038+(fore?.65:.47)*u);
          const z=.091+.063*sin(PI*u)-.033*(2*v-1)**2;
          ring([x,y,z],[.34*(2*v-1),-.22*s*cos(PI*u),1],4,u,v,s);
        }
        if(i)connect(base-6,5);
      }
    }
    const vb=buffer(),ib=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    return {vb,ib,body,wings,total:idx.length};
  }
  function renderer(){
    const bg=program(skyVertex,amber),wasp=program(insectVertex,chitin);
    if(!bg||!wasp)throw Error('Swarm shaders unavailable');
    gl.activeTexture(gl.TEXTURE0);noise();
    const mesh=hornet();
    const attrib=['position','normal','kind'].map(k=>gl.getAttribLocation(wasp,k));
    for(const p of [bg,wasp]){
      gl.useProgram(p);
      gl.uniform1i(gl.getUniformLocation(p,'field'),0);
      gl.uniform2f(gl.getUniformLocation(p,'view'),w,h);
      gl.uniform1f(gl.getUniformLocation(p,'seed'),seed);
    }
    const loc=(p,k)=>gl.getUniformLocation(p,k);
    const skyTime=loc(bg,'t'),blade=loc(bg,'blade'),bugTime=loc(wasp,'t');
    const center=loc(wasp,'center'),flight=loc(wasp,'flight'),fog=loc(wasp,'fog');
    return (t,b,bees)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
      gl.useProgram(bg);gl.uniform1f(skyTime,t);gl.uniform3f(blade,b.x,b.y,b.height);quad(bg);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);
      gl.useProgram(wasp);gl.uniform1f(bugTime,t);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.ib);
      attrib.forEach((a,i)=>{gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===2?4:3,gl.FLOAT,false,40,i*12);});
      for(const bee of bees){
        const {x,y,size,z,angle,roll,dive,flap,alpha}=bee;
        gl.uniform4f(center,x,y,size,.81-z*1.57);gl.uniform4f(flight,angle,roll,dive,flap);
        gl.uniform1f(fog,alpha);
        gl.drawElements(gl.TRIANGLES,size<16?mesh.body:mesh.wings,gl.UNSIGNED_SHORT,0);
        gl.depthMask(false);
        gl.drawElements(gl.TRIANGLES,mesh.total-mesh.wings,gl.UNSIGNED_SHORT,mesh.wings*2);
        gl.depthMask(true);
      }
      for(const a of attrib)gl.disableVertexAttribArray(a);
    };
  }
  // Cache translucent cells when only a 2D context is available.
  const cells=[];
  if(!gl){
    const size=S/(w<680?16:23),dx=size*1.34;
    for(const edge of [-1,1])for(let j=0;j<h/(1.5*size)+2;j++){
      for(let i=0;i*dx<w*.228;i++){
        const d=(i+.5*(j%2))*dx,x=edge<0?d:w-d,y=(j*1.5-.52)*size;
        const hex=new Path2D();
        for(let v=0;v<6;v++){
          const a=tau*v/6;
          hex.lineTo(x+size*.775*sin(a),y+size*cos(a));
        }
        hex.closePath();
        const fill=ctx.createRadialGradient(x,y,0,x,y,size);
        const wet=r(0,1)>.38;
        fill.addColorStop(0,wet?'#a3440c':'#160c05');
        fill.addColorStop(.59,wet?'#e0701d':'#311304');
        fill.addColorStop(.76,'#54200c');fill.addColorStop(.89,'#9f5624');fill.addColorStop(1,'#ffd787');
        cells.push({hex,fill,size,x,y,wet,alpha:smooth(1-d/(w*.216)),phase:r(0,tau),start:1.1+d/w*6+r(0,1)});
      }
    }
  }
  function fallback(t,b,bees){
    const shade=ctx.createRadialGradient(b.x,b.y+.47*b.height,0,b.x,b.y+.47*b.height,w*.6);
    shade.addColorStop(0,'#ffe39000');shade.addColorStop(.41,'#d395316a');shade.addColorStop(1,'#322910ee');
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    function ellipse(x,y,a,d,color){
      ctx.beginPath();ctx.ellipse(x,y,a,d,0,0,tau);ctx.fillStyle=color;ctx.fill();
    }
    ctx.save();ctx.lineJoin='round';
    for(const c of cells){
      const light=.5+.5*cos(c.phase+t*1.72);
      ctx.globalAlpha=c.alpha*smooth((t-c.start)/.92)*(.69+.22*light)*smooth((11.3-t)/2.6);
      ctx.fillStyle=c.fill;ctx.fill(c.hex);ctx.lineWidth=c.size*.093;
      ctx.strokeStyle='#d2853e';ctx.stroke(c.hex);
      if(c.wet)ellipse(c.x-c.size*.34,c.y-c.size*.27,c.size*.046,c.size*.127,'#ffdd97da');
    }
    ctx.restore();
    for(const bee of bees){
      ctx.save();ctx.translate(bee.x,bee.y);ctx.rotate(bee.angle);ctx.scale(bee.size,bee.size);
      ctx.globalAlpha=bee.alpha;
      for(let j=0;j<6;j++)ellipse(-.16-j*.066,0,.08,.054+.057*sin(.44+.5*j),j%2?'#14110c':'#c68a2c');
      ellipse(.081,0,.176,.14,'#0d2924');ellipse(.319,0,.126,.109,'#1d1609');
      ellipse(.08,-.046,.089,.025,'#f1dda3');
      for(const s of [-1,1]){
        ctx.beginPath();ctx.lineWidth=.012;ctx.strokeStyle='#251608';
        for(let j=0;j<3;j++){ctx.moveTo(.19-j*.11,0);ctx.lineTo(.21-j*.18,.22*s);ctx.lineTo(.25-j*.28,.29*s);}
        ctx.moveTo(.39,s*.03);ctx.lineTo(.48,.16*s);ctx.lineTo(.61,.2*s);ctx.stroke();
        const width=.29*max(.21,Math.abs(cos(bee.roll+s*bee.flap)));
        ellipse(.03,s*(.05+width),.103,width,'#fbedd3ad');ctx.stroke();
      }
      ctx.restore();
    }
  }
  const paint=gl?renderer():fallback;
  const swarm=Array.from({length:w<680?72:117},(_,i)=>({
    lead:i<6,k:i,phase:r(0,tau),lane:i%5,wing:r(34,64),axis:i%2?1:-1,
    speed:r(.8,1.28),depth:r(0,1),spread:r(.56,1.16),tilt:r(-.8,.8),birth:r(.1,i<6?2.4:3.3),
    home:r(.23,.81),away:r(7.6,10.3)
  }));
  const pollen=Array.from({length:w<680?154:311},()=>({x:r(0,w),y:r(0,h),a:r(0,tau),d:r(.3,1.64)}));
  function position(p,t,b,royal){
    const u=t-p.birth,l=p.lane,phi=p.phase,s=p.axis;
    const orbit=l*2.24+u*(l%2?-.98:1.14)*p.speed;
    const f=orbit+.24*sin(phi+t*1.99),z=.5+.5*cos(f);
    const a=smooth(u/(1.15+.9*p.depth))*(1-smooth((t-p.away)/1.98));
    let x=w*.5+sign*w*(.427*sin(f)*p.spread+.047*cos(phi+2.6*t));
    let y=h*(.48+.318*cos(1.69*f+l*1.63)+.042*sin(t*3.3+phi));
    if(p.lead){
      const k=Math.floor(p.k/2),swing=.53*u*p.speed+phi;
      x=w*(.5+s*(.289+.089*sin(swing*2.3)+.045*cos(u*3+phi)));
      y=h*(.238+.254*k+.125*cos(swing*2.5)+.027*sin(u*5.4+phi));
    }
    if(royal){
      // Individuals veer around the queen, a ripple arriving later in the outer ranks.
      const dx=x-royal.at[0],dy=y-royal.at[1],d=hypot(dx,dy)/S;
      const wave=strike(t-d*.48),radial=smooth((.42-d)/.34);
      const shift=royal.opacity*(.39*radial+.23*wave)/(d+.153);
      x+=shift*(dx-.64*sign*dy);y+=shift*(dy+.64*sign*dx);
    }
    return {x:b.x+(x-b.x)*a,y:(b.y+p.home*b.height)*(1-a)+a*y,z,a};
  }
  // The fourth normal component tags the two connected wing surfaces. They
  // overlap the legs in projection, so a height threshold alone tears the mesh.
  const queen=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float x=abs(p.x),side=sign(p.x),wing=step(.5,-normal.w);
      float beat=motion.x-.53*x+.058*side;
      float hinge=wing*smoothstep(.081,.111,x);
      if(normal.w<0.){
        vec3 lock=vec3(.08*side,.173,0.);
        float sweep=.79*sin(beat)-.048+.07*motion.y;
        float flex=(.48-p.y)*cos(beat-.57);
        R=roll(side*hinge*(.17*cos(beat)-.19))*yaw(side*sweep*hinge)*pitch(.56*flex*hinge);
        p=R*(p-lock)+lock;
        p.z+=hinge*(.031+.047*x)*sin(beat-.7)*smoothstep(.154,.448,x);
      }else{
        float leg=smoothstep(.08,.12,x)*(1.-smoothstep(.067,.12,p.y));
        float feeler=smoothstep(.318,.37,p.y);
        float head=smoothstep(.225,.28,p.y);
        float tail=(1.-smoothstep(-.156,.071,p.y))*(1.-leg);
        mat3 wag=yaw(leg*side*.27*cos(t*7.+side+motion.z));
        mat3 probe=roll(feeler*side*.15*sin(t*9.7+side));
        vec3 pin=vec3(0.,.309,.0);
        p=probe*(p-pin)+pin;
        mat3 curl=pitch(tail*(-.24+.53*motion.y+.078*sin(5.*t))+.09*head*cos(6.*t+motion.z));
        R=curl*wag*probe;p=curl*wag*p;
      }
      if(motes!=0){
        float n=hash(point);
        float age=fract(t*.89+n*20.);
        p+=age*vec3(cos(123.*n)*.62,-.66+.16*sin(111.*n),sin(62.*n)*.53);
        gl_PointSize=1.1+fract(91.*n)*3.;
        energy=step(.978,n)*sin(3.141593*age)*.73;
      }
    }`,`
    vec3 sparks(){return vec3(1.,.51,.08);}
    vec4 shade(){
      vec3 sun=normalize(vec3(-light.x,.76,.37));
      vec3 back=normalize(vec3(light.x,.23,-.87));
      vec3 honey=vec3(1.,.54,.105);
      float x=abs(local.x);
      float wing=smoothstep(.089,.12,x)*smoothstep(.075,.108,local.y)*(1.-smoothstep(.32,.34,local.y));
      float chitin=smoothstep(.061,.2,albedo.r-albedo.b);
      float eye=bell(length((vec3(x,local.yz)-vec3(.048,.294,.049))*vec3(42.,38.,30.)));
      float edge=dot(N,sun);
      vec3 c=albedo*vec3(1.,.92,.78)*(.49+.67*max(.0,edge));
      c+=honey*(.105+.34*light.y)*chitin+.4*honey*rim*rim;
      c+=vec3(1.,.89,.72)*(.26*spec(sun,16.)+1.34*spec(sun,105.)+.79*spec(back,61.));
      c+=vec3(.094,.77,.68)*(eye*(.34+.36*light.y)+.132*rim);
      vec3 film=.5+.5*cos(vec3(.0,2.094,4.19)+10.*dot(N,V)+local.x*9.+motion.x);
      c+=wing*(film*.31+vec3(.42,.27,.092)*abs(dot(N,back)));
      float veil=wing*sat(.37+.25*albedo.r-.23*rim);
      return vec4(c,swordGap(.046,.235,.128)*(1.-veil));
    }`)('swarm-queen');
  const arrival=r(1.29,1.63),sway=r(.06,.12),rate=r(31,36);
  const strike=t=>Math.exp(-((t-4.26)**2)/.071)+.63*Math.exp(-((t-4.97)**2)/.036)+Math.exp(-((t-8.87)**2)/.051);
  spatial([[0,0],[.51,-sign*.16],[1.66,.28*sign],[3.02,sign*.46],[4.27,.2*sign],
    [4.96,-sign*.21],[6.96,-sign*.43],[8.88,-sign*.22],[10.2,sign*.36],[12,0]]);
  function court(t,b){
    const settle=smooth((t-arrival)/2.23),cross=smooth((t-5.05)/1.62),escape=smooth((t-9.16)/1.76);
    const flank=sign*(1-2*cross);
    const surge=strike(t),dip=sin(cross*PI);
    const pulse=cos(2.81*t+seed),noise=.012*cos(11.7*t)+.006*cos(17.41*t+seed);
    const x=b.x+flank*(w*(.26+.17*(1-settle))+.061*S*pulse)+S*(.016*sin(6.1*t+seed)+noise);
    const y=h*(.076+.382*settle+.31*dip-.61*escape)+S*(sway*sin(t*2.09+seed)+.034*cos(t*5.32)+.064*surge+noise);
    const focal=max(w,h)*1.61,z=-.51+.56*settle-.62*dip+.14*escape+.092*surge;
    const size=min(w*.546,h*.65)*(.41+.59*settle-.56*dip+.3*escape);
    const pose=[-.47*flank+.26*pulse,.44+.31*surge+.24*sin(1.82*t+seed),
      flank*(.49+.18*cos(3.12*t))+sign*dip*1.55+.093*cos(t*5.11+seed),1];
    return {at:[x,y,z*focal,size],pose,focal,surge,opacity:smooth((t-arrival)*1.56)*smooth((11.12-t)*1.84)};
  }
  function monarch(t,b,field){
    if(!queen||field.opacity<=.001)return;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const {at,pose,focal,surge,opacity}=field;
    const wing=t*rate+seed+2.83*sin(t*2.78+seed);
    const seen=queen(t,b,at,pose,[wing,surge,seed,0],[sign,surge,0,0],opacity,focal,true);
    if(!seen)return;
    const [x,y,k]=landmark(at,pose,focal,.007,.115,.072);
    ctx.save();ctx.globalCompositeOperation='lighter';
    const s=k*(.48+.25*surge),glow=ctx.createRadialGradient(x,y,0,x,y,s);
    glow.addColorStop(0,'#ffcf71');glow.addColorStop(.25,'#ffac33a5');glow.addColorStop(1,'#ef740900');
    ctx.globalAlpha=seen*(.055+.13*surge);ctx.fillStyle=glow;ctx.fillRect(x-s,y-s,2*s,2*s);
    ctx.restore();
  }
  return (t,b)=>{
    const bees=[],royal=queen?.ready?.()?court(t,b):null,nextRoyal=royal?court(t+.049,b):null;
    for(const p of swarm){
      if(t<p.birth)continue;
      const {x,y,z,a}=position(p,t,b,royal);
      if(a<.005)continue;
      const next=position(p,t+.049,b,nextRoyal);
      const big=p.lead,size=S*(big?.069+.071*z:.007+.043*z*z*(.46+.54*p.depth))*(.31+.69*a);
      const roll=p.tilt+.59*sin(t*2.62+p.phase);
      const wanted=atan2(next.y-y,next.x-x);
      const last=p.angle??wanted,delta=wanted-last;
      const heading=last+atan2(sin(delta),cos(delta))*(1-Math.exp(-14*(t-(p.when??t))));
      p.when=t;
      const legible=.21+.79*max(smooth((Math.abs(x-b.x)-w*.16)/(.13*w)),smooth((y-b.y)/45)*smooth((b.y+b.height-y)/45));
      Object.assign(p,{x,y,z:big?.8+.2*z:.8*z,size,roll,angle:heading,dive:.46*cos(p.phase+t*2.45),
        flap:.85*sin(t*p.wing+p.phase),alpha:smooth(6*a)*(big?.99:.58+.41*z)*legible});
      bees.push(p);
    }
    bees.sort((a,b)=>a.z-b.z);paint(t,b,bees);
    if(royal)monarch(t,b,royal);
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#ffe7a2';
    for(const p of pollen){
      const x=p.x+S*.082*sin(t*.74+p.a),y=p.y+S*.079*cos(t*.81+p.a*7.);
      ctx.globalAlpha=.15+.63*sin(p.a+2.19*t)**6;
      ctx.beginPath();ctx.arc(x,y,p.d*.81,0,tau);ctx.fill();
    }
    for(const u of [.237,.894]){
      ctx.save();ctx.translate(b.x,b.y+u*b.height);ctx.scale(b.height*.196,b.height*.088);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'#fffce2');g.addColorStop(.16,'#ffbe59ae');g.addColorStop(.53,'#ffa0293c');g.addColorStop(.96,'#ff8a1100');
      ctx.globalAlpha=.59+.24*cos(t*3.45);ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill();ctx.restore();
    }
  };
});
