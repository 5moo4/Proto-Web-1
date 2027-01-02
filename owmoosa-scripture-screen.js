// XXIV · 백지의 예언 — the folios lift from the blade and write their own prophecy.
'use strict';
ArmoryNature('scripture',({w,h,actor,landmark,spatial,gl,ctx,program,buffer,texture,noise,quad,random:r,smooth})=>{
  const {sin,cos,PI,min,max,abs,floor}=Math,T=PI*2,S=min(w,h),seed=r(0,55),small=w<650;
  // Hand-drawn alphabet. Each quill stroke has a broad downstroke, a
  // return loop and a fine exit. The illuminated capitals have gold inlay.
  const alphabet=Array.from({length:29},(_,i)=>{
    const p=new Path2D(),l=r(.14,.37),u=r(-1.19,-.52),k=r(.32,.57);
    if(i%3===0){
      p.moveTo(-.1,-.12);
      p.bezierCurveTo(.54,.019,.63,u+.18,.26,u+.14);
      p.bezierCurveTo(-.35,-.48,.26,.21,.79,-.36);
    }else if(i%3===1){
      p.moveTo(.03,-.15);
      p.quadraticCurveTo(.14,u,.39,-.55);
      p.bezierCurveTo(.7,.09,-.25,.36,.87,-.28);
    }else{
      p.moveTo(-.12,-.48);
      p.bezierCurveTo(.05,-.74,l+.18,u-.35,l,u+.12);
      p.bezierCurveTo(.17,u*.66,-.05,.18,.18,-.07);
      p.bezierCurveTo(.44,-.31,.73,-.71,k,-.39);
      if(r(0,1)<.39)p.bezierCurveTo(.04,.62,.09,.48,k,.14);
      p.quadraticCurveTo(k-.06,.15,.86,-r(.08,.46));
    }
    if(r(0,1)<.45){p.moveTo(.04,-.37);p.lineTo(.63,-.58);}
    if(r(0,1)<.36){p.moveTo(.55,-.98);p.lineTo(.62,-.89);}
    return p;
  });
  // Red stores gold leaf, green stores writing, blue stores the seal.
  const paper=document.createElement('canvas'),pen=paper.getContext('2d');
  paper.width=paper.height=1024;
  pen.lineCap='round';pen.lineJoin='round';
  // Retain the span of each generated line so the nib and wet ink agree,
  // including the illuminated initial and the shorter closing sentence.
  const lines=Array.from({length:4},()=>[]);
  function manuscript(i){
    pen.save();pen.translate((i%2)*512,(i>>1)*512);pen.scale(1,.75);
    pen.strokeStyle='red';pen.lineWidth=1.8;
    for(const d of [25,31,43])pen.strokeRect(d,d,512-d*2,682-d*2);
    for(const x of [38,474])for(const y of [38,644]){
      pen.save();pen.translate(x,y);
      for(let a=0;a<8;a++){
        pen.rotate(PI/4);pen.beginPath();pen.ellipse(0,12,4,13,0,0,T);pen.stroke();
      }
      pen.restore();
    }
    pen.save();pen.translate(256,112);
    for(let a=0;a<24;a++){
      pen.rotate(PI/12);pen.beginPath();pen.moveTo(0,40);pen.lineTo(0,a%3?47:57);pen.stroke();
      if(a%3===0){pen.beginPath();pen.ellipse(0,19,9,22,0,0,T);pen.stroke();}
    }
    pen.beginPath();pen.arc(0,0,38,0,T);pen.stroke();pen.restore();
    for(let y=0;y<11;y++){
      let x=y===0?136:65;
      const begin=x,end=y===10?r(214,368):r(400,450);
      pen.strokeStyle='#00ff00';pen.lineWidth=.088;
      while(x<end){
        const size=r(18,25);
        pen.save();pen.translate(x,212+y*37+r(-1.8,1.8));pen.scale(size,size);
        pen.stroke(alphabet[floor(r(0,alphabet.length))]);pen.restore();
        x+=size*r(.66,.92)+(r(0,1)>.8?13:0);
      }
      lines[i].push([(begin-3)/512,min(478,x+4)/512]);
    }
    pen.save();pen.translate(87,214);pen.scale(62,62);pen.strokeStyle='red';pen.lineWidth=.076;
    pen.stroke(alphabet[i]);pen.restore();
    pen.fillStyle='blue';pen.beginPath();pen.arc(390,589,38,0,T);pen.fill();
    pen.strokeStyle='red';pen.lineWidth=2.4;
    pen.beginPath();pen.arc(390,589,28,0,T);pen.stroke();
    pen.translate(390,589);pen.rotate(PI/4);pen.strokeRect(-15,-15,30,30);
    pen.restore();
  }
  for(let i=0;i<4;i++)manuscript(i);
  const skyV=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(2.*corner.x-1.,1.-2.*corner.y,0.,1.);}
  `;
  const skyF=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice;
    uniform vec2 view;
    uniform vec3 blade;
    uniform float t,seed;
    vec3 n(vec2 p){
      vec2 a=fract(p);
      return texture2D(lattice,(floor(p)+a*a*(3.-2.*a)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    void main(){
      vec2 q=(uv*view-blade.xy)/blade.z;
      vec2 p=uv*vec2(view.x/view.y,1.);
      float k=(p.y+.11)/(p.x+.22);
      vec3 ray=n(vec2(k*18.+seed,t*.19));
      vec3 dust=n(p*4.+vec2(seed,-t*.107));
      vec3 fine=n(p*13.+dust.xy+vec2(-.35,.17)*t);
      vec3 band=n(vec2(k*84.+seed,t*.12));
      float sun=(.46+.38*ray.x+.17*band.y+.24*ray.z);
      float shaft=exp(-p.x*1.57)*bell((k-.95)*1.36)*(.3+2.2*sun*sun);
      float edge=smoothstep(.04,.49,abs(uv.x-.5));
      float volume=edge*(.34+.4*dust.b+.17*fine.g);
      float rise=smoothstep(.1,1.86,t-uv.x*.67);
      float glow=bell(q.x*12.)*bell((q.y-.58)*3.24)*(.16+.16*bell(3.*sin(t*2.81+q.y*6.)));
      vec3 col=vec3(.89,.56,.231)*shaft*(.54+dust.g*.22)+vec3(.441,.237,.093)*volume;
      gl_FragColor=vec4(col*rise+vec3(1.,.71,.35)*glow,(volume*.73+.32*shaft)*rise);
    }
  `;
  const pageV=`
    attribute vec2 uv;
    uniform vec2 view;
    uniform vec4 pos,angle;
    uniform vec3 motion;
    varying vec2 st;
    varying vec3 normal;
    varying float shade;
    // Arc length is preserved along the scrolling axis. The rolled edge
    // travels across the sheet as the spindle unwinds, leaving a loose wave.
    vec3 sheet(vec2 q){
      float x=(q.x-.5)*motion.z,y=q.y-.5;
      float phase=motion.x,open=motion.y;
      float limit=.022+.49*open;
      float edge=max(0.,abs(y)-limit);
      float theta=edge/.082;
      float bend=(.048+.026*sin(phase))*sin(5.*y+phase+.92*x);
      float arc=y-sign(y)*(edge-.082*sin(theta));
      float z=.082*(1.-cos(theta))+bend+ .369*x*x+.19*x*sin(4.*y-phase);
      z+=.009*sin(10.*x+5.*y+phase)*y+.013*cos(16.*y+phase)*x;
      return vec3(x+.032*sin(5.*y+phase),arc,z);
    }
    void main(){
      vec3 c=cos(angle.xyz),s=sin(angle.xyz);
      mat3 M=mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*
             mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*
             mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);
      vec3 v=sheet(uv);
      vec3 du=sheet(uv+vec2(.001,0.))-v,dv=sheet(uv+vec2(0.,.001))-v;
      normal=M*normalize(cross(du,dv));
      vec3 world=M*v*pos.w;
      float focal=max(view.x,view.y)*1.57;
      float d=1.-world.z/focal;
      gl_Position=vec4(((pos.xy/view*2.-1.)*d+world.xy*2./view)*vec2(1.,-1.),-(pos.z+world.z)/focal,d);
      st=uv;shade=clamp(.77+v.z*1.3,.51,1.1);
    }
  `;
  const pageF=`
    precision highp float;
    uniform sampler2D lattice,atlas;
    uniform vec4 age;
    varying vec3 normal;
    varying vec2 st;
    varying float shade;
    vec3 n(vec2 p){return texture2D(lattice,(p+.5)/256.).rgb-.5;}
    void main(){
      vec3 warp=n(st*7.+age.y),fiber=n(st*vec2(38.,91.)+warp.xy);
      vec3 grit=n(st*vec2(136.,204.)+age.y);
      float edge=.5-max(abs(st.x-.5),abs(st.y-.5))+.013*grit.x+.017*fiber.g+.018*warp.y;
      float erosion=age.w+.31*warp.y+.08*fiber.g+.038*grit.x;
      if(edge<.0 || erosion>st.y)discard;
      vec3 N=normalize(normal);
      bool back=N.z<.0;
      if(back)N=-N;
      N=normalize(N+vec3(.061*fiber.xy+.046*grit.gb,0.));
      vec3 L=normalize(vec3(-.82,-.76,.5));
      float diff=max(0.,dot(N,L)),transmit=max(.0,-dot(N,L));
      float fres=pow(1.-abs(N.z),2.);
      float wax=pow(max(.0,dot(N,normalize(L+vec3(0.,0.,1.)))),17.);
      vec2 p=(st+vec2(mod(age.y,2.),floor(.5*age.y)))*.5;
      vec3 marks=texture2D(atlas,p).rgb;
      float line=st.y*18.43-.215;
      float head=age.x-floor(line)-st.x;
      float ink=marks.g*smoothstep(-.036,.025,head);
      float flare=exp(-abs(head)*9.)*marks.g;
      float stain=.67+.34*smoothstep(.01,.164,edge)+.074*warp.r+.09*fiber.z+.091*grit.z;
      vec3 c=vec3(1.,.841,.623)*stain*shade*(.63+.55*diff+.27*transmit)*age.z;
      c=mix(c,vec3(.28,.013,.026),marks.b*smoothstep(15.,17.,age.x));
      c=mix(c,vec3(.14,.044,.009),ink*(back?.27:.96));
      c=mix(c,vec3(.54,.258,.055)+vec3(1.,.81,.4)*(.25*diff+wax*1.7),marks.r*(back?.24:1.));
      c+=vec3(1.,.49,.079)*(flare*3.56+exp(-abs(head)*9.)*.37);
      c+=vec3(1.,.79,.42)*(.27*fres+.27*exp(-144.*edge)+1.97*exp(-57.*abs(st.y-erosion)));
      gl_FragColor=vec4(c,1.);
    }
  `;

  function renderer(){
    const sky=program(skyV,skyF),folio=program(pageV,pageF);
    if(!sky||!folio)throw Error('Scripture shader compilation failed');
    const slots=(p,names)=>Object.fromEntries(names.map(k=>[k,gl.getUniformLocation(p,k)]));
    const a=slots(sky,['view','blade','t','seed']),b=slots(folio,['view','pos','angle','motion','age','atlas']);
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.useProgram(sky);gl.uniform2f(a.view,w,h);gl.uniform1f(a.seed,seed);
    gl.useProgram(folio);gl.uniform2f(b.view,w,h);gl.uniform1i(b.atlas,1);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paper);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    const points=[],idx=[],nx=11,ny=48;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      points.push(i/nx,j/ny);
      if(i===nx||j===ny)continue;
      const q=i+j*(nx+1);
      idx.push(q,q+1,q+nx+1,q+1,q+nx+2,q+nx+1);
    }
    const buf=buffer(),elements=buffer(),attr=gl.getAttribLocation(folio,'uv');
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    return (t,blade,list)=>{
      gl.useProgram(sky);gl.uniform1f(a.t,t);gl.uniform3f(a.blade,blade.x,blade.y,blade.height);quad(sky);
      gl.useProgram(folio);gl.enable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
      for(const f of list){
        gl.uniform4f(b.pos,f.x,f.y,f.z,f.size);
        gl.uniform4f(b.angle,f.rx,f.ry,f.rz,0);
        gl.uniform3f(b.motion,f.phi,f.open,f.width);
        gl.uniform4f(b.age,f.ink,f.book,f.light,f.burn);
        gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
      }
      gl.disableVertexAttribArray(attr);gl.disable(gl.DEPTH_TEST);
    };
  }
  const pages=[];
  for(const side of [-1,1]){
    for(let i=0;i<(small?25:39);i++){
      const hero=i<4;
      const land=[.31,.709,.194,.81][i%4]+r(-.046,.046);
      pages.push({side,hero,start:hero?[.06,.92,4.74,6.15][i]+r(0,.31):r(.16,9.68),
        life:hero?r(4.99,6.27):r(2.31,4.76),book:floor(r(0,4)),phase:r(0,T),
        place:hero?(side>0?1-land:land):r(-.31,1.23),source:r(.29,.86),
        width:r(.585,.774),travel:hero?r(.274,.363):r(.54,.84),
        height:hero?(small?r(.28,.36):r(.242,.352)):r(.039,.185),
        tilt:r(-.57,.58),z:hero?.14:r(-.3,.113),twirl:r(-2.81,2.94)});
    }
  }
  function pose(t,b){
    const shown=[];
    for(const f of pages){
      const age=t-f.start,u=age/f.life;
      if(u<0||u>=1)continue;
      const phi=f.phase+age*1.54,reach=f.hero?smooth(age/1.97):u**.81;
      const launch=b.x+f.side*.039*b.height,drift=sin(PI*u);
      const x=launch+f.side*w*f.travel*reach+.056*S*sin(.94*phi)*drift;
      const y=(b.y+f.source*b.height)*(1-reach)+h*f.place*reach+S*drift*.077*sin(phi*.82);
      const roll=1-smooth(age/1.76),k=f.hero?roll:.86;
      shown.push({x,y,z:S*(f.z+.084*sin(phi)),size:S*f.height*smooth(age/.76)*(.91+.13*cos(phi*.96)),
        rx:.38*sin(phi)+k*cos(age*1.31)*2.1,ry:f.side*(.45*cos(phi*.86)+1.56*k),
        rz:f.tilt+.23*sin(phi*.59)+f.twirl*k*age,width:f.width,book:f.book,
        light:.91+f.z*.61,open:smooth((age-.29)/(f.hero?1.86:.86)),phi,
        ink:(age-(f.hero?.95:.21))*(f.hero?5.7:12.),burn:1.26*smooth((u-.755)/.245)-.19});
    }
    return shown;
  }
  function fallback(t,b,list){
    const mist=ctx.createRadialGradient(0,.13*h,0,0,.13*h,h*.87);
    mist.addColorStop(0,'#ffda95bb');mist.addColorStop(1,'#b0773619');
    ctx.fillStyle=mist;ctx.fillRect(0,0,w,h);
    for(const f of list.sort((a,b)=>a.z-b.z)){
      ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.rz);
      ctx.scale(f.width*f.size*(.13+.87*abs(cos(f.ry))),f.size*(.14+.86*abs(cos(f.rx))));
      const v=.097+.403*f.open;
      ctx.globalAlpha=smooth(1-f.burn);
      const g=ctx.createLinearGradient(0,-v,0,v);
      for(const [k,c] of [[0,'#fff5d9'],[.1,'#9d7947'],[.22,'#f7daaa'],[.8,'#e4c28e'],[.96,'#816342'],[1,'#fff8cf']])g.addColorStop(k,c);
      ctx.fillStyle=g;ctx.fillRect(-.5,-v,1,v*2);ctx.strokeStyle='#875b2e';ctx.lineWidth=.007;
      ctx.strokeRect(-.433,-.82*v,.866,1.64*v);
      ctx.strokeStyle='#3a2215';
      for(let j=0;j<10;j++){
        const line=f.ink-5-j;
        if(line<0)break;
        for(let i=0;i<min(10,line*10);i++){
          ctx.save();ctx.translate(-.37+.073*i,v*(.123*j-.49));ctx.scale(.081,.11*v);
          ctx.lineWidth=.092;ctx.stroke(alphabet[(j+i*f.book+i)%alphabet.length]);ctx.restore();
        }
      }
      ctx.restore();
    }
  }
  const light=document.createElement('canvas');light.width=light.height=64;
  const g=light.getContext('2d'),halo=g.createRadialGradient(32,32,0,32,32,32);
  halo.addColorStop(0,'#fffef5');halo.addColorStop(.12,'#ffe5a9d1');halo.addColorStop(.33,'#ffb84655');halo.addColorStop(1,'#f7831500');
  g.fillStyle=halo;g.fillRect(0,0,64,64);
  const sparks=Array.from({length:small?530:930},(_,i)=>({
    side:i%2?1:-1,phase:r(0,T),reach:r(.25,.71),offset:Math.random(),speed:r(.105,.235),
    large:i%17===0,source:r(.23,.92),size:r(.57,1.96),letter:alphabet[i%alphabet.length]
  }));
  function script(t,b){
    ctx.globalCompositeOperation='lighter';
    ctx.fillStyle='#fff0b7';ctx.strokeStyle='#ffdd96';ctx.lineCap='round';
    for(const m of sparks){
      const u=(m.offset+m.speed*t)%1,a=smooth(t-2.6*u)*sin(PI*u);
      if(a<.026)continue;
      const phase=T*u+.27*sin(m.phase+t)+m.phase*.13;
      const x=b.x+m.side*(.039*b.height+w*m.reach*u)+S*.042*cos(phase*2)*u;
      const y=b.y+m.source*b.height-h*.37*u+S*.19*sin(phase+t*.83)*u;
      const size=m.size*(.67+.28*sin(phase*2+m.phase));
      if(m.large){
        ctx.save();ctx.translate(x,y);ctx.rotate(.55*sin(phase+t));
        ctx.scale(size*S*.024,size*S*.026);ctx.globalAlpha=a*.78;
        ctx.lineWidth=.063;ctx.stroke(m.letter);ctx.restore();
      }else{
        ctx.globalAlpha=a*.85;ctx.fillRect(x,y,size,size);
      }
      if(m.large||size>1.27){
        const rad=size*(m.large?16:7);
        ctx.globalAlpha=a*.49;ctx.drawImage(light,x-rad,y-rad,rad*2,rad*2);
      }
    }
    for(let i=0;i<7;i++){
      const u=(t*.22+i/7)%1,radius=b.height*(.093+.04*sin(T*u));
      const x=b.x+sin(29*u)*b.height*.039,y=b.y+(.88-.684*u)*b.height;
      ctx.globalAlpha=.6*sin(PI*u);ctx.drawImage(light,x-radius,y-radius,2*radius,2*radius);
    }
  }
  const paint=gl?renderer():fallback;
  const tome=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      vec3 seam=vec3(.009,p.y,.061-.282*p.y);
      float flap=smoothstep(.005,.08,abs(p.x-.009));
      R=yaw(-sign(p.x-.009)*motion.x*flap);
      p=R*(p-seam)+seam;
      p.x+=.033*sin(t*5.4+point.y*14.)*(1.-smoothstep(-.47,-.376,p.y));
      if(motes!=0){
        float n=hash(point),age=clamp((light.x-point.y+n*.19)*1.69,0.,1.);
        p+=age*vec3(.73*sin(48.*n),.68+.31*n,.44*cos(63.*n));
        energy=step(.928,n)*sin(3.14159*age);gl_PointSize=1.2+4.3*fract(87.*n);
      }
    }`,`
    uniform sampler2D manuscript;
    vec3 sparks(){return vec3(1.,.58,.17);}
    vec4 shade(){
      vec3 sun=normalize(vec3(-.58,.91,.62));
      float pageX=local.x-.012,side=sign(pageX);
      vec2 uv=vec2((abs(pageX)-.028)/.275,(.411-local.y)/.674);
      if(side<0.)uv.x=1.-uv.x;
      float sheet=step(.0,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.)*smoothstep(.041,.105,local.z+.282*local.y);
      vec3 mark=texture2D(manuscript,.5*(clamp(uv,.001,.999)+vec2(step(.0,side),light.y)),-.72).rgb*sheet;
      float row=floor((uv.y*682.-184.)/37.);
      float line=side<0.?motion.z-row:motion.y-row;
      float wet=line-uv.x;
      float ink=mark.g*1.72*smoothstep(-.02,.043,wet);
      float seal=mark.b*motion.w;
      float wax=1.-smoothstep(.067,.087,length((uv-vec2(.762,.864))*vec2(1.,1.33)));
      mark.r*=1.-wax*(1.-motion.w);
      float fiber=noiseAt(local.xy*126.).g;
      float n=dot(N,sun);
      vec3 c=albedo*vec3(1.,.926,.776)*(.41+.71*max(.0,n)+.103*fiber);
      vec3 aurum=vec3(1.,.57,.146);
      c+=aurum*(.34*rim+.62*spec(sun,39.))*(1.-.72*sheet);
      c*=1.-.33*bell(pageX*24.);
      c=mix(c,vec3(.114,.031,.018),sat(ink));
      c=mix(c,vec3(.54,.021,.008),seal);
      c=mix(c,aurum*(.59+.46*cos(local.y*22.+t*4.)),sat(mark.r*1.53));
      c+=aurum*(mark.g*bell(9.*wet)*.95+bell((local.y-light.z)*16.)*sheet*.21);
      float cut=local.y-light.x+.171*noiseAt(local.xy*14.).r;
      c+=vec3(1.,.52,.087)*bell(cut*38.)*1.97;
      return vec4(c,smoothstep(-.026,.033,cut)*swordGap(.036,.226,.111));
    }`)('scripture-codex');
  const feather=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      // Pivot at the actual tip of the fountain nib rather than the feather's centre.
      p-=vec3(-.48836,-.42238,.15864);
      p.z+=smoothstep(.43,1.02,p.x)*.044*sin(t*7.3+motion.x+p.x*3.8);
    }`,`
    vec3 sparks(){return vec3(.0);}
    vec4 shade(){
      vec3 key=normalize(vec3(.47,.84,.621));
      float metal=1.-smoothstep(-.28,-.18,local.x);
      vec3 c=albedo*(.52+.41*max(.0,dot(N,key)))*vec3(1.,.932,.819);
      c+=vec3(1.,.82,.54)*(.32*spec(key,18.)+.82*metal*spec(key,89.)+.113*rim);
      c+=vec3(1.,.54,.067)*bell(19.*(local.x+.482))*(.6+light.x);
      return vec4(c,swordGap(.031,.224,.111));
    }`)('scripture-quill');
  const leaf=floor(r(0,2)),start=r(2.06,2.29),width=min(w*(w<h?.328:.351),h*.496);
  const bookSide=Math.random()<.5?-1:1;
  spatial([[0,0],[1.02,bookSide*.27],[1.76,bookSide*.34],[3.2,bookSide*.17],
    [4.84,bookSide*.27],[5.56,bookSide*.13],[6.44,-bookSide*.18],[8.6,-bookSide*.13],
    [9.29,bookSide*.35],[10.08,-bookSide*.23],[12,0]]);
  function prophecy(t,b){
    if(!tome||t<.41||t>11.53)return;
    const focal=max(w,h)*1.57,open=smooth((t-.4)/1.94),leave=smooth((t-8.31)/2.89);
    const flap=.86*(1-open)+.91*leave+.061+.043*sin(2.16*t+seed);
    const x=b.x+bookSide*(w*(.157+.084*open)+(w<h?.011:.018)*S*sin(t*1.09+seed));
    const y=h*(.751-.172*open-.135*leave)+.028*S*cos(1.93*t+seed);
    const at=[x,y,S*(.11+.065*sin(t+seed)+.14*open),width*(.46+.54*open)];
    const pose=[bookSide*(-.216+.63*(1-open)+.197*sin(t*1.13+seed)+.66*leave),
      .067-.63*(1-open)+.127*cos(1.86*t),bookSide*(.123+.097*sin(t*.83+seed)-.44*(1-open))+.39*leave,1];
    const time=max(0,(t-start)*10.78/(8.12-start)),row=min(floor(time),10),u=min(1,time-row);
    const span=smooth(u/.78),returning=row===10?0:smooth((u-.78)/.22);
    const rows=lines[2*leaf+1],[from,to]=rows[row];
    const head=from+span*(to-from),ink=row+head+.016;
    const stamp=smooth((t-8.12)/.247),seal=smooth((t-8.31)/.156);
    const burn=-.693+1.42*smooth((t-8.83)/2.37);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const seen=tome(t,b,at,pose,[flap,ink,(t-1.29)*3.09,seal],[burn,leaf,.37-.052*row,0],
      open*smooth((11.4-t)/1.15),focal,t>8.92);
    if(!seen||!feather)return;
    const vx=head+(rows[min(10,row+1)][0]-head)*returning;
    const vy=(204+37*(row+returning)+6.7*sin(u*9*T+.07*row)*sin(PI*u))/682;
    const px=.04+.275*(vx*(1-stamp)+.762*stamp),py=.411-.674*(vy*(1-stamp)+.864*stamp);
    const z=.074-.282*py+.045*smooth((px-.07)/.132);
    const swing=flap*smooth((px-.014)/.075);
    const hZ=.061-.282*py;
    const ax=.009+(px-.009)*cos(swing)-(z-hZ)*sin(swing);
    const az=hZ+(z-hZ)*cos(swing)+(px-.009)*sin(swing);
    const [sx,sy,m]=landmark(at,pose,focal,ax,py,az);
    const lift=smooth((t-8.51)/1.26),hover=1-smooth((t-1.04)/(start-1.03));
    const penX=sx+bookSide*width*(.16*hover-.38*lift),penY=sy-width*(.041*sin(PI*returning)+.05*sin(PI*stamp)+.174*hover+.86*lift);
    const penZ=focal*(1-at[3]/m)+width*(.021+.065*sin(PI*stamp)+.19*hover+.16*lift);
    const bank=(bookSide>0?1.01:.29)+.088*sin(6.8*t+seed)+.096*cos(T*u)+.039*sin(8*T*u);
    const pen=feather(t,b,[penX,penY,penZ,.642*width],[.113*cos(t*1.66),.36,bank,1],
      [seed,0,0,0],[seal,0,0,0],seen*smooth((t-.86)/.84)*smooth((9.6-t)/.96),focal);
    if(!pen)return;
    ctx.globalCompositeOperation='lighter';
    const rad=m*(.064+.048*sin(u*34.)**4+.23*seal*(1-lift));
    ctx.globalAlpha=pen*.92;ctx.drawImage(light,penX-rad,penY-rad,2*rad,2*rad);
    for(let i=0;i<34;i++){
      const f=(i/34+t*.976)%1,theta=f*5.7+i+seed;
      const xx=penX+m*f*.14*sin(theta),yy=penY-m*f*(.091+.17*sin(i)**2);
      ctx.globalAlpha=pen*(1-f)*.92;ctx.drawImage(light,xx-5,yy-5,10,10);
    }
  }
  return (t,b)=>{
    paint(t,b,pose(t,b));
    prophecy(t,b);
    script(t,b);
  };
});
