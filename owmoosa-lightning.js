(() => {
  'use strict';

  const screen=document.createElement('div');
  const sky=document.createElement('canvas'), arcs=document.createElement('canvas');
  screen.className='lightning-screen';
  screen.setAttribute('aria-hidden','true');
  screen.append(sky,arcs);
  document.body.append(screen);
  const ctx=arcs.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,max,min,abs,exp,hypot,PI}=Math;
  const rand=(a,b)=>a+(b-a)*Math.random();
  const clamp=x=>min(1,max(x,0));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=x=>exp(-x*x);
  const mix=(a,b,x)=>a+(b-a)*x;
  const lerp=(a,b,x)=>[mix(a[0],b[0],x),mix(a[1],b[1],x),mix(a[2],b[2],x)];
  const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  let gl,weather,scene,frame;

  // Each octave of the cloud field samples two consecutive slices of
  // periodic volume noise packed into a 2D texture.
  const vertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(corner,0.,1.);
      uv=vec2(corner.x,-corner.y)*.5+.5;
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice, cloudSheet;
    uniform vec2 aspect, wind, blade;
    uniform float time, charge;
    uniform vec3 lamps[6];
    uniform vec3 impact[2];
    uniform vec2 seed;
    uniform float hand;
    float noise(vec3 p){
      vec3 cell=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 adr=cell.xy+vec2(37.,17.)*cell.z+f.xy;
      vec2 slices=texture2D(lattice,(adr+.5)/256.).rg;
      return mix(slices.x,slices.y,f.z);
    }
    float cloud(vec3 p){
      float den=0.,weight=.47;
      for(int j=0;j<6;j++){
        den+=noise(p)*weight;
        p.xy=mat2(1.63,1.24,-1.24,1.63)*p.xy;
        p.z=p.z*2.03+.23;
        weight*=.55;
      }
      return den;
    }
    float sparkAt(float age,float radius){
      float a=age-radius;
      return smoothstep(-.23,.05,a)*(1.-smoothstep(.05,.57,a));
    }
    void main(){
      vec2 pos=uv*aspect;
      vec2 edge=min(uv,1.-uv);
      vec2 d=(pos-blade)*vec2(1.,.67);
      float rim=1.-smoothstep(.01,.40,min(edge.x,edge.y));
      float veil=smoothstep(.12,.54,length(d));
      float scatter=0.;
      for(int i=0;i<6;i++){
        vec2 v=pos-lamps[i].xy;
        scatter+=lamps[i].z/(1.+dot(v,v)*42.);
      }
      // Sample the density at the advancing pressure front. The edge of
      // the hot plasma briefly bends and illuminates the surrounding mist.
      float compression=0., halo=0.;
      vec2 flow=vec2(0.);
      for(int i=0;i<2;i++){
        float age=impact[i].z;
        if(age<0.||age>.93)continue;
        vec2 v=pos-impact[i].xy;
        float r=length(v),k=exp(-age*3.5);
        vec2 dir=v/max(.001,r);
        float f=noise(vec3(dir*4.+seed,age*2.21));
        float d=r-(.05+age*.79)/(1.+age*.41)+.077*(f-.5);
        float wave=exp(-abs(d)*74.)*k;
        flow+=dir*(wave*.049+exp(-abs(d)*12.)*k*.036);
        compression+=wave*(.15+f*.36);
        halo+=k/(1.+r*r*28.);
      }
      vec3 p=vec3((pos+flow)*5.85-wind*time+seed,time*.098);
      float warp=noise(p*.93);
      p.xy+=vec2(warp,noise(p*1.83))*.64;
      float density=0.,light=0.,trans=1.;
      // Front-to-back integration. Denser banks occlude the lit layers behind.
      for(int i=0;i<4;i++){
        float f=float(i);
        float body=cloud(p);
        float amount=smoothstep(.42,.68,body+.088*rim-.06)*.69;
        float ridge=clamp(.45+(body-noise(p+vec3(.074,.045,-.19)))*1.65,.02,1.);
        float spark=.217+scatter*(.405+.18*f)+halo*(.72+.19*f);
        light+=trans*amount*ridge*spark*(1.32-.21*f);
        density+=trans*amount;
        trans*=1.-amount;
        p+=vec3(.10,-.08,.38);
        p.xy+=(p.xy-seed)*(-.027);
      }
      float alpha=(.21+density*.77)*veil*charge;
      vec3 cold=vec3(.007,.012,.035)*density;
      vec3 blue=vec3(.38,.55,.88)*light+vec3(.043,.093,.24)*scatter;
      vec3 silver=vec3(.66,.76,1.)*max(0.,light-.49)*.86;
      // Sheet lightning first reveals distant filaments through gaps in
      // the cloud, then lights the nearer bank in diffuse periwinkle.
      float epoch=step(2.,time)+step(4.54,time)+step(6.9,time)+step(8.58,time);
      vec2 at=vec2(mix(uv.x,1.-uv.x,mod(epoch,2.)),
                   (uv.y-.5)*(.95-.065*mod(epoch*2.,3.))+.5+.037*sin(epoch*1.58));
      vec3 field=texture2D(cloudSheet,at+.019*flow+vec2(0.,.016*(warp-.5))).rgb;
      float reach=abs(uv.x-.5);
      float side=sign(uv.x-.5)*hand;
      float r=(.5-reach)*1.13+abs(uv.y-.5)*.46+.24*warp;
      float discharge=sparkAt(time-.03,r+side*.15)+sparkAt(time-2.56,r-side*.18)+
                      sparkAt(time-4.94,r+side*.2)+sparkAt(time-7.14,r-side*.12)+
                      sparkAt(time-8.64,r+side*.084);
      float pulse=discharge*smoothstep(.068,.37,reach);
      vec3 hidden=field*(.81-.74*density)+density*vec3(.056,.092,.24);
      vec3 reflected=(cold+blue+silver+hidden*pulse)*veil;
      reflected+=vec3(.24,.52,.96)*(compression*(.14+1.63*density)+halo*.19);
      reflected+=vec3(.22,.14,.47)*density*halo;
      vec3 lit=1.-exp(-reflected*1.21);
      gl_FragColor=vec4(lit*charge,max(alpha,lit.b*charge*.78));
    }`;

  function initWeather(){
    gl=sky.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return;
    const program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,src);gl.compileShader(part);gl.attachShader(program,part);gl.deleteShader(part);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
    gl.useProgram(program);
    const slot=gl.getAttribLocation(program,'corner');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,2,gl.FLOAT,false,0,0);
    const data=new Uint8Array(256*256*4);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const k=rand(0,256);
      data[(x+y*256)*4]=k;
      data[(x+y*256)*4+3]=255;
      data[(((x-37)&255)+((y-17)&255)*256)*4+1]=k;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.uniform1i(gl.getUniformLocation(program,'cloudSheet'),1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return Object.fromEntries(['aspect','wind','blade','time','charge','lamps[0]','impact[0]','seed','hand'].map(k=>[k,gl.getUniformLocation(program,k)]));
  }

  // World units are CSS pixels at the sword's depth. Positive z approaches
  // the lens. A shared joint is projected identically for trunk and branch.
  function project([x,y,z]){
    const {w,h,focal,dx,dy}=scene;
    const k=focal/(focal-z);
    return [w*.5+(x-w*.5)*k+dx,y*k+h*.5*(1-k)+dy,k];
  }

  // Subdivide in 3D. Irregular step lengths and correlated offsets leave some
  // channels almost straight and give others abrupt, forked changes of course.
  function split(a,b,span,depth,out){
    if(!depth||length(a,b)<2.4){out.push(b);return;}
    const p=lerp(a,b,rand(.31,.69));
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const shift=span*rand(-1,1);
    p[0]-=sin(angle)*shift;p[1]+=cos(angle)*shift;p[2]+=span*rand(-.56,.56);
    split(a,p,span*rand(.39,.61),depth-1,out);
    split(p,b,span*rand(.39,.61),depth-1,out);
  }
  function channel(root,knots,birth,duration,width,level,roughness){
    const path=[knots[0]];
    for(let i=1;i<knots.length;i++){
      const a=knots[i-1],b=knots[i];
      split(a,b,length(a,b)*roughness,level===0?7:5,path);
    }
    const distance=[0];
    for(let i=1;i<path.length;i++)distance.push(distance[i-1]+length(path[i-1],path[i]));
    const total=distance.at(-1)||1;
    const phase=rand(0,6.28);
    // Arc-length based timing keeps fork ignition locked to the moving front.
    const arrival=distance.map(d=>birth+duration*d/total);
    const points=path.map(project);
    const bolt={arrival,points,path,birth,duration,width,phase,level};
    root.channels.push(bolt);
    if(level>=2||total<42)return;
    const count=level===0?min(14,Math.ceil(total/56)):Math.floor(rand(1,3.9));
    for(let i=0;i<count;i++){
      const at=Math.floor((.07+.82*(i+Math.random())/count)*(path.length-1));
      const origin=path[at],next=path[min(path.length-1,at+5)];
      const angle=Math.atan2(next[1]-origin[1],next[0]-origin[0])+(Math.random()<.5?1:-1)*rand(.42,1.22);
      const reach=min(scene.short*.27,total*rand(.062,.24))*(level===1?1.4:1);
      const end=[origin[0]+cos(angle)*reach,origin[1]+sin(angle)*reach,origin[2]+rand(-.7,.7)*reach];
      channel(root,[origin,end],arrival[at]+rand(.006,.07),min(.83,duration*reach/total*rand(1.1,2.5)),width*rand(.28,.63),level+1,.255);
    }
  }

  function strike(knots,start,duration,width,fade,roughness=.22){
    const root={start,contact:start+duration,fade,channels:[]};
    channel(root,knots,start,duration,width,0,roughness);
    scene.strikes.push(root);
    return root;
  }

  // A leader descends from a storm cell while a shorter streamer climbs
  // from the metal. Their tips share one 3D point and one impact time.
  function connect(air,metal,joint,begin,hit,width,sign,bow){
    const span=hit-begin, reach=min(scene.w*.22,scene.blade*.36);
    const shoulder=lerp(metal,joint,.52);
    shoulder[0]+=bow*sign*reach;
    shoulder[2]+=rand(.027,.19)*reach;
    const leader=strike([...air,joint],begin,span,width,1.24,.19);
    const rise=span*rand(.37,.59);
    const counter=strike([metal,shoulder,joint],hit-rise,rise,width*.84,1.07,.17);
    leader.pair=counter;counter.streamer=true;
    // Secondary darts use the still ionised path, faster than the leader.
    leader.delay=counter.delay=rand(.195,.29);
    scene.contacts.push({joint,metal,hit,sign,delay:leader.delay});
    spray(joint,hit,.88);
    spray(metal,hit+.078,1.16);
    return leader;
  }
  // Cloud-to-cloud discharges illuminate the storm from behind. Render
  // into a reusable, low-resolution radiance map at scene creation. A
  // staggered optical pulse travels outwards through the tributaries.
  function anvil(){
    const {w,h,side}=scene;
    const map=document.createElement('canvas'),brush=map.getContext('2d');
    const ratio=min(.86,Math.sqrt(480000/(w*h)));
    map.width=Math.ceil(w*ratio);map.height=Math.ceil(h*ratio);
    brush.scale(ratio,ratio);
    brush.lineCap='round';brush.lineJoin='round';brush.globalCompositeOperation='lighter';
    const path=new Path2D();
    function vein(x,y,a,len,level){
      let u=x,v=y,angle=a;
      const n=level===2?67:22;
      path.moveTo(x,y);
      for(let i=0;i<n;i++){
        angle=angle*.54+a*.46+rand(-.81,.81);
        const step=len/n*rand(.48,1.71);
        u+=cos(angle)*step;v+=sin(angle)*step;
        path.lineTo(u,v);
        if(level&&i%8===2){
          vein(u,v,angle+rand(.46,1.01)*(i%16===2?1:-1),len*rand(.14,.52),level-1);
          path.moveTo(u,v);
        }
      }
    }
    for(const sign of [side,-side])for(let j=0;j<3;j++){
      const x=sign===1?w*1.01:-w*.01;
      const y=h*(.073+.342*j+rand(-.033,.033));
      vein(x,y,(sign===1?PI:0)+rand(-.45,.45),min(h*.56,w*.43),2);
    }
    for(const [width,color] of [[28,'#1d46ce13'],[9,'#4167e42f'],[3.6,'#5a92f93e'],[1.19,'#c2eaffb6']]){
      brush.lineWidth=width;brush.strokeStyle=color;brush.stroke(path);
    }
    return map;
  }

  function buildStorm(){
    const {w,h,short:s,cx,guard,tip,pommel,wing,blade}=scene;
    const side=scene.side=Math.random()<.5?1:-1;
    const px=min(w*.414,max(w*.334,blade*.45));
    const scale=clamp(s/900)*.39+.666;
    const at=(sign,u,y,z)=>[cx+sign*px*u,y,s*z];
    const high=sign=>[w*(.5+sign*rand(.23,.49)),-.12*h,-s*rand(.05,.26)];
    const gem=[cx,pommel,0],ground=[cx,tip,0],heart=[cx,guard,0];
    const quillon=sign=>at(sign,wing/px,guard+blade*.01,0);
    const topCell=sign=>at(sign,rand(.57,.91),max(h*.131,guard-blade*rand(.08,.18)),rand(-.24,-.07));
    const groundCell=sign=>at(sign,rand(.6,.82),tip-blade*rand(.02,.128),rand(.04,.19));
    // The MP3 has localized cracks at 1.55, 2.30, 3.10, 4.20, 4.75,
    // 6.50, 7.00, 8.45, 9.20 and 9.75 s; trajectories vary on every draw.
    for(const sign of [side,-side]){
      const first=sign===side;
      const q=quillon(sign);
      const f=first?1.55:2.30;
      const joint=at(sign,rand(.47,.76),guard-blade*rand(.002,.089),rand(-.033,.09));
      connect([high(sign),topCell(sign)],q,joint,first ? .055 : .64,f,scale*2.06,sign,.067);
      const ledge=groundCell(sign);
      const source=at(sign,1.69,h*rand(.65,1.12),.1);
      const earth=first?4.2:4.75;
      connect([source,ledge],ground,
        at(sign,rand(.29,.57),tip+blade*rand(-.029,.104),rand(.028,.13)),
        first?2.59:3.06,earth,scale*2.25,sign,.015);
      // Two curved fangs first descend from the crossguard. Their lower
      // halves climb back into them from opposite sides of the foreground.
      const fork=first?6.50:7;
      const jaw=at(sign,rand(.76,1.03),guard+blade*rand(.045,.16),rand(-.14,.1));
      const fang=at(sign,rand(.58,.76),guard+blade*rand(.364,.438),rand(.025,.136));
      const knee=lerp(q,jaw,.43);
      knee[0]-=sign*px*.037;knee[1]-=blade*rand(.043,.098);
      const base=at(sign,rand(.13,.23),tip+blade*rand(.063,.152),rand(.05,.15));
      const fangBolt=connect([q,knee,jaw],base,fang,first?4.82:5.17,fork,scale*2.39,sign,.27);
      fangBolt.fang=true;fangBolt.pair.fang=true;
      strike([ground,base],fork-.87,.54,scale*1.17,1.4,.22);
      const last=first?9.2:9.75;
      const cross=at(sign,rand(.48,.76),guard+blade*rand(.088,.29),rand(.03,.185));
      connect([high(sign),topCell(sign)],q,cross,first?7.41:7.92,last,scale*2.04,sign,.16);
    }
    strike([high(-side),topCell(-side),gem],1.94,1.16,1.69*scale,1.11);
    strike([high(side),topCell(side),gem],7.24,1.21,1.74*scale,1.19);
    for(const time of [1.55,3.10,4.75,6.50,7,8.45,9.75]){
      const sign=Math.random()<.5?1:-1;
      const live=at(sign,.081,guard+blade*rand(.17,.36),.018);
      strike([gem,heart,live,ground],time-.056,.34,1.17*scale,.78,.126);
      spray(ground,time+.284,1.35);
    }
    // Short breakdowns crawl between adjacent edges of the blade.
    for(let i=0;i<32;i++){
      const sign=i%2?1:-1;
      const t=.12+i*.3+rand(.01,.19);
      const y=rand(guard,tip-blade*.16),a=sign*blade*.024;
      const center=[cx+a*rand(2.2,5.4),y+blade*.068,blade*.031];
      strike([[cx+a,y,0],center,[cx+a,min(tip,y+blade*rand(.09,.19)),0]],t,rand(.14,.35),rand(.41,.81),.49,.31);
    }
    scene.contacts.sort((a,b)=>a.hit-b.hit);
  }

  function spray(origin,time,spread){
    const {sparks,short:s}=scene;
    for(let i=0;i<24;i++){
      const angle=rand(-PI*.93,.085);
      const speed=s*rand(.08,.77)*spread;
      sparks.push({origin,start:time+rand(-.04,.17),life:rand(.27,1.14),
        vx:speed*cos(angle),vy:speed*sin(angle),vz:s*rand(-.25,.41),size:rand(.55,1.84)});
    }
  }

  function radial(stops){
    const sprite=document.createElement('canvas');
    sprite.width=sprite.height=192;
    const c=sprite.getContext('2d'),gradient=c.createRadialGradient(96,96,0,96,96,96);
    for(const [at,col] of stops)gradient.addColorStop(at,col);
    c.fillStyle=gradient;c.fillRect(0,0,192,192);
    return sprite;
  }
  const halo=radial([[0,'#d3f2ff'],[.046,'#8dbfffed'],[.16,'#447effa6'],[.37,'#2a54dd59'],[.7,'#253ad016'],[1,'#191ad000']]);
  const soft=radial([[0,'#dbeeff'],[.14,'#aaccffba'],[.5,'#6398ff44'],[1,'#494dff00']]);
  function flare(img,x,y,rx,ry,power){
    if(power<=.004)return;
    ctx.globalAlpha=clamp(power);
    ctx.drawImage(img,x-rx,y-ry,rx*2,ry*2);
  }
  function sparkFlight(t){
    const {sparks,short:s}=scene;
    for(const {origin,start,life,vx,vy,vz,size} of sparks){
      const age=t-start;
      if(age<0||age>life)continue;
      const k=(1-exp(-age*2.4))*.417;
      const [x,y,z]=project([origin[0]+vx*k,origin[1]+vy*k+s*.19*age*age,origin[2]+vz*k]);
      const r=size*z*(.72+.26*exp(-age*6));
      const a=smooth((1-age/life)*1.7);
      flare(halo,x,y,r*9,r*9,a*.68);
      ctx.globalAlpha=a;ctx.lineWidth=r;ctx.strokeStyle='#e4f7ff';
      ctx.beginPath();ctx.moveTo(x,y);
      const trail=exp(-age*2.4)*.026*z;
      ctx.lineTo(x-vx*trail,y-vy*trail-.01*s*age);
      ctx.stroke();
    }
  }
  // Blue-black sparks on the outer channel, intense violet air just
  // outside the white core. A few particles move towards the lens.
  const chargeHalo=radial([[0,'#fff'],[.05,'#c3edfff2'],[.13,'#728cffe8'],[.32,'#503ddb80'],[.68,'#5426ba23'],[1,'#15033300']]);
  function impactLight(t){
    const {contacts,short:s,impacts,blade}=scene;
    let n=0;
    impacts.fill(-1);
    for(const {joint,metal,hit,sign,delay} of contacts){
      const age=t-hit;
      if(age<-.42||age>1.23)continue;
      const [x,y,k]=project(joint);
      const [a,b]=project(metal);
      const charge=bell((age+.039)/.17);
      const snap=bell((age-.043)/.097)+.29*bell((age-delay)/.134);
      const live=age<0?0:exp(-age*3.55)*smooth(age/.068);
      if(age>=0&&age<.93&&n<impacts.length){
        impacts[n++]=x/s;impacts[n++]=y/s;impacts[n++]=age;
      }
      const r=min(s*.372,blade*.43)*k;
      flare(chargeHalo,x,y,r*.89,r*.89,.244*charge+.173*snap);
      flare(halo,x,y,r*.25,r*.25,.34*snap+.28*live);
      ctx.save();ctx.translate(x,y);ctx.rotate(.12*sign);
      // Reflections along the optical axis, fading before the next strike.
      flare(soft,0,0,r*.48,r*.009,snap*.51);
      flare(soft,0,0,r*.011,r*.14,snap*.29);
      flare(chargeHalo,0,0,r*.048,r*.042,charge*.24+snap*.61);
      ctx.restore();
      const bounce=bell((age-.14)/.20);
      flare(halo,a,b,r*.39,r*.31,bounce*.64);
      flare(soft,a,b,r*.19,r*.009,bounce*.89);
      if(!weather)flare(chargeHalo,x,y,r*1.84,r*1.52,live*.73);
    }
  }

  // Free corona filaments run along the old path just after breakdown.
  // Their tips lag in the moving air, but the two endpoints stay anchored.
  function corona(t,root){
    if(!root.delay)return;
    const age=t-root.contact;
    if(age<0||age>1)return;
    const {points,phase,width}=root.channels[0],n=points.length-1;
    const echo=bell((age-root.delay)/.09);
    const bright=exp(-age*2.57)*smooth(age/.071)*smooth((1-age)/.25);
    const drift=(1-exp(-age*1.83))*min(28,scene.short*.046);
    for(let layer=0;layer<2;layer++){
      const sign=layer?1:-1;
      ctx.beginPath();
      for(let i=0;i<=n;i++){
        const u=i/n;
        const [x,y,z]=points[i];
        const a=(.68+.16*sin(i*.58+age*7.1))*sin(u*PI)*z*sign*drift;
        const r=phase+u*13.2+sin(u*31.-t*5.1)+layer*1.6;
        ctx.lineTo(x+a*(cos(r)+sin(i*.63+phase)*.19),y+a*(sin(r)+.18*cos(i*.76)));
      }
      stroke(width*3.3,'#572cce',bright*.24);
      stroke(width*.64,'#8acfff',bright*.67+echo*.26);
      stroke(width*.3,'#d5eaff',echo*.76);
    }
  }

  // Each leader advances in steps and keeps a dim ionised channel behind it.
  // When contact is made, a faster return stroke follows that exact path.
  function plot(root,bolt,t,energy){
    const {points,arrival,level,width,phase,birth,duration}=bolt;
    const age=t-birth;
    if(age<=0)return;
    const until=max(birth,t-.014*(1-cos(37*age+phase))*smooth((duration-age)/.073));
    let count=1;
    while(count<points.length&&arrival[count]<until)count++;
    const a=points[count-1];
    const end=count===points.length?a:lerp(a,points[count],clamp((until-arrival[count-1])/(arrival[count]-arrival[count-1])));
    const since=t-root.contact;
    const echo=bell((since-(root.delay||.19))/.118);
    const surge=bell((since-.055)/.096)+echo*.29;
    const power=energy*(level===0?1:level===1?.69:.47)*(.88+.12*sin(t*7.14+phase));
    const main=!level&&root.delay;
    if(power<.012)return;
    // Taper branches and vary thickness with depth. The head and the return
    // pulse are bright only on the short part of the channel carrying them.
    const group=level===0?12:16;
    for(let i=0;i<count;i+=group){
      const j=min(i+group,count);
      const u=(arrival[i]-birth)/duration;
      const hot=bell((t-arrival[i]-.12)/.24);
      const back=bell((since-.179*(1-u))/.072);
      const advance=bell((t-arrival[i])/.081);
      const radius=width*points[i][2]*(1-.24*level*u)*(1+.15*cos(i*1.37+phase))*(main ? .84 : 1);
      const intensity=power*(.41+hot*.54+back*.97+echo*.25+advance*.38+surge*.09);
      ctx.beginPath();ctx.moveTo(points[i][0],points[i][1]);
      for(let k=i+1;k<j;k++)ctx.lineTo(points[k][0],points[k][1]);
      const q=j===count?end:points[j];
      ctx.lineTo(q[0],q[1]);
      if(main){
        stroke(radius*(root.fang?29:18),'#4c38c6',intensity*(.023+surge*.021));
        stroke(radius*9,'#7c41ec',intensity*(.035+.027*back));
      }
      stroke(radius*11,'#2346d4',intensity*.048);
      stroke(radius*6.2,'#2d55eb',intensity*.095);
      stroke(radius*3.68,'#578cff',intensity*.26);
      stroke(radius*1.86,'#95baff',intensity*.61);
      stroke(radius*(1.+.32*back),'#f5fdff',intensity*1.26);
      if(!level){
        const r=radius*(31+9*sin(i*2.19+phase));
        flare(halo,q[0],q[1],r,r,intensity*.199);
      }
    }
    if(age<duration&&width>.61){
      const r=(level===0?23:12)*width*end[2];
      flare(halo,end[0],end[1],r,r,power*.64);
      flare(soft,end[0],end[1],r*.105,r*.105,power);
    }
  }
  function stroke(width,color,power){
    ctx.globalAlpha=clamp(power);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }

  function render(t){
    const {w,h,short:s,strikes,img,blade,cx,guard,tip,pommel,lamps,wind}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const dx=rect.left+rect.width*.5-cx,dy=rect.top+rect.height*.231-guard;
    // During a scroll or an unfinished carousel transition, the arcs follow
    // the moving contact points without re-randomising the storm.
    if(abs(dx-scene.dx)+abs(dy-scene.dy)>.35){
      scene.dx=dx;scene.dy=dy;
      for(const root of strikes)for(const bolt of root.channels)bolt.points=bolt.path.map(project);
    }
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.lineJoin=ctx.lineCap='round';
    const power=smooth(t/.74)*smooth((11.75-t)/1.74);
    const coreX=cx+dx,coreY=guard+dy;
    lamps.fill(0);
    let cursor=0,charge=0;
    for(const root of strikes){
      const age=t-root.start;
      const since=t-root.contact;
      if(age<0||since>root.fade)continue;
      const energy=smooth(age/.14)*smooth((root.fade-since)/root.fade);
      const main=root.channels[0];
      corona(t,root);
      for(const bolt of root.channels)plot(root,bolt,t,energy);
      if(main.width<1.1)continue;
      const p=main.points;
      const fraction=clamp(age/main.duration);
      const peak=bell((since-.115)/.217);
      charge=max(charge,peak);
      const strength=energy*(.45+.64*peak)*(root.streamer ? .42 : 1);
      if(cursor<lamps.length){
        const stop=main.arrival.findIndex(a=>a>t);
        const k=stop<0?p.length-1:stop;
        const q=lerp(p[k-1],p[k],clamp((t-main.arrival[k-1])/(main.arrival[k]-main.arrival[k-1])));
        lamps[cursor++]=q[0]/s;lamps[cursor++]=q[1]/s;lamps[cursor++]=strength;
        if(!weather)flare(halo,q[0],q[1],s*.62,s*.51,strength*.58);
      }
      const at=p.at(-1);
      if(fraction>.82&&!root.delay){
        flare(halo,at[0],at[1],s*.30,s*.27,peak*.93);
        flare(soft,at[0],at[1],s*.16,s*.006,peak*.78);
      }
    }
    impactLight(t);
    if(weather){
      gl.uniform3fv(weather['impact[0]'],scene.impacts);
      gl.uniform2f(weather.aspect,w/s,h/s);
      gl.uniform2f(weather.wind,wind,.013);
      gl.uniform2f(weather.blade,coreX/s,(coreY+.21*blade)/s);
      gl.uniform1f(weather.time,t);
      gl.uniform1f(weather.charge,power);
      gl.uniform3fv(weather['lamps[0]'],lamps);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    sparkFlight(t);
    const bloom=power*(.26+charge*.30+.068*sin(3.2*t));
    const r=min(s*.46,blade*.56);
    flare(halo,coreX,coreY,r,r,bloom);
    flare(soft,coreX,coreY,r*1.05,r*.013,bloom*charge);
    flare(soft,coreX,coreY,r*.067,r*.067,bloom*1.3);
    flare(halo,coreX,pommel+dy,r*.33,r*.33,power*(.34+.21*cos(5*t)));
    flare(soft,coreX,(tip+guard)*.5+dy,blade*.047,blade*.39,bloom*.46);
    const travel=(t*.7)%1;
    const contact=dy+mix(guard,tip,travel);
    flare(halo,coreX,contact,r*.41,r*.48,power*.55*sin(PI*travel));
    flare(halo,coreX,tip+dy,r*.78,r*.39,bloom);
    flare(soft,coreX,tip+dy,r*.44,r*.04,bloom*.7);
  }

  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    scene=null;
    sky.width=arcs.width=sky.height=arcs.height=1;
  }
  function tick(now){
    if(!scene)return;
    const t=max(0,(now-scene.start)/1000);
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(tick);
    if(now-scene.previous<16)return;
    scene.previous=now;
    if(reduce.matches){
      if(!scene.still){render(6.94);scene.still=true;}
      screen.style.opacity=String(.67*smooth(t/.55)*smooth((2.2-t)/.76));
    }else{
      screen.style.opacity=String(smooth(t/.4)*smooth((12-t)/1.85));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/lightning.webp"]');
    if(!img||!ctx||document.hidden)return;
    const card=img.getBoundingClientRect();
    const w=innerWidth,h=innerHeight,s=min(w,h),scale=min(devicePixelRatio||1,2,Math.sqrt(1850000/(w*h)));
    const cx=card.width?card.left+card.width*.5:w*.5;
    const blade=card.height||h*.41,y=card.height?card.top:(h-blade)*.5;
    arcs.width=Math.round(w*scale);arcs.height=Math.round(h*scale);
    ctx.setTransform(arcs.width/w,0,0,arcs.height/h,0,0);
    if(!weather)weather=initWeather();
    if(weather){
      const ratio=min(.68,Math.sqrt(325000/(w*h)));
      sky.width=Math.round(w*ratio);sky.height=Math.round(h*ratio);
      gl.viewport(0,0,sky.width,sky.height);
      gl.uniform2f(weather.seed,rand(0,45),rand(0,45));
    }
    scene={w,h,short:s,blade,cx,guard:y+blade*.231,tip:y+blade*.795,pommel:y+blade*.043,
      wing:blade*.096,img,strikes:[],sparks:[],dx:0,dy:0,focal:max(w,h)*1.25,
      contacts:[],impacts:new Float32Array(6),lamps:new Float32Array(18),wind:rand(.054,.124)*(Math.random()<.5?1:-1),previous:0};
    buildStorm();
    if(weather){
      gl.uniform1f(weather.hand,scene.side);
      gl.activeTexture(gl.TEXTURE1);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,anvil());
    }
    scene.start=performance.now();
    if(event.detail&&!reduce.matches){
      const cues=[[0,0],[.44,-scene.side*rand(.053,.139)]];
      for(const {hit,joint} of scene.contacts){
        const pan=max(-.32,min(.32,(joint[0]/w-.5)*.89));
        cues.push([hit-.11,pan*.65],[hit+.05,pan],[hit+.28,pan*.19]);
      }
      cues.push([11.88,0]);
      event.detail.start=scene.start;event.detail.pan=cues;
    }
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(tick);
  }
  document.addEventListener('armory:lightning',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
  sky.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();weather=null;});
  sky.addEventListener('webglcontextrestored',()=>{weather=null;});
})();
