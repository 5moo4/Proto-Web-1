// LIII · 화산의 혈맥
'use strict';
ArmoryNature('magma',({w,h,gl,ctx,random,smooth,atmosphere,cardSampler,program,buffer})=>{
  const {min,PI,sin,cos,exp}=Math;
  const S=min(w,h),tau=2*PI,seed=Math.fround(random(.2,78)),phone=w<.87*h;
  // Share the vent layout between the GPU and ballistics without
  // recompiling the terrain material on every new eruption.
  const hash=k=>Math.fround(seed*k)%1;
  const lead=hash(17)<.5?-1:1,vents=[],ash=[],spatter=[];
  const starts=[1.88,3.67,6.35,7.9];
  const pulse=x=>exp(-x*x);
  for(let i=0;i<4;i++){
    const sign=i%2?-lead:lead;
    const vent={
      x:.5+sign*(.287+.141*hash(31+i*3)),y:.741+.132*hash(47+i*7),
      start:starts[i]+.52*hash(53+i*5),
      strength:random(.76,1.08)
    };
    vents.push(vent);
    for(let j=0;j<(phone?92:137);j++){
      const angle=random(-.79,.79),v=vent.strength*random(.41,1.13);
      spatter.push({
        vent,start:vent.start+random(.01,1.33)**1.73,
        offset:random(-.023,.023),vx:S*v*sin(angle)*.45,vy:h*v*cos(angle)*1.36,vz:S*random(-.29,.37),
        radius:S*(.0016+.017*random(0,1)**4),phase:random(.12,tau),
        spin:random(2.26,8.78),heat:random(.57,1.43)
      });
    }
  }
  for(let j=0;j<(phone?249:452);j++){
    ash.push({x:random(-.13,1.08),phase:random(.02,tau),life:random(1.79,5.42),
      speed:random(.52,1.64),start:random(-2.11,8.9),size:S*random(.0007,.0035),
      glow:Math.random()>.49});
  }
  const eruption=starts.map((start,i)=>`
    {float signX=(step(.5,fract(seed*17.))*2.-1.)*${i%2?'(-1.)':'1.'};
     vec2 source=vec2(.5+signX*(.287+.141*fract(seed*${31+i*3}.)),.741+.132*fract(seed*${47+i*7}.));
     vec2 q=(uv-source)*view/S;
     float dt=time-${start}-.52*fract(seed*${53+i*5}.);
     float flash=smoothstep(-.46,.12,dt)*(1.-smoothstep(.82,2.43,dt));
     float h=-q.y+.028*gust.b;
     float x=q.x+.19*h*gust.g;
     fountain+=.46*flash*bell(x*24.)*bell((h-.021)*25.);
     if(dt>.0&&dt<2.1){
       float top=.21*flash*(1.+gust.r*.83);
       float base=bell(x*(36.+320.*max(.0,h)))*smoothstep(-.03,.01,h);
       fountain+=base*(1.-smoothstep(.0,top+.001,h))*(1.42+gust.b);
     }
     vent+=flash*bell(length(q)*6.73);
    }`).join('');
  const terrain=gl?atmosphere(`
    uniform sampler2D photo;
    vec3 turbulence(vec2 p){
      vec3 a=field(p);
      vec3 b=field(2.13*p+.81*a.rb);
      vec3 c=field(4.76*p+a.gb+.78*b.xy);
      vec3 d=field(9.83*p+.93*c.rg+.43*b.gb);
      return a+.65*b+.41*c+.29*d+.16*field(21.47*p+d.gb);
    }
    // A jittered fracture network. The nearest two sites define a
    // bevel direction and the distance to the cooling crust's edge.
    vec4 fault(vec2 p){
      vec2 id=floor(p),f=fract(p);
      float lo=9.,hi=9.,tag=.0;
      vec2 d1=vec2(0.),d2=vec2(0.);
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 u=vec2(float(i),float(j));
        vec3 m=texture2D(lattice,(id+u+.5)/256.).rgb;
        vec2 d=u+(.058+.884*m.rg)-f;
        float r=dot(d,d);
        if(r<lo){d2=d1;d1=d;hi=lo;lo=r;tag=m.b;}
        else if(r<hi){d2=d;hi=r;}
      }
      float len=max(.05,length(d2-d1));
      return vec4((hi-lo)*.5/len,(d2-d1)/len,tag);
    }
    vec3 heat(float k){
      k=max(0.,k);
      return vec3(1.73,.089,.007)*k+vec3(.45,.58,.038)*k*k+vec3(.05,.07,.149)*k*k*k;
    }
    void main(){
      vec2 px=uv*view;
      float S=min(view.x,view.y),border=abs(uv.x-.5)*2.;
      vec2 q=(px-blade.xy)/blade.z;
      float side=smoothstep(.14,.8,border);
      float ignition=smoothstep(.03,1.76,time);
      vec3 gust=turbulence(px/S*vec2(5.41,4.73)+vec2(seed+.181*time,.75*time));
      vec3 smoke=turbulence(px/S*vec2(2.37,3.43)+gust.gb*.73+vec2(seed,.54*time));
      float vent=.0,fountain=.0;
      ${eruption}
      float soot=smoothstep(-.47,.63,smoke.r+.31*gust.r);
      float haze=side*ignition*(.31+.52*soot);
      float backlight=bell((.62-uv.y+.13*gust.r)*3.31)*haze;
      vec3 col=vec3(.041,.023,.029)*haze+vec3(.24,.122,.081)*soot*haze;
      col+=vec3(.96,.129,.009)*backlight*(.31+.81*vent);
      float alpha=haze;
      // Heat shimmer samples the real artwork and brightens only molten
      // portions of the blade while the ignition front runs to its point.
      vec2 card=vec2(.5+q.x*1.34,q.y);
      float pad=min(min(card.x,1.-card.x),min(card.y,1.-card.y));
      if(pad>.0){
        float wave=bell((q.y-.176-.56*time)*5.01);
        float heatBand=bell(7.79*q.x)*smoothstep(.12,.27,q.y)*smoothstep(.2,1.1,time);
        vec2 shimmer=field(q*vec2(15.,47.)+vec2(seed,4.13*time)).xy*heatBand;
        vec3 surface=texture2D(photo,card+shimmer*vec2(.014,.005)).rgb;
        float molten=smoothstep(.18,.69,surface.r-surface.b)*heatBand;
        float mask=smoothstep(.0,.08,pad)*heatBand;
        col=mix(col,surface,mask);
        col+=heat(molten*(.21+.17*gust.r+.31*wave));
        alpha=mix(alpha,1.,mask);
      }
      float phase=ignition*(.25+.75*smoothstep(1.43,4.28,time));
      float horizon=.896-.327*side-.137*phase;
      float rockY=uv.y-horizon;
      if(rockY>-.232){
        float depth=.42+.95*uv.y;
        vec2 p=vec2((px.x-.5*view.x)/S,(uv.y-.74)*view.y/S*2.09)/depth;
        vec2 v=p*6.51+seed;
        vec3 warp=turbulence(v*.67);
        vec3 crust=turbulence(v*3.62+warp.rg*.66);
        vec3 grit=field(v*52.+crust.gb*1.3)+.53*field(v*129.);
        float edge=rockY+.094*warp.x+.049*crust.g+.009*grit.b;
        float ground=smoothstep(-.013,.014,edge)*smoothstep(.0,.136,edge+.062);
        float born=time-.49-1.23*border-1.12*abs(uv.y-.82)+.59*warp.g;
        float rise=smoothstep(-.42,.43,born);
        ground*=rise;
        vec4 cell=fault(v+warp.gb*.57+crust.xy*.127+grit.xy*.027);
        float age=born-.53-.44*cell.w;
        float crack=smoothstep(-.07,1.32,age);
        // Slow shear in the channel core, with faster eddies around
        // stationary black slabs. The folds stay coherent across frames.
        vec2 down=vec2(.27*sin(seed+p.y*5.),1.);
        vec2 flow=v*1.74-down*(time*.85)+.67*warp.gb;
        vec3 a=field(flow*.73);
        vec3 b=field(2.06*flow+1.26*a.xz-time*.19);
        vec3 c=field(4.47*flow+1.21*b.gb+a.rg);
        vec3 d=field(9.42*flow+c.rg*1.33+b.gb*1.46);
        vec3 melt=a+.69*b+.45*c+.26*d;
        float stream=abs(sin(v.x*.69+warp.g+sin(v.y*.76+seed)+.43*warp.b));
        float channel=1.-smoothstep(.039,.277,stream);
        float widening=smoothstep(.37,2.81,age-.66*warp.g);
        float gap=.006+.027*crack+.037*widening*(.89+melt.g)+channel*.101*widening;
        float dike=cell.x-gap+.014*crust.r+.011*grit.r;
        float liquid=1.-smoothstep(-.009,.009,dike);
        float face=1.-smoothstep(.0,.064,dike);
        float fold=1.-smoothstep(.0,.129,abs(melt.r+.37*c.g));
        float bubbles=1.-smoothstep(.044,.52,melt.b+.17*melt.x);
        float glow=exp(-max(.0,dike)*17.);
        float cooling=1.-smoothstep(9.03,11.58,time+.72*warp.g);
        float energy=crack*(.86+.27*vent+.11*gust.b)*cooling;
        float temp=energy*(.37+.33*glow+.39*fold+.34*bubbles-.42*melt.b);
        vec3 lava=heat(temp)*(.83+.34*a.r+.26*c.r+.18*d.b);
        // Light cast by the cracks reaches the angled sides of the
        // individual plates. The upper faces catch a cooler sky reflection.
        vec3 N=normalize(vec3(cell.yz*face*1.84+crust.rb*.99+grit.rb*.65,.74));
        vec3 V=normalize(vec3(.5-uv.x,-.463,1.));
        vec3 L=normalize(vec3(-.32,-.817,.31));
        float diffuse=max(0.,dot(N,L));
        float spec=pow(max(0.,dot(N,normalize(V+L))),27.);
        float reflection=pow(max(0.,dot(N,normalize(vec3(cell.yz,.21)+V))),14.);
        vec3 granite=vec3(.079,.067,.084)*(.32+cell.w+crust.x*.52);
        granite+=vec3(.344,.335,.41)*(.397*diffuse+.81*spec);
        granite*=.69+.42*grit.z+.31*warp.g;
        granite*=1.-.53*face;
        granite+=vec3(.39,.32,.29)*spec*max(.0,crust.y+.24);
        granite+=vec3(1.03,.159,.024)*glow*energy*(.32+.71*reflection+.29*grit.r);
        granite+=vec3(.94,.184,.027)*max(0.,N.y)*energy*(.49*glow+.22*vent);
        vec3 floorCol=mix(granite,lava*(.71+.29*smoothstep(.0,.036,-dike)),liquid);
        floorCol+=heat(.137*energy)*channel;
        col=mix(col,floorCol,ground);
        col+=heat(.109*energy)*glow*.43*ground;
        col+=vec3(.73,.112,.009)*bell(edge*9.47)*rise*energy*soot*.54;
        alpha=mix(alpha,1.,ground);
      }
      col+=vec3(.91,.143,.018)*vent*(.39+.57*soot)+heat(fountain);
      gl_FragColor=vec4(col,alpha);
    }`,seed,cardSampler()):null;
  const vertex=`
    attribute vec3 pos;
    attribute vec2 randoms;
    varying vec2 uv,heat;
    uniform vec2 view;
    void main(){
      uv=vec2(mod(randoms.y,3.)-1.,floor(randoms.y/3.)-1.);
      heat=vec2(randoms.x,pos.z);
      gl_Position=vec4(pos.xy/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const fragment=`
    precision highp float;
    varying vec2 uv,heat;
    uniform sampler2D lattice;
    void main(){
      vec3 n=texture2D(lattice,uv*.027+heat.x).rgb-.5;
      float d=length(uv)+n.z*.12;
      if(d>.985)discard;
      vec3 N=normalize(vec3(uv,sqrt(max(.001,1.-d*d)))+.21*n);
      float key=max(0.,dot(N,normalize(vec3(.31,.84,.41))));
      float spec=pow(max(0.,dot(N,normalize(vec3(-.33,-.34,.81)))),34.);
      float heatFlow=heat.y*(.92+.93*n.r+.36*key-.28*d);
      heatFlow*=.23+.77*smoothstep(-.32,.21,n.g+.33*heat.y);
      vec3 color=vec3(.058,.029,.034)+vec3(.34,.28,.23)*spec;
      color+=vec3(1.81,.073,.004)*heatFlow+vec3(.72,.461,.071)*heatFlow*heatFlow;
      color+=vec3(.78,.186,.013)*key*key;
      gl_FragColor=vec4(color,1.);
    }`;
  const verts=gl?new Float32Array(30*spatter.length):null;
  function renderer(){
    const p=program(vertex,fragment),vb=buffer();
    if(!p)throw new Error('Lava particle shader unavailable');
    gl.useProgram(p);gl.uniform2f(gl.getUniformLocation(p,'view'),w,h);
    const pos=gl.getAttribLocation(p,'pos'),rnd=gl.getAttribLocation(p,'randoms');
    return count=>{
      if(!count)return;
      gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
      gl.bufferData(gl.ARRAY_BUFFER,verts.subarray(0,count),gl.STREAM_DRAW);
      gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,20,0);
      gl.enableVertexAttribArray(rnd);gl.vertexAttribPointer(rnd,2,gl.FLOAT,false,20,12);
      gl.drawArrays(gl.TRIANGLES,0,count/5);
      gl.disableVertexAttribArray(pos);gl.disableVertexAttribArray(rnd);
    };
  }
  const draw=gl?renderer():null;
  const flare=document.createElement('canvas');flare.width=flare.height=80;
  const c=flare.getContext('2d'),g=c.createRadialGradient(40,40,0,40,40,40);
  g.addColorStop(0,'#fffdd2');g.addColorStop(.174,'#ffa110cb');
  g.addColorStop(.452,'#ff3e097d');g.addColorStop(1,'#8d0e0300');
  c.fillStyle=g;c.fillRect(0,0,80,80);
  function light(x,y,r,a,ry=r){
    if(a<.001)return;
    ctx.globalAlpha=min(1,a);ctx.drawImage(flare,x-r,y-ry,2*r,2*ry);
  }
  function basalt(){
    const grid=[],cells=[],step=S*.085;
    // Each shared fracture has the same profile on both facing plates.
    const seams=new Map();
    function split(a,b){
      if(a[0]>b[0])return split(b,a).slice().reverse();
      const key=a[0]+','+b[0];
      if(!seams.has(key)){
        const points=[[...a]];
        for(let i=1;i<14;i++){
          const k=i/14,z=random(-.065,.065)+.03*sin(11*k);
          points.push([a[0]+k*(b[0]-a[0])+z*(b[1]-a[1]),a[1]+k*(b[1]-a[1])-z*(b[0]-a[0])]);
        }
        points.push(b);seams.set(key,points);
      }
      return seams.get(key);
    }
    for(let j=0;j<h/(step*.83)+4;j++){
      const row=[];grid.push(row);
      for(let i=0;i<w/step+4;i++)row.push([(i-1+random(-.36,.36))*step,(j-1+random(-.42,.42))*step*.83]);
    }
    for(let j=1;j<grid.length;j++)for(let i=1;i<grid[j].length;i++){
      const pts=[grid[j-1][i-1],grid[j-1][i],grid[j][i],grid[j][i-1]];
      const x=(pts[0][0]+pts[2][0])*.5,y=(pts[0][1]+pts[2][1])*.5;
      const edge=Math.abs(x/w-.5);
      if(y/h<.834-.763*edge+random(-.071,.071))continue;
      const rim=pts.flatMap((a,i)=>split(a,pts[(i+1)%4]));
      cells.push({x,y,pts:rim,start:.53+1.96*edge+random(.0,1.3),phase:random(0,tau)});
    }
    return t=>{
      const tint=ctx.createLinearGradient(0,0,0,h);
      tint.addColorStop(0,'#1a0e1337');tint.addColorStop(.48,'#ff420315');tint.addColorStop(1,'#ff3e0797');
      ctx.fillStyle=tint;ctx.fillRect(0,0,w,h);
      for(const {x,y,pts,start,phase} of cells){
        const age=t-start;if(age<=0)continue;
        const pulse=.5+.5*sin(phase+t*2.41);
        const k=smooth(age),r=1-(.058+.19*pulse)*smooth((age-.47)*.72);
        const paint=(scale,fill)=>{
          ctx.fillStyle=fill;ctx.beginPath();
          for(const [u,v] of pts)ctx.lineTo(x+(u-x)*scale,y+(v-y)*scale);
          ctx.closePath();ctx.fill();
        };
        ctx.globalAlpha=k;
        paint(1.025,pulse>.63?'#ffbb29':'#ff5f06');
        paint((1+r)*.5,pulse>.63?'#ff6003':'#c63009');
        const color=ctx.createLinearGradient(x-step*.22,y-step*.43,x+step*.17,y+step*.45);
        color.addColorStop(0,'#625052');color.addColorStop(.24,'#261d1e');color.addColorStop(.77,'#0c080e');
        color.addColorStop(1,'#9e2e11');
        paint(r,color);
      }
      ctx.globalAlpha=1;
    };
  }
  const fallback=gl?null:basalt();
  return(t,b)=>{
    if(terrain)terrain(t,b);else fallback(t);
    let count=0;
    ctx.globalCompositeOperation='lighter';
    for(const vent of vents){
      const age=t-vent.start;
      if(age<-.36||age>2.16)continue;
      const glow=smooth((age+.36)*2.46)*smooth(2.16-age);
      light(vent.x*w,vent.y*h,S*.181,.42*glow,S*.067);
      light(vent.x*w,vent.y*h,S*.052,.35*glow,S*.17);
    }
    for(const p of spatter){
      const age=t-p.start;
      if(age<0||age>2.5)continue;
      const dy=.79*age*age*h-p.vy*age;
      if(dy>0)continue;
      const x=w*p.vent.x+p.offset*S+p.vx*age,y=h*p.vent.y+dy;
      const r=p.radius*(1+p.vz/S*age)*smooth(-dy/14);
      const a=p.phase+p.spin*age;
      const heat=p.heat*exp(-1.59*age);
      if(draw){
        const vx=cos(a)*r,vy=sin(a)*r,stretch=1.21+.43*sin(a*.7)+exp(-age*8);
        for(const code of [0,2,8,0,8,6]){
          const u=code%3-1,v=(Math.floor(code/3)-1)*stretch;
          verts[count++]=x+vx*u-vy*v;verts[count++]=y+vy*u+vx*v;
          verts[count++]=heat;verts[count++]=p.phase;verts[count++]=code;
        }
      }else{
        ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
        ctx.fillStyle=heat>.4?'#ffb635':heat>.23?'#d54112':'#280f11';
        ctx.beginPath();ctx.ellipse(x,y,r,1.51*r,a,0,tau);ctx.fill();ctx.globalCompositeOperation='lighter';
      }
      light(x,y,5*r,heat*.28);
    }
    if(draw)draw(count);
    for(const p of ash){
      const u=(t-p.start)/p.life;if(u<=0||u>=1)continue;
      const a=p.phase+t*p.speed;
      const x=w*p.x+S*(.082*sin(a)+.019*cos(3*a)),y=h*(1.13-1.31*u)+S*.032*sin(a*1.72);
      const strength=sin(PI*u)*smooth(t/2.13);
      if(p.glow)light(x,y,p.size*2.31,strength*.88,p.size*(3.14+1.07*sin(a*3.1)));
      else{
        ctx.globalCompositeOperation='source-over';ctx.globalAlpha=strength*.82;ctx.fillStyle='#170f11';
        ctx.beginPath();ctx.ellipse(x,y,p.size,p.size*.52,a*4.21,0,tau);ctx.fill();ctx.globalCompositeOperation='lighter';
      }
    }
    const H=b.height;
    light(b.x,b.y+.843*H,.351*H,.37+.41*pulse((t-1.27)*3.61),H*.089);
    for(const u of [.044,.21,.32,.49,.67,.8]){
      light(b.x,b.y+H*u,H*.047,.47+.37*cos(u*18-t*3.7)+.47*pulse((t-u*1.43)*5.12));
    }
  };
});
