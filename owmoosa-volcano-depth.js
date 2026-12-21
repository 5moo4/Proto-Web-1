(() => {
  'use strict';

  // These contours follow the stable silhouettes in the original 16:9 volcano
  // image (the background video keeps the same camera and terrain framing).
  // The depth ranges use the particle simulation's z coordinate, where a
  // larger number is farther from the camera.
  const ridgeProfiles = {
    volcano: [
      [0,.556],[.09,.548],[.16,.522],[.22,.482],[.252,.456],[.29,.467],
      [.33,.447],[.37,.423],[.42,.376],[.44,.386],[.474,.363],
      [.497,.378],[.52,.382],[.55,.396],[.568,.405],[.61,.445],
      [.66,.485],[.71,.517],[.76,.542],[.82,.545],[.89,.559],
      [.94,.560],[1,.577]
    ],
    middle: [
      [0,.622],[.09,.620],[.18,.607],[.23,.589],[.28,.604],
      [.36,.641],[.42,.629],[.50,.650],[.55,.679],[.63,.686],
      [.72,.687],[.79,.692],[.86,.696],[.94,.699],[1,.697]
    ],
    foreground: [
      [0,.662],[.06,.689],[.10,.697],[.17,.718],[.25,.723],
      [.35,.729],[.45,.741],[.53,.747],[.64,.750],[.73,.751],
      [.81,.751],[.91,.743],[1,.760]
    ]
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const smoothstep = (lo, hi, value) => {
    const t = clamp((value - lo) / (hi - lo), 0, 1);
    return t * t * (3 - 2 * t);
  };

  // Resample once for inexpensive interpolated contour queries each frame.
  const resolution = 256;
  function makeRidge(points) {
    const values = new Float32Array(resolution + 1);
    let segment = 0;
    for (let i = 0; i <= resolution; i++) {
      const x = i / resolution;
      while (segment < points.length - 2 && x > points[segment + 1][0]) segment++;
      const [x0, y0] = points[segment];
      const [x1, y1] = points[segment + 1];
      const t = clamp((x - x0) / (x1 - x0), 0, 1);
      values[i] = y0 + (y1 - y0) * t;
    }
    return values;
  }
  const volcanoRidge = makeRidge(ridgeProfiles.volcano);
  const middleRidge = makeRidge(ridgeProfiles.middle);
  const foregroundRidge = makeRidge(ridgeProfiles.foreground);

  function ridgeHeight(ridge, x) {
    const at = clamp(x, 0, 1) * resolution;
    const i = Math.min(resolution - 1, Math.floor(at));
    return ridge[i] + (ridge[i + 1] - ridge[i]) * (at - i);
  }

  // x, y and radius are normalized to the background image. Particles use
  // gentle partial coverage across a contour rather than a hard cutout;
  // the nearer ridge can obscure an object only while the object is behind it.
  window.volcanoTerrainVisibility = function (x, y, z, radius = 0, originY = .378) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return 1;
    if (x < 0 || x > 1 || y < 0 || y > 1 || z < 1.35) return 1;
    const edge = .004 + clamp(Number.isFinite(radius) ? radius : 0, 0, .14) * .85;
    const lowerVentOffset = clamp((Number.isFinite(originY) ? originY : .378) - .405, 0, .085);
    const volcanoHeight = ridgeHeight(volcanoRidge, x) + lowerVentOffset;
    const middleHeight = ridgeHeight(middleRidge, x);
    const foregroundHeight = ridgeHeight(foregroundRidge, x);
    const mountain = smoothstep(4.8, 6.3, z) * smoothstep(volcanoHeight - edge, volcanoHeight + edge, y);
    const middle = smoothstep(3.35, 4.9, z) * smoothstep(middleHeight - edge, middleHeight + edge, y);
    const foreground = smoothstep(1.55, 3.15, z) * smoothstep(foregroundHeight - edge, foregroundHeight + edge, y);
    return 1 - Math.max(mountain, middle, foreground);
  };
})();
