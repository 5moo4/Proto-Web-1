// XXVII · 불사의 원한
'use strict';
{
const flat=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=corner;gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const air=`
    precision highp float;
    varying vec2 uv;
    uniform sampler2D noiseMap;
    uniform vec2 view;
    uniform vec3 source;
    uniform float t,seed,side;
    float bell(float x){return exp(-x*x);}
    vec3 n(vec2 p){
      vec2 f=fract(p);return texture2D(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    // Drifting miasma curls into knots as it climbs. Each octave is carried
    // by the larger eddies with a separate crosswind over the ground.
    void main(){
      vec2 px=uv*view;
      vec2 q=(px-source.xy)/source.z;
      float len=min(view.x,view.y);
      float edge=smoothstep(.025,.37,abs(uv.x-.5));
      float scene=smoothstep(-.44,1.53,t-.79*(1.-uv.y));
      vec2 p=px/len*vec2(5.3,4.3)+vec2(seed,t*.36);
      vec3 v=n(p+vec2(t*.086,0.));
      vec2 shift=vec2(sin(t*.39),t*.4);
      vec3 a=n(p*1.8+v.xy*2.69+shift);
      vec2 back=p*3.36+v.rg*4.27+a.rb*2.38+shift*.45;
      vec3 b=n(back);
      vec3 c=n(back*2.13+b.zx*1.71+shift);
      vec3 d=n(back*5.04+c.yz*1.89);
      vec3 plume=v+.62*a+.46*b+.29*c+.16*d;
      float clouds=smoothstep(-.49,.66,plume.x);
      float flakes=smoothstep(-.34,.7,plume.y);
      float smoke=clouds*.59+flakes*.41;
      float sunset=bell(3.7*(uv.y-.63-.079*plume.r));
      float dark=scene*edge;
      float alpha=dark*(.46+smoke*.35);
      vec3 col=vec3(.035,.049,.076)*dark+vec3(.19,.238,.264)*smoke*smoke*dark;
      vec2 moon=(px-view*vec2(.5+side*.317,.183))/len;
      float dist=length(moon),r=.061;
      if(dist<.36){
        float halo=exp(-10.*abs(dist-r))*(1.-smoothstep(.24,.36,dist));
        float cover=1.-smoothstep(-.32,.59,plume.g+plume.b*.23);
        vec3 rock=n(moon*89.+seed)+.56*n(moon*253.)+.34*n(moon*534.);
        float glow=scene*(.32+.68*cover);
        float disc=(1.-smoothstep(r-.002,r+.002,dist))*glow;
        col+=vec3(.69,.81,.97)*halo*glow*(.54+.25*plume.r);
        col=mix(col,vec3(.98,.98,.89)*(.95+.39*rock.r),disc);
        alpha+=(1.-alpha)*disc;
      }
      float rush=clamp((t-.11)*.55,0.,1.);
      float lift=smoothstep(.0,.51,uv.y+.15*plume.x-1.03+.68*rush);
      float rot=q.x*8.+plume.g*1.7;
      float vein=bell(rot)*smoothstep(-.57,.15,q.y)*smoothstep(-.09,.51,1.1-q.y);
      float glint=pow(.5+.5*cos(q.y*16.+t*4.32+seed),5.);
      float mist=lift*scene*(.31+.59*edge)*(.25+.84*smoke)*(.31+.91*sunset);
      float dawn=bell((uv.y-.86)*4.)*(.35+.64*smoke);
      col+=vec3(.42,.63,.19)*(mist*smoke+.17*dark*dawn);
      col+=vec3(.41,.95,.07)*vein*(.06+.41*glint+.24*smoke);
      alpha+=(1.-alpha)*.41*mist;
      gl_FragColor=vec4(col,alpha);
    }`;
const vertex=`
    attribute vec3 pos,normal,local;
    attribute vec2 material;
    uniform vec2 view;
    varying vec3 P,N,Q;
    varying vec2 M;
    void main(){
      P=pos;N=normal;M=material;Q=local;
      gl_Position=vec4(pos.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-pos.z/min(view.x,view.y),1.);
    }`;
const fragment=`
    precision highp float;
    uniform sampler2D noiseMap;
    uniform vec2 view;
    uniform vec3 source;
    uniform float t,seed;
    varying vec3 P,N,Q;
    varying vec2 M;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    void main(){
      float len=min(view.x,view.y);
      vec2 p=Q.xy+Q.z*vec2(.816,.477)+seed;
      vec3 a=n(p*12.7),b=n(p*29.2+.77*a.xz);
      vec3 c=n(p*91.7+b.gr*1.01),d=n(p*302.7+c.rg*1.18);
      vec3 stone=a+.79*b+.42*c+.41*d;
      float split=1.-smoothstep(.007,.056,abs(a.r+.34*b.r+.14*c.r+.068*d.r));
      float bone=smoothstep(.093,.66,stone.b+.21*stone.r);
      float scab=smoothstep(.19,.73,stone.g+split*.38);
      vec3 normal=normalize(N+(.19*a+.27*b+.32*c+.18*d)*.79);
      float nail=1.-step(.5,abs(2.-M.y));
      float cloth=smoothstep(2.5,3.,M.y);
      vec3 skin=mix(vec3(.233,.128,.102),vec3(.711,.709,.542),.377+.47*bone);
      skin=mix(skin,vec3(.188,.027,.033),scab);
      skin=mix(skin,vec3(.369,.284,.17),nail);
      skin=mix(skin,vec3(.104,.097,.087),cloth);
      skin*=clamp(.89+.34*stone.b-.57*split,.11,1.29)*M.x;
      vec3 V=normalize(vec3(.5-P.xy/view,1.53));
      vec3 L=normalize(vec3(-.41,-.79,.43));
      vec3 G=normalize(vec3(source.xy-P.xy,.078*len-P.z));
      float lit=max(0.,dot(normal,L));
      float green=max(0.,dot(normal,G));
      float fres=pow(1.-clamp(dot(V,normal),0.,1.),3.);
      float wet=pow(max(0.,dot(normal,normalize(L+V))),53.)*(.23+scab*.91+.46*nail);
      float glint=pow(max(0.,dot(normal,normalize(V+G))),34.);
      float pulse=.76+.21*sin(4.*t-P.y/len*8.);
      vec3 col=skin*(vec3(.11,.14,.154)+lit*vec3(.83,.89,.99));
      col+=skin*vec3(.53,.94,.11)*green*pulse;
      col+=vec3(.71,.86,1.)*(wet*(1.-.85*cloth)+.25*fres)*M.x;
      col+=vec3(.65,.93,.34)*glint*pulse*.49;
      col+=vec3(.27,.41,.083)*split*bone*green;
      float haze=smoothstep(.4,.98,P.y/view.y+.19*stone.r-.89*P.z/len);
      col=mix(col,vec3(.079,.133,.081)+.057*stone,haze*.71);
      gl_FragColor=vec4(col,1.);
    }`;
const knightSurface=[`
    void deform(inout vec3 p,inout mat3 R,inout float energy){
      float neck=smoothstep(-.016,.068,p.y);
      vec3 pivot=vec3(0.,.015,.0);
      R=yaw(neck*motion.x)*pitch(neck*motion.y);
      p=pivot+R*(p-pivot);
      p.y+=.009*sin(t*2.24+light.x)*(1.-neck);
      if(motes!=0){
        float k=hash(point*141.);
        float age=fract(t*(.33+.29*k)+k*41.);
        float peel=abs(point.y-light.y-.15*age);
        float spread=light.w*.33+.058;
        p.x+=age*(.13*sin(k*68.+age*6.+t)+spread*(k-.46));
        p.z+=age*(hash(point.zxy*77.)-.42)*.33;
        p.y+=age*(.17+k*.35);
        energy=sin(age*3.14159)*smoothstep(.86,.999,k)*(.04+.41*exp(-peel*8.)+.24*light.w);
        gl_PointSize=1.+k*k*3.1;
      }
    }`,`
    vec3 sparks(){return vec3(.64,1.,.28);}
    vec4 shade(){
      vec3 key=normalize(vec3(motion.z,.96,-.35));
      vec3 acid=vec3(.56,1.,.18);
      vec3 ice=vec3(.66,.84,1.);
      vec2 curl=pos/min(view.x,view.y)*vec2(6.5,5.4)+vec2(light.x,t*.58);
      vec3 n=noiseAt(curl),m=noiseAt(2.3*curl+2.8*n.xy);
      float fog=n.r+.73*m.b+.37*noiseAt(curl*5.3+m.yz*2.27).g+.18*noiseAt(curl*17.+m.xy).r;
      float cut=local.y-light.y+.18*fog+.032*sin(37.*local.x+2.4*t);
      float visibility=smoothstep(-.08,.035,cut)*smoothstep(-.485,-.19,local.y+.08*fog);
      float rust=bell((cut-.02)*15.);
      vec3 l=normalize(vec3(motion.z,-.7,.6));
      float moon=sat(dot(N,key)),r=pow(rim,2.);
      float iron=spec(key,59.)+spec(normalize(vec3(-.35,.62,.63)),117.)*.58;
      vec3 c=albedo*(vec3(.26,.32,.37)+ice*moon*.88+acid*sat(dot(N,l))*.59);
      c+=ice*(.8*iron+r*(.16+.5*moon))+.37*spec(l,49.)*acid;
      vec3 eye=vec3(abs(local.x)-.054,local.y-.244-abs(local.x)*.067,local.z-.201);
      float slit=bell(length(eye*vec3(29.,108.,23.)));
      float burn=motion.w*(slit*2.4+.26*bell(length(eye*vec3(17.,38.,19.))));
      c+=acid*(burn+rust*(.32+.44*light.w)+.29*r*sat(fog+.36));
      c+=vec3(.95,1.,.66)*slit*slit*motion.w;
      float mist=sat(-local.y*1.23+.38*fog);
      c=mix(c,vec3(.16,.262,.128),mist*.53);
      return vec4(c,visibility*swordGap(.038,.24,.119));
    }`];
ArmoryNature('revenant',({w,h,actor,landmark,spatial,gl,ctx,random,smooth,program,quad,noise,buffer})=>{
  const {sin,cos,PI,min,max,hypot,abs}=Math;
  const tau=PI*2,S=min(w,h),portrait=w<h*.89,seed=random(0,53);
  const first=Math.random()>.5?1:-1;
  const hands=[],sparks=[],soils=[];
  for(const side of [-1,1]){
    for(let i=0;i<(portrait?2:3);i++){
      const near=i===0,delay=first===side?0:.58;
      const hand={side,near,size:S*(near?(portrait?.198:.188):random(.067,.105)),
        x:w*(.5+side*(near?random(.295,.349):i===1?.441:.219)),
        y:h*(near?random(.546,.64):i===1?.721:.842),
        rate:random(.84,1.26),begin:delay+(near?random(.92,1.36):random(.19,1.09)),
        depth:near?.16:i===1?-.13:-.31,angle:near?random(.38,.8):random(.08,.37),
        reach:random(1.68,2.78),end:random(8.71,9.94),phase:random(0,tau),
        curl:random(.86,1.27),spread:random(.84,1.23)};
      hands.push(hand);
      for(let j=0;j<(near?72:33);j++)soils.push({
        hand,dt:random(.01,1.39),size:random(.003,.042)*hand.size,
        x:random(-.58,.58),vx:random(-.91,.91),vy:random(.3,1.6),
        phase:random(0,tau),duration:random(.47,1.79)
      });
    }
  }
  hands.sort((a,b)=>a.depth-b.depth);
  for(let i=0;i<(portrait?132:269);i++)sparks.push({
    x:random(-.07,1.07),a:random(0,tau),z:random(.16,1.82),birth:random(.1,6.53),
    life:random(2.97,6.77),y:random(.73,1.39),end:random(.27,.82)
  });

  const segments=14;
  // 19 palm/sleeve sections, 24 torn edges, 110 finger/nail and 16 tendon sections per hand.
  const vertices=gl?segments*169*hands.length:0;
  const geometry=new Float32Array(11*vertices),triangles=new Uint16Array(6*vertices);
  let next=0,count=0;
  function renderer(){
    const sky=program(flat,air),skin=program(vertex,fragment);
    if(!sky||!skin)throw new Error('Revenant shader unavailable');
    gl.activeTexture(gl.TEXTURE0);noise();
    const variables=[sky,skin].map(p=>{
      gl.useProgram(p);
      const loc=name=>gl.getUniformLocation(p,name);
      gl.uniform2f(loc('view'),w,h);gl.uniform1f(loc('seed'),seed);
      return {source:loc('source'),time:loc('t')};
    });
    gl.useProgram(sky);gl.uniform1f(gl.getUniformLocation(sky,'side'),first);
    const vb=buffer(),ib=buffer();
    const slots=['pos','normal','local','material'].map(n=>gl.getAttribLocation(skin,n));
    return (t,b)=>{
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(sky);gl.uniform1f(variables[0].time,t);
      gl.uniform3f(variables[0].source,b.x,b.y+b.height*.247,b.height);quad(sky);
      awaken(t,b);
      if(!count)return;
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(skin);gl.uniform1f(variables[1].time,t);
      gl.uniform3f(variables[1].source,b.x,b.y+b.height*.435,b.height);
      gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,geometry.subarray(0,next),gl.STREAM_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,triangles.subarray(0,count),gl.STREAM_DRAW);
      slots.forEach((slot,i)=>{
        gl.enableVertexAttribArray(slot);gl.vertexAttribPointer(slot,i===3?2:3,gl.FLOAT,false,44,12*i);
      });
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
      for(const slot of slots)gl.disableVertexAttribArray(slot);
      gl.disable(gl.DEPTH_TEST);
    };
  }
  const paint=gl?renderer():null;
  const norm=([x,y,z])=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l];};
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const sub=([x,y,z],[a,b,c])=>[x-a,y-b,z-c];
  // Sweep elliptical slices down each tendon. The section plane tracks the
  // moving phalanges so the fingertips stay round through foreshortening.
  function hand(g,t){
    const age=t-g.begin;
    const k=smooth(age/g.reach)*smooth((g.end+1.7-t)/1.7);
    if(k<=.017)return;
    const a=g.phase+t*g.rate,side=g.side;
    const reach=sin(1.61*a)*.057+.067*(1-k);
    const lift=.14*sin(a*1.7),yaw=side*(.41+.15*cos(a));
    const rot=side*(g.angle+reach),cs=cos(rot),sn=sin(rot);
    const s=g.size*(.77+.23*k);
    const ox=g.x+side*s*(.31*(1-k)+.173*cos(a*.72)),oy=g.y+(h-g.y+1.68*s)*(1-k)+s*lift;
    const oz=S*g.depth+s*.086*sin(a),base=max(4,(h-oy+s)/(s*cs));
    // The palm points up with its back towards the viewer. The thumb always
    // lies on the inside of a mirrored pair.
    const world=(x,y,z)=>{
      const X=x*side*cos(yaw)+z*sin(yaw),Z=z*cos(yaw)-x*side*sin(yaw);
      return [ox+s*(X*cs+y*sn),oy+s*(y*cs-X*sn),oz+s*Z];
    };
    function tube(path,type=0){
      let last;
      for(let j=0;j<path.length;j++){
        const [x,y,z,rx,rz,shade]=path[j],point=world(x,y,z);
        if(!gl){
          if(last){
            const r=max(.22,(rx+last[3])*s*.49);
            const dx=point[0]-last[0],dy=point[1]-last[1],l=hypot(dx,dy)||1;
            const vx=-dy*r/l,vy=dx*r/l;
            const c=ctx.createLinearGradient(point[0]-vx,point[1]-vy,point[0]+vx,point[1]+vy);
            c.addColorStop(0,type===3?'#3f4130':'#71854f');
            c.addColorStop(.21,type===3?'#302c21':type===2?'#b5ac76':'#796d5c');
            c.addColorStop(.75,type===3?'#191614':'#43392f');c.addColorStop(1,'#101008');
            ctx.strokeStyle=c;ctx.lineCap='round';ctx.lineWidth=2*r;
            ctx.beginPath();ctx.moveTo(last[0],last[1]);ctx.lineTo(point[0],point[1]);ctx.stroke();
          }
          last=[...point,rx];continue;
        }
        const tangent=norm(sub(path[min(j+1,path.length-1)],path[max(0,j-1)]));
        const u=norm(cross(tangent,[0,0,1])),v=cross(u,tangent);
        const start=next/11;
        for(let i=0;i<segments;i++){
          const theta=i*tau/segments,ux=cos(theta),vy=sin(theta);
          const tendons=type===1?.058*cos(ux*12+1.2*y):.028*cos(3*theta+19*y);
          const factor=1+tendons+.026*sin(7*theta+32*y);
          const U=ux*rx*factor,V=vy*rz*factor;
          const px=x+U*u[0]+V*v[0],py=y+U*u[1]+V*v[1],pz=z+U*u[2]+V*v[2];
          const p=world(px,py,pz);
          const normal=norm(sub(world(x+ux*rz*u[0]+vy*rx*v[0],y+ux*rz*u[1]+vy*rx*v[1],
            z+ux*rz*u[2]+vy*rx*v[2]),point));
          geometry[next++]=p[0];geometry[next++]=p[1];geometry[next++]=p[2];
          geometry[next++]=normal[0];geometry[next++]=normal[1];geometry[next++]=normal[2];
          geometry[next++]=px;geometry[next++]=py;geometry[next++]=pz;
          geometry[next++]=shade;geometry[next++]=type;
          if(j){
            const l=start+i,r=start+(i+1)%segments;
            triangles[count++]=l;triangles[count++]=r;triangles[count++]=l-segments;
            triangles[count++]=r;triangles[count++]=r-segments;triangles[count++]=l-segments;
          }
        }
      }
    }
    // Torn sleeve, sinewy wrist and palm. Narrow points at either end close
    // the palm behind the knuckles without exposing a hole as the hand turns.
    tube([[0,base,-.46,.281,.22,.15],[0,1.31,-.19,.219,.174,.41],
      [0,.935,-.1,.155,.131,.62],[0,.631,-.037,.139,.111,.58],
      [0,.49,-.02,.16,.119,.88],[-.021,.36,-.032,.19,.123,.77],
      [-.011,.209,-.019,.214,.12,.86],[0,.026,0,.239,.096,.87],
      [0,-.07,-.015,.221,.073,.99],[0,-.118,-.01,.16,.046,.81],
      [0,-.133,-.011,.004,.004,.51]],1);
    tube([[0,base,-.38,.36,.33,.37],[0,1.65,-.29,.266,.251,.35],
      [0,1.24,-.17,.321,.231,.51],[0,.993,-.119,.232,.207,.7],
      [0,.974,-.095,.278,.226,.57],[0,.863,-.082,.195,.178,.97],
      [0,.683,-.081,.19,.161,.78],[0,.644,-.037,.131,.117,.5]],3);
    for(let i=0;i<6;i++){
      const f=i*2.39+g.phase,X=.19*cos(f),Z=.15*sin(f);
      tube([[X,.731,Z-.065,.036,.021,.54],[X*1.23,.922,Z-.072,.038,.023,.7],
        [X*1.63+.024*cos(a),1.14,Z-.114,.028,.016,.65],
        [X*2+.12*sin(a+i),1.63+.19*sin(f),Z-.19,.002,.001,.35]],3);
    }
    const lengths=[.548,.616,.574,.441];
    for(let i=0;i<5;i++){
      const thumb=i===4,baseX=thumb?-.158:(i-1.5)*.116;
      const baseY=thumb?.346:-.063+(i===3?.074:.013*abs(i-1));
      const len=thumb?.448:lengths[i],r=thumb?.071:i===3?.048:.057;
      const spread=thumb?-.98:(i-1.34)*(.14+.083*cos(a)) * g.spread;
      const grasp=g.curl*(.21+.83*smooth(.5+.57*sin(2.07*a-i*.48)))+.24*(1-k);
      const path=[];
      let x=baseX,y=baseY,z=thumb?-.044:.001;
      path.push([x,y+.095,z,.91*r,.99*r,.71],[x,y,z,r*1.09,r,1.05]);
      const proportions=thumb?[.47,.31,.22]:[.441,.321,.238];
      for(let bone=0;bone<3;bone++){
        const theta=spread*(1-.19*bone)+.035*sin(a*3.8+i);
        const angle=thumb?.31+grasp*.43*bone:-.21+.062*i+grasp*[.11,.75,1.26][bone];
        const dx=sin(theta)*cos(angle),dy=-cos(theta)*cos(angle),dz=-sin(angle);
        const L=len*proportions[bone],rad=r*(1-bone*.106);
        for(const [u,width,l] of [[.31,.81,.88],[.67,.837,.91],[.87,1.01,1.1],[1,.992,.77]]){
          path.push([x+dx*L*u,y+dy*L*u,z+dz*L*u,rad*width,rad*width,l]);
        }
        x+=dx*L;y+=dy*L;z+=dz*L;
        if(bone===2){
          path.push([x+dx*rad*.5,y+dy*rad*.5,z+dz*rad*.5,rad*.72,rad*.73,.87],
            [x+dx*rad,y+dy*rad,z+dz*rad,.002,.002,.55]);
          tube(path);
          const claw=[];
          for(const u of [-.97,-.63,-.25,.04,.28,.48]){
            const k=rad*(.89-.46*(u+.97)**1.5);
            const rise=rad*(.87-.44*max(0,u));
            claw.push([x+dx*L*u,y+dy*L*u-rise*sin(angle),z+dz*L*u+rise*cos(angle),
              max(.002,k),max(.002,k*.29),.82-u*.23]);
          }
          tube(claw,2);
        }
      }
      if(!thumb)tube([[baseX*.61,.52,.072,.015,.015,.63],[baseX*.83,.273,.096,.019,.02,.86],
        [baseX,.051,.071,.022,.017,1.03],[baseX,baseY,.037,.015,.016,.87]]);
    }
  }

  function sprite(a,b){
    const img=document.createElement('canvas');img.width=img.height=96;
    const c=img.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,a);g.addColorStop(.25,b);g.addColorStop(1,'#30392300');
    c.fillStyle=g;c.fillRect(0,0,96,96);return img;
  }
  const glint=sprite('#fffacb','#a8ea4bc8'),haze=sprite('#9bbe449c','#79963753');
  function shine(img,x,y,r,a,ry=r){
    if(a<.003)return;
    ctx.globalAlpha=min(1,a);ctx.drawImage(img,x-r,y-ry,r*2,ry*2);
  }
  // The same burial fog cuts through the breastplate, flares on its
  // broken contour and peels off small pieces of it at the second toll.
  const knight=gl&&actor(...knightSurface)('revenant-wight');
  const focus=max(w,h)*1.6;
  const drift=portrait?random(.231,.264):random(.235,.299),turn=random(.34,.57);
  spatial([[0,0],[1.45,.26*first],[2.3,-.28*first],[4.4,-.44*first],[5.4,-.17*first],[7.8,.18*first],[8.45,-.31*first],[10.25,.22*first],[12,0]]);
  function awaken(t,b){
    if(!knight?.ready?.())return;
    const rise=smooth((t-.85)/2.97),death=smooth((t-8.33)/2.5);
    const approach=smooth((t-2.79)/4.51),wake=smooth((t-2.03)/1.04);
    const flash=Math.exp(-((t-8.46)**2)*14)+.55*Math.exp(-((t-5.42)**2)*25);
    const fire=wake*(.76+.18*sin(5*t+seed)+.12*sin(11.3*t)+flash)*(1-death);
    const size=S*(portrait?.52:.64);
    const x=w*(.5-first*(drift+.044-.032*approach))+.017*S*sin(1.66*t+seed);
    const y=h*(portrait?.411:.394)+S*((1-rise)*.31-.014*cos(t*1.77)+death*.078);
    const at=[x,y,S*(-.41+.335*approach),size];
    const pose=[first*(.238+.127*rise+.061*sin(t*1.7)),.067-.081*approach,first*.035*cos(.86*t+seed),1];
    const pan=first*(turn-.77*smooth((t-3.11)/1.43)+.5*smooth((t-5.58)/1.97)+.05*sin(2.1*t));
    const tilt=.48-.54*wake+.21*smooth((t-5.8)/1.65)-.39*death;
    const cut=.636-1.13*rise+1.14*death;
    const shown=knight(t,b,at,pose,[pan,tilt,first,fire],[seed,cut,0,death+flash*.32],rise*(1-.22*death),focus,true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    if(!shown)return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const s of [-1,1]){
      const u=s*.053,v=.233*cos(tilt)-.209*sin(tilt),z=.233*sin(tilt)+.209*cos(tilt);
      const [ex,ey,L]=landmark(at,pose,focus,u*cos(pan)+z*sin(pan),.015+v,z*cos(pan)-u*sin(pan));
      const e=fire*shown*smooth((.245-cut)*7)*smooth((1.21-s*(pan+pose[0]))*1.74);
      shine(glint,ex,ey,L*.084,e*.47,L*.048);
      shine(glint,ex,ey,L*(.068+.084*flash),e*.65,L*.006);
      for(let j=0;j<12;j++){
        const f=j/12;
        shine(haze,ex-sin(1.28*t+f*3.)*f*L*.052-first*L*f*.073,ey-L*f*.12,L*(.023+f*.049),e*.192*(1-f));
      }
    }
    shine(haze,x,y+size*.24,size*.69,.28*shown,size*.24);
    ctx.restore();
  }
  return (t,b)=>{
    next=0;count=0;
    if(!gl){
      const sky=ctx.createLinearGradient(0,0,0,h);
      sky.addColorStop(0,'#27304c73');sky.addColorStop(.51,'#142a154b');sky.addColorStop(1,'#73873699');
      ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
      const mx=w*(.5+.317*first),my=.183*h;
      shine(glint,mx,my,.162*S,.29);
      ctx.globalAlpha=.77;
      ctx.fillStyle='#e6e8d0';ctx.beginPath();ctx.arc(mx,my,.055*S,0,tau);ctx.fill();
      ctx.globalAlpha=1;
    }
    for(const g of hands)hand(g,t);
    if(paint)paint(t,b);
    for(const s of soils){
      const a=(t-s.hand.begin-s.dt)/s.duration;
      if(a<0||a>1)continue;
      const x=s.hand.x+s.hand.size*(s.x+a*s.vx),y=h-s.hand.size*4*s.vy*a*(1-a);
      const r=s.size;
      ctx.globalAlpha=sin(a*PI);ctx.fillStyle='#19140e';
      ctx.save();ctx.translate(x,y);ctx.rotate(a*9+s.phase);
      ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(-r*.52,-r);ctx.lineTo(r*.62,-r*.42);
      ctx.lineTo(r,.66*r);ctx.lineTo(0,r);ctx.fill();ctx.restore();
    }
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<14;i++){
      const a=i*2.47,phase=t*.61+a;
      shine(haze,w*(.5+.52*sin(phase*.41)),h*(.921+.158*sin(phase)),S*(.241+.09*cos(phase)),
        .32*smooth((t-.32)/2),.147*S);
    }
    for(const p of sparks){
      const age=(t-p.birth)/p.life;
      if(age<=0||age>=1)continue;
      const a=p.a+p.z*t;
      const pull=age**2,x=w*p.x+S*.074*cos(a),y=h*p.y-S*(age*.68+.04*sin(1.72*a));
      const px=x+(b.x-x)*pull,py=y+(b.y+b.height*p.end-y)*pull;
      const r=S*.0039*p.z,light=sin(age*PI)*(.68+.31*sin(3.74*a));
      shine(glint,px,py,r,light);shine(haze,px,py,r*4.9,light*.41);
    }
    const H=b.height;
    shine(haze,b.x,b.y+H*.604,H*.34,.41,H*.49);
    shine(glint,b.x,b.y+H*.243,H*.095,.82+.17*cos(5*t));
    for(let i=0;i<3;i++){
      const u=(t*.37+i*.333)%1;
      shine(glint,b.x+H*.014*sin(t*3.2+i),b.y+H*(.845-.61*u),H*.021,sin(u*PI)*.72,H*.144);
    }
  };
},({actor,program})=>{
  actor(...knightSurface);
  program(flat,air);
  program(vertex,fragment);
});
}
