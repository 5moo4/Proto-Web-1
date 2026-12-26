// XXXI • Beyond the cut. One scene stays fixed behind each shifting glass edge.
'use strict';
ArmoryNature('rift',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const seed=r(1,63),unit=Math.min(h,w*.82),mobile=w<h*.77;
  const sky=gl&&atmosphere(`
    float hash(float x){return fract(sin(x*42.352+seed)*3928.348);}
    float mist(vec2 p){
      float m=0.;
      mat2 turn=mat2(1.6,1.3,-1.3,1.6);
      float a=.58;
      for(int i=0;i<6;i++){
        m+=a*field(p).r;
        a*=.54; p=turn*p+3.;
      }
      return m;
    }
    // Three parallax layers of broken belfries and lancet windows.
    vec3 beyond(vec2 p,float side){
      float u=time*.016;
      vec2 star=p-vec2(.012,-.123+side*.04);
      star.x*=min(1.,view.x/view.y/.96);
      float d=length(star);
      vec2 st=star*5.;
      st+=field(st*1.3-u).gb*.66;
      float clouds=mist(st+vec2(u+side*seed,u));
      float fire=pow(max(0.,.55+clouds),3.);
      vec3 col=mix(vec3(.055,.035,.24),vec3(1.,.61,.89),smoothstep(-.49,.11,p.y));
      col+=vec3(.49,.21,.89)*clouds+vec3(.35,.36,.83)*fire;
      col+=vec3(.46,.41,.58)*exp(-d*10.);
      vec2 dots=p*204.;
      col+=smoothstep(.44,.49,field(floor(dots)).x)*bell(5.*length(fract(dots)-.5));
      float moon=1.-smoothstep(.048,.051,d);
      if(side<0.){
        col=mix(col,vec3(.23,.085,.34)+clouds*.17,moon);
        col+=vec3(1.,.72,.92)*exp(-abs(d-.05)*245.)*(1.+star.x*side*14.);
      }
      for(int i=0;i<3;i++){
        float k=float(i);
        float x=p.x*(19.-k*5.)+k*5.+side*seed+(.13+.22*k)*sin(u*7.);
        float y=p.y-.055-.092*k;
        float id=floor(x);
        float a=hash(id+78.*k*side);
        float localX=fract(x)-.5,dx=abs(localX);
        float tower=max(0.,a-.11)*(.25+.075*k);
        float taper=.21+.15*hash(id+seed);
        float roof=-tower+min(.069,dx*taper)+.015*step(.18,dx);
        roof+=.016*step(.24,dx)+.023*step(.3,dx)+.26*step(.381,dx);
        // A needle at the crown, flanking pinnacles and pierced viaducts.
        roof-=.039*bell(dx*72.)+.061*bell((dx-.245)*49.);
        roof-=.035*bell((dx-.341)*56.);
        vec3 rubble=field(vec2(x*23.,y*163.));
        roof+=.005*rubble.g+.003*field(vec2(x*63.,y*315.)).x;
        float ground=y+.063*field(vec2(x*1.55,k)).b+.024*field(vec2(x*8.,k)).g;
        float silhouette=max(ground,y-roof);
        float bridge=y+.058+.021*k;
        float arch=min(bridge,.014+.063*(1.-dx*2.)-bridge);
        silhouette=max(silhouette,arch);
        vec3 stone=mix(vec3(.38,.21,.53),vec3(.035,.023,.084),k*.49);
        vec2 brick=vec2((dx+.05)*10.,(y+tower)*(43.-k*8.));
        vec2 cell=fract(brick)-.5;
        float trim=bell((dx-.189)*129.)+bell((dx-.293)*142.)+bell((dx-.33)*85.);
        float face=step(-.05,localX)*(.38+.54*rubble.r)+.33*rubble.g;
        face+=.43*trim+.27*bell(cell.y*38.)+.45*step(.3,dx);
        stone+=vec3(.158,.099,.17)*face*(1.-.64*smoothstep(.0,.19,y));
        stone+=vec3(.42,.24,.37)*bell(510.*silhouette);
        float lancet=step(.067,y+tower)*step(dx,.3)*step(abs(cell.x),.203);
        lancet*=step(abs(cell.y)+.59*abs(cell.x),.383);
        vec3 light=field(floor(brick)+vec2(id,seed));
        stone*=1.-.58*lancet;
        stone+=vec3(1.,.65,.25)*lancet*smoothstep(.07,.32,light.r);
        stone+=vec3(.45,.19,.11)*bell(cell.x*4.)*max(.0,light.r)*step(.067,y+tower);
        col=mix(col,stone,smoothstep(-.001,.001,silhouette));
        float fog=mist(p*vec2(8.,22.)+vec2(k+seed+.91*u,k*.59));
        col+=vec3(.44,.29,.68)*max(0.,fog+.29)*bell((y-.03)*9.);
      }
      return col;
    }
    void main(){
      vec2 pixel=uv*view;
      float side=pixel.x<blade.x?-1.:1.;
      float span=max(1.,side>0.?view.x-blade.x:blade.x);
      float y=uv.y-.5-side*.056;
      float clock=time-(side>0.?.43:0.);
      float growth=smoothstep(0.,2.03,clock);
      float open=smoothstep(.34,3.83,clock)*(1.-smoothstep(8.3,11.8,clock));
      float portrait=1.-smoothstep(.65,1.1,view.x/view.y);
      float mid=.558+.197*portrait+y*side*(.51-.21*portrait)+.042*sin(y*11.+seed+side);
      vec2 q=vec2(abs(pixel.x-blade.x)/span-mid,y);
      float range=max(.0001, (.58+.05*side)*growth);
      float profile=max(0.,1.-abs(y)/range);
      float spread=(.004+open*(.24+.032*sin(time+side)))*profile;
      vec2 p=vec2(q.x,uv.y);
      vec3 folds=field(p*vec2(6.,10.)+seed);
      float ripple=folds.b*.045+field(p*vec2(24.,42.)+time*.07).g*.028
         +field(p*vec2(120.,221.)-time*.22).b*.015;
      float dist=(abs(q.x+ripple)-spread-folds.r*spread*.36)*span;
      float hot=exp(-abs(dist)*.38)+.59*exp(-abs(dist)*.075);
      float fine=bell((dist-13.-folds.b*41.)*.8)*smoothstep(.02,.42,folds.g);
      float veil=exp(-abs(dist)/(.12*span))*(.53+folds.g);
      float mask=1.-smoothstep(-1.,1.,dist);
      float bound=smoothstep(0.,.091,profile)*growth;
      vec3 col=vec3(.53,.205,1.)*(.41*veil+hot+fine);
      col+=vec3(.92,.84,1.)*bell(dist*.69);
      if(dist<1.){
        vec2 coords=vec2((q.x+y*side*(.51-.21*portrait)+.042*sin(y*11.+seed+side))*max(span/view.y,.48),y);
        coords+=folds.gb*.053*exp(-abs(dist)*.06);
        coords.x+=.02*sin(time*.46+side);
        col+=mask*beyond(coords,side);
      }
      float alpha=.95*mask+.31*hot+.52*veil;
      vec2 sword=(pixel-blade.xy)/blade.z;
      float glow=smoothstep(.17,.27,sword.y)*(1.-smoothstep(.8,.91,sword.y));
      bound*=1.-.54*portrait*max(bell((uv.y-.2)*10.),bell((uv.y-.83)*7.));
      col*=bound;
      col+=vec3(.34,.14,.76)*glow*exp(-abs(sword.x)*23.)*(.58+.34*sin(13.*sword.y+time*3.));
      gl_FragColor=vec4(col,min(1.,alpha*bound));
    }
  `,seed);

  const randShape=()=>Array.from({length:4},(_,i)=>{
    const a=i*Math.PI*.5+r(-.3,.3);
    return [Math.cos(a)*r(.26,.59),Math.sin(a)*r(.66,1.1),r(-.1,.11)];
  }).concat([[.14,.04,.28],[-.09,-.16,-.24]]);
  const glass=Array.from({length:mobile?40:74},(_,i)=>({
    s:i%2?1:-1,edge:r(0,1)<.48?1:-1,y:r(-.47,.47),start:r(.03,3.12),drift:r(.025,.25),
    size:unit*(.005+.065*Math.pow(Math.random(),3)),angle:r(0,6.28),speed:r(-2,2),shape:randShape()
  })).sort((a,b)=>a.size-b.size);
  function cut(t,b,s,y,side){
    const span=s>0?w-b.x:b.x;
    const age=t-(s>0?.43:0);
    const extent=(.58+.05*s)*smooth(age/2.03);
    const wave=smooth((age-.34)/3.49)*(1-smooth((age-8.3)/3.5));
    const width=(.004+wave*(.24+.032*Math.sin(t+s)))*Math.max(0,1-Math.abs(y)/(extent+.0001));
    const notch=.011*Math.sin(y*142+seed)+.009*Math.sin(y*242+s)+.017*Math.sin(y*66+seed);
    const portrait=1-smooth((w/h-.65)/.45);
    return b.x+s*span*(.558+.197*portrait+y*s*(.51-.21*portrait)+.042*Math.sin(y*11+seed+s)+side*width+notch);
  }
  function fallback(t,b){
    for(const s of [-1,1]){
      const y0=.5+s*.056,age=t-(s>0?.43:0),len=(.58+.05*s)*smooth(age/2.03);
      if(len<=0)continue;
      c.save();c.beginPath();
      for(const e of [-1,1]){
        for(let i=0;i<=160;i++){
          const y=e*len*(1-i/80);
          c.lineTo(cut(t,b,s,y,e),(y0+y)*h);
        }
      }
      c.closePath();
      const grd=c.createLinearGradient(0,0,0,h);
      ['#080623','#452767','#dfb3ff','#2c1745','#060813'].forEach((color,i)=>grd.addColorStop(i*.25,color));
      c.fillStyle=grd;c.shadowColor='#9954ff';c.shadowBlur=23;c.strokeStyle='#b693ff';c.lineWidth=6;c.stroke();
      c.fill();c.lineWidth=1.55;c.strokeStyle='#fffffe';c.stroke();c.clip();c.shadowBlur=0;
      const x=cut(t,b,s,0,0);
      if(s<0){
        c.fillStyle='#351548';c.beginPath();c.arc(x,(y0-.095)*h,.057*unit,0,Math.PI*2);
        c.shadowColor='#c4a5ff';c.shadowBlur=17;c.fill();c.stroke();c.shadowBlur=0;
      }
      c.fillStyle='#fffaff';
      for(let i=0;i<156;i++)c.fillRect(x+Math.sin(32*i+seed)*w*.21,(.5+.5*Math.sin(1.3*i))*y0*h,1.3,1.3);
      for(let i=0;i<21;i++){
        const X=x+(i-10)*unit*.039,Y=h*(y0+.093+.1*Math.sin(i*7.77+seed));
        c.fillStyle=i%2?'#170d2a':'#30174b';c.beginPath();c.moveTo(X,Y);
        c.lineTo(X+.015*unit,Y-.084*unit);c.lineTo(X+.03*unit,Y);
        c.lineTo(X+.03*unit,h);c.lineTo(X,h);c.fill();
        c.fillStyle='#ffc597';c.fillRect(X+.02*unit,Y+unit*.03,.002*unit,.012*unit);
      }
      c.restore();
    }
  }
  function shard(o,x,y,t,a){
    const A=o.angle+t*o.speed,B=o.angle*.73+t*.37,C=o.angle+t*.24;
    const u=Math.cos(A),v=Math.sin(A),m=Math.cos(B),n=Math.sin(B),k=Math.cos(C),l=Math.sin(C);
    const p=o.shape.map(([X,Y,Z])=>{
      const U=u*X-v*Z,V=v*X+u*Z,Q=Y*m-V*n;
      return [U*k-Q*l,U*l+Q*k,Y*n+V*m];
    });
    c.globalAlpha=a;
    for(let i=0;i<8;i++){
      const P=p[i%4],Q=p[(i+1)%4],R=p[i<4?4:5];
      const U=Q[0]-P[0],V=Q[1]-P[1],W=Q[2]-P[2],X=R[0]-P[0],Y=R[1]-P[1],Z=R[2]-P[2];
      const dir=i<4?1:-1;
      const nx=(V*Z-W*Y)*dir,ny=(W*X-U*Z)*dir,nz=(U*Y-V*X)*dir;
      if(nz<0)continue;
      const mag=Math.hypot(nx,ny,nz);
      const sheen=Math.pow(Math.max(0,(nx*o.s*.5-ny*.55+nz*.67)/mag),15);
      const light=.55+.48*(nx*o.s-ny*.47)/mag;
      const tip=(1-nz/mag)**2;
      c.beginPath();
      for(const v of [P,Q,R])c.lineTo(x+v[0]*o.size,y+v[1]*o.size);
      c.closePath();
      const facet=c.createLinearGradient(x+P[0]*o.size,y+P[1]*o.size,x+R[0]*o.size,y+R[1]*o.size);
      facet.addColorStop(0,'rgb('+(10+light*58+sheen*214+tip*95)+','+(6+light*37+sheen*209+tip*49)+','+(25+light*105+sheen*230+tip*174)+')');
      facet.addColorStop(.72,light+sheen>.89?'#bdacff':'#0c031d');
      facet.addColorStop(.78,light>.77?'#ffe6ff':'#221147');
      facet.addColorStop(1,'#190c2c');
      c.fillStyle=facet;
      c.fill();c.lineWidth=.55+tip;c.strokeStyle='rgba(226,204,255,'+(.15+tip*.85+sheen*.57)+')';c.stroke();
    }
  }
  return (t,b)=>{
    if(sky)sky(t,b);else fallback(t,b);
    for(const o of glass){
      const age=t-o.start-1.81*Math.abs(o.y);
      if(age<=0)continue;
      const y=o.y-.052*age+.024*Math.sin(age+o.angle);
      const x=cut(t,b,o.s,o.y,o.edge)+unit*o.edge*o.s*o.drift*(1-Math.exp(-age*.69));
      const Y=h*(.5+o.s*.056+y);
      if(Y< -o.size||x< -o.size||x>w+o.size)continue;
      const a=smooth(age/.52)*smooth((11.5-t)/1.65)*smooth((Math.abs(x-b.x)-b.width*.19)/(b.width*.26));
      if(a>.005)shard(o,x,Y,t,a);
    }
  };
});
