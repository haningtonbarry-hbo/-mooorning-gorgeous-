// FX: a tiny dependency-free WebGL particle engine.
// - drifting golden dust in real 3D with pointer parallax (always on)
// - FX.heart(): the dust swirls together into a rotating, beating 3D heart
// - FX.burst(): the heart detonates into light, then calms back into dust
window.FX = (() => {
  const cv = document.getElementById('fx');
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  const stub = { ok: false, heart: () => Promise.resolve(), burst: () => Promise.resolve(), dim: () => Promise.resolve() };
  if (!gl) return stub;

  const S = { morph: 0, burst: 0, alpha: 0, beat: 0 };
  const tween = (k, to, ms, ease = u => u * u * (3 - 2 * u)) => new Promise(res => {
    const from = S[k], t0 = performance.now();
    (function f(n) {
      const u = Math.min(1, (n - t0) / ms);
      S[k] = from + (to - from) * ease(u);
      u < 1 ? requestAnimationFrame(f) : res();
    })(t0);
  });

  /* ---- particle data ---- */
  const N = innerWidth < 600 ? 9000 : 14000, STRIDE = 13;
  const data = new Float32Array(N * STRIDE);
  const R = (a = 0, b = 1) => a + Math.random() * (b - a);
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
  const GOLD = [1, .82, .5], PALE = [1, .94, .82], ROSE = [1, .5, .68], DEEP = [.95, .18, .38];
  for (let i = 0; i < N; i++) {
    // volume heart
    const t = R(0, Math.PI * 2);
    let hx = 16 * Math.pow(Math.sin(t), 3);
    let hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    const r = Math.random() < .72 ? R(.86, 1) : Math.sqrt(R(0, 1));
    hx = hx / 16 * 1.35 * r; hy = hy / 16 * 1.35 * r + .02;
    const hz = (R() + R() - 1) * .62 * Math.sqrt(Math.max(0, 1 - r * r * .55));
    const roll = Math.random();
    const dc = roll < .7 ? GOLD : roll < .85 ? PALE : ROSE;
    const hc = mix(mix(DEEP, ROSE, R()), GOLD, Math.random() < .18 ? R(.4, 1) : 0);
    data.set([R(-1, 1), R(-1, 1), R(-1, 1), hx, hy, hz, ...dc, ...hc, Math.random()], i * STRIDE);
  }

  const VS = `
  attribute vec3 aD, aH, aC, aHC; attribute float aS;
  uniform mat3 uR; uniform vec2 uVis;
  uniform float uT, uAsp, uF, uPs, uMorph, uBurst, uAlpha, uBeat;
  varying vec3 vC; varying float vA;
  void main(){
    float s = aS;
    vec3 d = vec3(aD.x*uVis.x, aD.y*uVis.y, aD.z*2.6);
    d.x += sin(uT*.25 + s*40.)*.28; d.z += cos(uT*.21 + s*31.)*.3;
    d.y = mod(d.y + uVis.y + uT*(.05 + .11*s), 2.*uVis.y) - uVis.y;
    float m = smoothstep(0., 1., clamp(uMorph*1.7 - s*.7, 0., 1.));
    float a = sin(uT*.7)*.8, ca = cos(a), sa = sin(a);
    vec3 h = aH*(1. + .075*uBeat);
    h = vec3(ca*h.x + sa*h.z, h.y, -sa*h.x + ca*h.z); h.y += .35;
    vec3 p = mix(d, h, m);
    float sw = (1.-m)*m*7.*(s-.5), cs = cos(sw), sn = sin(sw);
    p.xz = vec2(cs*p.x - sn*p.z, sn*p.x + cs*p.z);
    p += normalize(h + vec3(.001)) * uBurst * (2.2 + 4.5*s);
    vec3 q = uR * p;
    float w = 6.5 - q.z;
    gl_Position = vec4(q.x*uF/uAsp, q.y*uF, 0., w);
    gl_PointSize = uPs * (.45 + 1.15*s) * 6.5 / w * mix(.55, 1.6, m);
    vC = mix(aC, aHC*1.5, m);
    vA = uAlpha * mix(.5, .95, m) * (1. - uBurst) * (.65 + .35*sin(uT*2.1 + s*50.));
  }`;
  const FS = `precision mediump float; varying vec3 vC; varying float vA;
  void main(){ float d = length(gl_PointCoord - .5)*2.; float a = smoothstep(1., 0., d); a = a*a*(1.+a);
    gl_FragColor = vec4(vC*a*vA, a*vA); }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
  } catch (e) { console.error(e); return stub; }
  gl.useProgram(prog);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  [['aD', 3, 0], ['aH', 3, 3], ['aC', 3, 6], ['aHC', 3, 9], ['aS', 1, 12]].forEach(([n, sz, off]) => {
    const l = gl.getAttribLocation(prog, n);
    gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, STRIDE * 4, off * 4);
  });
  const U = {}; ['uR', 'uVis', 'uT', 'uAsp', 'uF', 'uPs', 'uMorph', 'uBurst', 'uAlpha', 'uBeat'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);

  let W, H, DPR;
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR;
    gl.viewport(0, 0, cv.width, cv.height);
  }
  addEventListener('resize', resize); resize();

  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { ptr.tx = e.clientX / W * 2 - 1; ptr.ty = e.clientY / H * 2 - 1; });

  let t = 0, last = performance.now();
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    ptr.x += (ptr.tx - ptr.x) * .04; ptr.y += (ptr.ty - ptr.y) * .04;
    if (S.morph > .95 && S.burst === 0) { const ph = (t % 1.15) / 1.15; S.beat = Math.exp(-ph * 9) + .55 * Math.exp(-Math.abs(ph - .26) * 16); }
    else S.beat *= .9;
    const ay = Math.sin(t * .2) * .08 + ptr.x * .32, ax = Math.sin(t * .15 + 1) * .04 + ptr.y * .18;
    const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    const asp = cv.width / cv.height, F = Math.min(2.75, 3.25 * asp);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniformMatrix3fv(U.uR, false, [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
    gl.uniform2f(U.uVis, asp * 6.5 / F * 1.15, 6.5 / F * 1.15);
    gl.uniform1f(U.uT, t); gl.uniform1f(U.uAsp, asp); gl.uniform1f(U.uF, F);
    gl.uniform1f(U.uPs, Math.max(2.4, cv.height / 900 * 4.2));
    gl.uniform1f(U.uMorph, S.morph); gl.uniform1f(U.uBurst, S.burst);
    gl.uniform1f(U.uAlpha, S.alpha); gl.uniform1f(U.uBeat, S.beat);
    gl.drawArrays(gl.POINTS, 0, N);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  tween('alpha', .75, 2600);   // dust fades in

  return {
    ok: true,
    heart: (ms = 3200) => { tween('alpha', 1, 1200); return tween('morph', 1, ms, u => 1 - Math.pow(1 - u, 2.2)); },
    burst: async () => {
      await tween('burst', 1, 1300, u => 1 - Math.pow(1 - u, 3));
      S.morph = 0; S.burst = 0; S.alpha = 0;
      await tween('alpha', .45, 3000);
    },
    dim: (v, ms) => tween('alpha', v, ms),
  };
})();
