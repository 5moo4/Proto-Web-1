(() => {
  'use strict';
  const screen=document.createElement('div'),abyss=document.createElement('canvas'),ash=document.createElement('canvas');
  screen.className='shadow-screen';
  screen.dataset.effect='shadow';
  screen.setAttribute('aria-hidden','true');
  screen.append(abyss,ash);
  document.body.append(screen);
  const ctx=ash.getContext('2d'),reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,PI,sqrt,min,max}=Math;
  const rnd=(a,b)=>a+(b-a)*Math.random();
  const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x);};
  let gl,shader,scene,frame;

  // Rings on a crooked 3D stem share a clock, depth and wind field with
  // their offshoots. Each ring swells only once the growing tip reaches it.
  const vertex=`
    attribute vec4 station,shape,material;
    uniform vec2 view;
    uniform vec4 watcher;
    uniform vec3 blade;
    uniform float t;
    uniform bool branches;
    varying vec2 pixel;
    varying vec3 facet;
    varying vec4 grain;
    varying float age;
    void main(){
      pixel=station.xy;
      age=t-shape.y;
      facet=vec3(0.,0.,1.);
      grain=vec4(shape.x,shape.z,shape.w,0.);
      float depth=1.;
      float z=0.;
      if(branches){
        float size=min(view.x,view.y);
        vec2 f=pixel/view;
        float wave=4.4*f.y+f.x*6.+material.y;
        float u=shape.z,twist=.52*sin(u*1.34+shape.w)+.58*u+.17*sin(t*2.54+wave);
        float theta=shape.x+twist;
        vec2 lateral=vec2(-sin(station.w),cos(station.w));
        float c=cos(theta),s=sin(theta),slant=material.z;
        vec2 radial=lateral*c-vec2(lateral.y,-lateral.x)*slant*s;
        float slope=sin(5.*shape.x-.45*twist);
        facet=normalize(vec3(radial,s)+vec3(lateral*s,-c)*slope*.35);
        float k=smoothstep(0.,.53,age)*(1.-smoothstep(10.04,11.89,t+.52*station.z+.055*u));
        float throb=.12*sin(wave*2.-4.*t)*k;
        float radius=material.x*k*(1.+throb+.106*cos(5.*shape.x-.45*twist));
        z=station.z+.068*sin(wave-.9*t)+radius*s/size;
        depth=1.-z*.48;
        vec2 sway=vec2(sin(wave+t*1.27+z),cos(wave*.8-t*.94));
        vec2 dir=pixel-vec2(blade.x,blade.y+.46*blade.z);
        float flutter=sin(2.4*t-12.*length(dir)/size);
        pixel+=size*(.022+.008*flutter)*sway+radial*radius;
        // Clamp the roots to the border as the canopy lunges inward.
        float reach=smoothstep(-.045,.31,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
        pixel-=dir*watcher.w*.29*reach;
        pixel+=.05*(dir.yx*vec2(-1.,1.))*sin(t*1.3+wave*.2);
        pixel=view*.5+(pixel-view*.5)/mix(max(.8,min(depth,.92)),depth,smoothstep(.0,.19,min(min(f.x,1.-f.x),min(f.y,1.-f.y))));
        grain.w=z;
      }
      gl_Position=vec4((pixel/view*vec2(2.,-2.)+vec2(-1.,1.))*depth,-z*.55,depth);
    }`;
  const fragment=`
    precision highp float;
    uniform sampler2D lattice;
    uniform vec2 view,seed;
    uniform vec4 slash;
    uniform vec3 blade;
    uniform float t;
    uniform bool branches;
    varying vec2 pixel;
    varying vec3 facet;
    uniform vec4 watcher;
    varying vec4 grain;
    varying float age;
    vec3 noise3(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float sq(float x){return x*x;}
    float gauss(float x){return exp(-sq(x));}
    // The aperture on each side uncovers an analytic glass sphere. The
    // iris is inset, so it travels under the wet corneal reflection.
    vec2 socket(vec2 p){
      float side=sign(p.x),lead=side*watcher.x;
      float width=min(.147*view.x,.246*view.y);
      float lift=smoothstep(1.28,5.78,t);
      float seat=min(view.x*.25,view.y*.44);
      vec2 at=vec2(seat*(.94+.062*lift)+width*.07*sin(t*1.4+side),
                   -(blade.z*.13+view.y*.04)-width*.13*lead+.088*width*cos(t*.74+side));
      if(view.y>view.x)at.y+=width*.47*lead;
      return (vec2(abs(p.x),p.y)-at)/width;
    }
    vec4 gaze(vec2 p,vec3 smoke,vec3 warp){
      float side=sign(p.x),lead=side*watcher.x;
      vec2 d=socket(p);
      d/=1.+watcher.w*.14;
      if(abs(d.x)>1.96||abs(d.y)>1.77)return vec4(0.);
      float k=1.-smoothstep(1.1,1.86,length(d));
      d.y+=.294*d.x+.135*d.x*d.x;
      d+=.042*warp.xy+.021*smoke.zx;
      float awake=mix(watcher.z,watcher.y,step(.0,lead));
      float blink=gauss((t-7.24-.11*lead)*11.);
      float lid=max(.0,awake-.58*blink);
      float shape=max(.0,1.-d.x*d.x);
      float opening=shape*(.276*lid+.058*watcher.w);
      float seam=abs(d.y-.038*shape);
      float inside=(1.-smoothstep(-.044,.024,seam-opening))*smoothstep(.0,.11,shape);
      float margin=seam-opening;
      vec2 soil=vec2(d.x*5.,margin*17.);
      vec3 fold=noise3(soil+seed)+.48*noise3(soil*3.48)+.225*noise3(soil*8.44);
      float grit=.028*fold.g+.056*warp.z+.018*smoke.x;
      float ripple=margin+grit;
      float edge=gauss(43.*ripple)+.5*gauss(69.*(ripple-.085));
      float ring=gauss(5.1*margin);
      float socket=gauss(length(d*vec2(.86,1.63)))+.26*ring;
      float fade=smoothstep(.025,.49,awake)*k;
      float obscured=smoothstep(-.39,.31,.29+warp.y+.43*smoke.x);
      vec3 ink=vec3(.008,.003,.018);
      vec3 lidColor=ink+vec3(.24,.11,.44)*ring*(.4+.42*fold.z+.27*smoke.y)
                   +vec3(.54,.34,.9)*edge*(.47+.54*fold.y)*shape;
      // Deep folds around an uneven wet lid pick up the violet rim light.
      vec2 creaseUV=vec2(d.x*5.+margin*6.,10.*margin+grit*5.);
      vec3 scales=noise3(creaseUV)+.51*noise3(creaseUV*2.73)+.22*noise3(creaseUV*7.);
      float seamLight=gauss(8.*(scales.y+.18))*gauss(2.8*margin)*smoothstep(-.42,.28,scales.x);
      lidColor+=vec3(.42,.28,.55)*seamLight;
      lidColor+=vec3(.44,.27,.75)*gauss(6.*(ripple-.07))*fold.g*.42;
      vec2 z=d-vec2(.025,.048);
      z.x*=.93;
      float normalZ=sqrt(max(.001,1.-dot(z,z)));
      vec3 n=normalize(vec3(z,normalZ));
      vec3 lamp=normalize(vec3(-.315,-.16,.85));
      float glint=pow(max(0.,dot(reflect(vec3(0.,0.,-1.),n),lamp)),291.);
      vec2 target=vec2(-.14+.068*sin(t*1.91+lead)+.073*watcher.w,.009+.064*cos(t*2.34));
      vec2 point=(z-target*normalZ)*(1.-.14*normalZ);
      float r=length(point),ang=atan(point.y,point.x+.00001);
      float scale=.302+.037*lid+.013*sin(t*2.1);
      vec3 ridges=noise3(vec2(ang*21.+side*71.,r*9.));
      vec3 fibre=noise3(vec2(ang*58.+ridges.x*.8,r*21.))+.44*noise3(vec2(ang*170.,r*23.));
      float iris=1.-smoothstep(.91,1.1,r/scale+.093*fibre.x);
      float cut=length(point*vec2(3.46+watcher.w*1.24,.90));
      float pupil=1.-smoothstep(.195,.23,cut);
      float inner=gauss((cut-.222)*29.);
      float veins=pow(max(.0,.44+fibre.x+.55*ridges.z),2.);
      float gleam=gauss((r/scale-.64)*3.1);
      float fleck=smoothstep(.45,1.,ridges.z+fibre.g)*gauss((r/scale-.72)*4.);
      float molten=max(.0,.09+.39*gleam+.435*veins+.32*fleck+.18*ridges.x)*iris*(1.-pupil);
      molten*=smoothstep(.0,.09,opening-seam)*(.93+.38*watcher.w)*(.8+.29*z.y);
      vec3 haze=vec3(.12,.02,.24)*max(0.,.6+fold.z+warp.y);
      vec3 orb=ink+haze+vec3(.41,.085,.94)*molten+vec3(.59,.71,.66)*molten*molten;
      orb+=vec3(.86,.46,1.)*(inner*.72+.12*ring*veins);
      orb=mix(orb,ink,pupil*.98);
      float stripe=gauss((z.y+.136+z.x*z.x*.51)*43.)*gauss((z.x-.038)*3.4);
      orb+=vec3(.81,.77,1.)*(glint*1.23+.044*pow(max(0.,dot(n,lamp)),3.)+.27*stripe);
      orb+=vec3(.52,.38,.84)*gauss((z.y-.144+z.x*z.x)*61.)*gauss((z.x-.16)*12.);
      orb*=.55+.54*lid;
      vec3 color=mix(lidColor,orb,inside);
      float a=clamp(1.23*socket+.62*inside,0.,1.)*fade;
      float halo=gauss(2.3*length(z))*(.11+.21*watcher.w+.095*lid);
      return vec4(color*a+vec3(.53,.095,1.09)*halo*fade,a)*(.85+.15*obscured);
    }
    void main(){
      vec2 uv=pixel/view;
      vec2 b=(pixel-blade.xy)/blade.z;
      float shield=smoothstep(.038,.16,abs(b.x)+max(0.,abs(b.y-.46)-.39));
      if(branches){
        float angle=grain.x,s=grain.y,phase=grain.z;
        vec2 p=vec2(s*1.3+phase,angle*1.9+sin(s*1.8+phase)*.52);
        vec3 n=noise3(p)+.49*noise3(p*3.4)+.32*noise3(p*9.2)+.19*noise3(p*25.);
        vec3 N=normalize(facet+n*.17);
        vec3 V=normalize(vec3(.5-uv,1.4-grain.w));
        if(dot(N,V)<.0)N=-N;
        vec3 L=normalize(vec3(-b.x,.22-b.y+.17*sin(t*1.9),.24-grain.w));
        float rim=pow(1.-clamp(dot(V,N),0.,1.),2.);
        vec3 R=reflect(-V,N);
        float spec=pow(max(0.,dot(R,L)),24.)*.84+pow(max(0.,dot(R,normalize(vec3(.61,-.91,.41)))),37.);
        float line=R.y+.47*R.x+.33*R.z;
        float band=gauss((line-.34)*17.)+.55*gauss((line-.55)*23.);
        float cut=sin(angle*1.5+.68*sin(1.68*s+phase)+.44*n.y+.81*s);
        float pulse=.17+.63*gauss(1.44*sin(s*.69-t*2.1+phase))+1.23*gauss((age-.29)*4.)+.68*watcher.w;
        float fire=pulse*(.13*gauss(cut*3.5)+.62*gauss(cut*17.)+.9*gauss(cut*63.));

        vec3 reflected=vec3(.14,.093,.22)*(max(0.,n.x*.25+dot(L,N)*.28)+.09);
        reflected+=vec3(.89,.79,1.)*(spec*(.78+.54*n.x)+rim*(.42+.32*n.g));
        reflected+=vec3(.45,.255,.71)*band*(.58+n.b);
        vec3 col=vec3(.009,.004,.022)+reflected+vec3(.53,.13,1.04)*fire+vec3(.63,.74,.96)*max(0.,fire-.72);
        float haze=1.-smoothstep(-.26,.16,grain.w);
        col=mix(col,vec3(.15,.054,.27),.27*haze);
        float k=smoothstep(0.,.2,age)*shield;
        vec2 eyes=socket(pixel-blade.xy-vec2(0.,.46*blade.z));
        float watch=mix(watcher.z,watcher.y,step(0.,watcher.x*b.x));
        eyes.y+=.294*eyes.x+.135*eyes.x*eyes.x;
        float gap=1.-smoothstep(.51,1.18,length(eyes*vec2(.88,1.69)));
        k*=1.-gap*smoothstep(.0,.54,watch);
        if(k<.021)discard;
        gl_FragColor=vec4(col*k,k);
        return;
      }
      // Advect two differently scaled smoke fields. Their lit interfaces
      // advance from the frame towards the blade in separate surges.
      vec2 q=(pixel-blade.xy-vec2(0.,.46*blade.z))/min(view.x,view.y);
      float radius=length(q);
      vec2 drift=vec2(.052,.145)*t;
      vec2 p=q*3.6+seed+vec2(-q.y,q.x)*(.69*sin(t*.8-radius*5.)+.47);
      vec3 w=noise3(p+drift)+.42*noise3(p*2.3-drift);
      vec2 st=p*1.43+w.xy*1.5+drift;
      vec3 m=noise3(st);
      st=st*2.13+m.yz*.84;
      m+=.59*noise3(st-drift)+.32*noise3(st*2.25)+.16*noise3(st*4.73)+.084*noise3(st*10.1);
      float wall=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
      float front=t*.16-wall-.07+.2*w.x+.096*m.x;
      float density=smoothstep(-.1,.27,front)*shield;
      float fog=smoothstep(-.42,.53,m.x+w.y*.45);
      float glow=gauss((m.x-.12)*5.)*(.28+.87*smoothstep(-.48,.51,w.x+m.y));
      float vein=gauss((m.x-.115)*29.)*smoothstep(.14,.62,m.y+.44*w.x);
      float shadow=.34+.39*fog+.16*(1.-smoothstep(.02,.27,wall));
      float light=(glow*.59+vein)*(.64+.28*sin(1.67*t-10.*radius)+.28*sin(t*2.1+6.*q.y));
      float a=density*shadow;
      vec3 col=vec3(.036,.011,.094)*a+density*(vec3(.32,.085,.68)*light+vec3(.071,.027,.122)*fog);
      float flare=gauss((front-.015)*9.)*glow;
      col+=vec3(.49,.21,.92)*flare*shield;
      // A reverse corona around the black blade. The centre stays clear.
      float d=length((b-vec2(0.,.46))*vec2(.88,.73));
      float wake=smoothstep(-.03,.5,t-.18-2.1*d);
      float aura=gauss((abs(b.x)-.058-.028*m.x)*21.)*(1.-smoothstep(.32,.43,abs(b.y-.5)));
      float orbit=d-.247-.035*w.y-.026*m.y;
      float eclipse=(gauss(orbit*38.)+.73*gauss(orbit*173.))*(.52+w.x+.41*m.z);
      float sparks=gauss((abs(b.x)-.032-.012*m.x)*250.)*max(0.,m.z+.2)*gauss((b.y-.5)*4.);
      col+=vec3(.36,.104,.72)*wake*(aura*(.69+m.y)*smoothstep(.019,.054,abs(b.x))+eclipse*(.68+.29*sin(t*2.3)));
      col+=vec3(.85,.48,1.26)*sparks*wake;
      vec4 iris=gaze(q*min(view.x,view.y),m,w);
      col*=1.-.27*(watcher.y+watcher.z)*shield;
      float strike=gauss((orbit+.12*watcher.w)*73.)*watcher.w;
      col+=vec3(.78,.59,1.12)*strike*(.49+.59*m.y)*shield;
      vec4 result=iris+vec4(col,min(.96,a+.14*wake*(eclipse+aura)))*(1.-iris.a);
      // A travelling edge unzips the black mist, leaving a curling wake.
      vec2 z=(pixel-blade.xy-vec2(0.,blade.z*slash.y))/view;
      float along=z.x*slash.z+.5;
      float dt=slash.x-.25*along;
      float fade=smoothstep(.0,.057,dt)*(1.-smoothstep(.05,.64,dt));
      if(fade>.001){
        float arc=slash.w*z.x+.35*z.x*z.x+.33*z.x*dt;
        float delta=(z.y-arc)+dt*(.18*w.x+.083*m.y)+.00127*m.x;
        float gap=gauss(delta/(.005+.048*dt));
        float bladeLight=gauss((delta+.002+.01*dt)/(.0015+.0036*dt))*(.74+.54*m.y);
        float smoke=gauss(delta*13.)*(.65+.58*w.x+vein);
        fade*=1.-.84*iris.a;
        result=mix(result,vec4(.011,.004,.032,1.),clamp(gap*fade,0.,1.));
        result.rgb+=fade*(vec3(1.02,.81,1.54)*bladeLight+vec3(.32,.09,.75)*smoke)*(1.-smoothstep(.06,.43,dt));
      }
      // A thin whorl crawls along each bevel of the original, unlit sword.
      float v=(b.y-.24)/.625;
      float gate=smoothstep(.0,.07,v)*(1.-smoothstep(.94,1.,v));
      float orbitX=sin(v*24.-t*3.18+seed.x)*(.029+.009*m.z);
      float streak=gauss((b.x-orbitX)*568.)+.29*gauss((b.x-orbitX)*128.);
      float bevel=gauss((abs(b.x)-.03-.004*m.x)*363.);
      float ember=(.5+.5*sin(v*12.+t*3.))*streak+bevel*max(.0,m.g+.2);
      result.rgb+=vec3(.59,.33,.98)*gate*ember*(.42+.45*watcher.w)*wake;
      gl_FragColor=result;
    }`;

  const prepare=armoryPipeline(abyss,[[vertex,fragment]]);
  function init(){
    const state=prepare();
    if(!state)return;
    gl=state.gl;
    const [program]=state.programs;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    for(const [name,size,offset] of [['station',4,0],['shape',4,16],['material',4,32]]){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,48,offset);
    }
    const data=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const u={};
    for(const name of ['t','view','blade','seed','branches','watcher','slash'])u[name]=gl.getUniformLocation(program,name);
    return u;
  }

  function thicket(w,h){
    const paths=[],unit=min(w,h);
    function grow(x,y,angle,length,radius,birth,span,depth,hand,breeze,z,thorn=false){
      const count=thorn?9:Math.ceil(18+length/unit*130),points=[];
      const freq=rnd(4.7,10),phase=rnd(0,6.28),curl=rnd(.88,2.4)*hand;
      const distance=length/count,depthDrift=rnd(.34,.92)*(thorn?.21:1);
      for(let i=0;i<=count;i++){
        const u=i/count;
        const turn=thorn?u*.67*hand:.48*sin(u*freq+phase)+.113*sin(3*u*freq-phase)+curl*u**4;
        const dir=angle+turn;
        const r=radius*(1-u)**.86*(.89+.09*sin(17*u+phase)+.072*sin(43*u+phase));
        const slope=depthDrift*sin(6.2*u+phase);
        points.push({x,y,z,dir,r,slope,time:birth+span*u,along:length*u/unit*19});
        z+=distance*slope/unit;
        x+=cos(dir)*distance;y+=sin(dir)*distance;
      }
      if(depth>0){
        const forks=depth===2?5:3;
        for(let i=0;i<forks;i++){
          const side=i%2?hand:-hand;
          const u=(.64+i+rnd(-.28,.28))*.84/forks;
          const p=points[Math.round(count*u)];
          grow(p.x,p.y,p.dir+side*rnd(.42,1.21),length*rnd(.28,.58)*(1-u*.42),
            p.r*rnd(.32,.64),p.time+rnd(.06,.52),span*rnd(.38,.74),depth-1,side,breeze,p.z);
        }
        for(let i=0;i<(depth===2?14:5);i++){
          const p=points[Math.floor(count*rnd(.04,.78))],side=i%2?1:-1;
          grow(p.x,p.y,p.dir+side*rnd(.83,1.52),p.r*rnd(2.2,5.8),p.r*.48,p.time+.21,.37,0,-side,breeze,p.z,true);
        }
      }
      paths.push({points,breeze,phase});
    }
    for(let side=0;side<4;side++){
      const vertical=side%2===0,amount=vertical?(h>w?4:3):(h>w?2:4);
      for(let i=0;i<amount;i++){
        const edge=(i+rnd(.16,.84))/amount,sign=side<2?1:-1;
        const z=rnd(-.17,.21);
        const outside=sign>0?-.069:1.069;
        const x=vertical?outside:edge,y=vertical?edge:outside;
        const hand=Math.random()<.5?-1:1;
        const angle=side*PI/2+(vertical?1:-1)*sign*(.5-edge)*.88+rnd(-.26,.26);
        grow(x*w,y*h,angle,(vertical?w:h)*rnd(.39,.60),unit*rnd(.021,.049),
          rnd(-.55,.44)+(i%2)*.99,rnd(1.95,3.69),2,hand,rnd(0,6.28),z);
      }
    }
    return paths;
  }
  function upload(){
    const {w,h,paths}=scene;
    // A tube has real radial faces, with fewer on needle-size thorns.
    const sides=paths.map(p=>p.points[0].r>11?12:p.points[0].r>3?7:4);
    const length=paths.reduce((v,{points},i)=>v+2*(points.length-1)*(sides[i]+1)+2,3);
    const vertices=new Float32Array(length*12);
    let cursor=0;
    for(const [x,y] of [[0,0],[2*w,0],[0,2*h]]){
      vertices[cursor]=x;vertices[cursor+1]=y;cursor+=12;
    }
    function put(p,angle,phase,breeze){
      vertices[cursor++]=p.x;vertices[cursor++]=p.y;vertices[cursor++]=p.z;vertices[cursor++]=p.dir;
      vertices[cursor++]=angle;vertices[cursor++]=p.time;vertices[cursor++]=p.along;vertices[cursor++]=phase;
      vertices[cursor++]=p.r;vertices[cursor++]=breeze;vertices[cursor++]=p.slope;vertices[cursor++]=0;
    }
    // One strip per branch. Between rings the strip ends at the same
    // angular seam, so the two bridge triangles have zero area.
    paths.forEach(({points,phase,breeze},i)=>{
      const n=sides[i];
      put(points[0],0,phase,breeze);
      for(let j=1;j<points.length;j++){
        for(let a=0;a<=n;a++){
          const angle=a/n*PI*2;
          put(points[j-1],angle,phase,breeze);put(points[j],angle,phase,breeze);
        }
      }
      put(points[points.length-1],PI*2,phase,breeze);
    });
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    gl.uniform2f(shader.view,w,h);gl.uniform2f(shader.seed,rnd(1,150),rnd(1,150));
    scene.count=length-3;
  }
  function fallback(t,x,y,height){
    const {w,h,paths}=scene;
    const fog=ctx.createRadialGradient(x,y+height*.45,height*.06,x,y+height*.45,max(w,h)*.64);
    fog.addColorStop(0,'#4e1b9a14');fog.addColorStop(.4,'#270c56aa');fog.addColorStop(1,'#02000bf2');
    ctx.globalAlpha=smooth(t/2);ctx.fillStyle=fog;ctx.fillRect(0,0,w,h);
    for(const {points,breeze,phase} of paths){
      const length=points.findIndex(p=>p.time>=t);
      if(length===0||length===1)continue;
      const path=new Path2D(),shine=new Path2D(),vein=new Path2D();
      const n=length<0?points.length:length;
      for(let i=0;i<n;i++){
        const p=points[i],wave=4.4*p.y/h+6*p.x/w+breeze;
        const px=p.x+min(w,h)*.013*sin(wave+t*1.48);
        const py=p.y+min(w,h)*.013*cos(wave*.8-t*.91);
        const r=p.r*smooth((t-p.time)/.48),dx=-sin(p.dir)*r,dy=cos(p.dir)*r;
        const z=.59*sin(phase+p.along*1.44+.23*sin(t*1.6));
        p.left=px-dx;p.top=py-dy;
        path.lineTo(px+dx,py+dy);
        shine.lineTo(px+dx*(.7+z*.24),py+dy*(.7+z*.24));
        vein.lineTo(px+dx*z,py+dy*z);
      }
      for(let i=n-1;i>=0;i--)path.lineTo(points[i].left,points[i].top);
      path.closePath();ctx.fillStyle='#07040f';ctx.fill(path);
      ctx.strokeStyle='#af86ef88';ctx.lineWidth=.8;ctx.stroke(path);
      if(points[0].r<3)continue;
      ctx.lineWidth=points[0].r*.19;ctx.strokeStyle='#9563c633';ctx.stroke(shine);
      ctx.lineWidth=.69;ctx.strokeStyle='#e5caff99';ctx.stroke(shine);
      ctx.lineWidth=1.14;ctx.strokeStyle='#9044ee';ctx.stroke(vein);
    }
    // Preserve a window onto the blade even when a long fork reaches it.
    ctx.save();ctx.globalCompositeOperation='destination-out';
    ctx.translate(x,y+.46*height);ctx.scale(height*.14,height*.58);
    const gap=ctx.createRadialGradient(0,0,.32,0,0,1);
    gap.addColorStop(0,'#000');gap.addColorStop(1,'transparent');
    ctx.fillStyle=gap;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function glow(x,y,r,power){
    const halo=ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,'#e1cffe');halo.addColorStop(.09,'#ae71ff');halo.addColorStop(.36,'#7422df77');halo.addColorStop(1,'#6400c400');
    ctx.globalAlpha=power;ctx.fillStyle=halo;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function render(t){
    const {img,w,h,dust}=scene,rect=img.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top,size=rect.height;
    ctx.clearRect(0,0,w,h);
    const beat=(moment,speed)=>Math.exp(-(((t-moment)*speed)**2));
    const impact=beat(2.35,4.9)+beat(4.6,5.9)+beat(6.4,4.1)+beat(8.6,5.7)+beat(10.35,5.2);
    if(shader){
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const gaze=smooth((t-scene.wake)/1.27)*smooth((10.72-t)/1.93);
      const echo=smooth((t-scene.wake-.85)/1.39)*smooth((11.12-t)/1.33);
      gl.uniform4f(shader.watcher,scene.hand,gaze,echo,impact);
      const cut=scene.cuts.find(c=>t>=c.time-.15&&t<=c.time+.84);
      if(cut)gl.uniform4f(shader.slash,t-cut.time+.15,cut.y,cut.side,cut.slope);
      else gl.uniform4f(shader.slash,-1,0,0,0);
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1f(shader.t,t);gl.uniform3f(shader.blade,x,y,size);
      gl.uniform1i(shader.branches,0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.enable(gl.DEPTH_TEST);
      gl.uniform1i(shader.branches,1);gl.drawArrays(gl.TRIANGLE_STRIP,3,scene.count);
    }else fallback(t,x,y,size);
    ctx.save();
    const cy=y+size*.46;
    for(const d of dust){
      const v=((t+d.shift)%d.life)/d.life;
      const a=d.angle+d.turn*v+.062*sin(t*2.1+d.shift);
      const r=.059+(1-v)**1.52*d.radius;
      const px=x+cos(a)*r*w,py=cy+sin(a)*r*h;
      const s=d.s*(.35+1.45*(1-v));
      ctx.globalAlpha=smooth((t-d.start)/.7)*sin(PI*v)**.63;
      if(d.hot){
        ctx.fillStyle='#d6b9ff';ctx.beginPath();ctx.arc(px,py,s*.30,0,PI*2);ctx.fill();
        if(s>3.5)glow(px,py,s*2.41,ctx.globalAlpha*.53);
      }else{
        ctx.beginPath();ctx.moveTo(px-s*cos(a),py-s*sin(a));
        ctx.lineTo(px+s*sin(a)*.28,py-s*cos(a)*.43);
        ctx.lineTo(px+s*cos(a),py+s*sin(a));ctx.lineTo(px,py+s*.35);
        ctx.closePath();ctx.fillStyle='#030009';ctx.fill();
        ctx.strokeStyle='#9166d998';ctx.lineWidth=.46;ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='lighter';
    const power=.46+.139*cos(4*t)+.14*cos(7*t)+.25*impact;
    glow(x,y+size*.222,size*.137,power);
    glow(x,y+size*.861,size*.119,1-power*.64);
    // Sparks follow the alternating coils in the illustration.
    for(let i=0;i<5;i++){
      const u=(t*.23+i*.2)%1;
      glow(x+.029*size*sin(u*27),y+size*(.254+.595*u),size*.049,sin(PI*u)*.55);
    }
    ctx.restore();
  }
  function stop(){
    if(!scene)return;
    cancelAnimationFrame(frame);
    screen.classList.remove('is-active');scene=null;
    abyss.width=abyss.height=ash.width=ash.height=1;
    if(shader)gl.bufferData(gl.ARRAY_BUFFER,0,gl.STATIC_DRAW);
  }
  function draw(now){
    if(!scene)return;
    const t=Math.max(0,(now-scene.start)/1000);
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(6.14);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.55)*smooth((2.2-t)/.81));
    }else{
      screen.style.opacity=String(smooth(t/.42)*smooth((12-t)/2.15));
      render(t);
    }
  }
  function play(event){
    stop();
    const img=document.querySelector('.weapon-card img[data-src$="/shadow.webp"]');
    if(!img||!ctx||document.hidden)return;
    const w=innerWidth,h=innerHeight;
    const ratio=min(devicePixelRatio||1,2,sqrt(1650000/(w*h)));
    ash.width=Math.round(w*ratio);ash.height=Math.round(h*ratio);
    ctx.setTransform(ash.width/w,0,0,ash.height/h,0,0);
    const dust=Array.from({length:w<650?300:680},()=>({
      angle:rnd(0,2*PI),turn:rnd(-1.25,1.25),shift:rnd(0,8),start:rnd(0,2),life:rnd(2.8,6.3),
      s:rnd(.42,1.9)+(Math.random()<.08?rnd(1,6):0),hot:Math.random()<.34,radius:rnd(.38,.77)
    }));
    scene={w,h,img,dust,paths:thicket(w,h),hand:Math.random()<.5?-1:1,wake:rnd(2.91,3.35),last:0};
    scene.cuts=[2.35,4.6,6.4,8.6,10.35].map((time,i)=>{
      const side=scene.hand*(i%2?-1:1);
      return {time,side,y:rnd(.5,.71),slope:rnd(.28,.58)*side};
    });
    if(!shader)shader=init();
    if(shader){
      const scale=min(1.9,sqrt(1570000/(w*h)));
      abyss.width=Math.round(w*scale);abyss.height=Math.round(h*scale);
      gl.viewport(0,0,abyss.width,abyss.height);
      upload();
    }
    scene.start=performance.now();
    if(event.detail&&!reduce.matches){
      const pan=scene.hand*rnd(.19,.29);
      event.detail.start=scene.start;
      event.detail.pan=[[0,0],[.85,-pan],[2.21,-pan],[2.5,pan],[3.98,pan*.81],[4.46,pan],
        [4.74,-pan],[5.75,-pan*.37],[6.25,-pan],[6.55,pan],[7.6,pan*.4],[8.46,pan],[8.74,-pan],
        [9.05,0],[10.21,-pan],[10.5,pan],[11.88,0]];
    }
    screen.style.opacity='0';screen.classList.add('is-active');
    frame=requestAnimationFrame(draw);
  }
  abyss.addEventListener('webglcontextlost',e=>{e.preventDefault();shader=null;stop();});
  abyss.addEventListener('webglcontextrestored',()=>{shader=null;});
  document.addEventListener('armory:shadow',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',stop);
  reduce.addEventListener('change',stop);
})();
