// XIX · 붉은 장미의 유혹. A spiral of curled, overlapping petals unwinds
// into a rose, then the outer petals are carried away by the cross-draft.
'use strict';
ArmoryNature('rose',({w,h,ctx,gl,program,buffer,texture,quad,noise,random,smooth,invalidate})=>{
  const {PI,cos,sin,min,max,abs,sqrt,exp}=Math,turn=PI*2;
  const mobile=w<650,unit=min(w,h),seed=random(0,turn),hand=sin(seed)>0?1:-1;
  const skyVertex=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const skyFragment=`
    precision highp float;
    uniform sampler2D grain;
    uniform vec2 viewport;
    uniform vec3 guard;
    uniform float time,seed;
    varying vec2 uv;
    vec3 n(vec2 p){
      vec2 u=fract(p);
      return texture2D(grain,(floor(p)+u*u*(3.-2.*u)+.5)/256.).rgb-.5;
    }
    float bell(float x){return exp(-x*x);}
    void main(){
      vec2 s=(uv*viewport-guard.xy)/guard.z;
      float k=abs(uv.x-.5)*2.;
      float u=s.y+.228;
      vec2 q=vec2(uv.x*viewport.x/viewport.y,uv.y);
      vec2 flow=q*vec2(3.,4.)+vec2(seed,time*.22);
      vec3 c=n(flow+vec2(.27*sin(time*.53),0.));
      vec3 b=n(flow*2.8+c.rg*1.6-vec2(.24*time,.0));
      vec3 a=n(flow*6.1+c.bg*1.9+1.7*b.rg);
      float haze=.52+.58*c.r+.42*b.g+.19*a.r;
      float start=smoothstep(-.2,1.1,time-1.32*k);
      float edge=smoothstep(.14,.97,k);
      float vignette=edge+.45*smoothstep(.21,.55,abs(uv.y-.46));
      float body=clamp(haze*.61+.25,0.,1.)*vignette;
      vec3 col=vec3(.117,.004,.035)*body;
      col+=vec3(.42,.02,.075)*body*max(.0,haze-.075);
      // Fine threads of scented smoke resolve from the bright folds of the veil.
      float bend=sin(5.21*k-.81*time+seed+uv.x*3.2);
      float axis=(uv.y-guard.y/viewport.y-.2*k-.204*k*bend);
      float f=axis+.27*k*c.g+.094*k*b.b+.045*k*a.x;
      float folds=bell(f*4.3)+.37*bell(17.*f)+.12*bell(94.*f);
      float ripple=.56+.44*cos(29.*f+3.*c.g);
      col+=vec3(.66,.05,.17)*folds*ripple*(.065+.61*k)*max(.05,haze);
      float alpha=.68*body+.14*folds*k;
      float beam=bell((abs(s.x)-.034-.018*b.r)*41.)*smoothstep(.214,.31,u)*(1.-smoothstep(.76,.875,u));
      float magic=bell(s.x*6.)*bell(s.y*11.);
      col=col*start+vec3(1.,.17,.30)*(.3*beam+.32*magic)*(.71+.29*cos(time*3.41));
      gl_FragColor=vec4(col,min(.87,alpha*start));
    }`;
  const vertex=`
    attribute vec2 uv;
    attribute vec4 shape;
    attribute vec3 detail;
    uniform vec2 viewport;
    uniform vec4 centre,rotation;
    uniform vec2 life;
    varying vec3 normal,p;
    varying vec2 st;
    varying vec3 tint;
    // A tightly furled spiral at the heart, an arched cup at the base,
    // and a lip that curls away from the flower as each petal opens.
    vec3 rose(vec2 t,float open){
      float x=t.x,y=t.y,w=x*x;
      float f=shape.y,theta=shape.x,phase=detail.x;
      float v=y*(1.-.19*w*y-.056*w*w*w-.025*exp(-49.*w)*y*y);
      float curl=sin(3.14159*v);
      float ripple=sin(x*5.+phase+v*3.)+.24*sin(x*14.+phase+v);
      float a=theta+x*shape.z*(.67+.34*sin(2.4*v))+(.45-.22*f)*v;
      float base=.018+f*.117;
      float r=base+(.073+.163*f+.616*f*open)*v;
      r+=(.039+.078*f)*curl-.105*f*open*sin(3.14159*v*v*v);
      r+=x*(.019+.067*f)*v+.014*ripple*v*v;
      float height=.407+.098*f-.462*f*f*open;
      float z=-.24+height*v+.325*v+.185*curl*f*open;
      z-=(.08+.059*open)*f*pow(v,7.);
      z+=v*(shape.w+.028*sin(phase+3.*x)+.023*ripple*v+.027*x-.13*w);
      return vec3(vec2(cos(a),sin(a))*r,z);
    }
    vec3 petal(vec2 t){
      float x=t.x,y=.5-.499*cos(t.y*3.14159);
      float v=y*(1.-.099*x*x-.05*exp(-32.*x*x));
      float breadth=sin(t.y*3.14159)*(.29+.46*y)+.006;
      float bend=life.y;
      return vec3(x*breadth,v-.51,.109*x*x-.216*sin(3.14159*v)
          +.12*sin(x*3.1+bend)*v*v+.035*sin(x*7.2+bend)*v+.09*x*(v-.54));
    }
    vec3 surface(vec2 t,float open){return shape.y<0.?petal(t):rose(t,open);}
    void main(){
      float grown=smoothstep(.0,1.,life.x-detail.y);
      vec3 v=surface(uv,grown);
      vec3 du=surface(uv+vec2(.001,0.),grown)-v;
      vec3 dv=surface(uv+vec2(.0,.001),grown)-v;
      vec3 c=cos(rotation.xyz),s=sin(rotation.xyz);
      mat3 basis=mat3(c.z,s.z,0.,-s.z,c.z,0.,0.,0.,1.)*
                 mat3(c.y,0.,-s.y,0.,1.,0.,s.y,0.,c.y)*
                 mat3(1.,0.,0.,0.,c.x,s.x,0.,-s.x,c.x);
      normal=basis*normalize(cross(du,dv)+vec3(0.,0.,1.e-11));
      p=basis*v;
      float focal=1.74*max(viewport.x,viewport.y);
      float d=1.-p.z*centre.w/focal;
      vec2 screen=(centre.xy/viewport*2.-1.)*d+p.xy*centre.w*2./viewport;
      gl_Position=vec4(screen*vec2(1.,-1.),-(centre.z+p.z*centre.w)/focal,d);
      st=uv;tint=vec3(rotation.w*detail.z,shape.y,detail.x+life.y);
    }`;
  const fragment=`
    precision highp float;
    varying vec3 normal,p,tint;
    varying vec2 st;
    uniform float material,light;
    uniform sampler2D grain,velvet;
    void main(){
      float f=tint.y,v=st.y;
      vec2 q=vec2(st.x*.43+.5,.06+.88*v)+.041*sin(tint.z*vec2(4.,3.));
      vec3 pigment=texture2D(velvet,q).rgb;
      vec3 fibre=texture2D(grain,(q*vec2(27.,6.)+tint.z*23.)/256.).rgb-.5;
      vec3 pore=texture2D(grain,(q*161.+tint.z*17.)/256.).rgb-.5;
      vec3 N=normalize(normal);
      if(N.z<0.)N=-N;
      N=normalize(N+vec3(.104*fibre.xy+.062*pore.rg,0.));
      vec3 L=normalize(vec3(-.54+.36*light,-.73,.49)-p*.27);
      vec3 H=normalize(vec3(0.,0.,1.)+L);
      float diff=max(0.,dot(N,L));
      float back=max(0.,dot(-N,L));
      float sheen=pow(1.-abs(N.z),2.3);
      float wax=pow(max(0.,dot(N,H)),25.);
      float margin=max(abs(st.x),v);
      float lip=smoothstep(.83,1.,margin);
      float rim=smoothstep(.964,1.,margin);
      float ao=f<0.?.97:(.20+.77*smoothstep(.28,1.,v))*(.78+.31*f);
      vec3 red=mix(vec3(.69,.029,.086),pigment*vec3(1.04,.89,1.07),material*.61);
      red*=.966+.067*fibre.y+.081*pore.z;
      red*=vec3(tint.x,.82+.24*tint.x,.89+.32*tint.x);
      vec3 col=red*(.42+.71*diff+.28*back+.28*lip)*ao;
      col+=vec3(.88,.153,.232)*(.21*sheen+.109*lip+.19*rim*diff+.23*back*lip)*ao;
      col+=vec3(1.,.64,.51)*(.104*wax+.17*rim*sheen+.105*lip*diff)*ao;
      // Microscopic drops catch the moving key light.
      vec2 cell=vec2(st.x*6.,st.y*9.)+tint.z;
      vec3 offsets=texture2D(grain,(floor(cell)+.5)/256.).rgb;
      vec2 spot=(fract(cell)-.24-.52*offsets.rg)/.094;
      float r2=dot(spot,spot);
      if(r2<1. && offsets.b>.939){
        vec3 drop=normalize(vec3(spot,sqrt(1.-r2)));
        col*=.63+.49*max(.0,-dot(drop,L));
        col+=vec3(1.,.83,.71)*pow(max(.0,dot(drop,H)),11.);
      }
      gl_FragColor=vec4(col,1.);
    }`;

  function model(loose,nx,ny){
    const pts=[],idx=[];
    // Each whorl has its own pitch and order of release.
    const rings=loose?[1]:[3,4,5,6,7,8,9];
    for(const [k,count] of rings.entries()){
      for(let j=0;j<count;j++){
        const a=j*turn/count+k*2.4+random(-.13,.13),f=loose?-1:k/6;
        const shape=[a,f,random(4.12,5.10)/count,random(-.045,.045)];
        const detail=[random(0,turn),.58*(1-f)+random(-.11,.09),random(.85,1.09)];
        const base=pts.length/9;
        for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
          pts.push(2*x/nx-1,y/ny,...shape,...detail);
          if(x===nx||y===ny)continue;
          const i=base+(nx+1)*y+x;
          idx.push(i,i+1,i+nx+1,i+1,i+nx+2,i+nx+1);
        }
      }
    }
    const points=buffer(),indices=buffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,points);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pts),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
    return {points,indices,count:idx.length};
  }
  function renderer(){
    const sky=program(skyVertex,skyFragment),rose=program(vertex,fragment);
    if(!sky||!rose)throw Error('Velvet rose shader unavailable');
    const slots=(p,keys)=>Object.fromEntries(keys.map(key=>[key,gl.getUniformLocation(p,key)]));
    const a=slots(sky,['viewport','guard','time','seed']);
    const b=slots(rose,['viewport','centre','rotation','life','material','light','velvet']);
    const attrs=['uv','shape','detail'].map(name=>gl.getAttribLocation(rose,name));
    // Keep the dense curl mesh for the foreground blooms. The smaller,
    // distant buds keep all seven whorls with fewer triangles per petal.
    const models=[model(false,16,13),model(true,10,8),model(false,10,8)];
    gl.activeTexture(gl.TEXTURE0);noise();
    gl.useProgram(sky);gl.uniform2f(a.viewport,w,h);gl.uniform1f(a.seed,seed);
    gl.useProgram(rose);gl.uniform2f(b.viewport,w,h);gl.uniform1i(b.velvet,1);
    const tex=texture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([171,7,26,255]));
    // Sample on the active frame only. An asset that finishes after a card
    // switch must never touch the next sword's shared context.
    const image=new Image();
    image.onload=invalidate;
    if(location.protocol!=='file:')image.src='./assets/armory/rose-petal-v1.webp';
    let ready=false;
    return (t,blade,items)=>{
      if(!ready&&image.naturalWidth&&image.complete){
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        ready=true;
      }
      gl.useProgram(sky);
      gl.uniform1f(a.time,t);
      gl.uniform3f(a.guard,blade.x,blade.y+.228*blade.height,blade.height);
      quad(sky);
      gl.useProgram(rose);
      gl.uniform1f(b.material,ready?smooth(t*1.4):0);
      gl.uniform1f(b.light,cos(t*.94+seed));
      gl.enable(gl.DEPTH_TEST);
      for(const attr of attrs)gl.enableVertexAttribArray(attr);
      for(const [k,m] of models.entries()){
        gl.bindBuffer(gl.ARRAY_BUFFER,m.points);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.indices);
        gl.vertexAttribPointer(attrs[0],2,gl.FLOAT,false,36,0);
        gl.vertexAttribPointer(attrs[1],4,gl.FLOAT,false,36,8);
        gl.vertexAttribPointer(attrs[2],3,gl.FLOAT,false,36,24);
        for(const o of items){
          if(o.mesh!==k||o.r<.48)continue;
          gl.uniform4f(b.centre,o.x,o.y,o.z,o.r);
          gl.uniform4f(b.rotation,o.rx,o.ry,o.rz,o.tone);
          gl.uniform2f(b.life,o.open,o.phase);
          gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0);
        }
      }
      for(const attr of attrs)gl.disableVertexAttribArray(attr);
      gl.disable(gl.DEPTH_TEST);
    };
  }

  // Two climbing briars open in opposite directions. Each carries one
  // focal blossom and progressively smaller buds towards its tip.
  const roses=[],petals=[];
  for(const side of [-1,1]){
    const direction=hand*side;
    const bottom=direction<0;
    const pos=bottom?[.79,.91,.602,.217,.114]:[.241,.127,.371,.815,.928];
    for(let i=0;i<(mobile?4:5);i++){
      const dx=[.117,.262,.028,.062,.171][i];
      const edge=(mobile?.33:1)*dx+random(-.02,.02);
      const r=[.181,.096,.081,.14,.077][i]*random(.92,1.12)*unit;
      const start=[.15,1.06,2.18,3.1,4.66][i]+random(0,.51)+(side===1?.44:0);
      roses.push({side,start,edge,r,y:pos[i]+random(-.022,.022),z:unit*(i===0?.151:-.09*i),
        phase:random(0,turn),rx:direction*random(.16,.54),ry:-side*random(.06,.53),tone:random(.82,1.11)});
    }
  }
  for(let i=0;i<(mobile?98:166);i++){
    const parent=roses[i%roses.length],lens=i%13===0;
    const start=parent.start+random(.67,6.19);
    petals.push({parent,start,r:unit*(lens?random(.079,.137):random(.014,.052)),
      side:parent.side,life:random(3.06,6.4),height:random(-.18,.22),spin:random(1.03,3.22),
      phase:random(0,turn),tone:random(.75,1.3),drift:random(.13,.53),z:unit*(lens?.51:random(-.24,.34))});
  }
  function anchor(f,t){
    const age=t-f.start,reach=smooth(age/2.05);
    const x=w*(.5+f.side*(.5-f.edge))+unit*(f.side*.17*(1-reach)+.013*sin(f.phase+.84*t));
    const y=h*f.y+unit*(.112*f.side*hand*(1-reach)+.015*cos(f.phase+t*.73));
    return {x,y};
  }
  function scene(t,b){
    const list=[];
    for(const f of roses){
      const age=t-f.start;
      if(age<0)continue;
      const open=1.75*smooth((age-.42)/3.32);
      const {x,y}=anchor(f,t),phase=f.phase+t*.55;
      list.push({mesh:f.r<unit*.12?2:0,x,y,z:f.z,r:f.r*smooth(age/1.35),open,tone:f.tone,phase:f.phase,
        rx:f.rx+.15*cos(phase)+.48*(1-smooth(age/3.4)),ry:f.ry+.116*sin(phase),
        rz:f.phase+.072*age+.19*sin(phase)});
    }
    for(const p of petals){
      const age=t-p.start,u=age/p.life;
      if(u<=0||u>=1)continue;
      const {x,y}=anchor(p.parent,p.start);
      const curl=p.phase+p.spin*age,loop=sin(PI*u);
      const rise=.12*sin(t*.86+seed)+.27+.33*abs(p.height);
      const dx=p.drift*(.45+.71*smooth(u*1.87))+.23*sin(PI*u);
      const px=x+w*p.side*(.28*u*u*u-dx*u)+unit*.083*cos(curl*.86)*loop;
      const py=y+h*(u*p.height+.16*u*u+rise*(.5-y/h)*loop)+unit*.141*sin(curl*.53)*loop;
      // Wind splits around the blade and rejoins it beyond the crossguard.
      const shaft=smooth((py-b.y)/(.18*b.height))*smooth((b.y+b.height-py)/(.24*b.height));
      const keep=smooth((.23*b.height-abs(px-b.x))/(.15*b.height))*shaft;
      const depth=1.+.27*sin(curl*.57)+.19*(p.z/unit);
      list.push({mesh:1,x:px,y:py,z:p.z+.08*unit*cos(curl),
        r:p.r*depth*smooth(u/.15)*smooth((1-u)/.22)*(1-.89*keep),
        open:1,rx:curl,ry:sin(curl*.69)*1.8,rz:curl*.63+p.phase,
        phase:curl*.84,tone:p.tone*(.86+.14*cos(curl))});
    }
    return list;
  }

  function fallback(t,b,items){
    const wash=ctx.createRadialGradient(b.x,b.y+b.height*.48,0,b.x,b.y+b.height*.48,max(w,h)*.67);
    wash.addColorStop(0,'#5f002400');wash.addColorStop(.57,'#8d082c52');wash.addColorStop(1,'#300015ce');
    ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
    for(const o of items.sort((a,b)=>a.z-b.z)){
      if(o.r<.48)continue;
      ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rz);
      ctx.scale((.13+.87*abs(cos(o.ry)))*o.r,(.13+.87*abs(cos(o.rx)))*o.r);
      if(o.mesh!==1){
        const openness=.25+.75*smooth(o.open*.84);
        ctx.scale(openness,openness);
        ctx.fillStyle='#520018';ctx.beginPath();ctx.arc(0,0,.71,0,turn);ctx.fill();
        for(let i=31;i>=1;i--){
          ctx.rotate(2.4);
          const r=.055+.915*(i/31)**.84;
          ctx.save();ctx.scale(r,r);
          const g=ctx.createLinearGradient(0,.26,.03,1.03);
          g.addColorStop(0,'#30000d');g.addColorStop(.69,'#790019');
          g.addColorStop(.92,i%2?'#bf1238':'#a40025');g.addColorStop(1,'#ff879e');
          ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(-.63,.4);
          ctx.bezierCurveTo(-.56,.94,-.26,1.04,.08,.965);
          ctx.bezierCurveTo(.36,.97,.72,.84,.76,.34);
          ctx.bezierCurveTo(.48,.58,-.29,.455,-.63,.4);ctx.fill();
          ctx.restore();
        }
      }else{
        const g=ctx.createLinearGradient(-.33,0,.51,.26);
        g.addColorStop(0,'#ec3354');g.addColorStop(.47,'#770320');g.addColorStop(1,'#cf1833');
        ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(0,-.5);
        ctx.bezierCurveTo(-.28,-.21,-.97,.48,0,.43);
        ctx.bezierCurveTo(.75,.67,.55,-.3,0,-.5);ctx.fill();
      }
      ctx.restore();
    }
  }

  const spark=document.createElement('canvas'),g=spark.getContext('2d');
  spark.width=spark.height=96;
  const halo=g.createRadialGradient(48,48,0,48,48,48);
  for(const [offset,colour] of [[0,'#fffdfa'],[.062,'#ffdac8f9'],[.18,'#ff789793'],
      [.38,'#ff16524d'],[1,'#ff004800']])halo.addColorStop(offset,colour);
  g.fillStyle=halo;g.fillRect(0,0,96,96);
  function glow(x,y,r,a){
    if(a<.008)return;
    ctx.globalAlpha=min(1,a);ctx.drawImage(spark,x-r,y-r,2*r,2*r);
  }
  const thorns=Array.from({length:4},(_,i)=>({
    side:i%2?1:-1,sign:i>1?1:-1,phase:random(0,turn),extent:random(.91,1.15),
    start:random(.05,.49)+(i>=2?1.1:0),height:random(.29,.45),
    dust:Array.from({length:mobile?87:160},()=>({u:Math.random(),phase:random(0,turn),
      width:random(.002,.055),r:random(.25,1.23)}))
  }));
  // Small hooked gold barbs and a stream of luminous grains trace the path
  // of the binding charm as it travels out from each rose on the guard.
  function charm(t,b,d){
    const age=t-d.start,progress=smooth(age/2.61),amp=smooth(age/.69)*smooth((11.61-t)/1.92);
    if(amp<.01)return;
    const x0=b.x+d.side*b.height*.088,y0=b.y+.228*b.height;
    const blossom=roses.find(f=>f.side===d.side&&((f.y>.5)===(d.sign>0)));
    const end=anchor(blossom,t);
    const reach=(end.x-x0)*d.side;
    const phi=t*.83+d.phase;
    const trail=(u,v)=>{
      const wave=sin(PI*u),twist=sin(8.31*u-phi)+.35*cos(18.*u-phi*.67);
      const spiral=v*(.42+.58*u)*unit*.071;
      const x=x0+d.side*(reach*u+.08*unit*twist*wave*d.extent)+spiral*sin(15*u-phi);
      const y=y0+(end.y-y0)*u+.19*h*d.sign*d.height*twist*wave+.1*unit*sin(phi+u*7.4)*wave+spiral*cos(15*u-phi);
      return [x,y];
    };
    const path=ctx.createLinearGradient(x0,y0,x0+reach*d.side,y0);
    path.addColorStop(0,'#ff8ba4');path.addColorStop(.27,'#ffd5b7');
    path.addColorStop(.54,'#ff5b7b');path.addColorStop(1,'#ff859155');
    ctx.strokeStyle=path;
    for(let i=0;i<3;i++){
      ctx.beginPath();
      for(let j=0;j<=90;j++){
        const u=progress*j/90;
        ctx.lineTo(...trail(u,i===0?0:i===1?.39:-.69));
      }
      if(!i){
        ctx.globalAlpha=amp*.063;ctx.lineWidth=5;ctx.stroke();
      }
      ctx.globalAlpha=amp*(i===0?.54:.22);ctx.lineWidth=i===0?.98:.64;ctx.stroke();
    }
    ctx.fillStyle=path;
    for(let i=1;i<=12;i++){
      const u=i/13;
      if(u>progress)break;
      const [x,y]=trail(u,0),[xx,yy]=trail(u+.01,0);
      const len=unit*.015*(1-u*.63)*smooth((progress-u)/.08);
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(yy-y,xx-x));
      ctx.scale(len,i%2?-len:len);ctx.globalAlpha=amp*.68;
      ctx.beginPath();ctx.moveTo(-.26,0);ctx.quadraticCurveTo(.12,-.16,.5,-.96);
      ctx.quadraticCurveTo(.48,-.22,.22,0);ctx.closePath();ctx.fill();ctx.restore();
    }
    const [x,y]=trail(progress,0);
    glow(x,y,unit*.088,amp*(1-progress*.63));
    for(const m of d.dust){
      const u=(m.u+t*.187)%1;
      if(u>progress)continue;
      const angle=phi+m.phase+u*9.3;
      const [x,y]=trail(u,.41*sin(angle));
      const spread=unit*m.width*(.26+1.58*u)*(.65+.35*cos(angle));
      const px=x+spread*cos(angle),py=y+spread*sin(angle);
      const a=amp*(.28+.72*sin(1.73*angle)**4)*smooth((progress-u)/.08);
      if(m.r>.91)glow(px,py,m.r*8,a*.78);
      ctx.globalAlpha=a;ctx.fillStyle='#ffd5ba';ctx.fillRect(px,py,m.r,m.r);
    }
  }
  const dust=Array.from({length:mobile?239:520},(_,i)=>({
    x:Math.random(),y:Math.random(),z:random(.4,1.2),phase:random(0,turn),
    r:i%9?random(.4,1.74):random(3.1,13.8)
  }));
  function magic(t,b){
    ctx.globalCompositeOperation='lighter';
    for(const d of thorns)charm(t,b,d);
    for(const m of dust){
      const off=m.phase+t*1.37;
      const x=w*m.x+unit*.043*cos(off*.57),y=h*((m.y+2-.033*t*m.z)%1)+unit*.011*sin(off);
      const a=smooth(t-abs(m.x-.5)*3.6)*(.32+.68*sin(off)**6)*m.z;
      if(m.r>2)glow(x,y,3.7*m.r,a*.32);
      else{
        ctx.globalAlpha=min(1,a*.82);ctx.fillStyle='#ffc99f';ctx.beginPath();ctx.arc(x,y,m.r*.53,0,turn);ctx.fill();
      }
    }
    const H=b.height,pulse=.5+.5*cos(t*3.41);
    glow(b.x,b.y+H*.228,H*.205,.48+.32*pulse);
    for(const side of [-1,1])glow(b.x+side*H*.092,b.y+.228*H,H*.077,.56+.27*pulse);
    for(let i=0;i<2;i++){
      ctx.beginPath();
      for(let j=0;j<=90;j++){
        const u=j/90,angle=u*17.4+3.05*t+i*PI;
        const radius=.054*sin(u*PI)**.52;
        const x=b.x+H*radius*sin(angle),y=b.y+H*(.233+.605*u+.22*radius*cos(angle));
        ctx.lineTo(x,y);
        if(j%3===0)glow(x,y,H*.032,.15+.135*sin(angle));
      }
      ctx.globalAlpha=.59;ctx.lineWidth=.7;ctx.strokeStyle='#ffb8ba';ctx.stroke();
    }
    glow(b.x,b.y+H*.843,H*.145,.43+.49*(1-pulse));
  }
  const paint=gl?renderer():fallback;
  return (t,b)=>{
    paint(t,b,scene(t,b));
    magic(t,b);
  };
});
