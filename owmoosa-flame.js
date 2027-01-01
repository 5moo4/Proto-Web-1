(() => {
  'use strict';

  const layer=document.createElement('div');
  const flames=document.createElement('canvas'), sparks=document.createElement('canvas');
  layer.className='flame-screen';
  // Premultiplied fire and refracted background share one surface.
  layer.setAttribute('aria-hidden','true');
  layer.dataset.effect='flame';
  layer.append(flames,sparks);
  document.body.append(layer);
  const ctx=sparks.getContext('2d'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {abs,sin,cos,exp,min,max,PI,pow}=Math;
  const rand=(a,b)=>a+(b-a)*Math.random();
  const clamp=x=>max(0,min(1,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  let gl,uniforms,scene,frame;

  // The three channels carry independent velocity and density fields. A
  // repeating lattice lets the plume keep rising without wrapping the flame.
  const vertex=`
    attribute vec2 point;
    varying vec2 uv;
    void main(){
      uv=point*.5+.5;
      gl_Position=vec4(point,0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D lattice, portrait;
    uniform vec4 eruption;
    uniform float fieldEnd;
    uniform float time, aspect;
    uniform vec3 blade, seed;
    uniform vec4 ignition;

    vec3 noise(vec2 p){
      vec2 g=fract(p);
      g=g*g*(3.-2.*g);
      return texture2D(lattice,(floor(p)+g+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    float born(float x,float start,float speed){
      return start+abs(uv.x-x)*speed;
    }
    // Integrate two semi-transparent flame sheets at different depths.
    // Large eddies transport the small ones, and hot filaments fold back
    // into the gas as they detach from the source.
    vec3 turbulence(vec2 p,float t){
      vec2 v=p-vec2(0.,t);
      vec2 current=noise(v*.61+vec2(t*.08,t*.23)).rg;
      v+=current*vec2(.86,.57);
      vec3 a=noise(v+vec2(-t*.12,t*.09));
      v+=a.gb*vec2(.6,.94);
      vec3 b=noise(v*2.24+vec2(13.,-t*.37));
      v+=b.rg*vec2(.24,.27);
      vec3 c=noise(v*4.57+vec2(t*.61,t*.39));
      v+=c.gr*.106;
      vec3 d=noise(v*9.39+vec2(0.,t*.76));
      vec3 e=noise(v*20.43+d.gb*.78);
      vec3 f=noise(v*45.91+e.rb*.68);
      return a*.65+b*.32+c*.155+d*.084+e*.044+f*.023;
    }
    vec3 heat(float fuel,vec3 swirl,float rise,float power){
      float field=fuel+swirl.r*1.08+swirl.g*.36;
      field+=.027*sin(41.*swirl.b+swirl.g*19.);
      float zone=smoothstep(-.17,.08,field);
      float tongue=smoothstep(-.012,.028,field);
      float crest=bell((field-.083)*21.);
      float streak=bell((field-.26+swirl.b*.78)*27.);
      float sheet=bell((field-.28+swirl.g*.87)*5.4);
      float broken=clamp(.82+swirl.b*1.4+swirl.g*.8,.21,1.28);
      float energy=.23*zone+.095*tongue+max(0.,field)*.72+
                   (.35*crest+.36*streak)*broken+sheet*.19;
      energy*=power*(1.07-.2*rise);
      float heat=max(0.,energy-.16);
      return vec3(energy*energy*2.46,heat*heat*1.56,pow(heat,3.75)*1.27);
    }

    // A circulating front travels up both sides of the blade. Each curl
    // has its own height, depth and cooling wake, advected by the hot gas.
    vec3 updraft(vec2 b,vec3 gas,float t){
      float z=b.y;
      float twist=sign(eruption.x);
      float coil=(z*11.2-t*4.4)*twist+seed.x+gas.x*.49;
      float r=.044+.042*sin(z*5.1)+(.039+.026*z)*bell((t-6.74)*1.95);
      vec3 fire=vec3(0.);
      for(int i=0;i<2;i++){
        float angle=coil+3.14159*float(i);
        float depth=sin(angle);
        float x=cos(angle)*r;
        float edge=abs(b.x-x-.026*gas.g);
        float d=edge/(.036+.016*depth);
        float visible=mix(smoothstep(.028,.062,abs(b.x)),1.,smoothstep(-.26,.31,depth));
        float wave=bell((z-(t-1.68)*.44-.08*float(i))*5.6)+
                   bell((z-(t-5.52)*.45-.08*float(i))*4.8);
        float live=wave+.18*smoothstep(1.21,2.5,t)*(1.-smoothstep(7.,8.21,t));
        fire+=heat(.2-.59*d,gas,.1,.89)*live*visible;
        fire+=vec3(.53,.072,.004)*bell(d*.53)*live*visible;
      }
      return fire*smoothstep(-.01,.05,z)*(1.-smoothstep(.59,.67,z));
    }

    // Rays intersect two layers of fire unfurling behind the crossguard.
    // Sample the trailing tongues in the local flow of the expanding front.
    vec3 plume(vec2 b,float t,float size){
      float side=b.x<0.?-1.:1.;
      float start=2.79+.16*side*eruption.x;
      float age=t-start;
      float span=mix(.92,1.06,.5+.5*side*eruption.y);
      vec2 q=vec2(abs(b.x),b.y-.585)/size;
      float u=q.x/span;
      if(age<-.1||u>1.22||q.y< -1.3||q.y>1.1||t>9.91)return vec3(0.);
      float s=seed.y+side*4.4;
      float lift=sin(t*1.89+s)*.037+eruption.z*.032;
      float loft=smoothstep(.16,1.1,u);
      float gust=bell((t-6.72-.39*u)*2.8);
      float ageAt=age-u*(1.89+side*.15)+.10*sin(18.*u+s);
      float life=smoothstep(-.08,.41,ageAt)*(1.-smoothstep(7.33+.85*u,8.65+u,t));
      life*=1.-smoothstep(.97,1.21,u);
      if(life<.002)return vec3(0.);
      vec2 p=q*vec2(6.6,5.3)+vec2(s,seed.x);
      vec3 smoke=turbulence(p-vec2(t*.89,0.),t*.93);
      vec3 drift=turbulence((p+smoke.rg*.35)*2.44-vec2(t*2.04,0.),t*2.52);
      float arc=.146*sin(u*6.95-.27)-.296*sin(u*3.19)+.38*loft+lift*u+.117*gust*u;
      float pulse=sin(u*13.-t*2.85+s)*.039;
      float v=q.y-arc-pulse-.17*smoke.r-.037*drift.g;
      float breadth=.042+.177*pow(max(0.,sin(u*3.11)),.7)+.052*gust;
      float base=1.-smoothstep(.76,1.14,u+.134*smoke.b);
      // Curved, split wakes in the slipstream below the leading edge.
      float along=u+v*.28+v*v*.19;
      float ray=sin(along*49.+s+3.6*smoke.g+.85*drift.b);
      float fingers=.44+.49*ray+.24*drift.b;
      float vanes=abs(v+.76*breadth)/(breadth*1.51);
      float body=.10-abs(v)/breadth*.65+.15*smoke.b;
      float back=.016-.54*vanes+.34*fingers+.25*smoke.g;
      float torn=1.-smoothstep(.04,.32,v);
      float relief=smoothstep(.021,.176,u);
      float hot=life*base*relief;
      vec3 c=heat(body,drift,.06,1.08)+heat(back,smoke.grb,.05,.82)*torn;
      // Thin jets leave the shoulders, then trail off in the shear.
      float filament=v+.036*smoke.b+.021*drift.b;
      float lick=bell(filament*35.)+bell((filament+.039*drift.r+.037)*62.)*.78;
      c+=vec3(.95,.53,.16)*lick*(.77+.68*drift.b)*(.59+.42*ray);
      c*=.96+.37*smoke.b;
      c+=vec3(.91,.17,.01)*(.32*bell(v/breadth)+.17*bell(v*.28/breadth))*(1.+smoke.g);
      c+=vec3(1.,.57,.127)*bell(v*41.+2.2*drift.r)*(.17+.4*gust);
      float rim=bell((ageAt-.21)*4.)+gust;
      c+=vec3(.99,.36,.041)*bell(v/breadth)*rim*(.71+drift.b);
      return c*hot*(.84+.23*gust);
    }
    void main(){
      float t=time;
      float x=uv.x, y=uv.y;
      float side=min(x,1.-x);
      float endTime=8.08+1.22*noise(vec2(x*5.,seed.y)).b;
      float start=min(min(born(ignition.x,ignition.z,5.35),born(ignition.y,ignition.w,6.6)),
                      born(seed.z,2.38,5.2));
      float age=t-start;
      float burn=1.-smoothstep(endTime,endTime+2.55,t);
      float border=1.-smoothstep(.0,.365,side);
      float away=smoothstep(.025,.36,abs(x-.5));
      float veil=.12+.88*away;
      veil*=1.-.59*(1.-smoothstep(.5,1.,aspect))*smoothstep(.07,.26,side)*smoothstep(.6,.91,1.-y);
      float air=smoothstep(-.33,.63,age-y*2.01)*burn;
      float wind=sin(t*1.19+seed.x)*.045+sin(t*2.13+seed.y)*.019;
      float scale=clamp(aspect,.71,2.);
      float swell=(.5+.5*sin(t*2.73+seed.x))*bell((x-.106)*7.)+
                  (.5+.5*sin(t*2.26+seed.y))*bell((x-.89)*7.);
      float reach=.13+.205*away+.43*border+.25*swell;
      float rise=y/reach;
      vec2 p=vec2((x-y*wind)*scale,y);
      p+=vec2(seed.x,seed.y);

      vec3 col=vec3(0.);
      float soot=0.;
      if(age>-.5 && rise<2.48 && burn>.001){
        vec3 smoke=noise(p*vec2(9.,5.)-vec2(0.,t*.87));
        float buoyancy=smoothstep(-.14,.6,age-y*2.65+smoke.r*.38);
        float front=buoyancy*burn;
        vec3 far=turbulence(p*vec2(11.9,5.58)+vec2(17.,6.),t*1.72);
        vec3 near=turbulence(p*vec2(18.8,8.64),t*2.83);
        float fuel=.35-.94*rise-(1.-front)*.89;
        vec3 a=heat(fuel+.015+smoke.g*.54,far,rise,front*.95);
        vec3 b=heat(fuel*.96+smoke.r*.45,near,rise,front);
        float envelope=1.-smoothstep(.79,1.44,rise);
        float glow=bell((fuel+far.g*.21)*3.14)*.14;
        vec3 curls=heat(fuel-.11+far.b*.32+near.g*.31,near.bgr,rise,front);
        col+=(b+a*(1.-min(1.,b.g)*.74)+curls*.69+vec3(.91,.13,.016)*glow*front)*envelope*veil;
        float ember=(.58+.23*far.r)*air*exp(-rise*1.7)*veil;
        col+=vec3(.44,.065,.003)*ember;
        soot=clamp((.23+.31*far.b+.25*near.g)*front*envelope*away,0.,.52);
      }
      // Local co-ordinates of the actual card. Its tip, edges and guard
      // ignite at different instants, leaving the metal core visible.
      vec2 b=(uv-blade.xy)*vec2(aspect,1.)/blade.z;
      float dist=abs(b.x), z=b.y;
      float charge=smoothstep(.02,.41,t)*(1.-smoothstep(8.96,11.45,t));
      float size=clamp(min(1.09,aspect/blade.z*.486),.276,1.12)*eruption.w;
      col+=plume(b,t,size)*smoothstep(.028,.122,dist);
      float shock=bell((t-2.93)*4.2)+bell((t-6.67)*3.95);
      float refraction=0.;
      vec3 background=vec3(0.);
      vec2 tex=vec2(.49+b.x/.7466,.795-z);
      vec2 shift=vec2(0.);
      if(dist<.58 && z>-.28 && z<1.5){
        float trail=smoothstep(-.12,.22,t*.83-z);
        float intensity=(1.+.17*sin(t*6.3)+.11*sin(t*11.5+seed.x))*charge*trail;
        float handle=1.-.87*smoothstep(.5,.63,z);
        float glow=exp(-dist*7.7)*bell((z-.32)*2.42);
        float tip=exp(-length(b)*15.)*(1.+1.9*bell((t-.23)*4.));
        float core=bell((dist-.022)*110.)*smoothstep(-.02,.044,z)*(1.-smoothstep(.54,.6,z));
        col+=vec3(.30,.085,.006)*(glow+tip)*intensity+vec3(.71,.37,.086)*core*intensity;
        col+=vec3(.96,.225,.023)*shock*exp(-length(b-vec2(0.,.59))*7.2);
        if(dist<.239 && z>-.016 && z<.96){
          vec3 flick=turbulence(b*vec2(31.,14.)+seed.xy,t*3.94);
          float jet=.18-abs(dist-.041)*9.+flick.b*.22;
          float edge=smoothstep(.012,.041,dist);
          float alive=smoothstep(-.014,.061,z)*(1.-smoothstep(.71,.946,z));
          col+=heat(jet, flick,dist*3.,.89)*edge*alive*intensity*handle*.57;
          col+=updraft(b,flick,t);
          // Index of refraction falls in the rising, low-density air.
          refraction=smoothstep(.009,.05,dist)*(1.-smoothstep(.117,.233,dist))*
                     smoothstep(.01,.079,tex.y)*(1.-smoothstep(.61,.8,tex.y))*intensity;
          refraction=clamp(refraction*.88,0.,1.);
          shift=(flick.rb+.21*flick.gb)*vec2(.012,.008)*refraction*(1.+.78*shock);
        }
      }
      float stamp=(1.-smoothstep(.152,.236,dist))*smoothstep(.018,.091,tex.y)*(1.-smoothstep(fieldEnd-.061,fieldEnd,tex.y));
      if(stamp>.0){
        background=texture2D(portrait,tex+shift).rgb;
        // Heat travels into the original iron-red seams of the rock.
        float cracks=smoothstep(.07,.33,background.r-1.42*background.g);
        float radius=length(b*vec2(1.,1.53));
        float fire=smoothstep(.74,.83,tex.y)*smoothstep(.15,.52,t-3.75*radius);
        float ripple=bell((t-6.58-radius*1.7)*5.)+.63*bell((t-.54-radius*3.7)*4.);
        col+=fire*cracks*charge*vec3(1.59,.42,.051)*(.79+ripple);
      }
      float glow=air*away*exp(-y*2.83);
      col+=vec3(.16,.036,.004)*glow;
      vec3 radiance=1.-exp(-col*vec3(1.55,1.26,1.37));
      float alpha=max(soot*.58,max(radiance.r,max(radiance.g,radiance.b)));
      vec3 hot=background+(1.-background)*radiance;
      gl_FragColor=mix(vec4(radiance,alpha),vec4(hot,1.),stamp*charge);
    }`;
  function renderer(){
    gl=flames.getContext('webgl',{alpha:true,depth:false,antialias:false,premultipliedAlpha:true});
    if(!gl||gl.isContextLost()||location.protocol==='file:')return null;
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const part=gl.createShader(type);
      gl.shaderSource(part,source);gl.compileShader(part);gl.attachShader(program,part);gl.deleteShader(part);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
    gl.useProgram(program);
    const slot=gl.getAttribLocation(program,'point');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,2,gl.FLOAT,false,0,0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const field=new Uint8Array(256*256*4);
    for(let i=0;i<field.length;i++)field[i]=Math.random()*256;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,field);
    gl.uniform1i(gl.getUniformLocation(program,'portrait'),1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return Object.fromEntries(['aspect','time','blade','seed','ignition','eruption','fieldEnd'].map(k=>[k,gl.getUniformLocation(program,k)]));
  }

  function texture(stops){
    const c=document.createElement('canvas'), brush=c.getContext('2d');
    c.width=c.height=128;
    const g=brush.createRadialGradient(64,64,0,64,64,64);
    for(const [at,color] of stops)g.addColorStop(at,color);
    brush.fillStyle=g;brush.fillRect(0,0,128,128);
    return c;
  }
  const halo=texture([[0,'#ffdb8c'],[.11,'#ff7c26ce'],[.38,'#fa4d0a70'],[.71,'#ce270b1e'],[1,'#b5000000']]);
  const flare=texture([[0,'#fffde4'],[.16,'#fff5ae'],[.35,'#ffac4ede'],[.61,'#ff581c75'],[1,'#fb370000']]);
  function glow(sprite,x,y,radius,intensity,ry=radius){
    if(intensity<.009)return;
    ctx.globalAlpha=clamp(intensity);
    ctx.drawImage(sprite,x-radius,y-ry,radius*2,ry*2);
  }
  function groundTime(x){
    const {left,right,a,b,middle}=scene;
    return min(a+abs(x-left)*5.35,b+abs(x-right)*6.6,2.38+abs(x-middle)*5.2);
  }
  // Coordinates on the foreshortened stone surface, measured from the
  // sword point. Child fissures start only once the molten front arrives.
  function splitStone(){
    const lines=[], vents=[];
    function fork(x,y,theta,radius,width,birth,depth){
      const n=Math.ceil(radius*153)+3;
      const branch=Math.floor(n*rand(.39,.67));
      let drift=0;
      for(let i=0;i<n;i++){
        const u=i/n,len=radius/n*rand(.68,1.38);
        drift=drift*.69+rand(-.53,.53);
        const a=theta+drift+rand(-.76,.76);
        const X=x+cos(a)*len,Y=y+sin(a)*len*.58+len*.222;
        if(Y<-.018||Y>.21||abs(X)>.261)break;
        const thick=width*rand(.33,1.39)*(1-.73*u),dt=len*4.73;
        lines.push({x,y,X,Y,thick,birth,dt,phase:rand(0,2*PI)});
        if(depth>0&&(i===branch||i===Math.floor(n*.79))){
          fork(X,Y,theta+(i===branch?1:-1)*rand(.6,1.34),radius*rand(.27,.49),thick*.63,birth+dt,depth-1);
        }
        if((i+2)%7===0&&depth>0)vents.push({x:X,y:Y,birth:birth+dt,k:thick});
        x=X;y=Y;birth+=dt;
      }
    }
    for(const a of [-.34,.22,.88,1.54,2.13,2.79,3.41]){
      fork(0,0,a+rand(-.17,.17),rand(.215,.327),rand(.0028,.0054),rand(.27,.62),2);
    }
    if(!vents.length)vents.push({x:0,y:0,birth:.29,k:.003});
    return {lines,vents};
  }
  function furnace(t,card){
    const {lines,vents}=scene.rock;
    const {x,y,height:h}=card;
    const drain=smooth((10.57-t)/1.95);
    const end=scene.gallery ? .113 : .184;
    if(!drain)return;
    const burst=exp(-pow((t-6.66)/.25,2));
    ctx.save();ctx.translate(x,y);
    ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
    for(const v of vents){
      const age=t-v.birth;
      if(age<0)continue;
      const k=clamp(120*v.k)*drain*smooth((end-v.y)/.056);
      const heat=exp(-age*4)+.39+burst;
      glow(halo,v.x*h,v.y*h,h*(v.k*14+.018),k*heat,h*(v.k*10+.009));
    }
    for(const e of lines){
      const age=t-e.birth;
      if(age<0)continue;
      const k=clamp(age/e.dt);
      const pulse=exp(-age*5)+.17*sin(t*4+e.phase*.35+e.birth*7)+burst*.78;
      const a=drain*smooth((end-e.y)/.062)*smooth((.254-abs(e.x))/.12)*
        smooth((age+.035)/.09)*clamp(.56-abs(e.x)*.57-e.y*1.24+pulse*.85);
      if(a<.02)continue;
      ctx.beginPath();ctx.moveTo(e.x*h,e.y*h);ctx.lineTo((e.x+(e.X-e.x)*k)*h,(e.y+(e.Y-e.y)*k)*h);
      ctx.strokeStyle='#ff3307';ctx.globalAlpha=a*.61;ctx.lineWidth=max(.65,h*e.thick*1.85);ctx.stroke();
      if(h*e.thick>.51||pulse>.62){
        ctx.strokeStyle=pulse>.53?'#fff5ab':'#ff7a17';ctx.globalAlpha=a;
        ctx.lineWidth=max(.43,h*e.thick*.47);ctx.stroke();
      }
    }
    glow(halo,0,0,h*.25,drain*(.35+.46*burst)*smooth(t*3),h*.075);
    ctx.restore();
  }

  // Pieces of the brittle shell are ejected from the hot vents and guard.
  // Every ember has a depth, ballistic trajectory and two axes of spin.
  function ejecta(){
    const rocks=[], {rock,hand,w}=scene;
    for(const [when,count,guard] of [[.95,22,0],[1.94,18,0],[2.91,65,1],[3.63,25,1],
        [5.2,37,0],[6.65,86,0],[6.76,62,1],[8.12,26,0]]){
      for(let i=0;i<(w<650?count*.72:count);i++){
        const side=rand(-1,1)>0?1:-1, near=i%7===0, source=rock.vents[Math.floor(rand(0,rock.vents.length))];
        const speed=rand(.16,.49)*(near?1.16:1);
        const fat=rand(.62,1.34);
        // Two irregular end caps on a broken basalt prism.
        const verts=[[0,-1.6,0],[.83,-.37,.41],[-.13,-.16,-.85],[-.88,-.1,.41],[.14,1.21,.11]];
        rocks.push({birth:when+rand(-.054,.17)+side*hand*.039,
          x:guard?.077*side:source.x,y:guard?-.59:source.y,
          vx:side*speed,vy:guard?rand(-.29,.015):-rand(.22,.76),vz:near?rand(.23,.49):rand(-.29,.12),
          r:rand(.0007,.0033)*(near?rand(1.55,2.45):1),life:rand(.57,1.81),
          spin:side*rand(2.9,10.7),phase:rand(0,6.28),guard,
          verts:verts.map(([x,y,z])=>[x*fat,y*rand(.64,1.34),z*rand(.71,1.36)])});
      }
    }
    return rocks.sort((a,b)=>a.vz-b.vz);
  }
  const faces=[[0,1,2],[0,2,3],[0,3,1],[4,2,1],[4,3,2],[4,1,3]];
  function coal(r,x,y,size,age,heat,fade){
    const turn=age*r.spin, c=cos(turn),s=sin(turn), C=cos(turn*.72+r.phase),S=sin(turn*.72+r.phase);
    const pts=r.verts.map(([a,b,d])=>{
      const h=b*C-d*S,z=b*S+d*C;
      return [x+(a*c-z*s)*size,y+h*size,(a*s+z*c)*size];
    });
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=fade;
    for(const f of faces){
      const [p,q,m]=[pts[f[0]],pts[f[1]],pts[f[2]]];
      const a=q[0]-p[0],b=q[1]-p[1],d=q[2]-p[2],u=m[0]-p[0],v=m[1]-p[1],w=m[2]-p[2];
      const z=a*v-b*u;if(z<=0)continue;
      const nx=b*w-d*v,ny=d*u-a*w;
      const light=clamp((ny*.78+nx*(r.vx>0?-.57:.57)+z*.31)/Math.hypot(nx,ny,z));
      const hot=clamp((.11+light*.87+max(0,.45-age))*heat);
      ctx.fillStyle='rgb('+(26+hot*229|0)+','+(10+hot*hot*146|0)+','+(6+hot*hot*hot*56|0)+')';
      ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.lineTo(m[0],m[1]);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(255,102,18,'+clamp(.98*heat)+')';ctx.lineWidth=.55;ctx.stroke();
    }
    ctx.globalCompositeOperation='lighter';
  }
  function burst(t,card){
    const {w,h,rocks,hand}=scene,{x:X,y:Y,height}=card;
    const scale=min(max(height,.79*min(w,h)),w*1.47);
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const r of rocks){
      const age=t-r.birth;
      if(age<=0||age>r.life)continue;
      const flight=(1-exp(-age*.78))/.78;
      const zoom=1/(1-r.vz*age);
      const tilt=hand*sin(t*2.17+r.phase)*.019*age;
      const gravity=r.guard?.21:.54;
      const x=X+(height*r.x+scale*(r.vx*flight+tilt))*zoom;
      const y=Y+height*r.y+scale*(r.vy*flight+gravity*age*age)*zoom;
      if(x< -28||x>w+28||y< -28||y>h+28)continue;
      const radius=max(.61,r.r*scale)*zoom;
      const fade=smooth((r.life-age)/.37)*smooth(age/.041);
      const heat=(.81+.19*sin(age*r.spin*2+r.phase))*fade*(1.21-.77*age/r.life);
      glow(halo,x,y,radius*7.5,heat*.55);
      if(radius>2.16)coal(r,x,y,radius,age,heat,fade);
      else{
        const vx=r.vx*(1-flight*.78),vy=r.vy*(1-flight*.78)+age*2*gravity;
        const blur=.021*scale*zoom;
        ctx.globalAlpha=clamp(heat);
        ctx.strokeStyle=age<.23?'#ffe499':'#ff7724';ctx.lineWidth=max(.63,radius*.91);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-vx*blur,y-vy*blur);ctx.stroke();
        glow(flare,x,y,radius*1.77,heat*1.14);
      }
    }
    ctx.restore();
  }

  function makeSpark(i){
    const blade=i%4===0;
    const x=blade?rand(-.045,.045):(Math.random()<.5?1:-1)*rand(.1,.53)+.5;
    const z=rand(-1,.76), magnification=1/(1-.8*z);
    const dark=Math.random()<.09;
    const start=blade?rand(.03,.69):groundTime(x);
    const birth=start+rand(0,8.9-start);
    return {x,blade,z,birth,dark,magnification,phase:rand(0,PI*2),y:rand(.03,.62),
      life:rand(1.2,3.9),speed:rand(.12,.34),sway:rand(.013,.067),
      drift:rand(-.048,.048),spin:rand(3,11),size:rand(.49,1.86)*magnification};
  }
  function fly(t,card){
    const {particles,w,h,short}=scene;
    ctx.globalCompositeOperation='lighter';
    for(const m of particles){
      const age=t-m.birth;
      if(age<0||age>m.life)continue;
      const {magnification:mag,phase,spin,size,blade}=m;
      const x0=blade?card.x+card.height*m.x:w*m.x;
      const y0=blade?card.y-card.height*m.y:h+3;
      const wave=age*2.22+phase;
      const x=x0+short*mag*(m.sway*(sin(wave)-sin(phase))*.55+m.drift*age);
      const y=y0-h*m.speed*mag*age*(.91+.052*sin(age*2.37+phase));
      if(x< -50||x>w+50||y< -50)continue;
      const brightness=smooth(age/.16)*smooth((m.life-age)/.91);
      const flicker=.64+.36*cos(phase+age*spin);
      const k=brightness*flicker;
      const radius=size*(.87+.33*abs(cos(age*spin*.62+phase)));
      if(m.dark){
        ctx.globalCompositeOperation='source-over';
        ctx.globalAlpha=brightness*.59;ctx.fillStyle='#201515';
        ctx.beginPath();ctx.ellipse(x,y,radius*.64,radius*1.79,age*spin,0,2*PI);ctx.fill();
        ctx.globalCompositeOperation='lighter';
        continue;
      }
      const blur=mag>1.8;
      const drift=short*mag*(1.11*m.sway*cos(wave)+m.drift);
      const tilt=Math.atan2(drift,h*m.speed*mag);
      const streak=h*m.speed*mag*.009+radius*1.45;
      glow(halo,x,y,radius*(blur?10:7.5),k*.63);
      ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
      glow(flare,0,0,radius*(blur?2.15:1.21),k*(blur?.7:1.5),streak*1.28);
      if(!blur&&k>.15){
        ctx.globalAlpha=clamp(k*1.21);
        ctx.fillStyle=flicker>.66?'#ffdd82':'#ff6515';
        ctx.beginPath();ctx.ellipse(0,0,radius*.33,streak*.47,.14*sin(wave),0,PI*2);ctx.fill();
      }
      ctx.restore();
    }
  }
  function bladeLight(t,card){
    const {x,y,height}=card;
    const warm=smooth(t/.24)*smooth((11.24-t)/2.14);
    const sweep=smooth(t/.93);
    const pulse=warm*exp(-pow((t-.89)/.25,2));
    const flick=warm*(.69+.13*sin(t*6.3)+.08*sin(t*11.5));
    ctx.globalCompositeOperation='lighter';
    const guard=y-height*.591;
    glow(halo,x,guard,height*.64,flick*.16);
    glow(halo,x,y,height*.62,flick*.24);
    glow(halo,x,y-height*sweep*.591,height*.26,pulse*.54+warm*(1.-sweep)*.74);
    glow(flare,x,guard,height*.71,pulse*.82,height*.012);
    glow(halo,x,guard,height*.17,pulse*.45);
    for(const side of [-1,1]){
      const edge=x+height*side*.081;
      glow(halo,edge,guard,height*.106,(.46+.33*sin(t*6.31+side))*flick*sweep);
      glow(flare,edge,guard,height*.022,(.54+.33*sin(t*6.31+side))*flick*sweep);
    }
    if(!uniforms)glow(halo,x,y-.29*height,.122*height,flick,.51*height);
  }

  // CPU fallback advects a low-resolution temperature buffer with a cooling
  // plume, rather than requiring a video or animated image asset.
  function cpuField(){
    const c=document.createElement('canvas');
    const w=c.width=max(2,min(334,Math.round(scene.w*.49))),h=c.height=196;
    const brush=c.getContext('2d');
    return {c,w,h,brush,temp:new Float32Array(w*h),image:brush.createImageData(w,h),
      ignition:Array.from({length:w},(_,i)=>groundTime(i/w))};
  }
  function simulate(t,card,paint=true){
    const {w,h,brush,c,image,temp,ignition}=scene.cpu;
    const age=smooth((10.41-t)/2.34);
    for(let x=0;x<w;x++){
      const side=abs(2*x/w-1);
      const flicker=.89+.26*sin(x*.29+t*5.2)+.21*sin(x*.4-t*3.84);
      temp[(h-1)*w+x]=age*smooth((t-ignition[x])/.63)*(.09+side*.99)*rand(.79,1.37)*flicker;
    }
    for(let y=0;y<h-1;y++)for(let x=0;x<w;x++){
      const i=x+y*w, j=i+w;
      const wind=Math.round((sin(y*.19+t*3.2)+cos(x*.31-t*1.34))*.81+rand(-1.1,1.1));
      const a=(y+1)*w+max(0,min(w-1,x+wind));
      const below=min(a+w,(h-1)*w+(a%w));
      const v=temp[i]=max(0,temp[j]*.15+temp[a]*.65+temp[below]*.20-rand(.001,.022));
      if(!paint)continue;
      const k=i*4;
      image.data[k]=255;image.data[k+1]=v*220;image.data[k+2]=v*v*94;image.data[k+3]=v*v*535;
    }
    // The same shoulder fronts feed the fallback's temperature grid.
    if(t>2.69&&t<9.82){
      const span=min(1.1*card.height,scene.w*.48);
      for(const side of [-1,1]){
        for(let i=0;i<w/2;i++){
          const u=i*2/w;
          const k=smooth((t-2.72-side*scene.hand*.11-u*1.89)/.41)*smooth((8.65+u-t)/1.55)*
            smooth(u/.18)*smooth((1-u)/.22);
          if(!k)continue;
          const r=scene.hand*side;
          const curl=sin(t*2.63+u*13.2+r)*.048+cos(t*5-u*27+r)*.027+sin(t*6+u*54)*.017;
          const arc=.15*sin(u*6.95-.27)-.28*sin(u*3.19)+.38*smooth((u-.16)/.94)+curl;
          const x=Math.round((card.x+u*span*side)/scene.w*w);
          const y=Math.round((card.y-.585*card.height-arc*span)/scene.h*h);
          if(x>=0&&x<w&&y>=0&&y<h)temp[y*w+x]=k*rand(.24,.87);
        }
      }
    }
    if(!paint)return;
    brush.putImageData(image,0,0);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=.87;
    ctx.drawImage(c,0,0,w,h-1,0,0,scene.w,scene.h);
  }

  function render(t){
    const {img,w,h}=scene, bounds=img.getBoundingClientRect();
    if(!bounds.height)return;
    const card={x:bounds.left+bounds.width*.49,y:bounds.top+bounds.height*.795,height:bounds.height};
    ctx.clearRect(0,0,w,h);
    if(uniforms){
      gl.uniform1f(uniforms.time,t);
      gl.uniform3f(uniforms.blade,card.x/w,1-card.y/h,card.height/h);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }else{
      if(reduce.matches)for(let j=0;j<52;j++)simulate(3.3+j*.027,card,false);
      simulate(t,card);
    }
    furnace(t,card);
    bladeLight(t,card);
    fly(t,card);
    burst(t,card);
  }
  function draw(now){
    if(!scene)return;
    const t=max(0,(now-scene.start)/1000);
    if(document.hidden||t>=(reduce.matches?2.2:12)){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<(uniforms?16:31))return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.94);scene.still=true;}
      layer.style.opacity=String(.68*smooth(t/.56)*smooth((2.2-t)/.8));
    }else{
      layer.style.opacity=String(smooth(t/.1)*smooth((12-t)/1.53));
      render(t);
    }
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    scene=null;
    layer.classList.remove('is-active');
    sparks.width=sparks.height=flames.width=flames.height=1;
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/flame.webp"]');
    if(!ctx||document.hidden||!img)return;
    const w=innerWidth,h=innerHeight;
    const gallery=!document.documentElement.classList.contains('cinematic')&&!document.documentElement.classList.contains('awarded');
    scene={w,h,img,gallery,short:min(w,h),left:rand(.013,.18),right:rand(.81,.992),middle:rand(.34,.66),
      a:rand(.46,1.37),b:rand(.46,1.37),last:0};
    const hand=scene.hand=rand(-1,1)<0?-1:1;
    scene.rock=splitStone();
    scene.rocks=ejecta();
    const ratio=min(devicePixelRatio||1,2,Math.sqrt(1620000/(w*h)));
    sparks.width=Math.round(w*ratio);sparks.height=Math.round(h*ratio);
    ctx.setTransform(sparks.width/w,0,0,sparks.height/h,0,0);
    if(!uniforms)uniforms=renderer();
    if(uniforms){
      const scale=min(1.4,Math.sqrt(954000/(w*h)));
      flames.width=Math.round(w*scale);flames.height=Math.round(h*scale);
      gl.viewport(0,0,flames.width,flames.height);
      gl.uniform1f(uniforms.aspect,w/h);
      gl.uniform3f(uniforms.seed,rand(1,60),rand(1,60),scene.middle);
      gl.uniform4f(uniforms.ignition,scene.left,scene.right,scene.a,scene.b);
      gl.uniform1f(uniforms.fieldEnd,scene.gallery ? .928 : .99);
      gl.uniform4f(uniforms.eruption,hand*rand(.61,1.22),rand(-1,1),rand(-1,1),rand(.91,1.08));
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    }else scene.cpu=cpuField();
    scene.particles=Array.from({length:w<650?345:670},(_,i)=>makeSpark(i)).sort((a,b)=>a.z-b.z);
    scene.start=performance.now();
    if(event.detail&&!reduce.matches){
      event.detail.start=scene.start;
      const side=(scene.a<scene.b?-1:1)*rand(.12,.23);
      event.detail.pan=[[0,0],[1.06,side],[2.04,-side],[2.68,0],[3.11,-.19*hand],[3.89,.17*hand],
        [5.16,0],[6.33,-.13*hand],[6.99,.22*hand],[8.14,side],[9.36,-side*.72],[11.88,0]];
    }
    layer.style.opacity='0';
    layer.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  flames.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();uniforms=null;});
  flames.addEventListener('webglcontextrestored',()=>{uniforms=null;});
  document.addEventListener('armory:flame',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);
  window.addEventListener('pagehide',stop);
  reduce.addEventListener('change',stop);
})();
