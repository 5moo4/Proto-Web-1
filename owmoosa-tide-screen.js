// XI · 심해의 물결
'use strict';
ArmoryNature('tide',({w,h,ctx,gl,img,random,smooth,program,noise,quad,texture,buffer,actor,spatial})=>{
  const {sin,cos,min,max,PI}=Math;
  const short=min(w,h),seed=random(0,55),hand=Math.random()<.5?-1:1;
  const tau=PI*2;
  const surface=`
    precision highp float;
    uniform float t,seed,hand,level;
    uniform vec3 sword;
    uniform vec2 view;
    uniform sampler2D field,sky,room;
    varying vec2 uv;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float bell(float d){return exp(-d*d);}
    vec3 environment(vec2 p){
      return texture2D(sky,.5+.489*sin(p*3.73+vec2(seed,1.1))).rgb;
    }`;
  const water=`
    // Short waves travel against the swell. Squashed texture coordinates
    // near the line of sight turn into a foreshortened reflecting ceiling.
    vec3 swell(vec2 st){
      vec3 f=n(st+vec2(.67,-.55)*t);
      vec3 a=n(st*2.1+f.rg*.86-vec2(.95,.62)*t);
      vec3 b=n(st*4.6+a.xy*.73+vec2(.69,-1.32)*t);
      return .6*f+.33*a+.21*b+.13*n(st*9.8+b.xy*.67-t*.94);
    }
    void main(){
      float scale=min(view.x,view.y);
      vec2 px=uv*view;
      vec2 p=px/scale;
      vec2 s=(px-sword.xy)/sword.z;
      float side=abs(uv.x-.5)*2.;
      float x=p.x*hand;
      float y=uv.y;
      float wave=level+.035*sin(7.*x+1.93*t+seed)+.018*cos(13.*x-2.71*t)-.085*side*side;
      vec2 flow=vec2(x*4.7+seed,(y-wave)*4.1-.76*t);
      vec3 a=swell(flow);
      float height=(y-wave)*view.y/scale;
      float d=height+.076*a.x+.021*a.z;
      float wet=smoothstep(-.005,.003,d);
      float rim=bell(d*38.);
      float ceiling=exp(-max(0.,d)*7.5);
      vec3 fine=n(vec2(x,d)*113.+a.xy*2.+seed);
      float froth=bell(29.*(d+.042*a.y+.019*fine.x))*smoothstep(-.36,.32,a.z+fine.y+.05);
      if(d<-.08 && (abs(s.x)>.23||s.y<.1||s.y>.98)){gl_FragColor=vec4(0.);return;}
      vec2 near=vec2(x*9.+seed,6./(.59+abs(height)))+a.gb*1.75;
      vec3 cut=swell(near+vec2(t*.5,-t*1.5));
      vec3 ripples=swell(vec2(x*6.5,p.y*8.5)+vec2(seed,t*.23));
      vec2 lens=vec2(.009,.012)*ripples.rg+ceiling*vec2(.056,.068)*cut.gb;
      vec4 behind=texture2D(room,clamp(uv+lens*vec2(scale)/view,0.,1.));
      float safe=smoothstep(.022,.126,abs(s.x)+max(0.,abs(s.y-.55)-.34));
      float refraction=behind.a*(.32+.53*ceiling)*safe*wet;
      vec3 reflected=environment(cut.xy*1.5+vec2(x*.24,y*.46)+a.zx*.3);
      float sun=.5-.29*hand;
      float shaft=(uv.x-sun)/(1.+.88*y)+.029*t+.013*ripples.b;
      vec3 ray=n(vec2(shaft*18.,seed+.28*t));
      float beams=smoothstep(-.35,.73,ray.z+.61*n(vec2(shaft*45.,seed+t*.15)).y+.26*n(vec2(shaft*121.,t*.2)).x);
      float scatter=(.36+.67*beams)*bell((uv.x-sun)*1.98)*exp(-2.1*max(d,0.));
      // Focused rays split along two intersecting wave systems.
      float cell=abs(ripples.r+.42*ripples.g);
      float pool=smoothstep(.42,1.,y)+.43*side;
      float caustic=bell(cell*28.)*smoothstep(-.32,.46,ripples.b+.4*a.x)*pool;
      float glint=bell((cut.r+.6*cut.g-.09)*8.1)*smoothstep(-.32,.22,cut.b+a.z);
      vec3 deep=vec3(.009,.15,.29)*(.71+.52*a.y)+vec3(.13,.53,.79)*scatter;
      vec3 light=vec3(.24,.78,1.)*caustic*.51+vec3(.34,.77,.97)*scatter*beams*.64;
      vec3 skyLight=vec3(.27,.5,.72)*glint+reflected*vec3(.60,.87,1.12)*(.47+glint);
      light+=ceiling*(skyLight*1.13+vec3(.42,.85,1.)*glint*glint*.72);
      light+=vec3(.54,.84,.99)*(rim*.25+bell(212.*d)*.71+froth*(.56+fine.b));
      float veil=(.51+.26*ceiling+.09*side)*(.42+.58*safe);
      vec3 col=(deep*veil+light)*wet+vec3(.66,.91,1.)*(.24*froth+.3*rim*glint);
      col+=behind.rgb*vec3(.63,.86,1.)*refraction*(1.-veil);
      float alpha=wet*veil+refraction*(1.-veil);
      // Fast streams climb around the steel while their back halves pass
      // behind the blade. A second, slower surge sweeps along the walls.
      float pulse=smoothstep(0.,1.57,t-.15)*(1.-smoothstep(9.55,11.93,t));
      float helix=19.*s.y+4.18*t+seed;
      float stream=bell((s.x-.063*sin(helix)-.019*ripples.y)*95.)*(.46+.46*cos(helix));
      stream+=.61*bell((abs(s.x)-.035-.043*ripples.r)*190.);
      float wrap=smoothstep(.16,.3,s.y)*(1.-smoothstep(.78,.88,s.y));
      float eddy=bell((s.y-.854)*16.)*bell(s.x*6.)+.43*bell((s.y-.238)*27.)*bell(s.x*8.);
      col+=vec3(.32,.77,1.06)*pulse*(wrap*(stream+.29*bell(s.x*11.))+eddy);
      float surge=abs(uv.x-.5)-.484+.12*sin(4.66*y+t*1.42+seed)+.049*a.r;
      float backwash=bell((t-9.85)*2.74)*bell((d-.21+.16*abs(uv.x-.5)+.036*a.g)*8.);
      col+=backwash*(.093+.55*glint+.37*caustic)*vec3(.65,1.,1.);
      float sweep=bell(surge*14.)*wet*(.33+.74*ripples.z);
      col+=sweep*(vec3(.34,.64,.85)*(.34+glint)+reflected*.76);
      gl_FragColor=vec4(col,min(.98,alpha+rim*.3+froth*.39+sweep*.22));
    }`;
  const spheres=`
    varying vec4 bead;
    void main(){
      vec2 q=bead.xy;
      float r=length(q);
      if(r>1.)discard;
      float z=sqrt(max(0.,1.-dot(q,q)));
      vec3 normal=vec3(q,z);
      vec3 ray=reflect(vec3(0.,0.,-1.),normal);
      vec3 trans=refract(vec3(0.,0.,-1.),normal,.748);
      vec3 silver=environment(ray.xy*.92+uv-.05*t);
      vec3 through=texture2D(room,clamp(uv+trans.xy*.057,0.,1.)).rgb;
      float edge=pow(r,5.);
      float hotspot=pow(max(0.,dot(ray,vec3(-.532,-.774,.344))),34.);
      float reflection=pow(max(0.,dot(normal,vec3(-.42,-.76,.494))),14.);
      float bow=bell((r-.80)*11.)*max(0.,q.y+.24);
      float annulus=bell((r-.933)*26.);
      vec3 body=mix(through,vec3(.043,.22,.33),.43)*.43+silver*(.34+edge);
      body+=vec3(.36,.74,1.)*(.17*edge+bow*.86+annulus*.69+reflection);
      body+=vec3(.96,.99,1.)*hotspot*1.52;
      float strength=bead.z*(1.-smoothstep(.9,1.,r));
      gl_FragColor=vec4(body*strength,strength*(.29+.7*edge));
    }`;
  const vWater=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const vDrops=`
    attribute vec4 point;
    attribute vec4 shape;
    varying vec2 uv;
    varying vec4 bead;
    uniform vec2 view;
    void main(){
      vec2 q=point.zw;
      bead=vec4(q,shape.z,shape.w);
      q*=shape.xy;
      q.x+=q.y*.16*sin(shape.w);
      uv=(point.xy+q)/view;
      gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;

  // Sample the actual card array at the waterline. The source is refreshed
  // when the player scrolls, including while equipping below the fold.
  function optics(){
    const lake=program(vWater,surface+water),drops=program(vDrops,surface+spheres);
    if(!lake||!drops)throw new Error('Water shader unavailable');
    const vb=buffer();
    const point=gl.getAttribLocation(drops,'point'),shape=gl.getAttribLocation(drops,'shape');
    gl.activeTexture(gl.TEXTURE0);noise();
    for(const unit of [1,2]){
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,texture());
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([34,88,124,255]));
    }
    const uniforms=[lake,drops].map(handle=>{
      gl.useProgram(handle);
      const loc=key=>gl.getUniformLocation(handle,key);
      gl.uniform1i(loc('field'),0);gl.uniform1i(loc('sky'),1);gl.uniform1i(loc('room'),2);
      gl.uniform2f(loc('view'),w,h);
      gl.uniform1f(loc('seed'),seed);gl.uniform1f(loc('hand'),hand);
      return {time:loc('t'),sword:loc('sword'),level:loc('level')};
    });
    const atlas=document.createElement('canvas'),g=atlas.getContext('2d');
    const factor=min(1,1240/max(w,h));
    atlas.width=Math.ceil(w*factor);atlas.height=Math.ceil(h*factor);
    g.setTransform(atlas.width/w,0,0,atlas.height/h,0,0);
    const usable=card=>card.naturalWidth>0&&new URL(card.src,document.baseURI).origin===location.origin;
    let sample,loaded=false;
    function capture(blade){
      if(location.protocol==='file:')return;
      if(!loaded&&usable(img)){
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
        loaded=true;sample=null;
      }
      if(sample&&Math.abs(sample.x-blade.x)+Math.abs(sample.y-blade.y)+Math.abs(sample.height-blade.height)<1.5)return;
      const cards=[...document.querySelectorAll('.weapon-card:not([hidden]) img')];
      cards.sort((a,b)=>a.parentElement.style.zIndex-b.parentElement.style.zIndex);
      g.clearRect(0,0,w,h);
      for(const card of cards){
        if(!usable(card))continue;
        const r=card.getBoundingClientRect();
        const shade=card.parentElement.querySelector('.card-shade');
        g.globalAlpha=1;g.drawImage(card,r.left,r.top,r.width,r.height);
        g.globalAlpha=Number(shade.style.opacity);g.fillStyle='#081325';g.fillRect(r.left,r.top,r.width,r.height);
      }
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
      sample=blade;
    }
    return (t,blade,level,mesh,length)=>{
      capture(blade);
      gl.disable(gl.BLEND);
      gl.useProgram(lake);
      gl.uniform3f(uniforms[0].sword,blade.x,blade.y,blade.height);
      gl.uniform1f(uniforms[0].time,t);gl.uniform1f(uniforms[0].level,level);
      quad(lake);
      passage(t,blade,level);
      swim(t,blade,level);
      if(!length)return;
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(drops);
      gl.uniform1f(uniforms[1].time,t);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      gl.bufferData(gl.ARRAY_BUFFER,mesh.subarray(0,length),gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(point);gl.enableVertexAttribArray(shape);
      gl.vertexAttribPointer(point,4,gl.FLOAT,false,32,0);
      gl.vertexAttribPointer(shape,4,gl.FLOAT,false,32,16);
      gl.drawArrays(gl.TRIANGLES,0,length/8);
      gl.disableVertexAttribArray(point);gl.disableVertexAttribArray(shape);
    };
  }
  // A rolling stroke propagates from the spine into the horizontal flukes.
  // The pectoral fins scull independently as the whale banks towards us.
  const cetacean=`
    void deform(inout vec3 p,inout mat3 R,inout float e){
      float phase=motion.x;
      float along=smoothstep(-.22,.98,-p.z);
      float kick=sin(phase+2.86*p.z);
      float fluke=smoothstep(.62,.82,-p.z);
      float pec=smoothstep(.183,.39,abs(p.x))*(1.-smoothstep(.0,.34,abs(p.z-.25)));
      pec=max(pec,smoothstep(.135,.31,-p.y)*smoothstep(-.17,.04,p.z));
      float lift=along*(.104*along+.093)*kick;
      float rake=along*.34*cos(phase+2.86*p.z)+.44*fluke*kick;
      float fin=pec*(.33*cos(phase*.82+sign(p.x)*.97)-.16);
      vec3 pivot=vec3(sign(p.x)*.142,-.017,.31);
      mat3 flap=roll(sign(p.x)*fin)*pitch(.32*pec*cos(phase*.84));
      p=pivot+flap*(p-pivot);
      p.y+=lift+.016*sin(phase+.47*p.z);
      p.x+=along*.108*cos(phase*.57+1.74*p.z);
      p.z+=.053*along*kick*kick;
      R=pitch(-rake)*yaw(.18*along*cos(phase*.57))*flap;
      if(motes!=0){
        float k=hash(point);
        float u=fract(t*(.24+.16*k)+hash(point.yzx));
        p+=normal.xyz*(.009+.05*k)*u;
        p.y+=u*u*(.11+.091*k);
        p.z-=.45*u*u;
        p.x+=u*.03*sin(5.*u+27.*k);
        e=step(.921,k)*sin(3.1416*u)*(.52+.47*sin(k*657.+t*3.5));
        gl_PointSize=1.+3.2*hash(point.zxy);
      }
    }`;
  const skin=`
    vec3 sparks(){return vec3(.3,.88,1.24)*(.28+.68*light.x);}
    vec4 shade(){
      vec2 rel=pos/view;
      float level=motion.y+.035*sin(7.*pos.x*light.z/min(view.x,view.y)+1.93*t+motion.z)
        +.018*cos(13.*pos.x*light.z/min(view.x,view.y)-2.71*t)-.085*pow(abs(rel.x-.5)*2.,2.);
      float sub=rel.y-level;
      float show=smoothstep(.0,.044,sub)*swordGap(.032,.238,.108);
      if(show<.003)discard;
      vec3 L=normalize(vec3(-.53*light.z,1.,.26));
      vec3 drift=vec3(local.x*.8+.2*local.y,local.z*.91-local.x*.27,local.y);
      vec2 v=vec2(drift.x+drift.z*.24,drift.y+drift.z*.52)*5.+motion.z;
      vec3 a=noiseAt(v+vec2(.41,-.63)*t);
      vec3 b=noiseAt(v*1.79+vec2(-.35,.45)*t+.87*a.yx);
      vec3 c=noiseAt(v*3.2+vec2(.83,-.27)*t+a.zx+b.yx*.73);
      float stripe=a.g+.46*b.r+.21*c.b;
      float net=bell(stripe*16.)+.33*bell(9.*(b.g+.54*c.y))+.25*bell(6.*stripe);
      float sun=sat(.52+.67*dot(N,L));
      float glint=spec(L,18.+54.*(1.-rough))+.52*spec(normalize(vec3(.6,1.,-.4)),27.);
      float shaft=(rel.x-(.5-.29*light.z))/(1.+.88*rel.y)+.029*t;
      float beam=.54+noiseAt(vec2(shaft*18.,motion.z+.28*t)).z;
      float ambience=.17+.24*beam+.12*sun;
      vec3 pigment=pow(albedo,vec3(1.25))*vec3(.66,1.13,1.33);
      vec3 col=vec3(.005,.061,.103)+pigment*(ambience+.94*sun);
      col+=vec3(.45,.91,1.13)*(net*.52*(.28+.88*beam)*(.13+.83*sun)*(.46+albedo.g)+glint*.76);
      col+=vec3(.034,.49,.75)*pow(rim,2.2)*(.46+.34*sun);
      float run=sin(11.*local.z+2.81*t+12.*local.x);
      float flecks=smoothstep(.77,.93,albedo.b)*smoothstep(-.09,.18,local.y)*smoothstep(-.57,.54,run);
      col+=vec3(.31,.92,1.)*flecks*(.85+.51*light.y);
      float mist=sat(.12+.14*sub+light.w-.26*world.z/focus);
      col=mix(col,vec3(.026,.285,.405)+beam*vec3(.064,.125,.19),mist);
      col+=vec3(.029,.167,.21)*exp(-sub*4.);
      return vec4(col,show);
    }`;
  const greatWhale=gl?actor(cetacean,skin)('tide-whale'):null;
  const finBeat=random(2.11,2.49),path=random(-.034,.049),bank=random(-.18,.14);
  const focal=1.38*max(w,h);
  const stereo=hand*random(.24,.37);
  spatial([[0,0],[1.1,stereo*.38],[2.88,-stereo],[3.82,-stereo*.69],[5.58,0],
    [6.74,stereo*.52],[8.75,stereo],[9.76,-stereo*.56],[10.4,stereo*.36],[11.8,0]]);
  function passage(t,b,level){
    const portrait=w<h*.85;
    const u=(t-5.68)/3.97;
    const pulse=Math.exp(-((t-3.78)**2)*2.31)+.76*Math.exp(-((t-9.83)**2)*4.4);
    for(let i=1;i>=0;i--){
      const s=u+.48*i;
      if(s< -1.38||s>1.44)continue;
      const dive=sin(s*2.24+1.);
      const x=w*(.5+hand*(s*(.74+.21*s*s)-.045+.09*i));
      const y=h*((portrait?.60:.544)+path+.045*cos(5.2*s+bank)+.11*s*s+i*(portrait?-.212:.222));
      const z=focal*((portrait?.09:.069)+.076*sin(3.65*s)-.27*s*s-.205*i);
      const scale=min(w*(portrait?.51:.417),h*.54)*(i?.58:1);
      const yaw=hand*(1.17+.53*s+.13*sin(s*3.-.12));
      greatWhale(t,b,[x,y,z,scale],[yaw,.16*sin(4.22*s)-.1,hand*(bank+.23*dive-.34*s),1],
        [t*finBeat+seed+2.4*i,level,seed,s],[i?.15:1,pulse,hand,i?.21:.007],
        (i?.76:.99)*smooth((t-1.99)/1.39)*smooth((10.51-t)/1.52),focal,i===0);
    }
  }
  // Small silver fish are built as tapered rings with forked tails. Two
  // schools peel away from the whale, at different depths in the same pass.
  function shoals(){
    const p=program(`
      precision highp float;
      attribute vec3 shape;
      attribute vec4 flock;
      uniform vec4 view;
      uniform float t,hand,seed,focus;
      varying vec4 shine;
      void main(){
        float wing=flock.w;
        float speed=1.+.14*flock.y;
        float clock=(t-mix(4.2,8.32,wing))*speed;
        float dir=hand*(wing*2.-1.);
        float s=clock*.203+.214*flock.x;
        float yaw=.39*cos(s*6.+wing+seed);
        float flee=exp(-pow(abs(clock-.33+flock.x)*1.24,2.));
        float phase=flock.z*19.7+seed;
        float q=shape.x;
        float fin=sin(t*(13.+3.*flock.z)+q*4.+phase);
        vec3 fish=shape;
        fish.z+=fin*(.07+.18*max(0.,-q));
        float span=min(view.x*.042,view.y*.032)*(.38+.57*flock.z)*(.84+.42*wing);
        vec3 path=vec3((s+.034*sin(t*2.34+phase)*flock.y)*dir,
          .198-.267*wing+.097*sin(s*5.+seed)+.086*flock.y+(.153*flock.y-.065)*flee,
          -.12+.24*wing+.14*flock.x+.069*cos(s*3.4+phase));
        float bank=.36*cos(s*5.+seed)+.13*cos(t*3.1+phase)-2.4*flee*(clock-.33+flock.x)*flock.y;
        vec2 h=vec2(fish.x*cos(yaw)+fish.z*sin(yaw),fish.y);
        h=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*h;
        vec3 world=path*vec3(view.xy,focus)+vec3(dir*h.x,h.y,-fish.x*sin(yaw)+fish.z*cos(yaw))*span;
        gl_Position=vec4(world.xy/view.xy*vec2(2.,-2.),-world.z/focus,1.-world.z/focus);
        float silver=pow(max(0.,sin(t*3.3+phase+.63*fin)),10.);
        shine=vec4(shape, silver*(.58+.41*wing));
      }`,`
      precision highp float;
      varying vec4 shine;
      uniform vec4 view;
      uniform float level,hand,t,seed;
      uniform vec3 blade;
      void main(){
        vec2 pos=gl_FragCoord.xy*view.zw;
        pos.y=1.-pos.y;
        float x=pos.x*view.x*hand/min(view.x,view.y);
        float line=level+.035*sin(7.*x+1.93*t+seed)+.018*cos(13.*x-2.71*t);
        vec2 st=(pos*view.xy-blade.xy)/blade.z;
        float vis=smoothstep(line+.01,line+.11,pos.y)*smoothstep(.035,.086,abs(st.x));
        float belly=smoothstep(-.12,.13,shine.y);
        float streak=exp(-pow(abs(shine.y+.04)*16.,2.));
        vec3 silver=mix(vec3(.008,.056,.119),vec3(.069,.328,.442),belly);
        silver+=vec3(.54,.92,1.)*(.12+shine.w)*(.56*streak+.51*belly);
        gl_FragColor=vec4(silver,1.)*vis*.83;
      }`);
    if(!p)return ()=>{};
    const shell=[];
    const rings=[[-.67,.039],[-.27,.122],[.26,.163],[.61,.117],[.83,.018]];
    function edge([x,r],j){
      const a=tau*j/7;
      return [x,r*sin(a),r*.73*cos(a)];
    }
    for(let k=1;k<rings.length;k++)for(let j=0;j<7;j++){
      const a=edge(rings[k-1],j),b=edge(rings[k-1],j+1);
      const c=edge(rings[k],j),d=edge(rings[k],j+1);
      shell.push(a,b,c,c,b,d);
    }
    for(const side of [-1,1]){
      shell.push([-.64,0,0],[-.97,side*.201,0],[-.86,0,0]);
    }
    shell.push([.23,-.143,0],[-.096,-.256,0],[-.083,-.11,0]);
    const data=[];
    for(let j=0;j<(w<650?49:94);j++){
      const info=[random(-1,1),random(-1,1),random(0,1),j%2];
      for(const v of shell)data.push(...v,...info);
    }
    const count=data.length/7;
    const vbo=buffer(),a=gl.getAttribLocation(p,'shape'),b=gl.getAttribLocation(p,'flock');
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    const uni=k=>gl.getUniformLocation(p,k);
    gl.useProgram(p);
    gl.uniform4f(uni('view'),w,h,1/gl.drawingBufferWidth,1/gl.drawingBufferHeight);
    gl.uniform1f(uni('hand'),hand);gl.uniform1f(uni('seed'),seed);gl.uniform1f(uni('focus'),focal);
    const time=uni('t'),tide=uni('level'),sword=uni('blade');
    return (t,blade,level)=>{
      if(t<1.16||t>11.2)return;
      gl.useProgram(p);
      gl.uniform1f(time,t);gl.uniform1f(tide,level);gl.uniform3f(sword,blade.x,blade.y,blade.height);
      gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
      gl.enableVertexAttribArray(a);gl.enableVertexAttribArray(b);
      gl.vertexAttribPointer(a,3,gl.FLOAT,false,28,0);
      gl.vertexAttribPointer(b,4,gl.FLOAT,false,28,12);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES,0,count);
      gl.disableVertexAttribArray(a);gl.disableVertexAttribArray(b);
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    };
  }
  const swim=gl?shoals():null;
  const drawWater=gl?optics():null;
  function wave(x,t,level){
    const u=x*hand/short;
    return h*(level+.035*sin(7*u+1.93*t+seed)+.018*cos(13*u-2.71*t)-.085*(2*x/w-1)**2);
  }
  const bubbles=Array.from({length:w<650?182:346},(_,i)=>{
    const z=random(.23,1),lane=i%7;
    return {x:random(.015,.985),life:random(3.2,7.4),offset:random(0,9),a:random(0,tau),
      r:short*(i%23===0?random(.017,.039):random(.0019,.011))*z,
      sway:random(.014,.079),z,stream:lane<2,side:lane?-1:1};
  }).sort((a,b)=>a.r-b.r);
  const corners=[-1,-1,1,-1,-1,1,-1,1,1,-1,1,1];
  const mesh=new Float32Array(bubbles.length*48);
  function fallback(t,blade,level){
    ctx.save();
    ctx.beginPath();ctx.moveTo(0,h);
    for(let x=0;x<=w+4;x+=4)ctx.lineTo(x,wave(x,t,level)+2*sin(.13*x+t*3));
    ctx.lineTo(w,h);
    ctx.closePath();
    const g=ctx.createLinearGradient(0,h*level-16,0,h);
    g.addColorStop(0,'#c2f9ffee');g.addColorStop(.084,'#218cc28f');g.addColorStop(1,'#021738c9');
    ctx.fillStyle=g;ctx.fill();ctx.clip();
    for(let i=0;i<27;i++){
      const x=w*(.27+.57*hand)+w*sin(seed+i*1.2+t*.14)*.41;
      const grad=ctx.createLinearGradient(x,0,x,h);
      grad.addColorStop(0,'#b7ffff33');grad.addColorStop(1,'#298de000');
      ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(x,0);
      ctx.lineTo(x+w*.02,0);ctx.lineTo(x+hand*w*.51,h);ctx.lineTo(x+hand*w*.36,h);
      ctx.fill();
    }
    for(const b of bubbles){
      const u=(t+b.offset)%b.life/b.life,x=w*(b.x+b.sway*cos(7*u+b.a)),y=h*(1.05-u*1.24);
      ctx.beginPath();ctx.arc(x,y,b.r,0,tau);
      ctx.strokeStyle='#a5dcfb9a';ctx.lineWidth=.91;ctx.stroke();
      ctx.beginPath();ctx.arc(x-b.r*.26,y-b.r*.36,b.r*.19,0,tau);
      ctx.fillStyle='#e9ffffd0';ctx.fill();
    }
    ctx.restore();
  }
  const dot=document.createElement('canvas');dot.width=dot.height=64;
  const pen=dot.getContext('2d'),g=pen.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fff');g.addColorStop(.14,'#defffff4');g.addColorStop(.43,'#53c1ff81');g.addColorStop(1,'#137ec900');
  pen.fillStyle=g;pen.fillRect(0,0,64,64);
  const spray=Array.from({length:w<650?710:1340},(_,i)=>({
    source:i%4,offset:random(0,8),life:random(.51,1.36),side:Math.random()>.5?-1:1,
    a:random(0,tau),v:random(.1,.98),x:random(0,1),r:random(.3,1.75)
  }));
  function spume(t,blade,level){
    const H=blade.height;
    ctx.globalCompositeOperation='lighter';
    for(const p of spray){
      const u=((t+p.offset)%p.life)/p.life;
      let x,y,power;
      if(p.source===0){
        x=p.x*w+p.side*u*p.v*short*.13;
        y=wave(x,t,level)+short*(-.43*p.v*u+.56*u*u+.029*sin(x*.03+t*4));
        power=.47+p.v*.44;
      }else if(p.source===1){
        const phase=t*4.18+seed+19*(.84-u*.645);
        x=blade.x+H*(sin(phase)*.062+p.side*p.v*.082*u);
        y=blade.y+H*(.84-u*.645)+p.v*H*.053*sin(phase*2);
        power=(.41+.32*cos(phase))*smooth(t/.98);
      }else{
        const wall=p.source===2;
        const dx=p.v*u*(wall?.37*short:.52*H);
        x=wall?(p.side<0?dx:w-dx):blade.x+p.side*dx;
        const start=wall?.81*h:blade.y+H*.851;
        const lift=.55+.38*sin(t*2.9+p.side*seed-u*2.9);
        y=start+(wall?short:H)*(-lift*u*(wall?2.42:.84)*p.x+u*u*(wall?1.39:.6));
        power=(wall?.8:.93)*smooth(t/(wall?2.72:.72));
      }
      if(y<0||x<0||y>h||x>w)continue;
      ctx.globalAlpha=sin(PI*u)*power;
      const r=p.r*(.73+.39*p.v);
      if(p.x>.87)ctx.drawImage(dot,x-r*4,y-r*4,r*8,r*8);
      else{
        ctx.fillStyle='#bceaff';ctx.beginPath();ctx.arc(x,y,r*.71,0,tau);ctx.fill();
      }
    }
    ctx.globalAlpha=.64+.18*sin(4.3*t);
    for(const v of [.234,.853]){
      const x=blade.x,y=blade.y+v*H;
      ctx.drawImage(dot,x-H*.22,y-H*.085,H*.44,H*.17);
      ctx.drawImage(dot,x-H*.38,y-H*.012,H*.76,H*.024);
    }
  }
  return (t,blade)=>{
    const level=1.13-1.013*smooth(t/3.52)+.042*cos(t*2.4+seed)+1.06*smooth((t-9.25)/2.74);
    if(drawWater){
      let count=0;
      for(const b of bubbles){
        const u=(t+b.offset)%b.life/b.life;
        const x=b.stream?blade.x+blade.height*b.side*(.066+.25*u+b.sway*sin(7*u+b.a)):
          w*(b.x+b.sway*cos(7*u+b.a)+.025*sin(16*u+t));
        const y=b.stream?blade.y+blade.height*(.86-u*.98):h*(1.05-u*1.24);
        const k=smooth((y-wave(x,t,level))/(short*.078))*smooth(u*9)*smooth((1-u)*7)*(.48+b.z*.48);
        if(k<.008||x< -b.r||y< -b.r||x>w+b.r||y>h+b.r)continue;
        const r=b.r*(.83+.47*u),eddy=sin(b.a+t*6.3);
        for(let j=0;j<12;j+=2){
          mesh[count++]=x;mesh[count++]=y;
          mesh[count++]=corners[j];mesh[count++]=corners[j+1];
          mesh[count++]=r*(1+.123*eddy);mesh[count++]=r*(.89-.077*eddy);
          mesh[count++]=k;mesh[count++]=b.a+3.7*t;
        }
      }
      drawWater(t,blade,level,mesh,count);
    }else fallback(t,blade,level);
    spume(t,blade,level);
  };
});
