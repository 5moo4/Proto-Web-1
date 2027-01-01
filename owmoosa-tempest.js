(() => {
  'use strict';
  const screen=document.createElement('div');
  const sky=document.createElement('canvas'),weather=document.createElement('canvas');
  screen.className='tempest-screen';
  screen.dataset.effect='tempest';
  screen.setAttribute('aria-hidden','true');
  screen.append(sky,weather);
  document.body.append(screen);

  const ctx=weather.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {cos,sin,sqrt,exp,min,max,PI,pow,abs}=Math;
  const random=(a,b)=>a+(b-a)*Math.random(),tau=2*PI;
  const clamp=x=>min(1,max(0,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
  const bell=x=>exp(-x*x);
  const fract=x=>x-Math.floor(x);
  let scene,frame,gl,uniforms;

  const vertex=`
    attribute vec2 point;
    varying vec2 uv;
    void main(){
      gl_Position=vec4(point,0.,1.);
      uv=point*vec2(.5,-.5)+.5;
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D grain,portrait;
    uniform float time,hand,gust,flash,spin,wave,burst;
    uniform vec2 seed,view;
    uniform vec3 blade;

    float bell(float x){return exp(-x*x);}
    mat2 turn(float a){
      float c=cos(a),s=sin(a);return mat2(c,s,-s,c);
    }
    // Layers xy and zw are two independent 3D fields. Adjacent z slices
    // share samples so the shape evolves continuously between depths.
    vec2 field(vec3 p){
      vec3 g=fract(p);
      g=g*g*(3.-2.*g);
      vec3 cell=floor(p);
      vec2 xy=cell.xy+cell.z*vec2(37.,17.)+g.xy;
      vec4 v=texture2D(grain,(xy+.5)/256.);
      return mix(v.xz,v.yw,g.z)-.5;
    }
    vec2 fbm(vec3 p){
      vec2 sum=vec2(0.);
      float amp=.64;
      for(int k=0;k<6;k++){
        vec2 v=field(p);
        sum+=v*amp;
        p.xy=mat2(1.76,1.08,-1.08,1.76)*p.xy+v*.63;
        p.z=2.04*p.z+.23;
        amp*=.53;
      }
      return sum;
    }
    vec4 layer(vec3 color,float alpha){return vec4(color*alpha,alpha);}
    vec4 over(vec4 a,vec4 b){return a+(1.-a.a)*b;}

    // The cloud deck is seen from underneath. The horizon tilts with
    // the gust and the inner wall overtakes the broad outer arms.
    vec4 ceiling(vec2 b,float t){
      float blink=smoothstep(.38,2.45,t)*(1.-smoothstep(8.7,11.68,t));
      float yaw=hand*(.119+.033*sin(seed.y+.87*t))+.073*sin(seed.x);
      vec2 p=turn(yaw)*(b-vec2(.018*sin(seed.x+t),.643+.014*sin(t*.73+seed.x)));
      p*=vec2(1.,2.12)*clamp(blade.z/min(view.x,view.y)*1.14,.58,1.);
      p.y+=.009*cos(t*.86+seed.x);
      float radius=length(p);
      float r=max(.003,radius);
      float angle=hand*(.218*t+1.86*log(.67+r)+.066*gust+.066*spin/(.64+r))+seed.y;
      vec2 axis=turn(angle)*p;
      vec2 dir=axis/r;
      vec3 q=vec3(axis*4.85+seed,t*.254);
      vec2 warp=field(q*.82);
      vec2 a=fbm(q+vec3(warp*1.78,0.));
      vec2 sweep=turn(hand*(2.09*log(.68+r)+.132*t)+seed.x)*axis;
      vec2 jet=fbm(vec3(sweep*vec2(5.4,11.3)+seed+.89*a+.48*warp,t*.44));
      vec2 detail=fbm(vec3(turn(hand*t*.205)*p*24.1+seed+.87*jet+.73*a,t*.49));
      float erosion=.65*a.x+.39*jet.y+.33*warp.x+.24*detail.y;
      float rim=.273+.031*sin(seed.y)+.023*gust+.08*wave+.052*sin(seed.x+dir.x*2.1+dir.y*3.);
      float depth=r-rim+.186*erosion+.055*jet.x;
      float arm=sweep.y/r+.41*a.y;
      float lump=.24+.22*arm*arm+.98*erosion+.23*jet.x+.42*bell((depth-.108)*4.8);
      float cover=smoothstep(-.058,.051,depth)*smoothstep(.014,.71,lump+.18*detail.x);
      float wall=bell((depth-.084)*4.2);
      float light=smoothstep(-.33,.44,.70*jet.x+.82*a.y+.52*warp.y+.23*arm+.41*detail.x);
      float edge=bell((depth-.037)*10.)*(.49+.64*light);
      float silver=smoothstep(.06,.47,erosion+.38*jet.x);
      float up=1.-smoothstep(.43,1.84,r);
      float sun=bell((dir.x-.66)*2.46)*bell((dir.y+.52)*1.55);
      float source=dot(p/vec2(.36,.31),normalize(vec2(.5*hand,1.)));
      float energy=blink*(.34+.51*flash+.67*wave);
      vec3 color=mix(vec3(.021,.025,.057),vec3(.265,.28,.372),light);
      color+=vec3(.36,.4,.49)*silver*(.66+.47*up);
      color+=vec3(.27,.294,.37)*(detail.x+.54*detail.y+.39*jet.y)*(.78+.49*wall);
      color=max(color,vec3(.024,.023,.046));
      color+=vec3(.36,.39,.51)*bell((lump-.39)*5.)*light;
      color+=vec3(.67,.7,.89)*edge*max(.05,.46+.45*sun+.32*source);
      color+=vec3(.28,.23,.64)*flash*(sun+.15+.21*light)*up;
      float front=t-.32-.75*min(2.,r)+.69*warp.y+.21*arm;
      float age=smoothstep(-.21,1.48,front)*(1.-smoothstep(8.85,11.62,t-.35*r+.38*erosion));
      float gap=bell(b.x*10.3)*smoothstep(.02,.3,b.y)*(1.-smoothstep(.65,.87,b.y));
      float low=smoothstep(-.49,.44,b.y);
      vec4 high=layer(color,age*(.84*cover+.075)*(.72+.28*low)*(1.-.94*gap));
      // Light scatters in vertical sheets underneath the break in the
      // ceiling. Its origin moves along the rim, keeping the hilt in shadow.
      vec2 ray=b-vec2(.18*hand,.774);
      float spread=max(.06,.33-ray.y*.81);
      vec2 column=vec2((ray.x+.19*ray.y*hand)/spread,ray.y*.68);
      vec2 curtain=fbm(vec3(column*vec2(6.,1.)+seed+vec2(.4*sin(t*1.21),-.5*t),t*.24));
      float shaft=smoothstep(-.24,.47,curtain.y+.23*curtain.x)*bell(column.x*.94);
      float mist=energy*bell((b.y-.566)*3.28)*(.49*shaft+.39*bell(depth*8.)+.26*edge)*(1.-.87*gap);
      return over(layer(vec3(.61,.66,1.),min(.68,mist)),high);
    }
    // A tapered, twisting column with independently lit sections on
    // both sides of the steel. The leeward bank is seen through the spray.
    vec4 vortex(vec2 b,float t){
      float height=b.y;
      float lift=clamp(height,0.,1.);
      float radius=.077+.086*lift+.378*lift*lift+.026*gust+.102*wave*lift;
      float centre=sin(6.1*height-t*1.12+seed.x)*radius*.20+.021*sin(12.*height+t*.91);
      float x=(b.x-centre)/radius;
      if(abs(x)>2.55||height<-.155||height>1.36)return vec4(0.);
      float age=smoothstep(-.19,.74,t-height*1.43)*(1.-smoothstep(8.49,10.6,t-height*1.16));
      float base=smoothstep(-.12,.066,height)*(1.-smoothstep(.64,.96,height));
      float edge=1.-smoothstep(1.65,2.5,abs(x));
      float trans=1.;
      vec3 outColor=vec3(0.);
      float h=height*15.7-4.27*lift*lift;
      float metal=bell(b.x*23.)*smoothstep(-.012,.1,height)*(1.-smoothstep(.8,.89,height));
      for(int i=0;i<6;i++){
        float z=1.39-.554*float(i);
        float y=height+z*radius*(.176+.14*(.48-height));
        vec2 section=vec2(x,z);
        float r=length(section);
        float theta=hand*(spin-h-(y-height)*11.5)+seed.y;
        vec2 radial=vec2(sin(theta),cos(theta));
        vec2 flow=turn(hand*(spin+.55*r-1.12*y))*section;
        vec3 q=vec3(flow*1.47+seed,(y-spin*.067)*7.37);
        q.yz+=field(q*.69)*1.27;
        vec2 n=fbm(q);
        float d=length(section-radial*(1.05+.31*n.y));
        float d2=length(section+radial*.93);
        float band=bell(d*1.92)+.57*bell(d2*2.34)+.24*bell((r-1.)*1.96);
        float fill=band+1.17*n.x+.43*n.y;
        float density=smoothstep(.35,.93,fill)*(1.-smoothstep(.76,2.14,r));
        float key=clamp(.34-.21*hand*x+.88*n.y+.55*n.x+.1*z,0.,1.);
        float glow=bell((r-.69)*1.6)*(.61+.39*sin(y*17.-spin*1.47));
        vec3 color=mix(vec3(.065,.064,.119),vec3(.722,.754,.886),key);
        color+=vec3(.41,.32,.85)*glow*(.31+flash*.8+wave*.34);
        color+=vec3(.61,.61,.67)*bell((fill-.53)*5.2)*(.17+key*.81);
        float visible=1.-metal*(z<0.?1.:.73);
        float alpha=density*visible*.74;
        outColor+=trans*alpha*color;
        trans*=1.-alpha;
      }
      return vec4(outColor,1.-trans)*age*base*edge*.94;
    }
    // On each downburst a rolling front of water sweeps away from
    // the point. Its passage is delayed at different depths.
    vec4 outflow(vec2 b,float dt){
      if(dt<-.12||dt>1.56)return vec4(0.);
      float v=clamp(dt/1.55,0.,1.);
      vec2 ground=(b-vec2(0.,.017))*vec2(1.,3.65);
      float r=length(ground);
      float d=r-.084-1.5*v+.37*v*v;
      vec2 n=fbm(vec3(ground*7.3+seed,dt*1.74));
      vec2 f=fbm(vec3(ground*vec2(8.,19.)+n*2.1+seed,dt*.84));
      float body=bell((d+.091*n.x+.058*f.y)*10.)*smoothstep(-.26,.41,.15+n.x+.72*f.y);
      float crest=bell((d+.034+.059*f.x+.13*n.y)*46.);
      float head=smoothstep(-.09,.183,dt)*(1.-smoothstep(.53,1.52,dt));
      head*=1.-.96*bell(b.x*18.)*smoothstep(.0,.08,b.y);
      vec3 color=mix(vec3(.32,.28,.54),vec3(.91,.94,1.),smoothstep(-.34,.28,f.x+.58*n.y));
      return layer(color,head*min(.88,.85*body+crest*max(.0,.22+.8*f.y)));
    }
    // Rain on the near focal plane: weight initially pinned by surface
    // tension, then a sliding lobe and much slower beads in its wake.
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    vec3 lens(vec2 xy,float t,float scale){
      vec2 region=vec2(.097,.284)*scale;
      vec2 p=xy/region+seed*scale;
      vec2 tile=floor(p);
      float key=hash(tile);
      float local=t-.23-7.86*key;
      float life=2.4+2.*hash(tile-2.);
      if(local<0. || local>=life || hash(tile+1.)>.6)return vec3(0.);
      float slide=pow(clamp((local-.54)/life,0.,1.),1.5);
      float weight=smoothstep(.0,.085,local)*(1.-smoothstep(life-.84,life,local));
      vec2 pt=fract(p);
      float initial=.092+.38*hash(tile+4.);
      float r=.025+.098*pow(hash(tile-4.),2.63);
      float offsetY=pt.y-initial;
      float tr=.267+hash(tile+3.)*.39+offsetY*.23*hand+.027*sin(offsetY*23.+key*17.);
      vec2 d=vec2(pt.x-tr,(offsetY-slide*(.93-initial))*region.y/region.x);
      vec2 trail=vec2(d.x+.009*cos(pt.y*194.),(fract(offsetY*26.)-.5)*region.y/region.x/26.);
      float wake=smoothstep(.0,.057,offsetY)*smoothstep(.0,.16,-d.y);
      d.y*=(1.-.36*slide)*(.88+.12*sin(3.12*local+key*151.));
      d/=r;
      if(wake>0.){
        trail/=r*max(.001,wake*.36*hash(tile+floor(offsetY*26.)));
        if(dot(trail,trail)<dot(d,d))d=trail;
      }
      float cover=weight*(1.-smoothstep(.66,1.09,length(d)));
      return vec3(clamp(d,-1.,1.)*cover,cover);
    }
    void main(){
      float t=time;
      vec2 coord=uv*view;
      vec2 glass=coord/clamp(min(view.x,view.y),531.,1170.);
      vec3 drop=lens(glass,t,1.)+lens(glass,t,.61);
      float outer=smoothstep(.081,.31,abs(uv.x-.5));
      drop*=outer*smoothstep(.3,1.25,t)*(1.-smoothstep(9.,11.42,t));
      vec2 b=(coord-blade.xy)*vec2(1.,-1.)/blade.z;
      b+=vec2(-.094,.093)*drop.xy;
      vec4 storm=ceiling(b,t);
      vec4 twister=vortex(b,t);
      vec4 clouds=over(twister,storm);
      float ground=bell(b.x*3.15)*bell(b.y*8.);
      vec2 mist=vec2(0.);
      if(ground>.001)mist=fbm(vec3(b*vec2(4.83,8.45)+vec2(-hand*t*.91,t*.52)+seed,t*.26));
      float contact=smoothstep(.12,1.22,t)*(1.-smoothstep(8.5,10.83,t));
      float spray=smoothstep(-.36,.61,mist.x+.45*mist.y+.09);
      vec3 vapor=mix(vec3(.14,.16,.24),vec3(.79,.81,.94),spray);
      clouds=over(layer(vapor,contact*ground*spray*.71),clouds);
      clouds=over(outflow(b,t-burst),clouds);
      float arc=bell((abs(b.x)-.039-.021*mist.x)*72.)*(.21+.32*bell((b.y-.47+.31*sin(t))*18.))*smoothstep(.0,.18,b.y)*(1.-smoothstep(.53,.65,b.y));
      clouds.rgb+=vec3(.24,.139,.6)*(.37*arc+.22*ground)*contact*(.24+flash+.62*wave);
      float gap=bell((b.y+.117)*14.)*bell(b.x*3.9);
      float guard=bell((b.y-.61)*20.)*bell(b.x*6.6);
      float handle=bell(b.x*28.)*smoothstep(.55,.64,b.y);
      clouds*=1.-max(max(.87*gap,.79*guard),.86*handle);
      if(drop.z>.01){
        vec2 n=drop.xy/max(.01,drop.z);
        float r=length(n);
        vec3 refracted=texture2D(portrait,vec2(.5+b.x/.7466,.847-b.y)).rgb;
        float light=bell((r-.62)*6.)*max(0.,dot(n,vec2(.61,-.81)));
        float spark=bell(length(n-vec2(-.29,.39))*7.16);
        vec3 water=.38*refracted+.56*clouds.rgb+vec3(.15,.179,.234)*(.47+.46*n.y);
        water+=vec3(.81,.84,1.)*(1.+flash)*(.87*light+spark);
        clouds=mix(clouds,vec4(water,1.),min(1.,drop.z*.86));
      }
      gl_FragColor=clouds;
    }`;

  function createSky(){
    gl=sky.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false});
    if(!gl||gl.isContextLost()||location.protocol==='file:'||!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision)return;
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);gl.compileShader(shader);
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);return;}
    gl.useProgram(p);
    const point=gl.getAttribLocation(p,'point');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    const data=new Uint8Array(256*256*4);
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const a=(x+256*y)*4,b=(((x-37)&255)+256*((y-17)&255))*4;
      data[a]=data[b+1]=random(0,256);data[a+2]=data[b+3]=random(0,256);
    }
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.uniform1i(gl.getUniformLocation(p,'portrait'),1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    return Object.fromEntries(['spin','wave','burst','time','hand','flash','gust','blade','seed','view']
      .map(name=>[name,gl.getUniformLocation(p,name)]));
  }

  // Build the convex hull of each wet basalt chip only once. A rotating
  // shard keeps its own strata, pits and chipped edges throughout the flight.
  function makeGrit(w,h,handedness){
    const {hypot}=Math,short=min(w,h),rnd=random;
    const sat=x=>min(1,max(0,x));
    function shard(){
      const sx=rnd(.71,1.14),sy=rnd(.51,.94),sz=rnd(.5,1.);
      const verts=Array.from({length:17},(_,i)=>{
        const y=1-(i+.5)/8.5,r=Math.sqrt(1-y*y),a=i*2.4+rnd(-.56,.56);
        return [sx*r*cos(a)*rnd(.63,1.27),sy*y*rnd(.65,1.26),sz*r*sin(a)*rnd(.71,1.25)];
      });
      const faces=[];
      for(let i=0;i<15;i++)for(let j=i+1;j<16;j++)for(let k=j+1;k<17;k++){
        const a=verts[i],b=verts[j].map((v,l)=>v-a[l]),c=verts[k].map((v,l)=>v-a[l]);
        let x=b[1]*c[2]-b[2]*c[1],y=b[2]*c[0]-b[0]*c[2],z=b[0]*c[1]-b[1]*c[0];
        const d=x*a[0]+y*a[1]+z*a[2],sign=d>0?1:-1;
        if(verts.some(v=>(v[0]*x+v[1]*y+v[2]*z-d)*sign>.00001))continue;
        const m=sign/hypot(x,y,z);
        const pits=Array.from({length:12},()=>{
          const u=Math.sqrt(Math.random()),v=u*Math.random();
          return [1-u,u-v,v,rnd(.016,.103),Math.random()];
        });
        faces.push({i,j,k,n:[x*m,y*m,z*m],albedo:rnd(.64,1.08),pits});
      }
      return {verts,faces};
    }
    const particles=Array.from({length:w<650?153:244},(_,i)=>{
      const large=i<26,near=large&&i%5===2;
      return {mesh:large?shard():null,start:large? .63+(i+Math.random())*.29:rnd(.56,8.91),
        life:large?rnd(2.4,3.71):rnd(.74,2.86),phi:rnd(-3.14,3.14),spin:rnd(1.7,4.1),
        yaw:rnd(-4,4),tilt:rnd(-4,4),drift:rnd(.67,1.32),lift:rnd(.71,1.28),
        scale:large?(near?rnd(.018,.024):rnd(.008,.017))*min(1080,max(585,short)):rnd(.41,2.2),
        radius:large?rnd(.24,.44):rnd(.095,.385),stretch:rnd(.72,1.92)};
    });
    function rock(ctx,p,pulse){
      const {mesh,age,r}=p,a=p.phi+p.yaw*age,b=p.tilt*age+p.spin;
      const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
      const rotate=([x,y,z])=>[ca*x+sa*z,cb*y-sb*(ca*z-sa*x),sb*y+cb*(ca*z-sa*x)];
      const points=mesh.verts.map(rotate);
      ctx.lineWidth=.6/r;ctx.lineJoin='round';
      for(const f of mesh.faces){
        const [nx,ny,nz]=rotate(f.n);
        if(nz<=0)continue;
        const A=points[f.i],B=points[f.j],C=points[f.k];
        const key=max(0,-.49*nx-.86*ny+.13*nz),rim=pow(1-nz,3);
        const wet=pow(max(0,-.32*nx-.6*ny+.73*nz),26);
        const bounce=max(0,-nx*Math.sign(p.xOffset)*.81-ny*.32+nz*.48)*pulse;
        const softness=sat(.5-1.88*p.z);
        const v=(14+key*41+rim*32+wet*133+softness*36)*f.albedo;
        ctx.fillStyle=ctx.strokeStyle='rgb('+(v+44*bounce)+','+(v+2+32*bounce)+','+(v*1.1+7+12*softness+85*bounce)+')';
        ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.lineTo(C[0],C[1]);ctx.closePath();
        ctx.fill();ctx.stroke();
        if(r<4)continue;
        for(const [u,v,q,size,grain] of f.pits){
          const x=A[0]*u+B[0]*v+C[0]*q,y=A[1]*u+B[1]*v+C[1]*q;
          ctx.fillStyle=grain<.56?'#04050988':grain>.87&&key+rim+bounce>.54?'#ede3da99':'#b2aebc32';
          ctx.fillRect(x,y,size*1.26,size*.69);
        }
        if(key+.68*rim+bounce>.77){
          ctx.strokeStyle='#efebff9c';ctx.lineWidth=.77/r;
          ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(A[0]*.42+.58*B[0],A[1]*.42+.58*B[1]);ctx.stroke();
          ctx.lineWidth=.6/r;
        }
      }
    }
    return function drawGrit(ctx,t,card,pulse){
      if(t<.56||t>=10.67)return;
      const active=[],base=card.top+.847*card.h;
      for(const p of particles){
        const age=t-p.start,u=age/p.life;
        if(u<=0||u>=1)continue;
        // The updraft widens as rubble escapes the foot of the sword.
        const angle=p.phi+handedness*p.spin*age*(1-.24*u)+.17*sin(t*3.2+p.tilt);
        const radius=card.h*.067+p.radius*min(w,short*1.54)*(1-Math.exp(-3.17*u));
        const z=cos(angle)*radius/short,zoom=1/(1-.74*z);
        const xOffset=zoom*sin(angle)*radius;
        const rise=age*p.lift*(card.h*.34+short*.034);
        p.x=card.x+xOffset;p.xOffset=xOffset;p.z=z;p.age=age;
        p.y=base-rise+(zoom-1)*(card.h*.41-rise)+zoom*(card.h*.039*sin(angle+p.phi)+short*.015*sin(p.drift*7*age));
        p.r=p.scale*zoom;
        if(p.y<-p.r*2||p.x<-p.r*2||p.x>w+p.r*2)continue;
        const clear=sat((Math.abs(xOffset)/card.h-.028)*11);
        p.alpha=sat(age*5)*sat((1-u)*4.5)*sat((10.67-t)*1.28)*(.74+.26*sat(z*3))*
          (clear+(1-clear)*(z<0? .015:.29));
        active.push(p);
      }
      active.sort((a,b)=>a.z-b.z);
      ctx.save();ctx.globalCompositeOperation='source-over';
      for(const p of active){
        ctx.globalAlpha=p.alpha;
        ctx.save();ctx.translate(p.x,p.y);
        if(p.mesh){ctx.scale(p.r,p.r);rock(ctx,p,pulse);}
        else{
          ctx.rotate(p.phi+p.tilt*p.age);
          ctx.fillStyle='#0a0b10';ctx.fillRect(-p.r*.5,-p.r*.5,p.r*p.stretch,p.r);
          if(p.r>1){ctx.fillStyle='#cdc5dd96';ctx.fillRect(-p.r*.5,-p.r*.5,p.r,.54);}
        }
        ctx.restore();
      }
      ctx.restore();
    };
  }

  function sprite(stops){
    const c=document.createElement('canvas');
    c.width=c.height=128;
    const g=c.getContext('2d'),fill=g.createRadialGradient(64,64,0,64,64,64);
    for(const [u,color] of stops)fill.addColorStop(u,color);
    g.fillStyle=fill;g.fillRect(0,0,128,128);
    return c;
  }
  const flare=sprite([[0,'#fff'],[.078,'#e4e2ffb6'],[.24,'#a99dff68'],[.51,'#7c66ef26'],[1,'#7669d900']]);
  const glint=sprite([[0,'#fff'],[.19,'#efeaffdb'],[.49,'#d5d4ff61'],[1,'#cfd3ff00']]);
  function glow(img,x,y,r,h,a){
    if(a<=.003)return;
    ctx.globalAlpha=clamp(a);
    ctx.drawImage(img,x-r,y-h,r*2,h*2);
  }

  // Build a granular bank of vapour once for the foreground eddies, with
  // additional banks for the 2D renderer when WebGL is not available.
  function vapor(){
    const c=document.createElement('canvas');
    const size=c.width=c.height=192;
    const g=c.getContext('2d'),pixels=g.createImageData(size,size);
    const data=Float32Array.from({length:16384},Math.random);
    const read=(x,y)=>data[(x&127)+((y&127)<<7)];
    function noise(x,y){
      const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
      return (1-b)*((1-a)*read(i,j)+a*read(i+1,j))+b*((1-a)*read(i,j+1)+a*read(i+1,j+1));
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const px=x/size,py=y/size,edge=clamp(1-(px*2-1)**2-(py*2-1)**2);
      if(!edge)continue;
      let u=px*5,v=py*6,n=0;
      for(let k=0;k<6;k++){
        const value=noise(u,v);
        n+=(value-.5)*pow(.63,k);
        const a=u;
        u=1.85*a-1.01*v+value;
        v=a+1.85*v+value;
      }
      const i=(x+y*size)*4,l=clamp(.36+.74*n-.45*(py-.5));
      pixels.data[i]=61+184*l;pixels.data[i+1]=65+178*l;pixels.data[i+2]=91+164*l;
      pixels.data[i+3]=240*pow(edge,1.7)*smooth(.59+n);
    }
    g.putImageData(pixels,0,0);
    return c;
  }
  let cloudlet;
  function bands(t,card,pulse){
    const {w,h,hand,seed}=scene;
    const power=smooth((t-.2)/2.25)*smooth((11.8-t)/2.65);
    if(!power)return;
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    const R=Math.hypot(w*.58,h*.61);
    const count=uniforms?36:103;
    for(let i=0;i<count;i++){
      const a=i*2.4+seed[1];
      const rad=.29+.68*fract(i*.3271);
      const phase=hand*(t*(.79-.33*rad)+rad*4.42+a);
      const spread=R*rad;
      const x=card.x+sin(phase)*spread;
      const y=.48*h+cos(phase)*spread*.54+.092*h*sin(t*.63+a);
      const s=R*(.19+.22*rad)*(.79+.18*sin(phase*2.3+a));
      const alpha=power*(uniforms?.128:.58)*smooth((t-rad*2.32)*.81)*(.68+.32*sin(a+1.72*t));
      if(x<-s||x>w+s||y<-s||y>h+s||alpha<.001)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(-.73*phase-.31*sin(a+t*.83));
      glow(cloudlet,0,0,s,s*(.32+.16*abs(cos(a))),alpha);
      ctx.restore();
    }
    if(!uniforms){
      for(let i=0;i<116;i++){
        const a=i*.618;
        const v=fract(a+.18*t);
        const radius=(.088+v*.34)*card.h,phase=hand*(2.1*t-12.1*v)+seed[1]+sin(i)*.32;
        const y=card.top+card.h*(.847-v),s=radius*(1.27+.38*sin(i*3.71));
        const x=card.x+radius*sin(phase);
        const alpha=power*smooth((t-v*1.56)*1.42)*smooth(v*9)*smooth((1-v)*6);
        ctx.save();ctx.translate(x,y);ctx.rotate(.63*hand*cos(phase)+.39*sin(a*3+t));
        glow(cloudlet,0,0,s,s*.56,alpha*(.44+.24*cos(phase)));
        if(i%12===0)glow(flare,0,0,s,s*.51,alpha*pulse*.41);
        ctx.restore();
      }
      // Thin the fallback cloud column over the metal just as the 3D
      // renderer occludes rear samples where the blade passes through.
      ctx.globalCompositeOperation='destination-out';
      ctx.globalAlpha=1;
      ctx.translate(card.x,card.top+.49*card.h);
      ctx.scale(.31*card.h,.77*card.h);
      const eye=ctx.createRadialGradient(0,0,0,0,0,1);
      eye.addColorStop(0,'#000e');eye.addColorStop(.46,'#000b');eye.addColorStop(1,'#0000');
      ctx.fillStyle=eye;ctx.fillRect(-1,-1,2,2);
    }
    ctx.restore();
  }

  function buildRain(w,h){
    const n=min(1240,Math.floor(290+w*h/1090)),span=max(h,460);
    return Array.from({length:n},()=>{
      const z=pow(Math.random(),1.85);
      return {x:random(0,1),y:random(0,1),speed:(.64+1.58*z)*span*random(.78,1.32),z,
        phase:random(0,tau),width:(.43+1.06*z)*random(.56,1.16),delay:random(.28,3.4)};
    });
  }
  function squall(t,power,card){
    const {rain,w,h,hand}=scene;
    const span=w*1.32;
    const end=smooth((11.22-t)/1.76);
    if(!end)return;
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const d of rain){
      const age=t-d.delay;
      if(age<=0)continue;
      const drift=d.z*.14+sin(d.phase)*.047;
      const y=fract(d.y+age*d.speed/(h+108))*(h+108)-42;
      // Integrated gust velocity keeps individual drops from teleporting
      // when the wind shifts. Near drops have longer motion blur.
      const angle=d.phase+t*1.18;
      const dx=hand*(scene.fetch+.095*sin(angle)+age*drift);
      const x=fract(d.x+dx*d.speed/span)*span-w*.16;
      if(x<-100||x>w+100)continue;
      // Distant sheets wrap around the far side of the funnel while
      // near drops are driven sideways by the passing pressure front.
      const rel=(x-card.x)/card.h;
      const eye=bell(rel*3.16)*bell(((y-card.top)/card.h-.523)*2.64);
      const bend=eye*(1.-d.z)*card.h;
      const dir=d.z>.34?1:-1;
      const xx=x+hand*dir*bend*.21;
      const yy=y-bend*.15;
      const vx=d.speed*hand*(scene.wind+.112*cos(angle)+drift+dir*eye*.52);
      const streak=(.004+.013*d.z)*(.83+.41*scene.wave);
      const shade=min(1,abs(xx-card.x)/card.h*3.3+.088);
      const blink=.72+.28*cos(2.61*t+d.phase);
      const fade=end*smooth(age/.67)*shade*blink*(.7+.34*power);
      ctx.strokeStyle=d.z>.72?'#d3daff':'#b6c5ed';
      ctx.lineWidth=d.width;ctx.globalAlpha=fade*(.155+.255*d.z);
      ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx-vx*streak,yy-d.speed*(1.-.56*eye)*streak);ctx.stroke();
      if(d.z>.91){
        ctx.globalAlpha=fade*.12;ctx.lineWidth=d.width*3.1;ctx.stroke();
        ctx.globalAlpha=fade*.042;ctx.lineWidth=d.width*5.35;ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Follow filaments of spray along a helical streamline. Perspective
  // separates the bright foreground from the occluded, distant rain.
  function sprayTails(w){
    const filaments=Array.from({length:21},(_,i)=>({
      start:.09+i*.43+random(-.09,.14),a:random(-PI,PI),speed:random(.78,1.13),
      strength:random(.51,.96),slope:random(.79,1.23),height:random(.74,1.11),
      beads:Array.from({length:w<650?39:68},()=>({
        lag:random(0,1.05),drift:random(-.022,.023),tumble:random(0,tau),r:random(.31,1.31)
      }))
    }));
    return (t,card,pulse)=>{
      const {hand,spin,w,h,wave}=scene;
      const size=card.h,foot=card.top+.847*size;
      ctx.save();ctx.globalCompositeOperation='lighter';
      ctx.lineCap='round';
      for(const f of filaments){
        const elapsed=(t-f.start)*f.speed;
        if(elapsed<=0||elapsed>5.4)continue;
        const head=elapsed*.338*f.height;
        const angle=hand*(spin+1.32*elapsed)+f.a;
        const radius=clamp(head+.19)*f.slope;
        const length=min(size*1.38,Math.hypot(w*.63,h*.55));
        for(const b of f.beads){
          const u=head-b.lag*.26;
          if(u<0||u>1.05)continue;
          const a=angle-hand*3.83*b.lag;
          const r=(.09+(.26+.114*wave)*radius+.19*u*u+.47*b.drift)*length;
          const z=cos(a)*r,zoom=1/(1-z*.69/max(size,length*.8));
          const dx=r*sin(a);
          const y=.085*sin(a*.76+f.a)*u+b.drift*(1.+.33*sin(a+b.tumble))+.034*sin(a*2.)-u;
          const xx=card.x+zoom*dx,yy=foot+size*((y+.38)*zoom-.38);
          if(xx<-40||xx>w+40||yy< -40||yy>h+40)continue;
          const alpha=f.strength*smooth(u*12)*smooth((1.05-u)*4.7)*smooth((11.72-t)*.74)*
            smooth((1.06-b.lag)*1.32)*(.51+.49*cos(a))*(.32+.34*wave+.18*pulse)*
            (.15+.85*smooth(abs(dx)/size*9.));
          if(alpha<.01)continue;
          const arc=.022*b.r*(1.+.26*wave);
          const delta=hand*arc;
          const nextZ=cos(a-delta)*r,zp=1/(1-nextZ*.69/max(size,length*.8));
          const x1=card.x+zp*r*sin(a-delta);
          const y1=foot+size*((y+.38+arc*(.073-.067*cos(a*2.)*hand))*zp-.38);
          ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(xx,yy);
          ctx.lineWidth=b.r*zoom;ctx.strokeStyle='#dce9ff';ctx.globalAlpha=clamp(alpha);ctx.stroke();
          if(b.r>1.12)glow(glint,xx,yy,3.6*zoom,3.6*zoom,alpha*.68);
        }
      }
      ctx.restore();
    };
  }

  function buildBlast(w,h,burst,hand){
    const droplets=Array.from({length:w<650?229:498},(_,i)=>{
      const phi=random(0,tau),key=i%9;
      const a=phi*.275+key*tau/9+random(-.23,.23);
      const velocity=random(.26,1.02)*min(w*.94,h);
      const vx=sin(a)*velocity,depth=cos(a);
      return {start:burst[i%2]+random(-.07,.24),life:random(.49,1.47),
        vx,vy:-random(.092,.49)*velocity,depth,vz:velocity*depth,
        spin:hand*random(.24,.67),r:random(.48,1.89),glint:random(.3,1.02)};
    });
    return (t,card)=>{
      const base=card.top+.847*card.h;
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const d of droplets){
        const age=t-d.start,u=age/d.life;
        if(u<0||u>1)continue;
        const a=age*d.spin,span=.085+age*(1-.24*u);
        const dx=(d.vx*cos(a)+d.vz*sin(a))*span;
        const z=(d.vz*cos(a)-d.vx*sin(a))*span;
        const k=1/(1-.65*z/h);
        const x=card.x+dx*k,y=base+(d.vy*age+.295*h*age*age+.19*z)*k;
        if(x< -20||x>w+20||y>h+20)continue;
        const alpha=clamp(d.glint*smooth(13*u)*smooth((1-u)*1.88)*(.68+.24*d.depth));
        const radius=d.r*k;
        const streak=.0137*radius;
        ctx.lineWidth=radius*.74;ctx.globalAlpha=alpha;ctx.strokeStyle='#d2d9ff';
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-d.vx*k*streak,y-(d.vy+.59*h*age+d.vz*.19)*k*streak);ctx.stroke();
        if(radius>1.12)glow(glint,x,y,3.2*radius,3.2*radius,alpha*.51);
      }
      ctx.restore();
    };
  }

  // Narrow cloud discharges follow the curved rim rather than the steel.
  // Jitter is subdivided recursively once, then advected with the wind.
  function strikes(hand,burst){
    const out=[];
    [.86,1.76,burst[0],3.54,4.16,5.18,5.86,6.73,burst[1],8.16,9.37].forEach((beat,i)=>{
      const sign=(i%2?1:-1)*hand;
      const peak=i===2||i===8;
      const time=beat+random(-.06,.031);
      const span=random(.26,.63)*(peak?1.34:1.);
      const high=random(.575,.76),low=random(.28,.53);
      const at=u=>[sign*(.128+span*u),high+(low-high)*u-.07*sin(u*4.2)];
      const paths=[];
      function branch(start,end,depth,width){
        let path=[start,end];
        for(let d=0;d<depth;d++){
          const list=[start];
          for(let j=1;j<path.length;j++){
            const [x,y]=path[j-1],[x1,y1]=path[j];
            const f=random(.29,.71),offset=random(-.36,.36);
            list.push([x+(x1-x)*f+(y1-y)*offset,y+(y1-y)*f+(x-x1)*offset],path[j]);
          }
          path=list;
        }
        paths.push({path,width});
      }
      branch(at(0),at(1),7,1);
      const trunk=paths[0].path;
      for(let j=0;j<7;j++){
        const n=Math.floor(random(5,101)),p=trunk[n];
        branch(p,[p[0]+sign*random(.046,.15),p[1]+random(-.13,.12)],4,random(.19,.57));
      }
      out.push({time,sign,paths,intensity:peak?1:random(.28,.64),source:trunk[78]});
    });
    return out;
  }
  function ionize(t,card,pulse){
    const {x,top,h}=card;
    const {hand,wave}=scene,base=top+.847*h,guard=top+.234*h;
    const charge=smooth(t/.43)*smooth((11.58-t)/2.61);
    ctx.save();ctx.globalCompositeOperation='lighter';
    const a=charge*(.29+pulse*.31+.13*wave+.084*sin(t*3.36));
    glow(flare,x,base,h*.33,h*.142,a);
    glow(flare,x,guard,h*.153,h*.137,a*.88);
    glow(glint,x,guard,h*.093,h*.005,a*.36);
    glow(glint,x,guard,h*.017,h*.022,a*.62);
    glow(glint,x,base,h*.079,h*.012,a*.64);
    glow(glint,x,top+h*.05,h*.022,h*.029,a*.53);
    for(const strike of scene.strikes){
      const age=t-strike.time;
      if(age<-.29||age>.59)continue;
      const strength=charge*strike.intensity;
      const flash=bell((age+.041)/.19)+.47*bell((age-.18)/.1);
      const source=strike.source;
      const dx=age*hand*.091,dy=.064*age;
      glow(flare,x+(source[0]+dx)*h,base-(source[1]+dy)*h,h*.42,h*.33,strength*flash*.83);
      if(age<-.08||age>.33)continue;
      const cut=smooth((age+.08)/.14);
      for(const {path,width} of strike.paths){
        const visible=width<1?smooth((age+.043)/.13):cut;
        const alpha=strength*width*(bell(age/.089)+.42*bell((age-.157)/.072));
        ctx.beginPath();
        for(let j=0;j<visible*path.length;j++){
          const p=path[j];
          ctx.lineTo(x+(p[0]+dx)*h,base-(p[1]+dy)*h);
        }
        ctx.lineWidth=6.2*width;ctx.globalAlpha=.088*alpha;ctx.strokeStyle='#8558ff';ctx.stroke();
        ctx.lineWidth=2.38*width;ctx.globalAlpha=.26*alpha;ctx.strokeStyle='#ab89ff';ctx.stroke();
        ctx.lineWidth=.86*sqrt(width);ctx.globalAlpha=.77*alpha;ctx.strokeStyle='#e9e2ff';ctx.stroke();
      }
    }
    ctx.restore();
  }

  function render(t){
    const {w,h,img,seed,strikes}=scene;
    const rect=img.getBoundingClientRect();
    if(!rect.height)return;
    const card={x:rect.left+rect.width*.5,top:rect.top,h:rect.height};
    const pulse=strikes.reduce((f,s)=>max(f,s.intensity*bell((t-s.time)/.224)),0);
    const gust=sin(t*2.77+seed[0])*.34+.53*sin(t*1.21+seed[1]);
    const surge=scene.burst.reduce((s,p)=>s+smooth((t-p+.93)/1.69),0);
    const wave=scene.wave=scene.burst.reduce((s,p)=>s+bell((t-p)/.61),0);
    scene.spin=t*2.17+.48*gust+1.24*surge;
    scene.wind=.39+.31*gust+.58*wave;
    scene.fetch=.39*t+.65*surge-.31*(.34/2.77*cos(t*2.77+seed[0])+.53/1.21*cos(t*1.21+seed[1]));
    ctx.clearRect(0,0,w,h);
    if(uniforms){
      gl.uniform1f(uniforms.time,t);
      gl.uniform1f(uniforms.gust,gust);
      gl.uniform1f(uniforms.flash,pulse);
      gl.uniform1f(uniforms.wave,wave);
      gl.uniform1f(uniforms.spin,scene.spin);
      gl.uniform1f(uniforms.burst,scene.burst[t<5?0:1]);
      gl.uniform3f(uniforms.blade,card.x,card.top+.847*card.h,card.h);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    bands(t,card,pulse);
    ionize(t,card,pulse);
    scene.spray(t,card,pulse);
    scene.grit(ctx,t,card,pulse);
    scene.blast(t,card);
    squall(t,pulse,card);
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');
    scene=null;
    sky.width=sky.height=weather.width=weather.height=1;
  }
  function draw(now){
    if(!scene)return;
    const t=max(0,(now-scene.start)/1000);
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.22);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.55)*smooth((2.2-t)/.81));
    }else{
      screen.style.opacity=String(smooth(t/.27)*smooth((12-t)/1.85));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/tempest.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight,hand=Math.random()<.5?-1:1;
    const seed=[random(0,71),random(0,51)];
    const scale=min(devicePixelRatio||1,2,sqrt(1550000/(w*h)));
    weather.width=Math.round(w*scale);weather.height=Math.round(h*scale);
    ctx.setTransform(weather.width/w,0,0,weather.height/h,0,0);
    if(!uniforms)uniforms=createSky();
    if(uniforms){
      const r=min(devicePixelRatio||1,1.46,sqrt(764000/(w*h)));
      sky.width=Math.round(w*r);sky.height=Math.round(h*r);
      gl.viewport(0,0,sky.width,sky.height);
      gl.uniform2f(uniforms.view,w,h);
      gl.uniform1f(uniforms.hand,hand);
      gl.uniform2fv(uniforms.seed,seed);
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    }
    if(!cloudlet)cloudlet=vapor();
    const burst=[random(2.23,2.37),random(7.34,7.46)];
    scene={w,h,img,seed,hand,burst,rain:buildRain(w,h),grit:makeGrit(w,h,hand),
      strikes:strikes(hand,burst),spray:sprayTails(w),blast:buildBlast(w,h,burst,hand),
      last:0,start:performance.now()};
    if(event.detail&&!reduce.matches){
      const side=hand*random(.23,.31);
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.96,-side],[1.79,side],[burst[0],-.66*side],[2.9,.22*side],
        [3.58,side],[4.49,-side],[5.76,side],[6.89,-side],[burst[1],.83*side],
        [8.24,-side],[9.29,.71*side],[10.45,-.33*side],[11.88,0]];
    }
    screen.style.opacity='0';
    screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  sky.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();uniforms=null;});
  sky.addEventListener('webglcontextrestored',()=>{uniforms=null;});
  document.addEventListener('armory:tempest',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  reduce.addEventListener('change',stop);
})();
