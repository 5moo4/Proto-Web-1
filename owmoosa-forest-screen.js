// XIV · 고목의 맹약
'use strict';
ArmoryNature('forest',({w,h,ctx,gl,random:r,smooth,program,noise,quad,buffer,actor,spatial})=>{
  const {PI,sin,cos,min,max,floor}=Math;
  const tau=2*PI,S=min(w,h),seed=r(0,89);
  const paths=[],leaves=[];
  const place=(p,d,a,z=0)=>[p[0]+cos(a)*d,p[1]+sin(a)*d,p[2]+z];

  // Set out the limbs in three dimensions. Twining runners travel in front of
  // and behind the bark, and every shoot inherits its parent's local clock.
  function limb(points,size,born,duration,order){
    const rays=[],n=order===0?112:order===1?38:15;
    const phase=r(0,tau),m=points.length-1;
    function curve(u){
      const t=u*m,i=min(m-1,floor(t)),f=t-i;
      return points[i].map((b,k)=>{
        const a=points[max(i-1,0)][k],c=points[i+1][k],d=points[min(m,i+2)][k];
        return b+f*.5*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
      });
    }
    for(let i=0;i<=n;i++){
      const u=i/n,q=curve(u);
      const v=sin(15*u+phase)*.1+sin(39*u+phase)*.067+.043*sin(83*u);
      q[0]+=size*v*sin(PI*u);q[1]+=size*.184*sin(u*21+phase)*sin(PI*u);
      const radius=size*(1-u)**(order?.8:1.1)*(1+v+.078*r(-1,1));
      rays.push({q,radius,born:born+duration*(.76*u+.24*u*u)});
    }
    paths.push({rays,phase,order});
    for(let i=0;i<=n;i++){
      const a=rays[max(0,i-2)].q,b=rays[min(n,i+2)].q;
      rays[i].angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    }
    if(!order){
      for(let j=0;j<3;j++){
        const twist=r(3.2,6.7)*tau*(j===1?1:-1),offset=r(0,tau),width=r(.09,.285);
        const wrap=rays.map(({q,radius,angle,born},i)=>{
          const spin=twist*i/n+offset+.51*sin(i*.16+phase);
          const pos=place(q,cos(spin)*radius*1.12,angle+PI/2,sin(spin)*radius*1.12);
          return {q:pos,radius:radius*width,born:born+.23+.31*j,angle};
        });
        for(let i=0;i<=n;i++){
          const a=wrap[max(0,i-1)].q,b=wrap[min(n,i+1)].q;
          wrap[i].angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
        }
        paths.push({rays:wrap,phase:offset,order:1});
      }
    }
    if(order<2){
      const count=order?2:6;
      for(let j=0;j<count;j++){
        const side=j%2?1:-1;
        const node=rays[floor(n*(r(.18,.28)+j*.84/count))];
        const a=node.angle+side*r(.59,1.32);
        const len=order?S*r(.035,.095):min(S*.275,w*.222)*r(.64,1.27);
        const p1=place(node.q,len*.31,a,len*.12);
        const p2=place(p1,len*.38,a+side*r(-.73,.66),len*.085);
        const end=place(p2,len*.33,a+side*r(-1.32,.38),len*.063);
        limb([node.q,p1,p2,end],node.radius*r(.33,.52)+S*.001,node.born+r(.02,.42),order?.78:r(.86,1.69),order+1);
      }
    }
    // Stagger the youngest leaves along the outer shoots.
    {
      const count=order===0?18:order===1?7:5;
      for(let j=0;j<count;j++){
        const u=order?r(.18,.31)+j*.67/count:r(.43,.48)+j*.53/count;
        const node=rays[floor(u*n)],side=j%2?1:-1;
        const angle=node.angle+side*(j===count-1?.17:r(.53,1.31));
        const length=S*r(.041,.112)*(order===1?1:order===0?.51:.66);
        const q=order?node.q:place(node.q,node.radius*.69,angle,node.radius*.66);
        leaves.push({q,angle,length,pitch:r(-.39,.85),roll:r(-.95,.95),phase:r(0,66),born:node.born+r(.06,.67)});
      }
    }
  }
  // The flanking trees rise first. Branches reach across from above later.
  for(const side of [-1,1]){
    const edge=(x,y,z)=>[w*(.5+side*(.5-x)),h*y,z*S];
    const offset=r(.05,.13),birth=r(.03,.43);
    limb([edge(r(.23,.41),1.13,.08),edge(.23,.936,.038),edge(offset,.82,.05),
      edge(offset+r(.01,.067),.635,.039),edge(offset*.62,.49,.093),edge(offset+.076,r(.282,.363),.13),
      edge(.27,r(.143,.291),.077),edge(.352,r(.168,.308),.047)],S*r(.049,.076),birth,r(3.2,3.86),0);
    limb([edge(-.096,r(.08,.34),.17),edge(offset,r(.097,.211),.12),edge(.184,.11,.11),
      edge(.296,r(.015,.134),.085),edge(.389,.027,.01)],S*r(.046,.064),r(.67,1.34),r(2.43,3.07),0);
    limb([edge(-.075,.934,.135),edge(.057,r(.804,.97),.129),edge(.14,.82,.134),
      edge(.242,r(.713,.846),.126),edge(.328,r(.617,.76),.087)],S*r(.032,.05),r(.13,.64),r(2.17,3.15),0);
  }

  const common=`
    precision highp float;
    uniform vec2 view,sun;
    uniform float t,seed;
    uniform sampler2D field;
    uniform vec3 sword;
    vec3 n(vec2 p){
      vec2 f=fract(p);
      return texture2D(field,(floor(p)+f*f*(3.-2.*f)+.5)/256.).rgb-.5;
    }
    float shade(vec2 pos){
      vec2 p=pos/min(view.x,view.y);
      vec2 st=p*6.2+seed+vec2(.31*sin(t*.73+p.y),.32*cos(t*.66+p.x));
      float d=n(st).x+.57*n(2.43*st+.25*t).y+.28*n(5.84*st).z;
      return .17+.83*smoothstep(-.37,.34,d);
    }
    float aperture(vec2 pos){
      vec2 p=(pos-sword.xy)/sword.z;
      return smoothstep(.05,.205,length(vec2(p.x,max(0.,abs(p.y)-.41))));
    }`;
  const skyVS=`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){
      uv=corner;
      gl_Position=vec4(corner*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    }`;
  const skyFS=common+`
    varying vec2 uv;
    uniform vec4 floorPatch;
    void main(){
      vec2 pos=uv*view,delta=pos-sun;
      vec2 d=delta/min(view.x,view.y);
      float ratio=delta.x/max(1.,delta.y+view.y*.32);
      vec2 p=uv*vec2(3.7,4.36)+seed;
      vec3 v=n(p+vec2(.071,.14)*t);
      vec3 low=n(p*2.3+v.xy*.85)+.49*n(p*4.72-v.yz+t*.17)+.21*n(p*13.+v.xy);
      float b=ratio+.023*sin(t*.46+seed)+seed;
      float shaft=n(vec2(22.*b,.16*t)).r+.59*n(vec2(51.*b,t*.37)).g+.36*n(vec2(139.*b,t*.51)).b;
      float spread=exp(-1.9*pow(abs(ratio+.45),2.));
      float rays=(.39+.95*max(-.39,shaft))*spread*exp(-uv.y*2.07);
      float haze=clamp(.39+v.x+.43*low.y,0.,1.);
      float gap=aperture(pos);
      float depth=smoothstep(0.,2.18,t);
      float light=exp(-length(d)*3.32)*.72+rays*(.45+.68*haze);
      float sunlit=shade(pos);
      vec3 mist=vec3(.029,.088,.064)+vec3(.18,.25,.085)*haze*sunlit;
      vec3 colour=mix(mist,vec3(.065,.117,.08),.54*uv.y)*(.52+.62*haze);
      colour+=vec3(1.,.91,.612)*light*(1.-uv.y*.22);
      vec2 local=(pos-sword.xy)/sword.z;
      colour+=vec3(.25,.74,.18)*exp(-length(local*vec2(10.,2.9)))*(.55+low.x);
      float alpha=.47+.16*haze;
      vec4 result=vec4(colour*(.3+.7*gap),alpha*gap)*depth;
      // Sloping forest floor, laid down before the animal enters the clearing.
      vec2 soil=(pos-floorPatch.xy)/floorPatch.z;
      if(abs(soil.x)<1.44&&soil.y>-.36&&soil.y<.61){
        vec3 m=n(soil*vec2(4.3,8.)+seed);
        vec3 fern=n(soil*vec2(21.,59.)+seed+2.*m.xy);
        vec3 grain=n(soil*vec2(68.,143.)+fern.z);
        float drift=.068*m.x+.061*fern.x+.026*grain.r;
        float cover=1.-smoothstep(.37,1.,length(soil*vec2(.81,2.7)+vec2(0.,-.19))+drift*2.);
        float shadow=length(vec2((pos.x-floorPatch.w)/floorPatch.z,soil.y+.036)*vec2(1.51,6.3));
        float shade=1.-.79*exp(-shadow*shadow);
        float textureLight=clamp(.58+m.x*.38+fern.y*.55+grain.y*.29,.04,1.);
        vec3 moss=mix(vec3(.048,.067,.03),vec3(.4,.52,.128),textureLight*textureLight*sunlit);
        moss*=shade*(.98+.43*grain.z);
        moss+=vec3(.028,.056,.024);
        result=mix(result,vec4(moss,1.),cover*gap*depth);
      }
      gl_FragColor=result;
    }`;
  const meshVS=`
    attribute vec4 anchor,shape,pose;
    varying vec3 P,N;
    varying vec4 uv;
    uniform vec2 view;
    uniform float t;
    uniform bool foliage;
    uniform vec2 clearing;
    vec3 breeze(vec3 p){
      float phase=dot(p.xy/view,vec2(4.,-7.));
      return min(view.x,view.y)*.006*vec3(sin(t*1.34+phase),.51*cos(t*.97+phase),0.);
    }
    void main(){
      float age=t-anchor.w;
      vec3 O=anchor.xyz;
      P=O+breeze(O);
      float a=shape.x,s=shape.y,v=shape.z,r=shape.w,phase=pose.x;
      float growth=smoothstep(0.,foliage?.86:.51,age);
      uv=vec4(s,v,phase,age);
      if(foliage){
        float gust=sin(t*2.36+phase+O.y*.009)+.43*cos(4.5*t+phase);
        a+=.054*gust+.44*(1.-growth);
        float tilt=pose.y+.13*gust;
        float roll=pose.z+.29*gust+.41*sin(s*3.+phase);
        vec3 axis=vec3(cos(a)*cos(tilt),sin(a)*cos(tilt),sin(tilt));
        vec3 side=vec3(-sin(a),cos(a),0.);
        vec3 B=side*cos(roll)+cross(axis,side)*sin(roll);
        vec3 H=cross(axis,B);
        float contour=pow(max(.0,sin(max(0.,s-.086)*3.437)),.82);
        float fold=1.18-.89*growth;
        float bend=.22*sin(phase)+.12*gust+(1.-growth)*.71;
        float hw=(.302+.062*sin(phase))*contour*(1.12-.45*s)+.012;
        float curve=sin(3.14159*s);
        vec3 q=axis*s+B*(hw*v*cos(fold)+.056*sin(phase)*curve)
          +H*(hw*abs(v)*sin(fold)+bend*curve+.028*sin(8.*s+phase)*v*curve);
        P+=r*growth*q;
        N=normalize(H-B*v*sin(fold)*1.41-axis*(bend*3.14*cos(s*3.14)));
      }else{
        vec3 L=vec3(-sin(a),cos(a),0.);
        N=L*sin(v)+vec3(0.,0.,cos(v));
        P+=N*r*growth*(1.+.061*sin(14.*v+phase+3.9*s));
      }
      // The approaching animal brushes aside the low boughs.
      vec2 uv0=O.xy/view;
      float guard=clearing.y*smoothstep(.0,.187,clearing.x*(uv0.x-.5));
      float level=uv0.y-.421;
      float part=1.-smoothstep(.06,.182,abs(uv0.y-.261));
      P.x+=guard*view.x*clearing.x*.069*part;
      P.y-=guard*view.y*.077*part;
      P.x+=guard*view.x*clearing.x*.097*(1.-smoothstep(.114,.397,abs(level)));
      P.y+=guard*view.y*clamp(level*1.22,-.158,.126)*(1.-smoothstep(.16,.46,abs(level)));
      gl_Position=vec4(P.xy/view*vec2(2.,-2.)+vec2(-1.,1.),-P.z/max(view.x,view.y),1.);
    }`;

  const plantFS=common+`
    varying vec3 P,N;
    varying vec4 uv;
    uniform bool foliage;
    void main(){
      float opacity=aperture(P.xy)*smoothstep(0.,.16,uv.w);
      if(opacity<.012)discard;
      float x=uv.x,y=uv.y,key=uv.z;
      vec3 L=normalize(vec3(sun-P.xy,.41*view.y));
      vec3 H=normalize(L+vec3(0.,0.,1.));
      vec3 normal=normalize(N);
      float mottled=shade(P.xy);
      vec3 col;
      if(foliage){
        float rim=abs(y);
        float wave=x*8.2-.37*rim-.42*rim*rim+.067*sin(25.*x+key);
        float tooth=.058*(.5+.5*cos(5.28*wave*3.));
        if(rim+tooth>1.)discard;
        vec2 p=vec2(x*8.+key,y*2.8);
        vec3 speck=n(p)+.57*n(p*3.82)+.32*n(p*9.3);
        float stem=1.-smoothstep(.016,.08,rim);
        float rib=1.-smoothstep(.0,.09,abs(fract(wave+.5)-.5));
        float vein=max(stem,.68*rib*(1.-rim));
        normal=normalize(normal+vec3(speck.xy*.18+vec2(.13,-.068)*sin(6.283*wave),0.));
        float trans=pow(max(0.,-dot(normal,L)),1.2);
        if(normal.z<0.)normal=-normal;
        float nl=max(0.,dot(normal,L));
        float sunbeam=mottled*(.52+.63*nl+.62*trans);
        float spec=pow(max(0.,dot(normal,H)),31.)*(.68+.51*speck.x);
        float yellow=clamp(.43+.38*sin(key*19.)+.31*speck.g+.17*trans,0.,1.);
        vec3 base=mix(vec3(.09,.206,.064),vec3(.47,.583,.124),yellow);
        base*=.79+.27*speck.r+.23*x+.09*sin(wave*6.283);
        base+=vec3(.4,.43,.18)*vein;
        float edge=smoothstep(.87,.96,rim+tooth);
        col=vec3(.015,.047,.029)+base*(.19+sunbeam);
        col+=vec3(1.,.92,.52)*mottled*(edge*.5+spec+.19*trans);
        if(x<.087)col*=.61;
      }else{
        // Rippling vertical fibres, cross checks and moss laid into the furrows.
        vec2 st=vec2(y*3.23+key,x*.87);
        vec2 drift=n(st*.58).xy;
        st.x+=drift.y*.76+.39*sin(st.y*2.6)+.41*st.y;
        vec3 fibre=n(st)+.57*n(st*2.31)+.23*n(st*5.46);
        vec2 uvGrain=vec2(y*9.78+key,x*2.81);
        vec3 grit=n(uvGrain)+.61*n(uvGrain*2.48)+.43*n(uvGrain*5.63);
        float groove=abs(fibre.r+.181*grit.y);
        float fissure=1.-smoothstep(.01,.09,groove);
        vec3 bump=vec3(.7*fibre.g+.51*grit.x,.46*fibre.b+.45*grit.y,.34*grit.z);
        normal=normalize(normal+bump);
        float nl=max(0.,dot(normal,L));
        float spec=pow(max(0.,dot(normal,H)),24.);
        float moss=smoothstep(.14,.48,grit.x*.63+drift.x-.19*normal.y);
        vec3 bark=mix(vec3(.12,.09,.052),vec3(.54,.414,.307),.42+.58*fibre.z+.31*grit.y);
        bark=mix(bark,vec3(.21,.327,.079)*(.88+.61*grit.g),moss);
        float occlusion=.74+.26*smoothstep(-.39,.56,drift.g+.9*grit.x+.46*normal.z);
        col=bark*(.38+1.54*nl*mottled)*(.91+.53*grit.z-.72*fissure)*occlusion;
        col+=vec3(.031,.041,.027)+vec3(1.,.93,.79)*mottled*(.47*spec+.17*pow(1.-max(0.,normal.z),4.));
        col+=vec3(.32,.67,.08)*fissure*pow(max(0.,sin(t*2.38-x+key)),8.)*.52;
      }
      float newGrowth=exp(-6.*abs(uv.w-.21));
      col+=vec3(.65,.87,.32)*newGrowth;
      gl_FragColor=vec4(col*opacity,opacity);
    }`;

  const lightX=w*r(.62,.82),lightY=-h*.025;
  // A four-beat walk, supported by three hooves between strides. The lower
  // joints bend independently. The antlers, ears and head pivot together.
  const wild=gl?actor(`
    void deform(inout vec3 p,inout mat3 R,inout float e){
      float stride=motion.x,speed=motion.y;
      float spine=sin(stride*2.-.57)*speed;
      float fore=smoothstep(-.12,.106,p.z);
      float leg=1.-smoothstep(-.52,-.31,p.y);
      // Negative material codes identify each hoof across the UV seams.
      float right=smoothstep(-.048,.067,p.x+.21*(1.-fore));
      if(normal.w<0.)right=mix(1.-step(-.7,normal.w),right,smoothstep(-.52,-.458,p.y));
      float phase=stride+right*3.14159+fore*1.570796;
      float push=cos(phase),lift=max(0.,sin(phase));
      float frontStep=fore*right;
      float foot=1.-smoothstep(-.83,-.489,p.y);
      float knee=1.-smoothstep(-.56,-.415,p.y);
      // Rest pose already has a raised front hoof.
      p.y-=frontStep*(.119*foot+.022*knee)*speed;
      p.z+=frontStep*(.136*foot-.052*knee)*speed;
      vec3 joint=vec3(p.x,-.561,mix(-.409,.288,fore));
      mat3 flex=pitch((.39+.34*fore)*lift*speed*knee);
      p=joint+flex*(p-joint);
      vec3 socket=vec3(p.x,-.254,mix(-.35,.239,fore));
      mat3 strideJoint=pitch(-leg*(push*.241+lift*.254)*speed);
      p=socket+strideJoint*(p-socket);
      R=strideJoint*flex;
      p.y+=foot*.036*lift*speed;
      p.x+=.018*(2.*right-1.)*leg*lift*speed;
      float neck=smoothstep(-.064,.268,p.y)*smoothstep(-.184,.112,p.z+p.y*.69);
      vec3 pivot=vec3(0.,.069,.235);
      float ear=smoothstep(.107,.23,abs(p.x))*(1.-smoothstep(.031,.083,abs(p.y-.411)))
        *smoothstep(.24,.366,p.z);
      p.y+=ear*.044*sin(13.*t+sign(p.x))*(.5+.5*cos(t*2.75));
      p.z+=ear*.023*sin(12.*t);
      float nod=motion.w+.024*spine+.013*sin(2.7*t);
      mat3 look=yaw(neck*motion.z)*pitch(neck*nod)*roll(neck*.042*cos(2.1*t));
      p=pivot+look*(p-pivot);
      R=look*R;
      p.y+=(.019*spine+.013*sin(2.5*t))*(1.-knee);
      p.x*=1.+.027*sin(2.7*t+4.*p.z)*(1.-leg)*(1.-neck);
      if(motes!=0){
        float k=hash(point);
        float u=fract((.29+.19*k)*t+hash(point.yzx));
        float fly=light.y*2.4+.17;
        p+=normal.xyz*(.014+u*.069);
        p.y+=u*u*fly;
        p.z+=u*(.12+.16*sin(u*6.+k*73.));
        p.x+=u*fly*(.13+.53*k)+.15*u*sin(u*4.+17.*k);
        float horn=smoothstep(.41,.67,point.y);
        e=step(.911-.33*light.y,k)*sin(3.14159*u)*(.12+.86*horn*light.x+1.45*light.y);
        gl_PointSize=1.2+3.4*hash(point.zxy);
      }
    }`,`
    vec3 sparks(){return mix(vec3(.68,1.,.36),vec3(1.18,.81,.31),.43+.39*light.x);}
    vec4 shade(){
      float face=smoothstep(.371,.459,local.z);
      float rack=smoothstep(.447,.585,local.y);
      vec2 q=vec2(local.x+local.z*.68,local.y);
      vec3 base=noiseAt(q*15.+local.z);
      vec3 strand=noiseAt(vec2(3.86*q.x+q.y*.71,q.y)*68.+base.gb*1.93);
      float d=local.y*.23+local.x*.38+base.x*.37+.15*strand.r;
      float unfurl=d-(light.y*1.44-.73);
      float cover=smoothstep(-.07,.12,unfurl)*swordGap(.027,.219,.105);
      if(cover<.001)discard;
      vec2 v=pos/min(view.x,view.y);
      vec2 st=v*6.2+light.z+vec2(.31*sin(t*.73+v.y),.32*cos(t*.66+v.x));
      float shade=noiseAt(st).x+.57*noiseAt(2.43*st+.25*t).y+.28*noiseAt(5.84*st).z;
      float sun=.28+.78*smoothstep(-.37,.34,shade);
      vec3 key=normalize(vec3(light.w-pos.x/view.x,1.,.41));
      float warmth=sat(dot(N,key))*(.48+.92*sun);
      float bounce=sat(dot(N,normalize(vec3(-world.x/at.w,.26,.28))));
      vec3 diffuse=vec3(.32,.405,.246)+warmth*vec3(1.08,.971,.636)+bounce*vec3(.51,.437,.247);
      float fur=(.922+.18*strand.g+.15*base.b);
      vec3 col=pow(albedo,vec3(1.19))*diffuse*fur;
      col+=vec3(.099,.106,.076)*(.25+.54*bounce);
      float edge=pow(rim,2.6)*(.69+.47*sun);
      col+=vec3(.96,.78,.462)*(edge*(.2+.38*albedo.g)+.176*spec(key,28.));
      float gleam=light.x;
      float veins=bell((base.x+.41*strand.g)*17.);
      float spark=bell((local.y-.42-.5*fract((t+local.x*.48)*.52))*17.);
      float antler=rack*smoothstep(.26,.67,albedo.r+.23*base.z);
      col+=vec3(.93,.68,.254)*antler*gleam*(.28+.44*veins+.55*spark+.31*edge);
      col+=vec3(.21,.44,.036)*smoothstep(.016,.093,albedo.g-albedo.r)*(.48+gleam);
      vec2 pupil=vec2(abs(local.x)-.076,local.y-.355);
      float eye=face*bell(pupil.x*52.)*bell(pupil.y*85.);
      col+=vec3(1.2,.941,.336)*eye*(.34+gleam);
      col+=vec3(.7,1.,.35)*bell(unfurl*23.)*(.27+.85*gleam);
      col*=.57+.43*smoothstep(-.953,-.41,local.y);
      float mist=sat(.044-world.z/focus*.47+.12*(1.-sun)+edge*.045);
      col=mix(col,vec3(.168,.259,.115)+vec3(.17,.153,.044)*sun,mist);
      return vec4(col,cover);
    }`)('forest-stag'):null;
  const side=Math.random()<.5?-1:1,pace=r(3.31,3.96),step=r(-.37,.37);
  const size=min(h*.342,w*.392),distance=1.54*max(w,h);
  const portrait=h>w*1.25,clearing=portrait?r(.209,.229):r(.216,.246);
  const soil=h*(portrait?.562:.518)+size*1.069;
  const groundX=w*(.5+side*clearing)+side*size*.14;
  spatial([[0,0],[.58,-side*.19],[1.38,side*.39],[3.27,side*.29],[3.81,side*.24],
    [4.63,side*.21],[6.98,-side*.038],[8.39,side*.28],[9.72,-side*.36],[11.86,0]]);
  let encounter;
  function visit(t,b){
    encounter=null;
    if(t<.96||t>11.5)return;
    const walk=smooth((t-1.04)/3.82);
    const depart=smooth((t-8.45)/2.84);
    const speed=smooth((t-.91)/.81)*(1.-smooth((t-3.54)/1.13))+.87*depart;
    const stride=(t-1.18)*pace+step;
    const bow=smooth((t-4.46)/1.23)*(1.-smooth((t-6.14)/1.02));
    const power=smooth((t-2.77)/1.04)*(.74+.22*sin(t*2.76)+.73*bow);
    const turn=-.36+.081*cos(t*1.78)+.75*bow+.39*smooth((t-6.15)/1.32);
    const tilt=.057+.629*bow-.136*smooth((t-6.09)/1.01)+.017*cos(2.93*t);
    const yaw=-side*((portrait?.68:.97)-.321*walk+.097*depart);
    const approach=walk*.191+.058*depart;
    const z=distance*(-.082+approach);
    const x=w*(.5+side*(clearing+.426*(1-walk)-.23*depart*depart));
    const y=h*((portrait?.562:.518)-.034*(1.-walk))+size*(.012*sin(stride*2.)*speed-.107*depart);
    const fade=wild(t,b,[x,y,z,size],[yaw,0,0,-side],[stride,speed,turn,tilt],
      [power,depart,seed,lightX/w],smooth((t-1.03)/1.16)*(1.-smooth((t-10.21)/1.14)),distance,true);
    if(fade)encounter={x,y,z,fade,power,turn,tilt,yaw,depart,stride,speed,bow};
  }
  // Groups of curved blades on the near bank hide the hoof / ground seam.
  function meadow(){
    const p=program(`
      precision highp float;
      attribute vec4 foot;
      attribute vec3 blade;
      uniform vec2 view;
      uniform float t;
      varying vec4 tint;
      void main(){
        float q=blade.x,u=blade.y;
        float breeze=sin(t*2.6+foot.x*.032+foot.y*.054);
        vec2 pos=foot.xy+foot.z*vec2(q*q*(foot.w+.136*breeze)+.035*(1.-q)*u,-q);
        tint=vec4(pos,blade.z,q);
        gl_Position=vec4(pos/view*vec2(2.,-2.)+vec2(-1.,1.),-.97,1.);
      }`,common+`
      varying vec4 tint;
      void main(){
        vec2 pos=tint.xy;
        float sunlit=shade(pos),q=tint.w;
        vec3 c=mix(vec3(.047,.09,.025),vec3(.44,.62,.105),tint.z*q*sunlit);
        c+=vec3(.6,.62,.16)*pow(q*tint.z,5.);
        float a=smoothstep(.37,2.4,t)*aperture(pos)*smoothstep(.0,.51,q);
        gl_FragColor=vec4(c*a,a);
      }`);
    if(!p)return ()=>{};
    const data=[];
    for(let i=0;i<(portrait?97:207);i++){
      const x=r(-1.,1.),z=r(-.046,.183)+x*x*.037;
      const height=(1.-Math.abs(x)**3)*r(.043,.178);
      const slant=r(-.48,.48);
      for(let j=0;j<9;j++){
        const ax=groundX+size*(x+r(-.037,.037)),ay=soil+size*(z+r(-.012,.012));
        const len=height*size*r(.47,1.1),tilt=slant+r(-.81,.81),shade=r(.27,1.04);
        for(const [q,u] of [[0,-1],[0,1],[.58,-1],[.58,-1],[0,1],[.58,1],[.58,-1],[.58,1],[1,0]])
          data.push(ax,ay,len,tilt,q,u,shade);
      }
    }
    gl.useProgram(p);
    const attr=['foot','blade'].map(k=>gl.getAttribLocation(p,k));
    const u=k=>gl.getUniformLocation(p,k),time=u('t'),sword=u('sword');
    gl.uniform2f(u('view'),w,h);gl.uniform1f(u('seed'),seed);
    const buf=buffer(),count=data.length/7;
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
    return (t,b)=>{
      gl.useProgram(p);
      gl.uniform1f(time,t);gl.uniform3f(sword,b.x,b.y+b.height*.429,b.height);
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      attr.forEach((a,i)=>{
        gl.enableVertexAttribArray(a);
        gl.vertexAttribPointer(a,4-i,gl.FLOAT,false,28,i*16);
      });
      gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,count);gl.depthMask(true);
      attr.forEach(a=>gl.disableVertexAttribArray(a));
    };
  }
  function canopy(){
    const sky=program(skyVS,skyFS),plant=program(meshVS,plantFS);
    if(!sky||!plant)throw Error('Forest shader compilation failed');
    const vao=['anchor','shape','pose'].map(k=>gl.getAttribLocation(plant,k));
    gl.activeTexture(gl.TEXTURE0);noise();
    const programs=[sky,plant].map(p=>{
      gl.useProgram(p);
      const u=Object.fromEntries(['t','sword','foliage','seed','sun','view','floorPatch','clearing'].map(k=>[k,gl.getUniformLocation(p,k)]));
      gl.uniform1f(u.seed,seed);gl.uniform2f(u.sun,lightX,lightY);gl.uniform2f(u.view,w,h);
      return (t,b)=>{
        gl.useProgram(p);
        gl.uniform1f(u.t,t);gl.uniform3f(u.sword,b.x,b.y+b.height*.429,b.height);
        return u;
      };
    });
    // Index curved sheets and radial tube rings. All shapes are uploaded
    // once, the vertex stage handles travelling growth and leaf unfolding.
    function mesh(leaf){
      const data=[],indices=[];
      function grid(rows,cols,point){
        const offset=data.length/12;
        for(let i=0;i<rows;i++){
          for(let j=0;j<cols;j++){
            point(i,j);
            if(i&&j){
              const k=offset+i*cols+j;
              indices.push(k-cols-1,k-cols,k,k,k-1,k-cols-1);
            }
          }
        }
      }
      if(leaf){
        for(const f of leaves){
          grid(14,5,(i,j)=>data.push(...f.q,f.born,f.angle,i/13,j*.5-1,f.length,f.phase,f.pitch,f.roll,0));
        }
      }else{
        for(const {rays,order,phase} of paths){
          const cols=order===0?13:order===1?8:5;
          grid(rays.length,cols,(i,j)=>{
            const p=rays[i];
            data.push(...p.q,p.born,p.angle,i*.27,PI*(j/(cols-1)-.5),p.radius,phase,0,0,0);
          });
        }
      }
      const verts=buffer(),elements=buffer(),count=indices.length;
      gl.bindBuffer(gl.ARRAY_BUFFER,verts);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
      return u=>{
        gl.bindBuffer(gl.ARRAY_BUFFER,verts);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
        vao.forEach((loc,i)=>{
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc,4,gl.FLOAT,false,48,i*16);
        });
        gl.uniform1i(u.foliage,leaf?1:0);
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
        vao.forEach(loc=>gl.disableVertexAttribArray(loc));
      };
    }
    const wood=mesh(false),leaf=mesh(true),grass=meadow();
    return (t,b)=>{
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
      const skyU=programs[0](t,b);
      const x=groundX+side*w*.426*(1-smooth((t-1.04)/3.82));
      gl.uniform4f(skyU.floorPatch,groundX,soil,size,x);
      quad(sky);
      visit(t,b);
      gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      grass(t,b);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const u=programs[1](t,b);
      gl.uniform2f(u.clearing,side,smooth((t-.46)/2.66)*smooth((11.92-t)/2.69));
      wood(u);leaf(u);
    };
  }

  function glow(x,y,size,strength,pale=false){
    const halo=ctx.createRadialGradient(x,y,0,x,y,size);
    halo.addColorStop(0,'#fffbd3');halo.addColorStop(.081,pale?'#ffed8c':'#bcff98');
    halo.addColorStop(.34,pale?'#ffcb4999':'#74ce4584');halo.addColorStop(1,'#3f871100');
    ctx.globalAlpha=min(1,strength);ctx.fillStyle=halo;
    ctx.fillRect(x-size,y-size,size*2,size*2);
  }
  // Project the horn tips through the same neck, mirror and camera as the mesh.
  function blessing(t,b){
    if(!encounter||t<3.11||t>9.4)return;
    const {x,y,z,fade,power,turn,tilt,yaw,stride,speed,bow}=encounter;
    const nod=tilt+.024*sin(stride*2-.57)*speed+.013*sin(2.7*t);
    const roll=.042*cos(2.1*t),scale=1-z/distance;
    function horn(a,b,c){
      const v=b-.069,len=c-.235;
      const u=a*cos(roll)-v*sin(roll),f=a*sin(roll)+v*cos(roll);
      const y0=f*cos(nod)-len*sin(nod)+.069+.019*sin(stride*2-.57)*speed+.013*sin(t*2.5);
      const z0=f*sin(nod)+len*cos(nod);
      const X=-side*(cos(turn)*u+sin(turn)*z0),Z=cos(turn)*z0-sin(turn)*u+.235;
      const dx=(cos(yaw)*X+sin(yaw)*Z)*size,dz=(cos(yaw)*Z-sin(yaw)*X)*size;
      const k=1/(scale-dz/distance);
      return [w*.5+((x-w*.5)*scale+dx)*k,h*.5+((y-h*.5)*scale-size*y0)*k];
    }
    const light=fade*power*smooth((9.3-t)/1.22);
    const tip=horn(.08,.897,.13),crown=horn(-.194,.918,.09);
    for(const p of [tip,crown])glow(p[0],p[1],size*.184,.23*light,true);
    if(t<4.31||t>8.09)return;
    const ticks=portrait?99:164;
    for(let j=0;j<3;j++){
      const [ax,ay]=j?tip:crown;
      const tx=b.x+side*b.height*.012,ty=b.y+b.height*(.21+.135*j);
      const start=4.31+j*.245;
      const pulse=smooth((t-start)/.49)*smooth((7.47+.28*j-t)/.59);
      if(!pulse)continue;
      const angle=j*2.03+t*4.73+seed;
      for(let i=0;i<ticks;i++){
        const n=(t-start)*(.83+.19*sin(i*61))+i*.618;
        const u=n-floor(n);
        if(u>1.36*(t-start))continue;
        const span=sin(u*PI),spiral=u*11.6-angle;
        const spread=span*(.063+.036*sin(i*13.31));
        const dx=.036*sin(spiral)+.41*spread*cos(i*7.8+t);
        const dy=-.231+.051*cos(spiral)+.53*spread*sin(i*9.81+.66*t);
        const X=ax+(tx-ax)*u+span*size*dx,Y=ay+(ty-ay)*u+span*size*dy;
        const k=pulse*fade*(.61+.27*bow)*(.74+.26*sin(spiral));
        if(i%17===0)glow(X,Y,size*.043,k*.45,true);
        ctx.fillStyle=j===2?'#ccff86':'#ffe281';
        ctx.globalAlpha=k*(.48+.42*cos(i*29.+t*5.4));
        const radius=size*(.0063+.0041*cos(i*23+u*4));
        ctx.fillRect(X,Y,radius,radius);
      }
      glow(tx,ty,size*.198,.64*pulse*fade,j===0);
    }
  }
  function grove(t,blade){
    ctx.save();ctx.globalAlpha=smooth(t/1.64);
    const veil=ctx.createRadialGradient(lightX,lightY,0,lightX,lightY,max(w,h));
    veil.addColorStop(0,'#f8e0909d');veil.addColorStop(.3,'#899e3950');veil.addColorStop(1,'#06311aae');
    ctx.fillStyle=veil;ctx.fillRect(0,0,w,h);
    ctx.lineJoin='round';
    for(const {rays,phase,order} of paths){
      const limit=rays.findIndex(p=>t<p.born),n=limit<0?rays.length:limit;
      if(n<2)continue;
      for(let i=0;i<n;i++){
        const p=rays[i],radius=p.radius*smooth((t-p.born)/.54);
        p.dx=-sin(p.angle)*radius;p.dy=cos(p.angle)*radius;
      }
      function fibre(x,width,colour,warp=0){
        ctx.beginPath();
        for(const side of [-1,1]){
          for(let j=0;j<n;j++){
            const i=side===1?j:n-j-1,p=rays[i],u=x+side*width+warp*sin(phase+i*.44+x*6);
            ctx.lineTo(p.q[0]+p.dx*u,p.q[1]+p.dy*u);
          }
        }
        ctx.closePath();ctx.fillStyle=colour;ctx.fill();
      }
      fibre(0,1,'#211a11');
      fibre(-.09,.76,'#443220');
      fibre(-.4,.35,'#675538',.073);
      if(order!==2){
        fibre(-.44,.08,'#b79d73aa',.16);
        fibre(.12,.096,'#271b11',.17);
        fibre(-.78,.042,'#adbd586e',.069);
        fibre(.52,.04,'#79644088',.086);
      }
    }
    for(const f of leaves){
      const opened=smooth((t-f.born)/.87);
      if(!opened)continue;
      const size=f.length*opened;
      ctx.save();ctx.translate(f.q[0],f.q[1]);ctx.rotate(f.angle+.09*sin(2*t+f.phase));ctx.scale(size,size*cos(f.roll)*(.35+.65*opened));
      const leaf=ctx.createLinearGradient(0,-.24,0,.24);
      leaf.addColorStop(0,'#acbe50');leaf.addColorStop(.48,'#486426');leaf.addColorStop(.52,'#172a15');leaf.addColorStop(1,'#719530');
      ctx.fillStyle=leaf;
      ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(.21,-.4,.7,-.22,1,0);ctx.bezierCurveTo(.64,.25,.22,.42,0,0);ctx.fill();
      ctx.strokeStyle='#d3df6b99';ctx.lineWidth=.011;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.94,0);
      for(let i=1;i<7;i++){
        const x=i*.123;
        for(const d of [-1,1]){
          ctx.moveTo(x,0);ctx.lineTo(x+.115,d*.19*sin(PI*(x+.176)));
        }
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalCompositeOperation='destination-out';
    ctx.translate(blade.x,blade.y+.435*blade.height);ctx.scale(.19*blade.height,.59*blade.height);
    const gap=ctx.createRadialGradient(0,0,.31,0,0,1);
    gap.addColorStop(0,'#000');gap.addColorStop(1,'#00000000');
    ctx.fillStyle=gap;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  const pollen=Array.from({length:w<650?215:435},(_,i)=>({
    x:r(0,w),y:r(0,h),birth:r(0,3.98),life:r(2.81,6.2),phase:r(0,tau),
    size:r(.47,1.61)*(i%11===0?1.88:1),fire:i%7===0
  }));
  const paint=gl?canopy():grove;
  return (t,b)=>{
    paint(t,b);
    ctx.globalCompositeOperation='lighter';
    blessing(t,b);
    for(const p of pollen){
      if(t<p.birth)continue;
      const u=(t-p.birth)%p.life/p.life,a=u*tau+p.phase;
      const x=p.x+S*(.08*sin(a*.56)+.04*sin(a)),y=p.y+S*(.21*(.5-u)+.042*cos(1.4*a));
      const k=sin(u*PI)*(.22+.65*sin(1.62*t+p.phase)**4);
      if(p.fire)glow(x,y,11*p.size,k,true);
      else{
        ctx.globalAlpha=k;ctx.fillStyle='#fcf8af';
        ctx.beginPath();ctx.arc(x,y,p.size*.73,0,tau);ctx.fill();
      }
    }
    for(let i=0;i<6;i++){
      const u=(i/6+.153*t)%1;
      glow(b.x+.026*b.height*sin(u*22),b.y+b.height*(.764-.554*u),b.height*.058,.415*sin(u*PI));
    }
    glow(b.x,b.y+b.height*.209,b.height*.111,.42+.14*sin(3.2*t));
    glow(b.x,b.y+b.height*.758,b.height*.196,.54+.24*sin(1.94*t));
  };
});
