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

  // Each station has a fixed centre and its own germination time. A fork
  // inherits its parent's displacement, so the joint stays closed in motion.
  const vertex=`
    attribute vec4 station,shape;
    attribute vec2 material;
    uniform vec2 view;
    uniform float t;
    uniform bool branches;
    varying vec2 pixel,normal;
    varying vec4 grain;
    varying float age;
    void main(){
      pixel=station.xy;
      normal=station.zw;
      age=t-shape.y;
      float swell=smoothstep(0.,.52,age);
      grain=vec4(shape.x,shape.z,shape.w,material.x);
      if(branches){
        vec2 f=pixel/view;
        float wave=4.4*f.y+f.x*6.+material.y;
        pixel+=min(view.x,view.y)*.013*vec2(sin(wave+t*1.48),cos(wave*.8-t*.91));
        pixel+=normal*shape.x*material.x*swell;
      }
      gl_Position=vec4(pixel/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    uniform sampler2D lattice;
    uniform vec2 view,seed;
    uniform vec3 blade;
    uniform float t;
    uniform bool branches;
    varying vec2 pixel,normal;
    varying vec4 grain;
    varying float age;
    vec3 noise3(vec2 p){
      vec2 f=fract(p);
      return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float sq(float x){return x*x;}
    float gauss(float x){return exp(-sq(x));}
    void main(){
      vec2 uv=pixel/view;
      vec2 b=(pixel-blade.xy)/blade.z;
      float shield=smoothstep(.038,.16,abs(b.x)+max(0.,abs(b.y-.46)-.39));
      if(branches){
        float x=grain.x,s=grain.y,phase=grain.z;
        vec2 p=vec2(s*1.3+phase,2.8*x+sin(s*1.8+phase)*.52);
        vec3 n=noise3(p)+.49*noise3(p*3.4)+.32*noise3(p*9.2)+.19*noise3(p*25.);
        float edge=abs(x)-.126*n.x;
        float aa=clamp(.7/max(.1,grain.w),.024,.5);
        float cover=1.-smoothstep(1.-aa,1.+aa,edge);
        // Twisted flutes cut through wet obsidian. Dark facets reflect the
        // moving light only when their normal meets the grazing angle.
        float twist=s*1.83+phase+.34*sin(3.7*s)+.23*sin(t*1.72+s);
        float flute=sin(11.*x+twist+.87*n.y);
        float nx=clamp(x+.19*flute+.24*n.r,-1.,1.);
        float nz=sqrt(max(0.,1.-nx*nx));
        vec3 N=normalize(vec3(nx*normal+vec2(n.g,n.b)*.12,nz));
        float spec=pow(max(0.,dot(N,vec3(.32,-.8,.507))),35.);
        float rim=pow(1.-nz,2.)*(.45+.55*abs(N.x));
        float cut=x-.61*sin(twist*.63+.32*n.z)-.195*n.x;
        float pulse=.19+.91*gauss(1.23*sin(s*.69-t*2.1+phase))+.79*gauss((age-.29)*4.);
        float fire=pulse*(.13*gauss(cut*3.5)+.62*gauss(cut*17.)+.9*gauss(cut*56.));
        vec3 reflected=vec3(.26,.22,.36)*(max(0.,flute*.11+n.x*.19)+.08);
        reflected+=vec3(.87,.83,1.)*(spec*(.73+.54*n.x)+rim*(.43+.37*n.g));
        reflected+=vec3(.32,.13,.67)*gauss((abs(x)-.85)*16.)*(.4+n.b);
        vec3 col=vec3(.009,.004,.022)+reflected+vec3(.51,.13,1.14)*fire+vec3(.63,.74,.96)*max(0.,fire-.72);
        float glow=gauss((edge-.9)*2.3)*(.17+.16*pulse);
        float k=smoothstep(0.,.29,age)*shield;
        gl_FragColor=vec4(mix(vec3(.20,.025,.48)*glow,col,cover)*k,(glow*(1.-cover)+cover)*k);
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
      gl_FragColor=vec4(col,min(.95,a+.14*wake*(eclipse+aura)));
    }`;

  function init(){
    gl=abyss.getContext('webgl',{alpha:true,depth:false,antialias:false,premultipliedAlpha:true});
    if(!gl||gl.isContextLost())return;
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const stage=gl.createShader(type);
      gl.shaderSource(stage,source);gl.compileShader(stage);
      gl.attachShader(program,stage);gl.deleteShader(stage);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return;}
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    for(const [name,size,offset] of [['station',4,0],['shape',4,16],['material',2,32]]){
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);
    }
    const data=Uint8Array.from({length:256*256*4},()=>Math.random()*256);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const u={};
    for(const name of ['t','view','blade','seed','branches'])u[name]=gl.getUniformLocation(program,name);
    return u;
  }

  function thicket(w,h){
    const paths=[],unit=min(w,h);
    function grow(x,y,angle,length,radius,birth,span,depth,hand,breeze,thorn=false){
      const count=thorn?9:Math.ceil(18+length/unit*130),points=[];
      const freq=rnd(4.7,10),phase=rnd(0,6.28),curl=rnd(.88,2.4)*hand;
      const distance=length/count;
      for(let i=0;i<=count;i++){
        const u=i/count;
        const turn=thorn?u*.67*hand:.48*sin(u*freq+phase)+.113*sin(3*u*freq-phase)+curl*u**4;
        const dir=angle+turn;
        const r=radius*(1-u)**.86*(.89+.09*sin(17*u+phase)+.072*sin(43*u+phase));
        points.push({x,y,dir,r,time:birth+span*u,along:length*u/unit*19});
        x+=cos(dir)*distance;y+=sin(dir)*distance;
      }
      if(depth>0){
        const forks=depth===2?5:3;
        for(let i=0;i<forks;i++){
          const side=i%2?hand:-hand;
          const u=(.64+i+rnd(-.28,.28))*.84/forks;
          const p=points[Math.round(count*u)];
          grow(p.x,p.y,p.dir+side*rnd(.42,1.21),length*rnd(.28,.58)*(1-u*.42),
            p.r*rnd(.32,.64),p.time+rnd(.06,.52),span*rnd(.38,.74),depth-1,side,breeze);
        }
        for(let i=0;i<(depth===2?14:5);i++){
          const p=points[Math.floor(count*rnd(.04,.78))],side=i%2?1:-1;
          grow(p.x,p.y,p.dir+side*rnd(.83,1.52),p.r*rnd(2.2,5.8),p.r*.48,p.time+.21,.37,0,-side,breeze,true);
        }
      }
      paths.push({points,breeze,phase});
    }
    for(let side=0;side<4;side++){
      const vertical=side%2===0,amount=vertical?(h>w?4:3):(h>w?2:4);
      for(let i=0;i<amount;i++){
        const edge=(i+rnd(.16,.84))/amount,sign=side<2?1:-1;
        const x=vertical?(sign>0?-.027:1.027):edge,y=vertical?edge:(sign>0?-.027:1.027);
        const hand=Math.random()<.5?-1:1;
        const angle=side*PI/2+(vertical?1:-1)*sign*(.5-edge)*.88+rnd(-.26,.26);
        grow(x*w,y*h,angle,(vertical?w:h)*rnd(.34,.56),unit*rnd(.023,.051),
          rnd(.01,1.82)+(i%2)*.54,rnd(1.95,3.69),2,hand,rnd(0,6.28));
      }
    }
    return paths;
  }
  function upload(){
    const {w,h,paths}=scene;
    const mesh=[];
    for(const [x,y] of [[0,0],[2*w,0],[0,2*h]])mesh.push(x,y,0,0,0,0,0,0,0,0);
    // Stitch the strips with zero-area triangles for a single draw call.
    for(const {points,phase,breeze} of paths){
      if(mesh.length>30)mesh.push(...mesh.slice(-10));
      for(const p of points){
        for(const side of [-1.93,1.93]){
          const v=[p.x,p.y,-sin(p.dir),cos(p.dir),side,p.time,p.along,phase,p.r,breeze];
          if(p===points[0]&&side<0&&mesh.length>30)mesh.push(...v);
          mesh.push(...v);
        }
      }
    }
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.STATIC_DRAW);
    gl.uniform2f(shader.view,w,h);gl.uniform2f(shader.seed,rnd(1,150),rnd(1,150));
    scene.count=mesh.length/10-3;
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
    if(shader){
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(shader.t,t);gl.uniform3f(shader.blade,x,y,size);
      gl.uniform1i(shader.branches,0);gl.drawArrays(gl.TRIANGLES,0,3);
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
    const power=.63+.19*cos(4*t)+.17*cos(7*t);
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
    const t=(now-scene.start)/1000;
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);
    if(now-scene.last<16)return;
    scene.last=now;
    if(reduce.matches){
      if(!scene.still){render(4.23);scene.still=true;}
      screen.style.opacity=String(.72*smooth(t/.55)*smooth((2.2-t)/.81));
    }else{
      screen.style.opacity=String(smooth(t/.42)*smooth((12-t)/2.15));
      render(t);
    }
  }
  function play(){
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
    scene={w,h,img,dust,paths:thicket(w,h),last:0};
    if(!shader)shader=init();
    if(shader){
      const scale=min(1.65,sqrt(1200000/(w*h)));
      abyss.width=Math.round(w*scale);abyss.height=Math.round(h*scale);
      gl.viewport(0,0,abyss.width,abyss.height);
      upload();
    }
    scene.start=performance.now();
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
