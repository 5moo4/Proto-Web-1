// XLI • Lamellar iron. Moisture creeps along seams and under rivets. The
// swollen oxide crust splits open, revealing the forge behind the armour.
'use strict';
ArmoryNature('rust',({w,h,ctx:c,gl,atmosphere,random:r,smooth})=>{
  const seed=r(1,62),unit=Math.min(w,h),mobile=w<h;
  const iron=gl&&atmosphere(`
    vec3 pits(vec2 p){
      vec3 total=vec3(0.);
      float a=.53;
      for(int i=0;i<7;i++){
        total+=a*field(p);
        p=mat2(1.54,1.42,-1.42,1.54)*p+4.;a*=.62;
      }
      return total;
    }
    float fractures(vec2 p){
      vec2 home=floor(p);
      float first=8.,second=8.;
      for(int i=-1;i<=1;i++){
        for(int j=-1;j<=1;j++){
          vec2 o=home+vec2(float(i),float(j));
          vec2 diff=p-o-.5-field(o+seed).gb*.91;
          float d=dot(diff,diff);
          second=min(second,max(first,d));first=min(first,d);
        }
      }
      return second-first;
    }
    void main(){
      vec2 px=uv*view;
      float s=sign(px.x-blade.x);
      float span=max(1.,s>0.?view.x-blade.x:blade.x);
      float unit=min(view.x,view.y);
      float edge=abs(px.x-blade.x)/span;
      float portrait=1.-smoothstep(.52,1.2,view.x/view.y);
      float t=time;
      float enter=smoothstep(0.,1.67,t);
      float spread=smoothstep(.58,6.18,t);
      vec2 p=vec2((1.-edge)*span,px.y)/unit;
      p.x+=.23*max(0.,1.1-t)*max(0.,1.1-t);
      vec2 stone=p*10.+vec2(seed*s,seed);
      vec3 grain=pits(stone);
      vec3 fine=field(stone*90.);
      float smoke=pits(vec2(p.x*6.,p.y*3.+t*.33)+grain.br).r;
      float ember=bell((p.y-.84+smoke*.21)*4.87)*(.47+smoke);
      vec3 back=vec3(.18,.092,.051)*(.43+smoke)+vec3(.84,.22,.018)*ember;
      float alpha=.24*enter;
      vec3 col=back*alpha;
      // The hammered plates curve with the contour of the cuirass.
      float curve=abs(uv.y-.5);
      float rows=uv.y*4.39+.34*p.x+.24*sin(p.x*5.1+seed)+s*.25;
      float row=floor(rows);
      float y=fract(rows);
      float breadth=.569-.188*portrait+.15*curve+.062*sin(row*4.+seed*s);
      float lip=(breadth+edge-1.-.103*abs(y-.51))*span/unit;
      lip-=.12*(1.-enter);
      float seam=min(y,1.-y)*view.y/(4.39*unit);
      float edgeWear=grain.b*.013+fine.r*.0012;
      float d=min(lip,seam)+edgeWear;
      float D=lip+edgeWear;
      float transition=grain.g+.52*grain.r+.23*bell(d*52.)+.106*edge+.084*fine.g;
      float rot=transition+spread*.92-.69;
      float flake=fractures(stone*1.34+grain.rb*.33+fine.bg*.017);
      float split=smoothstep(.07,.8,rot)*(1.-smoothstep(.001,.041,flake));
      float perforation=rot-.587+.17*grain.r+.16*split+smoothstep(6.1,10.77,t)*.69;
      float intact=(1.-smoothstep(-.026,.017,perforation))*smoothstep(-.003,.001,D);
      if(D>-.008){
        float tooth=grain.r+.23*fine.b;
        float oxide=smoothstep(-.04,.084,rot);
        float frost=.245*field(vec2(stone.x*1.82,stone.y*130.)).b;
        float gleam=bell((y-.19-.065*sin(t*1.16+seed+row))*5.1);
        float diffuse=.21+.61*gleam+.12*sin(p.x*42.+s*row)+.15*tooth+frost;
        vec3 steel=vec3(.44,.468,.498)*diffuse+vec3(.18,.092,.03)*bell((y-.86)*6.);
        vec3 iron=mix(vec3(.14,.059,.034),vec3(.61,.224,.059),smoothstep(-.39,.18,tooth));
        iron=mix(iron,vec3(.95,.569,.229),smoothstep(.27,.59,tooth+.17*fine.r));
        float crust=grain.b+.47*grain.g+.36*fine.b;
        iron*=.84+.58*crust+.46*gleam;
        iron+=vec3(.26,.156,.059)*bell(rot*9.);
        vec3 material=mix(steel,iron,oxide);
        // Punched fasteners cast a shadow below the shaft.
        vec2 bolt=vec2(lip-.041,(y-.49)*view.y/(4.39*unit))/.016;
        float radius=length(bolt);
        material*=1.-.71*bell((length(bolt-vec2(.16,.34))-.98)*2.5);
        vec3 normal=vec3(bolt,sqrt(max(0.,1.-radius*radius)));
        float light=max(.06,dot(normal,vec3(.36,-.79,.5)));
        vec3 head=material*(light+.42)+vec3(.38,.29,.17)*pow(light,9.);
        material=mix(material,head,1.-smoothstep(.91,1.,radius));
        material*=.27+.73*smoothstep(.001,.013,d);
        material+=vec3(.36,.248,.156)*bell((d-.006)*673.)*(.78+tooth);
        material*=1.-.89*split;
        material+=vec3(.337,.194,.099)*bell((flake-.046)*63.)*oxide;
        material+=vec3(.67,.26,.048)*bell((perforation+.036)*43.);
        material*=1.-.84*bell((perforation+.006)*117.);
        float core=smoothstep(.21,.56,abs(px.x-blade.x)/blade.z);
        float weight=enter*intact*core;
        col=mix(col,material,weight);
        alpha=mix(alpha,.99,weight);
        col+=vec3(.95,.29,.028)*exp(-abs(perforation)*29.)*smoothstep(.1,.5,oxide)*core*enter*.37;
      }
      col+=vec3(.61,.164,.02)*exp(-abs(D)*22.)*(.33+grain.b)*enter*smoothstep(0.,.044,seam);
      col+=vec3(.82,.186,.019)*ember*smoothstep(.21,.69,edge)*(1.-intact)*enter;
      gl_FragColor=vec4(max(col,vec3(0.)),alpha);
    }
  `,seed);
  const fragments=Array.from({length:mobile?218:469},(_,i)=>({
    x:r(.46,.997),y:r(-.12,1.04),s:i%2?1:-1,
    start:r(-.09,8.96),life:r(1.09,2.75),color:r(0,1),rot:r(0,6.29),v:r(4,9),
    hot:Math.random()<.46,size:unit*(.0016+.018*Math.random()**4),
    path:Array.from({length:6},(_,i)=>[Math.cos(i*1.047)*r(.57,1.06),Math.sin(i*1.047)*r(.42,1.18)])
  }));
  function grainPattern(){
    const panel=document.createElement('canvas');
    panel.width=panel.height=192;
    const brush=panel.getContext('2d'),tex=brush.createImageData(192,192);
    for(let i=0;i<tex.data.length;i+=4){
      const z=Math.random()**2;
      tex.data.set([z*255,z*177,z*121,z<.94?96:160],i);
    }
    brush.putImageData(tex,0,0);
    return c.createPattern(panel,'repeat');
  }
  const grit=!gl&&grainPattern();
  function fallback(t,b){
    c.save();c.globalAlpha=.91*smooth(t/1.14);
    for(const s of [-1,1]){
      const span=(s>0?w-b.x:b.x)*(mobile?.37:.52);
      c.save();c.translate(s>0?w:0,0);c.scale(-s,1);
      for(let i=-1;i<5;i++){
        const y=h*(i*.24+.057),W=span*(1+.118*Math.sin(i*4+seed*s));
        const g=c.createLinearGradient(0,y,0,y+.24*h);
        ['#1b1414','#75675d','#322622','#0e0806'].forEach((color,j)=>g.addColorStop([0,.07,.71,1][j],color));
        c.save();c.beginPath();c.moveTo(0,y);c.lineTo(W,y+.024*h);c.lineTo(W*.98,y+.264*h);c.lineTo(0,y+.24*h);
        c.fillStyle=g;c.fill();c.strokeStyle='#b07745';c.stroke();c.clip();
        for(let j=0;j<97;j++){
          const m=Math.sin(seed+i*52+j*616.13),x=W*(.45+.55*m),yy=y+h*(.141+.126*Math.cos(143.63*j));
          const R=unit*.042*smooth((t-1.5-1.58*Math.sin(m*75))/3.6);
          if(!R)continue;
          const tint=c.createRadialGradient(x,yy,0,x,yy,R);
          tint.addColorStop(0,j%3?'#bc5419ba':'#2a0a04dd');tint.addColorStop(1,'#81210900');
          c.fillStyle=tint;c.fillRect(x-R,yy-R,2*R,2*R);
        }
        c.fillStyle=grit;c.fillRect(0,y,W,h*.27);
        const bx=W*.84,by=y+h*.136,r=unit*.017;
        const bolt=c.createRadialGradient(bx-.4*r,by-.68*r,.15*r,bx,by,r);
        bolt.addColorStop(0,'#ecc996');bolt.addColorStop(.29,'#ad6c3c');bolt.addColorStop(1,'#1d0e02');
        c.fillStyle=bolt;c.beginPath();c.arc(bx,by,r,0,6.29);c.fill();c.strokeStyle='#110b08';c.stroke();
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  return (t,b)=>{
    if(iron)iron(t,b);else fallback(t,b);
    for(const o of fragments){
      const age=t-o.start,q=age/o.life;
      if(q<0||q>=1)continue;
      const span=o.s>0?w-b.x:b.x;
      const x=b.x+o.s*span*(o.x-q*.19+.046*Math.sin(age*3+o.rot));
      const y=h*(o.y+(o.hot?-.71*q:.78*q*q-.087*q));
      if(y< -22||y>h+22)continue;
      const f=o.rot+age*o.v;
      c.globalAlpha=smooth(q*6)*smooth((1-q)*4)*smooth((Math.abs(x-b.x)-b.width*.22)/(b.width*.32));
      c.save();c.translate(x,y);
      if(o.hot){
        c.globalCompositeOperation='lighter';c.rotate(o.s*Math.cos(f)*.39);
        c.fillStyle='#ff8c21';c.shadowColor='#ff6521';c.shadowBlur=7;
        c.beginPath();c.ellipse(0,0,.5+o.color,1.5+o.size*.31,0,0,6.29);c.fill();
      }else{
        c.rotate(f*.46);c.scale(o.size,o.size*(.1+.91*Math.abs(Math.sin(f))));
        const g=c.createLinearGradient(-1,-1,1,1);
        g.addColorStop(0,'#ffe5b8');g.addColorStop(.28,'#a74b20');g.addColorStop(.42,'#401a0a');g.addColorStop(1,'#0b0808');
        c.beginPath();for(const pt of o.path)c.lineTo(...pt);
        c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#180908';c.lineWidth=.08;c.stroke();
      }
      c.restore();
    }
  };
});
