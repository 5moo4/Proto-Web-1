(() => {
  'use strict';
  const scene=document.querySelector('#volcano'),canvas=scene.querySelector('canvas'),ctx=canvas.getContext('2d');
  if(!ctx)return;
  const landscape=scene.querySelector('.landscape'),backgroundVideo=landscape.querySelector('video');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),R=(a,b)=>a+Math.random()*(b-a),C=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),TAU=Math.PI*2;
  const portraitVideo=matchMedia('(max-width: 900px) and (max-aspect-ratio: 7/10)');
  const pointer={x:0,y:0,active:false},assets={};
  let w=1,h=1,dpr=1,scale=1,left=0,top=0,raf=null,last=0,time=0,pulse=0,clock=0,ready=false;
  let ash=[],smoke=[],rocks=[],trails=[],detachedTails=[],sparks=[],impactDust=[],groundSmoke=[],groundChips=[],groundMarks=[],landedRocks=[];
  let videoActive=false;
  let activeVideoSource='',pendingVideoPosition=0,videoPlayRequest=0;
  const unavailableVideoSources=new Set();
  const qualityTiers=[1,.82,.64,.5],frameInterval=1000/60;
  let renderQuality=1,qualityTier=0,nextRenderAt=0,qualityHoldUntil=0,qualityRestoreAfter=0,lastPromotion=-Infinity,lastRenderWork=0;
  let measurementTime=0,measurementWork=0,measurementFrames=0,slowWindows=0,fastWindows=0;
  function particleBudget(full){return Math.max(1,Math.round(full*(.3+.7*renderQuality)));}
  function inView(x,y,radius=0){return x+radius>=-8&&x-radius<=w+8&&y+radius>=-8&&y-radius<=h+8;}
  function resetQualitySamples(){measurementTime=measurementWork=measurementFrames=slowWindows=fastWindows=0;}
  function resizeCanvas(){
    // The video remains independently sharp; only transparent effect resolution scales under load.
    const nativeDpr=Math.min(devicePixelRatio||1,1.75);
    const pixelLimit=Math.sqrt(5e6/(w*h));
    dpr=Math.min(nativeDpr,pixelLimit)*Math.sqrt(renderQuality);
    dpr=Math.min(nativeDpr,pixelLimit,Math.max(.8,dpr));
    const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  }
  function ashBudget(){return Math.round(Math.min(1350,Math.max(450,Math.floor(w*h/1800)))*renderQuality);}
  function resizeAsh(){
    const target=ashBudget();
    // Preserve the larger, optically defocused foreground flakes when reducing density.
    if(ash.length>target){
      for(let i=ash.length-1;i>=0&&ash.length>target;i--)if(ash[i].depth<1.3)ash.splice(i,1);
      if(ash.length>target)ash.length=target;
    }
    while(ash.length<target)ash.push(makeAsh(true));
  }
  function observeQuality(now,elapsed,work){
    if(reduced.matches||document.hidden||elapsed<=0||elapsed>250||!Number.isFinite(work)){resetQualitySamples();return;}
    measurementTime+=elapsed;measurementWork+=work;measurementFrames++;
    if(measurementTime<1000)return;
    const avgFrame=measurementTime/measurementFrames,avgWork=measurementWork/measurementFrames;
    measurementTime=measurementWork=measurementFrames=0;
    // Require sustained render pressure before reducing detail, and longer clean recovery before restoring it.
    const slow=avgWork>19||(avgFrame>27&&(avgWork>6||avgFrame>40));
    const fast=avgWork<11&&avgFrame<21;
    slowWindows=slow?slowWindows+1:0;
    fastWindows=fast?fastWindows+1:0;
    let tier=qualityTier;
    if(slowWindows>=2&&tier<qualityTiers.length-1&&now>=qualityHoldUntil){
      tier++;qualityHoldUntil=now+2500;qualityRestoreAfter=now+(now-lastPromotion<8000?15000:7000);
    }else if(fastWindows>=7&&tier>0&&now>=qualityHoldUntil&&now>=qualityRestoreAfter){
      tier--;lastPromotion=now;qualityHoldUntil=now+3500;
    }
    if(tier===qualityTier)return;
    qualityTier=tier;renderQuality=qualityTiers[tier];resizeCanvas();resizeAsh();
    retireGroundObjects(groundMarks);retireGroundObjects(landedRocks);resetQualitySamples();
  }
  let activity=.8,activityTarget=.8,nextPhase=5,quiet=false,shockwaves=[];
  let smokeWind=0,windTarget=0,nextWind=0,smokeInterval=.075;
  const point=(x,y)=>({x:left+x*1600*scale,y:top+y*900*scale});
  function terrainVisibilityAt(x,y,z,radius,originY){
    if(typeof window.volcanoTerrainVisibility!=='function')return 1;
    return window.volcanoTerrainVisibility((x-left)/(1600*scale),(y-top)/(900*scale),z,radius/(900*scale),originY);
  }
  // A small light field follows the actual recorded crater, lava channels and eruption pulses.
  const lavaSources=[
    {x:.497,y:.378,rx:.18,ry:.25,sample:[.435,.20,.565,.405],base:.24,gain:1.16,pulse:.22,scatter:.10},
    {x:.565,y:.48,rx:.17,ry:.15,sample:[.49,.40,.63,.55],base:.16,gain:1.04,pulse:.08,scatter:.055},
    {x:.67,y:.59,rx:.25,ry:.12,sample:[.57,.49,.76,.67],base:.13,gain:.92,pulse:.055,scatter:.055},
    {x:.32,y:.51,rx:.21,ry:.13,sample:[.23,.43,.45,.59],base:.10,gain:.82,pulse:.04,scatter:.04}
  ].map(source=>({...source,level:source.base,measured:.25}));
  const lightSample=document.createElement('canvas');lightSample.width=64;lightSample.height=36;
  const lightSampleContext=lightSample.getContext('2d',{willReadFrequently:true});
  let nextLightSample=0,lastLightVideoTime=-1,lavaLightLevel=.45,lightSamplingAvailable=!!lightSampleContext;
  const videoCropFrames=new WeakMap();
  function drawSceneVideo(context,width,height){
    // The portrait stream preserves the original height and center crop. Keep effect sampling in 16:9 scene coordinates.
    const aspect=backgroundVideo.videoWidth/Math.max(1,backgroundVideo.videoHeight);
    const widthRatio=C(aspect/(16/9));
    if(widthRatio<.98){
      // The static margins stay cached while only the visible portrait crop needs refreshing.
      const cached=videoCropFrames.get(context);
      if(!cached||cached.width!==width||cached.height!==height||cached.ratio!==widthRatio||cached.background!==assets.background){
        context.clearRect(0,0,width,height);
        if(assets.background)context.drawImage(assets.background,0,0,width,height);
        videoCropFrames.set(context,{width,height,ratio:widthRatio,background:assets.background});
      }
      const cropWidth=width*widthRatio;
      context.drawImage(backgroundVideo,(width-cropWidth)/2,0,cropWidth,height);
    }else{
      videoCropFrames.delete(context);
      context.drawImage(backgroundVideo,0,0,width,height);
    }
  }
  function sampleLavaLight(){
    if(!videoActive||!lightSamplingAvailable||backgroundVideo.readyState<2||backgroundVideo.currentTime===lastLightVideoTime)return;
    try{
      const sw=lightSample.width,sh=lightSample.height;
      drawSceneVideo(lightSampleContext,sw,sh);
      const pixels=lightSampleContext.getImageData(0,0,sw,sh).data;
      for(const source of lavaSources){
        const [x0,y0,x1,y1]=source.sample;let sum=0,count=0,bright=0;
        for(let y=Math.floor(y0*sh);y<Math.ceil(y1*sh);y++)for(let x=Math.floor(x0*sw);x<Math.ceil(x1*sw);x++){
          const i=(y*sw+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2];
          const warm=C((r-b-12)/165),luma=(.2126*r+.7152*g+.0722*b)/255;
          const heat=warm*C((luma-.12)/.63);sum+=heat;count++;bright=Math.max(bright,heat);
        }
        source.measured=.76*sum/Math.max(1,count)+.24*bright;
      }
      lastLightVideoTime=backgroundVideo.currentTime;
    }catch{
      // Fall back to the existing simulated eruption activity if video pixels cannot be sampled.
      lightSamplingAvailable=false;
    }
  }
  function updateLavaLight(dt){
    if(dt>0&&time>=nextLightSample){nextLightSample=time+.12;sampleLavaLight();}
    for(const source of lavaSources){
      const measured=videoActive&&lightSamplingAvailable?source.measured:C(activity*.36);
      const target=C(source.base+measured*source.gain+pulse*source.pulse,0,1);
      source.level+=(target-source.level)*(dt>0?1-Math.exp(-dt*6):1);
    }
    lavaLightLevel=lavaSources[0].level;
  }
  function lavaLightAt(x,y,directional=true){
    const px=(x-left)/(1600*scale),py=(y-top)/(900*scale);
    let intensity=0,best=0,dx=0,dy=0;
    for(const source of lavaSources){
      const deltaX=source.x-px,deltaY=source.y-py;
      const falloff=Math.exp(-1.55*((deltaX/source.rx)**2+(deltaY/source.ry)**2));
      const strength=source.level*falloff;
      intensity+=strength*(1-intensity);
      if(directional&&strength>best){best=strength;dx=deltaX*1600;dy=deltaY*900;}
    }
    // Weak bounced light reaches foreground stones from the illuminated volcanic terrain.
    const groundBounce=C((py-.63)/.23)*Math.exp(-2.1*((px-.52)/.60)**2)*(.035+lavaLightLevel*.20);
    intensity+=groundBounce*(1-intensity);
    if(!directional)return C(intensity);
    if(groundBounce>best){dx=(lavaSources[0].x-px)*1600;dy=(lavaSources[0].y-py)*900;}
    const length=Math.hypot(dx,dy)||1;
    return{intensity:C(intensity),dx:dx/length,dy:dy/length};
  }
  function prepareTerrainBounce(){
    if(!assets.background)return;
    const surface=document.createElement('canvas');surface.width=800;surface.height=450;
    const c=surface.getContext('2d',{willReadFrequently:true});
    if(!c)return;
    try{
      c.drawImage(assets.background,0,0,surface.width,surface.height);
      const image=c.getImageData(0,0,surface.width,surface.height),pixels=image.data,slopeSources=lavaSources.slice(1);
      for(let y=0;y<surface.height;y++)for(let x=0;x<surface.width;x++){
        const u=x/surface.width,v=y/surface.height,i=(y*surface.width+x)*4;
        const r=pixels[i],g=pixels[i+1],b=pixels[i+2],luma=(.2126*r+.7152*g+.0722*b)/255;
        if(v<=.38||luma<=.045){pixels[i+3]=0;continue;}
        const warm=C((r-b-7)/100),detail=C((luma-.045)/.20),alreadyGlowing=C((luma-.5)/.38);
        let slope=0;
        for(const light of slopeSources)slope=Math.max(slope,Math.exp(-1.5*(((u-light.x)/light.rx)**2+((v-light.y)/light.ry)**2)));
        const foreground=Math.exp(-2.2*(((u-.52)/.48)**2+((v-.88)/.22)**2));
        const coverage=C((v-.38)/.12)*Math.max(slope*.82,foreground*.53);
        const reflect=coverage*detail*(.08+.92*warm)*(1-alreadyGlowing);
        pixels[i]=255;pixels[i+1]=Math.round(99+warm*48);pixels[i+2]=Math.round(25+warm*22);
        pixels[i+3]=Math.round(255*C(reflect));
      }
      c.putImageData(image,0,0);assets.terrainBounce=surface;
    }catch{}
  }
  function drawTerrainBounce(){
    if(!assets.terrainBounce)return;
    ctx.save();
    if(!videoActive)ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=C(.065+lavaLightLevel*.24+pulse*.055,0,.30);
    ctx.drawImage(assets.terrainBounce,left,top,1600*scale,900*scale);ctx.restore();
  }
  function drawLavaScatter(){
    ctx.save();
    if(!videoActive)ctx.globalCompositeOperation='lighter';
    for(const source of lavaSources){
      const at=point(source.x,source.y),alpha=source.scatter*source.level*(videoActive?.82:1.3);
      ctx.save();ctx.translate(at.x,at.y);ctx.scale(source.rx*1600*scale,source.ry*900*scale);
      const glow=ctx.createRadialGradient(0,0,0,0,0,1);
      glow.addColorStop(0,`rgba(255,147,57,${alpha})`);
      glow.addColorStop(.4,`rgba(235,78,19,${alpha*.62})`);
      glow.addColorStop(1,'rgba(235,65,10,0)');
      ctx.fillStyle=glow;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    ctx.restore();
  }
  const grid=Float32Array.from({length:16384},()=>Math.random());
  function noise(x,y){const ix=Math.floor(x),iy=Math.floor(y);let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const at=(a,b)=>grid[(a&127)+(b&127)*128];return(at(ix,iy)*(1-fx)+at(ix+1,iy)*fx)*(1-fy)+(at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx)*fy;}
  const fbm=(x,y)=>noise(x,y)*.58+noise(x*2.07,y*2.07)*.28+noise(x*4.13,y*4.13)*.14;
  function makeAsh(initial=false){
    const layer=Math.random(),near=layer<.11,distant=layer>.67;
    return{x:R(-40,w+40),y:initial?R(0,h):R(-60,-10),depth:near?R(1.4,2.35):distant?R(.25,.62):R(.62,1.25),size:near?R(1.6,3.5):distant?R(.45,1.05):R(.55,1.4),fall:R(20,64),vx:R(-12,12),phase:R(0,TAU),tumble:R(-2,2),shade:R(65,143),alpha:R(.2,.6),shape:Array.from({length:5},()=>R(.4,1)),seed:R(0,100)};
  }
  function prepareAshOptics(){
    // A small set of defocused silhouettes gives near-camera dust an optical edge softness.
    assets.ashOptics=[[68,63,59],[108,103,96],[155,144,130],[122,82,53],[155,106,66],[194,132,74]].map(rgb=>{
      const tile=document.createElement('canvas');tile.width=tile.height=48;
      const c=tile.getContext('2d');if(!c)return null;
      c.fillStyle=`rgb(${rgb.join(',')})`;c.filter='blur(3px)';
      c.beginPath();c.moveTo(13,18);c.lineTo(25,12);c.lineTo(35,18);c.lineTo(34,28);c.lineTo(22,36);c.lineTo(12,28);c.closePath();c.fill();
      return tile;
    });
  }
  function prepareSmokeKinds(){
    if(!assets.smoke)return;
    const palette=[[24,24,26],[50,43,36],[83,78,72],[116,115,110],[62,65,68]];
    assets.smokeKinds=[0,.7,4].map((blur,kind)=>palette.map(rgb=>{
      function tint(warm){const tile=document.createElement('canvas');tile.width=tile.height=320;const c=tile.getContext('2d');c.filter=`blur(${blur}px)`;c.drawImage(assets.smoke,14,14,292,292);c.filter='none';c.globalCompositeOperation='source-atop';c.fillStyle=`rgba(${rgb.join(',')},${kind===0?.48:.3})`;c.fillRect(0,0,320,320);if(warm){const glow=c.createLinearGradient(0,0,0,320);glow.addColorStop(0,'rgba(169,76,27,0)');glow.addColorStop(1,'rgba(185,81,28,.4)');c.fillStyle=glow;c.fillRect(0,0,320,320);}return tile;}
      return{cool:tint(false),warm:tint(true)};
    }));
  }
  function paintSmoke(texture,x,y,size,alpha,heat){
    const cool=C(alpha*(1-heat)),warm=C(alpha*heat);
    if(cool>.002){ctx.globalAlpha=cool;ctx.drawImage(texture.cool,x,y,size,size);}
    if(warm>.002){ctx.globalAlpha=warm;ctx.drawImage(texture.warm,x,y,size,size);}
  }
  const smokeVents=[{x:.497,y:.378,fan:0,clock:0,interval:.14},{x:.423,y:.427,fan:-.035,clock:0,interval:.22},{x:.568,y:.468,fan:.04,clock:0,interval:.3}];
  function emitSmoke(age=0,ventIndex=Math.floor(R(0,3))){
    if(videoActive||smoke.length>=particleBudget(155))return;const vent=smokeVents[ventIndex];const pick=Math.random(),kind=pick<.35?0:pick<.78?1:2;
    const specs=[{life:[5,8],alpha:[.3,.49],grow:[.1,.18],stretch:[.8,1.1]},{life:[7,12],alpha:[.2,.38],grow:[.18,.29],stretch:[.8,1.5]},{life:[6,10],alpha:[.09,.19],grow:[.22,.34],stretch:[1.5,2.2]}][kind];
    smoke.push({tone:Math.floor(R(0,5)),warmth:R(.25,.85),breathe:R(.03,.13),ventIndex,originY:vent.y,kind,age,life:R(...specs.life),fan:R(-.19,.19)+vent.fan,rise:R(.5,.76),windOffset:0,windResponse:R(.55,1.65)*(kind===2?1.3:1),rotation:R(-.8,.8),spin:R(-.17,.17),size:R(.016,.038),expansion:R(...specs.grow),seed:R(0,TAU),alpha:R(...specs.alpha),stretch:R(...specs.stretch),flip:Math.random()<.5?-1:1,growth:R(.75,1.1),curl:R(.006,.025),frequency:R(.4,1.1),fadeIn:R(2,5),fadeOut:R(1.7,3.5),originX:vent.x+R(-.007,.007)});
  }
  const rockVents=[{x:.497,y:.378,next:.5,interval:1,smokeIndex:0},{x:.568,y:.468,next:2.1,interval:2,smokeIndex:2}];
  function rockHeat(r,age){
    const cooling=r.cooling??.04;
    // Once a bomb lands, its exposed surface also loses heat to the surrounding ground.
    const coolingAge=age+(r.baseSize?r.age*.35:0);
    const flicker=r.baseSize?(.96+.04*noise(r.seed+age*.16,r.seed*.73)):1;
    return C((r.heat??.3)*Math.exp(-coolingAge*cooling)*flicker);
  }
  function rockVisibility(r){const distance=r.baseSize?(r.impactDepth??3)*r.depth/3:r.z;return Math.exp(-Math.max(0,(distance??1)-.8)*(r.haze??.085));}
  function rockMaterial(r,heat,light,hasLightMaps,visibility=rockVisibility(r)){
    if(!hasLightMaps){
      const brightness=((r.shade??.9)+heat*.36+light*.1)*(.57+.43*visibility);
      return `saturate(${((.65+heat*1.7)*(.72+.28*visibility)).toFixed(2)}) brightness(${brightness.toFixed(2)}) contrast(${(.83+.22*visibility).toFixed(2)}) sepia(${(light*.12).toFixed(2)})`;
    }
    // Dark basalt remains matte; direct illumination and molten veins have separate passes.
    const brightness=(r.shade??.9)*(.77+.23*visibility)+light*.14+heat*.07;
    return `saturate(${(.9+.18*heat).toFixed(2)}) brightness(${brightness.toFixed(2)}) contrast(${(.94+.08*visibility).toFixed(2)})`;
  }
  function emitRock(near,vent){if(rocks.length>=particleBudget(128))return;rocks.push({ground:R(.79,.94),breakAt:Math.random()<.32?R(1.3,3.5):Infinity,fragment:false,drag:R(.015,.05),cooling:R(.025,.065),haze:R(.065,.105),heat:Math.random()<.4?R(.7,1):R(.05,.5),shade:R(.78,1.06),aspect:R(.76,1.26),wobble:R(.02,.07),ox:vent.x,oy:vent.y,near,tail:[],tailClock:0,x:R(-12,12),y:R(-8,5),z:R(6,8),age:0,life:R(5,7.5),vx:near?R(-32,32):R(-170,170),vy:near?R(-95,-45):R(-260,-135),vz:near?R(1.25,1.7):R(.35,.9),gravity:near?R(36,60):R(75,105),size:near?R(8,15):R(4,10),angle:R(0,TAU),spin:R(-3.8,3.8),roll:R(0,TAU),rollSpeed:R(1.2,3),tile:Math.floor(R(0,6)),smokeClock:0,tailInterval:R(.027,.065),smokeInterval:R(.025,.06)});}
  function updateEruption(dt){
    if(dt<=0)return;
    if(time>=nextPhase){quiet=!quiet;activityTarget=quiet?R(.28,.5):R(.95,1.4);nextPhase=time+(quiet?R(7,13):R(10,18));}
    activity+=(activityTarget-activity)*Math.min(1,dt*.55);
    shockwaves=shockwaves.filter(p=>time-p.born<3);
  }
  const noShock={x:0,y:0};let airShockFields=[];
  function prepareShockFields(){
    airShockFields=[];
    for(const wave of shockwaves){
      const age=time-wave.born;if(wave.ground||age<0)continue;
      const origin=point(wave.x,wave.y);
      airShockFields.push({x:origin.x,y:origin.y,radius:age*wave.speed*scale,band:100*scale,strength:wave.strength*Math.exp(-age*.6)});
    }
  }
  function shockForce(x,y){
    if(!airShockFields.length)return noShock;
    let fx=0,fy=0;
    for(const field of airShockFields){
      const dx=x-field.x,dy=y-field.y,d=Math.sqrt(dx*dx+dy*dy),falloff=(d-field.radius)/field.band;
      if(Math.abs(falloff)>3.5)continue;
      const force=Math.exp(-falloff*falloff)*field.strength/Math.max(1,d);
      fx+=dx*force;fy+=dy*force;
    }
    return{x:fx,y:fy};
  }
  function delayedShake(axis=0){let force=0;for(const wave of shockwaves){const age=time-wave.born-wave.delay;if(age<0)continue;if(wave.ground){const onset=1-Math.exp(-age*65),envelope=onset*Math.exp(-age*wave.damping),motion=Math.sin(age*wave.frequency+(axis?1.1:0))+.25*Math.sin(age*wave.frequency*1.63+wave.phase);force+=motion*envelope*wave.strength*(axis?1:wave.sideForce);}else force+=Math.sin(age*wave.frequency+axis*.7)*Math.exp(-age*3.3)*wave.strength;}return C(force,-1.2,1.2);}
  function erupt(vent){
    const strength=C(activity*R(.7,1.15),.2,1.5);pulse=Math.max(pulse,strength);
    vent.next=time+R(1.8,4)*vent.interval/(Math.max(.4,activity)*1.5);
    if(strength>.72&&shockwaves.length<8)shockwaves.push({x:vent.x,y:vent.y,born:time,strength,speed:R(520,800),delay:R(.45,1.1),frequency:R(27,43)});
    const count=Math.max(3,Math.floor(R(12,23)*strength)),nearCount=Math.floor(count*.21+Math.random()),spreadCount=particleBudget(Math.floor(count*1.16+Math.random()));
    for(let i=0;i<nearCount;i++)emitRock(true,vent);for(let i=0;i<spreadCount;i++)emitRock(false,vent);
    for(let i=0;i<Math.ceil(8*strength);i++)emitSmoke(0,vent.smokeIndex);
    for(let i=0;i<particleBudget(Math.ceil(40*strength))&&sparks.length<particleBudget(180);i++)sparks.push({ox:vent.x,oy:vent.y,x:0,y:0,vx:R(-120,120)*strength,vy:R(-310,-90)*Math.sqrt(strength),age:0,life:R(.6,1.8),size:R(.5,1.5)});
  }
  function project(r,mx,my){const zoom=5/Math.max(.42,r.z),o=point(r.ox,r.oy);return{x:o.x+r.x*zoom*scale-mx*zoom*.8,y:o.y+r.y*zoom*scale-my*zoom*.8,zoom};}
  function smokeSprite(x,y,size,angle,alpha){if(!assets.smoke||alpha<=0||x+size<0||x-size>w||y+size<0||y-size>h)return;ctx.save();ctx.globalAlpha=C(alpha);ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(assets.smoke,-size/2,-size/2,size,size);ctx.restore();}
  function updateWind(dt){
    if(dt>0&&time>=nextWind){windTarget=R(-.034,.034);nextWind=time+R(2.5,6);}
    smokeWind+=(windTarget-smokeWind)*Math.min(1,dt*.65);
  }
  function drawSmoke(dt){
    smoke=smoke.filter(p=>p.age<p.life);
    for(const p of smoke){
      p.age+=dt;const u=C(p.age/p.life);
      const pressure=shockForce(point(p.originX+p.windOffset,p.originY-p.rise*u).x,point(p.originX,p.originY-p.rise*u).y);
      p.windOffset+=pressure.x*dt*.045;
      p.windOffset+=(smokeWind+Math.sin(time*p.frequency+p.seed)*p.curl*.45)*p.windResponse*(.3+u)*dt;
      const x=p.originX+p.fan*u**1.35+p.windOffset+Math.sin(u*5+p.seed)*p.curl*u;
      const y=p.originY-p.rise*(u*.9+u*u*.1);
      const at=point(x,y),size=(p.size+u**p.growth*p.expansion)*1600*scale;
      const texture=assets.smokeKinds?.[p.kind]?.[p.tone];if(!texture)continue;
      const stretch=p.stretch*(1+Math.sin(p.age*p.frequency+p.seed)*.1*u),alpha=C(p.age*p.fadeIn)*C((1-u)*p.fadeOut)*p.alpha;
      if(alpha<.003||!inView(at.x,at.y-size*.32,size*.72*Math.max(stretch,1/stretch)))continue;
      const reflectedHeat=lavaLightAt(at.x,at.y-size*.32,false);
      const warmth=C(p.warmth*(1-u)**2+reflectedHeat*.64);
      ctx.save();ctx.translate(at.x,at.y-size*.32);ctx.rotate(p.rotation+p.age*p.spin+smokeWind*u*2);ctx.scale(p.flip*stretch,1/stretch);paintSmoke(texture,-size/2,-size/2,size,alpha*(1+p.breathe*Math.sin(p.age*p.frequency+p.seed)),warmth);ctx.restore();
    }
  }
  function tailVariation(){return{tone:Math.floor(R(0,5)),warmth:R(.15,.6),life:R(.85,2.1),rotation:R(-Math.PI,Math.PI),spin:R(-.6,.6),drift:R(-9,9),response:R(.5,1.6),seed:R(0,100),windV:smokeWind*400,lift:R(2,12),curl:R(4,18),density:R(.2,.43),growth:R(1.1,2.8),stretch:R(.65,1.45),flip:Math.random()<.5?-1:1,fadePower:R(1.1,2.4)};}
  function drawTailPuff(p,age,size,mx,my,strength=1){
    const u=C(age/p.life),at=project(p,mx,my);
    const diameter=Math.min(w*.38,size*at.zoom*scale*(1+u*p.growth))*(videoActive?.88:1);
    const stretch=p.stretch*(1+.16*Math.sin(age*1.7+p.seed));
    if(!assets.smoke||!inView(at.x,at.y,diameter*.72*Math.max(stretch,1/stretch)))return;
    // Distant trails are already visible within the video plume; foreground rocks retain stronger smoke.
    const smokeOpacity=videoActive?.23+.37*C((3-p.z)/2.55):1;
    const visibility=terrainVisibilityAt(at.x,at.y,p.z,diameter*.5,p.oy);
    const alpha=C(age/.08)*(1-u)**p.fadePower*p.density*strength*smokeOpacity*visibility;
    if(alpha<.003)return;
    ctx.save();ctx.translate(at.x,at.y);ctx.rotate(p.rotation+p.spin*age);ctx.scale(p.flip*stretch,1/stretch);ctx.globalAlpha=C(alpha);
    const softKind=p.z>5.7||p.z<1.35?2:1;
    const texture=assets.smokeKinds?.[softKind]?.[p.tone];
    const reflectedHeat=lavaLightAt(at.x,at.y,false);
    if(texture)paintSmoke(texture,-diameter/2,-diameter/2,diameter,alpha,C(p.warmth*(1-u)**2+reflectedHeat*.63));ctx.restore();
  }
  function advectTail(p,dt,age){
    const gust=smokeWind*700*p.response+(noise(p.x*.02+time*.32,p.y*.02+p.seed)-.5)*p.curl*2+p.drift;
    p.windV+=(gust-p.windV)*Math.min(1,dt*1.8);
    p.x+=p.windV*dt;
    p.y-=(p.lift+Math.sin(time*.8+p.seed)*p.curl*.18)*dt;
    p.rotation+=p.windV*.0015*dt;
  }
  function releaseRockTail(r){
    for(let j=r.tail.length-1;j>=0;j--){const p=r.tail[j],age=time-p.born;if(age<p.life&&detachedTails.length<particleBudget(550))detachedTails.push({...p,age,strength:C(r.age*4)*1.2});}
    r.tail=[];
  }
  function drawDetachedTails(dt,mx,my){
    detachedTails=detachedTails.filter(p=>p.age<p.life);
    for(const p of detachedTails){p.age=time-p.born;advectTail(p,dt,p.age);drawTailPuff(p,p.age,p.size,mx,my,p.strength);}
  }
  function drawTrails(dt,mx,my){trails=trails.filter(p=>p.age<p.life);for(const p of trails){p.age+=dt;advectTail(p,dt,p.age);drawTailPuff(p,p.age,p.size,mx,my);}}
  function shatterRock(r){
    const pieces=[],count=Math.max(3,particleBudget(Math.floor(R(4,8))));
    for(let i=0;i<count;i++){
      const a=i/count*TAU+R(-.35,.35),kick=R(20,65);
      pieces.push({...r,fragment:true,breakAt:Infinity,age:.12,life:R(1.5,3.3),size:r.size*R(.27,.48),x:r.x+Math.cos(a)*r.size*.2,y:r.y+Math.sin(a)*r.size*.2,z:r.z+R(-.08,.08),vx:r.vx+Math.cos(a)*kick,vy:r.vy+Math.sin(a)*kick,vz:Math.max(.15,r.vz+R(-.25,.25)),spin:R(-7,7),rollSpeed:R(2.5,5),tile:Math.floor(R(0,6)),tail:[],tailClock:0,smokeClock:0});
    }
    // Retain the parent's trail so it does not disappear when the body breaks.
    releaseRockTail(r);
    for(let i=0;i<particleBudget(8)&&trails.length<particleBudget(550);i++)trails.push({ox:r.ox,oy:r.oy,x:r.x+R(-6,6),y:r.y+R(-6,6),z:r.z,age:0,...tailVariation(),size:r.size*R(1.8,3.8)});
    r.age=r.life;return pieces;
  }
  function retireGroundObjects(items){
    const active=items.filter(p=>!p.retiring);
    for(let i=0;i<active.length-particleBudget(40);i++){const p=active[i];p.retiring=true;p.life=Math.min(p.life,p.age+12);}
  }
  function groundFade(p){const t=C((p.life-p.age)/12);return t*t*(3-2*t);}
  function impactRock(r,x,y,speed,screenSize){
    const energy=C((r.size/12)*Math.sqrt(Math.max(1,speed)/400),.25,1.65);
    const bodySize=screenSize||r.size*scale;
    if(bodySize>22&&shockwaves.length<20)shockwaves.push({x:(x-left)/(1600*scale),y:(y-top)/(900*scale),born:time,strength:C(bodySize/140*energy*C((y/h-.65)/.35),.02,.65),speed:R(220,340),delay:R(.03,.09),frequency:R(25,36),phase:R(0,TAU),damping:R(6.5,9),sideForce:R(.25,.5),ground:true});
    groundMarks.push({x:x/w,y:y/h,size:bodySize*R(1.1,1.55),age:0,life:R(35,55),seed:R(0,TAU)});retireGroundObjects(groundMarks);
    landedRocks.push({x:x/w,y:y/h,ground:y/h,size:bodySize,baseSize:bodySize,depth:3,forward:r.near?R(.65,1):R(.25,.55),tile:r.tile,angle:r.angle,roll:r.roll,aspect:r.aspect||1,heat:r.heat,shade:r.shade,cooling:r.cooling,flightAge:r.age,impactDepth:r.z,haze:r.haze,spin:r.spin*.4,friction:R(.45,.8),seed:R(0,TAU),smokePuffs:[],smokeClock:.26,smokeInterval:R(.18,.26),smokeLife:R(20,32),smokeStrength:R(.65,1.15),smokePhase:R(0,TAU),vx:(Math.abs(r.vx*5/Math.max(.42,r.z)*scale)>25?C(r.vx*5/Math.max(.42,r.z)*scale,-220,220):(Math.sign(r.vx)||Math.sign(r.x)|| (Math.random()<.5?-1:1))*R(30,65))*(r.near?.25:.55)/w,vy:-R(18,40)/h,age:0,life:R(28,45),bounce:0});retireGroundObjects(landedRocks);
    const count=Math.floor(5+energy*5);
    for(let i=0;i<particleBudget(count)&&groundChips.length<particleBudget(130);i++){
      const angle=R(-Math.PI*.92,-Math.PI*.08),kick=R(45,160)*energy;
      groundChips.push({x:x/w,y:y/h,ground:y/h,vx:(Math.cos(angle)*kick+r.vx*.12)/w,vy:Math.sin(angle)*kick/h,age:0,life:R(1.1,2.4),size:R(1.5,4.5)*energy,tile:Math.floor(R(0,6)),angle:R(0,TAU),spin:R(-8,8),bounce:0,rebound:R(.18,.35),heat:rockHeat(r,r.age)*R(.6,.95),cooling:R(.18,.32),shade:r.shade});
    }
    for(let i=0;i<particleBudget(Math.ceil(4+energy*4))&&impactDust.length<particleBudget(100);i++){
      impactDust.push({x:x/w,y:y/h,ground:y/h,windResponse:R(.35,.8),drag:R(1.1,2),vx:(R(-65,65)*energy+C(r.vx,-90,90)*.22)/w,vy:-R(10,25)*Math.sqrt(energy)/h,age:0,life:R(1.1,2.7),size:R(18,38)*energy,growth:R(28,62)*energy,stretch:R(1.5,2.6),tone:Math.random()<.65?1:2,rotation:R(-.2,.2),alpha:R(.1,.23)});
    }
    releaseRockTail(r);
    r.age=r.life;
  }
  function drawGroundSurface(dt){
    groundMarks=groundMarks.filter(p=>p.age<p.life);
    for(const p of groundMarks){p.age+=dt;const fade=groundFade(p),size=p.size;if(fade<.003||!inView(p.x*w,p.y*h,size*1.8))continue;ctx.save();ctx.translate(p.x*w,p.y*h);ctx.scale(1,.28);const g=ctx.createRadialGradient(0,0,size*.12,0,0,size*1.8);g.addColorStop(0,'rgba(4,3,2,.85)');g.addColorStop(.55,'rgba(16,12,9,.65)');g.addColorStop(1,'rgba(15,11,8,0)');ctx.globalAlpha=fade;ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,size*1.8,size*1.8,0,0,TAU);ctx.fill();ctx.strokeStyle='rgba(70,55,43,.65)';ctx.lineWidth=1.3;ctx.beginPath();for(let j=0;j<13;j++){const a=j/13*TAU,rr=size*(1+.18*Math.sin(j*4.7+p.seed));const x=Math.cos(a)*rr,y=Math.sin(a)*rr;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.stroke();ctx.restore();}
  }
  // Cache radial contact glows by the exact integer hue used by the renderer.
  // They are smooth, scale-independent gradients, so no per-rock filter is needed.
  const groundGlowSprites=[];
  function groundGlowSprite(hue){
    if(groundGlowSprites[hue])return groundGlowSprites[hue];
    const tile=document.createElement('canvas');tile.width=tile.height=64;
    const c=tile.getContext('2d');if(!c)return null;
    const glow=c.createRadialGradient(32,32,0,32,32,32);
    glow.addColorStop(0,`rgba(255,${58+hue},15,1)`);
    glow.addColorStop(.45,'rgba(198,54,8,.38)');
    glow.addColorStop(1,'rgba(130,24,3,0)');
    c.fillStyle=glow;c.fillRect(0,0,64,64);groundGlowSprites[hue]=tile;
    return tile;
  }
  function drawResidualGlow(p,size,fade,heat){
    const lift=Math.max(0,(p.ground-p.y)*h),contact=Math.exp(-lift/Math.max(8,size*.3));
    if(heat<.04||contact*fade<.01)return;
    ctx.save();ctx.translate(0,lift);ctx.scale(1,.22);
    // The warm contact light spreads along the ground, then fades with the cooling rock.
    ctx.globalCompositeOperation='screen';
    const sprite=groundGlowSprite(Math.round(heat*43));
    const alpha=heat**1.7*.15*fade*contact;
    for(let j=0;j<3;j++){
      const n=noise(p.seed+j*13,p.seed*.3),radius=size*(.84+n*.6);
      const x=(n-.5)*size*1.2,y=(noise(p.seed,j*7)-.5)*size*.35;
      if(sprite){ctx.globalAlpha=alpha;ctx.drawImage(sprite,x-radius,y-radius,radius*2,radius*2);}
      else{
        const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
        glow.addColorStop(0,`rgba(255,${Math.round(58+heat*43)},15,${alpha})`);
        glow.addColorStop(.45,`rgba(198,54,8,${alpha*.38})`);
        glow.addColorStop(1,'rgba(130,24,3,0)');
        ctx.fillStyle=glow;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
      }
    }
    ctx.restore();
  }
  const rockLightSurface=document.createElement('canvas');
  rockLightSurface.width=rockLightSurface.height=96;
  const rockLightContext=rockLightSurface.getContext('2d');
  const rockLightGradients=[];
  function drawAtlasCell(target,image,frame,cellSize,x,y,size){
    const ratio=cellSize/frame.size;
    target.drawImage(image,frame.x*ratio,frame.y*ratio,cellSize,cellSize,x,y,size,size);
  }
  function drawRockLayer(image,frame,size,cellSize=frame.size){
    drawAtlasCell(ctx,image,frame,cellSize,-size,-size,size*2);
  }
  function drawDirectionalRockLight(frame,size,light){
    if(!rockLightContext||size<12+(1-renderQuality)*10){
      drawRockLayer(frame.light,frame,size,frame.lightSize);
      return;
    }
    const c=rockLightContext;
    c.globalCompositeOperation='source-over';
    c.clearRect(0,0,96,96);
    drawAtlasCell(c,frame.light,frame,frame.lightSize,0,0,96);
    const dx=light.dx||0,dy=light.dy||0;
    // Multiply the surface response by light facing the lava while preserving its alpha.
    if(Math.abs(dx)+Math.abs(dy)>.01){
      c.globalCompositeOperation='destination-in';
      // Cache the smooth gradient in five-degree increments; under load, use every third one.
      const step=renderQuality>=.9?1:3;
      const bucket=((Math.round(Math.atan2(dy,dx)*72/TAU/step)*step)%72+72)%72;
      let facing=rockLightGradients[bucket];
      if(!facing){
        const angle=bucket*TAU/72,gx=Math.cos(angle)*44,gy=Math.sin(angle)*44;
        facing=c.createLinearGradient(48-gx,48-gy,48+gx,48+gy);
        facing.addColorStop(0,'rgba(255,255,255,.1)');
        facing.addColorStop(.52,'rgba(255,255,255,.44)');
        facing.addColorStop(1,'rgba(255,255,255,1)');
        rockLightGradients[bucket]=facing;
      }
      c.fillStyle=facing;c.fillRect(0,0,96,96);
      c.globalCompositeOperation='source-over';
    }
    ctx.drawImage(rockLightSurface,-size,-size,size*2,size*2);
  }
  function rockOptics(size,depth,dx,dy,dt,aspect=1,angle=0){
    if(reduced.matches)return{blur:0,trailX:0,trailY:0,trailLength:0};
    // Focus stays on the vent. Near-lens rocks acquire a larger circle of confusion as they approach.
    const near=C((4.7-depth)/4.25),far=C((depth-7.6)/3.2);
    const blur=Math.min(6.5,near**2*(.6+size*.045)+far**2*1.1);
    const movement=Math.hypot(dx,dy);
    // A fixed virtual shutter keeps the exposure streak independent of animation frame rate.
    const trailLength=dt>0?Math.min(movement/(dt*48),size*1.08,32,Math.min(w,h)*.065):0;
    if(movement<.001||trailLength<.85+(1-renderQuality)*1.1)return{blur,trailX:0,trailY:0,trailLength:0};
    // Convert the screen velocity to the object's rotated and scaled drawing coordinates.
    const c=Math.cos(angle),s=Math.sin(angle),ratio=trailLength/movement;
    return{blur,trailX:(dx*c+dy*s)*ratio/aspect,trailY:(dy*c-dx*s)*ratio*aspect,trailLength};
  }
  function groundOpticalDepth(y){return 6.5-4.7*C((y-.62)/.5);}
  function drawRockTrail(frame,size,heat,opacity,material,optics){
    if(optics.trailLength===0)return;
    const strength=C(optics.trailLength/Math.max(2.5,size*.46),.12,1);
    const samples=optics.trailLength>3.5&&(renderQuality>=.9||size>15||optics.trailLength>9)?2:1;
    const softness=Math.max(.45,optics.blur);
    ctx.filter=renderQuality<.9&&size<6&&softness<=.5?material:`${material} blur(${softness.toFixed(1)}px)`;
    for(let sample=samples;sample>=1;sample--){
      const amount=sample/(samples+1),x=-size-optics.trailX*amount,y=-size-optics.trailY*amount;
      ctx.globalAlpha=opacity*strength*(samples===1?(optics.trailLength>3.5?.37:.3):sample===2?.17:.3);
      if(frame.image)drawAtlasCell(ctx,frame.image,frame,frame.size,x,y,size*2);
      else ctx.drawImage(frame,x,y,size*2,size*2);
    }
    if(frame.emissive&&heat>.16&&(opacity*strength*heat*.22)>.004){
      ctx.globalCompositeOperation='screen';ctx.filter=`blur(${(softness+.5).toFixed(1)}px)`;
      ctx.globalAlpha=opacity*strength*heat*.22;
      drawAtlasCell(ctx,frame.emissive,frame,frame.emissiveSize,-size-optics.trailX*.45,-size-optics.trailY*.45,size*2);
      ctx.globalCompositeOperation='source-over';
    }
    ctx.filter='none';
  }
  function drawRockFrame(frame,size,r,heat,light,opacity,optics,trailFrame=frame){
    if(!frame||opacity<=.004)return;
    const visibility=rockVisibility(r);
    const hasLightMaps=!!(frame.image&&(frame.light||frame.emissive));
    const material=rockMaterial(r,heat,light.intensity,hasLightMaps,visibility);
    const focus=optics.blur>=.4?`blur(${optics.blur.toFixed(1)}px)`:'none';
    drawRockTrail(trailFrame,size,heat,opacity,material,optics);
    const coreOpacity=opacity*(1-.12*C(optics.trailLength/Math.max(1,size*.8)));
    ctx.globalAlpha=coreOpacity;
    ctx.filter=focus==='none'?material:`${material} ${focus}`;
    if(frame.image){
      drawRockLayer(frame.image,frame,size);
    }else{
      ctx.drawImage(frame,-size,-size,size*2,size*2);
    }
    ctx.filter=focus;
    if(!hasLightMaps){ctx.filter='none';return;}
    ctx.globalCompositeOperation='screen';
    const lightAlpha=coreOpacity*light.intensity*(.55+.18*visibility);
    if(frame.light&&light.intensity>.02&&lightAlpha>.004){
      ctx.globalAlpha=lightAlpha;
      drawDirectionalRockLight(frame,size,light);
    }
    const emissiveAlpha=coreOpacity*heat**1.2*(.7+.3*visibility);
    if(frame.emissive&&heat>.025&&emissiveAlpha>.004){
      // A tiny halo on close hot bombs is followed by the sharply defined glowing fissures.
      if(size>22+(1-renderQuality)*20&&heat>.5){
        ctx.globalAlpha=coreOpacity*heat**2*.26*visibility;
        ctx.filter=`blur(${Math.hypot(optics.blur,Math.min(2.8,size*.045)).toFixed(1)}px)`;
        drawRockLayer(frame.emissive,frame,size,frame.emissiveSize);
        ctx.filter=focus;
      }
      ctx.globalAlpha=emissiveAlpha;
      drawRockLayer(frame.emissive,frame,size,frame.emissiveSize);
    }
    ctx.globalCompositeOperation='source-over';ctx.filter='none';
  }
  function drawGroundImpacts(dt){
    landedRocks=landedRocks.filter(p=>p.age<p.life);
    for(const p of landedRocks){const previousX=p.x*w,previousY=p.y*h-p.size*.65;p.age+=dt;const previousDepth=p.depth;p.depth=Math.max(1.35,p.depth-p.forward*dt);const advance=(1/p.depth-1/previousDepth)*.65;p.ground+=advance;p.y+=advance;p.size=p.baseSize*3/p.depth;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=480/h*dt;const resistance=p.friction*(1+.16*Math.sin(p.age*2.1+p.seed));p.vx*=Math.exp(-dt*resistance);p.forward*=Math.exp(-dt*resistance);p.roll+=((Math.hypot(p.vx*w,advance*h/Math.max(.001,dt))/Math.max(8,p.size))*.85+p.spin)*dt;p.spin*=Math.exp(-dt*.8);
      const surfaceHeat=rockHeat(p,p.age+p.flightAge);
      p.smokePuffs=p.smokePuffs.filter(q=>q.age<q.life);p.smokeClock+=dt;const motion=C(Math.abs(p.vx*w)/85),heat=Math.exp(-p.age/45)*p.smokeStrength*(.8+.2*Math.sin(p.age*1.3+p.smokePhase))*groundFade(p);
      if(dt>0&&p.smokeClock>=p.smokeInterval&&(motion>.04||heat>0)&&p.smokePuffs.length<particleBudget(24)&&groundSmoke.length<particleBudget(800)&&inView(p.x*w,p.y*h,p.size*2+140)){
        p.smokeClock%=p.smokeInterval;p.smokeInterval=R(.18,.26)/(.55+.45*renderQuality);
        const puff={x:p.x+R(-.18,.18)*p.size/w,y:p.y-p.size*R(.85,1.1)/h,vx:(-p.vx*w*R(.1,.25)+R(-12,12))/w,vy:-R(28,48)/h,age:0,life:R(2.4,4.2),size:p.size*R(.55,.85),growth:R(26,52),stretch:R(.9,1.5),tone:Math.random()<.65?1:2,rotation:R(-.3,.3),alpha:R(.32,.48)*Math.max(motion,heat),rising:true,localHeat:surfaceHeat};
        p.smokePuffs.push(puff);groundSmoke.push(puff);
      }
      if(p.y>=p.ground&&p.vy>0){p.y=p.ground;p.bounce++;p.vy=p.bounce<2?-p.vy*.2:0;}
      const frames=assets.meshes?.[p.tile];if(!frames)continue;
      const size=p.size,fade=groundFade(p);if(fade<.003||!inView(p.x*w,p.y*h-size*.65,size*2.3+32))continue;
      const light=lavaLightAt(p.x*w,p.y*h-size*.65);
      ctx.save();ctx.translate(p.x*w,p.y*h);drawResidualGlow(p,size,fade,surfaceHeat);
      ctx.globalAlpha=fade*.7;ctx.fillStyle='#050403';ctx.beginPath();ctx.ellipse(size*.12,0,size*1.05,size*.22,0,0,TAU);ctx.fill();
      ctx.translate(0,-size*.65);ctx.scale(p.aspect,1/p.aspect);
      const index=Math.floor((((p.roll+p.angle*.25)/TAU)%1+1)%1*frames.length);
      const optics=rockOptics(size,groundOpticalDepth(p.y),p.x*w-previousX,p.y*h-size*.65-previousY,dt,p.aspect);
      drawRockFrame(frames[index],size,p,surfaceHeat,light,fade*(.85+.15*rockVisibility(p)),optics);
      ctx.restore();
    }

    groundChips=groundChips.filter(p=>p.age<p.life);
    for(const p of groundChips){
      const previousX=p.x*w,previousY=p.y*h;
      p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=480/h*dt;p.vx*=Math.exp(-dt*1.3);p.angle+=p.spin*dt;
      if(p.y>=p.ground&&p.vy>0){p.y=p.ground;p.bounce++;p.vy=p.bounce<3?-p.vy*p.rebound:0;p.vx*=.55;p.spin*=.45;}
      const frames=assets.meshes?.[p.tile];if(!frames)continue;
      const size=p.size*Math.min(1.5,scale),alpha=C((p.life-p.age)/.6);
      if(alpha<.003||!inView(p.x*w,p.y*h-size*.5,size*2+32))continue;
      const light=lavaLightAt(p.x*w,p.y*h-size*.5);
      const optics=rockOptics(size,groundOpticalDepth(p.y),p.x*w-previousX,p.y*h-previousY,dt,1,p.angle);
      const trailFrame=frames[Math.floor(Math.max(0,p.age-1/48)*18)%frames.length];
      ctx.save();ctx.translate(p.x*w,p.y*h-size*.5);ctx.rotate(p.angle);
      drawRockFrame(frames[Math.floor(p.age*18)%frames.length],size,p,rockHeat(p,p.age),light,alpha,optics,trailFrame);
      ctx.restore();
    }
    impactDust=impactDust.filter(p=>p.age<p.life);
    groundSmoke=groundSmoke.filter(p=>p.age<p.life);
    for(const p of [...impactDust,...groundSmoke]){
      p.age+=dt;p.vx+=(smokeWind*600/w*(p.windResponse??1)-p.vx)*Math.min(1,dt*(p.drag??.5));p.x+=p.vx*dt;p.y+=p.vy*dt;
      if(p.rising)p.vy+=(-32/h-p.vy)*Math.min(1,dt*.5);else{p.vy+=18/h*dt;if(p.y>=p.ground){p.y=p.ground;p.vy=0;}}
      const u=C(p.age/p.life),size=(p.size+p.growth*(1-Math.exp(-u*2)))*Math.min(1.5,scale),texture=assets.smokeKinds?.[p.rising?1:2]?.[p.tone];
      const alpha=p.alpha*C(p.age*15)*(1-u)**1.4;
      if(!texture||alpha<.003||!inView(p.x*w,p.y*h-size*.12,size*.72*p.stretch))continue;
      const light=lavaLightAt(p.x*w,p.y*h-size*.12,false);
      const warmth=C((p.localHeat??0)*(1-u)*.62+light*.55);
      ctx.save();ctx.translate(p.x*w,p.y*h-size*.12);ctx.rotate(p.rotation);ctx.scale(p.stretch,p.rising?1:.55);
      paintSmoke(texture,-size/2,-size/2,size,alpha,warmth);
      ctx.restore();
    }
  }
  function drawRocks(dt,mx,my){rocks=rocks.filter(r=>r.age<r.life&&r.z>.45).sort((a,b)=>b.z-a.z);const pending=[];
    for(const r of rocks){const old={x:r.x,y:r.y,z:r.z,ox:r.ox,oy:r.oy,roll:r.roll,angle:r.angle};r.age+=dt;r.x+=r.vx*dt;r.y+=r.vy*dt;r.vy+=r.gravity*dt;r.z-=r.vz*dt;r.vx*=Math.exp(-r.drag*dt);r.angle+=r.spin*dt;r.roll+=r.rollSpeed*(1+r.wobble*Math.sin(r.age*1.7+r.tile))*dt;r.smokeClock+=dt;
      if(dt>0&&(r.near||r.fragment)&&r.vy>0){
        const before=project(old,mx,my),after=project(r,mx,my),radius=r.size*after.zoom*scale*.65,ground=r.ground*h;
        if(before.y+r.size*before.zoom*scale*.65<ground&&after.y+radius>=ground){
          const fraction=C((ground-before.y-r.size*before.zoom*scale*.65)/Math.max(.001,after.y+radius-before.y-r.size*before.zoom*scale*.65));
          const x=before.x+(after.x-before.x)*fraction;
          if(x>0&&x<w){impactRock(r,x,ground,Math.max(1,(after.y-before.y)/dt),Math.min(Math.min(w,h)*.35,r.size*(before.zoom+(after.zoom-before.zoom)*fraction)*scale*(r.near?1+Math.max(0,2-r.z)*.22:1)));continue;}
        }
      }
      if(dt>0&&!r.fragment&&r.age>=r.breakAt&&r.z>1){const hit=project(r,mx,my);if(hit.x>0&&hit.x<w&&hit.y>0&&hit.y<h&&rocks.length+pending.length<particleBudget(152)){pending.push(...shatterRock(r));continue;}}
      if(r.near&&dt>0){r.tailClock+=dt;if(r.tailClock>=r.tailInterval){r.tail.unshift({ox:r.ox,oy:r.oy,x:old.x,y:old.y,z:old.z,born:time,...tailVariation(),size:r.size*R(2.5,3.7)});r.tailClock%=r.tailInterval;r.tailInterval=R(.027,.065)/(.7+.3*renderQuality);}r.tail=r.tail.filter(p=>time-p.born<p.life).slice(0,particleBudget(48));}

      if(!r.near&&r.smokeClock>=r.smokeInterval&&dt>0){const count=Math.min(3,Math.max(1,Math.ceil(Math.hypot(r.x-old.x,r.y-old.y)/5)));for(let j=0;j<count&&trails.length<particleBudget(550);j++){const u=(j+1)/count;trails.push({ox:r.ox,oy:r.oy,x:old.x+(r.x-old.x)*u,y:old.y+(r.y-old.y)*u,z:old.z+(r.z-old.z)*u,age:0,...tailVariation(),size:r.size*R(1.7,3.2)});}r.smokeClock%=r.smokeInterval;r.smokeInterval=R(.025,.06)/(.55+.45*renderQuality);}
      if(r.near){for(let j=r.tail.length-1;j>=0;j--){const p=r.tail[j],age=time-p.born;advectTail(p,dt,age);drawTailPuff(p,age,p.size,mx,my,C(r.age*4)*1.2);}}
      const at=project(r,mx,my),size=Math.min(Math.min(w,h)*.35,r.size*at.zoom*scale*(r.near?1+Math.max(0,2-r.z)*.22:1));const frames=assets.meshes?.[r.tile];if(!frames||at.x<-size*2||at.x>w+size*2||at.y<-size*2||at.y>h+size*2)continue;
      const step=(((r.roll+r.angle*.25)/TAU)%1+1)%1*frames.length,index=Math.floor(step);
      const heat=rockHeat(r,r.age),light=lavaLightAt(at.x,at.y);
      const opacity=C(r.age*5)*C((r.life-r.age)*2)*C((r.z-.45)/.13)*(.85+.15*rockVisibility(r))*terrainVisibilityAt(at.x,at.y,r.z,size,r.oy);
      if(opacity<=.005)continue;
      const before=project(old,mx,my),optics=rockOptics(size,r.z,at.x-before.x,at.y-before.y,dt,r.aspect);
      const turn=dt>0?((r.roll-old.roll)+(r.angle-old.angle)*.25)/(dt*48*TAU):0;
      const trailIndex=Math.floor(((step/frames.length-turn)%1+1)%1*frames.length);
      ctx.save();ctx.translate(at.x,at.y);ctx.scale(r.aspect,1/r.aspect);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      drawRockFrame(frames[index],size,r,heat,light,opacity,optics,frames[trailIndex]);
      ctx.restore();
    }
    rocks.push(...pending);
  }
  function drawAsh(dt,mx){
    const wind=Math.sin(time*.31)*23+Math.sin(time*.77)*12,groundFields=[];
    for(const wave of shockwaves){const age=time-wave.born;if(wave.ground&&age>=0&&age<=1.4){const o=point(wave.x,wave.y);groundFields.push({x:o.x,y:o.y,radius:age*wave.speed*scale,strength:wave.strength*Math.exp(-age*2)});}}
    const groundBand=45*scale,groundProximity=Math.max(20,65*scale);
    for(let i=0;i<ash.length;i++){const a=ash[i],eddy=(noise(a.x*.003+time*.13,a.y*.004+a.seed)-.5)*105;const pressure=shockForce(a.x,a.y);a.vx+=pressure.x*140*dt;a.y+=pressure.y*38*dt;
      if(a.y>h*.65){for(const field of groundFields){const dx=a.x-field.x,dy=(a.y-field.y)*3.5,d=Math.sqrt(dx*dx+dy*dy),falloff=(d-field.radius)/groundBand;if(Math.abs(falloff)>3.5)continue;const kick=Math.exp(-falloff*falloff)*field.strength;const proximity=Math.exp(-Math.abs(a.y-field.y)/groundProximity);a.vx+=(dx/Math.max(1,d)*180+smokeWind*90)*kick*proximity*dt;a.y-=38*kick*proximity*dt;}}

      a.vx+=(wind+eddy+mx*1.5-a.vx)*Math.min(1,dt*1.7);
      const velocityX=a.vx*a.depth,velocityY=(a.fall+Math.sin(time*1.2+a.seed)*14)*a.depth;
      a.x+=velocityX*dt;a.y+=velocityY*dt;a.phase+=a.tumble*dt;
      if(a.y>h+30){ash[i]=makeAsh();continue;}if(a.x<-60)a.x=w+50;if(a.x>w+60)a.x=-50;
      let x=a.x,y=a.y;
      if(pointer.active){const dx=x-pointer.x,dy=y-pointer.y,d=Math.hypot(dx,dy);if(d<100){const push=(1-d/100)*18*a.depth;x+=dx/Math.max(1,d)*push;y+=dy/Math.max(1,d)*push;}}
      const size=a.size*a.depth;if(!inView(x,y,Math.max(6,size*4)))continue;
      const light=lavaLightAt(x,y,false)*(.35+.65*C(a.depth));
      const red=Math.round(C(a.shade+light*92,0,255)),green=Math.round(C(a.shade-2+light*38,0,255)),blue=Math.round(C(a.shade-4-light*15,0,255));
      if(a.depth>1.3&&assets.ashOptics){
        const tone=Math.min(2,Math.floor(C((a.shade-65)/79)*3));
        const sprite=assets.ashOptics[tone+(light>.24?3:0)];
        if(sprite){
          const defocus=1+(a.depth-1.3)*.46,exposure=dt>0?Math.min(size*2+4,Math.hypot(velocityX,velocityY)/42):0;
          const width=size*3.3*defocus+exposure*1.7,height=size*2.9*defocus;
          ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(velocityY,velocityX));
          ctx.globalAlpha=C(a.alpha*(.56+.22*light));
          ctx.drawImage(sprite,-width*.5-exposure*.32,-height*.5,width,height);ctx.restore();
          continue;
        }
      }
      ctx.save();ctx.translate(x,y);ctx.rotate(a.phase);ctx.scale(1,.25+.65*Math.abs(Math.sin(a.phase)));
      const airFade=a.depth<.62?.48+.43*C(a.depth/.62):.85;
      ctx.fillStyle=`rgba(${red},${green},${blue},${C(a.alpha*(airFade+.18*light))})`;
      ctx.beginPath();a.shape.forEach((v,j)=>{const angle=j/5*TAU,px=Math.cos(angle)*size*v,py=Math.sin(angle)*size*v;j?ctx.lineTo(px,py):ctx.moveTo(px,py);});ctx.closePath();ctx.fill();ctx.restore();
    }
  }
  function drawSparks(dt){
    sparks=sparks.filter(p=>p.age<p.life);ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(const p of sparks){
      const o=point(p.ox,p.oy);p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;
      const x=o.x+p.x*scale,y=o.y+p.y*scale,heat=C(1-p.age/p.life);
      if(heat<.005||!inView(x,y,18*scale+p.size))continue;
      const light=lavaLightAt(x,y,false);
      const visibility=terrainVisibilityAt(x,y,6.5,p.size,p.oy),alpha=heat*(.5+.2*light)*visibility;
      if(alpha<.005)continue;
      const vx=p.vx*scale,vy=p.vy*scale,speed=Math.hypot(vx,vy)||1;
      const length=dt>0?Math.min(18*scale,speed/44):0;
      const tailX=x-vx/speed*length,tailY=y-vy/speed*length;
      ctx.lineWidth=Math.max(.35,p.size*scale*.85);
      ctx.strokeStyle=`rgba(255,${Math.round(72+72*heat)},${Math.round(14+26*heat)},${alpha*.42})`;
      ctx.beginPath();ctx.moveTo(tailX,tailY);ctx.lineTo(x,y);ctx.stroke();
      ctx.lineWidth=Math.max(.3,p.size*scale*.58);
      ctx.strokeStyle=`rgba(255,${Math.round(100+85*heat+35*light)},${Math.round(22+55*heat)},${alpha})`;
      ctx.beginPath();ctx.moveTo(x+(tailX-x)*.42,y+(tailY-y)*.42);ctx.lineTo(x+.01,y);ctx.stroke();
    }
    ctx.restore();
  }
  // Refract the playing frame only inside soft-edged, rising thermal plumes.
  const heatFrame=document.createElement('canvas');heatFrame.width=960;heatFrame.height=540;
  const heatFrameContext=heatFrame.getContext('2d');
  let heatFrameSource=null,heatFrameSerial=0,heatFrameAt=-Infinity,heatVideoTime=-1,heatMediaTime=-1,heatVideoSrc='',heatFramePending=false;
  const heatZones=[
    {x:.497,y:.33,rx:.115,ry:.16,width:256,height:200,rate:.88,strength:1.28,opacity:.76},
    {x:.61,y:.535,rx:.17,ry:.085,width:256,height:80,rate:.72,strength:1.05,opacity:.65},
    {x:.33,y:.50,rx:.13,ry:.075,width:224,height:80,rate:.78,strength:.84,opacity:.62},
    {x:.73,y:.625,rx:.155,ry:.055,width:240,height:52,rate:.62,strength:.62,opacity:.48}
  ].map(zone=>{
    const surface=document.createElement('canvas');surface.width=zone.width;surface.height=zone.height;
    const mask=document.createElement('canvas');mask.width=zone.width;mask.height=zone.height;
    const m=mask.getContext('2d');m.save();m.scale(zone.width/2,zone.height/2);
    const fade=m.createRadialGradient(1,1,.06,1,1,1);
    fade.addColorStop(0,'rgba(255,255,255,.94)');fade.addColorStop(.42,'rgba(255,255,255,.75)');fade.addColorStop(1,'rgba(255,255,255,0)');
    m.fillStyle=fade;m.fillRect(0,0,2,2);m.restore();
    return{...zone,surface,mask,ctx:surface.getContext('2d'),seed:R(0,100),frameSerial:-1,warpedAt:-Infinity};
  });
  function configureHeatFrame(){
    // Keep the original full-quality heat sampling on capable devices. Smaller
    // buffers are only used after the adaptive controller observes sustained load.
    const width=renderQuality>=.9?960:renderQuality>=.7?800:renderQuality>=.6?768:640;
    if(heatFrame.width===width)return;
    heatFrame.width=width;heatFrame.height=width*9/16;heatFrameSource=null;heatFrameAt=-Infinity;
  }
  function captureHeatFrame(source,now,mediaTime){
    if(!heatFrameContext)return;
    const video=source===backgroundVideo,videoSrc=video?(source.currentSrc||source.src):'';
    if(video&&heatFrameSource===source&&videoSrc===heatVideoSrc&&Number.isFinite(mediaTime)&&mediaTime===heatMediaTime)return;
    heatFrameAt=now;
    try{
      if(video&&typeof drawSceneVideo==='function')drawSceneVideo(heatFrameContext,heatFrame.width,heatFrame.height);
      else heatFrameContext.drawImage(source,0,0,heatFrame.width,heatFrame.height);
      heatFrameSource=source;heatFrameSerial++;
      if(video){heatVideoTime=backgroundVideo.currentTime;heatMediaTime=Number.isFinite(mediaTime)?mediaTime:-1;heatVideoSrc=videoSrc;}
    }catch{heatFrameSource=null;}
  }
  function currentHeatFrame(now){
    configureHeatFrame();
    if(!videoActive){
      if(!assets.background)return false;
      if(heatFrameSource!==assets.background)captureHeatFrame(assets.background,now);
      return heatFrameSource===assets.background;
    }
    if(!backgroundVideo||backgroundVideo.readyState<2||!backgroundVideo.videoWidth)return false;
    const videoTime=backgroundVideo.currentTime,videoSrc=backgroundVideo.currentSrc||backgroundVideo.src;
    if(typeof backgroundVideo.requestVideoFrameCallback==='function'){
      // Capture a presented video frame once, rather than uploading it for every warped strip.
      if(!heatFramePending){
        heatFramePending=true;
        backgroundVideo.requestVideoFrameCallback((frameNow,metadata)=>{
          heatFramePending=false;
          if(videoActive&&!document.hidden&&!reduced.matches&&backgroundVideo.readyState>=2)captureHeatFrame(backgroundVideo,frameNow,metadata?.mediaTime);
        });
      }
      // Also handle a first frame, a loop seam or a stalled frame callback.
      if(heatFrameSource!==backgroundVideo||videoSrc!==heatVideoSrc||videoTime<heatVideoTime||(videoTime!==heatVideoTime&&now-heatFrameAt>100))captureHeatFrame(backgroundVideo,now);
    }else if(heatFrameSource!==backgroundVideo||videoSrc!==heatVideoSrc||videoTime<heatVideoTime||(videoTime!==heatVideoTime&&now-heatFrameAt>=1000/30)){
      captureHeatFrame(backgroundVideo,now);
    }
    return heatFrameSource===backgroundVideo;
  }
  function warpHeatZone(z,now,stripStep){
    const c=z.ctx,iw=heatFrame.width,ih=heatFrame.height,sw=z.rx*2*iw,sh=z.ry*2*ih;
    const sx=(z.x-z.rx)*iw,sy=(z.y-z.ry)*ih,phase=time*z.rate;
    const center=point(z.x,z.y),light=lavaLightAt(center.x,center.y,false);
    const strength=z.strength*(.8+.45*activity+.52*pulse+.5*light);
    c.clearRect(0,0,z.width,z.height);c.globalCompositeOperation='source-over';
    for(let row=0;row<z.height;row+=stripStep){
      const band=Math.min(stripStep,z.height-row),y=(row+band*.5)/z.height;
      const turbulent=(noise(z.seed+y*7,phase*.75)-.5)*1.25;
      const bend=Math.sin(y*22-phase*4.4+z.seed)*.72+Math.sin(y*43-phase*6.7+z.seed*.8)*.25+turbulent;
      const dx=(bend+smokeWind*8)*strength*2.1*iw/960,dy=Math.sin(y*19-phase*3.7+z.seed)*strength*.75*ih/540;
      const stretch=1+.004*Math.sin(y*19-phase*3.1+z.seed);
      const sourceWidth=sw*stretch,sourceHeight=sh*band/z.height;
      c.drawImage(heatFrame,C(sx+(sw-sourceWidth)/2+dx,0,iw-sourceWidth),C(sy+row*sh/z.height+dy,0,ih-sourceHeight),sourceWidth,sourceHeight,0,row,z.width,band);
    }
    c.globalCompositeOperation='destination-in';c.drawImage(z.mask,0,0);c.globalCompositeOperation='source-over';
    z.frameSerial=heatFrameSerial;z.warpedAt=now;
  }
  function drawHeatHaze(now){
    if(reduced.matches||document.hidden||!currentHeatFrame(now))return;
    const stripStep=renderQuality>=.9?4:renderQuality>=.7?5:renderQuality>=.6?6:8;
    // A new presented frame always refreshes the distortion to keep foreground
    // and underlying video aligned. Only the in-between updates are throttled.
    const delay=1000/(renderQuality>=.9?(videoActive?24:30):renderQuality>=.7?24:renderQuality>=.6?20:16);
    ctx.save();
    for(const z of heatZones){
      const at=point(z.x-z.rx,z.y-z.ry),width=z.rx*3200*scale,height=z.ry*1800*scale;
      if(at.x+width<0||at.x>w||at.y+height<0||at.y>h)continue;
      if(z.frameSerial!==heatFrameSerial||now-z.warpedAt>=delay)warpHeatZone(z,now,stripStep);
      ctx.globalAlpha=videoActive?z.opacity:Math.min(1,z.opacity+.13);
      ctx.drawImage(z.surface,at.x,at.y,width,height);
    }
    ctx.restore();
  }
  function setVideoActive(active,seedFallback=true){
    if(active===videoActive)return;
    videoActive=active;
    scene.classList.toggle('video-active',active);
    if(active){
      smoke=[];
    }else{
      landscape.style.transform='';
      if(ready&&seedFallback)for(let i=0;i<80;i++)emitSmoke(R(.2,6),i%3);
    }
  }
  function syncBackgroundVideo(){
    if(!backgroundVideo||!backgroundVideo.dataset.src)return;
    if(reduced.matches||document.hidden){
      videoPlayRequest++;
      backgroundVideo.pause();
      setVideoActive(false,false);
      return;
    }
    const desktopSource=backgroundVideo.dataset.src,mobileSource=backgroundVideo.dataset.mobileSrc;
    const preferred=portraitVideo.matches&&mobileSource?mobileSource:desktopSource;
    const source=[preferred,desktopSource].find(url=>url&&!unavailableVideoSources.has(url));
    scene.classList.toggle('video-unavailable',!source);
    if(!source){backgroundVideo.pause();setVideoActive(false);return;}
    if(source!==activeVideoSource){
      if(backgroundVideo.readyState>=1&&Number.isFinite(backgroundVideo.currentTime))pendingVideoPosition=backgroundVideo.currentTime;
      activeVideoSource=source;
      setVideoActive(false,false);
      lastLightVideoTime=-1;
      backgroundVideo.src=source;
    }
    const request=++videoPlayRequest;
    backgroundVideo.play().catch(()=>{
      if(request===videoPlayRequest&&backgroundVideo.paused)setVideoActive(false);
    });
  }
  function frame(now){
    raf=null;
    if(document.hidden)return;
    // On high-refresh displays retain a film-like maximum of about 60 rendered frames per second.
    if(!reduced.matches&&now+2<nextRenderAt){raf=requestAnimationFrame(frame);return;}
    nextRenderAt=Math.max(nextRenderAt+frameInterval,now+frameInterval*.75);
    const elapsed=Math.max(0,now-last);
    observeQuality(now,elapsed,lastRenderWork);
    const renderStart=performance.now();
    const dt=reduced.matches?0:Math.min(.035,elapsed/1000);last=now;time+=dt;updateEruption(dt);
    if(dt>0){
      for(const vent of rockVents)if(time>=vent.next)erupt(vent);
      if(!videoActive)for(let v=0;v<smokeVents.length;v++){const vent=smokeVents[v];vent.clock+=dt;while(vent.clock>=vent.interval){vent.clock-=vent.interval;emitSmoke(0,v);vent.interval=R(.16,.31)/Math.max(.65,activity);}}
    }
    pulse*=Math.exp(-dt*2.7);updateLavaLight(dt);prepareShockFields();
    const mx=pointer.active?(pointer.x/w-.5)*7:0,my=pointer.active?(pointer.y/h-.5)*5:0,sx=mx+delayedShake(0)*1.8,sy=my+delayedShake(1)*1.8;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();ctx.translate(sx,sy);
    updateWind(dt);
    if(videoActive){
      // The video uses the same 5.5% cover overscan and camera motion as point().
      landscape.style.transform=`translate3d(${sx}px,${sy}px,0)`;
    }else{
      if(assets.background)ctx.drawImage(assets.background,left,top,1600*scale,900*scale);
    }
    drawHeatHaze(now);
    drawTerrainBounce();drawLavaScatter();
    if(!videoActive)drawSmoke(dt);
    drawSparks(dt);drawTrails(dt,mx,my);drawGroundSurface(dt);drawRocks(dt,mx,my);drawDetachedTails(dt,mx,my);drawGroundImpacts(dt);ctx.restore();drawAsh(dt,mx);
    lastRenderWork=performance.now()-renderStart;
    if(!reduced.matches&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function restart(){if(raf!==null)cancelAnimationFrame(raf);raf=null;last=performance.now();nextRenderAt=last;lastRenderWork=0;resetQualitySamples();if(ready&&!document.hidden)frame(last);}
  function resize(){
    const b=scene.getBoundingClientRect(),oldW=w,oldH=h;
    w=Math.max(1,b.width);h=Math.max(1,b.height);
    scale=Math.max(w/1600,h/900)*1.055;left=(w-1600*scale)/2;top=(h-900*scale)/2;
    if(w!==oldW||h!==oldH)for(const p of ash){p.x*=w/oldW;p.y*=h/oldH;}
    resizeCanvas();resizeAsh();restart();
  }
  function load(name,url,fallbackUrl){
    return new Promise(resolve=>{
      const image=new Image();
      image.onload=()=>{assets[name]=image;resolve();};
      image.onerror=()=>{
        if(fallbackUrl){image.src=fallbackUrl;fallbackUrl=null;return;}
        console.warn('Volcano asset unavailable:',url);resolve();
      };
      image.src=url;
    });
  }
  scene.addEventListener('pointermove',e=>{const b=scene.getBoundingClientRect();pointer.x=e.clientX-b.left;pointer.y=e.clientY-b.top;pointer.active=true;});for(const event of ['pointerleave','pointercancel'])scene.addEventListener(event,()=>pointer.active=false);scene.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')pointer.active=false;});
  if(backgroundVideo){
    backgroundVideo.muted=true;
    backgroundVideo.addEventListener('playing',()=>{
      if(reduced.matches||document.hidden){backgroundVideo.pause();setVideoActive(false,false);return;}
      setVideoActive(!backgroundVideo.paused&&backgroundVideo.readyState>=2);
    });
    backgroundVideo.addEventListener('loadedmetadata',()=>{
      if(pendingVideoPosition>0&&Number.isFinite(backgroundVideo.duration)&&backgroundVideo.duration>0){
        backgroundVideo.currentTime=pendingVideoPosition%backgroundVideo.duration;
      }
      pendingVideoPosition=0;
    });
    for(const event of ['pause','ended'])backgroundVideo.addEventListener(event,()=>{if(backgroundVideo.paused||backgroundVideo.ended)setVideoActive(false);});
    backgroundVideo.addEventListener('error',()=>{
      if(activeVideoSource)unavailableVideoSources.add(activeVideoSource);
      setVideoActive(false);
      // A missing portrait rendition never prevents the original full-quality video from playing.
      syncBackgroundVideo();
    });
    portraitVideo.addEventListener('change',syncBackgroundVideo);
    scene.addEventListener('pointerdown',()=>{if(backgroundVideo.paused)syncBackgroundVideo();},{passive:true});
    syncBackgroundVideo();
  }
  function syncMotion(){syncBackgroundVideo();restart();}
  document.addEventListener('visibilitychange',syncMotion);reduced.addEventListener('change',syncMotion);
  Promise.all([load('background','./assets/owmoosa-volcano-poster.webp','./owmoosa-volcano-background.png'),window.buildVolcanicRockFrames(),load('smoke','./assets/owmoosa-volcano-smoke.webp','./owmoosa-volcano-smoke.png')]).then(([,meshes])=>{assets.meshes=meshes;prepareSmokeKinds();prepareAshOptics();prepareTerrainBounce();for(let i=0;i<80;i++)emitSmoke(R(.2,6),i%3);ready=true;new ResizeObserver(resize).observe(scene);resize();});
})();
