// LV · 연금술사의 눈물
'use strict';
ArmoryNature('acid',({w,h,gl,ctx,random:r,smooth,atmosphere,cardSampler})=>{
  const seed=r(0,30),small=w<h*.86;
  const chamber=gl&&atmosphere(`
    uniform sampler2D photo;
    // Pendant drops. The widening neck leaves a thinner film after each fall.
    float liquor(vec2 p,float clock,float rnd){
      float y=p.y;
      float phase=fract(clock*.278+rnd);
      float front=phase*phase*1.30;
      float x=p.x+.009*sin(y*18.+clock+rnd*32.)+.0035*sin(y*36.-clock*2.);
      float d=abs(x)-(.008+.014*smoothstep(.36,.62,phase)+.004*sin(y*22.-clock*6.+rnd*70.));
      d=max(d,y-front+.018);
      float tip=length(vec2(x,(y-front)*.81/max(.43,min(view.x/view.y,1.6))))-.036;
      float k=max(.024-abs(tip-d),0.);
      float trail=min(tip,d)-k*k/.096;
      float skin=abs(x)-.008*(1.-smoothstep(.0,.44,phase))*(.89+.39*sin(y*50.-clock*6.));
      return min(trail,skin+.0022);
    }
    float rough(vec2 p){
      vec3 a=field(p*6.+seed);
      vec3 b=field(p*21.+a.xy);
      vec3 d=field(p*80.+b.yz);
      return a.x*.52+b.y*.31+d.x*.22+field(p*240.).z*.16;
    }
    void main(){
      vec2 q=uv*view;
      vec2 bladeUV=(q-blade.xy)/blade.z;
      float aspect=view.x/view.y;
      float x=abs(uv.x-.5),s=sign(uv.x-.5);
      float side=s*.33+seed;
      float protection=smoothstep(.08,.36,abs(bladeUV.x));
      float mask=smoothstep(.08,.26,x);
      float front=1.02-(.239-.059*(1.-smoothstep(.55,1.1,aspect)))*smoothstep(.0,1.55,time);
      vec2 ground=vec2(x*aspect,(uv.y-front)*1.82);
      ground.x+=side;
      float stone=rough(ground);
      float rockface=front+stone*.046+.013*cos(side+uv.x*31.);
      float lift=smoothstep(0.,.86,time);
      float reaction=smoothstep(1.32,6.29,time);
      vec2 cell=vec2(x*7.55,uv.y);
      float rnd=fract(sin(floor(cell.x)*77.+side*56.)*378.67);
      float local=time-1.87*rnd;
      float start=smoothstep(-.6,.25,local);
      float clock=local*(.84+.35*rnd)+.69;
      float textMask=bell((uv.y-.19)*16.)+bell((uv.y-.788)*10.);
      float fill=smoothstep(mix(1.65,.85,smoothstep(.47,1.2,aspect)),2.06,cell.x)*start;
      fill*=1.-.82*textMask*(1.-smoothstep(.28,.42,x))*(1.-smoothstep(.58,1.22,aspect));
      float column=(fract(cell.x)-.5+.18*sin(side*4.+rnd*42.))*(.195+.12*rnd);
      vec2 df=vec2(column,uv.y);
      float d=liquor(df,clock,rnd*.88);
      // The stone and vapor share the same source field so new pits breathe.
      float burn=exp(-column*column*610.)*smoothstep(.6,4.5,local);
      float stain=smoothstep(.18,.9,burn*1.22+stone*1.3);
      float fade=smoothstep(0.,1.13,time)*(1.-.82*smoothstep(9.9,12.,time));
      vec2 smoke=vec2(x*6.+side,uv.y*3.36+time*.52);
      vec3 curl=field(smoke*1.25);
      vec3 billow=field(smoke*2.35+curl.xy*1.47+time*.26);
      float cloud=.48+curl.y*.54+billow.y*.43+.24*field(smoke*5.+billow.xy*1.81).g;
      float steam=cloud*cloud*reaction*bell((uv.y-front+.094)*3.81)*(.68+.64*burn);
      float shaft=exp(-abs(column)*22.)*(.32+.68*cloud);
      vec3 c=vec3(.035,.027,.018)+vec3(.35,.29,.09)*shaft*start+vec3(.91,.91,.81)*steam;
      float opacity=fade*(.19+.57*protection);
      if(uv.y>rockface){
        vec2 e=vec2(.0016,0.);
        float a=rough(ground+e.xy),b=rough(ground+e.yx);
        float rim=exp(-abs(uv.y-rockface)*193.);
        float pit=stone+.21-.47*burn+(.12-.13*reaction);
        float wall=bell((pit+.06)*10.);
        float cavity=smoothstep(.0,.21,-pit);
        vec3 n=normalize(vec3(stone-a,stone-b,.092-.06*wall));
        float spec=pow(max(0.,dot(n,normalize(vec3(.32,-.44,.91)))),14.);
        float diff=max(0.,dot(n,normalize(vec3(.2,-.9,.6))));
        float wet=stain*reaction;
        vec3 slab=mix(vec3(.22,.184,.139),vec3(.77,.54,.062),wet);
        slab*=.38+diff*.86+stone*.47;
        slab+=vec3(1.,.96,.81)*(spec*(.17+wet*.92)+rim*.61+wall*(.18+.31*diff));
        slab*=1.-cavity*.956;
        float pool=bell((pit+.26+sin(time*4.+stone)*.019)*18.);
        slab+=vec3(1.,.85,.16)*(pool*.79+wall*.16)*wet;
        slab+=vec3(1.,.91,.66)*steam*.34;
        float edge=mask*(.36+.64*protection)*smoothstep(.15,.34,x);
        c=mix(c,slab,edge);
        opacity=mix(opacity,.98*fade,edge);
      }
      float hit=bell((uv.y-rockface)*51.)*burn;
      c+=vec3(1.,.82,.28)*(hit*.68+exp(-abs(d)*38.)*.32*fill*step(uv.y,rockface));
      if(d<.004 && uv.y<rockface && fill>.01){
        vec2 e=vec2(.001,0.);
        float dx=liquor(df+e.xy,clock,rnd*.88)-d;
        float dy=liquor(df+e.yx,clock,rnd*.88)-d;
        float z=sqrt(max(.0,-d*39.));
        vec3 n=normalize(vec3(dx*780.,dy*780.,z+.035));
        float color=field(df*vec2(58.,15.)-vec2(0.,time*3.)).r;
        vec2 sampleAt=vec2(.5+column+s*n.x*.33,.57+uv.y*.27+n.y*.095);
        vec3 image=texture2D(photo,sampleAt).rgb;
        float fres=pow(1.-min(n.z,1.),2.);
        float glint=bell((n.x-.62-.15*color)*15.)+bell((n.x+.78+.09*color)*18.);
        vec3 fluid=vec3(1.,.78,.1)*(.16+.38*z+.18*color)+image*vec3(1.,.83,.39);
        fluid+=vec3(1.,1.,.79)*(glint*.97+fres*.86+pow(max(0.,dot(n,vec3(-.45,-.53,.72))),20.)*1.65);
        float cover=(1.-smoothstep(-.001,.002,d))*fill;
        c=mix(c,fluid,cover);
        opacity=mix(opacity,.98*fade,cover);
      }
      gl_FragColor=vec4(c*opacity,opacity);
    }`,seed,cardSampler());

  // A radial lens with a warm transmitted caustic and a cool reflected window.
  const lens=document.createElement('canvas');lens.width=lens.height=128;
  const k=lens.getContext('2d'),liquid=k.createRadialGradient(65,52,4,64,64,61);
  for(const [p,c] of [[0,'#c49a23dd'],[.44,'#877018c9'],[.69,'#ffea63ed'],[.82,'#fffbd4'],[.94,'#8f6416'],[1,'#ffefa2']])liquid.addColorStop(p,c);
  k.fillStyle=liquid;k.beginPath();k.arc(64,64,61,0,6.29);k.fill();
  k.fillStyle='#fff';k.beginPath();k.ellipse(31,34,16,7,-.79,0,6.29);k.fill();
  k.fillStyle='#fffac0';k.beginPath();k.ellipse(87,106,15,4,-.49,0,6.29);k.fill();
  const smoke=document.createElement('canvas');smoke.width=smoke.height=128;
  const fog=smoke.getContext('2d'),haze=fog.createRadialGradient(64,64,0,64,64,64);
  haze.addColorStop(0,'#fffbdc');haze.addColorStop(.27,'#fffaab83');haze.addColorStop(1,'#fff9c000');
  fog.fillStyle=haze;fog.fillRect(0,0,128,128);
  const mote=(x,y,z,a,ratio=1)=>{ctx.globalAlpha=a;ctx.drawImage(smoke,x-z,y-z*ratio,z*2,z*ratio*2);};
  const drops=Array.from({length:small?43:76},(_,i)=>({
    s:i%2?1:-1,time:r(0,3.43),period:r(2.18,3.89),depth:r(0,1),lift:r(.04,.27),spawn:r(.25,.7),end:r(.195,.493),spin:r(0,6.28)
  }));
  const fizz=Array.from({length:small?76:186},(_,i)=>[i%2?1:-1,r(.21,.5),r(1,7),r(0,6.28),r(0,.21)]);
  const tear=(x,y,z,tilt,stretch,a)=>{
    ctx.save();ctx.globalAlpha=a;
    ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(z,stretch*z);ctx.drawImage(lens,-1,-1,2,2);ctx.restore();
  };
  return (t,b)=>{
    const life=smooth(t/.57)*smooth((12-t)/1.78),grow=smooth(t/1.55);
    const floor=h*(1.02-(.239-.059*(1-smooth((w/h-.55)/.55)))*grow);
    if(gl)chamber(t,b);
    else{
      const haze=ctx.createLinearGradient(0,0,w,0);
      for(const [u,c] of [[0,'#4b3609a8'],[.5,'#07060522'],[1,'#4b3609a8']])haze.addColorStop(u,c);
      ctx.fillStyle=haze;ctx.fillRect(0,0,w,h);
      ctx.fillStyle='#302824cc';ctx.fillRect(0,floor,w,h-floor);
      for(const [s,end,sz,angle] of fizz){
        const x=w*(.5+s*end),y=floor+angle*.034*h,z=sz*1.91*smooth((t-end*4)/4);
        ctx.fillStyle='#0f0c08';ctx.strokeStyle='#dfbd6777';
        ctx.beginPath();ctx.ellipse(x,y,z,z*.59,0,0,6.29);ctx.fill();ctx.stroke();
      }
    }
    ctx.globalCompositeOperation='lighter';
    for(const sign of [-1,1]){
      mote(b.x+sign*b.height*.024,b.y+b.height*.49,b.height*.067,life*(.28+.09*Math.sin(t*4.31)),4.42);
      mote(b.x+sign*w*.324,floor,w*.22,life*grow*.29,.49);
    }
    for(const [s,end,sz,angle,rise] of fizz){
      const f=(t*.43+angle)%1;
      const x=w*(.5+s*end)+Math.sin(f*5.+angle)*h*.028,y=floor-f*h*(rise+.16);
      if(sz<3.4)mote(x,y,sz*h*.033*(.3+f),life*grow*.09*Math.sin(f*3.1416),1.43);
      else tear(x,floor-f*f*h*.091,sz*(1-f)*.57,0,1,life*grow*.87*Math.sin(f*3.1416));
    }
    ctx.globalCompositeOperation='source-over';
    for(const p of drops){
      if(t<p.time)continue;
      const f=((t-p.time)/p.period)%1;
      const fly=Math.min(1,f*1.36);
      const x0=b.x+p.s*b.height*.024,y0=b.y+p.spawn*b.height;
      const bottom=floor+h*.033*Math.cos(p.spin);
      const target=w*(.5+p.s*p.end),x=x0+(target-x0)*fly;
      const fall=bottom-y0+h*p.lift,y=y0+fly*(fly*fall-h*p.lift);
      const z=(small?9:13)*(.12+p.depth*p.depth)*(.4+fly*.82);
      const tilt=Math.atan2(x0-target,2*fly*fall-h*p.lift);
      const weight=smooth(fly*4)*life;
      if(fly<1){
        mote(x,y,z*3.47,weight*.32);
        tear(x,y,z,tilt,1.13+fly*fly*.79,weight);
        if(z>4){
          const lag=fly-.029;
          tear(x0+(target-x0)*lag,y0+lag*(lag*fall-h*p.lift),z*.24,tilt,1.45,weight*.88);
        }
      }else{
        const splash=(f-.735)/.265;
        mote(x,y,z*7.5,weight*(1-splash)*.83,.45);
        for(let i=0;i<5;i++){
          const a=p.spin+i*1.81;
          const u=x+z*Math.cos(a)*6.21*splash,v=y-z*(2+.65*i)*splash*(1-splash)*4;
          tear(u,v,z*.26*(1-splash),a,1.32,weight*(1-splash));
        }
      }
    }
  };
});
