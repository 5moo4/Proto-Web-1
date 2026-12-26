// XI · 심해의 물결
'use strict';
ArmoryNature('tide',({w,h,ctx,gl,img,random,smooth,program,noise,quad,texture,buffer})=>{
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
