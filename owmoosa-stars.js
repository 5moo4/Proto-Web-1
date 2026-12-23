(() => {
  const portal = document.querySelector('#ow-portal');
  const canvas = portal?.querySelector('#galaxy-stars');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, stars = [], animation = null;
  let pixelRatio = 0;
  let meteors = [], floaters = [], nextMeteor = 0, previousTime = 0;
  const pointer = { x: -9999, y: -9999, active: false };
  const view = { x: 0, y: 0 };
  const warp = { progress: 0, cx: 0, cy: 0, radius: 0, pull: 0, trailPull: 0, fade: 1 };
  const warpHead = { x: 0, y: 0, turn: 0 };
  const warpTail = { x: 0, y: 0, turn: 0 };
  const warpPalette = {
    trail: [[212, 224, 240], [255, 194, 126]],
    highlight: [[242, 247, 255], [255, 233, 200]],
    core: [[247, 250, 255], [255, 244, 218]]
  };
  const shipImages = Array.from({ length: 3 }, (_, i) => {
    const image = new Image();
    image.addEventListener('load', () => {
      if (motion.matches) restart();
    });
    image.src = `./owmoosa-ship-sprite-${i + 1}.webp`;
    return image;
  });
  function isVisible() {
    return !portal.hidden && !canvas.hidden && !document.hidden;
  }
  function canDraw() {
    return isVisible() && width > 0 && height > 0;
  }
  function resetWarp() {
    warp.progress = 0;
    warp.pull = 0;
    warp.trailPull = 0;
    warp.fade = 1;
  }
  function gravityAt(progress) {
    return Math.pow(Math.min(1, progress / .56), 1.1);
  }
  function updateWarp(event) {
    const { progress, cx, cy, radius } = event.detail || {};
    if (!isVisible() || motion.matches || ![progress, cx, cy, radius].every(Number.isFinite) || progress <= 0) {
      resetWarp();
      return;
    }
    warp.progress = Math.min(1, progress);
    warp.cx = cx; warp.cy = cy; warp.radius = Math.max(1, radius);
    warp.pull = gravityAt(warp.progress);
    // A longer apparent exposure follows the accelerating infall.
    warp.trailPull = gravityAt(Math.max(0, warp.progress - (.024 + warp.pull * .115)));
    const swallowed = Math.max(0, Math.min(1, (warp.progress - .46) / .24));
    warp.fade = 1 - swallowed * swallowed * (3 - 2 * swallowed);
  }
  function projectWarp(target, x, y, pull, depth) {
    const dx = x - warp.cx, dy = y - warp.cy;
    const far = Math.min(1, Math.hypot(dx, dy) / (Math.max(width, height) * .68));
    const contraction = Math.max(.035, 1 - pull * (.85 + .11 * Math.min(1, depth)));
    const turn = pull * (.32 + (1 - far) * .62 + depth * .16);
    const cos = Math.cos(turn), sin = Math.sin(turn);
    target.x = warp.cx + (dx * cos - dy * sin) * contraction;
    target.y = warp.cy + (dx * sin + dy * cos) * contraction;
    target.turn = turn;
  }
  function horizonVisibility(point) {
    const distance = Math.hypot(point.x - warp.cx, point.y - warp.cy);
    const edge = Math.max(0, Math.min(1, (distance - warp.radius * .78) / (warp.radius * .32)));
    return warp.fade * edge * edge * (3 - 2 * edge);
  }
  function starWarpWarmth(point) {
    const relativeDistance = Math.hypot(point.x - warp.cx, point.y - warp.cy) / warp.radius;
    const proximity = Math.max(0, Math.min(1, (2.65 - relativeDistance) / 1.6));
    const progress = Math.min(1, warp.progress / .38);
    const approach = progress * progress * (3 - 2 * progress);
    // Most distant starlight remains neutral. The accretion disk warms the infalling wake near the horizon.
    return approach * (.10 + .90 * proximity);
  }
  function warpColor(palette, warmth, alpha) {
    const [neutral, golden] = palette;
    const red = Math.round(neutral[0] + (golden[0] - neutral[0]) * warmth);
    const green = Math.round(neutral[1] + (golden[1] - neutral[1]) * warmth);
    const blue = Math.round(neutral[2] + (golden[2] - neutral[2]) * warmth);
    return `rgba(${red},${green},${blue},${alpha})`;
  }
  function drawWarpStar(star, alpha) {
    projectWarp(warpHead, star.x, star.y, warp.pull, star.depth);
    projectWarp(warpTail, star.x, star.y, warp.trailPull, star.depth);
    const visibility = horizonVisibility(warpTail);
    if (visibility <= .01) return;
    const brightness = Math.min(1, alpha * (1 + warp.pull * .9)) * visibility;
    const lineWidth = Math.max(.55, star.size * (.3 + warp.pull * .36));
    const warmth = starWarpWarmth(warpHead);
    ctx.strokeStyle = warpColor(warpPalette.trail, warmth, brightness * .54);
    ctx.lineWidth = lineWidth;
    ctx.beginPath(); ctx.moveTo(warpTail.x, warpTail.y); ctx.lineTo(warpHead.x, warpHead.y); ctx.stroke();
    // A short, brighter segment gives the wake a luminous head without a gradient per star.
    if (star.prominent || brightness > .48) {
      ctx.strokeStyle = warpColor(warpPalette.highlight, warmth, brightness * .82);
      ctx.lineWidth = Math.max(.42, lineWidth * .65);
      ctx.beginPath();
      ctx.moveTo(warpHead.x + (warpTail.x - warpHead.x) * .42, warpHead.y + (warpTail.y - warpHead.y) * .42);
      ctx.lineTo(warpHead.x, warpHead.y); ctx.stroke();
    }
    ctx.fillStyle = warpColor(warpPalette.core, warmth * .65, brightness);
    ctx.beginPath(); ctx.arc(warpHead.x, warpHead.y, Math.max(.4, star.size * .52), 0, Math.PI * 2); ctx.fill();
  }
  function resize() {
    if (!isVisible()) { stop(); return false; }
    const bounds = portal.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) {
      width = height = 0;
      stop();
      return false;
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (width === bounds.width && height === bounds.height && pixelRatio === dpr) return false;
    width = bounds.width; height = bounds.height; pixelRatio = dpr;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round(1.5 * Math.min(1100, Math.max(240, Math.floor(width * height / 1100)))) }, () => {
      const x = Math.random() * width, y = Math.random() * height;
      const prominent = Math.random() < .14;
      return { x, y, homeX: x, homeY: y, vx: 0, vy: 0, depth: prominent ? .8 + Math.random() * .4 : .15 + Math.random() * .6, size: prominent ? 1.8 + Math.random() * 1.8 : .6 + Math.random() * 1.3, phase: Math.random() * Math.PI * 2, minBrightness: .04 + Math.random() * .28, maxBrightness: .4 + Math.random() * .6, twinkleRate: .0006 + Math.random() * .0034, twinklePower: .7 + Math.random() * 2.3, orientation: Math.random() * Math.PI, aspect: .55 + Math.random() * .9, shape: Math.floor(Math.random() * 7), prominent };
    });
    floaters = Array.from({ length: width < 700 ? 4 : 6 }, (_, i) => makeFloater(true, i % 3));
    meteors = []; nextMeteor = 0;
    restart();
    return true;
  }
  function drawNebula(time) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) {
      const t = motion.matches ? 0 : time * .00007;
      const x = width * (.18 + i * .17) + Math.sin(t + i * 1.6) * width * .045 + view.x * 9;
      const y = height * (.58 + Math.cos(t * .7 + i) * .18) + view.y * 6;
      const radius = Math.max(width, height) * .23;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const pulse = .016 + .007 * Math.sin(t * 2 + i);
      glow.addColorStop(0, `rgba(145,149,157,${pulse})`);
      glow.addColorStop(.45, `rgba(90,93,100,${pulse * .5})`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.restore();
    for (let i = 0; i < 9; i++) {
      const drift = motion.matches ? 0 : Math.sin(time * .00012 + i) * width * .035;
      const x = width * (.27 + i * .057) + drift - view.x * 13;
      const y = height * (.42 + Math.sin(i * 1.7) * .14) + (motion.matches ? 0 : Math.cos(time * .00009 + i) * 18) - view.y * 8;
      const radius = Math.min(width, height) * (.18 + (i % 3) * .025);
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, radius);
      cloud.addColorStop(0, 'rgba(0,0,0,.05)');
      cloud.addColorStop(.48, 'rgba(1,1,2,.025)');
      cloud.addColorStop(.8, 'rgba(4,4,5,.01)');
      cloud.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }
  function makeFloater(initial = false, type = Math.floor(Math.random() * 3)) {
    const fromLeft = Math.random() < .5;
    return {
      x: initial ? Math.random() * width : (fromLeft ? -30 : width + 30),
      y: height * (.08 + Math.random() * .84),
      vx: (fromLeft ? 1 : -1) * (5 + Math.random() * 9),
      vy: (Math.random() - .5) * 3,
      size: (width < 700 ? 5 : 6) + Math.random() * 7,
      type,
      brightness: .45 + Math.random() * .4,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - .5) * .13,
      phase: Math.random() * Math.PI * 2
    };
  }
  function drawFloaters(time, delta) {
    for (let i = 0; i < floaters.length; i++) {
      let f = floaters[i];
      if (!motion.matches) {
        f.x += f.vx * delta; f.y += f.vy * delta; f.angle += f.spin * delta;
        if (f.x < -40 || f.x > width + 40 || f.y < -40 || f.y > height + 40) {
          floaters[i] = f = makeFloater();
        }
      }
      const image = shipImages[f.type];
      if (!image.complete || !image.naturalWidth || !image.naturalHeight) continue;
      const scale = f.size * 2 / Math.max(image.naturalWidth, image.naturalHeight);
      const shipWidth = image.naturalWidth * scale;
      const shipHeight = image.naturalHeight * scale;
      const y = f.y + (motion.matches ? 0 : Math.sin(time * .0004 + f.phase) * 7);
      ctx.save();
      if (warp.progress > 0) {
        projectWarp(warpHead, f.x, y, warp.pull, .8);
        ctx.translate(warpHead.x, warpHead.y);
        ctx.rotate(f.angle + warpHead.turn);
        ctx.globalAlpha = f.brightness * horizonVisibility(warpHead);
      } else {
        ctx.translate(f.x, y);
        ctx.rotate(f.angle);
        ctx.globalAlpha = f.brightness;
      }
      ctx.drawImage(image, -shipWidth / 2, -shipHeight / 2, shipWidth, shipHeight);
      ctx.restore();
    }
  }
  function drawMeteors(time, delta) {
    if (motion.matches) return;
    if (time >= nextMeteor) {
      const speed = 220 + Math.random() * 1000;
      const angle = Math.random() * Math.PI * 2;
      const ux = Math.cos(angle), uy = Math.sin(angle);
      const approaching = Math.random() < .28;
      meteors.push({ x: Math.random() * width, y: Math.random() * height,
        vx: ux * speed, vy: uy * speed, ux, uy, age: 0,
        life: 1.3 + Math.random() * 1.5, fadeOut: .65 + Math.random() * .45,
        length: 40 + Math.random() * 220,
        brightness: .25 + Math.random() * .75, size: .65 + Math.random() * 2.1,
        glow: 3 + Math.random() * 12,
        approaching,
        offsetX: ux * (18 + Math.random() * 65),
        offsetY: uy * (18 + Math.random() * 65),
        originX: width * (.25 + Math.random() * .5),
        originY: height * (.2 + Math.random() * .6),
        depthStart: approaching ? 3 + Math.random() * 2 : .65 + Math.random() * 1.4,
        depthEnd: approaching ? .18 + Math.random() * .2 : .65 + Math.random() * 1.4,
        tailStart: .45 + Math.random() * .8,
        tailEnd: .45 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        pulseRate: 4 + Math.random() * 7,
        headRate: 5 + Math.random() * 9,
        tailRate: 3 + Math.random() * 10,
        hue: [32, 48, 185, 210, 265, 350][Math.floor(Math.random() * 6)] + Math.random() * 14,
        curve: (Math.random() - .5) * .18,
        pointerOffsetX: 0, pointerOffsetY: 0 });
      nextMeteor = time + 700 + Math.random() * 1050;
    }
    meteors = meteors.filter(m => m.age < m.life && m.x > -300 && m.x < width + 300 && m.y > -300 && m.y < height + 300);
    for (const m of meteors) {
      m.age += delta;
      const progress = Math.min(1, m.age / m.life);
      const eased = progress * progress * (3 - 2 * progress);
      const depth = m.depthStart + (m.depthEnd - m.depthStart) * eased;
      const scale = 1 / depth;
      const turn = m.curve * eased;
      const ux = m.ux * Math.cos(turn) - m.uy * Math.sin(turn);
      const uy = m.ux * Math.sin(turn) + m.uy * Math.cos(turn);
      const speed = Math.hypot(m.vx, m.vy) * scale;
      if (m.approaching) {
        // Project a fixed world-space offset as depth shrinks toward the viewer.
        m.x = m.originX + m.offsetX * scale;
        m.y = m.originY + m.offsetY * scale;
      } else {
        m.x += ux * speed * delta; m.y += uy * speed * delta;
      }
      const pulse = Math.max(.2, 1 + .45 * Math.sin(m.age * m.pulseRate + m.phase) + .25 * Math.sin(m.age * m.pulseRate * 1.73 + m.phase * 2));
      const headPulse = Math.max(.25, 1 + .5 * Math.sin(m.age * m.headRate + m.phase) + .25 * Math.sin(m.age * m.headRate * 1.41));
      const tailPulse = Math.max(.18, 1 + .6 * Math.sin(m.age * m.tailRate + m.phase * 2) + .25 * Math.sin(m.age * m.tailRate * 1.67));
      const size = Math.max(.3, Math.min(m.approaching ? 18 : 8, m.size * scale * headPulse));
      const tailScale = m.tailStart + (m.tailEnd - m.tailStart) * eased;
      const length = Math.min(520, m.length * scale * tailScale * tailPulse);
      const fadeIn = Math.min(1, m.age / .18);
      const remaining = Math.max(0, Math.min(1, (m.life - m.age) / m.fadeOut));
      const fadeOut = remaining * remaining * (3 - 2 * remaining);
      let alpha = Math.min(1, m.brightness * Math.sqrt(scale) * pulse) * fadeIn * fadeOut;
      // Offset the visible wake together with its head, while retaining the original trajectory.
      const dx = m.x - pointer.x, dy = m.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      const repulsion = pointer.active ? Math.max(0, 1 - distance / 180) * 38 : 0;
      const parallax = Math.min(18, 3 + 5 * scale);
      const targetX = view.x * parallax + (distance > 1 ? dx / distance : -uy) * repulsion;
      const targetY = view.y * parallax + (distance > 1 ? dy / distance : ux) * repulsion;
      const pointerEase = Math.min(1, delta * 18);
      m.pointerOffsetX += (targetX - m.pointerOffsetX) * pointerEase;
      m.pointerOffsetY += (targetY - m.pointerOffsetY) * pointerEase;
      let x = m.x + m.pointerOffsetX, y = m.y + m.pointerOffsetY;
      let tx = x - length * ux, ty = y - length * uy;
      let trailUx = ux, trailUy = uy;
      if (warp.progress > 0) {
        const depthInfluence = Math.min(1.2, .4 + scale * .4);
        projectWarp(warpHead, x, y, warp.pull, depthInfluence);
        projectWarp(warpTail, tx, ty, warp.trailPull, depthInfluence);
        alpha *= horizonVisibility(warpTail);
        if (alpha <= .005) continue;
        x = warpHead.x; y = warpHead.y; tx = warpTail.x; ty = warpTail.y;
        const wakeLength = Math.hypot(x - tx, y - ty);
        if (wakeLength > .01) {
          trailUx = (x - tx) / wakeLength;
          trailUy = (y - ty) / wakeLength;
        }
      }
      const trail = ctx.createLinearGradient(tx, ty, x, y);
      trail.addColorStop(0, `hsla(${m.hue},75%,65%,0)`);
      trail.addColorStop(.5, `hsla(${m.hue},80%,70%,${alpha * .3})`);
      trail.addColorStop(.85, `hsla(${m.hue},85%,80%,${alpha * .7})`);
      trail.addColorStop(1, `hsla(${m.hue},80%,93%,${alpha})`);
      ctx.save(); ctx.fillStyle = trail;
      ctx.shadowColor = `hsla(${m.hue},85%,75%,${alpha})`; ctx.shadowBlur = Math.min(45, m.glow * scale * pulse);
      // Taper the wake toward its distant end instead of drawing a uniform line.
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.lineTo(x - trailUy * size * .7, y + trailUx * size * .7);
      ctx.lineTo(x + trailUy * size * .7, y - trailUx * size * .7);
      ctx.closePath(); ctx.fill();
      const halo = ctx.createRadialGradient(x, y, 0, x, y, size * 4);
      halo.addColorStop(0, `hsla(${m.hue},85%,85%,${alpha * .65})`);
      halo.addColorStop(1, `hsla(${m.hue},85%,65%,0)`);
      ctx.fillStyle = halo; ctx.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
      ctx.fillStyle = `hsla(${m.hue},45%,96%,${alpha})`;
      ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  function draw(time) {
    animation = null;
    if (!canDraw()) return;
    const delta = Math.min((time - previousTime) / 1000 || .016, .035);
    previousTime = time;
    ctx.clearRect(0, 0, width, height);
    const step = delta * 60;
    const targetViewX = pointer.active ? (pointer.x / width - .5) * 2 : 0;
    const targetViewY = pointer.active ? (pointer.y / height - .5) * 2 : 0;
    view.x += (targetViewX - view.x) * Math.min(1, delta * 4);
    view.y += (targetViewY - view.y) * Math.min(1, delta * 4);
    drawNebula(time);
    for (const star of stars) {
      if (!motion.matches) {
        const baseX = star.homeX + view.x * star.depth * 32 + Math.sin(time * .00015 + star.phase) * star.depth * 8;
        const baseY = star.homeY + view.y * star.depth * 21 + Math.cos(time * .00012 + star.phase) * star.depth * 5;
        const dx = star.x - pointer.x, dy = star.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (pointer.active && distance < 180) {
          const force = (1 - distance / 180) * 2.2 * star.depth * step;
          star.vx += (dx / Math.max(distance, 1)) * force;
          star.vy += (dy / Math.max(distance, 1)) * force;
        }
        star.vx += (baseX - star.x) * .008 * step;
        star.vy += (baseY - star.y) * .008 * step;
        const damping = Math.pow(.87, step);
        star.vx *= damping; star.vy *= damping;
        star.x += star.vx * step; star.y += star.vy * step;
      }
      const shimmer = motion.matches ? .7 : Math.pow(.5 + .5 * Math.sin(time * star.twinkleRate + star.phase), star.twinklePower);
      const alpha = star.minBrightness + (star.maxBrightness - star.minBrightness) * shimmer;
      if (warp.progress > .008) {
        drawWarpStar(star, alpha);
        continue;
      }
      if (star.prominent) {
        const glow = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, star.size * 7);
        glow.addColorStop(0, `rgba(237,239,244,${alpha * .55})`);
        glow.addColorStop(.3, `rgba(205,209,218,${alpha * .12})`);
        glow.addColorStop(1, 'rgba(205,209,218,0)');
        ctx.fillStyle = glow; ctx.fillRect(star.x - star.size * 7, star.y - star.size * 7, star.size * 14, star.size * 14);
        ctx.strokeStyle = `rgba(239,241,245,${alpha * .6})`; ctx.lineWidth = .7;
        const ray = star.size * (2 + shimmer * 2);
        if (star.shape !== 0) {
          ctx.beginPath();
          const angle = star.orientation;
          const axes = star.shape === 3 ? 3 : star.shape === 6 ? 4 : star.shape === 5 ? 1 : 2;
          for (let j = 0; j < axes; j++) {
            const a = angle + j * Math.PI / axes;
            const reach = ray * (star.shape === 5 ? 1.45 : j % 2 === 0 ? 1 : star.aspect);
            ctx.moveTo(star.x - Math.cos(a) * reach, star.y - Math.sin(a) * reach);
            ctx.lineTo(star.x + Math.cos(a) * reach, star.y + Math.sin(a) * reach);
          }
          ctx.stroke();
        }
      }
      ctx.fillStyle = `rgba(243,244,247,${alpha})`;
      const core = star.size * (star.prominent ? .62 : 1);
      ctx.beginPath();
      if (star.shape === 2) {
        ctx.moveTo(star.x, star.y - core * 1.4);
        ctx.lineTo(star.x + core, star.y);
        ctx.lineTo(star.x, star.y + core * 1.4);
        ctx.lineTo(star.x - core, star.y); ctx.closePath();
      } else if (star.shape === 4 || star.shape === 5) {
        ctx.ellipse(star.x, star.y, core * 1.2, core * .65, star.orientation, 0, Math.PI * 2);
      } else {
        ctx.arc(star.x, star.y, core, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    drawFloaters(time, delta);
    drawMeteors(time, delta);
    if (!motion.matches && canDraw()) animation = requestAnimationFrame(draw);
  }
  function stop() {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
  }
  function restart() {
    stop();
    if (!canDraw()) return;
    previousTime = performance.now();
    nextMeteor = previousTime + 1000;
    meteors = [];
    draw(previousTime);
  }
  function clearPointer() { pointer.active = false; }
  function syncVisibility() {
    if (!isVisible()) {
      resetWarp();
      clearPointer();
      stop();
      return;
    }
    if (!resize()) restart();
  }
  function updatePointer(event) {
    if (!canDraw() || motion.matches || event.isPrimary === false) return;
    const bounds = portal.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left; pointer.y = event.clientY - bounds.top;
    pointer.active = true;
  }
  portal.addEventListener('pointermove', updatePointer);
  portal.addEventListener('pointerdown', updatePointer);
  portal.addEventListener('pointerleave', clearPointer);
  portal.addEventListener('pointercancel', clearPointer);
  portal.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') clearPointer(); });
  window.addEventListener('blur', clearPointer);
  new ResizeObserver(resize).observe(portal);
  const visibilityObserver = new MutationObserver(syncVisibility);
  visibilityObserver.observe(portal, { attributes: true, attributeFilter: ['hidden'] });
  visibilityObserver.observe(canvas, { attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('owmoosa:warp-progress', updateWarp);
  document.addEventListener('visibilitychange', syncVisibility);
  motion.addEventListener('change', () => {
    if (motion.matches) resetWarp();
    clearPointer(); view.x = 0; view.y = 0;
    syncVisibility();
  });
  syncVisibility();
})();
