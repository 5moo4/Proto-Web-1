// XLIV · 무형의 약속
'use strict';
ArmoryNature('invisible',({w,h,ctx,gl,atmosphere,cardSampler,random:r,smooth})=>{
  const {sin,cos,abs,min,max,exp,PI}=Math,S=min(w,h),seed=r(.5,61);
  const glass=gl&&atmosphere(`
    uniform sampler2D photo;
    // Each side of the horizon comes from a strip beside the original
    // blade. The seam stays under the cloak as it rolls across the steel.
    vec3 scene(vec2 p){
      vec2 st=vec2(.5+.83*p.x,.059+.89*p.y);
      st.x+=.017*sin(seed+.39*time);
      float offset=sign(st.x-.5);
      st.x=.5+offset*(.132+.72*abs(st.x-.5));
      vec3 land=texture2D(photo,st).rgb;
      float shade=.31+.58*bell(3.3*(p.y-.493));
      return land*shade*vec3(.91,.987,1.06);
    }
    float rect(vec2 p,vec2 r){
      vec2 d=abs(p)-r;
      return min(max(d.x,d.y),0.)+length(max(d,vec2(0.)));
    }
    // Signed distance to a tapered, double-edged sword with a curved guard.
    float sword(vec2 p){
      float x=abs(p.x),y=p.y;
      float tip=.037+.012*(1.-smoothstep(.0,.62,y));
      float body=rect(p-vec2(0.,.336),vec2(tip*smoothstep(-.04,.01,y)*(1.-smoothstep(.58,.672,y)),.336));
      float guard=rect(vec2(x,y-1.09*x*x),vec2(.189,.011+.025*bell(x*18.)));
      float grip=rect(vec2(x,y+.125),vec2(.019+.004*cos(y*22.),.125));
      float endcap=length(vec2(x,(y+.245)*1.26))-.036;
      return min(min(body,guard),min(grip,endcap));
    }
    void main(){
      vec2 pixel=uv*view;
      float t=time,side=pixel.x<blade.x?-1.:1.,ratio=view.x/view.y;
      vec2 d=(pixel-blade.xy)/blade.z;
      vec2 p=vec2((pixel.x-blade.x)/view.x,uv.y);
      float span=min(view.x*.86,view.y);
      float portrait=1.-smoothstep(.6,1.12,ratio);
      vec3 fog=field(uv*vec2(6.,8.)+vec2(seed,t*.061));
      vec3 ice=field(uv*vec2(22.,32.)+fog.xy+seed);
      float wave=length(vec2(d.x*.72,d.y-.45))+.044*fog.y+.009*ice.r;
      float arrive=smoothstep(-.21,.52,t*.73-wave*.52);
      float opening=wave-1.01*t;
      float wake=sin(opening*53.)*bell(opening*5.);
      vec2 lens=p+vec2(.015,.03)*wake;
      vec3 col=scene(lens);
      col+=vec3(.52,.73,.91)*.12*fog.b;
      float start=t+.31*side;
      float turn=(sin(start*.63+seed)*.122+.248-.182*portrait)*side;
      vec2 origin=vec2(side*(.303+.061*portrait+.036*cos(t*.68+seed+side)),.345+.097*sin(.66*t+side+seed));
      vec2 q=(p-origin)*view/span;
      q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q;
      float roll=1.18+.41*sin(.91*t+seed+side);
      q.x*=roll;
      q.y+=.62*(1.-smoothstep(.47,3.12,start))-.95*smoothstep(8.28,11.98,start);
      float dist=sword(q);
      float px=1./span;
      vec2 normal=normalize(vec2(sword(q+vec2(px,0.)),sword(q+vec2(0.,px)))-dist+vec2(.000001));
      float amount=smoothstep(-.36,.02,dist)*smoothstep(.63,2.64,start-q.y*.95+fog.r*.31);
      float face=(1.-smoothstep(-px,px,dist))*amount;
      float edge=bell(dist*147.);
      float ridge=bell(q.x*318.)*smoothstep(.01,.1,q.y)*(1.-smoothstep(.59,.68,q.y));
      float skew=sin(2.12*t+seed+side+q.y*4.);
      vec2 ray=(vec2(.087*normal.x,.037*normal.y)+vec2(.016*skew,.022*skew))*(.56+edge);
      vec3 refraction=vec3(scene(lens+ray*1.071).r,scene(lens+ray).g,scene(lens+ray*.918).b);
      vec2 spec=vec2(.27,.61)-vec2(q.x,q.y)*vec2(1.4,.54)+ray;
      vec3 internal=texture2D(photo,spec).bgr;
      float silver=bell((q.y+.24*skew-.29)*9.3)*.54+edge*.19;
      float bevel=smoothstep(-.014,-.009,dist);
      float facet=.13*sign(q.x)*cos(2.12*t+side*2.)-.23*bevel;
      col=mix(col,mix(refraction,internal,.19+silver*.34)+vec3(.026,.052,.073)+facet,face);
      float rim=bell(dist/(px*1.26));
      float light=.41+.38*sin(q.y*8.+normal.x*2.+t*1.76);
      col+=amount*vec3(.77,.9,1.)*(light*(rim+.23*edge)+.21*ridge+silver*.36*face);
      col+=amount*vec3(1.,.76,.41)*rim*bell((q.y-skew*.83-.16)*10.);
      // Propagate the vanishing front down the actual card, inpainting
      // only the disappearing outline from its two nearest clear strips.
      vec2 anchor=vec2(d.x/.7466+.5,d.y);
      float border=min(.5-abs(anchor.x-.5),min(d.y,.89-d.y));
      float inside=smoothstep(.0,.026,border);
      float handle=bell((d.y-.22)*34.);
      float width=.034+.071*handle+.013*bell((d.y-.067)*45.);
      float band=1.-smoothstep(width,width+.023,abs(d.x));
      float line=d.y+.064*fog.r+.014*ice.g-.223*(t-1.01);
      float hide=(1.-smoothstep(-.083,.024,line))*smoothstep(.0,.1,d.y+.042)*(1.-smoothstep(.776,.873,d.y));
      hide*=1.-smoothstep(7.24,9.46,t+d.y*.96);
      float x0=.5-(width+.016)/.7466;
      vec3 left=texture2D(photo,vec2(x0,d.y)).rgb;
      vec3 right=texture2D(photo,vec2(1.-x0,d.y)).rgb;
      vec3 concealed=mix(left,right,smoothstep(x0,1.-x0,anchor.x));
      float fade=1.-smoothstep(.16,.42,abs(d.x)+max(0.,abs(d.y-.46)-.36));
      float cover=arrive*(1.-fade)*(.61+.36*face+.29*edge);
      float mask=hide*band*inside;
      vec3 rgb=col*cover+concealed*mask;
      float arc=bell(line*37.)*bell(d.x*5.)*inside;
      float delta=bell(line*193.)*bell(d.x*8.)*inside;
      rgb+=vec3(.78,.923,1.)*(.2*arc+.91*delta+.12*abs(wake)+.074*amount*edge);
      gl_FragColor=vec4(rgb,clamp(cover+mask,0.,1.));
    }`,seed,cardSampler());

  const sparks=Array.from({length:w<650?175:335},()=>({
    angle:r(0,2*PI),height:r(-.13,1.12),delay:r(.16,7.9),size:r(1,4),rate:r(.6,1.3)
  }));
  const ray=document.createElement('canvas');
  ray.width=ray.height=96;
  const pen=ray.getContext('2d'),spot=pen.createRadialGradient(48,48,0,48,48,48);
  for(const [u,col] of [[0,'#fff'],[.08,'#fffdf5'],[.24,'#cde4ff80'],[.56,'#a1c5ff20'],[1,'#e8faff00']])spot.addColorStop(u,col);
  pen.fillStyle=spot;pen.fillRect(0,0,96,96);
  function light(x,y,size,strength,aspect=1){
    ctx.globalAlpha=min(1,max(0,strength));
    ctx.drawImage(ray,x-size,y-size*aspect,2*size,2*size*aspect);
  }
  const outline=new Path2D('M0 -280 Q49 -251 19 -214 L24 -20 Q151 0 184 21 L191 53 Q80 2 42 28 L28 555 L0 670 L-28 555 L-42 28 Q-80 2 -191 53 L-184 21 Q-151 0 -24 -20 L-19 -214 Q-49 -251 0 -280 Z');
  function apparition(t,b){
    ctx.fillStyle='#9bbde33d';ctx.fillRect(0,0,w,h);
    for(const side of [-1,1]){
      ctx.save();
      const u=t+.31*side,scale=min(w*.86,h)/1000;
      ctx.translate(b.x+w*side*.314,h*(.345+.095*sin(.66*t+side+seed)));
      ctx.scale(scale,scale);ctx.rotate((.14*sin(u*.65+seed)+.28)*side);
      ctx.translate(0,620*(1-smooth((u-.47)/2.65))-950*smooth((u-8.28)/3.7));
      ctx.globalAlpha=smooth(u/2.9);
      const g=ctx.createLinearGradient(-45,0,45,0);
      for(const [stop,c] of [[0,'#ebfaff8a'],[.19,'#93cbf611'],[.51,'#c2ecffb6'],[.56,'#49619245'],[1,'#fffde8a2']])g.addColorStop(stop,c);
      ctx.fillStyle=g;ctx.fill(outline);ctx.lineWidth=2.1;ctx.strokeStyle='#f8fafc';ctx.stroke(outline);
      ctx.restore();
    }
  }
  return (t,b)=>{
    const H=b.height;
    if(glass)glass(t,b);else apparition(t,b);
    ctx.globalCompositeOperation='lighter';
    for(const o of sparks){
      const age=(t-o.delay)/4.36;
      if(age<=0||age>=1)continue;
      const a=o.angle+.24*sin(t*o.rate);
      const z=.74+.25*sin(a+t*.87),radius=age*(1.54-age)*w*.72;
      const x=b.x+cos(a)*radius,y=b.y+H*(o.height-.23*age)+sin(a)*radius*.41;
      const flicker=(.5+.5*cos(t*3.1*o.rate+o.angle))**5;
      const k=sin(age*PI)*(.18+flicker)*z;
      light(x,y,o.size*2.6,k);
      if(flicker>.42)light(x,y,o.size*9,k,.045);
    }
    const bladeY=.22*(t-1.01);
    const k=smooth((t-1.18)/.73)*smooth((.88-bladeY)/.23);
    light(b.x,b.y+bladeY*H,H*.44,k,.03);
    light(b.x,b.y+bladeY*H,H*.12,k);
    const returnLight=exp(-((t-7.92)**2)*1.32);
    light(b.x,b.y+.224*H,.38*H,returnLight,.023);
    light(b.x,b.y+.484*H,.038*H,.52*returnLight,11.8);
  };
});
