// XV · 개화의 축복. Separate whorls, stamens and free petals in the same depth buffer.
'use strict';
ArmoryNature('bloom',({w,h,ctx,gl,random,smooth,program,noise,buffer,quad,spatial})=>{
  const {min,max,sin,cos,PI,exp,sqrt}=Math,tau=PI*2;
  const unit=min(w,h),small=w<650,seed=random(1,90);
  const skyVertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}
  `;
  const skyFragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float time,seed;
    vec3 n(vec2 p){
      vec2 u=fract(p);
      return texture2D(lattice,(floor(p)+u*u*(3.-2.*u)+.5)/256.).rgb;
    }
    float bell(float x){return exp(-x*x);}
    void main(){
      vec2 a=(uv*view-blade.xy)/blade.z;
      vec2 v=uv-vec2(.835,-.31);
      float ray=v.x/(.77*v.y)+sin(time*.51+v.y)*.018;
      vec3 sun=n(vec2(ray*12.+seed,time*.19));
      vec3 shaft=n(vec2(ray*47.+seed,time*.37));
      vec3 scatter=n(vec2(ray*155.+seed,time*.18));
      vec3 mist=n(uv*6.+vec2(seed,time*.25));
      vec3 fog=n(uv*11.+mist.xy+vec2(.18,-.23)*time);
      float rays=pow(.54*sun.r+.35*shaft.g+.11*scatter.b,3.);
      float beam=bell((ray+.56)*1.56)*exp(-v.y*1.6);
      float front=smoothstep(-.2,1.15,time-length(uv-.5)*1.2);
      float volume=beam*(.13+2.45*rays)*(.67+.41*fog.r);
      float veil=(mist.y*.64+fog.x*.39)*smoothstep(.07,.47,length(uv-.5));
      float inner=bell(a.x*9.)*(1.-smoothstep(.24,.39,abs(a.y)));
      float light=inner*(.32+.5*bell(3.*sin(5.*a.y+1.62*time)));
      vec3 colour=vec3(1.,.69,.34)*(volume+light*.59)+vec3(.45,.208,.142)*veil*.43;
      float alpha=.19*volume+.59*veil;
      gl_FragColor=vec4(colour,alpha)*front;
    }
  `;
  const budVertex=`
    attribute vec2 uv;
    attribute vec4 form;
    attribute vec3 style;
    uniform vec2 view;
    uniform vec4 centre,turn;
    uniform vec3 life;
    varying vec3 normal,world,tone;
    varying vec2 st;
    varying float phase,kind;

    // Petal coordinates run from the narrow claw to a notched, ruffled lip.
    vec3 surface(vec2 q,float open){
      float u=q.x,v=q.y,k=style.z,len=form.y,wid=form.z;
      float angle=form.x+style.x*v;
      vec2 radial=vec2(cos(angle),sin(angle)),side=vec2(-radial.y,radial.x);
      float phi=u*3.14159;
      if(k>0.5){
        float z=v*form.w;
        float section=wid;
        if(k>1.5){
          float lat=(v-.5)*3.14159;
          z=form.w+sin(lat)*wid*1.35;
          section*=cos(lat);
        }
        float radius=len*(.42+.58*v*v)*(.32+.68*open);
        if(k>1.5)radius=len*(.32+.68*open);
        return vec3(radial*radius+section*vec2(cos(phi),sin(phi)),z);
      }
      float f=v*(1.-.091*u*u*v*v-.043*exp(-68.*u*u)*v*v);
      float arc=sin(3.14159*f*.995);
      float width=wid*(.022+sqrt(max(.0,arc))*(.45+.88*f))*(.54+.46*open);
      float crease=u*u*(.084+.042*sin(form.x*7.));
      float bend=mix(1.39,form.w,open)+.06*sin(f*5.+style.y);
      float r=.026+len*(f*cos(bend)+.16*arc*(1.-open));
      float z=len*(f*sin(bend)+.17*arc+crease*f-.075*f*f*f);
      z+=len*(sin(6.*u+f+style.y)*.031*f*f+.012*sin(14.*u+3.*f+form.x)*f);
      r+=.016*len*sin(u*9.+style.y)*f*f*f;
      return vec3(radial*r+side*width*u,z);
    }
    void main(){
      float open=smoothstep(.0,1.,life.x-.14*style.x-.11*form.w);
      vec3 p=surface(uv,open);
      vec3 du=surface(uv+vec2(.002,0.),open)-p;
      vec3 dv=surface(uv+vec2(.0,.002),open)-p;
      vec3 c=cos(turn.xyz),s=sin(turn.xyz);
      mat3 M=mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*
             mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*
             mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);
      vec3 N=cross(dv,du);
      if(style.z>.5)N=-N;
      normal=M*normalize(N+vec3(0.,0.,.000000001));
      vec3 pos=M*p*centre.w;
      world=pos/max(1.,centre.w);
      float depth=1.-pos.z/(max(view.x,view.y)*1.7);
      vec2 ndc=centre.xy/view*2.-1.;
      gl_Position=vec4((ndc*depth+pos.xy*2./view)*vec2(1.,-1.),-(centre.z+pos.z)/max(view.x,view.y),depth);
      phase=style.y;kind=style.z;st=uv;
      tone=vec3(turn.w,open,life.y);
    }
  `;
  const budFragment=`
    precision highp float;
    varying vec3 normal,world,tone;
    varying vec2 st;
    varying float phase,kind;
    uniform sampler2D lattice;
    uniform vec4 centre,shade;
    vec3 n(vec2 p){return texture2D(lattice,(p+.5)/256.).rgb-.5;}
    void main(){
      vec3 N=normalize(normal);
      float front=sign(N.z);
      N*=front;
      vec3 key=normalize(vec3(.67,-.59,.58));
      float a=st.x,v=st.y,point=tone.x;
      vec3 fiber=n(vec2(16.*a+phase,3.*v+phase));
      vec3 grain=n(st*vec2(86.,134.)+phase*47.);
      float fleck=grain.r+fiber.r*.57;
      float veins=pow(abs(sin(a*33.+v*3.+fiber.y*1.95+phase)),10.);
      N=normalize(N+vec3(fiber.xy*.17+grain.xy*.088,0.));
      float diffuse=max(0.,dot(N,key)),amber=max(0.,dot(N,normalize(vec3(.56,-.78,-.43))));
      float sparkle=pow(max(0.,dot(N,normalize(key+vec3(0.,0.,1.)))),22.);
      float fres=pow(1.-abs(N.z),2.);
      vec3 c;
      if(kind<.5){
        vec3 base=mix(vec3(.84,.361,.125),vec3(.44,.017,.075),max(0.,point));
        vec3 end=mix(vec3(1.,.969,.877),vec3(1.,.558,.635),max(0.,point));
        end=mix(end,vec3(1.,.698,.226),max(0.,-point));
        vec3 pigment=mix(base,end,smoothstep(.02,.84,v+.21*fleck+.091*veins));
        float rim=smoothstep(.91,1.,max(abs(a),v));
        float ao=(.26+.74*smoothstep(.06,.78,v))*(.78+.22*tone.y);
        float folds=.95+.053*veins+.076*fleck;
        float hollow=1.-.45*exp(-16.*(v-.42)*(v-.42))*(.69+.31*sin(3.*a+phase));
        float glow=pow(max(.0,1.-diffuse),2.)*(.15+.71*rim);
        c=pigment*folds*(.36+.68*diffuse)*ao*hollow;
        c+=vec3(1.,.364,.19)*glow+.12*veins*vec3(.83,.43,.29)*smoothstep(.63,.93,v);
        c+=pigment*vec3(1.,.618,.417)*amber*.32;
        c+=vec3(1.,.81,.61)*(.052*sparkle+.19*rim*diffuse+.14*fres);
        c+=vec3(1.,.51,.09)*exp(-v*v*18.)*.27;
        c+=vec3(.21,.067,.036)*max(0.,.8-diffuse)*v;
      }else{
        vec3 gold=kind>1.5?vec3(1.,.59,.07):vec3(1.,.831,.38);
        c=gold*(.49+diffuse*.67+.22*fleck)+vec3(1.,.97,.76)*(.49*sparkle+.21*amber);
      }
      c*=tone.z*(.985+.085*world.z);
      // A soft wing shadow opens across the inner petals at take-off.
      vec2 q=(world.xy*centre.w+centre.xy-shade.xy)/max(shade.z,1.);
      float wisp=exp(-5.*(pow(abs(abs(q.x)-.34),2.)+q.y*q.y*1.53));
      c*=1.-vec3(.49,.54,.602)*shade.w*wisp;
      gl_FragColor=vec4(c,1.);
    }
  `;

  function buildMesh(count,loose){
    const vertices=[],indices=[];
    function grid(cols,rows,params){
      const base=vertices.length/9;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const v=j/rows;
        vertices.push(2*i/cols-1,v,...params);
        if(i===cols||j===rows)continue;
        const k=base+j*(cols+1)+i;
        indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
      }
    }
    for(let layer=0;layer<(loose?1:count>6?4:2);layer++){
      const petals=loose?1:count-layer;
      for(let j=0;j<petals;j++){
        const angle=j*tau/petals+layer*.6+random(-.13,.13);
        const len=(.994-.166*layer)*random(.91,1.075);
        const width=len*random(.37,.49)*(count>6?.82:1.);
        grid(15,13,[angle,len,width,random(-.18,.25)+layer*(count>6?.316:.55),random(-.17,.22),random(0,tau),0]);
      }
    }
    if(!loose){
      for(let j=0;j<45;j++){
        const a=j*2.39996,len=sqrt((j+1)/45)*random(.177,.234);
        const z=random(.235,.32)+.105-len*.51;
        grid(4,4,[a,len,.0064,z,0,j,1]);
        grid(6,5,[a,len,random(.013,.024),z,0,j,2]);
      }
    }
    const points=buffer(),elements=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,points);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {points,elements,count:indices.length};
  }

  // The two pairs hinge on the thorax, with a delayed twist in the flexible tips.
  // A fan-shaped parameterisation keeps the veins anchored as each wing bends.
  const wingVertex=`
    precision highp float;
    attribute vec3 point,axis;
    attribute vec2 surface;
    uniform vec2 view;
    uniform vec4 at,pose,flutter;
    varying vec3 local,N,world;
    varying vec2 uv;
    varying float part;
    vec3 wing(float u,float r,float back,float side){
      float v=1.-u;
      float theta=u*6.2831853;
      vec2 a=mix(vec2(.842,-.789),vec2(.696,.018),back);
      vec2 b=mix(vec2(1.064,-.806),vec2(.92,.53),back);
      vec2 c=mix(vec2(1.092,.128),vec2(.488,.847),back);
      vec2 d=mix(vec2(.51,.222),vec2(.056,.55),back);
      vec2 arch=(v*v*v*a+3.*v*v*u*b+3.*v*u*u*c+u*u*u*d);
      float cell=theta*(9.-back*2.);
      float thread=cos(cell);
      arch*=1.-(.008+.014*back)*thread;
      float tail=exp(-pow(abs((u-.714)*30.),2.))*back*flutter.w;
      arch+=vec2(.07,.339)*tail;
      float bend=r*(1.-r);
      vec2 q=r*arch+vec2(.033*bend,-bend*.392*v*v*v);
      float phase=flutter.x-.19*back-.214*r*r-.197*u;
      float stroke=sin(phase)+.163*sin(2.*phase-.42);
      float angle=flutter.y+flutter.z*stroke+.12*back+.176*u*r;
      float rib=.007*thread*r;
      float h=.319*bend+.055*sin(u*3.142)*r+.013*sin(phase*2.+u*17.)*r*r+rib;
      float x=q.x*cos(angle)-h*sin(angle),z=q.x*sin(angle)+h*cos(angle);
      return vec3(side*(.02+x),q.y+mix(-.076,.014,back),z+.039-.012*back);
    }
    void main(){
      vec3 p=point,n=axis;
      uv=surface;
      part=axis.z;
      if(surface.y<=1.){
        float back=-axis.z-1.;
        p=wing(uv.x,uv.y,back,axis.x);
        vec3 tangent=wing(uv.x+.002,uv.y,back,axis.x)-p;
        vec3 span=wing(uv.x,uv.y+.002,back,axis.x)-p;
        n=normalize(cross(span,tangent)*axis.x+vec3(.0,.0,1.e-9));
      }else{
        part=surface.y;
        p.z+=.033*smoothstep(.12,.4,p.y)*sin(flutter.x-.81);
        if(part>2.5)p.x+=.012*sin(flutter.x*.76+p.x)*smoothstep(.26,.56,-p.y);
      }
      vec3 c=cos(pose.xyz),s=sin(pose.xyz);
      mat3 M=mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*
             mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*
             mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);
      local=p;
      N=M*n;
      vec3 pos=M*p*at.w;
      float horizon=max(view.x,view.y);
      float depth=1.-pos.z/(1.7*horizon);
      vec2 ndc=at.xy/view*2.-1.;
      world=vec3((at.xy-.5*view)+pos.xy,pos.z+at.z);
      gl_Position=vec4((ndc*depth+pos.xy*2./view)*vec2(1.,-1.),-(at.z+pos.z)/horizon,depth);
    }
  `;
  const wingFragment=`
    precision highp float;
    uniform sampler2D lattice;
    uniform vec4 pose,accent,at;
    uniform vec3 blade;
    uniform vec2 view;
    varying vec3 local,N,world;
    varying vec2 uv;
    varying float part;
    float bell(float q){return exp(-q*q);}
    float sat(float q){return clamp(q,0.,1.);}
    void main(){
      vec3 v=normalize(vec3(.0,.0,max(view.x,view.y)*1.7)-world);
      vec3 n=normalize(N);
      float dotV=dot(n,v);
      if(dotV<0.)n=-n;
      vec3 sun=normalize(vec3(.57,-.759,.5));
      float diffuse=max(0.,dot(n,sun));
      float trans=max(.0,-dot(n,sun));
      float rim=pow(1.-abs(dotV),2.);
      float spec=pow(max(0.,dot(n,normalize(sun+v))),38.);
      vec3 c;
      if(part<0.){
        float hind=-part-1.,u=uv.x,r=uv.y;
        vec3 dust=texture2D(lattice,vec2(u*1.23,r*.86)+accent.b).rgb-.5;
        vec3 fuzz=texture2D(lattice,vec2(u*.039,r*.027)+accent.b).rgb-.5;
        float closeUp=smoothstep(16.,118.,at.w);
        float grain=(dust.x+.31*fuzz.z)*(.34+.66*closeUp);
        float branches=9.-2.*hind;
        float lane=u*branches+.117*sin(11.*u+5.*r)+.046*fuzz.g;
        float cell=fract(lane);
        float line=abs(cell-.5)*2.;
        float saddle=bell((u-.47)*3.);
        float fork=.51+.13*saddle+.048*sin(lane*4.);
        float divider=1.-smoothstep(.008,.028+.036*(1.-closeUp),abs(r-fork-.057*line*line));
        float thickness=.072+.121*(1.-r)+.093*(1.-smoothstep(.0,.073,abs(r-fork)))+.076*dust.r;
        float blur=(1.-closeUp)*.217;
        float veins=smoothstep(1.-thickness-.032-blur,1.-thickness+.024+blur,line);
        veins*=smoothstep(.0,.271,r);
        float black=smoothstep(.718,.783,r-.089*saddle+.051*line*line+grain*.044);
        black=max(black,1.-smoothstep(.0,.027,min(u,1.-u)+.009*grain));
        black=max(black,veins*(.54+.42*closeUp));
        black=max(black,divider*(.55+.34*closeUp-.23*hind));
        black=max(black,1.-smoothstep(.02,.3,r+.056*fuzz.g));
        vec3 ink=vec3(.106,.054,.043)+vec3(.024,.049,.063)*hind;
        vec3 pigment=mix(vec3(.714,.069,.137),vec3(.996,.488,.067),accent.g);
        vec3 silk=mix(pigment,vec3(1.,.87,.482),sat(.20+.6*saddle+.193*cos(u*27.+3.*r)));
        silk=mix(silk,vec3(1.,.629,.677),accent.r*(.47+.36*hind));
        silk=mix(silk,vec3(1.,.925,.761),accent.b*sat(1.18-.54*u));
        float band=.37+.39*cos(6.45*abs(dotV)+2.*u-1.);
        float iridescence=band*sat(.21+hind*.37+sin(u*21.+r*5.)*.22);
        vec3 opal=mix(vec3(.086,.368,.409),vec3(.34,.87,.793),smoothstep(.35,.85,r));
        silk=mix(silk,opal,iridescence);
        float edge=1.-smoothstep(.0,.021,1.-r+.012*grain);
        float dots=bell((r-.841-.07*saddle)*31.)*bell((cell-.5)*5.);
        dots+=.76*bell((r-.956)*62.)*bell((cell-.5)*5.);
        float ocellus=length(vec2((u-.752)*1.36,r-.712)+.012*fuzz.xy);
        float scales=.912+.24*grain+.032*closeUp*sin((lane+sin(r*4.31)*.37)*26.);
        vec3 wing=mix(silk,ink,black);
        wing=mix(wing,vec3(.058,.028,.067),hind*(1.-smoothstep(.101,.121,ocellus)));
        wing+=hind*(vec3(.999,.59,.23)*bell((ocellus-.098)*128.)+vec3(.23,.76,.991)*bell(ocellus*26.));
        wing+=vec3(1.,.922,.706)*(dots+.42*edge);
        c=wing*scales*(.641+.57*diffuse+.37*trans);
        c+=vec3(.277,.477,.501)*iridescence*black*sat(.17+rim+spec*.58);
        c+=vec3(1.,.774,.44)*(.176*spec+.19*rim+.31*edge+(.16+.46*trans)*accent.w)*(1.-black*.89);
        c+=vec3(.37,.19,.117)*pow(max(.0,dust.g*2.),9.)*(.41+spec+rim);
      }else{
        float stripes=.51+.48*sin(93.*local.y);
        c=mix(vec3(.078,.024,.028),vec3(.472,.23,.067),sat(.11+.65*diffuse+.211*stripes));
        c+=vec3(1.,.84,.47)*(.38*rim+.46*spec);
        if(part>2.5)c=mix(c,vec3(.108,.057,.042),.58);
        if(part>3.5)c=vec3(.042,.037,.026)+vec3(.95,.93,.82)*(spec+.24*rim);
      }
      vec2 mark=(world.xy+view*.5-blade.xy)/blade.z;
      float protect=1.-smoothstep(.024,.05,abs(mark.x)+max(0.,abs(mark.y-.45)-.41));
      float a=pose.w*(1.-.92*protect);
      if(a<.01)discard;
      gl_FragColor=vec4(c*a,a);
    }
  `;
  function butterflyMesh(close){
    const vertices=[],indices=[];
    function sheet(cols,rows,sample){
      const base=vertices.length/8;
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        sample(i/cols,j/rows);
        if(i===cols||j===rows)continue;
        const k=base+j*(cols+1)+i;
        indices.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
      }
    }
    for(const side of [-1,1])for(const hind of [1,0]){
      sheet(close?63:23,close?9:5,(u,r)=>vertices.push(0,0,0,side,0,-1-hind,u,.009+.991*r));
    }
    // Ellipsoids for thorax, segmented abdomen, head and compound eyes.
    function body(x,y,z,a,b,c,part=2){
      sheet(close?12:6,close?9:4,(u,r)=>{
        const phi=(r-.5)*PI,C=cos(phi),nx=cos(u*tau)*C,ny=sin(phi),nz=sin(u*tau)*C;
        vertices.push(x+nx*a,y+ny*b,z+nz*c,nx/a,ny/b,nz/c,0,part);
      });
    }
    body(0,-.02,.044,.057,.113,.061);
    body(0,.219,.035,.04,.204,.038);
    body(0,-.146,.027,.046,.051,.046);
    for(const sign of [-1,1]){
      body(sign*.039,-.156,.041,.022,.033,.023,4);
      const tip=sign*.241;
      sheet(5,close?15:7,(u,r)=>{
        const x=cos(tau*u),z=sin(tau*u),radius=.0046+.009*smooth((r-.853)/.13);
        vertices.push(tip*(.119+.881*r*r)+.039*sign*sin(r*4.19)+x*radius,
          -.159-.422*r,.016+.107*sin(PI*r)+radius*z,x,0,z,0,3);
      });
      if(!close)continue;
      for(let i=0;i<3;i++)sheet(4,6,(u,r)=>{
        const x=cos(u*tau),z=sin(u*tau);
        vertices.push(sign*(.027+.132*r+.026*sin(r*4.1))+.005*x,
          -.079+.062*i+(i-1)*r*.129,.037-.168*r+.046*sin(PI*r)+.005*z,x,0,z,0,3);
      });
    }
    const points=buffer(),elements=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,points);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {points,elements,count:indices.length};
  }
  function butterflies(){
    const shader=program(wingVertex,wingFragment);
    if(!shader)return ()=>{};
    const attr=['point','axis','surface'].map(k=>gl.getAttribLocation(shader,k));
    const u=Object.fromEntries(['view','at','pose','flutter','blade','accent'].map(k=>[k,gl.getUniformLocation(shader,k)]));
    gl.useProgram(shader);
    gl.uniform2f(u.view,w,h);
    const meshes=[butterflyMesh(false),butterflyMesh(true)];
    return (blade,flights)=>{
      gl.useProgram(shader);
      gl.uniform3f(u.blade,blade.x,blade.y,blade.height);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      for(const a of attr)gl.enableVertexAttribArray(a);
      for(const [i,m] of meshes.entries()){
        gl.bindBuffer(gl.ARRAY_BUFFER,m.points);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.elements);
        gl.vertexAttribPointer(attr[0],3,gl.FLOAT,false,32,0);
        gl.vertexAttribPointer(attr[1],3,gl.FLOAT,false,32,12);
        gl.vertexAttribPointer(attr[2],2,gl.FLOAT,false,32,24);
        for(const f of flights){
          if(f.detail!==i)continue;
          gl.uniform4f(u.at,f.x,f.y,f.z,f.r);
          gl.uniform4f(u.pose,f.tilt,f.bank,f.heading,f.fade);
          gl.uniform4f(u.flutter,f.beat,f.fold,f.span,f.tail);
          gl.uniform4f(u.accent,f.rose,f.gold,f.ivory,f.lit);
          gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
        }
      }
      for(const a of attr)gl.disableVertexAttribArray(a);
      gl.disable(gl.BLEND);
    };
  }
  // A small stem, clasping sepals and folded, backlit leaflets grow with a
  // flower. Bases follow the helix, tips meet the actual bud in scene space.
  const stemsVS=`
    precision highp float;
    attribute vec4 shape,sprout;
    uniform vec2 view;
    uniform vec4 root,bud,clock;
    varying vec3 N;
    varying vec4 st;
    vec3 curve(float u){
      vec3 p=mix(root.xyz,bud.xyz,u);
      float arc=sin(u*3.14159265);
      float bend=clock.w*(.073+.86*abs(bud.x-root.x)/view.x);
      float turn=clock.z+.54*sin(clock.x*.8+clock.z);
      p.x+=bend*arc*(.17*cos(turn+u*6.)+.073*sin(turn*1.6+u*10.));
      p.y+=arc*bend*(.47+.263*sin(u*6.3+turn)+.137*cos(u*3.14));
      p.z+=arc*bend*(.33*sin(4.*u+turn)-.2);
      return p;
    }
    void main(){
      float u=shape.x,v=shape.y,k=shape.z,a=shape.w;
      vec3 p=curve(u);
      vec3 T=normalize(curve(u+.003)-curve(u-.003)+vec3(.00001));
      vec3 R=normalize(cross(T,vec3(0.,0.,1.))+.00001);
      vec3 D=cross(R,T);
      st=vec4(k,u,v,a);
      if(k<.5){
        N=R*cos(v)+D*sin(v);
        p+=N*root.w*(.15+.85*smoothstep(.0,.27,u))*(1.-.53*u)*(.96+.097*sin(34.*u+clock.z));
      }else{
        float x=sprout.x,len=sprout.y,offset=sprout.z,key=sprout.w;
        float open=smoothstep(.08,.97,clock.x-u*.98);
        float bend=.3*sin(3.*clock.x+key)+.15*cos(clock.x*1.8+offset);
        float turn=a+.193*bend;
        vec3 L=normalize(T*cos(turn)+R*sin(turn)+D*(offset+.1*bend));
        vec3 W=normalize(cross(L,D));
        vec3 H=normalize(cross(W,L));
        float ang=key+.18*bend+.41*x;
        vec3 B=W*cos(ang)+H*sin(ang);
        vec3 G=normalize(cross(B,L));
        float lip=sin(3.14159*x);
        float width=lip*(.342-.138*x)*(.74+.26*open);
        float roll=.88-.5*open;
        float height=.28*bend*lip+.4*abs(v)*width+.149*x*x;
        p+=len*bud.w*open*(L*x+B*v*width+G*height);
        N=normalize(G-B*roll*v-L*(.28*bend*3.14159*cos(3.14159*x)+.298*x));
        st=vec4(k,x,v,key);
      }
      gl_Position=vec4(p.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-p.z/max(view.x,view.y),1.);
    }
  `;
  const stemsFS=`
    precision highp float;
    varying vec3 N;
    varying vec4 st;
    uniform vec4 clock;
    uniform sampler2D lattice;
    void main(){
      vec3 normal=normalize(N);
      float k=st.x,x=st.y,y=st.z,h=st.w;
      vec3 fuzz=texture2D(lattice,(vec2(x*12.,y*17.)+h)/256.).rgb-.5;
      vec3 speck=texture2D(lattice,vec2(x*.37,y*.19)+h).rgb-.5;
      float vein=0.,edge=0.;
      if(k>.5){
        float line=abs(fract(x*8.13-.64*abs(y)+.133*sin(x*9.4)+.51)-.5);
        float rib=1.-smoothstep(.0,.068,line);
        vein=max(.59*rib*(1.-abs(y)),1.-smoothstep(.011,.068,abs(y)));
        edge=smoothstep(.87,.99,abs(y));
        normal=normalize(normal+vec3(.15*fuzz.xy+.13*speck.xy,0.));
        if(normal.z<0.)normal=-normal;
      }
      vec3 light=normalize(vec3(.71,-.48,.32));
      float cosL=dot(light,normal);
      float d=max(.0,cosL)+.691*max(.0,-cosL);
      float gloss=pow(max(0.,dot(normal,normalize(light+vec3(0.,0.,1.)))),23.);
      float rim=pow(1.-abs(normal.z),2.);
      vec3 leaf=mix(vec3(.102,.209,.062),vec3(.52,.58,.19),.51+.375*sin(h)+.15*fuzz.x);
      leaf+=vec3(.47,.349,.096)*(vein+.29*edge);
      leaf*=.61+.44*x+.17*speck.r;
      vec3 stem=mix(vec3(.237,.132,.041),vec3(.274,.343,.061),.42+.51*cos(y*4.+.8));
      vec3 c=mix(stem,leaf,k)*(.38+.94*d);
      c+=vec3(.925,.759,.263)*(.56*gloss+.318*rim+.29*edge);
      c+=vec3(.83,.646,.23)*(exp(-26.*abs(x-.49*clock.x))+exp(-6.*x))*(1.-.81*k);
      float cover=clock.y*mix(smoothstep(.0,.22,x),1.,k);
      if(cover<.008)discard;
      gl_FragColor=vec4(c*cover,cover);
    }
  `;
  function garden(){
    const p=program(stemsVS,stemsFS);
    if(!p)return ()=>{};
    const data=[],index=[];
    function grid(m,n,at){
      const base=data.length/8;
      for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
        at(i/m,j/n);
        if(i===m||j===n)continue;
        const k=base+i*(n+1)+j;
        index.push(k,k+1,k+n+1,k+1,k+n+1,k+n+2);
      }
    }
    grid(62,9,(u,v)=>data.push(u,tau*v,0,.35,0,0,0,0));
    for(let j=0;j<7;j++){
      const u=.22+j*.108,side=j%2===0?-1:1,theta=side*random(.86,1.61);
      const len=random(.42,.953),tilt=random(-.43,.27),turn=random(-.89,.92);
      grid(16,6,(x,v)=>data.push(u,2*v-1,1,theta,x,len,tilt,turn));
    }
    const a=['shape','sprout'].map(k=>gl.getAttribLocation(p,k)),size=index.length;
    const u=Object.fromEntries(['view','root','bud','clock'].map(k=>[k,gl.getUniformLocation(p,k)]));
    const stem=buffer(),order=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,stem);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW);
    gl.useProgram(p);gl.uniform2f(u.view,w,h);
    return (t,blade,list)=>{
      gl.useProgram(p);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER,stem);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,order);
      a.forEach((loc,i)=>{
        gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,32,i*16);
      });
      for(const f of list){
        if(f.type===2||f.r<.7||f.stalk.r<.072*unit)continue;
        const s=f.stalk,age=t-s.start;
        const x=blade.x+s.side*blade.height*.016,y=blade.y+blade.height*s.centre;
        const r=f.r/s.r;
        gl.uniform4f(u.root,x,y,-.14*unit,.028*f.r);
        gl.uniform4f(u.bud,f.x,f.y,f.z-f.r*.098,f.r);
        gl.uniform4f(u.clock,age,smooth(r/.63),s.phase,unit*min(1.,age/2.6));
        gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,0);
      }
      for(const loc of a)gl.disableVertexAttribArray(loc);
      gl.disable(gl.BLEND);
    };
  }
  function renderer(){
    const sky=program(skyVertex,skyFragment),bud=program(budVertex,budFragment);
    if(!sky||!bud)throw Error('Bloom shader compilation failed');
    const uniforms=(handle,keys)=>Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(handle,k)]));
    const a=uniforms(sky,['view','blade','time','seed']),b=uniforms(bud,['view','centre','turn','life','shade']);
    const attributes=['uv','form','style'].map(k=>gl.getAttribLocation(bud,k));
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.useProgram(sky);gl.uniform2f(a.view,w,h);gl.uniform1f(a.seed,seed);
    gl.useProgram(bud);gl.uniform2f(b.view,w,h);
    const models=[buildMesh(5,false),buildMesh(6,false),buildMesh(1,true),buildMesh(10,false)];
    const dance=butterflies(),vines=garden();
    return (t,blade,list,flights)=>{
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      gl.uniform3f(a.blade,blade.x,blade.y+.52*blade.height,blade.height);
      gl.uniform1f(a.time,t);
      quad(sky);
      gl.enable(gl.DEPTH_TEST);
      vines(t,blade,list);
      gl.useProgram(bud);
      for(const attr of attributes)gl.enableVertexAttribArray(attr);
      for(let i=0;i<models.length;i++){
        const model=models[i];
        gl.bindBuffer(gl.ARRAY_BUFFER,model.points);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,model.elements);
        gl.vertexAttribPointer(attributes[0],2,gl.FLOAT,false,36,0);
        gl.vertexAttribPointer(attributes[1],4,gl.FLOAT,false,36,8);
        gl.vertexAttribPointer(attributes[2],3,gl.FLOAT,false,36,24);
        for(const f of list){
          if(f.type!==i||f.r<.3)continue;
          const pollinator=f.type===3&&flights.find(a=>a.detail===1&&Math.hypot(a.x-f.x,a.y-f.y)<f.r&&a.z-f.z<.253*unit);
          if(pollinator){
            const a=pollinator,height=max(0,a.z-f.z-f.r*.46);
            gl.uniform4f(b.shade,a.x-.26*height,a.y+.19*height,a.r*(.91-.38*sin(a.beat)*a.span),a.fade*(1.-smooth(height/(.155*unit))));
          }else gl.uniform4f(b.shade,0,0,1,0);
          gl.uniform4f(b.centre,f.x,f.y,f.z,f.r);
          gl.uniform4f(b.turn,f.rx,f.ry,f.rz,f.pink);
          gl.uniform3f(b.life,f.open,f.light,0);
          gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_SHORT,0);
        }
      }
      for(const attr of attributes)gl.disableVertexAttribArray(attr);
      dance(blade,flights);
      gl.disable(gl.DEPTH_TEST);
    };
  }

  // Each gust begins at a point on the helix wound around the actual blade.
  // Large flowers emerge in staggered pairs, then shed individual petals.
  const blooms=[],petals=[];
  for(const side of [-1,1]){
    const step=small?2:3;
    const order=Array.from({length:step},(_,i)=>i);
    for(let j=step-1;j>0;j--){
      const k=Math.floor(random(0,j+1));[order[j],order[k]]=[order[k],order[j]];
    }
    for(let i=0;i<step*3;i++){
      const lane=order[i%step],near=small?i%2===0:i%3===0;
      const y=(lane+random(.33,.67))/step;
      const z=near?random(.11,.23):random(-.08,.09);
      const r=(near?random(.092,.135):random(.029,.067))*unit;
      const f={
        start:.16+(i/step)*3.47+random(-.13,.21),life:random(4.48,5.78),side,
        type:i%2,x:side*(small?random(.253,.384):random(.205,.388)),y,z,r,centre:random(.27,.83),
        pink:random(0,.31)+(Math.random()<.48?.61:0),
        rx:random(-.65,.56),ry:random(-.68,.64),rz:random(0,tau),
        speed:random(-.35,.35),phase:random(0,tau)
      };
      blooms.push(f);
    }
  }
  for(let i=0;i<(small?125:206);i++){
    const parent=i%3===0?blooms[Math.floor(random(0,blooms.length))]:null;
    const near=i%(small?6:9)===0;
    petals.push({
      start:parent?parent.start+random(2.08,3.64):random(.19,9.9),
      parent,life:random(2.69,5.53),side:parent?parent.side:i%2?1:-1,
      radius:random(.28,.72),height:random(-.71,.1),centre:random(.25,.89),
      z:near?random(.32,.45):random(-.22,.18),r:unit*(near?random(.04,.089):random(.011,small?.047:.036)),
      spin:random(-2.85,2.85),phase:random(0,tau),pink:random(-.79,.91)
    });
  }
  const pollen=Array.from({length:small?614:1130},(_,i)=>({
    phase:random(0,tau),lift:random(.3,1.01),side:i%2?1:-1,offset:random(0,8),
    life:random(2.72,5.32),start:random(.0,1.28),reach:random(.025,.79),
    r:i%29===0?random(2,5.3):random(.29,1.45),light:random(.21,1)
  }));
  const motes=Array.from({length:small?87:128},()=>({
    offset:random(0,1),phase:random(0,tau),lift:random(-1,1),size:random(.35,1.54)
  }));
  const bokeh=document.createElement('canvas');
  bokeh.width=bokeh.height=80;
  const pen=bokeh.getContext('2d'),flare=pen.createRadialGradient(40,40,0,40,40,40);
  flare.addColorStop(0,'#fffbe4');flare.addColorStop(.095,'#ffed9eac');
  flare.addColorStop(.27,'#ffb03e5c');flare.addColorStop(1,'#f9922300');
  pen.fillStyle=flare;pen.fillRect(0,0,80,80);
  function glow(x,y,r,a){
    ctx.globalAlpha=min(1,max(0,a));ctx.drawImage(bokeh,x-r,y-r,2*r,2*r);
  }
  function pose(f,age,b){
    const lift=smooth(age/2.38),life=age/f.life;
    const offset=f.phase+age*.98;
    const bend=sin(age*1.69+f.phase);
    const x=b.x+f.x*w*lift+f.side*(b.height*.043*(1-lift)+unit*(.024*bend+.104*life*life));
    const y=(b.y+b.height*f.centre)*(1-lift)+h*f.y*lift-.082*unit*life+unit*.054*cos(offset)*sin(life*PI);
    return {x,y};
  }
  function scene(t,b){
    const list=[];
    for(const f of blooms){
      const age=t-f.start;
      if(age<0||age>f.life)continue;
      const {x,y}=pose(f,age,b);
      const open=smooth((age-.47)/1.97),life=age/f.life;
      const r=f.r*(.18+.82*smooth(age/1.81))*smooth(age/.46)*(1-smooth((life-.81)/.19));
      list.push({type:f.type,stalk:f,x,y,z:f.z*unit,r,pink:f.pink,
        rx:f.rx+.46*sin(f.phase+age*.77)+.88*(1-open),
        ry:f.ry+.21*cos(age+f.phase)+f.side*.51*(1-open),
        rz:f.rz+age*f.speed,light:.84+.15*open+.09*sin(f.phase+t),
        open:1.15*open});
    }
    for(const p of petals){
      const age=t-p.start;
      if(age<0||age>p.life)continue;
      const u=age/p.life,release=smooth(u/.78);
      const source=p.parent?pose(p.parent,p.start-p.parent.start,b):{x:b.x+p.side*.038*b.height,y:b.y+p.centre*b.height};
      const whirl=age*2+p.phase;
      const x=source.x+p.side*w*p.radius*(p.parent?.48:.99)*release+
        unit*(.073*sin(whirl)+.072*sin(t*.9+seed))*sin(PI*u);
      const y=source.y+h*(p.height*u+.29*u*u)+unit*.12*(cos(whirl*.78)+.8*sin(u*PI))*sin(PI*u);
      list.push({type:2,x,y,z:(p.z+.081*sin(whirl))*unit,
        r:p.r*smooth(u/.18)*smooth((1-u)/.19),pink:p.pink,
        rx:whirl,ry:p.phase+sin(age*2.38)*.84,rz:p.phase+age*p.spin,
        light:.81+.17*sin(whirl)+.28*p.z,open:1.15});
    }
    return list;
  }
  function fallback(t,b,list){
    ctx.save();
    const wash=ctx.createRadialGradient(.77*w,-.17*h,0,.77*w,-.17*h,.98*h);
    wash.addColorStop(0,'#ffe2a4af');wash.addColorStop(.42,'#ce813554');wash.addColorStop(1,'#6135150c');
    ctx.globalAlpha=smooth(t);ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
    for(const f of list.sort((a,b)=>a.z-b.z)){
      if(f.r<.5)continue;
      ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.rz);
      ctx.scale(f.r*(.14+.86*Math.abs(cos(f.ry))),f.r*(.14+.86*Math.abs(cos(f.rx))));
      const n=f.type===2?1:5+f.type;
      for(let j=0;j<(n===1?1:2*n);j++){
        ctx.rotate(2.4);
        ctx.save();ctx.scale(.34+.66*f.open,(j<n?1:.74)*(.05+.95*f.open));
        const g=ctx.createLinearGradient(-.18,.02,.17,.95);
        g.addColorStop(0,'#6b2c0f');g.addColorStop(.44,f.pink>.47?'#d85172':'#e8ac86');
        g.addColorStop(.84,f.pink>.47?'#fa99b1':'#fff3d6');g.addColorStop(1,'#fff1da');
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,0);
        ctx.bezierCurveTo(.21,.14,.69,.98,.0,.92);
        ctx.bezierCurveTo(-.62,1.02,-.27,.15,0,0);ctx.fill();ctx.restore();
      }
      if(n>1){
        ctx.fillStyle='#ffcb58';
        for(let j=0;j<32;j++){
          const r=.18*sqrt(j/32);
          ctx.beginPath();ctx.arc(r*cos(2.4*j),r*sin(2.4*j),.021,0,tau);ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }
  // A curved train of pollen follows each gust from the blade. The grains
  // spiral around its centreline and spread out as the gust loses pressure.
  function stream(f,age,b){
    const {x,y}=pose(f,age,b);
    const energy=smooth(age/.92)*smooth((f.life-age)/1.27);
    const x0=b.x+f.side*.034*b.height,y0=b.y+b.height*f.centre;
    const life=age/f.life,reach=min(1,age/1.95);
    const sw=sin(f.phase+age*.93),bend=.145*unit*reach;
    const arc=(u,drift)=>{
      const a=PI*u,spread=sin(a);
      const turn=.46*sin(a*2+f.phase+age*.81)+.09*sin(4*a+age*1.21);
      return [x0+u*(x-x0)+f.side*bend*spread*(turn+.52+drift),
              y0+u*(y-y0)+bend*spread*(.56*sw-.92+.65*turn+drift)];
    };
    ctx.lineCap='round';
    for(let k=0;k<2;k++){
      ctx.beginPath();
      for(let j=0;j<=54;j++){
        const v=j/54;
        const [px,py]=arc(v,.13*sin(v*14+age*3+PI*k));
        ctx.lineTo(px,py);
      }
      ctx.globalAlpha=energy*.055;ctx.lineWidth=unit*.012;
      ctx.strokeStyle='#ffb14b';ctx.stroke();
      ctx.globalAlpha=energy*.24;ctx.lineWidth=.63;
      ctx.strokeStyle='#ffdb83';ctx.stroke();
    }
    for(const m of motes){
      const u=(m.offset+age*.5)%1;
      const spread=unit*(.008+.051*u*u+.022*life)*m.lift;
      const phase=m.phase+u*12+age;
      const [px,py]=arc(u,.14*sin(phase)+.13*sin(14*u+age*3));
      const ax=px+spread*cos(phase),ay=py+spread*sin(phase);
      const power=energy*(.28+.72*sin(phase)**2)*sin(u*PI)**.46;
      if(m.size>1.28)glow(ax,ay,m.size*6.9,power*.76);
      ctx.globalAlpha=power;ctx.fillStyle='#ffdfa3';
      ctx.fillRect(ax,ay,m.size,m.size);
    }
  }
  function shine(t,b,list){
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const f of blooms){
      const age=t-f.start;
      if(age>0&&age<f.life&&(f.type===0||f.r>.086*unit))stream(f,age,b);
    }
    for(const p of pollen){
      const v=((t+p.offset)%p.life)/p.life,age=t-p.start;
      const radius=v*p.reach;
      const phase=p.phase+v*4.3+seed;
      const x=b.x+w*radius*p.side+sin(phase+2.2*v)*unit*(.064+.047*v);
      const y=b.y+b.height*(.19+.68*(.5+.5*sin(p.phase)))+h*v*(.66-p.lift)+unit*.075*sin(phase);
      const alpha=smooth(age-radius*2)*sin(v*PI)*(.42+.56*sin(phase+t)**2)*p.light;
      if(alpha<.028||x<0||y<0||x>w||y>h)continue;
      if(p.r>1.06)glow(x,y,p.r*6.8,alpha*.62);
      ctx.fillStyle='#ffe5a9';ctx.globalAlpha=alpha;ctx.beginPath();ctx.arc(x,y,p.r*.53,0,tau);ctx.fill();
    }
    for(const f of list)if(f.type!==2&&f.r>3)glow(f.x,f.y,f.r*1.67,.14+.42*(1-f.open*.75));
    const u=.5+.49*cos(t*2.4);
    glow(b.x,b.y+b.height*.202,b.height*.145,.52+.21*u);
    glow(b.x,b.y+b.height*.86,b.height*.16,.629-.32*u);
    for(let i=0;i<12;i++){
      const f=(i/12+t*.154)%1;
      const x=b.x+.043*b.height*sin(25*f);
      glow(x,b.y+b.height*(.846-f*.671),b.height*.062,sin(f*PI)*(.32+.21*sin(5*t+i)));
    }
    ctx.restore();
  }
  // Two successive flowers support the lead swallowtail. While it rests,
  // its feet follow the stamen cluster in 3D, including the flower's tilt.
  const drift=Math.random()<.5?-1:1;
  const tall=h>w*1.25;
  const hosts=[];
  function host(side,start,life,x,y,colour){
    const f={start,life,side,type:3,x:x*side,y,z:.126,r:unit*random(.136,.166),centre:random(.32,.76),
      pink:colour,rx:random(.17,.44),ry:side*random(.06,.32),rz:random(0,tau),speed:side*.154,phase:random(0,tau)};
    hosts.push(f);blooms.push(f);
  }
  host(drift,.11,5.91,.257,.719,.956);
  host(-drift,1.19,6.4,.272,.588,.168);
  host(drift,4.19,6.89,.196,.569,.675);
  host(-drift,6.63,5.55,.219,.779,.864);
  spatial([[0,0],[.74,drift*.21],[1.43,-drift*.23],[2.4,drift*.08],[3.56,drift*.35],
    [4.05,drift*.23],[5.31,drift*.31],[5.92,-drift*.26],[6.92,drift*.19],[7.65,drift*.259],
    [8.65,-drift*.16],[9.87,drift*.24],[11.7,0]]);
  const flightData=Array.from({length:small?16:26},(_,i)=>{
    const source=i===0?0:i===1?1:i===2?3:i%4;
    const anchor=hosts[source];
    const start=i===0?4.05:i===1?5.73:i===2?8.7:source===0?random(4.08,4.88):source===1?random(5.23,6.6):source===2?random(7.72,9.07):random(9.32,10.32);
    return {
      anchor,start,i,side:anchor.side,phase:random(0,tau),linger:random(.88,1.29),
      rate:i<3?random(2.22,2.73):random(3.56,5.37),tail:i===0?1:random(.05,1.1),
      span:random(.47,.76),size:i===0?.151:i<3?.104:random(.019,.061),
      gold:i===0?.804:random(.06,.95),ivory:i===0?.031:i===1?.72:random(.0,.7),
      rose:i===0?.19:i===2?.84:random(.04,.92),aim:random(.131,.456),
      crest:random(-.16,.29),life:random(2.33,4.),reach:random(.062,.246)
    };
  });
  function perch(f,time,b){
    const age=max(0,time-f.start),a=pose(f,age,b);
    const roll=f.rz+age*f.speed,rx=f.rx+.46*sin(f.phase+age*.77),ry=f.ry+.21*cos(age+f.phase);
    const length=f.r*.49;
    const x=sin(ry)*cos(rx),y=-sin(rx);
    return {x:a.x+length*(x*cos(roll)-y*sin(roll)),y:a.y+length*(x*sin(roll)+y*cos(roll)),
      z:unit*f.z+length*cos(ry)*cos(rx),lean:roll};
  }
  function flight(t,b,solo=false){
    const flights=[];
    const left=perch(hosts[0],min(t,4.05),b);
    const right=perch(hosts[2],max(6.95,min(t,8.55)),b);
    for(const f of flightData){
      if(solo&&f.i>0)break;
      const {i,anchor,phase,side:s}=f;
      const age=t-f.start;
      const atRest=i<3;
      if(age<(atRest?-f.linger:-.072)||(i!==0&&age>f.life))continue;
      const release=smooth((age+.041)/.47);
      const hold=i===0?smooth((t-6.34)/.61)*smooth((8.61-t)/.32):0;
      const fly=release*(1-hold);
      const u=max(0,min(1,age/f.life)),arc=sin(u*PI);
      const base=i===0?left:perch(anchor,min(t,f.start),b);
      let x=base.x,y=base.y,z=base.z+unit*.02;
      let heading=-s*.39,bank=-.42*s,tilt=-.245,near=0;
      let fade=smooth((age+(atRest?f.linger:.067))/(atRest?.53:.32));
      const t0=phase+t*3.4;
      const beat=phase+age*tau*f.rate+.691*sin(t0*.76)+.33*sin(t*4.);
      const fold=(1.-fly)*(.871+.159*sin(2.19*t+phase))+fly*(.35+.081*cos(t0));
      const span=f.span*fly*(.79+.19*cos(t0*.69))+(1.-fly)*.129;
      if(i===0){
        // Updraft from the first flower, a glide close to the lens, a second
        // perch, then a final brisk ascent through the sunbeams.
        const k=smooth(age/2.9),wind=sin(PI*k);
        const gust=smooth((t-8.55)/2.83);
        const touch=smooth(age/.97)*(1.-smooth((t-5.97)/.98));
        near=.92*exp(-(((t-5.46)/.793)**2))+.78*exp(-(((t-9.73)/.64)**2));
        const targetX=.5+s*(.255+.059*cos(t*2.48+phase)+.023*sin(t*1.38));
        const targetY=(tall?.414:.386)+.069*cos(t*3.36+phase);
        const perchX=left.x*(1.-k)+right.x*k,perchY=left.y*(1.-k)+right.y*k;
        x=perchX*(1.-touch)+w*targetX*touch;
        y=perchY*(1.-touch)+h*targetY*touch-unit*.109*wind;
        z=left.z*(1.-k)+right.z*k+unit*(.025+.314*near);
        x+=s*w*(.079*gust-.103*sin(t*3.54)*sin(PI*gust));
        y-=h*.819*gust;
        tilt=-.253-.212*fly+.234*sin(t*3.11+phase)*fly;
        heading=s*(-.39+.721*sin(t*3.1+phase)*fly+.73*gust);
        bank=s*(-.193+.428*cos(t*3.17+phase)*fly);
        fade*=smooth((11.53-t)/.629);
      }else{
        const gather=smooth(age/1.25);
        const other=i%4===3;
        const dest=(.5+s*(other?-1:1)*f.aim)*w;
        x+=(dest-base.x)*gather+s*w*f.reach*arc*cos(5.23*u+phase);
        y+=h*(f.crest*u-.961*u*u)-unit*.312*arc+unit*.155*arc*cos(phase+u*9.57);
        near=arc**2*(i<3?.822:.395);
        z+=unit*(.248*near+.076*arc*sin(phase));
        heading=s*(-.44+fly*(1.17*sin(5.23*u+phase)+.23));
        tilt+=fly*(-.28+.382*cos(t0));
        bank+=fly*.77*cos(t0+.73);
        fade*=smooth((1-u)/.26);
      }
      const r=f.size*unit*(.50+fly*.31+.623*near)*(tall&&i===0?.88:1.);
      if(i===0&&fly>.0){
        const edge=Math.min(w*.47,r*1.08);
        const margin=Math.min(h*.47,r*1.05);
        x+=(min(w-edge,max(edge,x))-x)*fly;
        y+=max(0,margin-y)*fly*smooth((10.1-t)/.46);
      }
      x+=unit*.009*fly*cos(beat*.48);
      y+=unit*.012*fly*sin(beat-.91);
      if(fade<.01||x<-r||x>w+r||y<-r||y>h+r)continue;
      flights.push({x,y,z,r,heading,bank,tilt,beat,fold,span,fade,detail:atRest?1:0,
        tail:f.tail,rose:f.rose,gold:f.gold,ivory:f.ivory,lit:.42+.42*near});
    }
    return flights;
  }
  // Sample earlier points on the lead flight, independent of the display fps.
  // Pollen is shed on the downstroke, then falls away behind the wingtips.
  function wake(t,b){
    if(t<4.06||t>11.61||(t>7.69&&t<8.54))return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const span=small?18:29;
    for(let i=0;i<span;i++){
      const u=i/span,age=.803*u;
      const f=flight(t-age,b,true)[0];
      if(!f)continue;
      const flap=f.fold+f.span*sin(f.beat);
      const strong=.72*smooth((t-age-4.05)/.78)*sin(PI*u)*f.fade*smooth((f.r/unit-.069)/.049);
      if(strong<.018)continue;
      for(const s of [-1,1]){
        const dx=s*.827*cos(flap)*cos(f.bank)+.81*sin(flap)*sin(f.bank);
        const dy=-.364-.79*sin(flap)*sin(f.tilt);
        const cx=f.x+f.r*(dx*cos(f.heading)-dy*sin(f.heading));
        const cy=f.y+f.r*(dx*sin(f.heading)+dy*cos(f.heading));
        for(let j=0;j<4;j++){
          const a=19.54*i+7.89*j+seed+s;
          const x=cx+f.r*(.03+u*.53)*sin(a+age*3.);
          const y=cy+f.r*((.03+u*.43)*cos(a)+u*u*.54);
          const r=.35+.497*(1.+sin(a*5.));
          const k=strong*(.47+.41*cos(a+t*2.51));
          if(j===0)glow(x,y,7.6*r,k*.64);
          ctx.globalAlpha=k;ctx.fillStyle='#ffe497';ctx.fillRect(x,y,r,r);
        }
      }
    }
    ctx.restore();
  }
  const paint=gl?renderer():fallback;
  return (t,blade)=>{
    const list=scene(t,blade);
    const flights=gl?flight(t,blade):[];
    paint(t,blade,list,flights);
    shine(t,blade,list);
    if(gl)wake(t,blade);
  };
});
