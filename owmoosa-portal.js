(() => {
  const portal = document.querySelector('#ow-portal');
  if (!portal) return;
  const field = portal.querySelector('#portal-field');
  const particles = portal.querySelector('#portal-particles');
  const enter = portal.querySelector('#portal-enter');
  const ctx = particles.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const nebula = new Image();
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, pressed: false, pressure: 0 };
  const activePointers = new Map();
  const vertexShader = `
    attribute vec2 position;
    void main() { gl_Position = vec4(position, 0.0, 1.0); }
  `;
  const fragmentShader = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 resolution;
    uniform vec2 origin;
    uniform vec2 textureSize;
    uniform vec2 view;
    uniform float radius;
    uniform float time;
    uniform float warp;
    uniform float progress;
    uniform float travel;
    uniform float roll;
    uniform float pressure;
    uniform float ready;
    uniform sampler2D nebula;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(123.34, 456.21))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x),
                 mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x),u.y);
    }
    float fbm(vec2 p) {
      mat2 spin = mat2(.8,.6,-.6,.8);
      float n=.53*noise(p); p=spin*p*2.04;
      n+=.27*noise(p); p=spin*p*2.13;
      n+=.13*noise(p); p=spin*p*2.08;
      return n+.07*noise(p);
    }
    vec2 turn(vec2 p,float a) { return mat2(cos(a),sin(a),-sin(a),cos(a))*p; }

    // Trace the camera ray through three curved, translucent cylindrical walls.
    // Their axial coordinates advance together, so nearer filaments sweep outwards
    // faster while the distant core stays near the vanishing point.
    vec3 wormhole(vec2 p) {
      vec2 shift = vec2(sin(travel*.29+1.1),cos(travel*.23))*.055;
      vec2 ray = turn(p-shift,roll);
      float r = length(ray);
      float angle = atan(ray.y,ray.x);
      float wall = smoothstep(.035,.22,r);
      vec3 light = vec3(.003,.007,.019);
      for (int i=0; i<3; i++) {
        float layer = float(i);
        float axial = (1.0+layer*.22)/(r+.065);
        float world = axial+travel;
        float curve = .28*sin(world*.54+layer*1.4)+.13*sin(world*.91);
        float helix = angle+world*.27+curve+layer*.77;
        vec2 winding = vec2(cos(helix),sin(helix));
        float gas = fbm(winding*(3.6+layer*.6)+vec2(world*.24,layer*3.7));
        float broad = .5+.5*sin(helix*(9.0+layer*4.0)+world*.54+gas*5.5);
        float strands = pow(broad,8.5);
        float hair = pow(.5+.5*sin(helix*(20.0+layer*5.0)-world*.33+gas*4.2),17.0);
        float eddies = pow(.5+.5*sin(world*3.1+helix*2.0+gas*7.0),5.0);
        float density = .12*gas+.24*pow(gas,2.0)+strands*(.63+.42*gas)+hair*.22+eddies*.23;
        float depthLight = wall*exp(-axial*.09)/(1.0+layer*.48);
        vec3 ionBlue = mix(vec3(.16,.28,1.0),vec3(.18,.68,1.0),.5+.5*sin(helix*2.1+layer));
        vec3 plasma = mix(ionBlue,vec3(1.0,.46,.19),pow(.5+.5*sin(helix*2.0+world*.12),10.0)*.57);
        light += plasma*density*depthLight*.82;
        light += vec3(.57,.83,1.0)*(strands*.53+hair*.28)*depthLight;
      }
      float farGlow = exp(-pow(r*8.0,2.0));
      light += vec3(.04,.12,.35)*farGlow;
      light *= .88+.32*smoothstep(.12,.7,r);
      return 1.0-exp(-light*1.22);
    }

    void main() {
      vec2 p = (gl_FragCoord.xy-origin)/resolution.y;
      float tunnel = smoothstep(.43,.66,progress);
      if (tunnel > .999) {
        gl_FragColor = vec4(wormhole(p),1.0);
        return;
      }
      vec2 unit = p/max(length(p),.0005);
      float q = length(p)/radius;
      float a = atan(p.y,p.x);
      float gravity = smoothstep(0.0,.17,progress)*(1.0-smoothstep(.28,.50,progress));
      float clock = time*.24 + warp*13.0;
      float deflection = radius*(.19+gravity*.11)/(q*q+.16);
      vec2 bend = p + unit*deflection + vec2(-unit.y,unit.x)*radius*.055/(q+.3);
      vec2 uv = (origin + bend*resolution.y)/resolution;
      float aspect = resolution.x/resolution.y;
      float texAspect = textureSize.x/textureSize.y;
      vec2 crop = vec2(min(1.0,aspect/texAspect),min(1.0,texAspect/aspect));
      uv = (uv-.5)*crop+.5+view*vec2(.009,.006);
      vec3 textureColor = texture2D(nebula,clamp(uv,.001,.999)).rgb;
      float cloud = fbm(p*4.8+vec2(.3,.9));
      float lensMask = 1.0-smoothstep(.98,1.78,q);
      vec3 color = mix(vec3(.008,.013,.025)+vec3(.012,.026,.055)*cloud,textureColor*.70,ready)*lensMask;

      float tilt = -.18 + view.x*.10 + roll*.19;
      vec2 plane = turn(p,tilt);
      vec2 disk = plane/vec2(1.0,.30+view.y*.037);
      float dq = length(disk)/radius;
      float da = atan(disk.y,disk.x);
      float gas = fbm(vec2(cos(da)*4.0,sin(da)*4.0)+vec2(dq*15.0,clock/max(.8,dq)));
      float filament = .5+.5*sin(dq*56.0+gas*11.0-da*2.2);
      float spiral = .5+.5*sin(dq*17.0-da*3.0+clock*.8+gas*8.0);
      float diskMask = smoothstep(1.03,1.16,dq)*(1.0-smoothstep(2.0,2.85,dq));
      float doppler = .57+.63*(.5+.5*cos(da-.35));
      float innerHeat = exp(-max(0.0,dq-1.1)*1.6);
      float diskBrightness = diskMask*(.13+.5*gas+.20*gas*gas+.17*spiral)*(.58+.42*pow(filament,1.5))*doppler*(.6+.85*innerHeat);
      vec3 cold = vec3(.17,.42,1.0);
      vec3 hot = vec3(1.0,.62,.34);
      vec3 diskColor = mix(cold,hot,.42+.38*cos(da+.5));
      vec3 discEmission = diskColor*diskBrightness*(1.0+pressure*.45+gravity*.7);
      color += discEmission*.86;

      // Light rays grazing the event horizon form a narrow photon ring.
      float turbulence = fbm(vec2(cos(a)*6.5,sin(a)*6.5)+vec2(clock*.45,q*19.0));
      float arc = pow(.5+.5*cos(a*2.0+.9+turbulence*2.0),1.6);
      float ring = exp(-abs(q-1.008)*102.0)*(.48+.78*turbulence+.22*arc);
      float echo = exp(-abs(q-1.035)*64.0)*(.28+.7*turbulence);
      float halo = exp(-abs(q-1.03)*6.5)*(.19+.19*turbulence);
      float polarized = exp(-abs(q-1.075)*22.0)*(.25+.75*arc);
      vec3 ringColor = mix(vec3(.32,.61,1.0),vec3(1.0,.76,.53),pow(.5+.5*cos(a+.6),3.0));
      color += cold*halo + ringColor*polarized*.44 + cold*echo*.6;
      float bentArc = exp(-pow((q-1.18-.09*cos(a*2.0))*11.0,2.0));
      color += ringColor*bentArc*smoothstep(.15,.65,plane.y/radius)*(.08+.14*turbulence);

      // The warped light inside the aperture winds toward the distant vanishing point.
      float depth = -log(max(.0008,q));
      float helicity = a + depth*.85 - clock*.75;
      float tunnelGas = fbm(vec2(cos(helicity)*4.8,sin(helicity)*4.8)+vec2(depth*2.1,clock*.2));
      float tunnelBands = pow(.5+.5*sin(depth*10.0+helicity*2.0+tunnelGas*6.0+clock*1.7),5.0);
      float tunnelEdge = smoothstep(.03,.38,q)*(1.0-smoothstep(.79,.98,q));
      vec3 interior = vec3(.0015,.004,.012) + vec3(.018,.065,.17)*tunnelGas*tunnelEdge;
      interior += vec3(.13,.38,.92)*tunnelBands*tunnelEdge*(.12+warp*.95);
      float aperture = 1.0-smoothstep(.965,.997,q);
      color = mix(color,interior,aperture);
      // A little of the front accretion disk lies in front of the horizon.
      float front = smoothstep(.025,.14,-plane.y/radius);
      color += discEmission*aperture*front*.92;
      color += (ringColor*echo*.7 + vec3(.79,.91,1.0)*ring*1.7)*(1.0+pressure*.35+gravity*.85+warp*.8);

      float vignette = 1.0-smoothstep(.45,1.12,length((gl_FragCoord.xy/resolution-.5)*vec2(1.05,1.0)));
      color *= .78+.22*vignette;
      color = 1.0-exp(-color*1.2);
      // Composite only the lens, glowing disk, and aperture over the live star field.
      float diskCoverage = diskMask*(.19+.35*gas)*doppler;
      float lightCoverage = min(1.0,ring*.9+echo*.52+halo*.7+polarized*.34+bentArc*.12);
      float alpha = max(aperture,max(lensMask*.88,max(diskCoverage,lightCoverage)));
      alpha = max(alpha,max(color.r,max(color.g,color.b)));
      float extent = 1.0-smoothstep(2.85,3.12,q);
      float compositeAlpha = alpha*extent;
      if (tunnel > .001) {
        vec3 premultiplied = color * extent;
        compositeAlpha = mix(compositeAlpha,1.0,tunnel);
        gl_FragColor = vec4(mix(premultiplied,wormhole(p),tunnel)/max(compositeAlpha,.0005),compositeAlpha);
      } else {
        gl_FragColor = vec4(color/max(alpha,.0005),compositeAlpha);
      }
    }
  `;

  const duration = 2650;
  let width = 0, height = 0, pixelRatio = 1;
  let warpStreaks = [], dust = [];
  let request = null, previousTime = 0, sceneTime = 0, warpStart = 0, finishTimer = null;
  let entering = false, entered = false, suppressClick = false;
  let entryCenter = { x: 0, y: 0 };
  let renderer = createRenderer();

  function createRenderer() {
    let gl;
    try {
      gl = field.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false, powerPreference: 'high-performance' });
      if (!gl) return null;
      const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          const error = gl.getShaderInfoLog(shader);
          gl.deleteShader(shader);
          throw new Error(error);
        }
        return shader;
      };
      const vs = compile(gl.VERTEX_SHADER, vertexShader), fs = compile(gl.FRAGMENT_SHADER, fragmentShader);
      const program = gl.createProgram();
      gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
      gl.deleteShader(vs); gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      const vertices = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.useProgram(program);
      const position = gl.getAttribLocation(program, 'position');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const uniforms = Object.fromEntries(['resolution', 'origin', 'textureSize', 'view', 'radius', 'time', 'warp', 'progress', 'travel', 'roll', 'pressure', 'ready', 'nebula'].map(name => [name, gl.getUniformLocation(program, name)]));
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([4, 7, 13, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      let loaded = false;
      function upload() {
        if (!nebula.complete || !nebula.naturalWidth || gl.isContextLost()) return;
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nebula);
        loaded = true;
      }
      upload();
      return {
        upload,
        draw(scene) {
          if (gl.isContextLost()) return;
          gl.viewport(0, 0, field.width, field.height);
          gl.useProgram(program);
          gl.uniform2f(uniforms.resolution, field.width, field.height);
          gl.uniform2f(uniforms.origin, scene.cx * pixelRatio, (height - scene.cy) * pixelRatio);
          gl.uniform2f(uniforms.textureSize, loaded ? nebula.naturalWidth : 1, loaded ? nebula.naturalHeight : 1);
          gl.uniform2f(uniforms.view, pointer.x, -pointer.y);
          gl.uniform1f(uniforms.radius, scene.radius / height);
          gl.uniform1f(uniforms.time, sceneTime);
          gl.uniform1f(uniforms.warp, scene.warp);
          gl.uniform1f(uniforms.progress, scene.progress);
          gl.uniform1f(uniforms.travel, scene.travel);
          gl.uniform1f(uniforms.roll, scene.roll);
          gl.uniform1f(uniforms.pressure, pointer.pressure);
          gl.uniform1f(uniforms.ready, loaded ? 1 : 0);
          gl.uniform1i(uniforms.nebula, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      };
    } catch (error) {
      console.warn('Portal field unavailable:', error);
      return null;
    }
  }

  function makeWarpStreak(initial = true) {
    const aspect = width / Math.max(1, height);
    return {
      x: (Math.random() * 2 - 1) * Math.max(1.3, aspect) * 1.5,
      y: (Math.random() * 2 - 1) * 1.8,
      z: initial ? .25 + Math.random() * 2.15 : 2.4,
      brightness: .16 + Math.random() * .7,
      size: .38 + Math.random() * .7,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() < .16 ? '246,205,162' : '190,218,255'
    };
  }

  function populate() {
    warpStreaks = Array.from({ length: width < 700 ? 145 : 250 }, () => makeWarpStreak());
    dust = Array.from({ length: width < 700 ? 80 : 150 }, () => ({
      orbit: 1.11 + Math.random() * 1.64,
      angle: Math.random() * Math.PI * 2,
      speed: .19 + Math.random() * .24,
      height: (Math.random() - .5) * .075,
      brightness: .12 + Math.random() * .53,
      size: .32 + Math.random() * .88,
      warm: Math.random() < .32
    }));
  }

  function resize() {
    if (portal.hidden) return;
    const bounds = portal.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const nextWidth = bounds.width, nextHeight = bounds.height;
    if (width === nextWidth && height === nextHeight) return;
    width = nextWidth; height = nextHeight;
    // Keep the expensive full-screen field under a fixed pixel budget.
    pixelRatio = Math.min(devicePixelRatio || 1, 1.35, Math.sqrt(1050000 / (width * height)));
    field.width = Math.max(1, Math.round(width * pixelRatio));
    field.height = Math.max(1, Math.round(height * pixelRatio));
    particles.width = field.width; particles.height = field.height;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    populate();
    redrawStatic();
  }

  function geometry(now) {
    const progress = entering ? Math.max(0, Math.min(1, (now - warpStart) / duration)) : 0;
    const warp = progress * progress;
    const baseX = width * .5;
    const baseY = height * .5;
    const baseRadius = Math.min(height * .24, width * .325);
    let cx = baseX + pointer.x * Math.min(32, width * .045);
    let cy = baseY + pointer.y * Math.min(23, height * .036);
    const focus = Math.min(1, progress / .20);
    const gathered = focus * focus * (3 - 2 * focus);
    const plunge = Math.max(0, Math.min(1, (progress - .17) / .46));
    const run = Math.max(0, (progress - .20) / .80);
    const tunnel = Math.max(0, Math.min(1, (progress - .45) / .20));
    const travel = run * run * 19 + Math.pow(run, 5) * 16;
    const roll = Math.pow(run, 1.4) * 1.65 + Math.sin(run * 6.1) * .19;
    if (entering) {
      cx = entryCenter.x + (baseX - entryCenter.x) * gathered + Math.sin(travel * .24) * width * .034 * tunnel;
      cy = entryCenter.y + (baseY - entryCenter.y) * gathered + Math.sin(travel * .32) * height * .033 * tunnel;
    }
    const radius = baseRadius * (1 + gathered * .10) * Math.exp(plunge * plunge * 3.0);
    return { cx, cy, radius, warp, progress, plunge, tunnel, travel, roll };
  }

  function fallbackField(scene) {
    const { cx, cy, radius, warp } = scene;
    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, radius * .72, cx, cy, radius * 2.2);
    glow.addColorStop(0, '#06102300'); glow.addColorStop(.19, '#6799f06a'); glow.addColorStop(.45, '#2d61b346'); glow.addColorStop(1, '#06102300');
    ctx.fillStyle = glow; ctx.fillRect(cx - radius * 2.2, cy - radius * 2.2, radius * 4.4, radius * 4.4);
    ctx.translate(cx, cy);
    ctx.rotate(.18 + pointer.x * .1);
    ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const r = radius * (1.09 + i * .068);
      ctx.strokeStyle = i % 6 === 0 ? '#e7a46e4d' : '#79b5ff38';
      ctx.lineWidth = Math.max(1, radius * .019);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * .30, 0, sceneTime * .18 + i, sceneTime * .18 + i + Math.PI * 1.65);
      ctx.stroke();
    }
    ctx.rotate(-.18 - pointer.x * .1);
    const well = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    well.addColorStop(0, '#01030b'); well.addColorStop(.65, '#030b20'); well.addColorStop(.93, '#071a36'); well.addColorStop(1, '#102647');
    ctx.fillStyle = well; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
    ctx.shadowColor = '#68aaff'; ctx.shadowBlur = Math.min(35, radius * .14);
    for (let i = 0; i < 6; i++) {
      ctx.strokeStyle = `rgba(191,220,255,${.25 + i * .11})`;
      ctx.lineWidth = Math.max(.7, radius * (.016 - i * .002));
      ctx.beginPath();
      ctx.arc(0, 0, radius * (1.012 + i * .009), sceneTime * .4 + i, sceneTime * .4 + i + Math.PI * 1.7);
      ctx.stroke();
    }
    if (warp > .15) {
      ctx.shadowBlur = 0;
      for (let i = 1; i < 10; i++) {
        const r = radius * Math.exp(-i * .21);
        ctx.strokeStyle = `rgba(105,163,255,${warp * .15})`;
        ctx.lineWidth = Math.max(1, r * .012);
        ctx.beginPath(); ctx.arc(0, 0, r, i + sceneTime, i + sceneTime + 3.4); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function fallbackTunnel(scene) {
    const maxRadius = Math.hypot(width, height) * .72;
    ctx.save();
    ctx.globalAlpha = scene.tunnel;
    const fog = ctx.createRadialGradient(scene.cx, scene.cy, 0, scene.cx, scene.cy, maxRadius);
    fog.addColorStop(0, '#03091a'); fog.addColorStop(.2, '#071936'); fog.addColorStop(.55, '#0c2b56'); fog.addColorStop(1, '#070e25');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, width, height);
    ctx.translate(scene.cx, scene.cy);
    ctx.rotate(scene.roll);
    ctx.lineCap = 'round';
    for (let i = 0; i < 54; i++) {
      const phase = (i * .173 + scene.travel * .075) % 1;
      const radius = maxRadius * Math.pow(phase, 2.65);
      const inner = radius * .24;
      const angle = i * 1.618 + Math.log(1 + radius) * .43 + scene.travel * .05;
      const start = angle - .52;
      const mid = angle - .26;
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
      ctx.strokeStyle = i % 7 === 0 ? '#eda76ba0' : '#7ab9ffa8';
      ctx.lineWidth = Math.max(1, radius * .009);
      ctx.beginPath(); ctx.moveTo(Math.cos(start) * inner, Math.sin(start) * inner);
      ctx.quadraticCurveTo(Math.cos(mid) * radius * .52, Math.sin(mid) * radius * .52, x, y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawWarpStreaks(scene, dt) {
    if (scene.progress <= .12) return;
    const focal = height * .52;
    const speed = scene.plunge * (2.0 + scene.tunnel * 5.6);
    for (let i = 0; i < warpStreaks.length; i++) {
      let star = warpStreaks[i];
      if (dt) {
        star.z -= dt * speed;
        if (star.z < .15) warpStreaks[i] = star = makeWarpStreak(false);
      }
      const spin = scene.roll * .24 + (1 - star.z / 2.4) * scene.tunnel * .17;
      const cos = Math.cos(spin), sin = Math.sin(spin);
      const dx = (star.x * cos - star.y * sin) * focal / star.z;
      const dy = (star.x * sin + star.y * cos) * focal / star.z;
      const x = scene.cx + dx, y = scene.cy + dy;
      if (x < -30 || x > width + 30 || y < -30 || y > height + 30) continue;
      const distance = Math.hypot(dx, dy);
      if (distance < scene.radius * .98 && scene.progress < .36) continue;
      const shimmer = .72 + .28 * Math.sin(star.phase + sceneTime * 1.3);
      const alpha = Math.min(.95, star.brightness * shimmer * scene.plunge * (1.2 + scene.tunnel * .5));
      const size = Math.min(3.8, star.size * (1 + scene.tunnel * .72) / Math.sqrt(star.z));
      const stretch = Math.min(.92, scene.plunge * (.18 + scene.tunnel * .57) / star.z);
      const tailX = x - dx * stretch, tailY = y - dy * stretch;
      const curve = stretch * (.035 + scene.tunnel * .10);
      const trail = ctx.createLinearGradient(tailX, tailY, x, y);
      trail.addColorStop(0, `rgba(${star.color},0)`);
      trail.addColorStop(.55, `rgba(${star.color},${alpha * .28})`);
      trail.addColorStop(1, `rgba(${star.color},${alpha})`);
      ctx.strokeStyle = trail;
      ctx.lineWidth = size;
      ctx.beginPath(); ctx.moveTo(tailX, tailY);
      ctx.quadraticCurveTo((tailX + x) * .5 - dy * curve, (tailY + y) * .5 + dx * curve, x, y); ctx.stroke();
      ctx.fillStyle = `rgba(${star.color},${alpha})`;
      ctx.beginPath(); ctx.arc(x, y, size * .65, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawDust(scene, dt) {
    const tilt = .18 - pointer.x * .1;
    const sin = Math.sin(tilt), cos = Math.cos(tilt);
    for (const speck of dust) {
      if (dt) speck.angle += dt * speck.speed * (1 + scene.warp * 5 + pointer.pressure * .5) / Math.pow(speck.orbit, 1.5);
      const orbit = scene.radius * speck.orbit;
      const angle = speck.angle;
      const front = Math.sin(angle) > 0;
      const x0 = Math.cos(angle) * orbit;
      const y0 = Math.sin(angle) * orbit * (.30 + pointer.y * .03) + speck.height * scene.radius;
      const depth = 1 + Math.sin(angle) * .13;
      const x = (x0 * cos - y0 * sin) * depth;
      const y = (x0 * sin + y0 * cos) * depth;
      if (!front && Math.hypot(x, y) < scene.radius) continue;
      const brightness = speck.brightness * (front ? 1.12 : .64);
      ctx.fillStyle = speck.warm ? `rgba(255,191,129,${brightness})` : `rgba(150,200,255,${brightness})`;
      ctx.beginPath();
      ctx.arc(scene.cx + x, scene.cy + y, Math.min(2.8, speck.size * (1 + scene.warp * .7)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now, dt) {
    if (!width || !height) return;
    if (dt) {
      sceneTime += dt;
      const ease = 1 - Math.exp(-dt * 5.7);
      const pressure = pointer.pressed ? 1 : 0;
      pointer.x += (pointer.targetX - pointer.x) * ease;
      pointer.y += (pointer.targetY - pointer.y) * ease;
      pointer.pressure += (pressure - pointer.pressure) * ease;
    }
    const scene = geometry(now);
    field.style.visibility = renderer ? '' : 'hidden';
    if (renderer) renderer.draw(scene);
    ctx.clearRect(0, 0, width, height);
    if (!renderer) {
      if (scene.tunnel < 1) fallbackField(scene);
      if (scene.tunnel > 0) fallbackTunnel(scene);
    }
    drawWarpStreaks(scene, dt);
    if (scene.tunnel < .9) drawDust(scene, dt);
    if (entering) notifyWarp(scene);
  }

  function notifyWarp(scene) {
    const { progress, cx, cy, radius } = scene;
    document.dispatchEvent(new CustomEvent('owmoosa:warp-progress', { detail: { progress, cx, cy, radius } }));
  }

  function tick(now) {
    request = null;
    if (portal.hidden || document.hidden || entered) return;
    const elapsed = now - previousTime;
    if (elapsed >= 1000 / (width < 700 ? 40 : 60) - 1) {
      draw(now, Math.min(.045, elapsed / 1000));
      previousTime = now;
    }
    if (!motion.matches) request = requestAnimationFrame(tick);
  }

  function stop() {
    if (request !== null) cancelAnimationFrame(request);
    request = null;
  }

  function redrawStatic() {
    if (motion.matches && !portal.hidden && !document.hidden && !entered && width && height) draw(performance.now(), 0);
  }

  function start() {
    stop();
    if (portal.hidden || document.hidden || entered) return;
    previousTime = performance.now();
    draw(previousTime, 0);
    if (!motion.matches) request = requestAnimationFrame(tick);
  }

  function clearFinishTimer() {
    if (finishTimer !== null) clearTimeout(finishTimer);
    finishTimer = null;
  }

  function finish() {
    clearFinishTimer();
    if (!entering || entered || portal.hidden) return;
    if (!motion.matches) notifyWarp(geometry(warpStart + duration));
    entered = true;
    stop();
    document.dispatchEvent(new CustomEvent('owmoosa:entered'));
  }

  function reset() {
    clearFinishTimer();
    entering = false; entered = false; warpStart = 0; sceneTime = 0;
    pointer.x = 0; pointer.y = 0; pointer.targetX = 0; pointer.targetY = 0;
    pointer.pressed = false; pointer.pressure = 0;
    activePointers.clear(); suppressClick = false;
    portal.classList.remove('is-warping');
    enter.disabled = false;
    enter.removeAttribute('aria-busy');
    width = 0; height = 0;
    resize(); start();
    if (width && height) notifyWarp(geometry(performance.now()));
  }

  function syncVisibility() {
    if (portal.hidden) {
      stop(); clearFinishTimer();
    } else {
      reset();
    }
  }

  function updatePointer(event) {
    if (motion.matches || entering) return;
    const bounds = portal.getBoundingClientRect();
    pointer.targetX = ((event.clientX - bounds.left) / Math.max(1, width) - .5) * 2;
    pointer.targetY = ((event.clientY - bounds.top) / Math.max(1, height) - .5) * 2;
  }

  function clearPointer() {
    pointer.pressed = false;
    pointer.targetX = 0; pointer.targetY = 0;
  }

  function checkDrag(event) {
    const start = activePointers.get(event.pointerId);
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) suppressClick = true;
  }

  portal.addEventListener('pointermove', event => {
    checkDrag(event);
    updatePointer(event);
  });
  portal.addEventListener('pointerdown', event => {
    if (!activePointers.size) suppressClick = false;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size > 1) suppressClick = true;
    updatePointer(event);
    if (!motion.matches) pointer.pressed = true;
  });
  portal.addEventListener('pointerup', event => {
    checkDrag(event);
    activePointers.delete(event.pointerId);
    pointer.pressed = activePointers.size > 0;
    if (event.pointerType !== 'mouse' && !activePointers.size) clearPointer();
  });
  portal.addEventListener('pointercancel', event => {
    activePointers.delete(event.pointerId);
    suppressClick = true;
    clearPointer();
  });
  portal.addEventListener('pointerleave', event => {
    if (activePointers.delete(event.pointerId)) suppressClick = true;
    clearPointer();
  });
  enter.addEventListener('click', event => {
    if (entering || portal.hidden) return;
    if ((event.detail > 0 || event.pointerType) && suppressClick) return;
    const current = geometry(performance.now());
    entryCenter = { x: current.cx, y: current.cy };
    entering = true;
    warpStart = performance.now();
    enter.disabled = true;
    enter.setAttribute('aria-busy', 'true');
    if (motion.matches) { finish(); return; }
    portal.classList.add('is-warping');
    clearPointer();
    finishTimer = setTimeout(finish, duration);
    draw(warpStart, 0);
  });
  nebula.addEventListener('load', () => { if (renderer) renderer.upload(); redrawStatic(); });
  nebula.src = './assets/owmoosa-archive-nebula.webp';
  field.addEventListener('webglcontextlost', event => { event.preventDefault(); renderer = null; redrawStatic(); });
  field.addEventListener('webglcontextrestored', () => { renderer = createRenderer(); redrawStatic(); });
  motion.addEventListener('change', () => {
    if (motion.matches && entering) { finish(); return; }
    clearPointer(); pointer.x = 0; pointer.y = 0; pointer.pressure = 0;
    start();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  new ResizeObserver(resize).observe(portal);
  new MutationObserver(syncVisibility).observe(portal, { attributes: true, attributeFilter: ['hidden'] });
  syncVisibility();
})();
