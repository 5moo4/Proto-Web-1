(() => {
  'use strict';
  // Each scene is rebuilt from travelling fronts and individually timed births.
  // No precomposed effect is scaled into view; all random geometry is fixed per play.
  const canvas = document.createElement('canvas');
  canvas.className = 'nature-screen'; canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const c = canvas.getContext('2d');
  if (!c) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ids = ['tide', 'earth', 'sand', 'forest', 'bloom'];
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  let w = 0, h = 0, unit = 1, frame = 0, start = 0, last = 0, kind = '', seed = 0;
  let paths = [], particles = [], clouds = [], flowers = [], sprites = {};
  const point = (x, y) => ({x, y});
  const mix = (a, b, f) => a + (b - a) * f;
  function sample(points, t) {
    const n = clamp(t) * (points.length - 1), i = Math.min(points.length - 2, Math.floor(n));
    return point(mix(points[i].x, points[i + 1].x, n - i), mix(points[i].y, points[i + 1].y, n - i));
  }
  function stroke(points, width, color, from = 0, to = 1, ox = 0, oy = 0) {
    if (to <= from) return;
    c.beginPath(); const first = sample(points, from); c.moveTo(first.x + ox, first.y + oy);
    for (let i = Math.ceil(from * (points.length - 1)); i < to * (points.length - 1); i++) c.lineTo(points[i].x + ox, points[i].y + oy);
    const end = sample(points, to); c.lineTo(end.x + ox, end.y + oy);
    c.lineWidth = width; c.strokeStyle = color; c.stroke();
  }
  function glow(x, y, radius, color, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color); g.addColorStop(1, 'transparent');
    c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function sprite(type, index) {
    const s = document.createElement('canvas'); s.width = s.height = 96;
    const g = s.getContext('2d'); g.translate(48, 48);
    if (type === 'rock') {
      const vertices = Array.from({length:7}, (_, i) => { const a = i / 7 * TAU, r = rnd(23, 43); return [Math.cos(a) * r, Math.sin(a) * r]; });
      for (let i = 0; i < 7; i++) {
        const p = vertices[i], q = vertices[(i + 1) % 7];
        const light = 35 + (1 - Math.sin(i / 7 * TAU)) * 35 + rnd(0, 20);
        g.fillStyle = `rgb(${light + 17},${light + 9},${light})`;
        g.beginPath(); g.moveTo(-5, 3); g.lineTo(...p); g.lineTo(...q); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-atop';
      for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? '#e5d4b54d' : '#100c0990'; g.fillRect(rnd(-44, 44), rnd(-44, 44), rnd(.4, 2), rnd(.4, 2)); }
      g.strokeStyle = '#201910a0'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(-28, -25); g.lineTo(-4, -3); g.lineTo(8, 11); g.lineTo(25, 15); g.stroke();
    } else if (type === 'leaf') {
      const grad = g.createLinearGradient(-24, -28, 22, 28);
      grad.addColorStop(0, '#b6c671'); grad.addColorStop(.35, '#607f36'); grad.addColorStop(.6, '#294b25'); grad.addColorStop(1, '#102c21');
      g.fillStyle = grad; g.beginPath(); g.moveTo(-35, 25); g.bezierCurveTo(-37, -12, -11, -39, 36, -30); g.bezierCurveTo(33, 6, 4, 35, -35, 25); g.fill();
      g.strokeStyle = '#c2d38840'; g.lineWidth = .8;
      g.beginPath(); g.moveTo(-34, 25); g.quadraticCurveTo(-1, -9, 35, -29); g.stroke();
      for (let i = 0; i < 7; i++) { const x = -26 + i * 8, y = 19 - i * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 18); g.moveTo(x, y); g.lineTo(x + 18, y + 4); g.stroke(); }
    } else if (type === 'petal') {
      const grad = g.createRadialGradient(-9, -12, 1, 0, 0, 44);
      grad.addColorStop(0, '#fff4cc'); grad.addColorStop(.38, index % 2 ? '#eebaa3' : '#f2d990'); grad.addColorStop(.75, '#bb765c'); grad.addColorStop(1, '#6c4338');
      g.fillStyle = grad; g.beginPath(); g.moveTo(-27, 25); g.bezierCurveTo(-42, -7, -21, -39, 7, -33); g.bezierCurveTo(40, -27, 39, 7, -27, 25); g.fill();
      g.strokeStyle = '#fff3d22b'; g.lineWidth = .7;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-27, 25); g.quadraticCurveTo(-10 + i * 6, -5, -19 + i * 9, -28 + i); g.stroke(); }
    } else {
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, 47);
      grad.addColorStop(0, '#c3a47842'); grad.addColorStop(.35, '#ac91662b'); grad.addColorStop(1, '#ac916600');
      g.fillStyle = grad; g.fillRect(-48, -48, 96, 96);
    }
    if(type==='leaf'||type==='petal') {
      g.globalCompositeOperation='source-atop';
      for(let i=0;i<1500;i++) {g.fillStyle=i%3?'#fff6c00b':'#15201714';g.fillRect(rnd(-43,43),rnd(-43,43),rnd(.3,1.2),rnd(.3,1.1));}
      for(let i=0;i<12;i++){const x=rnd(-30,30),y=rnd(-30,30),r=rnd(2,8);const sheen=g.createRadialGradient(x,y,0,x,y,r);sheen.addColorStop(0,type==='leaf'?'#d0e7a21a':'#fff8df1a');sheen.addColorStop(1,'transparent');g.fillStyle=sheen;g.fillRect(x-r,y-r,r*2,r*2);}
    }
    return s;
  }
  function setup() {
    seed = rnd(0, TAU); paths = []; flowers = [];
    particles = Array.from({length:kind === 'sand' ? (w < 600 ? 1400 : 2600) : 250}, () => ({x:rnd(0,w), y:rnd(0,h), birth:rnd(0,5), phase:rnd(0,TAU), speed:rnd(.4,1.4), size:rnd(.4,2), z:rnd(.2,1), sprite:Math.floor(rnd(0,8))}));
    clouds = Array.from({length:32}, () => ({x:rnd(-.2,1.2)*w,y:rnd(0,h),birth:rnd(0,4),size:rnd(120,320)*unit,phase:rnd(0,TAU)}));
    if (kind === 'tide') {
      for (let i=0;i<7;i++) paths.push({birth:i*.4+rnd(0,.5), phase:rnd(0,TAU), y:rnd(.05,.95)*h, amp:rnd(35,100)*unit, speed:rnd(.11,.19), direction:i%2?1:-1});
    } else if (kind === 'earth') {
      for (let i=0;i<8;i++) {
        const edge=i%4, x=edge<2?(edge===0?0:w):rnd(.05,.95)*w, y=edge>=2?(edge===2?0:h):rnd(.05,.95)*h;
        const target=point(w*rnd(.3,.7),h*rnd(.3,.7)), points=[point(x,y)];
        for (let j=1;j<=22;j++) { const f=j/22; points.push(point(mix(x,target.x,f)+rnd(-18,18)*unit*Math.sin(f*Math.PI),mix(y,target.y,f)+rnd(-18,18)*unit*Math.sin(f*Math.PI))); }
        const root={points,birth:i*.19+rnd(0,.4),duration:rnd(2.4,3.8),width:rnd(3,6)*unit}; paths.push(root);
        for(let j=0;j<4;j++) {
          const f=.16+j*.17, p=sample(points,f), angle=Math.atan2(target.y-y,target.x-x)+(j%2?1:-1)*rnd(.6,1.2), len=rnd(70,150)*unit;
          const branch=[p];for(let k=1;k<=9;k++)branch.push(point(p.x+Math.cos(angle)*len*k/9+rnd(-7,7)*unit,p.y+Math.sin(angle)*len*k/9+rnd(-7,7)*unit));
          paths.push({points:branch,birth:root.birth+root.duration*f+.15,duration:rnd(1,1.7),width:root.width*.45});
        }
      }
      particles.forEach(p=>{const root=paths[Math.floor(rnd(0,paths.length))], f=rnd(.05,.95), q=sample(root.points,f);p.x=q.x;p.y=q.y;p.birth=root.birth+root.duration*f;p.vx=rnd(-55,55)*unit;p.vy=rnd(-90,-25)*unit;p.size=rnd(3,17)*unit;});
    } else if (kind === 'forest' || kind === 'bloom') {
      for(let i=0;i<(kind==='forest'?9:7);i++) {
        const side=i%2?1:-1, baseX=i<4?(side<0?-.04:1.04)*w:rnd(.05,.95)*w;
        const baseY=i<4?rnd(.45,1)*h:h+30, targetX=i<4?(side<0?.23:.77)*w:baseX+side*w*.12, targetY=rnd(.04,.33)*h;
        const points=[];const phase=rnd(0,TAU);
        for(let j=0;j<=100;j++){const f=j/100;points.push(point(mix(baseX,targetX,f)+Math.sin(f*9+phase)*Math.sin(f*Math.PI)*w*.045,mix(baseY,targetY,f)));}
        const root={points,birth:rnd(0,1.4)+i*.12,duration:rnd(3.2,4.8),width:rnd(5,10)*unit,phase};paths.push(root);
        for(let j=0;j<9;j++) {
          const f=.12+j*.092, p=sample(points,f), dir=j%2?1:-1, length=rnd(24,65)*unit;
          flowers.push({x:p.x,y:p.y,birth:root.birth+root.duration*f+.15,angle:dir*rnd(.4,1.1)-Math.PI/2,side:dir,length,size:rnd(17,31)*unit,phase:rnd(0,TAU),petals:Math.floor(rnd(6,9)),sprite:j%8});
        }
      }
    }
  }
  function atmosphere(t, fade, color) {
    const g=c.createRadialGradient(w*.5,h*.48,w*.08,w*.5,h*.48,Math.max(w,h)*.7);
    g.addColorStop(0,'transparent');g.addColorStop(1,color);c.globalAlpha=fade*ease(t/2);c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  function water(t, fade) {
    atmosphere(t,fade,'#0b587891');
    // Overlapping, evolving optical caustics. Light appears in separate travelling bands.
    c.globalCompositeOperation='screen';
    for(let j=0;j<19;j++) {
      const birth=(j%7)*.19, a=fade*ease((t-birth)/1.7)*.10;
      c.globalAlpha=a;c.strokeStyle='#a0e3ee';c.lineWidth=.8*unit;c.beginPath();
      for(let i=0;i<=65;i++) {const x=i/65*w,y=j*h/18+Math.sin(x/w*12+t*.6+j*.83+seed)*38*unit+Math.sin(x/w*27-t*.8+j*.41)*18*unit;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
    }
    c.globalCompositeOperation='source-over';
    for(const stream of paths) {
      const age=t-stream.birth;if(age<=0)continue;const head=age*stream.speed, tail=Math.max(0,head-.70);
      if(tail>1.15)continue;
      const surface=f=>stream.y+Math.sin(f*8+t*.8+stream.phase)*stream.amp+Math.sin(f*19-t*.35+stream.phase)*stream.amp*.17+Math.sin(f*65+t*1.3+stream.phase)*2.5*unit;
      const steps=Math.ceil(w/4);
      for(let i=0;i<steps;i++) {
        const f=i/steps;if(f>head||f<tail)continue;
        const x=stream.direction>0?f*w:(1-f)*w,nx=x+stream.direction*w/steps;
        const y=surface(f),y2=surface(f+1/steps);
        const alpha=fade*ease((head-f)*12)*ease((f-tail)*9)*(.5+.5*Math.sin(f*21+stream.phase)**2);
        const breadth=(16+Math.sin(f*12+stream.phase)*8)*unit;
        const g=c.createLinearGradient(0,y-breadth,0,y+breadth*2);g.addColorStop(0,'#bdebf800');g.addColorStop(.26,'#b7edf824');g.addColorStop(.33,'#ddfaff65');g.addColorStop(.40,'#082e4170');g.addColorStop(.65,'#1a7c9235');g.addColorStop(1,'#37697000');
        c.globalAlpha=alpha;c.fillStyle=g;c.beginPath();c.moveTo(x,y-breadth);c.lineTo(nx,y2-breadth);c.lineTo(nx,y2+breadth*2);c.lineTo(x,y+breadth*2);c.closePath();c.fill();
        // Fine broken foam, rather than one solid neon outline.
        if(Math.sin(i*13.7+stream.phase)>0){c.fillStyle='#d5f3f0';c.globalAlpha=alpha*.6;const r=(.4+(i%4)*.23)*unit;c.beginPath();c.arc(x,y+Math.sin(i*7)*2*unit,r,0,TAU);c.fill();}
      }
    }
    for(const p of particles){const age=t-p.birth;if(age<=0)continue;const x=p.x+Math.sin(age*.7+p.phase)*18*unit,y=(p.y-age*18*p.speed+h*2)%h,r=p.size*2*unit;
      c.globalAlpha=fade*ease(age)*.45;c.lineWidth=.7; c.strokeStyle='#c2ecf0';c.beginPath();c.arc(x,y,r,.1,4.7);c.stroke();c.fillStyle='#f1ffff';c.fillRect(x-r*.4,y-r*.7,.8,1.3);}
  }
  function earth(t, fade) {
    atmosphere(t,fade,'#37241665');
    for(const path of paths){const age=t-path.birth;if(age<0)continue;const head=clamp(age/path.duration);
      c.globalAlpha=fade;stroke(path.points,path.width*3.1,'#4a352218',0,head);
      const upper=[],lower=[];
      for(let i=0;i<=160*head;i++){const f=i/160,p=sample(path.points,f),next=sample(path.points,Math.min(1,f+.005)),a=Math.atan2(next.y-p.y,next.x-p.x)+Math.PI/2;
        const width=path.width*(.25+.75*Math.sin(f*31+path.birth)**2)*(1-f*.6),grain=Math.sin(i*8.13+seed)*unit;
        upper.push(point(p.x+Math.cos(a)*(width+grain),p.y+Math.sin(a)*(width+grain)));lower.push(point(p.x-Math.cos(a)*width,p.y-Math.sin(a)*width));}
      if(upper.length>1){c.fillStyle='#100c08ee';c.beginPath();c.moveTo(upper[0].x,upper[0].y);for(const p of upper)c.lineTo(p.x,p.y);for(const p of lower.reverse())c.lineTo(p.x,p.y);c.closePath();c.fill();stroke(upper,.8*unit,'#c5ad7b65');}
      stroke(path.points,.7*unit,'#c9a05b7a',Math.max(0,head-.08),head,-unit,-unit);
      if(head<1){const p=sample(path.points,head);glow(p.x,p.y,33*unit,'#b99764',fade*.15);}
    }
    for(const p of particles){const age=t-p.birth;if(age<0||age>3.6)continue;const a=fade*ease(age/.2)*(1-ease((age-1.8)/1.8));const x=p.x+p.vx*age,y=p.y+p.vy*age+age*age*32*unit;
      c.save();c.globalAlpha=a*.85;c.translate(x,y);c.rotate(p.phase+age*p.speed);c.drawImage(sprites.rock[p.sprite],-p.size,-p.size,p.size*2,p.size*2);c.restore();
      if(age<2){c.globalAlpha=a*.32;c.drawImage(sprites.cloud[0],x-45*unit,y-20*unit,90*unit,40*unit);}
    }
  }
  function sand(t, fade) {
    atmosphere(t,fade,'#a77c3645');
    // Different depth layers shear at different speeds; gusts arrive separately.
    for(const p of clouds){const age=t-p.birth;if(age<0)continue;const x=((p.x+age*w*.10)%(w+p.size*2))-p.size,y=p.y+Math.sin(age*.55+p.phase)*h*.09;
      c.globalAlpha=fade*ease(age/1.8)*.65;c.drawImage(sprites.cloud[0],x-p.size,y-p.size*.30,p.size*2,p.size*.6);}
    for(const p of particles){const age=t-p.birth;if(age<0)continue;
      const speed=(80+210*p.z)*unit, x=(p.x+age*speed)%(w+40)-20;
      const y=p.y+Math.sin(x/w*8-age*.8+p.phase)*28*unit*p.z+Math.sin(age*1.3+p.phase)*12*unit;
      const pulse=.45+.55*Math.sin(age*.8+p.phase)**2;
      c.globalAlpha=fade*ease(age/.8)*pulse*(.25+.65*p.z);c.fillStyle=p.sprite%3===0?'#f3dba2':p.sprite%3===1?'#aa7d45':'#674b31';
      c.fillRect(x,y,p.size*unit*(.6+p.z),Math.max(.5,p.size*.55*unit));
      if(p.z>.8){c.globalAlpha*=.17;c.fillRect(x-7*unit,y,7*unit,.65);}
    }
    // An ephemeral spiral of grains, its angular front is gradually written.
    for(let i=0;i<340;i++){const birth=1.2+i*.009;if(t<birth)break;const age=t-birth,a=i*.047+age*.28+seed,r=(45+i*.36)*unit;
      const x=w*.5+Math.cos(a)*r*1.5,y=h*.53+Math.sin(a)*r*.65-age*9*unit;
      c.globalAlpha=fade*ease(age/.3)*(1-ease(age/4))*.6;c.fillStyle='#f7d69b';c.fillRect(x,y,1.1*unit,.8*unit);}
  }
  function leaf(x,y,size,angle,alpha,index) {
    c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(angle);c.drawImage(sprites.leaf[index%8],-size,-size,size*2,size*2);c.restore();
  }
  function blossom(f, age, fade, x, y) {
    const open=ease(age/1.5),size=f.size;
    glow(x,y,size*3,'#f7cf8d',fade*open*.16);
    c.save();c.translate(x,y);
    for(let layer=0;layer<2;layer++)for(let j=0;j<f.petals;j++){
      const a=j/f.petals*TAU+layer*.42+f.phase, tilt=.12+.88*ease((age-j*.055-layer*.18)/1.4),r=size*(layer?.32:.62)*tilt;
      c.save();c.rotate(a);c.translate(r,0);c.rotate(.8);c.globalAlpha=fade*ease(age/.3)*(layer?.95:.85);
      // Each petal unfolds around its attachment with distinct shading and veins.
      c.scale(tilt,1);c.drawImage(sprites.petal[j%8],-size*.63,-size*.63,size*1.26,size*1.26);c.restore();
    }
    c.globalAlpha=fade*open;c.fillStyle='#81501f';c.beginPath();c.arc(0,0,size*.17,0,TAU);c.fill();
    c.fillStyle='#ffe1a0';for(let j=0;j<13;j++){const a=j*2.4,r=Math.sqrt(j)*size*.038;c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,Math.max(.6,unit),0,TAU);c.fill();}c.restore();
  }
  function vegetation(t,fade,bloom) {
    atmosphere(t,fade,bloom?'#94603a42':'#183c285a');
    for(const root of paths){const age=t-root.birth;if(age<0)continue;const head=clamp(age/root.duration);
      c.globalAlpha=fade;stroke(root.points,root.width+2,'#080f0b6b',0,head,2,3);
      // Taper each newly grown segment; bark has a shaded edge and fine highlights.
      for(let i=0;i<60;i++){const f=i/60;if(f>head)break;const end=Math.min(head,(i+1.2)/60),width=root.width*(1-f*.82);
        stroke(root.points,width,bloom?'#756c40':'#37432b',f,end);stroke(root.points,Math.max(.5,width*.20),bloom?'#d4bd7b':'#a2a169',f,end,-width*.2,-.8);
        if(i%3===0)stroke(root.points,.6,'#121d12a0',f,Math.min(end,f+.009),width*.18,0);
      }
      if(head<1){const tip=sample(root.points,head);glow(tip.x,tip.y,22*unit,bloom?'#ffe1a6':'#c4e49a',fade*.2);}
    }
    for(const f of flowers){const age=t-f.birth;if(age<0)continue;const growth=ease(age/.9),x=f.x+Math.cos(f.angle)*f.length*growth,y=f.y+Math.sin(f.angle)*f.length*growth;
      c.globalAlpha=fade;c.strokeStyle=bloom?'#99a36b':'#788854';c.lineWidth=1.2*unit;c.beginPath();c.moveTo(f.x,f.y);c.quadraticCurveTo(f.x+f.side*f.length*.4,f.y,x,y);c.stroke();
      if(bloom){leaf(f.x+f.side*8*unit,f.y-9*unit,f.size*.45*growth,f.angle,fade*.8,f.sprite);blossom(f,Math.max(0,age-.35),fade,x,y);}
      else {const unfurl=ease((age-.15)/1.1);leaf(x,y,f.size*unfurl,f.angle+.7+Math.sin(t*.6+f.phase)*.04,fade,f.sprite);
        if(age>1.1){glow(x-3*unit,y-6*unit,3*unit,'#effacb',fade*.4);}}
    }
    for(const p of particles){const age=t-p.birth-1;if(age<0)continue;const x=(p.x+Math.sin(age*.3+p.phase)*w*.1+w)%w,y=(p.y-age*(bloom?22:12)*p.speed+h*2)%h;
      const alpha=fade*ease(age)*(.3+.5*Math.sin(age+p.phase)**2);
      if(bloom&&p.sprite<2){const size=(4+p.z*7)*unit;c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(p.phase+age*.25);c.scale(Math.cos(age+p.phase)*.65+.35,1);c.drawImage(sprites.petal[p.sprite],-size,-size,size*2,size*2);c.restore();}
      else {c.globalAlpha=alpha*.6;c.fillStyle=bloom?'#fce3a6':'#cad8a2';c.beginPath();c.arc(x,y,p.size*.7*unit,0,TAU);c.fill();if(p.z>.9)glow(x,y,7*unit,bloom?'#f4c575':'#aad477',alpha*.23);}
    }
  }
  function stop(){cancelAnimationFrame(frame);frame=0;canvas.classList.remove('is-active');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);}
  function play(id){
    stop();if(document.hidden)return;kind=id;w=innerWidth;h=innerHeight;unit=Math.max(.65,Math.min(1.35,w/1200));
    const dpr=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);c.setTransform(dpr,0,0,dpr,0,0);c.lineCap='round';c.lineJoin='round';
    if(!sprites.rock)for(const name of ['rock','leaf','petal','cloud'])sprites[name]=Array.from({length:name==='cloud'?1:8},(_,i)=>sprite(name,i));
    setup();canvas.dataset.effect=id;canvas.classList.add('is-active');start=performance.now();last=0;frame=requestAnimationFrame(draw);
  }
  function draw(now){
    const elapsed=(now-start)/1000;if(elapsed>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);if(now-last<30)return;last=now;c.clearRect(0,0,w,h);c.globalAlpha=1;c.globalCompositeOperation='source-over';
    const t=reduce.matches?4.5:elapsed,fade=reduce.matches?Math.sin(elapsed/2.2*Math.PI)*.4:ease(t/.6)*(1-ease((t-9)/3));
    if(kind==='tide')water(t,fade);else if(kind==='earth')earth(t,fade);else if(kind==='sand')sand(t,fade);else vegetation(t,fade,kind==='bloom');
    c.globalAlpha=1;c.globalCompositeOperation='source-over';
  }
  for(const id of ids)document.addEventListener('armory:'+id,()=>play(id));
  document.addEventListener('armory:clear-effect',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);reduce.addEventListener('change',stop);
})();
