(() => {
  'use strict';
  // Light is integrated through independently moving strata of suspended moisture.
  // Each shaft has its own downward arrival front, aperture and birth time.
  const canvas = document.createElement('canvas');
  canvas.className = 'radiance-screen';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let gl = null, program = null, uniforms = null, frame = 0, start = 0, last = 0;
  const vertex = 'attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
  const fragment = `
precision PRECISION float;
uniform vec2 resolution;
uniform float time, seed, still;
float hash(vec3 p){
  p=fract(p*.1031+vec3(seed*.001,seed*.003,seed*.007));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){
  float s=0.,a=.56;
  for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.07+vec3(13.7,2.8,7.3);a*=.47;}
  return s;
}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution;
  float aspect=resolution.x/resolution.y;
  vec2 p=vec2((uv.x-.5)*aspect,1.-uv.y);
  float t=mix(time,4.8,still);
  float envelope=smoothstep(0.,1.2,time)*(1.-smoothstep(9.,12.,time));
  if(still>.5)envelope=sin(clamp(time/2.2,0.,1.)*3.14159265)*.40;
  float density=0.,radiance=0.,shafts=0.,sourceBloom=0.;
  vec3 warm=vec3(1.,.92,.73),silver=vec3(1.,.995,.965);
  // Wide clouds move at different parallax rates. Fine structure is illuminated,
  // not pasted over the page as an opaque texture.
  for(int layer=0;layer<3;layer++){
    float l=float(layer);
    vec3 q=vec3(p*vec2(3.1,3.6)+vec2(t*(.024+l*.009),-t*.016),l*3.2+seed*.01);
    vec2 warp=vec2(noise(q*1.4),noise(q*1.4+vec3(6.,2.,8.)))-.5;
    float fog=fbm(q+vec3(warp*1.8,0.));
    float detail=noise(q*17.);
    float moisture=smoothstep(.29,.77,fog+detail*.055);
    float front=smoothstep(.0,1.7,t-.28-l*.48-p.y*1.7);
    float stratum=(.22+.78*moisture)*front;
    float occlusion=.38+.62*noise(q*2.+vec3(l*1.7,0.,0.));
    // Six nonuniform openings. Cones grow from overhead and remain internally turbulent.
    for(int beam=0;beam<6;beam++){
      float b=float(beam),h=hash(vec3(b,9.,3.));
      float origin=(h-.5)*aspect*1.25;
      float slope=(hash(vec3(b,2.,4.))-.5)*.56;
      float depth=p.y+.16;
      float angular=(p.x-origin)/depth-slope;
      float opening=.018+hash(vec3(b,6.,1.))*.055;
      float core=exp(-pow(abs(angular)/(opening+.016),1.5));
      float halo=exp(-pow(abs(angular)/(.16+opening),1.25));
      float flutes=.53+.47*noise(vec3(angular*96.+seed,b*7.,t*.045));
      float aperture=core*(.30+flutes*.90)+halo*.11;
      float birth=.10+b*.38+hash(vec3(b,7.,9.))*.4;
      float arrival=smoothstep(-.12,.28,(t-birth)*(.26+h*.16)-p.y);
      float depthFall=exp(-depth*.58);
      float energy=aperture*arrival*depthFall*occlusion;
      radiance+=energy*stratum*(.42+l*.055);
      shafts+=energy*.12;
      if(layer==0){
        // Source bloom remains above the main subject; it does not turn the
        // whole frame into a warm wash. Its soft birth never flashes.
        float sx=p.x-origin+slope*.16;
        float source=exp(-(sx*sx/(.009+opening*.12)+p.y*p.y/.006));
        sourceBloom+=source*smoothstep(0.,1.4,t-birth)*.48;
      }
    }
    // A gentle cloud-edge silver lining makes scattered light feel volumetric.
    float edge=clamp((fbm(q+vec3(warp*1.8+vec2(-.04,-.065),0.))-fog)*8.,0.,1.);
    density+=stratum*(.018+moisture*.025);
    radiance+=edge*front*.035;
  }
  float lowerHaze=fbm(vec3(p*vec2(3.,5.)+vec2(t*.04,t*.012),seed*.02));
  float arrival=smoothstep(0.,1.5,t-1.4-p.y*1.3);
  density+=smoothstep(.48,.82,lowerHaze)*arrival*.035;
  float skyGlow=exp(-p.y*8.)*smoothstep(.2,3.,t)*.045;
  radiance+=skyGlow;
  // Sparse motes use distance-to-particle, not rectangular noise or flashing stars.
  float dust=0.;
  for(int layer=0;layer<3;layer++){
    float l=float(layer),scale=46.+l*27.;
    vec2 moving=p+vec2(sin(t*.12+l)*.008,-t*(.007+l*.003));
    vec2 grid=moving*scale,cell=floor(grid),local=fract(grid);
    float h=hash(vec3(cell,l+11.));
    vec2 center=vec2(hash(vec3(cell,l+18.)),hash(vec3(cell,l+25.)))*.65+.175;
    vec2 delta=(local-center);
    float radius=.032+.036*hash(vec3(cell,l+33.));
    float pin=exp(-dot(delta,delta)/(radius*radius));
    float aureole=exp(-dot(delta,delta)/(radius*radius*6.5))*.13;
    float lit=.10+clamp(shafts*2.,0.,2.);
    float birth=hash(vec3(cell,l+41.))*3.+p.y*1.2;
    dust+=(pin+aureole)*step(.88,h)*lit*smoothstep(0.,.7,t-birth)*(.58+.42*sin(h*29.+t*.35));
  }
  // Beer-Lambert-like transmittance. The sword stays readable beneath the medium.
  float extinction=(density*.22+radiance*1.18+sourceBloom+dust*.90)*envelope;
  float alpha=clamp(1.-exp(-extinction),0.,.78);
  vec3 color=mix(warm,silver,clamp(.35+radiance*1.9+sourceBloom*2.+dust,.0,1.));
  // Subpixel luminance variation suppresses gradient banding in dim areas.
  color+=(hash(vec3(gl_FragCoord.xy,t))-.5)/255.;
  gl_FragColor=vec4(color,alpha);
}`;
  function init() {
    gl = canvas.getContext('webgl', {alpha:true, premultipliedAlpha:false, antialias:false, depth:false, preserveDrawingBuffer:true});
    if (!gl) return false;
    const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision ? 'highp' : 'mediump';
    const compile = (type, source) => {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.warn('Radiance shader unavailable:', gl.getShaderInfoLog(shader)); gl.deleteShader(shader); return null;
      }
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, vertex), fs = compile(gl.FRAGMENT_SHADER, fragment.replace('PRECISION', precision));
    if (!vs || !fs) { if (vs) gl.deleteShader(vs); if (fs) gl.deleteShader(fs); return false; }
    program = gl.createProgram(); gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn('Radiance link unavailable:', gl.getProgramInfoLog(program)); gl.deleteProgram(program); program=null; return false; }
    gl.useProgram(program);
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
    const location=gl.getAttribLocation(program,'position'); gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
    uniforms=Object.fromEntries(['resolution','time','seed','still'].map(key=>[key,gl.getUniformLocation(program,key)]));
    return true;
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;canvas.classList.remove('is-active');
    if(gl&&!gl.isContextLost()){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);}
  }
  function play(){
    stop();if(document.hidden)return;
    if(gl&&gl.isContextLost())return;
    if(!program&&!init())return;
    if(gl.isContextLost())return;
    const scale=Math.min(.8,900/innerWidth,1000/innerHeight,Math.sqrt(800000/(innerWidth*innerHeight)));
    canvas.width=Math.max(1,Math.floor(innerWidth*scale));canvas.height=Math.max(1,Math.floor(innerHeight*scale));
    gl.viewport(0,0,canvas.width,canvas.height);gl.useProgram(program);
    gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);
    gl.uniform1f(uniforms.seed,Math.random()*900);gl.uniform1f(uniforms.still,reduce.matches?1:0);
    canvas.dataset.effect='radiance';canvas.classList.add('is-active');start=performance.now();last=0;frame=requestAnimationFrame(draw);
  }
  function draw(now){
    const t=(now-start)/1000;
    if(t>=(reduce.matches?2.2:12)||document.hidden){stop();return;}
    frame=requestAnimationFrame(draw);if(now-last<32)return;last=now;
    gl.uniform1f(uniforms.time,t);gl.drawArrays(gl.TRIANGLES,0,6);
  }
  document.addEventListener('armory:radiance',play);
  document.addEventListener('armory:clear-effect',stop);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('resize',stop);reduce.addEventListener('change',stop);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();stop();program=null;});
  canvas.addEventListener('webglcontextrestored',()=>{program=null;});
})();
