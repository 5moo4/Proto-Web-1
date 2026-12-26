// XV · 개화의 축복. Separate whorls, stamens and free petals in the same depth buffer.
'use strict';
ArmoryNature('bloom',({w,h,ctx,gl,random,smooth,program,noise,buffer,quad})=>{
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
        float ao=(.43+.57*smoothstep(.06,.7,v))*(.78+.22*tone.y);
        float folds=.95+.053*veins+.076*fleck;
        c=pigment*folds*(.52+.49*diffuse)*ao;
        c+=pigment*vec3(1.,.68,.48)*amber*.27;
        c+=vec3(1.,.81,.61)*(.052*sparkle+.24*rim*diffuse+.14*fres);
        c+=vec3(1.,.51,.09)*exp(-v*v*18.)*.27;
        c+=vec3(.24,.09,.037)*max(0.,.8-diffuse)*v;
      }else{
        vec3 gold=kind>1.5?vec3(1.,.59,.07):vec3(1.,.831,.38);
        c=gold*(.49+diffuse*.67+.22*fleck)+vec3(1.,.97,.76)*(.49*sparkle+.21*amber);
      }
      c*=tone.z*(.985+.085*world.z);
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
    for(let layer=0;layer<(loose?1:2);layer++){
      const petals=loose?1:count-layer;
      for(let j=0;j<petals;j++){
        const angle=j*tau/petals+layer*.6+random(-.13,.13);
        const len=(layer?.755:.982)*random(.91,1.075);
        const width=len*random(.37,.49);
        grid(15,13,[angle,len,width,random(-.18,.25)+layer*.55,random(-.17,.22),random(0,tau),0]);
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

  function renderer(){
    const sky=program(skyVertex,skyFragment),bud=program(budVertex,budFragment);
    if(!sky||!bud)throw Error('Bloom shader compilation failed');
    const uniforms=(handle,keys)=>Object.fromEntries(keys.map(k=>[k,gl.getUniformLocation(handle,k)]));
    const a=uniforms(sky,['view','blade','time','seed']),b=uniforms(bud,['view','centre','turn','life']);
    const attributes=['uv','form','style'].map(k=>gl.getAttribLocation(bud,k));
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.useProgram(sky);gl.uniform2f(a.view,w,h);gl.uniform1f(a.seed,seed);
    gl.useProgram(bud);gl.uniform2f(b.view,w,h);
    const models=[buildMesh(5,false),buildMesh(6,false),buildMesh(1,true)];
    return (t,blade,list)=>{
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);
      gl.uniform3f(a.blade,blade.x,blade.y+.52*blade.height,blade.height);
      gl.uniform1f(a.time,t);
      quad(sky);
      gl.enable(gl.DEPTH_TEST);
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
          gl.uniform4f(b.centre,f.x,f.y,f.z,f.r);
          gl.uniform4f(b.turn,f.rx,f.ry,f.rz,f.pink);
          gl.uniform3f(b.life,f.open,f.light,0);
          gl.drawElements(gl.TRIANGLES,model.count,gl.UNSIGNED_SHORT,0);
        }
      }
      for(const attr of attributes)gl.disableVertexAttribArray(attr);
      gl.disable(gl.DEPTH_TEST);
    };
  }

  // Each gust begins at a point on the helix wound around the actual blade.
  // Large flowers emerge in staggered pairs, then shed individual petals.
  const blooms=[],petals=[];
  for(const side of [-1,1]){
    const step=small?3:4;
    const order=Array.from({length:step},(_,i)=>i);
    for(let j=step-1;j>0;j--){
      const k=Math.floor(random(0,j+1));[order[j],order[k]]=[order[k],order[j]];
    }
    for(let i=0;i<step*4;i++){
      const lane=order[i%step],near=small?i%2===0:i%3===0;
      const y=(lane+random(.33,.67))/step;
      const z=near?random(.11,.23):random(-.08,.09);
      const r=(near?random(.092,.135):random(.029,.067))*unit;
      const f={
        start:.16+(i/step)*2.51+random(-.13,.21),life:random(4.48,5.78),side,
        type:i%2,x:side*(small?random(.253,.384):random(.205,.388)),y,z,r,centre:random(.27,.83),
        pink:random(0,.31)+(Math.random()<.48?.61:0),
        rx:random(-.65,.56),ry:random(-.68,.64),rz:random(0,tau),
        speed:random(-.35,.35),phase:random(0,tau)
      };
      blooms.push(f);
    }
  }
  for(let i=0;i<(small?166:277);i++){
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
  const pollen=Array.from({length:small?854:1620},(_,i)=>({
    phase:random(0,tau),lift:random(.3,1.01),side:i%2?1:-1,offset:random(0,8),
    life:random(2.72,5.32),start:random(.0,1.28),reach:random(.025,.79),
    r:i%29===0?random(2,5.3):random(.29,1.45),light:random(.21,1)
  }));
  const motes=Array.from({length:small?103:182},()=>({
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
      list.push({type:f.type,x,y,z:f.z*unit,r,pink:f.pink,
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
      ctx.globalAlpha=energy*.09;ctx.lineWidth=unit*.012;
      ctx.strokeStyle='#ffb14b';ctx.stroke();
      ctx.globalAlpha=energy*.38;ctx.lineWidth=.63;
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
    glow(b.x,b.y+b.height*.202,b.height*.145,.72+.25*u);
    glow(b.x,b.y+b.height*.86,b.height*.16,.82-.47*u);
    for(let i=0;i<12;i++){
      const f=(i/12+t*.154)%1;
      const x=b.x+.043*b.height*sin(25*f);
      glow(x,b.y+b.height*(.846-f*.671),b.height*.062,sin(f*PI)*(.42+.31*sin(5*t+i)));
    }
    ctx.restore();
  }
  const paint=gl?renderer():fallback;
  return (t,blade)=>{
    const list=scene(t,blade);
    paint(t,blade,list);
    shine(t,blade,list);
  };
});
