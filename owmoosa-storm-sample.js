(() => {
  const frame=document.querySelector('#frame'),canvas=document.querySelector('#galaxy-stars');
  if(!frame||!canvas)return;
  const depthAtmosphere=frame.dataset.atmosphere==='depth';
  const ctx=canvas.getContext('2d');if(!ctx)return;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const rand=(a,b)=>a+Math.random()*(b-a);
  let w=0,h=0,rain=[],clouds=[],bolts=[],spray=[],nextStrike=0,last=0,raf=null,wind=0,gustUntil=0,nextGust=0,gustTarget=0,squall=1,squallTarget=1,nextSquall=0,mist=[],ripples=[],puddles=[],groundTexture=null,gustFronts=[];
  // A moving storm cell controls the sky, local rainfall, wind and electrical
  // activity. Its ground water and visibility respond more slowly to the rain.
  const stormPhases={
    approach:{duration:[7,14],rain:[.80,1.02],charge:[.46,.72],distance:[.56,.79],wind:[48,84],cloud:[.65,.83],moisture:[.48,.65],position:[.16,.29]},
    build:{duration:[8,16],rain:[1.16,1.43],charge:[.80,1.09],distance:[.24,.47],wind:[77,120],cloud:[.82,.98],moisture:[.69,.84],position:[.37,.59]},
    peak:{duration:[11,23],rain:[1.43,1.68],charge:[1.10,1.35],distance:[.13,.33],wind:[105,148],cloud:[.92,1],moisture:[.87,1],position:[.64,.83]},
    runoff:{duration:[7,15],rain:[1.16,1.48],charge:[.69,1.04],distance:[.31,.56],wind:[70,108],cloud:[.78,.94],moisture:[.82,.99],position:[.85,1.03]},
    recede:{duration:[7,14],rain:[.78,1.02],charge:[.38,.64],distance:[.57,.81],wind:[36,70],cloud:[.59,.78],moisture:[.60,.82],position:[1.05,1.27]},
    lull:{duration:[5,12],rain:[.53,.72],charge:[.25,.43],distance:[.76,.91],wind:[12,34],cloud:[.41,.61],moisture:[.36,.59],position:[1.18,1.32]}
  };
  let stormStage='approach';
  const stormWeather={rain:.92,charge:.59,distance:.65,wind:0,cloud:.72,moisture:.56,center:.16,direction:1,wetness:.68};
  const stormCycle={age:0,duration:0,index:0,direction:Math.random()<.5?-1:1,from:null,to:null,cycle:0,surges:0,phase:rand(0,Math.PI*2)};
  function beginStormStage(stage){
    const first=!stormCycle.to;
    if(stage==='approach'&&!first){
      stormCycle.cycle++;
      // The old cell has moved beyond the horizon. The next weather front
      // enters from that side, reversing the large-scale movement smoothly.
      stormCycle.direction*=-1;
      stormCycle.surges=0;
      stormCycle.phase=rand(0,Math.PI*2);
    }
    const profile=stormPhases[stage];
    stormStage=stage;stormCycle.index++;
    stormCycle.age=0;stormCycle.duration=rand(...profile.duration);
    stormCycle.from={...stormWeather};
    const progress=rand(...profile.position);
    stormCycle.to={rain:rand(...profile.rain),charge:rand(...profile.charge),distance:rand(...profile.distance),
      wind:rand(...profile.wind)*stormCycle.direction,cloud:rand(...profile.cloud),moisture:rand(...profile.moisture),
      center:stormCycle.direction>0?progress:1-progress};
    stormWeather.direction=stormCycle.direction;
    if(first){
      // Start with an already visible shower and an approaching cell.
      stormWeather.center=stormCycle.direction>0?.02:.98;
      stormWeather.wind=stormCycle.direction*26;
      stormCycle.from={...stormWeather};
    }
  }
  function nextStormStage(){
    switch(stormStage){
      case 'approach': return 'build';
      case 'build': return 'peak';
      case 'peak':
        if(stormCycle.surges<2&&Math.random()<.32){stormCycle.surges++;return 'build';}
        return Math.random()<.87?'runoff':'recede';
      case 'runoff':
        if(stormCycle.surges<2&&Math.random()<.24){stormCycle.surges++;return 'peak';}
        return 'recede';
      case 'recede': return Math.random()<.17?'approach':'lull';
      default: return 'approach';
    }
  }
  function updateStormWeather(dt){
    if(!depthAtmosphere||reduced.matches)return;
    if(!stormCycle.to)beginStormStage('approach');
    stormCycle.age+=Math.max(0,dt);
    while(stormCycle.age>=stormCycle.duration){
      const rest=stormCycle.age-stormCycle.duration;
      Object.assign(stormWeather,stormCycle.to);
      beginStormStage(nextStormStage());stormCycle.age=rest;
    }
    const u=stormCycle.age/stormCycle.duration,blend=smooth(u);
    for(const key of Object.keys(stormCycle.to)){
      stormWeather[key]=stormCycle.from[key]+(stormCycle.to[key]-stormCycle.from[key])*blend;
    }
    // Brief local variations ride on the larger storm phase; grain and branch
    // randomization cannot reset the overall weather to a new value each frame.
    const oscillation=Math.sin(u*Math.PI*2+stormCycle.phase)*Math.sin(u*Math.PI);
    stormWeather.rain=Math.max(.50,Math.min(1.70,stormWeather.rain+oscillation*.055));
    stormWeather.wind+=oscillation*8;
    const targetWet=Math.min(1,.22+stormWeather.rain*.53);
    stormWeather.wetness+=(targetWet-stormWeather.wetness)*(1-Math.exp(-dt*(targetWet>stormWeather.wetness?.16:.046)));
    squallTarget=stormWeather.rain;
  }
  function stormAt(x,y=0){
    if(!depthAtmosphere)return .6;
    const u=x/Math.max(1,w),v=y/Math.max(1,h);
    const center=stormWeather.center+(v-.3)*stormWeather.wind*.00043;
    const spread=.26+.10*stormWeather.cloud;
    const q=(u-center)/spread;
    return Math.exp(-q*q*.65);
  }
  function cloudVelocity(c){
    if(!depthAtmosphere)return c.speed+wind*.000055*c.response;
    // Interpolate with the moving weather even when the next storm arrives
    // from the opposite direction.
    const flow=Math.max(-1,Math.min(1,stormWeather.wind/85));
    return c.speed*flow+wind*.000055*c.response;
  }
  const mouse={x:0,y:0,active:false,vx:0,vy:0,spawn:0};
  const cloudMasks=[];
  // Cached multi-scale density fields keep cloud edges irregular without frame-by-frame noise.
  const cloudTextures=Array.from({length:6},()=>{
    const texture=document.createElement('canvas');texture.width=384;texture.height=192;
    const c=texture.getContext('2d'),pixels=c.createImageData(384,192),field=Array.from({length:4096},()=>Math.random());
    const noise=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);const at=(a,b)=>field[(a&63)+(b&63)*64];return(at(ix,iy)*(1-u)+at(ix+1,iy)*u)*(1-v)+(at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u)*v;};
    for(let y=0;y<192;y++)for(let x=0;x<384;x++){let n=0,weight=.55,freq=.016;for(let k=0;k<5;k++){n+=noise(x*freq,y*freq)*weight;freq*=2.07;weight*=.48;}const nx=(x-192)/192,ny=(y-96)/96,envelope=Math.max(0,1-nx*nx-ny*ny),density=Math.max(0,(n-.19)*1.75),shade=25+n*44-y*.06,i=(y*384+x)*4;pixels.data[i]=shade;pixels.data[i+1]=shade+4;pixels.data[i+2]=shade+8;pixels.data[i+3]=Math.min(220,255*density*Math.pow(envelope,.8));}
    cloudMasks.push(pixels.data);c.putImageData(pixels,0,0);return texture;
  });
  // Reuse the cloud silhouettes for illumination instead of whitening the whole sky.
  const litCloudTextures=depthAtmosphere?cloudTextures.map(texture=>{
    const lit=document.createElement('canvas');lit.width=texture.width;lit.height=texture.height;
    const c=lit.getContext('2d');c.drawImage(texture,0,0);c.globalCompositeOperation='source-in';
    c.fillStyle='#c9d9ed';c.fillRect(0,0,lit.width,lit.height);return lit;
  }):[];
  let photoSky=null;
  let photoBlend=0;
  // The Higgsfield plate contains only moving cloud. The unlit photograph
  // also supplies its horizon mask and remains available if playback fails.
  const movingSky=document.createElement('canvas'),skyCtx=movingSky.getContext('2d');
  const skyProbe=document.createElement('canvas');
  skyProbe.width=48;skyProbe.height=12;
  const probeCtx=skyProbe.getContext('2d',{willReadFrequently:true});
  const shelfDensity=new Float32Array(skyProbe.width).fill(.5);
  let skyVideo=null,skyFrame=-1,skyMix=0,probeTime=-1,skySampling=true;
  let skyView=null,reflectionTime=-Infinity;
  function syncCloudVideo(paused){
    if(!depthAtmosphere)return;
    if(paused||reduced.matches){
      skyVideo?.pause();
      if(reduced.matches)skyMix=0;
      return;
    }
    if(!skyVideo){
      skyVideo=document.createElement('video');
      skyVideo.muted=true;skyVideo.playsInline=true;skyVideo.loop=true;
      skyVideo.defaultPlaybackRate=.58;
      skyVideo.src='./assets/owmoosa-storm-sky.mp4';
    }
    if(skyVideo.paused&&!skyVideo.error)skyVideo.play().catch(()=>{ /* Static sky remains active. */ });
  }
  function updateCloudVideo(t,dt){
    const video=skyVideo;
    if(!video||video.paused||video.error||video.readyState<2||reduced.matches){
      skyMix=Math.max(0,skyMix-dt*.8);return;
    }
    skyMix=Math.min(1,skyMix+dt*.65);
    const frameNumber=Math.floor(video.currentTime*24);
    if(skyFrame===frameNumber)return;
    skyFrame=frameNumber;
    const sw=video.videoWidth,sh=video.videoHeight;
    if(movingSky.width!==sw||movingSky.height!==sh){movingSky.width=sw;movingSky.height=sh;}
    skyCtx.globalCompositeOperation='copy';
    skyCtx.drawImage(video,0,0,sw,sh);
    skyCtx.globalCompositeOperation='source-over';
    skyCtx.fillStyle='rgba(10,18,30,.09)';skyCtx.fillRect(0,0,sw,sh);
    // Keep the fine, high-resolution folds of the original cloud deck.
    skyCtx.globalCompositeOperation='overlay';skyCtx.globalAlpha=.56;
    skyCtx.drawImage(photoSky,0,0,sw,sh);
    skyCtx.globalAlpha=1;
    skyCtx.globalCompositeOperation='destination-in';
    skyCtx.drawImage(photoSky,0,0,sw,sh);
    // Read only the lower cloud deck, at 5 Hz. A small, smoothed density
    // profile links the moving shelf to the rain without reading the scene.
    if(!skySampling||t-probeTime<.2)return;
    probeTime=t;
    try{
      probeCtx.drawImage(video,0,sh*.42,sw,sh*.36,0,0,48,12);
      const data=probeCtx.getImageData(0,0,48,12).data;
      for(let x=0;x<48;x++){
        let light=0;
        for(let i=x*4+1;i<data.length;i+=48*4)light+=data[i];
        shelfDensity[x]+=(smooth((119-light/12)/78)-shelfDensity[x])*.24;
      }
      const speed=.34+.43*stormWeather.cloud+.035*Math.sin(t*.29);
      if(Math.abs(video.playbackRate-speed)>.025)video.playbackRate=speed;
    }catch{skySampling=false;}
  }
  function shelfAt(x){
    if(!skyView||!skyMix)return .5;
    const pos=Math.max(0,Math.min(46.999,(x-skyView.left)*48/skyView.width-.5));
    const i=Math.floor(pos),f=pos-i;
    return .5+skyMix*(shelfDensity[i]*(1-f)+shelfDensity[i+1]*f-.5);
  }

  function loadPhotoClouds(){
    if(!depthAtmosphere)return;
    const photo=new Image();
    photo.onload=()=>{
      const sky=document.createElement('canvas');
      sky.width=photo.naturalWidth;sky.height=photo.naturalHeight;
      const s=sky.getContext('2d');
      s.drawImage(photo,0,0);
      s.fillStyle='rgba(13,20,30,.19)';s.fillRect(0,0,sky.width,sky.height);
      s.globalCompositeOperation='destination-in';
      const fade=s.createLinearGradient(0,0,0,sky.height);
      fade.addColorStop(0,'#000');fade.addColorStop(.43,'#000');
      fade.addColorStop(.72,'rgba(0,0,0,.78)');fade.addColorStop(1,'rgba(0,0,0,0)');
      s.fillStyle=fade;s.fillRect(0,0,sky.width,sky.height);

      // Cut several soft cloud silhouettes out of the photograph. The opacity
      // map is shared by the renderer, rain emitter and cloud occlusion.
      const regions=[ [.02,.01,.57,.62], [.40,.02,.58,.60], [.12,.25,.59,.65],
        [.38,.30,.60,.66], [.01,.39,.53,.60], [.23,.03,.64,.58] ];
      const maskCanvas=document.createElement('canvas');maskCanvas.width=384;maskCanvas.height=192;
      const maskCtx=maskCanvas.getContext('2d');
      regions.forEach(([x,y,sw,sh],index)=>{
        const texture=cloudTextures[index];
        const oldMask=cloudMasks[index];
        maskCtx.clearRect(0,0,384,192);
        maskCtx.drawImage(photo,x*photo.naturalWidth,y*photo.naturalHeight,sw*photo.naturalWidth,sh*photo.naturalHeight,0,0,384,192);
        const mask=maskCtx.getImageData(0,0,384,192);
        for(let py=0;py<192;py++)for(let px=0;px<384;px++){
          const i=(py*384+px)*4;
          const nx=(px-192)/192,ny=(py-96)/96;
          const envelope=Math.max(0,1-nx*nx-ny*ny);
          const density=oldMask[i+3]/255;
          const luminance=(mask.data[i]+mask.data[i+1]+mask.data[i+2])/3;
          const wisps=smooth((luminance-25)/75);
          mask.data[i]=255;mask.data[i+1]=255;mask.data[i+2]=255;
          mask.data[i+3]=Math.round(255*Math.pow(envelope,.64)*(.25+.75*Math.min(1,density*2.2))*(.72+.28*wisps));
        }
        cloudMasks[index]=mask.data;
        maskCtx.putImageData(mask,0,0);
        texture.width=768;texture.height=384;
        const c=texture.getContext('2d');
        c.drawImage(photo,x*photo.naturalWidth,y*photo.naturalHeight,sw*photo.naturalWidth,sh*photo.naturalHeight,0,0,768,384);
        c.fillStyle='rgba(12,21,32,.15)';c.fillRect(0,0,768,384);
        c.globalCompositeOperation='destination-in';c.drawImage(maskCanvas,0,0,768,384);

        // Raised exposure keeps the internal photographed relief visible
        // during flashes instead of turning the cloud into a flat white patch.
        const lit=litCloudTextures[index];lit.width=768;lit.height=384;
        const l=lit.getContext('2d');
        l.filter='brightness(2.55) contrast(1.08)';l.drawImage(texture,0,0);
        l.filter='none';l.globalCompositeOperation='source-atop';
        l.fillStyle='rgba(181,205,244,.16)';l.fillRect(0,0,768,384);
      });
      photoSky=sky;
      if(reduced.matches&&!document.hidden)restart();
    };
    photo.src='./assets/owmoosa-storm-clouds.webp';
  }
  function drawPhotoSky(t,dt){
    if(!photoSky)return;
    updateCloudVideo(t,dt);
    photoBlend=reduced.matches?1:Math.min(1,photoBlend+dt*.85);
    const width=Math.max(w*1.16,h*1.23),height=Math.min(h*.84,width/1.778);
    const drift=(width-w)*(.22*Math.sin((stormWeather.center-.5)*2.4)+.06*Math.sin(t*.079));
    const left=(w-width)*.5+drift;
    const mix=skyMix*(.64+.18*stormWeather.cloud+.05*Math.sin(t*.157));
    const shelf=h*(.626+.035*stormWeather.cloud);
    skyView={left,width};
    ctx.save();ctx.globalAlpha=photoBlend*.92;
    ctx.drawImage(photoSky,left,shelf-height,width,height);
    if(mix>0){
      ctx.globalAlpha=photoBlend*mix;
      ctx.drawImage(movingSky,left,shelf-height,width,height);
    }
    const darkening=.13*smooth((stormWeather.cloud-.42)/.54);
    if(darkening>.005){
      ctx.globalAlpha=1;
      const front=ctx.createRadialGradient(stormWeather.center*w,h*.18,0,stormWeather.center*w,h*.18,Math.max(w*.66,h*.64));
      front.addColorStop(0,`rgba(7,13,23,${darkening})`);front.addColorStop(1,'rgba(7,13,23,0)');
      ctx.fillStyle=front;ctx.fillRect(0,0,w,h*.64);
    }
    ctx.restore();
  }
  function lightClouds(b,t){
    if(!depthAtmosphere||b.light<.005)return;
    const source=b.leaderActive?b.leaderTip:b.cloudOnly?b.cloudCenter:b.points[0],radius=b.lightRadius*1.15;
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const c of clouds){
      const pose=c.pose,{x,y,width,height}=pose;
      const proximity=Math.exp(-2*(Math.pow((x-source.x)/radius,2)+Math.pow((y-source.y)/(radius*.65),2)));
      if(proximity<.025)continue;
      const light=Math.min(.7,b.light*1.12)*proximity*pose.opacity*(c.depth===0?1.05:c.depth===2?.76:1);
      ctx.save();ctx.translate(x,y);ctx.rotate(pose.angle);ctx.scale(c.flip,1);
      ctx.globalAlpha=light*(1-pose.blend);ctx.drawImage(litCloudTextures[c.texture],-width/2,-height/2,width,height);
      ctx.globalAlpha=light*pose.blend;ctx.drawImage(litCloudTextures[(c.texture+1)%6],-width/2,-height/2,width,height);ctx.restore();
    }
    ctx.restore();
  }
  function cloud(_,index=0){
    if(!depthAtmosphere)return{x:rand(-.4,1.4),y:rand(-.07,.18),width:rand(.35,.7),height:rand(.16,.32),speed:rand(.006,.017),response:rand(.35,1),phase:rand(0,Math.PI*2),rate:rand(.035,.08),alpha:rand(.55,.85),texture:Math.floor(rand(0,6)),flip:Math.random()<.5?-1:1};
    const depth=Math.floor(index/6);
    const profiles=[
      {width:[.72,1.03],height:[.24,.37],y:[-.13,-.025],speed:[.003,.007],alpha:[.45,.63],response:[.25,.47]},
      {width:[.44,.75],height:[.20,.34],y:[-.07,.07],speed:[.006,.015],alpha:[.6,.84],response:[.48,.75]},
      {width:[.31,.56],height:[.16,.27],y:[.105,.235],speed:[.013,.028],alpha:[.62,.88],response:[.78,1.12]}
    ];
    const p=profiles[Math.min(depth,2)];
    return{depth,x:(index%6+.5)/6*1.5-.25+rand(-.08,.08),y:rand(...p.y),width:rand(...p.width),height:rand(...p.height),speed:rand(...p.speed),response:rand(...p.response),alpha:rand(...p.alpha),phase:rand(0,Math.PI*2),rate:rand(.05,.13),texture:Math.floor(rand(0,6)),flip:Math.random()<.5?-1:1};
  }
  function drawClouds(t,dt){
    drawPhotoSky(t,dt);
    for(const c of clouds){
      if(!reduced.matches)c.x+=cloudVelocity(c)*dt;
      if(c.x>1+c.width)c.x=-c.width;if(c.x<-c.width)c.x=1+c.width;
      const pose=cloudPose(c,t),{x,y,width,height}=pose;
      c.pose=pose;
      if(x+width*.55<0||x-width*.55>w)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(pose.angle);ctx.scale(c.flip,1);
      ctx.globalAlpha=pose.opacity*(1-pose.blend);
      ctx.drawImage(cloudTextures[c.texture],-width/2,-height/2,width,height);
      ctx.globalAlpha=pose.opacity*pose.blend;
      ctx.drawImage(cloudTextures[(c.texture+1)%6],-width/2,-height/2,width,height);ctx.restore();
    }
  }
  let photoGround=null,photoGroundFlash=null,groundWaterMask=null;
  const terrainColumns=128,terrainRows=56;
  let groundRelief=null;
  const groundLightCanvas=document.createElement('canvas');
  groundLightCanvas.width=640;groundLightCanvas.height=192;
  const groundLight=groundLightCanvas.getContext('2d');

  function loadPhotoGround(){
    if(!depthAtmosphere)return;
    const photo=new Image();
    photo.onload=()=>{
      const surface=document.createElement('canvas');
      surface.width=photo.naturalWidth;surface.height=photo.naturalHeight;
      const g=surface.getContext('2d');
      g.drawImage(photo,0,0);
      // Match the dark storm sky and soften the pavement into distant rain haze.
      const pixels=g.getImageData(0,0,surface.width,surface.height);
      const highlight=g.createImageData(surface.width,surface.height);
      prepareGroundRelief(surface);
      for(let y=0;y<surface.height;y++){
        const v=y/(surface.height-1);
        const visible=smooth((v-.025)/.55);
        for(let x=0;x<surface.width;x++){
          const i=(y*surface.width+x)*4;
          const luminance=pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722;
          const light=.48+.13*smooth(v);
          pixels.data[i]=pixels.data[i]*light;
          pixels.data[i+1]=pixels.data[i+1]*light;
          pixels.data[i+2]=pixels.data[i+2]*light;
          pixels.data[i+3]=Math.round(255*visible);
          const gloss=smooth((luminance-32)/100);
          highlight.data[i]=highlight.data[i+1]=highlight.data[i+2]=255;
          highlight.data[i+3]=Math.round(255*visible*(.14+.78*gloss));
        }
      }
      g.putImageData(pixels,0,0);
      const flash=document.createElement('canvas');flash.width=surface.width;flash.height=surface.height;
      flash.getContext('2d').putImageData(highlight,0,0);
      photoGround=surface;photoGroundFlash=flash;
      if(reduced.matches&&!document.hidden)restart();
    };
    photo.src='./assets/owmoosa-storm-ground.webp';
  }
  function groundPhotoBounds(){
    const top=h*.61,height=h-top;
    const width=Math.max(w,height*1.778);
    return{top,height,width,left:(w-width)*.5};
  }
  function prepareGroundRelief(surface){
    const map=document.createElement('canvas');
    map.width=terrainColumns;map.height=terrainRows;
    const m=map.getContext('2d');
    m.drawImage(surface,0,0,map.width,map.height);
    const image=m.getImageData(0,0,map.width,map.height);
    const luma=new Float32Array(terrainColumns*terrainRows);
    for(let i=0;i<luma.length;i++){
      const index=i*4;
      luma[i]=(image.data[index]*.2126+image.data[index+1]*.7152+image.data[index+2]*.0722)/255;
    }
    groundRelief=new Float32Array(luma.length);
    for(let y=0;y<terrainRows;y++)for(let x=0;x<terrainColumns;x++){
      let sum=0,count=0;
      for(let j=Math.max(0,y-2);j<=Math.min(terrainRows-1,y+2);j++)for(let i=Math.max(0,x-2);i<=Math.min(terrainColumns-1,x+2);i++){
        sum+=luma[j*terrainColumns+i];count++;
      }
      const local=luma[y*terrainColumns+x]-sum/count;
      // Surface appearance is only a proxy for relief; combine its local
      // contrast with a fixed irregular grade to vary depressions and flow.
      const u=x/(terrainColumns-1),v=y/(terrainRows-1);
      const grade=.15*Math.sin(u*17+v*4)+.12*Math.sin(u*36-v*13)+.09*Math.sin(u*55+v*18);
      groundRelief[y*terrainColumns+x]=.49+local*1.25+grade+(.5-v)*.14;
    }
    const texture=document.createElement('canvas');
    texture.width=640;texture.height=300;
    const c=texture.getContext('2d');
    c.drawImage(surface,0,0,texture.width,texture.height);
    const detail=c.getImageData(0,0,texture.width,texture.height);
    const data=detail.data,width=texture.width,height=texture.height;
    const brightness=new Float32Array(width*height);
    for(let i=0;i<brightness.length;i++)brightness[i]=data[i*4]*.2126+data[i*4+1]*.7152+data[i*4+2]*.0722;
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const index=y*width+x,pixel=index*4;
      const neighbors=(brightness[y*width+Math.max(0,x-2)]+brightness[y*width+Math.min(width-1,x+2)]+brightness[Math.max(0,y-2)*width+x]+brightness[Math.min(height-1,y+2)*width+x])*.25;
      const raised=smooth((brightness[index]-neighbors+3)/24);
      const roughness=smooth(Math.abs(brightness[index]-neighbors)/31);
      data[pixel]=data[pixel+1]=data[pixel+2]=255;
      // Bright protrusions and aggregate interrupt thin water films.
      data[pixel+3]=Math.round(255*(.98-.43*raised-.12*roughness));
    }
    c.putImageData(detail,0,0);groundWaterMask=texture;
    for(const puddle of puddles){
      puddle.floor=terrainHeightAt(puddle.x,puddle.y);
      shapePuddle(puddle);
    }
    maskT=-1;
  }
  function terrainHeightAt(x,y){
    const {top,height,width,left}=groundPhotoBounds();
    const u=Math.max(0,Math.min(1,(x-left)/Math.max(1,width)));
    const v=Math.max(0,Math.min(1,(y-top)/Math.max(1,height)));
    if(!groundRelief)return .49+.15*Math.sin(u*17+v*4)+.12*Math.sin(u*36-v*13)+(.5-v)*.14;
    const col=u*(terrainColumns-1),row=v*(terrainRows-1),i=Math.floor(col),j=Math.floor(row);
    const i2=Math.min(terrainColumns-1,i+1),j2=Math.min(terrainRows-1,j+1),fx=col-i,fy=row-j;
    const a=groundRelief[j*terrainColumns+i]*(1-fx)+groundRelief[j*terrainColumns+i2]*fx;
    const b=groundRelief[j2*terrainColumns+i]*(1-fx)+groundRelief[j2*terrainColumns+i2]*fx;
    return a*(1-fy)+b*fy;
  }
  function drawGroundSurface(){
    if(!photoGround){ctx.drawImage(groundTexture,0,h*.69,w,h*.31);return;}
    const {top,height,width,left}=groundPhotoBounds();
    ctx.drawImage(photoGround,left,top,width,height);

    // Light follows each electrical discharge and reveals the photographic
    // surface's own micro-highlights, rather than painting a smooth glow.
    if(!bolts.some(b=>b.light>.012))return;
    const lw=groundLightCanvas.width,lh=groundLightCanvas.height;
    groundLight.clearRect(0,0,lw,lh);
    for(const bolt of bolts){
      if(!(bolt.light>.012))continue;
      const source=bolt.leaderActive?bolt.leaderTip:bolt.type==='ground'?bolt.points.at(-1):bolt.cloudOnly?bolt.cloudCenter:bolt.points[Math.floor(bolt.points.length*.69)];
      const cx=source.x/w*lw,reach=Math.max(lw*.17,bolt.lightRadius/w*lw*.82);
      groundLight.save();groundLight.translate(cx,lh*.32);groundLight.scale(1,lh/(reach*.9));
      const glow=groundLight.createRadialGradient(0,0,0,0,0,reach);
      const power=Math.min(.78,bolt.light*(bolt.cloudOnly?.51:.88));
      const tint=bolt.tint.join(',');
      glow.addColorStop(0,`rgba(${tint},${power})`);
      glow.addColorStop(.45,`rgba(${tint},${power*.48})`);
      glow.addColorStop(1,`rgba(${tint},0)`);
      groundLight.fillStyle=glow;groundLight.fillRect(-reach,-reach,reach*2,reach*2);groundLight.restore();
    }
    groundLight.globalCompositeOperation='destination-in';
    groundLight.drawImage(photoGroundFlash,left/w*lw,0,width/w*lw,lh);
    groundLight.globalCompositeOperation='source-over';
    ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(groundLightCanvas,0,top,w,height);ctx.restore();
  }
  function drawStrikeContacts(){
    for(const b of bolts){
      if(b.type!=='ground'||b.leaderActive||!(b.light>.035))continue;
      // The wet surface covers the lower channel. Add a small pool of light
      // at its projected endpoint before mist and foreground rain obscure it.
      const tip=b.points.at(-1),radius=b.width*(13+10*(1-b.distance));
      ctx.save();ctx.globalCompositeOperation='screen';ctx.translate(tip.x,tip.y);
      ctx.scale(1,.44);
      const bloom=ctx.createRadialGradient(0,0,0,0,0,radius);
      bloom.addColorStop(0,'white');
      bloom.addColorStop(.12,`rgba(${b.tint.join(',')},.56)`);
      bloom.addColorStop(.45,`rgba(${b.tint.join(',')},.15)`);
      bloom.addColorStop(1,'rgba(215,230,255,0)');
      ctx.globalAlpha=b.light*(.8-.35*b.distance);
      ctx.fillStyle=bloom;ctx.fillRect(-radius,-radius,2*radius,2*radius);ctx.restore();
    }
  }
  // The centerline was traced from the Higgsfield image; this keeps the
  // simulated water reflection aligned with the visible photographed channel.
  const photoBoltTrace=[
    [0.34869,0.02984],[0.35741,0.03871],[0.36115,0.04758],[0.37111,0.05645],[0.37983,0.06532],[0.38232,0.07419],[0.37733,0.08306],[0.37484,0.09194],
    [0.37484,0.10081],[0.38356,0.10968],[0.38107,0.11855],[0.38107,0.12661],[0.39228,0.13548],[0.401,0.14435],[0.43088,0.15323],[0.44583,0.1621],
    [0.45205,0.17097],[0.47696,0.17984],[0.47945,0.18871],[0.47821,0.19758],[0.47945,0.20645],[0.47945,0.21532],[0.48194,0.22419],[0.47447,0.23306],
    [0.46202,0.24194],[0.46077,0.25081],[0.45953,0.25968],[0.46077,0.26855],[0.46326,0.27742],[0.46202,0.28629],[0.45081,0.29516],[0.44085,0.30403],
    [0.42715,0.3129],[0.42839,0.32097],[0.42839,0.32984],[0.43213,0.33871],[0.42839,0.34758],[0.41096,0.35645],[0.40598,0.36532],[0.40722,0.37419],
    [0.40349,0.38306],[0.40349,0.39194],[0.401,0.40081],[0.40224,0.40968],[0.40722,0.41855],[0.41096,0.42742],[0.42466,0.43629],[0.43836,0.44516],
    [0.44334,0.45403],[0.46202,0.4629],[0.467,0.47177],[0.46326,0.48065],[0.47073,0.48952],[0.47323,0.49839],[0.47323,0.50645],[0.47198,0.51532],
    [0.47696,0.52419],[0.4807,0.53306],[0.50062,0.54194],[0.52055,0.55081],[0.53425,0.55968],[0.53923,0.56855],[0.53798,0.57742],[0.55293,0.58629],
    [0.55915,0.59516],[0.56164,0.60403],[0.55915,0.6129],[0.55293,0.62177],[0.54795,0.63065],[0.55168,0.63952],[0.55791,0.64839],[0.55791,0.65726],
    [0.55542,0.66613],[0.56289,0.675],[0.56912,0.68387],[0.5741,0.69194],[0.57783,0.70081],[0.57783,0.70968],[0.57659,0.71855],[0.56787,0.72742],
    [0.55542,0.73629],[0.55168,0.74516],[0.55293,0.75403],[0.54919,0.7629],[0.53798,0.77177],[0.53549,0.78065],[0.52553,0.78952],[0.51806,0.79839],
    [0.51557,0.80726],[0.51681,0.81613],[0.51557,0.825],[0.5193,0.83387],[0.52428,0.84274],[0.53176,0.85161],[0.53425,0.86048],[0.53798,0.86935],
    [0.54296,0.87823],[0.55666,0.88629],[0.55915,0.89516],[0.5604,0.90403],[0.56164,0.9129],[0.55666,0.92177],[0.54919,0.93065],[0.53798,0.93952],
    [0.53798,0.94839],[0.53674,0.95726],[0.54172,0.96613],[0.53674,0.975]
  ];
  let photoLightning=null;
  function loadPhotoLightning(){
    if(!depthAtmosphere)return;
    const photo=new Image();
    photo.onload=()=>{photoLightning=photo;};
    photo.src='./assets/owmoosa-storm-lightning.webp';
  }
  function attachPhotoLightning(b){
    if(!photoLightning||b.type!=='ground'||!b.visible)return;
    const first=b.points[0],lastPoint=b.points.at(-1);
    const from=photoBoltTrace[0],to=photoBoltTrace.at(-1);
    const dy=lastPoint.y-first.y;
    if(dy<h*.23)return;
    const scaleY=dy/(to[1]-from[1]);
    const scaleX=dy*rand(.44,.76)*(Math.random()<.5?-1:1);
    const skew=(lastPoint.x-first.x-scaleX*(to[0]-from[0]))/(to[1]-from[1]);
    const x0=first.x-scaleX*from[0]-skew*from[1];
    const y0=first.y-scaleY*from[1];
    b.photo={scaleX,scaleY,skew,x0,y0};
    b.points=photoBoltTrace.map(([u,v])=>{
      const f=(v-from[1])/(to[1]-from[1]);
      return{x:x0+u*scaleX+v*skew,y:y0+v*scaleY,
        z:first.z+(lastPoint.z-first.z)*f,perspective:first.perspective+(lastPoint.perspective-first.perspective)*f};
    });
    b.branches=[];
  }
  function drawPhotoLightning(b,light,age,targetCtx=ctx){
    if(!b.photo||!photoLightning)return false;
    const {scaleX,scaleY,skew,x0,y0}=b.photo;
    targetCtx.save();
    targetCtx.globalAlpha=Math.min(1,light*1.18);
    targetCtx.transform(scaleX,0,skew,scaleY,x0,y0);
    targetCtx.drawImage(photoLightning,0,0,1,1);
    targetCtx.restore();
    return true;
  }
  let photoMist=null,mistVideo=null,mistVideoTime=-Infinity,mistVideoFrame=-1,mistVideoMix=0;
  const mistMotion=document.createElement('canvas');
  mistMotion.width=640;mistMotion.height=360;
  const mistMotionCtx=mistMotion.getContext('2d');
  const mistMotionProbe=document.createElement('canvas');
  mistMotionProbe.width=32;mistMotionProbe.height=16;
  const mistMotionProbeCtx=mistMotionProbe.getContext('2d',{willReadFrequently:true});
  let mistMotionHasAlpha=null;
  // The background and foreground caches retain their unlit alpha. Flash
  // illumination is composited independently, so a sudden discharge never
  // has to wait for the mist cache to redraw.
  const mistLayers=[.29,.75].map(top=>{
    const layer=document.createElement('canvas'),light=document.createElement('canvas');
    return{top,layer,context:layer.getContext('2d'),light,lighting:light.getContext('2d'),time:-Infinity};
  });
  const visibilityCols=32,visibilityRows=12;
  const visibilityField=new Float32Array(visibilityCols*visibilityRows);
  const previousVisibility=new Float32Array(visibilityField.length);
  let visibilityTime=-Infinity;
  const visibilityTexture=document.createElement('canvas');
  visibilityTexture.width=visibilityCols;visibilityTexture.height=visibilityRows;
  const visibilityCtx=visibilityTexture.getContext('2d');
  const visibilityPixels=visibilityCtx.createImageData(visibilityCols,visibilityRows);
  function sampleVisibility(field,x,y){
    const col=Math.max(0,Math.min(visibilityCols-1.001,x/Math.max(1,w)*(visibilityCols-1)));
    const row=Math.max(0,Math.min(visibilityRows-1.001,y/Math.max(1,h)*(visibilityRows-1)));
    const ix=Math.floor(col),iy=Math.floor(row),u=col-ix,v=row-iy;
    const a=iy*visibilityCols+ix,b=a+visibilityCols;
    return (field[a]*(1-u)+field[a+1]*u)*(1-v)+(field[b]*(1-u)+field[b+1]*u)*v;
  }
  function atmosphereObscurityAt(x,y){return sampleVisibility(visibilityField,x,y);}
  function updateAtmosphereVisibility(t,dt){
    previousVisibility.set(visibilityField);
    const storm=smooth((squall-.62)/.87);
    for(let j=0;j<visibilityRows;j++){
      const v=j/(visibilityRows-1),y=v*h;
      // A long view through the rain towards the distant ground accumulates
      // more droplets than a view of the pavement in the immediate foreground.
      const depthBand=smooth((v-.25)/.29)*smooth((.985-v)/.38);
      for(let i=0;i<visibilityCols;i++){
        const x=i/(visibilityCols-1)*w;
        const flow=rainWindAt(x,y,t)*.42;
        const old=sampleVisibility(previousVisibility,x-flow*dt,y);
        const rain=rainDensityAt(x,y);
        const variation=.83+.17*Math.sin(x/Math.max(1,w)*13+Math.sin(v*15+t*.08)*1.6-t*.097);
      const humidity=.70+.35*stormWeather.moisture;
      const target=Math.min(1,depthBand*(.055+.10*storm+rain*(.52+.37*storm))*variation*humidity);
        const rate=target>old?.82:.28;
        visibilityField[j*visibilityCols+i]=old+(target-old)*(1-Math.exp(-dt*rate));
      }
    }
  }
  function refreshVisibility(t,dt){
    const elapsed=t-visibilityTime;
    if(elapsed>=0&&elapsed<1/16)return;
    visibilityTime=t;
    const first=!Number.isFinite(elapsed)||elapsed<0;
    updateAtmosphereVisibility(t,first?1.5:Math.max(dt,Math.min(.2,elapsed)));
    for(let i=0;i<visibilityField.length;i++){
      const p=i*4,value=visibilityField[i];
      visibilityPixels.data[p]=105;
      visibilityPixels.data[p+1]=124;
      visibilityPixels.data[p+2]=143;
      visibilityPixels.data[p+3]=Math.round(value*132);
    }
    visibilityCtx.putImageData(visibilityPixels,0,0);
  }
  // Independent banks cross in three optical ranges. Their vertical curl,
  // age, moisture and velocity evolve even when their images repeat.
  const mistBanks=Array.from({length:13},(_,i)=>{
    const depth=i<4?0:i<9?1:2,foreground=depth===2;
    const y=depth===0?rand(.49,.68):foreground?rand(.82,.99):rand(.61,.81);
    return{depth,foreground,x:rand(-.32,1.32),y,baseY:y,
      width:depth===0?rand(.48,.98):foreground?rand(.20,.46):rand(.30,.68),
      height:depth===0?rand(.12,.22):foreground?rand(.04,.084):rand(.07,.15),
      speed:foreground?rand(.010,.026):rand(.004,.016),phase:rand(0,Math.PI*2),
      opacity:depth===0?rand(.22,.36):foreground?rand(.055,.12):rand(.16,.29),
      age:rand(3,12),life:rand(12,27),moisture:rand(.35,.65),velocity:0,vertical:0,
      variant:i%6,flip:Math.random()<.5?-1:1};
  });
  const fogFallback=document.createElement('canvas');fogFallback.width=160;fogFallback.height=64;
  {
    const c=fogFallback.getContext('2d'),pixels=c.createImageData(160,64);
    for(let y=0;y<64;y++)for(let x=0;x<160;x++){
      const u=(x-79.5)/80,v=(y-31.5)/32,i=(y*160+x)*4;
      const envelope=Math.max(0,1-u*u-v*v);
      const turbulence=.48+.19*Math.sin(u*12+v*5)+.16*Math.sin(u*27-v*7)+.1*Math.cos(u*49+v*12);
      pixels.data[i]=131;pixels.data[i+1]=153;pixels.data[i+2]=173;
      pixels.data[i+3]=Math.round(150*Math.max(0,turbulence)*envelope*envelope);
    }
    c.putImageData(pixels,0,0);
  }
  function loadPhotoMist(){
    if(!depthAtmosphere)return;
    const photo=new Image();
    photo.onload=()=>{photoMist=photo;for(const layer of mistLayers)layer.time=-Infinity;if(reduced.matches&&!document.hidden)restart();};
    photo.src='./assets/owmoosa-storm-mist.webp';
    const video=document.createElement('video');
    video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='metadata';
    video.addEventListener('loadeddata',()=>{
      mistVideo=video;mistVideoTime=-Infinity;
      syncMistVideo(document.hidden||frame.classList.contains('is-inside')||reduced.matches);
    });
    video.addEventListener('error',()=>{if(mistVideo===video)mistVideo=null;});
    video.src='./assets/owmoosa-storm-mist-motion.webm';
    mistVideo=video;
    syncMistVideo(document.hidden||frame.classList.contains('is-inside')||reduced.matches);
  }
  function syncMistVideo(paused){
    if(!mistVideo)return;
    if(mistMotionHasAlpha===false){mistVideo.pause();mistVideo=null;return;}
    if(paused||reduced.matches)mistVideo.pause();
    else if(mistVideo.paused)mistVideo.play().catch(()=>{});
  }
  function updateMistMotion(t,dt){
    const video=mistVideo;
    const ready=video&&video.readyState>=2&&!video.error&&!video.paused&&!reduced.matches;
    if(!ready||mistMotionHasAlpha===false){mistVideoMix=reduced.matches?0:Math.max(0,mistVideoMix-dt*.8);return;}
    mistVideoMix+=(1-mistVideoMix)*Math.min(1,dt*1.1);
    if(t-mistVideoTime<1/15||video.currentTime===mistVideoFrame)return;
    mistVideoTime=t;mistVideoFrame=video.currentTime;
    if(mistMotionHasAlpha===null){
      try{
        mistMotionProbeCtx.clearRect(0,0,32,16);
        mistMotionProbeCtx.drawImage(video,0,0,32,16);
        const pixels=mistMotionProbeCtx.getImageData(0,0,32,16).data;
        let clear=0;
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]<247)clear++;
        mistMotionHasAlpha=clear>=12;
      }catch{mistMotionHasAlpha=false;}
      // The video stores density in its alpha channel. Browsers which decode
      // only the color plane use the original photograph and moving banks.
      if(!mistMotionHasAlpha){video.pause();mistVideo=null;mistVideoMix=0;return;}
    }
    const c=mistMotionCtx,width=mistMotion.width,height=mistMotion.height;
    c.globalCompositeOperation='copy';c.drawImage(video,0,0,width,height);c.globalCompositeOperation='source-over';
    c.globalCompositeOperation='destination-in';
    const fade=c.createLinearGradient(0,0,0,height);
    fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(.16,'#000');
    fade.addColorStop(.81,'#000');fade.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=fade;c.fillRect(0,0,width,height);
    const sides=c.createLinearGradient(0,0,width,0);
    sides.addColorStop(0,'rgba(0,0,0,0)');sides.addColorStop(.12,'#000');
    sides.addColorStop(.88,'#000');sides.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=sides;c.fillRect(0,0,width,height);
    c.globalCompositeOperation='source-over';
    const rate=.44+.36*smooth((squall-.53)/1.10);
    if(Math.abs(video.playbackRate-rate)>.035)video.playbackRate=rate;
  }
  function advanceMistBank(bank,t,dt){
    const y=bank.y*h,x=bank.x*w,flow=rainWindAt(x,y,t);
    const gust=Math.min(1,Math.abs(flow)/155);
    const rain=rainDensityAt(x,Math.min(h,y+h*.12));
    const targetMoisture=Math.min(1,.06+rain*.64+gust*rain*.26+.16*stormWeather.wetness+.08*stormWeather.moisture);
    if(reduced.matches)return;
    bank.moisture+=(targetMoisture-bank.moisture)*(1-Math.exp(-dt*(targetMoisture>bank.moisture?.9:.38)));
    const drive=flow/Math.max(w,1)*(.15+.17*bank.depth)+bank.speed;
    bank.velocity+=(drive-bank.velocity)*Math.min(1,dt*2);
    bank.x+=bank.velocity*dt;
    const updraft=bank.depth===2?-.018*gust*bank.moisture:-.007*bank.moisture;
    const curl=Math.sin(t*.28+bank.phase)*.009+(bank.baseY-bank.y)*.63;
    bank.vertical+=(updraft+curl-bank.vertical)*Math.min(1,dt*.95);
    const minY=bank.depth===0?.40:bank.depth===1?.55:.76;
    const maxY=bank.depth===0?.72:bank.depth===1?.86:1.02;
    bank.y=Math.max(minY,Math.min(maxY,bank.y+bank.vertical*dt));
    bank.age+=dt;
    const margin=bank.width*.8;
    if(bank.x>1+margin||bank.x<-margin){
      bank.x=bank.velocity>=0?-margin:1+margin;
      bank.age=0;bank.life=rand(12,27);bank.phase=rand(0,Math.PI*2);
    }else if(bank.age>bank.life){
      // Old mist evaporates rather than teleporting; the new bank starts a
      // fade while the local current keeps carrying it through the scene.
      bank.age=0;bank.life=rand(12,27);bank.phase=rand(0,Math.PI*2);
      bank.variant=(bank.variant+1+Math.floor(rand(0,5)))%6;
    }
  }
  function renderMistLayer(state,t,dt,foreground,width,height){
    const top=state.top*h,c=state.context;
    const elapsed=t-state.time;
    state.time=t;
    if(elapsed>0&&elapsed<.16)dt=elapsed;
    if(state.layer.width!==width||state.layer.height!==height){state.layer.width=width;state.layer.height=height;}
    c.clearRect(0,0,width,height);
    c.save();c.scale(width/w,height/(h-top));c.translate(0,-top);
    if(!foreground)c.drawImage(visibilityTexture,0,0,w,h);
    const storm=smooth((squall-.68)/.82);
    for(const bank of mistBanks){
      if(bank.foreground!==foreground)continue;
      advanceMistBank(bank,t,dt);
      const gust=rainWindAt(bank.x*w,bank.y*h,t);
      const shear=Math.max(-.31,Math.min(.31,gust/480));
      const stretch=1+Math.abs(shear)*.48;
      const breath=.86+.14*Math.sin(t*.44+bank.phase);
      const width=bank.width*w*stretch*(.93+.10*Math.sin(bank.age*.27+bank.phase));
      const height=bank.height*h*(1-Math.abs(shear)*.52)*breath;
      const life=smooth(bank.age/1.6)*smooth((bank.life-bank.age)/2);
      const feather=smooth((bank.x+bank.width*.6)/bank.width*.8)*smooth((1+bank.width*.6-bank.x)/bank.width*.8);
      const local=atmosphereObscurityAt(bank.x*w,bank.y*h);
      const density=bank.opacity*life*feather*(.28+.92*bank.moisture+.30*storm)*(.8+.28*local);
      if(density<.001)continue;
      const texture=photoMist||fogFallback;
      c.save();c.translate(bank.x*w,bank.y*h);
      c.transform(bank.flip,Math.sin(bank.phase+t*.16)*.025,shear,1,0,0);
      c.globalAlpha=Math.min(.49,density*(1-.32*mistVideoMix));
      c.drawImage(texture,-width/2,-height/2,width,height);
      // A faint drifting filament separates from the dense body with height.
      c.globalAlpha=density*.24;
      c.drawImage(texture,-width*.60,-height*.63,width*1.14,height*.55);
      if(mistVideoMix>.015){
        // Use different soft crops and directions on each bank. The shared
        // movie is a detail source, not a fullscreen repeating overlay.
        const offsetX=(bank.variant%3)*mistMotion.width*.11;
        const offsetY=Math.floor(bank.variant/3)*mistMotion.height*.12;
        c.globalAlpha=Math.min(.48,density*mistVideoMix*.86);
        // Zoom the complete soft-masked frame gently instead of clipping
        // a nontransparent edge when the texture crop changes.
        const shiftX=(offsetX/mistMotion.width-.11)*width*.27;
        const shiftY=(offsetY/mistMotion.height-.06)*height*.24;
        c.drawImage(mistMotion,-width*.56+shiftX,-height*.54+shiftY,width*1.12,height*1.08);
      }
      c.restore();
    }
    c.restore();
  }
  function drawAtmosphere(t,dt,foreground){
    if(!depthAtmosphere||!w||!h)return;
    const state=mistLayers[foreground?1:0],top=state.top*h;
    const width=Math.max(1,Math.min(720,Math.ceil(w*.64)));
    const height=Math.max(1,Math.ceil((h-top)*width/w));
    if(!foreground){refreshVisibility(t,dt);updateMistMotion(t,dt);}
    const elapsed=t-state.time;
    if(state.layer.width!==width||state.layer.height!==height||elapsed<0||elapsed>=1/(foreground?24:18)||reduced.matches){
      renderMistLayer(state,t,dt,foreground,width,height);
    }
    ctx.drawImage(state.layer,0,top,w,h-top);
    if(!bolts.some(b=>b.light>.006))return;
    const light=state.lighting;
    if(state.light.width!==width||state.light.height!==height){state.light.width=width;state.light.height=height;}
    light.clearRect(0,0,width,height);
    light.save();light.scale(width/w,height/(h-top));light.translate(0,-top);
    // Scatter through the actual mist coverage, at several heights along
    // the discharge. Distant dense banks reveal softer light than the
    // relatively clear foreground beside the camera.
    for(const bolt of bolts){
      if(!(bolt.light>.006))continue;
      const points=bolt.leaderActive?[bolt.leaderTip]:bolt.cloudOnly?[bolt.cloudCenter]:
        [.24,.58,.90].map(u=>bolt.points[Math.floor(u*(bolt.points.length-1))]);
      const tint=bolt.tint.join(','),p=bolt.light*(foreground?.56:.84)/Math.sqrt(points.length);
      for(const source of points){
        const fogY=foreground?Math.max(h*.77,Math.min(h*.91,source.y+h*.14)):
          Math.max(h*.42,Math.min(h*.82,source.y+h*.15));
        const local=atmosphereObscurityAt(source.x,fogY);
        const radius=Math.max(w*.18,bolt.lightRadius*(foreground?.60:1.03)*(1+local*.23));
        const strength=Math.min(1,p*(.34+.66*local));
        light.save();light.translate(source.x,fogY);
        light.scale(1,Math.max(.16,h*(foreground?.115:.24)/radius));
        const scatter=light.createRadialGradient(0,0,0,0,0,radius);
        scatter.addColorStop(0,`rgba(${tint},${strength})`);
        scatter.addColorStop(.46,`rgba(${tint},${strength*.48})`);
        scatter.addColorStop(1,`rgba(${tint},0)`);
        light.fillStyle=scatter;light.fillRect(-radius,-radius,radius*2,radius*2);light.restore();
      }
    }
    light.restore();
    light.globalCompositeOperation='destination-in';light.drawImage(state.layer,0,0);
    light.globalCompositeOperation='source-over';
    ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(state.light,0,top,w,h-top);ctx.restore();
  }
  function prepareGround(){
    groundTexture=document.createElement('canvas');groundTexture.width=768;groundTexture.height=160;const g=groundTexture.getContext('2d'),im=g.createImageData(768,160);
    for(let y=0;y<160;y++)for(let x=0;x<768;x++){const grain=rand(-7,7),v=17+y*.055+grain,i=(y*768+x)*4;im.data[i]=v;im.data[i+1]=v+4;im.data[i+2]=v+7;const edge=8+5*Math.sin(x*.008)+3*Math.sin(x*.023),blend=Math.max(0,Math.min(1,(y-edge)/125));im.data[i+3]=Math.round(255*blend*blend*(3-2*blend));}g.putImageData(im,0,0);
    if(depthAtmosphere){waterRunoffs=[];maskT=-1;puddles=Array.from({length:w<600?4:6},(_,i)=>createPuddle(true,i===0));return;}
    const puddleCount=Math.max(6,Math.min(12,Math.round(w/150)));
    puddles=Array.from({length:puddleCount},(_,i)=>{const x=depthAtmosphere?w*(i+.5+rand(-.12,.12))/puddleCount:rand(-w*.05,w*1.05),y=h*(depthAtmosphere?rand(.875,.945):rand(.89,.98)),rx=depthAtmosphere?w/puddleCount*rand(.3,.42):rand(45,125)*Math.max(.65,w/1600),ry=depthAtmosphere?rand(10,18)*Math.max(.7,h/900):rand(6,17)*Math.max(.65,h/900),phase=rand(0,6.28),points=[];for(let j=0;j<32;j++){const a=j/32*Math.PI*2,r=.86+.22*Math.sin(a*3+phase)+.13*Math.cos(a*5-phase)+.06*Math.sin(a*9+phase);points.push({x:x+Math.cos(a)*rx*r,y:y+Math.sin(a)*ry*r});}const path=new Path2D();points.forEach((p,j)=>j?path.lineTo(p.x,p.y):path.moveTo(p.x,p.y));path.closePath();return{x,y,rx,ry,phase,points,path,reflect:rand(.07,.15)};});
  }
  const smooth=value=>{const x=Math.max(0,Math.min(1,value));return x*x*(3-2*x);};
  const waterPerspective=y=>smooth((y/h-.74)/.26);
  let waterRunoffs=[];
  function createPuddle(initial=false,foreground=false){
    let x=0,y=0,floor=Infinity;
    for(let attempt=0;attempt<6;attempt++){
      const tx=(foreground?rand(.20,.80):rand(.04,.96))*w;
      const ty=(foreground?rand(.84,.91):rand(.79,.98))*h;
      const low=terrainHeightAt(tx,ty)+rand(0,.18);
      if(low<floor){x=tx;y=ty;floor=low;}
    }
    floor=terrainHeightAt(x,y);
    const depth=waterPerspective(y);
    const drainAfter=rand(21,56),p={
      x,y,depth,floor,
      baseRx:(foreground?rand(.18,.24):rand(.07,.16))*w*(.58+.62*depth),
      baseRy:(foreground?rand(23,29):rand(10,25))*Math.max(.65,h/900)*(.25+.83*depth),
      phase:rand(0,Math.PI*2),fillRate:rand(.065,.13),capacity:rand(.62,.92),outlet:0,
      leakRate:rand(.015,.038),runoffRate:rand(.09,.16),drainAfter,
      delay:initial?0:rand(1.5,9),age:initial?rand(3,drainAfter*.85):0,
      opacity:0,volume:initial?(foreground?rand(.83,.94):rand(.2,.91)):0,wetness:0,
      edge:rand(.13,.25),spreadX:rand(.44,.69),spreadY:rand(.57,.9),
      points:[],path:new Path2D()
    };
    shapePuddle(p);return p;
  }
  function shapePuddle(p){
    p.opacity=smooth(p.volume*2.3);
    p.rx=p.baseRx*(.07+.93*Math.pow(p.volume,p.spreadX));
    p.ry=p.baseRy*(.07+.93*Math.pow(p.volume,p.spreadY));
    const edgePhase=p.phase+Math.sin(p.age*.07+p.phase)*.10;
    p.points=Array.from({length:48},(_,j)=>{const a=j/48*Math.PI*2;
      const rough=.88+p.edge*Math.sin(a*3+edgePhase)+.13*Math.cos(a*5-p.phase)+.045*Math.sin(a*11+p.phase);
      const edgeHeight=terrainHeightAt(p.x+Math.cos(a)*p.rx*rough,p.y+Math.sin(a)*p.ry*rough);
      const terrain=.94+Math.max(-.24,Math.min(.18,(p.floor-edgeHeight)*.65));
      const r=rough*terrain+(1-p.volume)*.09*Math.sin(a*4+p.phase);
      return{x:p.x+Math.cos(a)*p.rx*r,y:p.y+Math.sin(a)*p.ry*r};
    });
    p.path=new Path2D();p.points.forEach((q,j)=>j?p.path.lineTo(q.x,q.y):p.path.moveTo(q.x,q.y));p.path.closePath();
  }
  function rainAtGround(x,y){
    return (.20+1.18*rainDensityAt(x,y))*squall;
  }
  function runoffRecipient(p){
    let destination=null,score=Infinity;
    for(const q of puddles){
      if(p===q||q.volume<.07)continue;
      const dx=(q.x-p.x)/Math.max(1,w*.22),dy=(q.y-p.y)/Math.max(1,h*.075);
      const length=Math.hypot(dx,dy);
      if(length>1||q.floor+q.volume*.11>p.floor+p.volume*.11-.012)continue;
      if(length<score){score=length;destination=q;}
    }
    return destination;
  }
  function buildRunoff(p,q){
    const previous=waterRunoffs.find(r=>r.from===p&&r.to===q);
    if(previous)return previous;
    const points=[{x:p.x,y:p.y}];
    let endX=q?q.x:p.x+Math.sin(p.phase)*w*.11,endY=q?q.y:Math.min(h*1.03,p.y+h*.075);
    for(let i=1;i<8;i++){
      const u=i/8,straightX=p.x+(endX-p.x)*u,straightY=p.y+(endY-p.y)*u;
      const wiggleX=w*.018*Math.sin(u*Math.PI),wiggleY=h*.008*Math.sin(u*Math.PI);
      let best=Infinity,px=straightX,py=straightY;
      for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++){
        const x=straightX+k*wiggleX,y=straightY+j*wiggleY;
        const grade=terrainHeightAt(x,y)+.024*(k*k+j*j);
        if(grade<best){best=grade;px=x;py=y;}
      }
      points.push({x:px,y:py});
    }
    points.push({x:endX,y:endY});
    return{from:p,to:q,points,strength:0,path:new Path2D(),opacity:0};
  }
  function shapeRunoff(r){
    const left=[],right=[];
    let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
    for(let i=0;i<r.points.length;i++){
      const p=r.points[i],a=r.points[Math.max(0,i-1)],b=r.points[Math.min(r.points.length-1,i+1)];
      const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1;
      const depth=waterPerspective(p.y);
      const radius=(.45+depth*2.4)*(.45+2.15*r.strength)*Math.max(.8,w/1100);
      const edge=.75+.25*Math.sin(i*3+r.from.phase);
      left.push({x:p.x-dy/length*radius*edge,y:p.y+dx/length*radius*edge});
      right.push({x:p.x+dy/length*radius*edge,y:p.y-dx/length*radius*edge});
      minX=Math.min(minX,p.x-radius);minY=Math.min(minY,p.y-radius);
      maxX=Math.max(maxX,p.x+radius);maxY=Math.max(maxY,p.y+radius);
    }
    const path=new Path2D();
    const points=[...left,...right.reverse()];
    points.forEach((p,i)=>i?path.lineTo(p.x,p.y):path.moveTo(p.x,p.y));path.closePath();
    r.path=path;r.bounds={minX,minY,maxX,maxY};r.opacity=smooth(r.strength*1.4);
  }
  function updatePuddles(dt){
    if(!depthAtmosphere||reduced.matches)return;
    const activeRunoffs=[];
    for(let i=0;i<puddles.length;i++){
      const p=puddles[i];
      p.age+=dt;p.wetness*=Math.exp(-dt*.6);
      if(p.age<p.delay)continue;
      // A depression collects local rainfall until an outlet drains the water.
      // Opening the outlet slowly avoids abruptly replacing a visible puddle.
      const localRain=rainAtGround(p.x,p.y);
      const oldOutlet=smooth((p.age-p.delay-p.drainAfter)/4);
      const easing=smooth((.88-localRain)/.70);
      // During a downpour the depression fills and overflows. As the rain
      // moves away, existing drains continue to carry stored water away.
      const drain=Math.max(oldOutlet*(.45+.55*easing),easing*smooth((p.age-p.delay-8)/12));
      const incoming=(p.fillRate*localRain+p.wetness*.14)*(1-.62*drain);
      const overflow=Math.max(0,p.volume-p.capacity),outlet=p.runoffRate*drain+.32*overflow;
      p.outlet+=(Math.min(1,outlet/.14)-p.outlet)*Math.min(1,dt*.9);
      const outgoing=Math.min(p.volume/Math.max(dt,.001),outlet);
      const recipient=outgoing>0?runoffRecipient(p):null;
      if(recipient)recipient.volume=Math.min(1,recipient.volume+outgoing*dt*.68);
      p.volume=Math.min(1,Math.max(0,p.volume+dt*(incoming*(1-.55*p.volume)-p.leakRate*p.volume-outgoing)));
      if(p.volume>.09&&p.outlet>.04){
        const stream=buildRunoff(p,recipient);
        stream.strength+=(p.outlet-stream.strength)*Math.min(1,dt*1.5);
        shapeRunoff(stream);activeRunoffs.push(stream);
      }
      if((oldOutlet>.99||drain>.85)&&p.volume<.012){p.opacity=0;puddles[i]=createPuddle();}
    }
    // When two water-filled depressions touch, a little of the higher water
    // level runs into the lower basin. Their visible surface shares a mask.
    for(let i=0;i<puddles.length;i++)for(let j=i+1;j<puddles.length;j++){
      const a=puddles[i],b=puddles[j];
      if(a.volume<.12||b.volume<.12)continue;
      const dx=(a.x-b.x)/Math.max(1,a.rx+b.rx),dy=(a.y-b.y)/Math.max(1,a.ry+b.ry);
      if(dx*dx+dy*dy>=.76)continue;
      const flow=Math.min(.035,Math.abs(a.volume-b.volume)*.14)*dt;
      const from=a.volume>b.volume?a:b,to=from===a?b:a;
      from.volume-=flow;to.volume+=flow;
    }
    for(const old of waterRunoffs){
      if(activeRunoffs.includes(old))continue;
      old.strength*=Math.exp(-dt*1.2);
      if(old.strength>.02){shapeRunoff(old);activeRunoffs.push(old);}
    }
    waterRunoffs=activeRunoffs;
    for(const p of puddles)shapePuddle(p);
  }
  function cloudPose(c,t){
    const p=t*c.rate+c.phase,roll=Math.sin(p);
    const low=depthAtmosphere?c.depth*.5:0;
    const width=c.width*w*(1+low*.08*Math.sin(p*1.35));
    const front=depthAtmosphere?stormAt(c.x*w,h*.20):0;
    const shelf=depthAtmosphere?(.86+.23*stormWeather.cloud+.12*front):1;
    const height=c.height*h*(1+low*.16*roll)*shelf;
    const x=c.x*w,y=c.y*h+height*(.5+roll*.04)+(depthAtmosphere?low*h*.032*front*stormWeather.cloud:0);
    const angle=Math.sin(t*c.rate*.3+c.phase)*.018+low*.047*Math.sin(p*1.7);
    const blend=(1+Math.sin(t*c.rate*(.7+low*.72)+c.phase))*(.175+low*.18);
    const opacity=c.alpha*(.96+.04*roll)*(1-skyMix*(.75-.52*low))*(depthAtmosphere?.78+.19*stormWeather.cloud+.13*front:1);
    return{x,y,width,height,angle,cos:Math.cos(angle),sin:Math.sin(angle),blend,opacity};
  }
  let rainCells=[],rainCellWeight=0;
  // A low-resolution field follows the same wind-sheared columns as the
  // distant curtains. Sample this for visibility, precipitation and runoff.
  const densityCols=48,densityRows=10;
  const rainField=new Float32Array(densityCols*densityRows);
  function rebuildRainField(t){
    rainField.fill(0);
    for(const cell of rainCells){
      const speed=(320+cell.cloud.depth*175)*Math.sqrt(squall);
      const velocity=cloudVelocity(cell.cloud)*w;
      let x=cell.x,previous=cell.y;
      for(let j=0;j<densityRows;j++){
        const y=j*h/(densityRows-1);
        if(y<=cell.y)continue;
        const flow=rainWindAt(x,(y+previous)*.5,t)-velocity;
        x+=flow*(y-previous)/speed*(.54+.18*cell.cloud.depth);
        previous=y;
        const center=x/w*(densityCols-1),r=Math.max(1.5,cell.width/w*(densityCols-1)*1.18);
        const strength=cell.strength*smooth((y-cell.y)/(h*.18));
        const right=Math.min(densityCols-1,Math.ceil(center+r));
        for(let i=Math.max(0,Math.floor(center-r));i<=right;i++){
          const q=(i-center)/r;
          rainField[j*densityCols+i]+=strength*Math.max(0,1-q*q)**2;
        }
      }
    }
    for(let i=0;i<rainField.length;i++)rainField[i]=1-Math.exp(-rainField[i]*1.25);
  }
  function rainDensityAt(x,y){
    const col=Math.max(0,Math.min(densityCols-1.001,x/w*(densityCols-1)));
    const row=Math.max(0,Math.min(densityRows-1.001,y/h*(densityRows-1)));
    const ix=Math.floor(col),iy=Math.floor(row),u=col-ix,v=row-iy;
    const a=iy*densityCols+ix,b=a+densityCols;
    return (rainField[a]*(1-u)+rainField[a+1]*u)*(1-v)+(rainField[b]*(1-u)+rainField[b+1]*u)*v;
  }
  function cloudRainDensity(cloud,u,v){
    const x=Math.floor((u*cloud.flip+.5)*384),y=Math.floor((v+.5)*192);
    if(x<0||x>=384||y<0||y>=192)return 0;
    const index=(y*384+x)*4+3,blend=cloud.pose?.blend??0;
    return (cloudMasks[cloud.texture][index]*(1-blend)+cloudMasks[(cloud.texture+1)%6][index]*blend)/255;
  }
  function updateRainCells(t){
    rainCells=[];rainCellWeight=0;
    for(const c of clouds){
      const pose=c.pose||cloudPose(c,t);
      const u=Math.sin(t*.057+c.phase)*.12,v=.13+Math.sin(t*.09+c.phase)*.04;
      const x=pose.x+u*pose.width*pose.cos-v*pose.height*pose.sin;
      const y=pose.y+u*pose.width*pose.sin+v*pose.height*pose.cos;
      if(x<-pose.width*.2||x>w+pose.width*.2||y<0||y>h*.5)continue;
      const density=(cloudRainDensity(c,u,v)+cloudRainDensity(c,u-.1,v)+cloudRainDensity(c,u+.1,v))/3;
      const activity=.18+.82*smooth((Math.sin(t*.12+c.phase)+1)*.5);
      // The lower cloud density sets where precipitation is released; a slower
      // storm wave lets neighboring columns strengthen and ease together.
      const wave=.60+.40*Math.sin(x/w*9-t*.31+1.2);
      const front=stormAt(x,y);
      const stormRain=(.32+.63*stormWeather.rain)*(.46+.74*front);
      const strength=(.25+.75*activity)*(.34+.66*wave)*(.25+.75*Math.min(1,density*2.2))*
        c.alpha*(.69+.62*shelfAt(x))*smooth(y/(h*.075))*stormRain;
      const width=pose.width*(.19+.14*activity);
      const weight=strength*width;
      rainCellWeight+=weight;
      rainCells.push({cloud:c,pose,u,v,x,y,width,strength,weight});
    }
    rebuildRainField(t);
  }
  function cloudRainSource(layer){
    if(!rainCellWeight||Math.random()>(layer===2?.12:layer===1?.65:.84))return null;
    for(let attempt=0;attempt<6;attempt++){
      let choice=Math.random()*rainCellWeight,cell=rainCells[rainCells.length-1];
      for(const candidate of rainCells){choice-=candidate.weight;if(choice<=0){cell=candidate;break;}}
      const {cloud:c,pose}=cell;
      // Concentrate emitters under rain-bearing lobes, but feather their edges.
      const offset=(Math.random()+Math.random()-1)*cell.width/pose.width;
      const u=cell.u+offset,v=cell.v+rand(-.05,.11);
      if(cloudRainDensity(c,u,v)<.035&&Math.random()<.8)continue;
      const x=pose.x+u*pose.width*pose.cos-v*pose.height*pose.sin;
      const y=pose.y+u*pose.width*pose.sin+v*pose.height*pose.cos;
      if(x<0||x>w||y<0||y>h*.5)continue;
      return{x,y,vx:cloudVelocity(c)*w,fade:rand(18,45),strength:cell.strength};
    }
    return null;
  }
  // Each atlas is a vertically seamless, long column of suspended water and
  // fine shutter streaks. It is generated once, then streamed through a
  // reusable mask to avoid rebuilding thousands of distant drops each frame.
  const rainCurtainTextures=depthAtmosphere?Array.from({length:6},()=>{
    const texture=document.createElement('canvas');
    texture.width=192;texture.height=1536;
    const c=texture.getContext('2d'),pixels=c.createImageData(texture.width,texture.height);
    const bands=Array.from({length:25},()=>rand(.16,1));
    const phases=Array.from({length:4},()=>rand(0,Math.PI*2));
    const densityAt=u=>{
      const band=u*(bands.length-1),index=Math.min(bands.length-2,Math.floor(band)),mix=smooth(band-index);
      return Math.pow(Math.sin(u*Math.PI),1.5)*(bands[index]*(1-mix)+bands[index+1]*mix);
    };
    const rowDensity=Array.from({length:texture.width},(_,x)=>densityAt(x/(texture.width-1)));
    for(let y=0;y<texture.height;y++){
      const v=y/texture.height*Math.PI*2;
      for(let x=0;x<texture.width;x++){
        const u=x/texture.width,i=(y*texture.width+x)*4;
        const wisps=.66+.18*Math.sin(v*3+u*6+phases[0])+.11*Math.sin(v*7-u*13+phases[1]);
        pixels.data[i]=137;pixels.data[i+1]=153;pixels.data[i+2]=169;
        pixels.data[i+3]=Math.round(38*rowDensity[x]*wisps);
      }
    }
    c.putImageData(pixels,0,0);
    for(let i=0;i<4200;i++){
      const x=rand(.5,texture.width-.5),u=x/texture.width;
      const density=densityAt(u);
      if(Math.random()>Math.min(1,.16+density))continue;
      const y=rand(0,texture.height),length=rand(5,25),lineWidth=rand(.24,.84);
      const v=y/texture.height*Math.PI*2;
      const pulse=.75+.25*Math.sin(v*5-u*9+phases[2]);
      const alpha=rand(.14,.48)*pulse*Math.pow(Math.sin(u*Math.PI),1.2);
      c.fillStyle=`rgba(162,178,195,${alpha*.48})`;
      // Soft tip, stronger center and dim tail resemble fine, low-contrast
      // motion trails; wrapping a crossing streak makes the atlas seamless.
      for(const offset of [0,-texture.height]){
        c.fillRect(x-lineWidth*.5,y+offset,lineWidth,length);
      }
      c.fillStyle=`rgba(179,194,209,${alpha*.60})`;
      for(const offset of [0,-texture.height]){
        c.fillRect(x-lineWidth*.35,y+offset+length*.22,lineWidth*.7,length*.53);
      }
    }
    return texture;
  }):[];
  const rainCurtainWindow=document.createElement('canvas');
  rainCurtainWindow.width=192;rainCurtainWindow.height=600;
  const rainCurtainCtx=rainCurtainWindow.getContext('2d');
  let curtainTime=-Infinity,curtainWasLit=false;
  const rainCurtainLayer=document.createElement('canvas');
  const rainCurtainLayerCtx=rainCurtainLayer.getContext('2d');
  const rainCurtainFade=rainCurtainCtx.createLinearGradient(0,0,0,rainCurtainWindow.height);
  rainCurtainFade.addColorStop(0,'rgba(0,0,0,0)');
  rainCurtainFade.addColorStop(.12,'rgba(0,0,0,.75)');
  rainCurtainFade.addColorStop(.28,'#000');
  rainCurtainFade.addColorStop(.67,'rgba(0,0,0,.94)');
  rainCurtainFade.addColorStop(.85,'rgba(0,0,0,.5)');
  rainCurtainFade.addColorStop(1,'rgba(0,0,0,0)');
  function prepareRainCurtain(cell,t,length,fallSpeed,light){
    const atlas=rainCurtainTextures[cell.cloud.texture%rainCurtainTextures.length];
    const width=rainCurtainWindow.width,height=rainCurtainWindow.height;
    const windowHeight=Math.min(atlas.height*.9,Math.max(400,length*(1.25-.17*(cell.cloud.depth??1))));
    const rate=windowHeight/Math.max(1,length);
    const elapsed=Math.max(0,Math.min(.10,t-(cell.cloud.curtainTime??t)));
    cell.cloud.curtainTime=t;
    const previous=cell.cloud.curtainOffset??cell.cloud.phase*431;
    const offset=(previous+atlas.height-(elapsed*fallSpeed*rate)%atlas.height)%atlas.height;
    cell.cloud.curtainOffset=offset;
    const first=Math.min(windowHeight,atlas.height-offset);
    const firstHeight=height*first/windowHeight;
    rainCurtainCtx.globalCompositeOperation='source-over';
    rainCurtainCtx.clearRect(0,0,width,height);
    rainCurtainCtx.drawImage(atlas,0,offset,atlas.width,first,0,0,width,firstHeight);
    if(first<windowHeight){
      rainCurtainCtx.drawImage(atlas,0,0,atlas.width,windowHeight-first,0,firstHeight,width,height-firstHeight);
    }
    if(light>.005){
      rainCurtainCtx.globalCompositeOperation='source-atop';
      rainCurtainCtx.fillStyle=`rgba(226,237,249,${Math.min(.65,light*.66)})`;
      rainCurtainCtx.fillRect(0,0,width,height);
    }
    rainCurtainCtx.globalCompositeOperation='destination-in';
    rainCurtainCtx.fillStyle=rainCurtainFade;
    rainCurtainCtx.fillRect(0,0,width,height);
    rainCurtainCtx.globalCompositeOperation='source-over';
  }
  // Optical depth rises with the length of the sight line and the density of
  // suspended water. The drifting density variation is shared by rain and light.
  function airTransmission(distance,x,y,t,density){
    if(!depthAtmosphere)return 1;
    const u=x/Math.max(1,w),v=y/Math.max(1,h);
    const storm=smooth((squall-.68)/.92);
    const drifting=.5+.5*Math.sin(u*8-t*.12+Math.sin(v*5+t*.08)*1.7);
    const groundHaze=smooth((v-.54)/.36);
    const extinction=.27+.22*storm+.12*drifting+.20*groundHaze+(density??rainDensityAt(x,y))*(.28+.42*storm)+
      .34*atmosphereObscurityAt(x,y);
    const opticalDepth=Math.max(0,Math.min(1,distance))*extinction;
    return Math.exp(-opticalDepth);
  }
  function rainLightAt(x,y,lights){
    let brightness=0;
    for(const light of lights){
      const dx=(x-light.x)/light.radius,dy=(y-light.y)/light.radius;
      const falloff=Math.max(0,1-(dx*dx+dy*dy));
      brightness=Math.max(brightness,light.power*falloff*falloff);
    }
    return brightness;
  }
  function drawRainCurtains(t,illumination,lights){
    if(!depthAtmosphere||!w||!h)return;
    // Fine rain is naturally low contrast. Compositing it at a moderate
    // resolution helps soften the distant shutter trails and caps fill cost.
    const width=Math.max(1,Math.min(880,Math.ceil(w)));
    const height=Math.max(1,Math.ceil(h*width/w));
    if(rainCurtainLayer.width!==width||rainCurtainLayer.height!==height){
      rainCurtainLayer.width=width;rainCurtainLayer.height=height;
    }else if(illumination<.015&&!curtainWasLit&&t>=curtainTime&&t-curtainTime<1/30&&!reduced.matches){
      ctx.drawImage(rainCurtainLayer,0,0,w,h);return;
    }
    curtainTime=t;curtainWasLit=illumination>=.015;
    const layer=rainCurtainLayerCtx,scaleX=width/w,scaleY=height/h;
    layer.setTransform(1,0,0,1,0,0);
    layer.clearRect(0,0,width,height);
    for(const cell of rainCells){
      const intensity=smooth((cell.strength-.025)/.42);
      if(intensity<.002)continue;
      const spread=cell.width*(2.3+.3*intensity),length=h*.91-cell.y;
      if(length<=0)continue;
      const cloudDepth=cell.cloud.depth??1;
      const depth=.95-.32*cloudDepth;
      const middleY=cell.y+length*.42;
      const localDensity=rainDensityAt(cell.x,middleY);
      const transmission=airTransmission(depth,cell.x,middleY,t,localDensity);
      const directLight=rainLightAt(cell.x,middleY,lights);
      const scatter=(1-transmission)*directLight;
      const fallSpeed=(320+cloudDepth*175)*Math.sqrt(squall);
      prepareRainCurtain(cell,t,length,fallSpeed,directLight*.55+scatter*.7);
      const fadeIn=Math.pow(intensity,.75);
      layer.globalAlpha=Math.min(.88,fadeIn*((.30+.52*intensity)*(.40+.51*squall)*(.68+.32*localDensity)*(.74+.26*transmission)+.10*illumination+.24*scatter));
      // Integrate the shared wind along the fall. Each strip starts where
      // the prior strip ends, so shear appears as a continuous curved sheet.
      const strips=8,sourceStep=rainCurtainWindow.height/strips;
      const cloudDrift=cloudVelocity(cell.cloud)*w;
      let shift=0;
      for(let i=0;i<strips;i++){
        const top=cell.y+length*i/strips,bottom=cell.y+length*(i+1)/strips;
        const middle=(top+bottom)*.5;
        const flow=rainWindAt(cell.x+shift,middle,t)-cloudDrift;
        const nextShift=shift+flow*(bottom-top)/fallSpeed*(.54+.18*cloudDepth);
        // Quantise only the destination row boundaries, retaining subpixel
        // drift horizontally. This avoids visible seams between affine strips.
        const from=Math.round(top*scaleY),to=Math.round(bottom*scaleY),rows=to-from;
        if(rows>0){
          layer.setTransform(scaleX,0,(nextShift-shift)*scaleX/rows,1,(cell.x-spread*.5+shift)*scaleX,from);
          layer.drawImage(rainCurtainWindow,0,i*sourceStep,rainCurtainWindow.width,sourceStep,0,0,spread,rows);
        }
        shift=nextShift;
      }
    }
    layer.globalAlpha=1;layer.setTransform(1,0,0,1,0,0);
    ctx.drawImage(rainCurtainLayer,0,0,w,h);
  }
  function gustWindAt(x,y,t){
    let localWind=0;
    for(const g of gustFronts){
      const progress=(t-g.born)/g.duration;
      const center=(g.dir>0?-.3+progress*1.6:1.3-progress*1.6)*w;
      const band=g.width*w;
      const tilt=depthAtmosphere?w*.06*(y/h-.5)*g.dir:0;
      const distance=(x-center-tilt)/band;
      localWind+=Math.exp(-distance*distance)*Math.sin(Math.PI*progress)*g.strength;
    }
    return localWind;
  }
  function rainWindAt(x,y,t){
    const u=x/w,v=y/h;
    // Shared turbulence and vertical shear keep nearby drops moving together.
    const shear=.67+.66*Math.max(0,Math.min(1,v));
    const turbulence=(Math.sin(u*10-v*4+t*.8)*20+Math.sin(u*21+v*7-t*.53)*9)*(.62+.38*squall);
    const local=depthAtmosphere?1+(.15+.17*squall)*(stormAt(x,y)-.5):1;
    return wind*shear*local+gustWindAt(x,y,t)*1.16+turbulence;
  }
  function cloudTransmission(d){
    if(!depthAtmosphere||d.layer===2||d.y>h*.55)return 1;
    let transmission=1;
    for(const c of clouds){const pose=c.pose;if(!pose)continue;
      const dx=d.x-pose.x,dy=d.y-pose.y;
      if(Math.abs(dx)>pose.width*.6||Math.abs(dy)>pose.height*.65)continue;
      const u=(dx*pose.cos+dy*pose.sin)/pose.width;
      const v=(-dx*pose.sin+dy*pose.cos)/pose.height;
      transmission*=1-Math.min(.95,cloudRainDensity(c,u,v)*pose.opacity*(d.layer===0?1.65:1.2));
    }
    return transmission;
  }
  function puddleAt(x,y){
    return puddles.find(p=>{
      if(depthAtmosphere&&p.opacity<.08)return false;
      if(Math.abs(x-p.x)>p.rx*1.6||Math.abs(y-p.y)>p.ry*1.6)return false;
      let inside=false;
      for(let i=0,j=p.points.length-1;i<p.points.length;j=i++){
        const a=p.points[i],b=p.points[j];
        if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
      }
      return inside;
    });
  }
  function waterDepthAt(x,y,p=puddleAt(x,y)){
    if(p){
      const radial=Math.hypot((x-p.x)/Math.max(1,p.rx),(y-p.y)/Math.max(1,p.ry));
      const centerDepth=p.volume*(.30+.70*Math.max(0,1-radial));
      const contour=terrainHeightAt(x,y)-p.floor;
      return Math.max(.035,Math.min(1,centerDepth-contour*.28));
    }
    for(const r of waterRunoffs){
      if(r.opacity<.035)continue;
      const bounds=r.bounds;
      if(x<bounds.minX||x>bounds.maxX||y<bounds.minY||y>bounds.maxY)continue;
      const limit=(.45+waterPerspective(y)*2.4)*(.45+2.15*r.strength)*Math.max(.8,w/1100);
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy||1;
        const u=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/length));
        if(Math.hypot(x-a.x-u*dx,y-a.y-u*dy)<=limit)return .04+.12*r.strength;
      }
    }
    return 0;
  }
  const waterMask=document.createElement('canvas'),waterSurface=document.createElement('canvas');
  const maskCtx=waterMask.getContext('2d'),surfaceCtx=waterSurface.getContext('2d');
  const skyReflection=document.createElement('canvas');
  skyReflection.width=480;skyReflection.height=208;
  const reflectionCtx=skyReflection.getContext('2d');
  let waterPaths=null;
  const refractionColumns=8,refractionMaxRows=1024;
  const refractionField=new Float32Array(refractionColumns*refractionMaxRows);
  let maskT=-1,maskW=0,maskH=0;
  function rebuildWaterMask(width,rows,top,height,t){
    if(maskW===width&&maskH===rows&&t-maskT<.065&&t>=maskT)return;
    maskW=width;maskH=rows;maskT=t;
    maskCtx.clearRect(0,0,width,rows);
    maskCtx.save();maskCtx.scale(width/w,rows/height);maskCtx.translate(0,-top);
    waterPaths=new Path2D();
    for(const r of waterRunoffs){
      if(r.opacity<.01)continue;
      maskCtx.fillStyle='#fff';
      maskCtx.globalAlpha=r.opacity*.48;
      maskCtx.fill(r.path);
      if(r.opacity>.10)waterPaths.addPath(r.path);
    }
    for(const p of puddles){
      if(p.opacity<.005)continue;
      // A shallow margin reveals the underlying grit. More collected water
      // gradually becomes a coherent mirror towards a depression's centre.
      maskCtx.save();
      maskCtx.globalAlpha=p.opacity;
      maskCtx.strokeStyle='rgba(255,255,255,.18)';
      maskCtx.lineWidth=2+5*p.volume*waterPerspective(p.y);
      maskCtx.stroke(p.path);
      maskCtx.clip(p.path);
      maskCtx.translate(p.x,p.y);maskCtx.scale(p.rx,p.ry);
      const waterLevel=maskCtx.createRadialGradient(0,0,0,0,0,1.35);
      waterLevel.addColorStop(0,`rgba(255,255,255,${.50+.50*p.volume})`);
      waterLevel.addColorStop(.58,`rgba(255,255,255,${.43+.55*p.volume})`);
      waterLevel.addColorStop(1,`rgba(255,255,255,${.05+.27*p.volume})`);
      maskCtx.fillStyle=waterLevel;maskCtx.fillRect(-1.35,-1.35,2.7,2.7);
      maskCtx.restore();
      if(p.opacity>.08)waterPaths.addPath(p.path);
    }
    maskCtx.restore();
    if(groundWaterMask){
      const photo=groundPhotoBounds();
      maskCtx.save();maskCtx.globalCompositeOperation='destination-in';
      maskCtx.drawImage(groundWaterMask,photo.left/w*width,(photo.top-top)/height*rows,photo.width/w*width,photo.height/height*rows);
      maskCtx.restore();
    }
  }
  function rippleRefraction(rows,top,height){
    refractionField.fill(0,0,rows*refractionColumns);
    const cellWidth=w/refractionColumns;
    for(const r of ripples){
      if(!r.puddle||r.age>=r.life)continue;
      const progress=r.age/r.life,rx=1+r.radius*progress;
      const ry=rx*(.13+.28*r.depth);
      const center=(r.y-top)/height*rows,extent=Math.max(1,ry/height*rows);
      const amplitude=(1-progress)*(r.strength||.5)*(1.5+1.1*r.depth);
      const left=Math.max(0,Math.floor((r.x-rx)/cellWidth)),right=Math.min(refractionColumns-1,Math.floor((r.x+rx)/cellWidth));
      for(let j=Math.max(0,Math.floor(center-extent-2));j<=Math.min(rows-1,Math.ceil(center+extent+2));j++){
        const u=(j-center)/extent;
        const wave=Math.sin(u*5+r.phase)*(1-Math.min(1,Math.abs(u)))*amplitude;
        for(let i=left;i<=right;i++){
          const overlap=Math.max(0,Math.min((i+1)*cellWidth,r.x+rx)-Math.max(i*cellWidth,r.x-rx));
          refractionField[j*refractionColumns+i]+=wave*Math.min(1,overlap/Math.min(cellWidth,rx)*.8);
        }
      }
    }
  }
  function drawRunoffHighlights(t,width,rows,top,height){
    surfaceCtx.save();surfaceCtx.scale(width/w,rows/height);surfaceCtx.translate(0,-top);
    for(const r of waterRunoffs){
      if(r.opacity<.035)continue;
      const strength=r.strength;
      surfaceCtx.save();surfaceCtx.globalCompositeOperation='screen';
      surfaceCtx.lineCap='round';surfaceCtx.lineJoin='round';surfaceCtx.clip(r.path);
      for(let n=0;n<3;n++){
        const progress=(t*(.18+.22*strength)+n/3+r.from.phase*.16)%1;
        const index=progress*(r.points.length-1),i=Math.floor(index);
        const a=r.points[i],b=r.points[Math.min(r.points.length-1,i+1)],mix=index-i;
        const x=a.x+(b.x-a.x)*mix,y=a.y+(b.y-a.y)*mix;
        const depth=waterPerspective(y),rx=(4+depth*10)*Math.max(.7,w/1100);
        const ry=rx*(.1+.25*depth);
        const fade=Math.min(1,progress*5,(1-progress)*5);
        const glow=surfaceCtx.createRadialGradient(0,0,0,0,0,1);
        glow.addColorStop(0,`rgba(152,168,181,${.55*strength*fade})`);
        glow.addColorStop(1,'rgba(152,168,181,0)');
        surfaceCtx.save();surfaceCtx.translate(x,y);surfaceCtx.scale(rx,ry);surfaceCtx.fillStyle=glow;
        surfaceCtx.fillRect(-1,-1,2,2);surfaceCtx.restore();
      }
      surfaceCtx.restore();
    }
    surfaceCtx.restore();
  }
  function drawPuddleSurface(t){
    // Draw adjoining puddles into one mask so their reflections flow together
    // without extra outlines or a brighter double-layer at a join.
    const top=h*.74,height=h-top,width=Math.min(960,Math.ceil(w*.7));
    const rows=Math.min(refractionMaxRows,Math.max(36,Math.ceil(height*width/w)));
    if(waterMask.width!==width||waterMask.height!==rows){
      waterMask.width=waterSurface.width=width;
      waterMask.height=waterSurface.height=rows;
      maskT=-1;
    }
    rebuildWaterMask(width,rows,top,height,t);
    rippleRefraction(rows,top,height);

    surfaceCtx.clearRect(0,0,width,rows);
    surfaceCtx.fillStyle='#1c252c';surfaceCtx.fillRect(0,0,width,rows);
    // Refract the unlit, moving sky. The flash and bolt are added separately.
    if(skyView){
      const sw=skyReflection.width,sh=skyReflection.height;
      for(let y=0;y<rows;y+=2){
        const v=y/rows,depth=.18+.82*v;
        const sourceY=sh*(.85*(1-v)+.035);
        const wave=Math.sin(y*.34+t*7)*2+Math.sin(y*.91-t*4.7)*1.2;
        const offset=width*.015*Math.sin(y*.067+t*.5)+wave*depth;
        const sourceH=Math.max(1,sh*(.012+.015*v));
        surfaceCtx.globalAlpha=.95-.16*v;
        surfaceCtx.drawImage(skyReflection,0,sourceY,sw,sourceH,offset-width*.035,y,width*1.07,2);
        const part=width/refractionColumns;
        for(let i=0;i<refractionColumns;i++){
          const displacement=Math.max(-5,Math.min(5,refractionField[y*refractionColumns+i]));
          if(Math.abs(displacement)<.18)continue;
          const sourceX=(i*part-offset+width*.035-displacement*1.5)/(width*1.07)*sw;
          const sourceW=part/(width*1.07)*sw;
          if(sourceX<0||sourceX+sourceW>sw)continue;
          // Repaint only the column disturbed by an impact, not the rest of the sky.
          surfaceCtx.globalAlpha=(.95-.16*v)*Math.min(.65,Math.abs(displacement)*.3);
          surfaceCtx.drawImage(skyReflection,sourceX,sourceY,sourceW,sourceH,i*part,y,part,2);
        }
      }
      surfaceCtx.globalAlpha=1;
    }
    const tint=surfaceCtx.createLinearGradient(0,0,0,rows);
    tint.addColorStop(0,'rgba(22,28,34,.10)');
    tint.addColorStop(1,'rgba(13,17,21,.24)');
    surfaceCtx.fillStyle=tint;surfaceCtx.fillRect(0,0,width,rows);
    // Fresnel glints from the brighter cloud deck are strongest over a
    // shallow viewing angle. This low contrast sheen is clipped by the
    // graded asphalt mask below, exposing the stone relief at the edges.
    surfaceCtx.save();surfaceCtx.globalCompositeOperation='screen';
    const reflectedSky=surfaceCtx.createLinearGradient(0,0,0,rows);
    reflectedSky.addColorStop(0,'rgba(154,173,187,.15)');
    reflectedSky.addColorStop(.64,'rgba(151,168,184,.105)');
    reflectedSky.addColorStop(1,'rgba(133,150,164,.065)');
    surfaceCtx.fillStyle=reflectedSky;surfaceCtx.fillRect(0,0,width,rows);surfaceCtx.restore();

    for(const b of bolts){
      if(!b.light)continue;
      const source=b.leaderActive?b.leaderTip:b.cloudOnly?b.cloudCenter:b.type==='ground'?b.points.at(-1):b.points[Math.floor(b.points.length*.7)];
      const cx=source.x/w*width,reach=Math.max(.16*width,b.lightRadius/w*width*.75);
      surfaceCtx.save();
      const glowY=b.type==='ground'&&!b.leaderActive?(Math.max(top,source.y)-top)/height*rows:rows*.28;
      surfaceCtx.translate(cx,glowY);surfaceCtx.scale(1,Math.max(.01,rows/reach*.9));
      surfaceCtx.globalCompositeOperation='screen';
      const light=surfaceCtx.createRadialGradient(0,0,0,0,0,reach),color=b.tint.join(',');
      const power=b.light*(b.cloudOnly?.38:.57);
      light.addColorStop(0,`rgba(${color},${power})`);
      light.addColorStop(.42,`rgba(${color},${power*.48})`);
      light.addColorStop(1,`rgba(${color},0)`);
      surfaceCtx.fillStyle=light;surfaceCtx.fillRect(-reach,-reach,reach*2,reach*2);
      surfaceCtx.restore();
      if(!b.visible)continue;

      // Water slopes break the reflection into shifting horizontal fragments
      // rather than reproducing an undisturbed, continuous lightning bolt.
      surfaceCtx.save();surfaceCtx.globalCompositeOperation='screen';
      const channels=b.leaderActive?b.revealed:b.growthPaths;
      for(const channel of channels){
        const widthScale=channel.widthScale;
        for(let i=1;i<channel.points.length;i+=2){
          const q=channel.points[i];
          const reflectionY=b.type==='ground'&&!b.leaderActive?source.y+(source.y-q.y)*.52:top+height*Math.max(0,Math.min(1,1-q.y/h));
          const v=(reflectionY-top)/height;
          if(v<0||v>=1)continue;
          const yy=v*rows,xx=q.x/w*width;
          const roughness=.7+v*2.6;
          const col=Math.max(0,Math.min(refractionColumns-1,Math.floor(q.x/w*refractionColumns)));
          const displacement=refractionField[Math.floor(yy)*refractionColumns+col];
          const dx=(Math.sin(yy*.35+t*10)+Math.sin(yy*.9-t*6))*roughness+displacement;
          const len=(1+v*4+Math.sin(i*.9+t*2)*.5)*b.width*widthScale;
          const gleam=.18+.82*Math.pow(Math.max(0,Math.sin(yy*.73+t*7)),.7);
          surfaceCtx.fillStyle=`rgba(${color},${b.light*gleam*.66*widthScale})`;
          surfaceCtx.fillRect(xx+dx-len*.5,yy,len,Math.max(.6,.9+v));
        }
      }
      surfaceCtx.restore();
    }
    drawRunoffHighlights(t,width,rows,top,height);
    surfaceCtx.globalCompositeOperation='destination-in';
    surfaceCtx.drawImage(waterMask,0,0);
    surfaceCtx.globalCompositeOperation='source-over';
    ctx.save();ctx.globalAlpha=.91;ctx.drawImage(waterSurface,0,top,w,height);ctx.restore();
  }
  function drawWetGround(t){
    if(!groundTexture)return;ctx.save();drawGroundSurface();
    if(depthAtmosphere){drawPuddleSurface(t);ctx.restore();return;}
    for(const p of puddles){
      ctx.save();ctx.clip(p.path);ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.rx,p.ry);
      const water=ctx.createRadialGradient(0,0,0,0,0,1.2);
      water.addColorStop(0,'rgba(66,79,88,.16)');water.addColorStop(.5,'rgba(48,61,72,.09)');water.addColorStop(1,'rgba(36,46,56,0)');
      ctx.fillStyle=water;ctx.fillRect(-1.3,-1.3,2.6,2.6);ctx.restore();
      for(const b of bolts){
        if(!b.light||!b.visible)continue;
        ctx.strokeStyle=`rgba(${b.tint.join(',')},${b.light*p.reflect})`;ctx.lineWidth=Math.min(3,b.width)*.65;ctx.lineJoin='round';ctx.beginPath();for(let i=0;i<b.points.length;i+=2){const q=b.points[i],x=q.x+Math.sin(t*2.1+i*.37+p.phase)*3+Math.sin(t*.8+p.phase)*wind*.012,y=p.y-p.ry+(1-q.y/h)*p.ry*2; i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const groundVeils=Array.from({length:9},()=>({x:rand(-.2,1.2),y:rand(.87,.99),width:rand(.14,.3),height:rand(.025,.055),speed:rand(.003,.012),phase:rand(0,6.28),texture:Math.floor(rand(0,6))}));
  const blurredDrop=document.createElement('canvas');blurredDrop.width=blurredDrop.height=32;{const c=blurredDrop.getContext('2d'),g=c.createRadialGradient(16,16,1,16,16,15);g.addColorStop(0,'rgba(175,190,205,.35)');g.addColorStop(.35,'rgba(155,173,193,.22)');g.addColorStop(1,'rgba(155,173,193,0)');c.fillStyle=g;c.fillRect(0,0,32,32);}
  function drawGroundVeils(t,dt,light){ctx.save();for(const p of groundVeils){if(!reduced.matches)p.x+=(wind*.00009+p.speed)*dt;if(p.x>1.35)p.x=-.35;if(p.x<-.35)p.x=1.35;const strength=Math.min(1,Math.abs(wind)/160+squall*.25);ctx.globalAlpha=(.055+strength*.08+light*.045)*( .8+.2*Math.sin(t*.6+p.phase));ctx.drawImage(cloudTextures[p.texture],(p.x-p.width/2)*w,(p.y-p.height/2)*h,p.width*w,p.height*h);}ctx.restore();}
  // Public-domain field recordings: rain by ezwa, thunder by Mysid.
  // https://commons.wikimedia.org/wiki/File:Rain_(1).ogg
  // https://commons.wikimedia.org/wiki/File:Tonitrus.ogg
  const stormAudio=window.OWMOOSAStormAudio?new window.OWMOOSAStormAudio({
    rainUrl:'./assets/owmoosa-storm-rain.ogg',thunderUrl:'./assets/owmoosa-storm-thunder.ogg',volume:.72
  }):null;
  const soundPanel=document.createElement('div');soundPanel.className='storm-sound-panel';
  const soundButton=document.createElement('button');soundButton.type='button';
  soundButton.textContent='환경음 켜기';soundButton.setAttribute('aria-pressed','false');
  const volumeLabel=document.createElement('label');volumeLabel.className='storm-volume';volumeLabel.hidden=true;
  const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='100';volume.value='72';volume.setAttribute('aria-label','환경음 볼륨');
  volumeLabel.append(volume);soundPanel.append(soundButton,volumeLabel);frame.appendChild(soundPanel);
  if(!stormAudio||!(window.AudioContext||window.webkitAudioContext)){
    soundButton.textContent='환경음 지원 안 됨';soundButton.disabled=true;
  }
  soundButton.addEventListener('click',async()=>{
    if(!stormAudio||soundButton.disabled)return;
    soundButton.disabled=true;
    try{
      if(stormAudio.enabled)await stormAudio.disable();
      else await stormAudio.enable();
      const enabled=stormAudio.enabled;
      soundButton.setAttribute('aria-pressed',String(enabled));
      soundButton.textContent=enabled?'환경음 끄기':'환경음 켜기';
      volumeLabel.hidden=!enabled;
    }catch{
      await stormAudio.disable().catch(()=>{});
      soundButton.setAttribute('aria-pressed','false');soundButton.textContent='환경음 다시 켜기';volumeLabel.hidden=true;
    }finally{soundButton.disabled=false;}
  });
  volume.addEventListener('input',()=>stormAudio?.setVolume(Number(volume.value)/100));
  function stopThunder(){stormAudio?.cancelThunder();}
  function queueThunder(cloudOnly,x,strikeDistance,flashDelay=0){
    stormAudio?.thunder({cloudOnly,x:Math.max(-1,Math.min(1,x/Math.max(w,1)*2-1)),distance:strikeDistance,flashDelay});
  }
  function updateStormAudio(dt){
    if(!stormAudio)return;
    const measuredPan=rainCellWeight>0?rainCells.reduce((sum,cell)=>sum+cell.weight*(cell.x/Math.max(w,1)*2-1),0)/rainCellWeight:0;
    const frontPan=Math.max(-1,Math.min(1,stormWeather.center*2-1));
    const panRain=depthAtmosphere?measuredPan*.78+frontPan*.22:measuredPan;
    stormAudio.update({squall,wind,panRain,dt});
  }
  const rainProfiles=[
    {z:[.12,.3],speed:[335,535],alpha:[.105,.21],exposure:[.012,.019],width:[.55,.95]},
    {z:[.45,.85],speed:[720,1150],alpha:[.11,.27],exposure:[.012,.021],width:[.72,1.32]},
    {z:[1.05,1.35],speed:[1430,2000],alpha:[.15,.28],exposure:[.014,.023],width:[1.6,3.7]}
  ];
  // Cache a soft optical profile instead of stroking thousands of square
  // lines. The hot glint runs along the lower part of the shutter trail.
  const streaks=depthAtmosphere?Array.from({length:6},(_,index)=>{
    const strip=document.createElement('canvas');strip.width=16;strip.height=64;
    const c=strip.getContext('2d'),pixels=c.createImageData(16,64);
    const layer=index%3,lit=index>=3;
    const tint=lit?[234,244,255]:[173,189,205];
    for(let y=0;y<64;y++)for(let x=0;x<16;x++){
      const i=(y*16+x)*4,u=(x-7.5)/8,v=y/63;
      // The middle distance is in focus; foreground and horizon droplets
      // cross the lens outside that plane and spread into softer streaks.
      const focus=layer===2?2.7:layer===1?6.7:3.3;
      const profile=Math.exp(-u*u*focus)*smooth(v/.34)*smooth((1-v)/.16);
      const glint=.6+.4*Math.exp(-((v-.72)**2)*29);
      pixels.data.set(tint,i);pixels.data[i+3]=Math.round(255*profile*glint);
    }
    c.putImageData(pixels,0,0);return strip;
  }):[];
  function drawRainDrop(d,t,lights,ratio){
    if(d.x< -20||d.x>w+20||d.y<0)return;
    const entry=d.cloudBorn?smooth((d.y-d.birthY)/d.emerge):1;
    const exit=d.z>.72?1:smooth((d.ground-d.y)/(h*.08));
    const visible=entry*exit*cloudTransmission(d);
    if(visible<.025)return;
    const density=rainDensityAt(d.x,d.y);
    const distance=Math.max(.05,Math.min(1,1.14-d.z*.82));
    const transmission=airTransmission(distance,d.x,d.y,t,density);
    const light=rainLightAt(d.x,d.y,lights)*(.45+.55*transmission);
    const contrast=(.38+.65*squall)*(.72+.67*density);
    const highlight=.86+.14*Math.sin(d.phase+d.y*.028+t*4);
    const body=d.alpha*contrast*(.46+.54*transmission)*highlight;
    const flash=light*d.shine*(.14+.22*Math.min(1,d.z));
    const alpha=visible*d.focus*Math.min(.6,body+flash)*(d.layer===0?.93:1);
    if(alpha<.012)return;
    const length=d.fallSpeed*d.exposure;
    const width=d.width*(d.layer===2?2.82-d.focus:d.layer===0?2.02:1.76);
    ctx.setTransform(ratio,0,ratio*d.vx/d.fallSpeed,ratio,d.x*ratio,d.y*ratio);
    ctx.globalAlpha=alpha;
    ctx.drawImage(streaks[d.layer+(light>.25?3:0)],-width*.5,-length,width,length);
  }
  function drop(initial=false,layer){
    if(depthAtmosphere){
      // Preserve each particle's layer on respawn so fast foreground rain stays sparse.
      if(layer===undefined){const depth=Math.random();layer=depth<.53?0:depth<.955?1:2;}
      const p=rainProfiles[layer];
      const source=cloudRainSource(layer),birthY=source?source.y:rand(-130,-10);
      const intensity=smooth((squall-.53)/1.02);
      const wait=!initial&&Math.random()>.24+.74*intensity?rand(.12,1.12)*(.15+.85*(1-intensity)):0;
      const speed=rand(...p.speed),diameter=rand(...p.width);
      const z=rand(...p.z);
      // Screen-space bands follow the ground projection from the far horizon
      // to the low camera; adjacent depth layers overlap naturally.
      const ground=h*(layer===0?rand(.688,.823):layer===1?rand(.795,.955):rand(.918,.995));
      return{layer,x:source?source.x:rand(-w*.14,w*1.14),y:initial?rand(Math.max(0,birthY),ground):birthY,
        birthY,cloudBorn:!!source,emerge:source?source.fade:1,z,speed,ground,alpha:rand(...p.alpha),
        exposure:rand(...p.exposure),width:diameter,vx:source?source.vx:wind*(.5+z),phase:rand(0,6.28),shine:rand(.48,1.38),
        wait,focus:layer===2?rand(.22,.73):1,fallSpeed:speed};
    }
    const sizeBoost=1+Math.pow(Math.random(),2.4)*1.15;const z=Math.random()<.2?rand(.8,1.3):rand(.12,.85);return{x:rand(-w*.25,w*1.25),y:initial?rand(0,h):rand(-130,-10),z,speed:rand(650,1100)*( .35+z),ground: h-rand(3,Math.min(90,h*.15)),alpha:rand(.12,.26),exposure:rand(.003,.009),width:(rand(.25,.5)+z*.65)*sizeBoost*1.2,vx:0,phase:rand(0,6.28),shine:rand(.6,1.7)};
  }
  function resize(){
    const b=frame.getBoundingClientRect();w=b.width;h=b.height;
    if(!w||!h){restart();return;}
    const d=Math.min(devicePixelRatio||1,2);
    canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0);
    clouds=Array.from({length:18},cloud);
    if(depthAtmosphere)updateRainCells(reduced.matches?0:last*.001);
    // Fine rain in the distance is already drawn by the curtain pass.
    const count=depthAtmosphere?Math.min(7600,Math.max(1950,Math.round(w*h/193))):
      Math.floor(Math.floor(Math.min(3400,Math.max(950,Math.floor(w*h/480)))*2.5)*1.2);
    rain=Array.from({length:count},()=>drop(true));
    spray=[];ripples=[];crowns=[];impactMist=[];impactCredit=0;
    mist=Array.from({length:7},()=>({x:rand(-.2,1.2),y:rand(.45,1),radius:rand(.12,.3),phase:rand(0,6.28),speed:rand(.008,.024),alpha:rand(.025,.075)}));
    prepareGround();restart();
  }
  function fracture(a,b,rough,depth){if(!depth)return[a,b];const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1,offset=rand(-rough,rough),u=rand(.4,.6);const mid={x:a.x+dx*u-dy/length*offset,y:a.y+dy*u+dx/length*offset,z:a.z+(b.z-a.z)*u+rand(-.035,.035)};return fracture(a,mid,rough*.53,depth-1).slice(0,-1).concat(fracture(mid,b,rough*.53,depth-1));}
  function projectBolt(p){const perspective=1/(1+Math.max(-.35,p.z)*.38);return{x:w*.5+(p.x-w*.5)*perspective,y:h*.22+(p.y-h*.22)*perspective,z:p.z,perspective};}
  function legacyStrike(time,echo=false){if(bolts.length>=32){if(!echo)nextStrike=time+240/.7;return;}
    const mode=Math.random(),start={x:rand(w*.12,w*.88),y:rand(-30,h*.16),z:rand(.5,1.6)},side=start.x<w*.5?1:-1;
    const end=mode<.5?{x:start.x+rand(-w*.3,w*.3),y:rand(h*.7,h),z:rand(-.2,1.5)}:mode<.85?{x:start.x+side*rand(w*.35,w*.7),y:rand(h*.12,h*.55),z:rand(.1,2)}:{x:start.x+rand(-w*.28,w*.28),y:rand(h*.4,h*.8),z:rand(-.35,-.1)};
    const world=fracture(start,end,rand(30,75),7),points=world.map(projectBolt),branches=[];
    for(let i=12;i<world.length-12;i+=9){if(Math.random()<.5){const p=world[i],direction=Math.random()<.5?-1:1,angle=rand(-.8,1.1),length=rand(60,Math.min(w*.26,280));branches.push(fracture(p,{x:p.x+direction*Math.cos(angle)*length,y:p.y+Math.sin(angle)*length,z:p.z+rand(-.65,.85)},rand(12,28),5).map(projectBolt));}}
    const durationScale=rand(1,1.8),widthScale=echo?rand(.85,1.25):rand(1.25,1.9);
    const palette=[[213,225,255],[226,220,255],[235,240,255],[220,231,250],[241,244,255],[207,224,248],[232,223,249],[246,239,229],[195,218,255],[217,207,250],[224,237,255],[250,231,211],[242,230,252],[228,246,249]];
    const tint=palette[Math.floor(rand(0,palette.length))].map(v=>Math.max(0,Math.min(255,v+Math.round(rand(-7,7)))));
    const pulses=[{at:0,power:rand(.75,1),decay:rand(95,150)*durationScale}];let at=0;const pulseCount=Math.floor(rand(1,3));for(let i=0;i<pulseCount;i++){at+=rand(210,390)*durationScale;pulses.push({at,power:rand(.35,.7),decay:rand(70,125)*durationScale});}
    const cloudOnly=Math.random()<.28,cloudCenter={x:rand(w*.15,w*.85),y:rand(h*.04,h*.24)},lightRadius=rand(.22,.42)*Math.max(w,h);
    if(!echo)queueThunder(cloudOnly,cloudOnly?cloudCenter.x:points[0].x);
    bolts.push({cloudOnly,cloudCenter,lightRadius,cloudPhase:rand(0,6.28),tint,points,branches,born:time,pulses,life:at+rand(850,1200)*durationScale,width:rand(.7,1.8)*widthScale*1.2,strength:echo?rand(.4,.65):rand(.65,.9),visible:!cloudOnly});if(!echo){nextStrike=time+at+rand(1800,3400);if(Math.random()<.5){const companions=Math.floor(rand(1,4));for(let i=0;i<companions;i++)legacyStrike(time+rand(70,230)*(i+1),true);}}
  }
  // A discharge takes a jagged, multi-scale route, with many small bends and a
  // few pronounced course changes. Endpoints remain fixed at each junction.
  function lightningFracture(a,b,rough,minStep=3,depth=0){
    const dx=b.x-a.x,dy=b.y-a.y,planar=Math.hypot(dx,dy)||1;
    const depthScale=Math.min(w,h)*.65;
    const length=Math.hypot(planar,(b.z-a.z)*depthScale);
    if(length<minStep||depth>=11)return[a,b];
    const u=rand(.35,.65),offset=planar*rough*rand(-1,1)*(Math.random()<.14?1.55:1);
    const z=a.z+(b.z-a.z)*u+rand(-.8,.8)*length/depthScale*rough;
    const mid={x:a.x+dx*u-dy/planar*offset,y:a.y+dy*u+dx/planar*offset,z:Math.max(-.35,Math.min(1.3,z))};
    return lightningFracture(a,mid,rough*.93,minStep,depth+1).slice(0,-1)
      .concat(lightningFracture(mid,b,rough*.93,minStep,depth+1));
  }
  function lightningPath(world,points,parent=null,forkIndex=0){
    const order=parent?parent.order+1:0;
    const lengths=[0],times=[0],depthScale=Math.min(w,h)*.65;
    for(let i=1;i<world.length;i++){
      const a=world[i-1],b=world[i];
      const length=Math.hypot(b.x-a.x,b.y-a.y,(b.z-a.z)*depthScale);
      lengths.push(lengths[i-1]+length);
      // The ionised tip moves at an uneven rate, with brief hesitations.
      times.push(times[i-1]+length*rand(.55,1.55)*(Math.random()<.07?2.7:1));
    }
    const depth=points.reduce((sum,p)=>sum+p.z,0)/points.length;
    const widthScale=parent?parent.widthScale*rand(.36,.69):1;
    return{world,points,parent,forkIndex,order,depth,widthScale,lengths,times,start:0,duration:0};
  }
  function lightningFork(parent,span){
    const p=Math.floor(rand(.12,.86)*(parent.world.length-1));
    const start=parent.world[p],before=parent.world[Math.max(0,p-4)],after=parent.world[Math.min(parent.world.length-1,p+4)];
    const tangent=Math.atan2(after.y-before.y,after.x-before.x);
    const side=Math.random()<.5?-1:1;
    const angle=tangent+side*(Math.random()<.20?rand(1.6,2.4):rand(.48,1.5));
    const length=span*rand(.12,.36)*rand(.62,1);
    // Choose an independent direction along the camera's depth axis. A fork
    // toward the viewer expands and brightens; a distant fork recedes in haze.
    const depthShift=(Math.random()<.5?-1:1)*rand(.16,.59)*Math.min(1,length/(Math.min(w,h)*.13));
    const end={x:Math.max(-w*.2,Math.min(w*1.2,start.x+Math.cos(angle)*length)),
      y:Math.max(-h*.08,Math.min(Math.max(start.y,h*.67),start.y+Math.sin(angle)*length)),
      z:Math.max(-.35,Math.min(1.3,start.z+depthShift))};
    const world=lightningFracture(start,end,rand(.15,.29),2.9);
    const points=world.map(projectBolt);
    points[0]=parent.points[p];
    return lightningPath(world,points,parent,p);
  }
  function planLightningGrowth(b,world,span,leaderDuration){
    const root=lightningPath(world,b.points);
    const paths=[root];
    const count=Math.round(rand(b.type==='ground'?5:4,b.type==='ground'?13:11));
    for(let i=0;i<count;i++){
      const branch=lightningFork(root,span);paths.push(branch);
      if(branch.points.length>12&&Math.random()<.70){
        const sub=lightningFork(branch,branch.lengths.at(-1)*1.25);paths.push(sub);
        if(sub.points.length>9&&Math.random()<.35)paths.push(lightningFork(sub,sub.lengths.at(-1)*1.15));
      }
    }
    for(const path of paths){
      const total=path.times.at(-1)||1;
      if(path.parent){
        // Child channels can only start after the parent tip passes their fork.
        const parent=path.parent;
        const arrival=parent.start+parent.times[path.forkIndex];
        const remaining=leaderDuration-arrival;
        path.start=arrival+Math.min(remaining*.16,rand(.015,.06)*leaderDuration);
        const travel=path.lengths.at(-1)/Math.max(1,root.lengths.at(-1))*leaderDuration*rand(.8,1.65);
        path.duration=Math.min(leaderDuration-path.start,Math.max(leaderDuration*.075,travel));
      }else path.duration=leaderDuration;
      path.times=path.times.map(time=>time/total*path.duration);
    }
    b.growthPaths=paths;
    b.branches=paths.slice(1).map(path=>path.points);
  }
  function revealedLightningPaths(b,age){
    const visible=[];
    for(const path of b.growthPaths){
      const elapsed=age-path.start;
      if(elapsed<=0)continue;
      if(elapsed>=path.duration){visible.push(path);continue;}
      let low=0,high=path.times.length-1;
      while(high-low>1){const mid=(low+high)>>1;if(path.times[mid]<=elapsed)low=mid;else high=mid;}
      const a=path.points[low],c=path.points[high];
      const u=(elapsed-path.times[low])/Math.max(.001,path.times[high]-path.times[low]);
      const tip={x:a.x+(c.x-a.x)*u,y:a.y+(c.y-a.y)*u,z:a.z+(c.z-a.z)*u,perspective:a.perspective+(c.perspective-a.perspective)*u};
      visible.push({...path,points:[...path.points.slice(0,low+1),tip]});
    }
    return visible;
  }
  // A brief flash and a channel carrying a continuing current should not
  // have the same fade. Pick the timing once, independently of frame rate.
  function addStroke(b,at,power){
    const duration=Math.random(),rise=rand(3,8);
    const decay=duration<.26?rand(40,64):duration<.78?rand(68,115):rand(125,182);
    const peak=rise*Math.log1p(decay/rise);
    b.pulses.push({at,power,rise,decay,peak});
    b.life=Math.max(b.life,at+Math.max(740,decay*5.5));
  }
  function makeDischarge(time,type,x,y,distance,secondary=false,group=null){
    const size=1-.42*distance;
    const start={x:Math.max(w*.09,Math.min(w*.91,x)),y:Math.max(h*.065,Math.min(h*.27,y)),z:.05+distance*.3};
    const side=group?.direction??(Math.random()<.72?(start.x<w*.5?1:-1):(Math.random()<.5?-1:1));
    let end;
    if(type==='ground'){
      const z=Math.max(-.25,Math.min(.95,start.z+rand(-.24,.38)));
      // Aim in screen space so that even a distant bolt reaches the horizon.
      const contact=rand(.747,.77)-.065*distance;
      const slant=group?side*rand(.055,.23):rand(-.23,.23);
      end={x:Math.max(w*.06,Math.min(w*.94,start.x+slant*Math.min(w,h)*size)),
        y:h*(.22+(contact-.22)*(1+z*.38)),z};
    }else{
      end={x:Math.max(-w*.18,Math.min(w*1.18,start.x+side*rand(.34,.88)*Math.max(start.x,w-start.x))),
        y:h*rand(.10,.39),z:Math.max(-.28,Math.min(1.1,start.z+rand(-.32,.55)))};
    }
    const span=Math.hypot(end.x-start.x,end.y-start.y);
    const world=type==='sheet'?[start,end]:lightningFracture(start,end,rand(.17,.32));
    const points=world.map(projectBolt);
    const palette=[[229,238,255],[220,230,252],[244,244,255],[227,223,250],[244,238,231]];
    const tint=palette[Math.floor(rand(0,palette.length))];
    const b={type,distance,cloudOnly:type==='sheet',cloudCenter:{x:points[0].x,y:points[0].y},
      lightRadius:(.22+.28*(1-distance))*Math.max(w,h),cloudPhase:rand(0,6.28),tint,points,branches:[],born:time,
      pulses:[],life:0,width:rand(1.8,3.1)*size,strength:rand(.87,1)*(1-.35*distance),visible:type!=='sheet'};
    // Mix nearly instantaneous flashes with slower, clearly advancing leaders.
    const growing=b.visible&&Math.random()<(secondary?.48:.67);
    const leaderDuration=growing?(Math.random()<.24?rand(410,620):rand(220,410)):rand(34,82);
    if(type==='ground'&&!growing&&!secondary&&Math.random()<.65)attachPhotoLightning(b);
    if(b.visible){
      // Keep the photographed main channel aligned with its traced leader.
      const channel=b.photo?b.points.map(p=>({x:w*.5+(p.x-w*.5)/p.perspective,y:h*.22+(p.y-h*.22)/p.perspective,z:p.z})):world;
      planLightningGrowth(b,channel,span,leaderDuration);
    }
    addStroke(b,leaderDuration+rand(8,21),group?.power??(secondary?rand(.52,.81):rand(.9,1)));
    if(group){
      // Each leader has its own duration and starts at a different instant,
      // but actual return-stroke peaks briefly coincide across the sky.
      b.born=group.peak-(b.pulses[0].at+b.pulses[0].peak)+group.offset;
      b.eventPeak=group.peak;
      b.groupIndex=group.index;b.groupSize=group.size;b.clusterPrimary=true;
      b.strength*=group.strength;
      b.width*=group.width;
      b.lightRadius*=group.radius;
    }
    bolts.push(b);
    return b;
  }
  function lightningGroupSize(storm){
    const n=Math.random();
    return n<.41-.12*storm?1:n<.75-.10*storm?2:n<.94-.06*storm?3:4;
  }
  function strike(time){
    if(!depthAtmosphere){legacyStrike(time);return;}
    if(bolts.length>=7){nextStrike=time+900;return;}
    const charge=stormWeather.charge;
    const storm=smooth((charge-.25)/1.10);
    const stormDistance=stormWeather.distance;
    const stage=stormStage;
    const source=cloudRainSource(1);
    const ground=Math.random()<(.35+.43*storm);
    const size=Math.min(lightningGroupSize(storm),Math.max(1,8-bolts.length));
    // A single discharge keeps its usual response. For multi-channel events,
    // distribute origins across separate sky regions and stagger leaders.
    const peak=size>1?time+rand(685,780):null;
    const origins=Array.from({length:size},(_,i)=>(i+.5)/size*w);
    const center=Math.max(.11,Math.min(.89,stormWeather.center))*w;
    const sourceX=source?.x??Math.max(w*.11,Math.min(w*.89,center+rand(-.32,.32)*w));
    if(size>1)origins.sort((a,b)=>Math.abs(a-sourceX)-Math.abs(b-sourceX));
    const group=[];
    for(let index=0;index<size;index++){
      const type=(index===0?ground:Math.random()<(.48+.29*storm))?'ground':'cloud';
      const x=size===1?sourceX:origins[index]+rand(-.065,.065)*w;
      const y=index===0?source?.y??rand(h*.07,h*.21):rand(h*.07,h*.24);
      // Spread the depth so multiple strokes read as separate 3D discharges.
      const minimumDistance=stage==='lull'?.62:type==='ground'?.08:.22;
      const distance=Math.max(minimumDistance,Math.min(.94,stormDistance+(index===0?rand(-.24,.24):rand(-.31,.36))));
      const direction=Math.random()<.5?-1:1;
      const config=size>1?{peak,offset:index===0?0:rand(-24,27),index,size,direction,
        power:index===0?rand(.89,1):rand(.67,.94),
        strength:index===0?1:rand(.77,.98)/Math.pow(size-1,.17),
        width:index===0?1:rand(.71,1.04),radius:1/Math.pow(size,.23)}:null;
      const b=makeDischarge(time,type,x,y,distance,index>0,config);
      if(!config){b.clusterPrimary=true;b.groupIndex=0;b.groupSize=1;b.eventPeak=b.born+b.pulses[0].at+b.pulses[0].peak;}
      group.push(b);
    }
    const main=group[0];
    // One thunder roll per event, based on its nearest channel. Do not stack
    // independent thunder voices for each branch or synchronized return.
    const nearest=group.reduce((a,b)=>a.distance<=b.distance?a:b);
    const delay=Math.max(0,(nearest.born+nearest.pulses[0].at-time)/1000);
    queueThunder(nearest.type!=='ground',nearest.cloudCenter.x,nearest.distance,delay);
    let channel=main,at=Math.max(...group.map(b=>b.born+b.pulses[0].at-time));
    const roll=Math.random(),count=roll<.32-.12*storm?1:roll<.78-.16*storm?2:3;
    for(let i=1;i<count;i++){
      at+=Math.random()<.54?rand(145,295):rand(310,615);
      if(size>1||bolts.length>=8||Math.random()<.52){
        // Return strokes follow the same ionised path, reflections included.
        if(size>1)channel=group[Math.floor(Math.random()*group.length)];
        addStroke(channel,time+at-channel.born,rand(.47,.94));
      }else{
        const anchor=channel.type==='cloud'?channel.points.at(-1):channel.cloudCenter;
        const dir=anchor.x<w*.5?1:-1;
        const variety=Math.random(),type=variety<.28?'sheet':variety<.62?'cloud':'ground';
        const x=anchor.x+dir*w*rand(.08,.34),y=anchor.y+rand(-.08,.07)*h;
        const distance=type==='sheet'?rand(.55,.98):Math.min(.94,main.distance+rand(.02,.25));
        const next=makeDischarge(time+at,type,x,y,distance,true);
        at+=next.pulses[0].at;
        if(next.visible)channel=next;
      }
    }
    // Leave room after the last stroke. Rain makes short intervals more
    // likely, with occasional longer pauses between clusters.
    const pace=Math.random();
    const interval=stage==='peak'?
      (pace<.70?rand(1300,2100):rand(2050,2680)):
      stage==='lull'?(pace<.48?rand(3300,4700):rand(4400,6900)):
      pace<.21+.24*storm?rand(1350,2020):pace<.76+.15*storm?rand(2050,3180):rand(3350,4500);
    nextStrike=time+Math.max(at+1100,interval);
  }
  function cursorHit(x0,y0,x1,y1,cx,cy,r){const dx=x1-x0,dy=y1-y0,ox=x0-cx,oy=y0-cy,a=dx*dx+dy*dy;if(a<.00001)return null;const b=2*(ox*dx+oy*dy),c=ox*ox+oy*oy-r*r,disc=b*b-4*a*c;if(c<0||disc<0)return null;const u=(-b-Math.sqrt(disc))/(2*a);return u>=0&&u<=1?{x:x0+dx*u,y:y0+dy*u}:null;}
  function splash(x,y,power){if(spray.length>260)return;for(let i=0;i<Math.floor(rand(2,5));i++)spray.push({x,y,vx:rand(-80,80)*power,vy:rand(-180,-45)*power,life:rand(.4,.85),age:0,size:rand(.4,1.5),alpha:rand(.18,.5)});}
  let crowns=[],impactMist=[],impactCredit=0,photoSplash=null;
  const clamp01=value=>Math.max(0,Math.min(1,value));
  const impactPerspective=y=>Math.pow(clamp01((y/h-.665)/.335),1.1);
  // Soft, small light-catching crowns. A photographic texture enriches the
  // rim when available; the procedural frames preserve the complete effect
  // when the file is unavailable, and never need to be redrawn per impact.
  const crownFrames=depthAtmosphere?Array.from({length:8},(_,index)=>{
    const texture=document.createElement('canvas');texture.width=96;texture.height=60;
    const c=texture.getContext('2d'),progress=index/7;
    const center=48,base=48,rx=17+24*progress,ry=rx*.18;
    const height=4+19*Math.sin(progress*Math.PI*.9);
    const wave=a=>.65+.25*Math.sin(a*7+.7)+.1*Math.cos(a*11);
    const top=a=>({x:center+Math.cos(a)*rx,
      y:base+Math.sin(a)*ry-height*wave(a)});
    c.beginPath();
    for(let i=0;i<=72;i++){const p=top(i/72*Math.PI*2);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);}
    for(let i=72;i>=0;i--){const a=i/72*Math.PI*2;c.lineTo(center+Math.cos(a)*rx*.67,base+Math.sin(a)*ry*.67);}
    c.closePath();
    const body=c.createLinearGradient(0,base-height,0,base+ry);
    body.addColorStop(0,'rgba(197,216,232,.52)');body.addColorStop(.53,'rgba(116,142,161,.13)');body.addColorStop(1,'rgba(179,199,215,.29)');
    c.fillStyle=body;c.fill();
    c.lineJoin='round';c.strokeStyle='rgba(218,233,244,.58)';c.lineWidth=.85;c.beginPath();
    for(let i=0;i<=72;i++){const p=top(i/72*Math.PI*2);i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y);}
    c.stroke();
    c.beginPath();c.ellipse(center,base,rx*.7,ry*.7,0,0,Math.PI*2);
    c.strokeStyle='rgba(175,198,218,.46)';c.lineWidth=.75;c.stroke();
    return texture;
  }):[];
  const microMistTexture=document.createElement('canvas');
  microMistTexture.width=96;microMistTexture.height=40;
  {
    const c=microMistTexture.getContext('2d');
    const pixels=c.createImageData(96,40);
    for(let y=0;y<40;y++)for(let x=0;x<96;x++){
      const u=(x-47.5)/48,v=(y-20)/20,i=(y*96+x)*4;
      const mass=Math.max(0,1-u*u-v*v);
      const cloud=.64+.16*Math.sin(x*.19+y*.44)+.12*Math.sin(x*.41-y*.31);
      pixels.data[i]=170;pixels.data[i+1]=188;pixels.data[i+2]=207;
      pixels.data[i+3]=Math.round(150*mass*mass*cloud);
    }
    c.putImageData(pixels,0,0);
  }
  function loadPhotoSplash(){
    if(!depthAtmosphere)return;
    const photo=new Image();
    photo.onload=()=>{photoSplash=photo;};
    photo.src='./assets/owmoosa-storm-splash.webp';
  }
  function waterAtImpact(x,y,puddle){
    return waterDepthAt(x,y,puddle||null);
  }
  function createRipple(puddle,x,y,impact,secondary=false){
    if(!puddle||ripples.length>=155)return;
    const depth=impactPerspective(y),scale=.24+.88*depth;
    ripples.push({puddle,x,y,age:0,depth:waterPerspective(y),life:secondary?rand(.28,.50):rand(.53,1.05),
      radius:(secondary?rand(5,11):rand(14,33))*Math.sqrt(impact)*scale,
      phase:rand(0,6.28),strength:(secondary?rand(.16,.40):rand(.45,1))*Math.min(1,impact+.14)});
  }
  function createCrown(x,y,depth,wet,impact){
    if(crowns.length>=120)return;
    const scale=(.23+.77*depth)*Math.max(.68,Math.min(1.3,Math.sqrt(h/800)));
    const radius=rand(4.8,10)*scale*Math.sqrt(impact)*(.68+.50*wet);
    crowns.push({x,y,depth,wet,impact,radius,age:0,life:rand(.13,.23)*(1+.32*wet),
      flip:Math.random()<.5?-1:1,photo:Math.random()<.75,squat:rand(.83,1.14),alpha:rand(.50,.8)});
  }
  function createImpactMist(x,y,depth,impact){
    if(impactMist.length>=65)return;
    const width=rand(18,52)*(.35+.65*depth)*Math.max(.72,Math.min(1.3,h/800));
    impactMist.push({x,y:y-rand(.3,2),depth,age:0,life:rand(.50,1.13),
      width,height:width*rand(.19,.34),vx:rand(-12,12),alpha:rand(.07,.15)*Math.sqrt(impact)});
  }
  function drawGroundMicroMist(t,dt,lights){
    if(!depthAtmosphere)return;
    impactMist=impactMist.filter(p=>p.age<p.life);
    ctx.save();
    for(const p of impactMist){
      if(!reduced.matches){
        p.age+=dt;
        const target=rainWindAt(p.x,p.y,t)*.36;
        p.vx+=(target-p.vx)*Math.min(1,dt*3);
        p.x+=p.vx*dt;p.y-=dt*(2+.8*p.depth);
      }
      const u=clamp01(p.age/p.life),fade=smooth(u/.19)*Math.pow(1-u,1.45);
      const light=rainLightAt(p.x,p.y,lights);
      const width=p.width*(.68+1.15*u),height=p.height*(.7+.8*u);
      ctx.globalAlpha=Math.min(.44,p.alpha*(1+2*light))*fade;
      ctx.drawImage(microMistTexture,p.x-width*.5,p.y-height*.86,width,height);
    }
    ctx.restore();
  }
  function drawCrowns(dt,lights){
    if(!depthAtmosphere)return;
    crowns=crowns.filter(c=>c.age<c.life);
    ctx.save();
    for(const crown of crowns){
      if(!reduced.matches)crown.age+=dt;
      const u=clamp01(crown.age/crown.life);
      const light=rainLightAt(crown.x,crown.y,lights);
      const fade=smooth(u/.12)*Math.pow(1-u,.95);
      if(fade<=0)continue;
      const spread=crown.radius*(.55+1.05*smooth(u));
      const rise=.42+.69*Math.sin(Math.PI*Math.pow(u,.74));
      const width=spread*2.65,height=width*.60*rise*crown.squat;
      ctx.save();ctx.translate(crown.x,crown.y);ctx.scale(crown.flip,1);
      ctx.globalAlpha=Math.min(.94,crown.alpha*fade*(.95+1.24*light));
      if(photoSplash&&crown.photo&&crown.depth>.13){
        ctx.drawImage(photoSplash,-width*.49,-height*.91,width,height);
      }else{
        const frame=crownFrames[Math.min(crownFrames.length-1,Math.floor(u*crownFrames.length))];
        ctx.drawImage(frame,-width*.5,-height*.8,width,height);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function depthGroundSplash(d,y){
    if(d.x<-8||d.x>w+8||y<h*.66||y>h)return;
    const depth=impactPerspective(y),puddle=puddleAt(d.x,y);
    const wet=clamp01(waterAtImpact(d.x,y,puddle));
    const density=rainDensityAt(d.x,y);
    const impact=(.34+.66*Math.min(1.4,d.width/1.4))*Math.min(1.5,Math.sqrt(squall));
    if(puddle)puddle.wetness=Math.min(.23,puddle.wetness+.003*d.z);
    if(puddle&&Math.random()<.1+.24*depth+.14*wet)createRipple(puddle,d.x,y,impact);
    // Reservoir-style budget keeps dense storms coherent at all resolutions.
    // Take only a fraction of the visual rain contacts, with distant drops
    // favoring fine spray and nearer heavier drops producing visible crowns.
    const probability=(.034+.13*depth+.08*wet)*(.48+.55*squall)*(.48+.84*density);
    if(impactCredit<1||Math.random()>probability)return;
    impactCredit--;
    if(depth>.5)stormAudio?.splash({x:Math.max(-1,Math.min(1,d.x/w*2-1)),depth,impact:Math.min(1.4,impact)*(.58+.42*wet)});
    if(Math.random()<(.30+.43*depth+.27*wet))createCrown(d.x,y,depth,wet,impact);
    if(Math.random()<.16+.17*density)createImpactMist(d.x,y,depth,impact);
    if(spray.length>=410)return;
    const count=Math.min(410-spray.length,Math.floor(rand(2,5)+3*wet));
    // Fragments follow ballistic arcs and inherit a little horizontal wind.
    // Include floor-plane travel so their secondary contacts hit new locations.
    const scale=(.22+.78*depth)*Math.max(.68,Math.min(1.3,Math.sqrt(h/800)));
    for(let j=0;j<count;j++){
      const angle=rand(0,Math.PI*2),speed=rand(13,49)*Math.sqrt(impact)*scale;
      const rise=rand(31,94)*Math.sqrt(impact)*scale;
      spray.push({kind:'ground',x:d.x,y,vx:Math.cos(angle)*speed+d.vx*.12,
        planeY:y,planeV:Math.sin(angle)*speed*.32,
        elevation:.1,vy:-rise,gravity:rand(520,710)*scale,life:rand(.34,.65),age:0,
        size:rand(.32,1.08)*scale,alpha:rand(.23,.55),depth,impact,wet,bounces:0});
    }
  }
  function updateGroundFragment(p,dt,t){
    const gravity=p.gravity;
    const previousV=p.vy,previousHeight=p.elevation,previousX=p.x,previousY=p.planeY;
    const shift=rainWindAt(p.x,p.planeY,t)*.035;
    p.vx+=(shift-p.vx)*Math.min(1,dt*.77);
    p.x+=p.vx*dt;
    p.planeY+=p.planeV*dt;
    p.planeV*=Math.exp(-dt*1.1);
    p.elevation-=previousV*dt+gravity*dt*dt*.5;
    p.vy=previousV+gravity*dt;
    if(p.elevation<=0&&p.vy>0){
      const contactTime=(Math.sqrt(previousV*previousV+2*gravity*Math.max(0,previousHeight))-previousV)/gravity;
      const fraction=clamp01(contactTime/Math.max(dt,.0001));
      p.x=previousX+(p.x-previousX)*fraction;
      p.planeY=previousY+(p.planeY-previousY)*fraction;
      p.vy=previousV+gravity*Math.min(dt,Math.max(0,contactTime));
      const y=Math.max(h*.66,Math.min(h,p.planeY));
      const puddle=puddleAt(p.x,y),wet=clamp01(waterAtImpact(p.x,y,puddle));
      if(puddle&&Math.random()<.24)createRipple(puddle,p.x,y,p.impact*.22,true);
      if(!p.bounces&&p.vy>10&&Math.random()<.28+.24*wet){
        // A bounced fragment is smaller and has less kinetic energy. It
        // cannot launch indefinitely; the next contact is absorbed.
        p.bounces++;
        p.elevation=.05;p.vy=-p.vy*rand(.19,.34);
        p.vx*=.52;p.planeV*=.52;p.size*=.68;p.alpha*=.67;
        p.life=Math.max(p.life,p.age+.12);
      }else{
        if(wet>.2&&Math.random()<.16)createImpactMist(p.x,y,p.depth,p.impact*.26);
        p.age=p.life;return;
      }
    }
    p.y=p.planeY-Math.max(0,p.elevation);
  }
  function updateAndDrawSpray(dt,t,lights){
    spray=spray.filter(p=>p.age<p.life);
    for(const p of spray){
      if(!reduced.matches){
        p.age+=dt;
        if(p.kind==='ground')updateGroundFragment(p,dt,t);
        else{
          p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=620*dt;p.vx*=Math.exp(-dt*.8);
          if(p.ground!==undefined&&p.y>=p.ground&&p.vy>0){p.y=p.ground;if(!p.bounced){p.vy*=-rand(.18,.32);p.vx*=.6;p.size*=.7;p.bounced=true;}else p.age=p.life;}
          if(p.slide){
            if(mouse.active){
              p.hold=Math.max(0,(p.hold||0)-dt);p.angular+=Math.max(.2,Math.abs(Math.cos(p.angle)))*4*dt;
              if(p.hold===0||p.size>2.8)p.angle+=p.side>0?p.angular*dt:-p.angular*dt;
              p.x=mouse.x+Math.cos(p.angle)*18;p.y=mouse.y+Math.sin(p.angle)*18;
              const bottom=p.side>0?p.angle>=Math.PI*.43:p.angle<=-Math.PI*1.43;
              if(bottom){p.slide=false;p.x=mouse.x+Math.cos(p.angle)*18;p.y=mouse.y+17;p.vx=mouse.vx*.12+rand(-12,12);p.vy=rand(35,65);}
            }else p.slide=false;
          }
        }
      }
      if(p.age>=p.life)continue;
      const fade=Math.max(0,1-p.age/p.life);
      const light=p.kind==='ground'?rainLightAt(p.x,p.y,lights):0;
      ctx.fillStyle=`rgba(208,226,245,${Math.min(.85,p.alpha*fade*(1+.82*light))})`;
      ctx.beginPath();ctx.ellipse(p.x,p.y,Math.max(.16,p.size*.7),Math.max(.2,p.size*(p.vy>100?1.5:1)),Math.atan2(-p.vx,Math.max(1,p.vy)),0,Math.PI*2);ctx.fill();
    }
  }
  function groundSplash(d,y){
    if(depthAtmosphere){depthGroundSplash(d,y);return;}
    const puddle=puddleAt(d.x,y);
    stormAudio?.splash({x:Math.max(-1,Math.min(1,d.x/Math.max(w,1)*2-1)),depth:waterPerspective(y),impact:Math.min(1,d.speed/1600)*(puddle?1:.58)});
    if(depthAtmosphere&&puddle)puddle.wetness=Math.min(.23,puddle.wetness+.003*d.z);
    if(puddle&&ripples.length<(depthAtmosphere?155:100)){
      const depth=depthAtmosphere?waterPerspective(y):0;
      const distanceScale=depthAtmosphere?.45+.75*depth:1;
      ripples.push({puddle,x:d.x,y,age:0,depth,life:depthAtmosphere?rand(.53,1.05):rand(.45,.95),
        radius:(depthAtmosphere?rand(14,33):rand(10,27))*d.z*distanceScale,
        phase:rand(0,6.28),strength:rand(.45,1)*Math.min(1,d.z+.15)});
    }
    if(depthAtmosphere&&!puddle&&Math.random()<.75)return;
    if(spray.length>320)return;
    const impact=Math.min(1.7,d.speed*squall/1000);
    const depth=depthAtmosphere?.45+.55*waterPerspective(y):1;
    const count=Math.floor(puddle?rand(4,8):rand(2,5));
    for(let j=0;j<count;j++){
      const angle=Math.PI*(j+.5)/count+rand(-.12,.12),speed=(puddle?rand(60,140):rand(25,75))*impact;
      spray.push({x:d.x,y,vx:Math.cos(angle)*speed*depth+d.vx*.15,vy:-Math.sin(angle)*speed*depth,life:rand(.45,.9),age:0,size:rand(.45,1.35)*d.z*depth,alpha:rand(.18,.42),ground:y,bounced:false});
    }
  }
  function boltShape(b,width,channel=null){
    const shape=new Path2D();
    const paths=channel?[channel.points]:[b.points,...b.branches];
    for(const [iPath,raw] of paths.entries()){
      const index=channel?channel.order:iPath;
      const points=depthAtmosphere?raw:raw.map((p,i)=>{if(!i||i===raw.length-1)return p;return{...p,x:(raw[i-1].x+2*p.x+raw[i+1].x)/4,y:(raw[i-1].y+2*p.y+raw[i+1].y)/4};});
      const left=[],right=[];
      for(let i=0;i<points.length;i++){const p=points[i],a=points[Math.max(0,i-1)],c=points[Math.min(points.length-1,i+1)],dx=c.x-a.x,dy=c.y-a.y,n=Math.hypot(dx,dy)||1,u=i/(points.length-1),taper=Math.min(1,(1-u)/.22);
        const branchScale=channel?channel.widthScale:depthAtmosphere?(index?Math.min(.56,.16+Math.hypot(points[0].x-points.at(-1).x,points[0].y-points.at(-1).y)/Math.max(w,h)*1.55):1):(index?.38:1);
        const grain=depthAtmosphere?.88+.12*Math.sin(i*.51+index*2.6)+.10*Math.sin(i*1.87):1;
        const profile=depthAtmosphere&&!index?(.3+.7*smooth(u/.08))*(b.type==='ground'?.65+.35*taper:taper):taper;
        const radius=width*.5*branchScale*(p.perspective??1)*profile*grain;
        left.push({x:p.x-dy/n*radius,y:p.y+dx/n*radius});right.push({x:p.x+dy/n*radius,y:p.y-dx/n*radius});}
      shape.moveTo(left[0].x,left[0].y);for(let i=1;i<left.length;i++)shape.lineTo(left[i].x,left[i].y);for(let i=right.length-1;i>=0;i--)shape.lineTo(right[i].x,right[i].y);shape.closePath();
    }
    return shape;
  }
  const lightningLayer=document.createElement('canvas');
  const lightningCtx=lightningLayer.getContext('2d');
  function dischargeLight(b,age,frameMs){
    let intensity=0,afterglow=0;
    for(const pulse of b.pulses){
      let elapsed=age-pulse.at;
      if(elapsed<0)continue;
      // Expose the peak for one frame even when it falls between two paints.
      if(depthAtmosphere&&elapsed>pulse.peak&&elapsed-frameMs<pulse.peak)elapsed=pulse.peak;
      const power=pulse.power*(1-Math.exp(-elapsed/(pulse.rise??14)));
      intensity+=power*Math.exp(-elapsed/pulse.decay);
      if(depthAtmosphere)afterglow=Math.max(afterglow,power*b.strength*.17*Math.exp(-elapsed/(115+pulse.decay*.63)));
    }
    if(!depthAtmosphere){
      afterglow=Math.min(.2,b.strength*.2*Math.exp(-Math.max(0,age-b.pulses.at(-1).at)/450))*(1-Math.exp(-age/30));
      return{intensity:Math.min(1,intensity*b.strength),afterglow};
    }
    return{intensity:Math.min(1,intensity*b.strength*1.32),afterglow};
  }
  function channelTransmission(b,path,t){
    const middle=path.points[Math.floor(path.points.length*.5)];
    const separation=path.depth-b.points[0].z;
    const depthDistance=Math.max(.02,Math.min(1,b.distance+separation*.85));
    return airTransmission(depthDistance,middle.x,middle.y,t)*Math.exp(-Math.max(0,separation)*.95);
  }
  function drawGrowingLeader(b,age,t,color){
    lightningCtx.save();lightningCtx.lineCap='round';lightningCtx.lineJoin='round';
    for(const path of b.revealed){
      const tip=path.points.at(-1),transmission=channelTransmission(b,path,t);
      const active=age<path.start+path.duration;
      const brightness=(active?.43:.28)*(.28+.72*transmission)*Math.pow(path.widthScale,.37);
      const width=Math.max(.36,b.width*path.widthScale*tip.perspective*.74);
      const line=new Path2D();
      for(const [i,p] of path.points.entries())i?line.lineTo(p.x,p.y):line.moveTo(p.x,p.y);
      lightningCtx.strokeStyle=color(brightness*.24);lightningCtx.lineWidth=width*3.8;lightningCtx.stroke(line);
      lightningCtx.strokeStyle=color(brightness,.55);lightningCtx.lineWidth=width;lightningCtx.stroke(line);
      if(!active)continue;
      // The advancing end is briefly brighter than the channel behind it.
      const head=new Path2D(),begin=Math.max(0,path.points.length-7);
      for(let i=begin;i<path.points.length;i++){const p=path.points[i];i===begin?head.moveTo(p.x,p.y):head.lineTo(p.x,p.y);}
      lightningCtx.strokeStyle=color(Math.min(.88,brightness*1.65),.77);lightningCtx.lineWidth=width*.9;lightningCtx.stroke(head);
    }
    lightningCtx.restore();
  }
  function drawReturnChannels(b,intensity,t,color,pixelRatio,photographed){
    for(const path of b.growthPaths){
      if(photographed&&path.order===0)continue;
      const transmission=channelTransmission(b,path,t);
      const brightness=intensity*(.28+.72*transmission)*Math.pow(path.widthScale,.30);
      if(!path.shapes)path.shapes=[7,2.65,1].map(size=>boltShape(b,b.width*size,path));
      lightningCtx.save();
      if(!path.order){
        lightningCtx.shadowColor=color(brightness*.5);lightningCtx.shadowBlur=b.width*(4.6+6*(1-transmission))*pixelRatio;
      }
      lightningCtx.fillStyle=color(brightness*.18);lightningCtx.fill(path.shapes[0]);
      lightningCtx.shadowBlur=0;lightningCtx.fillStyle=color(brightness*.40,.22);lightningCtx.fill(path.shapes[1]);
      lightningCtx.fillStyle=color(brightness,.96);lightningCtx.fill(path.shapes[2]);
      lightningCtx.restore();
    }
  }
  function drawLightningChannel(b,intensity,age,t,color){
    if(!b.visible)return;
    if(!depthAtmosphere){
      if(intensity<=.005)return;
      if(!b.shapes)b.shapes=[6,2.4,1].map(size=>boltShape(b,b.width*size));
      ctx.save();ctx.shadowColor=color(intensity*.35);ctx.shadowBlur=16;ctx.fillStyle=color(intensity*.12);ctx.fill(b.shapes[0]);ctx.shadowBlur=0;ctx.fillStyle=color(intensity*.35,.35);ctx.fill(b.shapes[1]);ctx.fillStyle=color(intensity,.85);ctx.fill(b.shapes[2]);ctx.restore();
      return;
    }
    const leader=b.leaderActive;
    if(leader&&!b.revealed.length)return;
    if(intensity<.014&&!leader)return;
    const pixelRatio=Math.min(devicePixelRatio||1,1.5),width=Math.ceil(w*pixelRatio),height=Math.ceil(h*pixelRatio);
    if(lightningLayer.width!==width||lightningLayer.height!==height){lightningLayer.width=width;lightningLayer.height=height;}
    lightningCtx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
    lightningCtx.globalCompositeOperation='source-over';lightningCtx.globalAlpha=1;
    lightningCtx.clearRect(0,0,w,h);
    const middle=b.points[Math.floor(b.points.length*.5)];
    const transmission=airTransmission(b.distance,middle.x,middle.y,t);
    // A hot core remains visible through mist; the softer halo spreads as the
    // optical path gets thicker. The distance effect is greatest on leaders.
    const channelLight=Math.min(1,Math.pow(intensity,.63)*1.4)*(.66+.34*transmission);
    const handled=!leader&&drawPhotoLightning(b,channelLight,age,lightningCtx);
    if(leader){
      drawGrowingLeader(b,age,t,color);
    }else drawReturnChannels(b,channelLight,t,color,pixelRatio,handled);
    // Foreground cloud masses partially obscure the return stroke, especially
    // cloud-to-cloud discharges, while a near-ground strike stays clear below.
    lightningCtx.save();lightningCtx.globalCompositeOperation='destination-out';
    for(const c of clouds){
      const pose=c.pose||cloudPose(c,t);
      const occlusion=(b.type==='cloud'?.57:.44)*(.5+.5*b.distance)*(c.depth===2?1.25:c.depth===1?.8:.35);
      lightningCtx.save();lightningCtx.translate(pose.x,pose.y);lightningCtx.rotate(pose.angle);lightningCtx.scale(c.flip,1);
      lightningCtx.globalAlpha=pose.opacity*Math.min(1,occlusion);
      lightningCtx.drawImage(cloudTextures[c.texture],-pose.width/2,-pose.height/2,pose.width,pose.height);
      lightningCtx.restore();
    }
    lightningCtx.restore();
    ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(lightningLayer,0,0,w,h);ctx.restore();
  }
  // Camera response follows the rendered storm, not a pre-baked lighting
  // animation. The exposure darkens over a few frames and recovers slower.
  let cameraExposure=1,cameraBloom=0,lensDrops=[],lensCountdown=rand(9,17);
  const lensPatch=document.createElement('canvas');
  const lensPatchCtx=lensPatch.getContext('2d');
  const lensRefracted=document.createElement('canvas');
  const lensRefractedCtx=lensRefracted.getContext('2d');
  const grainTiles=depthAtmosphere?Array.from({length:4},()=>{
    const tile=document.createElement('canvas');tile.width=tile.height=96;
    const g=tile.getContext('2d'),pixels=g.createImageData(tile.width,tile.height);
    for(let i=0;i<pixels.data.length;i+=4){
      const noise=(Math.random()+Math.random()+Math.random()-1.5)/1.5;
      const gray=noise<0?0:255;
      pixels.data[i]=gray;pixels.data[i+1]=gray;pixels.data[i+2]=gray;
      pixels.data[i+3]=Math.round(Math.abs(noise)*18);
    }
    g.putImageData(pixels,0,0);return ctx.createPattern(tile,'repeat');
  }):[];
  function resetCameraOptics(){
    cameraExposure=1;cameraBloom=0;lensDrops=[];lensCountdown=rand(9,17);
  }
  function addLensDrop(){
    if(reduced.matches||lensDrops.length>=3)return null;
    const side=Math.random()<.5?-1:1;
    const x=Math.random()<.75?.5+side*rand(.27,.46):rand(.10,.90),y=rand(.10,.76);
    const drop={x,y,radius:rand(7,21),aspect:rand(.81,1.3),angle:rand(-.42,.42),
      phase:rand(0,Math.PI*2),age:0,life:rand(2.3,5.9),refract:rand(.82,1.32),
      pinned:rand(.5,2.5),slide:Math.random()<.63,velocity:0,drift:rand(-.004,.004)};
    lensDrops.push(drop);return drop;
  }
  function updateCameraOptics(t,dt,illumination){
    if(reduced.matches){resetCameraOptics();return;}
    const flash=smooth((illumination-.08)/.72);
    const target=1-.27*flash;
    const response=target<cameraExposure?.070:.68;
    cameraExposure+=(target-cameraExposure)*(1-Math.exp(-dt/response));
    const bloomTarget=smooth((illumination-.33)/.57);
    cameraBloom+=(bloomTarget-cameraBloom)*(1-Math.exp(-dt/(bloomTarget>cameraBloom?.035:.11)));
    lensCountdown-=dt*(.88+.12*Math.min(1.4,squall));
    if(lensCountdown<=0){
      addLensDrop();
      lensCountdown=lensDrops.length===1&&Math.random()<.13?rand(1.1,2.8):rand(13,21);
    }
    for(const d of lensDrops){
      d.age+=dt;
      if(d.slide&&d.age>d.pinned){
        const stickSlip=.64+.36*Math.sin(d.age*7+d.phase);
        d.velocity=Math.min(.13,d.velocity+dt*(.038+.07*d.radius/24));
        d.y+=d.velocity*dt*stickSlip;
        d.x+=d.drift*dt+wind*.000018*dt;
      }
    }
    lensDrops=lensDrops.filter(d=>d.age<d.life&&d.y<1.1&&d.x>-.1&&d.x<1.1);
  }
  function drawCameraBloom(){
    if(cameraBloom<.015)return;
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const b of bolts){
      if(b.leaderActive||!(b.light>.20))continue;
      // Only the strongest visible highlights bloom, with the falloff tied
      // to the actual channel. The aperture glow is local rather than white
      // over the whole screen.
      const strength=cameraBloom*smooth((b.light-.18)/.63);
      const points=b.visible?[b.points[0],b.points[Math.floor(b.points.length*.46)],b.points.at(-1)]:[b.cloudCenter];
      for(let i=0;i<points.length;i++){
        const p=points[i],radius=b.visible?(18+45*(1-b.distance))*Math.max(.75,Math.min(1.45,h/800))*(i===2?.72:1):b.lightRadius*.40;
        const power=strength*(b.visible?(i===0?.15:.09):.13);
        const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius),tint=b.tint.join(',');
        glow.addColorStop(0,`rgba(${tint},${power})`);
        glow.addColorStop(.22,`rgba(${tint},${power*.46})`);
        glow.addColorStop(.64,`rgba(${tint},${power*.10})`);
        glow.addColorStop(1,`rgba(${tint},0)`);
        ctx.fillStyle=glow;ctx.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
      }
    }
    ctx.restore();
  }
  function drawLensDrops(t,illumination){
    if(!lensDrops.length)return;
    const scale=Math.max(.66,Math.min(1.32,Math.min(w,h)/720));
    const ratio=canvas.width/w;
    for(const d of lensDrops){
      const fade=smooth(d.age/.25)*smooth((d.life-d.age)/.9);
      if(fade<.015)continue;
      const x=d.x*w,y=d.y*h,r=d.radius*scale;
      const rx=r*(1-.16*Math.min(1,d.velocity/.13)),ry=r*d.aspect*(1+3.4*d.velocity);
      const span=Math.ceil(Math.max(rx,ry)*4.8),side=Math.max(24,span);
      if(lensPatch.width!==side||lensPatch.height!==side){
        lensPatch.width=side;lensPatch.height=side;
        lensRefracted.width=side;lensRefracted.height=side;
      }
      lensPatchCtx.setTransform(1,0,0,1,0,0);
      lensPatchCtx.globalCompositeOperation='copy';
      // Sample nearby scene pixels without CPU read-back. The water bead
      // behaves like a small curved lens, concentrating and displacing light.
      lensPatchCtx.drawImage(canvas,(x-span*.52)*ratio,(y-span*.56)*ratio,span*ratio,span*ratio,0,0,side,side);
      // Bend separate radial bands by different amounts. This creates a
      // tiny inverted view in the center and smeared transitions toward the
      // edge instead of an opaque sticker with a single magnification.
      const rctx=lensRefractedCtx,center=side*.5;
      rctx.setTransform(1,0,0,1,0,0);
      rctx.globalCompositeOperation='copy';rctx.clearRect(0,0,side,side);
      rctx.globalCompositeOperation='source-over';
      rctx.save();rctx.translate(center,center);rctx.scale(-1,-1);
      for(let band=1;band>=0;band--){
        const amount=band===1?1.31:d.refract||1;
        rctx.save();rctx.beginPath();rctx.ellipse(0,0,rx*(band===1?1.17:.68),ry*(band===1?1.17:.68),0,0,Math.PI*2);rctx.clip();
        const dx=rx*amount*1.17,dy=ry*amount*1.18;
        rctx.filter=band===1?'blur(2.2px)':'blur(1.4px)';
        rctx.drawImage(lensPatch,0,0,side,side,-dx,-dy,dx*2,dy*2);rctx.restore();
      }
      rctx.restore();
      // Smooth the silhouette into the front-element defocus. No visible
      // continuous rim or hard edge is composited with the original scene.
      rctx.save();rctx.translate(center,center);
      rctx.globalCompositeOperation='destination-in';rctx.filter='blur(1.2px)';
      rctx.scale(rx,ry);
      const mask=rctx.createRadialGradient(0,0,.22,0,0,1.13);
      mask.addColorStop(0,'rgba(255,255,255,.88)');mask.addColorStop(.56,'rgba(255,255,255,.88)');
      mask.addColorStop(.84,'rgba(255,255,255,.45)');mask.addColorStop(1,'rgba(255,255,255,0)');
      rctx.fillStyle=mask;rctx.fillRect(-1.4,-1.4,2.8,2.8);rctx.restore();
      const angle=d.angle+d.velocity*.6;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      ctx.globalAlpha=.73*fade;ctx.filter='blur(1.1px)';
      ctx.drawImage(lensRefracted,-center,-center);ctx.globalAlpha=1;ctx.filter='none';
      // The blurred caustic and opposite soft shadow give the pool a
      // curved-water brightness gradient, with no circular highlight line.
      ctx.save();ctx.scale(rx,ry);
      const glint=ctx.createRadialGradient(-.31,-.35,0,-.25,-.24,.96);
      glint.addColorStop(0,`rgba(208,225,242,${(.13+.20*illumination)*fade})`);
      glint.addColorStop(.42,`rgba(194,212,231,${(.055+.06*illumination)*fade})`);
      glint.addColorStop(1,'rgba(194,212,231,0)');
      ctx.fillStyle=glint;ctx.fillRect(-1.2,-1.2,2.4,2.4);
      const shadow=ctx.createRadialGradient(.37,.38,0,.27,.28,.84);
      shadow.addColorStop(0,`rgba(9,16,23,${.09*fade})`);shadow.addColorStop(.5,`rgba(9,16,23,${.07*fade})`);
      shadow.addColorStop(1,'rgba(9,16,23,0)');ctx.fillStyle=shadow;ctx.fillRect(-1.2,-1.2,2.4,2.4);
      ctx.restore();
      if(d.velocity>.025){
        // Gravity-fed droplets leave a tapering wet trail, fading earlier
        // than the main bead instead of forming a permanent screen streak.
        const trail=ry*(1+d.velocity*20),flow=ctx.createLinearGradient(0,-trail,0,0);
        flow.addColorStop(0,'rgba(151,178,201,0)');flow.addColorStop(1,`rgba(151,178,201,${.065*fade})`);
        ctx.strokeStyle=flow;ctx.lineWidth=rx*.37;ctx.lineCap='round';ctx.filter='blur(1.8px)';ctx.beginPath();
        ctx.moveTo(rx*.19,-trail);ctx.quadraticCurveTo(-rx*.18,-trail*.44,0,-ry*.65);ctx.stroke();
      }
      ctx.restore();
    }
  }
  function drawCameraOptics(t,dt,illumination){
    updateCameraOptics(t,dt,illumination);
    if(reduced.matches)return;
    const ratio=canvas.width/w;
    ctx.save();ctx.setTransform(ratio,0,0,ratio,0,0);ctx.globalAlpha=1;
    drawCameraBloom();
    drawLensDrops(t,illumination);
    if(cameraExposure<.999){
      ctx.fillStyle=`rgba(4,7,12,${Math.min(.30,1-cameraExposure)})`;ctx.fillRect(0,0,w,h);
    }
    // A restrained rotating sensor-noise tile has real fine luminance
    // variations and no frame readback. The pattern follows physical pixels.
    if(grainTiles.length){
      const index=Math.floor(t*12)%grainTiles.length;
      ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=.19+.11*(1-cameraExposure);
      ctx.fillStyle=grainTiles[Math.max(0,index)]||grainTiles[0];ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    ctx.restore();
  }
  function draw(time){
    raf=null;
    // The first RAF timestamp can precede performance.now() during resize.
    const frameMs=Math.max(0,time-last),dt=Math.min(.04,frameMs/1000||.016);
    last=time;ctx.clearRect(0,0,w,h);
    if(!frame.classList.contains('is-inside')){
      const t=reduced.matches?0:time*.001;
      if(!reduced.matches){
        if(depthAtmosphere){
          updateStormWeather(dt);
          if(time>=nextGust){
            const energy=smooth((stormWeather.charge-.25)/1.10);
            const direction=Math.sign(stormWeather.wind)||stormWeather.direction;
            gustTarget=direction*rand(20+30*energy,45+67*energy)*(Math.random()<.12?-.55:1);
            gustUntil=time+rand(1000,2600)*(1+.25*energy);
            nextGust=gustUntil+rand(1400,4400)*(1.20-.66*energy);
            gustFronts.push({born:t,dir:gustTarget>=0?1:-1,duration:rand(3,6),width:rand(.15,.32),strength:gustTarget*rand(.70,1.14)});
          }
        }else{
          if(time>=nextGust){gustTarget=rand(-180,180);gustUntil=time+rand(900,2400);nextGust=gustUntil+rand(1200,4500);gustFronts.push({born:t,dir:gustTarget>=0?1:-1,duration:rand(3,5.5),width:rand(.15,.3),strength:gustTarget*rand(.8,1.25)});}
          if(time>=nextSquall){squallTarget=rand(.8,1.45);nextSquall=time+rand(2400,6000);}
        }
      }
      gustFronts=gustFronts.filter(g=>t-g.born<g.duration);
      squall+=(squallTarget-squall)*Math.min(1,dt*.7);
      const baseline=depthAtmosphere?stormWeather.wind:0;
      const gustNoise=depthAtmosphere?.44+.56*smooth((stormWeather.rain-.53)/1.02):1;
      const gust=baseline+(Math.sin(t*.39)*35+Math.sin(t*1.13)*15)*gustNoise+(time<gustUntil?gustTarget:0);
      wind+=(gust-wind)*Math.min(1,dt*1.5);
      drawClouds(t,dt);
      if(depthAtmosphere){
        updateRainCells(t);
        updatePuddles(dt);
        if(skyView&&(reduced.matches||t-reflectionTime>=1/15)){
          reflectionTime=t;
          reflectionCtx.globalCompositeOperation='copy';
          reflectionCtx.drawImage(canvas,0,0,canvas.width,canvas.height*.56,0,0,skyReflection.width,skyReflection.height);
        }
      }
      bolts=bolts.filter(b=>time-b.born<b.life);
      if(!reduced.matches&&time>=nextStrike)strike(time);
      let illumination=0;const rainLights=[];
      for(const b of bolts){
        const age=time-b.born;if(age<0)continue;
        const {intensity,afterglow}=dischargeLight(b,age,frameMs);
        b.leaderActive=depthAtmosphere&&b.visible&&age<b.pulses[0].at;
        b.revealed=b.leaderActive?revealedLightningPaths(b,age):null;
        b.leaderTip=b.revealed?.[0]?.points.at(-1)??b.points[0];
        const a=b.leaderActive&&b.revealed.length>0?.07*smooth(age/45)*b.strength:intensity;
        illumination=Math.max(illumination,a,afterglow);b.light=Math.max(a,afterglow*.5);
        const color=(alpha,white=0)=>`rgba(${b.tint.map(v=>Math.round(v+(255-v)*white)).join(',')},${alpha})`;
        if(depthAtmosphere&&b.light<.005){
          b.light=0;
          if(b.leaderActive)drawLightningChannel(b,a,age,t,color);
          continue;
        }
        const center=b.leaderActive?b.leaderTip:b.cloudOnly?b.cloudCenter:b.points[Math.floor(b.points.length*.35)];
        const opticalDepth=depthAtmosphere?1-airTransmission(b.distance,center.x,center.y,t):0;
        const radius=b.lightRadius*(1+.38*opticalDepth);
        rainLights.push({x:center.x,y:center.y,radius,power:(a+afterglow)*(b.cloudOnly?.7:1)});
        if(b.visible&&!b.leaderActive)for(const fraction of [.15,.7]){const q=b.points[Math.floor((b.points.length-1)*fraction)];rainLights.push({x:q.x,y:q.y,radius:radius*.65,power:a*.55});}
        ctx.save();ctx.translate(center.x,center.y);ctx.scale(1,b.cloudOnly?.45:.85);const glow=ctx.createRadialGradient(0,0,0,0,0,radius);glow.addColorStop(0,color(Math.min(.73,(a+afterglow)*(depthAtmosphere?(b.cloudOnly?.58:.42):(b.cloudOnly?.45:.3))),.25));glow.addColorStop(.38,color((a+afterglow)*(.13+opticalDepth*.16)));glow.addColorStop(1,'rgba(180,200,230,0)');ctx.fillStyle=glow;ctx.fillRect(-radius,-radius,radius*2,radius*2);
        if(b.cloudOnly){ctx.globalCompositeOperation='screen';ctx.globalAlpha=Math.min(.32,(a+afterglow)*.4);ctx.drawImage(cloudTextures[Math.floor(b.cloudPhase)%6],-radius*.9,-radius*.6,radius*1.8,radius*1.2);}ctx.restore();
        lightClouds(b,t);
        drawLightningChannel(b,a,age,t,color);
      }

      if(depthAtmosphere)drawRainCurtains(t,illumination,rainLights);
      updateStormAudio(dt);
      drawWetGround(t);
      if(depthAtmosphere){
        drawStrikeContacts();
        drawAtmosphere(t,dt,false);
        drawGroundMicroMist(t,dt,rainLights);
        impactCredit=Math.min(18,impactCredit+dt*Math.min(280,Math.max(110,w*.18))*Math.max(.65,squall));
      }
      const ratio=ctx.getTransform().a;
      if(depthAtmosphere)ctx.save();
      for(let i=0;i<rain.length;i++){
        let d=rain[i];
        if(depthAtmosphere&&d.wait>0){if(!reduced.matches)d.wait-=dt;continue;}
        const previousY=d.y,previousX=d.x;
        const target=depthAtmosphere
          ?rainWindAt(d.x,d.y,t)*(.55+d.z*.86)+Math.sin(t*.6+d.phase)*7
          :(wind*.45+gustWindAt(d.x,d.y,t))*(.4+d.z)+Math.sin(t*.6+d.phase)*6;
        if(!reduced.matches){
          const emergence=d.cloudBorn?smooth((d.y-d.birthY)/(d.emerge*2)):1;
          d.vx+=(target-d.vx)*Math.min(1,dt*5);
          d.fallSpeed=d.speed*Math.sqrt(squall)*(.45+.55*emergence);
          d.y+=d.fallSpeed*dt;d.x+=d.vx*dt;
          if(mouse.active&&d.z>.45){const hit=cursorHit(previousX,previousY,d.x,d.y,mouse.x,mouse.y,17);
            if(hit){splash(hit.x,hit.y,Math.min(1.15,d.speed/1300));const side=hit.x<mouse.x?-1:1;
              const bead=spray.find(p=>p.slide&&Math.hypot(p.x-hit.x,p.y-hit.y)<9);if(bead){bead.size=Math.min(3.8,Math.sqrt(bead.size*bead.size+d.width*.5));bead.hold=Math.max(0,bead.hold-.1);bead.life=Math.max(bead.life,bead.age+.8);}else if(spray.length<320)spray.push({hold:rand(.12,.4),x:hit.x,y:hit.y,vx:0,vy:0,life:rand(1,1.6),age:0,size:rand(1,2)*d.z,alpha:rand(.25,.45),slide:true,side,angle:Math.atan2(hit.y-mouse.y,hit.x-mouse.x),angular:rand(.7,1.3)});
              rain[i]=d=drop(false,d.layer);continue;
            }
          }if(depthAtmosphere||d.z>.72){
            let ground=d.ground;
            if(depthAtmosphere&&d.layer!==0&&d.y>h*.74){
              // Intersect the visible water surface before the generic ground plane.
              for(const p of puddles){const surface=p.y+Math.sin(d.phase)*p.ry*.45;
                if(surface<ground&&previousY<surface&&d.y>=surface&&Math.abs(d.x-p.x)<p.rx*1.2&&puddleAt(d.x,surface)===p)ground=surface;
              }
            }
            if(previousY<ground&&d.y>=ground){
              if(depthAtmosphere)d.x=previousX+(d.x-previousX)*(ground-previousY)/(d.y-previousY);
              groundSplash(d,ground);
              rain[i]=d=drop(false,d.layer);
            }
          }if(d.y>(depthAtmosphere?d.ground:h+50)||d.x<-w*.3||d.x>w*1.3){rain[i]=d=drop(false,d.layer);}}
        if(depthAtmosphere){
          if(d.wait<=0)drawRainDrop(d,t,rainLights,ratio);
          continue;
        }
        const len=d.speed*Math.sqrt(squall)*d.exposure,slant=d.vx*d.exposure;
        const localLight=rainLightAt(d.x,d.y,rainLights)*(.45+.55*Math.min(1,d.z));
        const alpha=Math.min(.62,d.alpha*(.35+d.z)*.65+localLight*d.z*.32);
        ctx.strokeStyle=`rgba(148,155,164,${alpha*.6})`;ctx.lineWidth=d.width*.65;
        ctx.beginPath();ctx.moveTo(d.x-slant,d.y-len);ctx.lineTo(d.x,d.y);ctx.stroke();
        if(d.z>1.1){ctx.save();ctx.globalAlpha=Math.min(.8,.35+localLight*.4);const size=d.width*5;ctx.drawImage(blurredDrop,d.x-size/2,d.y-size/2,size,size);ctx.restore();continue;}
        if(d.z>.72){
          const radius=d.width*(.65+d.z*.45),tall=radius*.85;
          ctx.save();ctx.translate(d.x,d.y);ctx.rotate(-Math.atan2(d.vx,d.speed));
          // Flattened transparent bead with a dark refracted interior and one tiny glint.
          const water=ctx.createRadialGradient(-radius*.25,-tall*.3,0,0,0,tall*1.2);
          water.addColorStop(0,`rgba(160,170,183,${alpha*.4})`);
          water.addColorStop(.45,`rgba(12,18,25,${alpha*.65})`);
          water.addColorStop(1,`rgba(135,148,163,${alpha*.55})`);
          ctx.fillStyle=water;ctx.beginPath();
          ctx.ellipse(0,0,radius,tall,0,0,Math.PI*2);ctx.fill();
          ctx.strokeStyle=`rgba(183,194,205,${alpha*.6})`;ctx.lineWidth=.35;
          ctx.beginPath();ctx.ellipse(0,0,radius,tall,0,Math.PI*.85,Math.PI*1.8);ctx.stroke();
          if(localLight>.08||Math.sin(t*.8+d.phase)>.95){
            ctx.fillStyle=`rgba(215,221,229,${Math.min(.45,alpha*.6+localLight*.25)})`;
            ctx.beginPath();ctx.ellipse(-radius*.35,-tall*.35,radius*.2,tall*.16,0,0,Math.PI*2);ctx.fill();
          }
          ctx.restore();
        }
      }
      if(depthAtmosphere)ctx.restore();
      drawCrowns(dt,rainLights);
      updateAndDrawSpray(dt,t,rainLights);
      ripples=ripples.filter(r=>r.age<r.life&&(!depthAtmosphere||r.puddle.opacity>.005));
      for(const r of ripples){
        if(!reduced.matches)r.age+=dt;
        const progress=Math.min(1,r.age/r.life),radius=1+r.radius*progress;
        ctx.save();
        if(r.puddle)ctx.clip(depthAtmosphere&&waterPaths?waterPaths:r.puddle.path);
        if(depthAtmosphere){
          // A ripple is a tiny mirrored slope: a dark trough and pale rim,
          // with only part of the rim reflecting the sky towards the camera.
          const vertical=.13+.28*r.depth;
          const fade=Math.pow(1-progress,1.35)*Math.min(1,progress*7)*r.strength;
          ctx.globalAlpha=r.puddle.opacity;
          ctx.lineWidth=.43+.7*r.depth;
          ctx.strokeStyle=`rgba(8,11,13,${fade*.42})`;
          ctx.beginPath();ctx.ellipse(r.x,r.y+(.4+.6*r.depth),radius,radius*vertical,0,0,Math.PI*2);ctx.stroke();
          const light=Math.min(.78,fade*(.25+.85*illumination));
          ctx.strokeStyle=`rgba(174,184,192,${light})`;
          ctx.beginPath();ctx.ellipse(r.x,r.y,radius,radius*vertical,0,r.phase,r.phase+Math.PI*(.62+.4*r.depth));ctx.stroke();
          if(progress>.15){
            const inner=1+r.radius*(progress-.15);
            ctx.lineWidth*=.65;
            ctx.strokeStyle=`rgba(178,185,192,${light*.5})`;
            ctx.beginPath();ctx.ellipse(r.x,r.y,inner,inner*vertical,0,r.phase+.45,r.phase+3.65);ctx.stroke();
          }
        }else{
          ctx.strokeStyle=`rgba(170,183,198,${.18*(1-progress)*(1+illumination)})`;
          ctx.lineWidth=.5;ctx.beginPath();ctx.ellipse(r.x,r.y,radius,radius*.18,0,0,Math.PI*2);ctx.stroke();
        }
        ctx.restore();
      }
      mouse.vx*=Math.exp(-dt*6);mouse.vy*=Math.exp(-dt*6);
      if(depthAtmosphere){drawAtmosphere(t,dt,true);}else{
      for(const m of mist){const x=((m.x+t*m.speed+wind*.0003)%1.4-.2)*w,y=(m.y+Math.sin(t*.19+m.phase)*.035)*h,r=m.radius*w;
        // Keep the middle distance clear; retain a little more haze near the ground.
        const density=depthAtmosphere?.32+.23*Math.max(0,Math.min(1,(m.y-.55)/.45)):1;
        const veil=ctx.createRadialGradient(x,y,0,x,y,r);veil.addColorStop(0,`rgba(145,162,180,${(m.alpha*squall+illumination*.04)*density})`);veil.addColorStop(1,'rgba(130,145,165,0)');ctx.fillStyle=veil;ctx.fillRect(x-r,y-r,r*2,r*2);}
      drawGroundVeils(t,dt,illumination);
      const fog=ctx.createLinearGradient(0,h*.65,0,h);fog.addColorStop(0,'rgba(80,95,110,0)');fog.addColorStop(.48,`rgba(85,100,120,${(.1+illumination*.07)*(depthAtmosphere?.55:1)})`);fog.addColorStop(1,`rgba(85,100,120,${(.065+illumination*.06)*(depthAtmosphere?.2:1)})`);ctx.fillStyle=fog;ctx.fillRect(0,h*.65,w,h*.35);
      }
      if(depthAtmosphere)drawCameraOptics(t,dt,illumination);

    }
    if(!reduced.matches&&!document.hidden&&!frame.classList.contains('is-inside'))raf=requestAnimationFrame(draw);
  }
  function restart(){
    const paused=document.hidden||frame.classList.contains('is-inside')||!w||!h;
    stopThunder();stormAudio?.setPaused(paused).catch(()=>{});syncCloudVideo(paused);syncMistVideo(paused);
    if(raf!==null)cancelAnimationFrame(raf);
    raf=null;last=performance.now();bolts=[];gustFronts=[];
    resetCameraOptics();
    reflectionTime=curtainTime=-Infinity;
    for(const layer of mistLayers)layer.time=-Infinity;
    visibilityTime=mistVideoTime=-Infinity;
    gustTarget=0;gustUntil=0;
    nextGust=last+rand(400,1500);nextSquall=last+rand(500,2000);
    nextStrike=last+(depthAtmosphere?rand(750,1500):rand(1200,2300));
    if(!document.hidden&&w>0&&h>0)draw(last);
  }
  frame.addEventListener('pointermove',e=>{const b=frame.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;mouse.vx=mouse.active?Math.max(-900,Math.min(900,(x-mouse.x)*30)):0;mouse.vy=mouse.active?Math.max(-900,Math.min(900,(y-mouse.y)*30)):0;mouse.x=x;mouse.y=y;mouse.active=true;});frame.addEventListener('pointerleave',()=>{mouse.active=false;mouse.vx=mouse.vy=0;});
  frame.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse'){mouse.active=false;mouse.vx=mouse.vy=0;}});
  frame.addEventListener('pointercancel',()=>{mouse.active=false;mouse.vx=mouse.vy=0;});
  loadPhotoClouds();
  loadPhotoGround();
  loadPhotoLightning();
  loadPhotoMist();
  loadPhotoSplash();
  new ResizeObserver(resize).observe(frame);new MutationObserver(restart).observe(frame,{attributes:true,attributeFilter:['class']});document.addEventListener('visibilitychange',restart);reduced.addEventListener('change',restart);
})();
