// XXV · 백골의 왕좌
'use strict';
ArmoryNature('bone',({w,h,actor,landmark,spatial,gl,ctx,random,smooth,program,quad,noise,buffer})=>{
  const {sin,cos,PI,min,exp}=Math;
  const S=min(w,h),narrow=w<h*.89,tau=PI*2,seed=random(0,53),first=Math.random()>.5?1:-1;
  const pulse=x=>exp(-x*x);
  const guards=[],ribs=[];
  for(const side of [-1,1]){
    const lag=side===first?0:.51;
    for(let i=0;i<3;i++){
      const main=i===0,lead=first===side;
      const offset=main?random(.319,.352):i===1?random(.419,.483):random(.253,.301);
      const target=main?random(.647,.691)+(lead?-.047:.053):
        i===1?random(.827,1.014):random(.882,1.056);
      guards.push({side,main,x:w*(.5+side*offset),
        target:h*(target-(narrow?.047:0)),
        size:S*(main?(lead?random(.149,.158):random(.113,.133)):random(.042,.082)),
        roll:main?random(-.29,.18):random(-.62,.55),
        turn:main?(lead?random(.06,.21):random(.47,.68)):random(-.36,.81),
        tilt:main?random(-.12,.13):random(-.29,.27),
        age:random(.11,.96),gape:random(.029,.162),width:random(.925,1.026),
        phase:random(0,tau),birth:lag+(main?.85:random(.22,1.12)),
        lift:main?2.65:random(1.72,2.46),fall:random(8.7,9.83)});
    }
    for(let i=0;i<13;i++){
      const u=i/12;
      ribs.push({side,base:w*(.5+side*(.5-.247*u)),tip:w*(.5+side*(.498-.296*u)),
        y:h*(1.08+random(0,.064)),height:h*(.87-.50*u+random(-.066,.055)),
        reach:S*random(.034,.139),radius:S*random(.021,.031)*(1-.39*u),
        start:lag+.09+u*1.35+random(0,.42),end:random(8.69,10.06),
        speed:random(1.64,2.32),phase:random(0,tau)});
    }
  }
  guards.sort((a,b)=>a.size-b.size);
  const air=Array.from({length:narrow?142:310},()=>({
    x:random(-.02,1.02),a:random(0,tau),z:random(.15,1.49),birth:random(0,5.7),
    speed:random(.08,.24),life:random(3,7),spark:Math.random()<.24
  }));
  const flat=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
  const mist=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D wind;
    uniform vec2 view;
    uniform float t,seed;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(wind,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    void main(){
      float side=abs(uv.x-.5)*2.;
      vec2 p=uv*vec2(view.x/view.y*4.5,3.3)+seed;
      p.y+=.16*t;
      vec3 a=n(p);
      vec3 b=n(p*2.7+a.xz*1.41+vec2(.29*t,0.));
      vec2 veil=p*vec2(7.,4.)+a.xy*3.95+b.xz*2.37;
      vec3 c=n(veil),d=n(veil*2.17+c.rg*1.76);
      float fog=.94*a.g+.59*b.b+.35*c.r+.21*d.g+.11*n(veil*5.43+d.rb).r;
      float dust=smoothstep(-.34,.62,fog);
      float u=(uv.x-.5)/(uv.y+1.11);
      float shaft=n(vec2(u*47.+seed+.04*t,seed)).r+.48*n(vec2(u*133.+seed,t*.14)).g;
      float ray=smoothstep(-.31,.77,shaft)*(1.-uv.y)*(.72+dust*.75);
      float halo=exp(-8.*abs(side-.66)-3.6*abs(uv.y-.66));
      float wake=smoothstep(0.,2.4,t-.9*(1.-uv.y));
      float strength=smoothstep(.02,.71,side)*wake;
      vec3 light=vec3(.17,.22,.32)*ray+vec3(.34,.57,.48)*dust*halo;
      light+=vec3(.24,.38,.34)*dust*dust*smoothstep(.29,.93,uv.y);
      gl_FragColor=vec4((vec3(.014,.025,.04)+light)*strength,(.54+.29*dust)*strength);
    }`;
  const minerals=`
    uniform sampler2D wind;
    vec3 marble(vec3 p){
      vec2 q=p.xy+.31*p.zy+.23*p.xz;
      vec3 a=texture2D(wind,q*.021).rgb-.5;
      vec3 b=texture2D(wind,q*.127+.01*a.xy).rgb-.5;
      vec3 c=texture2D(wind,q*.31+.005*b.gb).rgb-.5;
      vec3 d=texture2D(wind,q*.95+.005*b.rb).rgb-.5;
      return a*.91+b*.61+c*.37+d*.36;
    }
    vec3 ivory(vec3 p,vec3 normal,float ao,float edge){
      vec3 stone=marble(p);
      float crack=1.-smoothstep(.008,.048,abs(stone.b*.48+stone.g*.13));
      vec3 N=normalize(normal+stone*.244);
      float key=max(0.,dot(N,normalize(vec3(-.37,-.77,.56))));
      float blue=max(0.,dot(N,normalize(vec3(.81,-.41,-.43))));
      float grain=.84+.34*stone.r+.22*stone.g-.39*crack*smoothstep(-.12,.4,stone.r);
      vec3 base=mix(vec3(.066,.043,.029),vec3(.89,.797,.649),ao);
      vec3 col=base*grain*(.16+.91*key);
      col+=vec3(.48,.68,.87)*blue*blue*ao;
      col+=vec3(.32,.44,.419)*edge*ao;
      col+=vec3(.72,.46,.25)*max(0.,N.y)*.31*ao;
      return col;
    }`;
  // Each sentinel is carved in its own coordinate system. Both eyes, the split
  // nasal cavity and the space behind the teeth are true concave surfaces.
  const maskVertex=`
    attribute vec2 corner;
    uniform vec2 view;
    uniform vec3 pose;
    varying vec2 uv;
    void main(){
      uv=corner*2.-1.;
      vec2 pos=pose.xy+uv*pose.z*1.35;
      gl_Position=vec4(pos/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const maskFragment=`
    precision highp float;
    uniform vec3 angles;
    uniform float jaw,awake,age,width;
    uniform int steps;
    varying vec2 uv;
    ${minerals}
    mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
    float oval(vec3 p,vec3 r){return (length(p/r)-1.)*min(r.x,min(r.y,r.z));}
    float fuse(float a,float b,float k){
      float h=max(0.,k-abs(a-b))/k;
      return min(a,b)-h*h*k*.25;
    }
    float skull(vec3 p){
      float X=p.x/width;
      p.x=abs(X);
      // The temples sink behind the cheekbones. Flatten the forehead and
      // sweep the eye ridge out and up from a pronounced nasal bridge.
      vec3 vault=p-vec3(0.,-.366,-.238);
      vault.z+=.136*max(0.,-vault.y);
      float dome=oval(vault,vec3(.693,.68,.819));
      vec3 forehead=p-vec3(0.,-.424,.216);
      forehead.z-=.24*forehead.y;
      float d=fuse(dome,oval(forehead,vec3(.631,.57,.475)),.163);
      vec3 brow=p-vec3(.297,-.217,.565);
      brow.y+=.33*brow.x-.92*brow.x*brow.x;
      brow.z+=.32*brow.x;
      d=fuse(d,oval(brow,vec3(.344,.122,.203)),.091);
      vec3 arch=p-vec3(.534,.172,.374);
      arch.x+=.36*arch.z+.22*arch.y;
      arch.y-=.29*arch.z;
      d=fuse(d,oval(arch,vec3(.114,.115,.356)),.085);
      d=fuse(d,oval(p-vec3(.491,-.004,.406),vec3(.114,.257,.189)),.056);
      vec3 cheek=p-vec3(.346,.226,.562);
      cheek.y+=.367*cheek.x;
      d=fuse(d,oval(cheek,vec3(.244,.095,.151)),.069);
      vec3 maxilla=p-vec3(0.,.342,.517);
      maxilla.z+=.94*maxilla.x*maxilla.x;
      d=fuse(d,oval(maxilla,vec3(.358,.228,.262)),.081);
      d=fuse(d,oval(maxilla-vec3(0.,.136,.122),vec3(.344,.068,.117)),.036);
      d=fuse(d,oval(p-vec3(0.,.089,.594),vec3(.111,.302,.251)),.051);
      vec3 eye=p-vec3(.305,.014,.602);
      eye.y+=.244*eye.x;
      eye.z+=.31*eye.x;
      d=-fuse(-d,oval(eye,vec3(.221,.187,.367)),.028);
      vec3 nose=p-vec3(.053,.299,.721);
      nose.x-=.27*nose.y;
      d=-fuse(-d,oval(nose,vec3(.084,.151,.237)),.021);
      vec3 q=p;q.y-=jaw*(q.z+.31);
      vec3 jawSide=q-vec3(.415,.442,.116);
      jawSide.x+=.169*jawSide.y;jawSide.z-=.72*jawSide.y;
      float lower=oval(jawSide,vec3(.086,.35,.135));
      vec3 chin=q-vec3(0.,.783,.502);
      chin.z+=1.59*chin.x*chin.x;
      lower=fuse(lower,oval(chin,vec3(.396,.145,.193)),.064);
      lower=fuse(lower,oval(q-vec3(0.,.831,.617),vec3(.245,.117,.094)),.06);
      lower=fuse(lower,oval(chin-vec3(0.,-.067,.112),vec3(.338,.06,.078)),.048);
      d=min(d,lower);
      if(p.y>.307&&p.y<1.079&&p.z>.264&&p.x<.497){
        // A curved dental arch, chipped incisors and worn canines. A seed
        // fixed to the skull keeps each gap in place as the jaw opens.
        float row=step(.589+.44*jaw,p.y);
        float index=floor(X/.088);
        float chip=fract((index*index*.117+age)*(3.71+row)+index*.193);
        float tx=X-(index+.5)*.088;
        float gap=abs(p.y-.605-jaw*.45)-.068-jaw*.45;
        float ty=gap+.047*chip*chip+.011*row+tx*(chip-.38)*.75;
        float tz=p.z-(.709-1.55*p.x*p.x-.044*row+.029*chip);
        vec3 tooth=abs(vec3(tx+.034*ty,ty,tz))-vec3(.021-.006*chip,.045,.033);
        float enamel=length(max(tooth,0.))-.019;
        if(chip<.84)d=min(d,max(p.x-.349,enamel));
      }
      d=min(d,oval(p-vec3(0.,.592,.265),vec3(.331,.296,.178)));
      return d;
    }
    void main(){
      vec2 q=uv*1.35;if(length(q)>1.29)discard;
      vec3 ro=vec3(rot(angles.z)*q,1.24),rd=vec3(0.,0.,-1.);
      ro.yz=rot(angles.y)*ro.yz;rd.yz=rot(angles.y)*rd.yz;
      ro.xz=rot(angles.x)*ro.xz;rd.xz=rot(angles.x)*rd.xz;
      // Keep one copy of the distance field in the native pixel shader.
      // After intersection the same loop samples a tetrahedral normal and
      // two occlusion probes, avoiding repeated inlining on ANGLE / D3D11.
      vec3 p=ro,probe=ro,N=vec3(0.),tap=vec3(1.,-1.,-1.);
      float travel=0.,ao=0.;
      int stage=0;
      for(int i=0;i<72;i++){
        if(i>=steps)break;
        float d=skull(probe);
        if(stage==0){
          if(d<.002){
            stage=1;
            probe=p+tap*.0028;
          }else{
            travel+=d*.92;
            if(travel>2.48)break;
            p=ro+travel*rd;probe=p;
          }
        }else if(stage<=4){
          N+=tap*d;
          if(stage==4){
            N=normalize(N);
            probe=p+N*.113;
          }else{
            tap=stage==3?vec3(1.):tap.zxy;
            probe=p+tap*.0028;
          }
          stage++;
        }else if(stage==5){
          ao=.49*d/.113;probe=p+N*.29;
          stage=6;
        }else{
          ao=clamp(ao+.51*d/.29,0.,1.);
          stage=7;break;
        }
      }
      if(stage!=7)discard;
      vec3 eye=vec3(abs(p.x/width)-.305,p.y-.014,p.z-.37);
      float rim=pow(1.-clamp(dot(N,-rd),0.,1.),3.);
      float shadow=.027+.973*smoothstep(.114,.217,length(eye.xy));
      float mouth=smoothstep(.438,.561,p.y)*(1.-smoothstep(.699,.835,p.y))*(1.-smoothstep(.38,.541,p.z));
      vec3 m=marble(p*1.38+age);
      float dental=smoothstep(.454,.518,p.y)*(1.-smoothstep(.65,.77,p.y-jaw*.9));
      float root=abs(p.y-.594-jaw*.45)-jaw*.45;
      vec3 col=ivory(p+age,N,ao*shadow,rim*.77)*(1.-.93*mouth);
      col*=1.-dental*smoothstep(.009,.112,root)*.69;
      col*=1.-.43*smoothstep(.19,.51,m.r+.041)*dental;
      if(p.y<-.156){
        float side=age>.48?-1.:1.;
        vec3 seam=marble(p*.49+age);
        float line=side*p.x+.33*p.y-.213+.061*seam.g+.031*seam.r;
        float fracture=min(abs(line),abs(line+.69*(p.y+.617))+.001);
        float fade=smoothstep(.14,.51,-p.y)*smoothstep(.15,.37,p.z);
        col*=1.-.91*fade*(1.-smoothstep(.002,.012,fracture));
      }
      col+=vec3(.14,.87,.46)*exp(-dot(eye,eye)*27.)*awake*.32;
      gl_FragColor=vec4(col,1.);
    }`;
  // Indexed tubular mesh with a curved marrow axis, bulbous joints and
  // independent fronts for each rib of the throne.
  const ribVertex=`
    attribute vec2 joint;
    uniform vec2 view;
    uniform vec4 anchor;
    uniform vec4 arch;
    uniform float phase,progress;
    varying vec3 point,face;
    varying float u;
    vec3 path(float k){
      float swell=sin(k*3.14159);
      return vec3(mix(anchor.xy,anchor.zw,k)+vec2(arch.x*swell*(1.+.38*cos(k*5.+phase)),0.),
                  arch.y*(swell-.4)+arch.z);
    }
    void main(){
      u=joint.x*progress;
      float k=joint.x;
      float node=sin(u*14.26+phase);
      float width=arch.w*(1.-pow(k,3.7))*(.742+.08*sin(37.*u+phase)+.46*pow(abs(node),8.));
      width*=smoothstep(0.,.24,progress);
      vec3 tangent=normalize(path(u+.003)-path(u-.003));
      vec3 x=normalize(cross(tangent,vec3(0.,0.,1.)));
      vec3 z=cross(x,tangent);
      face=x*cos(joint.y)+z*sin(joint.y);
      vec3 pos=path(u)+face*width*(1.+.07*sin(joint.y*3.+u*31.));
      point=vec3(u*4.,cos(joint.y)*.27,sin(joint.y)*.27)+phase;
      gl_Position=vec4(pos.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-pos.z/min(view.x,view.y),1.);
    }`;
  const ribFragment=`
    precision highp float;
    varying vec3 point,face;
    varying float u;
    ${minerals}
    void main(){
      vec3 N=normalize(face);
      float edge=pow(1.-abs(N.z),3.);
      vec3 col=ivory(point,N,.71+.19*u,edge);
      gl_FragColor=vec4(col,1.);
    }`;
  function renderer(){
    const sky=program(flat,mist),rib=program(ribVertex,ribFragment),head=program(maskVertex,maskFragment);
    if(!sky||!rib||!head)throw new Error('Ossuary shader unavailable');
    const loc=(p,name)=>gl.getUniformLocation(p,name);
    gl.activeTexture(gl.TEXTURE0);noise();
    for(const p of [sky,rib,head]){
      gl.useProgram(p);gl.uniform2f(loc(p,'view'),w,h);
    }
    gl.useProgram(sky);gl.uniform1f(loc(sky,'seed'),seed);
    gl.useProgram(head);gl.uniform1i(loc(head,'steps'),64);
    const time=loc(sky,'t'),progress=loc(rib,'progress'),phase=loc(rib,'phase');
    const anchor=loc(rib,'anchor'),arch=loc(rib,'arch'),pose=loc(head,'pose'),angles=loc(head,'angles');
    const jaw=loc(head,'jaw'),awake=loc(head,'awake'),age=loc(head,'age'),width=loc(head,'width');
    const grid=[],indices=[],cols=16;
    for(let i=0;i<=64;i++)for(let j=0;j<cols;j++){
      grid.push(i/64,j*tau/cols);
      if(i===64)continue;
      const a=i*cols+j,b=i*cols+(j+1)%cols;
      indices.push(a,b,b+cols,a,b+cols,a+cols);
    }
    const vb=buffer(),ib=buffer(),joint=gl.getAttribLocation(rib,'joint');
    gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(grid),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return {
      begin(t){
        gl.disable(gl.DEPTH_TEST);gl.useProgram(sky);gl.uniform1f(time,t);quad(sky);
        gl.enable(gl.DEPTH_TEST);gl.useProgram(rib);gl.bindBuffer(gl.ARRAY_BUFFER,vb);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
        gl.enableVertexAttribArray(joint);gl.vertexAttribPointer(joint,2,gl.FLOAT,false,0,0);
      },
      grow(r,k){
        gl.uniform1f(progress,k);gl.uniform1f(phase,r.phase);
        gl.uniform4f(anchor,r.base,r.y,r.tip,r.y-r.height);
        gl.uniform4f(arch,-r.side*r.reach,S*.169,S*.19*cos(r.phase),r.radius);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      },
      faces(){gl.disableVertexAttribArray(joint);gl.disable(gl.DEPTH_TEST);gl.useProgram(head);},
      skull(x,y,size,yaw,tilt,roll,gape,light,g){
        gl.uniform3f(pose,x,y,size);gl.uniform3f(angles,yaw,tilt,roll);
        gl.uniform1f(age,g.age);gl.uniform1f(width,g.width);
        gl.uniform1f(jaw,gape);gl.uniform1f(awake,light);quad(head);
      }
    };
  }
  function fallback(){
    function gradient(x,y,r){
      const g=ctx.createRadialGradient(x-r*.36,y-r*.51,r*.01,x,y,r);
      g.addColorStop(0,'#f3e8cb');g.addColorStop(.45,'#ad977b');g.addColorStop(.84,'#47372c');g.addColorStop(1,'#272125');return g;
    }
    return {
      begin(){
        const veil=ctx.createLinearGradient(0,0,0,h);
        veil.addColorStop(0,'#87cfef37');veil.addColorStop(.52,'#071c2247');veil.addColorStop(1,'#3e998279');
        ctx.fillStyle=veil;ctx.fillRect(0,0,w,h);
      },
      grow(r,k){
        const points=[];
        for(let i=0;i<=42;i++){
          const u=i*k/42;
          const x=r.base+(r.tip-r.base)*u-r.side*r.reach*sin(u*PI)*(1+.38*cos(u*5+r.phase));
          const y=r.y-r.height*u,rad=r.radius*(1-(i/42)**3)*(.72+.42*sin(u*14.26+r.phase)**8);
          points.push({x,y,rad:rad*smooth(5*k)});
        }
        for(const [left,right,color] of [[-1,1,'#2e231c'],[-.84,.82,'#725844'],[-.72,.38,'#ae9778'],[-.58,-.15,'#e9d8b9'],[.86,1,'#8ea3b5']]){
          ctx.beginPath();
          for(const p of points)ctx.lineTo(p.x+p.rad*left,p.y);
          for(let i=42;i>=0;i--){const p=points[i];ctx.lineTo(p.x+p.rad*right,p.y);}
          ctx.closePath();ctx.fillStyle=color;ctx.fill();
        }
      },
      faces(){},
      skull(x,y,size,yaw,tilt,roll,gape,light,g){
        ctx.save();ctx.translate(x,y);ctx.rotate(-roll);ctx.scale(size,size);
        const oval=(x,y,w,h,style)=>{
          ctx.fillStyle=style;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,tau);ctx.fill();
        };
        oval(0,-.31,.683,.714,gradient(0,-.32,.711));ctx.translate(yaw*.5,0);
        oval(0,.334,.464,.351,gradient(0,.31,.53));oval(0,.741+gape,.409,.222,gradient(0,.735+gape,.43));
        oval(0,.591+gape*.5,.385,.124+gape*.5,'#130e0c');
        for(const side of [-1,1]){
          oval(side*.425,.187,.191,.108,gradient(side*.419,.178,.197));
          oval(side*.308,.024,.215,.201,'#100d0a');oval(.063*side,.332,.079,.134,'#201814');
          for(let i=0;i<4;i++){
            const x=(i+.5)*side*.086;
            const chip=.5+.5*sin(g.age*36+i*2.6+side);
            if(chip<.93)oval(x,.534,.04,.072-chip*.042,'#b59f85');
            if(chip>.12)oval(x,.676+gape,.038,.046+chip*.023,'#ad9c83');
          }
        }
        ctx.restore();
      }
    };
  }
  const draw=gl?renderer():fallback();
  function sprite(a,b){
    const img=document.createElement('canvas');img.width=img.height=96;
    const c=img.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,a);g.addColorStop(.24,b);g.addColorStop(1,'#407d7500');
    c.fillStyle=g;c.fillRect(0,0,96,96);return img;
  }
  const star=sprite('#fffde9','#81fbe2a6'),fog=sprite('#64e4be64','#4c9c9f43');
  function shine(image,x,y,r,a,ry=r){
    if(a<.004)return;
    ctx.globalAlpha=min(1,a);ctx.drawImage(image,x-r,y-ry,r*2,ry*2);
  }
  // The helm stays with the head as each guard kneels. Rotate the lower
  // jaw separately, leaving the neck and shoulder plate on the breastbone.
  const sovereign=gl&&actor(`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float royal=motion.x;
      float chin=mix(.0,.072,royal);
      float mandible=(1.-smoothstep(chin-.02,chin+.017,p.y))*smoothstep(.092,.183,p.z);
      float neck=mix(-.115,.008,royal);
      float skull=smoothstep(neck-.033,neck+.074,p.y);
      vec3 joint=vec3(0.,chin+.028,.104);
      mat3 jaw=pitch(mandible*motion.w*skull);
      p=jaw*(p-joint)+joint;
      mat3 head=yaw(skull*motion.y)*pitch(skull*motion.z);
      joint=vec3(0.,neck,.017);
      p=head*(p-joint)+joint;R=head*jaw;
      if(motes!=0){
        float n=hash(point),age=clamp((light.w-point.y+n*.17)*1.69,0.,1.);
        p+=age*vec3(.34*sin(86.*n+age*4.),.19+.54*fract(113.26*n),.34*cos(43.*n));
        gl_PointSize=1.22+fract(n*61.)*3.41;
        energy=sin(age*3.14159)*step(.959,n)*.84;
      }
    }`,`
    vec3 sparks(){return vec3(.246,.93,.763);}
    vec4 shade(){
      float royal=motion.x,side=light.x,wake=light.y;
      vec3 sun=normalize(vec3(-side,.85,.61)),lamp=normalize(vec3(-side,-.5,.27));
      vec3 jade=vec3(.218,.99,.803),mist=vec3(.26,.464,.56);
      float bone=smoothstep(.316,.72,albedo.g);
      float recess=1.-smoothstep(.08,.371,albedo.r);
      float metal=smoothstep(.036,.196,albedo.r-albedo.b)*(1.-bone);
      float n=dot(N,sun);
      vec2 gap=local.xy-mix(vec2(-.005,.125),vec2(.009,.185),royal);
      gap.x=abs(gap.x)-mix(.074,.056,royal);
      float socket=bell(length(gap*vec2(29.,35.)))*smoothstep(.09,.149,local.z);
      float cut=local.y-light.w+.146*noiseAt(local.xy*16.+vec2(0.,t*.39)).x+.036*noiseAt(local.xy*57.).y;
      float fog=smoothstep(-.434,-.164,local.y+noiseAt(local.xy*8.+t*.35).g*.19);
      vec3 c=albedo*vec3(.92,.925,.853)*(.24+.73*max(.0,n)+.19*bone);
      c+=mist*(.135+.33*max(.0,-n))*rim;
      c+=vec3(.75,.87,1.)*(.27*spec(sun,31.)+.52*spec(sun,115.))*(1.-.72*bone);
      c+=vec3(1.,.65,.21)*metal*(.24+.71*spec(sun,51.));
      c+=jade*wake*((.14+.41*rim)*max(0.,dot(N,lamp))+.37*spec(lamp,49.)+socket*(.59+.81*recess));
      c+=jade*(.84*bell(cut*21.)+.22*(1.-fog)*wake);
      c+=jade*royal*light.z*bell(length((local.xy-vec2(.014,.318))*vec2(60.,52.)));
      return vec4(c,smoothstep(-.066,.112,cut)*fog*swordGap(.043,.213,.124));
    }`);
  const crown=sovereign&&sovereign('bone-king');
  const watch=sovereign&&sovereign('bone-guard');
  const procession=[
    [first,false,random(.46,.66),1.78,.377,.821,.36],
    [-first,false,random(1.12,1.39),2.57,.24,.59,.47],
    [first,true,random(1.45,1.73),3.46,.251,.491,.838],
    [-first,false,random(2.39,2.79),4.63,.414,.858,.304]
  ];
  spatial([[0,0],[.46,first*.31],[1.74,first*.42],[2.5,-first*.27],[3.43,first*.31],[4.58,-first*.42],
    [6.39,first*.23],[7.03,-first*.24],[8.98,first*.29],[10.36,-first*.31],[12,0]]);
  function coronation(t,b){
    if(!crown||!watch)return;
    const focal=Math.max(w,h)*1.56;
    const cry=pulse((t-6.34)*3.4)+.74*pulse((t-8.96)*3.64);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    for(const [side,royal,birth,bell,offset,target,length] of procession){
      const age=t-birth;
      if(age<=0)continue;
      const k=royal?1:0;
      const enter=smooth(age/(1.83+.49*k)),death=smooth((t-8.93+(royal?-.29:offset*1.35))/2.16);
      const awaken=smooth((t-bell+.64)/.89);
      const bow=royal?.13*sin(1.83*t+seed):pulse((t-4.61-.52*offset)*1.47)+.62*cry;
      const mood=sin(t*1.45+offset*8.+seed);
      const shineAt=pulse((t-bell)*4.1)+cry*.47;
      const wake=smooth((t-bell+.22)/.236)*(.71+.117*mood+.45*shineAt)*(1-death);
      const size=royal?min(w*.525,h*length):min(w*length,h*(length+.09));
      const depth=royal?.02:.079;
      const x=w*(.5+side*(offset+.07*(1-enter)+.011*mood));
      const y=h*target+size*(.45*(1-enter)+.024*cos(t*1.48+seed)+.064*bow+.32*death);
      const at=[x,y,size*(depth+.018*mood),size];
      const pose=[-side*(.38-.116*k+.067*mood),.069*(1-enter),side*(.12*(1-enter)+.034*mood),1];
      const yaw=side*(.05+.146*mood-.116*cry);
      const pitch=.38*(1-awaken)+.072+.182*bow-.203*cry*k;
      const jaw=.036+.202*cry*k+.074*shineAt+.016*cos(t*3.77+offset);
      const cut=Math.max(.586-1.32*smooth(age/2.11),-.614+1.314*death);
      const opacity=enter**.45*smooth((1-death)*3);
      const visible=(royal?crown:watch)(t,b,at,pose,[k,yaw,pitch,jaw],[side,wake,shineAt,cut],
        opacity,focal,age<2.02||death>0);
      if(!visible)continue;
      const neck=royal?.008:-.115;
      function anchored(ax,ay,az){
        const u=ay-neck,v=az-.017,z=u*sin(pitch)+v*cos(pitch);
        return landmark(at,pose,focal,ax*cos(yaw)+z*sin(yaw),neck+u*cos(pitch)-v*sin(pitch),.017+z*cos(yaw)-ax*sin(yaw));
      }
      ctx.save();ctx.globalCompositeOperation='lighter';
      const a=visible*wake*smooth((.176-cut)*6);
      if(royal){
        const [px,py,m]=anchored(.013,.315,.171);
        shine(fog,px,py,m*.23,a*.32);
        shine(star,px,py,m*.051,a*(.16+.71*shineAt));
        shine(star,px,py,m*.241,a*shineAt,m*.0031);
      }
      for(const s of [-1,1]){
        const [px,py,m]=royal?anchored(.009+s*.056,.185,.174):anchored(-.005+s*.074,.125,.188);
        shine(fog,px,py,m*.156,a*.67);
        shine(star,px,py,m*.044,a*.78);
        shine(star,px,py,m*.018,a*(.71+.36*shineAt));
        shine(star,px,py,m*.109,a*(.26+.57*shineAt),m*.0027);
      }
      for(let i=0;i<5;i++){
        const q=t*.79+seed+i*2.13;
        shine(fog,x+size*.24*sin(q),y+size*(.34+.054*cos(2.19*q)),size*(.24+.071*sin(q)),visible*.48,size*.139);
      }
      ctx.restore();
    }
  }
  return (t,b)=>{
    draw.begin(t);
    for(const r of ribs){
      const k=smooth((t-r.start)/r.speed)*smooth((r.end+1.92-t)/1.92);
      if(k>.01)draw.grow(r,k);
    }
    draw.faces();
    for(const g of guards){
      if(watch?.ready?.())continue;
      const k=smooth((t-g.birth)/g.lift)*smooth((g.fall+1.94-t)/1.94);
      if(k<=0)continue;
      const a=g.phase+t*1.37,r=g.size;
      const x=g.x+r*(.64*(1-k)*g.side+.065*sin(a)),y=g.target+(h-g.target+1.54*r)*(1-k)+r*.073*cos(a);
      const yaw=-g.side*(g.turn+.131*sin(a*.7)),tilt=g.tilt+.41*(1-k)+.078*cos(a);
      const roll=g.roll+.13*sin(a*.88)+g.side*.42*(1-k);
      const light=smooth((t-g.birth-g.lift*.46)/.8)*(.83+.16*cos(a*1.84));
      draw.skull(x,y,r,yaw,tilt,roll,g.gape+.081*(.5+.5*sin(a*2.37)),light,g);
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const side of [-1,1]){
        const px=.305*g.width*side*cos(yaw)+.532*sin(yaw);
        const py=.014+(.532*cos(yaw)-.305*g.width*side*sin(yaw))*sin(tilt);
        const ex=x+r*(px*cos(roll)+py*sin(roll)),ey=y+r*(py*cos(roll)-px*sin(roll));
        shine(fog,ex,ey,r*.97,light);shine(star,ex,ey,r*.246,light);
        shine(star,ex,ey,r*.106,light*1.25);shine(star,ex,ey,r*.52,light*.48,r*.013);
      }
      ctx.restore();
    }
    coronation(t,b);
    ctx.globalCompositeOperation='lighter';
    for(const p of air){
      const age=t-p.birth;if(age<0||age>p.life)continue;
      const v=age/p.life,fly=v**4,x=p.x*w+S*.077*sin(p.a+p.z*age);
      const y=h*(1.06-age*p.speed)+S*.033*cos(p.a+age);
      const px=x+(b.x-x)*fly,py=y+(b.y+b.height*.219-y)*fly;
      const a=sin(v*PI)*(.7+.29*cos(t*4+p.a)),size=p.z*S;
      shine(p.spark?fog:star,px,py,(p.spark?.047:.0058)*size,a*(p.spark?.6:1));
    }
    for(const side of [-1,1]){
      for(let i=0;i<7;i++){
        const u=i/7,a=u*7+t*.36;
        const x=w*(.5+.35*side)+S*.124*sin(a*1.43+seed),y=h*(1.17-u*.96)+S*.091*cos(a);
        shine(fog,x,y,S*.251,smooth(t*.6)*(.24+.13*sin(a*2.31)),S*.134);
      }
    }
    const H=b.height,guard=b.y+H*.19;
    for(const u of [.034,.229,.301,.38,.489,.683,.792]){
      const charge=.45+.5*pulse(4.5*(t-(1-u)*2.4))+.25*cos(t*3+u*17);
      shine(star,b.x,b.y+H*u,H*.051,charge);
    }
    shine(fog,b.x,guard,H*.65,.48+.24*cos(t*2));
    shine(star,b.x,guard,H*.5,.46+.35*cos(t*2),H*.009);
  };
});
