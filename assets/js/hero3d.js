/* Hero 3D scene: an open laptop on a glowing circuit board inside the hexagon of the HR logo.
   Every colour is read from the page's colour tokens (--brand, --brand-logo, --brand-deep,
   --brand-dark, --white), so the scene always follows the business's own palette.

   main.js imports this module only after the page has painted, and only when WebGL is available,
   the device is not low-powered and the visitor has not asked for reduced motion. The scene pauses
   when the hero is off-screen or the tab is hidden, caps the pixel ratio, and hands back to the
   static picture if the device turns out to be too slow or the WebGL context is lost. */
import {
  AdditiveBlending, AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color,
  DirectionalLight, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PerspectiveCamera, PlaneGeometry, PointLight, Points, PointsMaterial,
  Scene, Shape, SRGBColorSpace, TorusGeometry, WebGLRenderer,
} from '../../vendor/three-0.187.0/three-subset.min.js';

const OPEN_ANGLE = MathUtils.degToRad(104);
const SCREEN_LINES = [
  { text: '$ pemeriksaan --peranti', tone: 'brand' },
  { text: '[OK] Prestasi sistem komputer', tone: 'ok' },
  { text: '[OK] Keadaan storan dan memori', tone: 'ok' },
  { text: '[OK] Status sistem operasi', tone: 'ok' },
  { text: '[OK] Keadaan perkakasan utama', tone: 'ok' },
  { text: '> Anggaran kos dimaklumkan dahulu', tone: 'brand' },
];

export function start(stage, opts = {}) {
  const css = getComputedStyle(document.documentElement);
  const hex = (name, fallback) => (css.getPropertyValue(name).trim() || fallback);
  const pal = {
    brand: hex('--brand', '#FEC20F'),
    logo: hex('--brand-logo', '#FED022'),
    deep: hex('--brand-deep', '#816307'),
    dark: hex('--brand-dark', '#0A0A0A'),
    white: hex('--white', '#FFFFFF'),
  };
  const rgba = (h, a) => {
    const n = parseInt(h.replace('#', ''), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const C = {
    brand: new Color(pal.brand), logo: new Color(pal.logo), deep: new Color(pal.deep),
    dark: new Color(pal.dark), white: new Color(pal.white),
  };
  const shade = (t) => C.dark.clone().lerp(C.white, t); // neutral shades of the brand black

  const stats = (window.__hero3d = { state: 'starting', frames: 0, dpr: 0, avgMs: 0, reason: '' });
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'hero-canvas';

  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas, antialias: true, alpha: true, powerPreference: 'default',
      // A software (CPU) renderer counts as a low-power device: refuse it unless forced.
      failIfMajorPerformanceCaveat: !opts.force,
    });
  } catch (err) {
    stats.state = 'failed';
    stats.reason = 'no-webgl';
    return { ok: false, reason: 'no-webgl', stop() {} };
  }
  const small = Math.min(stage.clientWidth, innerWidth) < 720;
  let dpr = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  stats.dpr = dpr;
  stage.prepend(canvas);

  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };

  /* ---------- Scene ---------- */
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, 0.1, 60);
  const rig = new Group();
  scene.add(rig);

  scene.add(new AmbientLight(C.white, 0.5));
  const key = new DirectionalLight(C.white, 2.4);
  key.position.set(4, 7, 6);
  scene.add(key);
  const rim = new DirectionalLight(C.brand, 2.6);
  rim.position.set(-6, 2.5, -5);
  scene.add(rim);
  const under = new PointLight(C.logo, 10, 0, 2);
  under.position.set(0, -0.2, 2.2);
  scene.add(under);

  // Rounded slab lying flat (XZ plane), extruded upwards.
  const roundedRect = (w, d, r) => {
    const s = new Shape();
    const x = -w / 2;
    const y = -d / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r);
    s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d);
    s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const slabGeometry = (w, d, t, r) => {
    const g = new ExtrudeGeometry(roundedRect(w, d, r), { depth: t, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 6 });
    g.rotateX(-Math.PI / 2);
    return keep(g);
  };

  const bodyMat = keep(new MeshStandardMaterial({ color: shade(0.1), metalness: 0.75, roughness: 0.34 }));
  const deckMat = keep(new MeshStandardMaterial({ color: shade(0.05), metalness: 0.5, roughness: 0.55 }));
  const keyMat = keep(new MeshStandardMaterial({ color: shade(0.02), metalness: 0.2, roughness: 0.7, emissive: C.brand, emissiveIntensity: 0.04 }));

  const laptop = new Group();
  rig.add(laptop);

  const W = 3.4;
  const D = 2.3;
  const base = new Mesh(slabGeometry(W, D, 0.12, 0.13), bodyMat);
  laptop.add(base);
  const deckTop = 0.147;

  const keyGlow = new Mesh(keep(new PlaneGeometry(3.0, 1.1)), keep(new MeshBasicMaterial({ color: C.brand, transparent: true, opacity: 0.6, toneMapped: false })));
  keyGlow.rotation.x = -Math.PI / 2;
  keyGlow.position.set(0, deckTop + 0.002, -0.34);
  laptop.add(keyGlow);

  const cols = 14;
  const rows = 5;
  const pitchX = 0.207;
  const pitchZ = 0.205;
  const keys = new InstancedMesh(keep(new BoxGeometry(0.172, 0.05, 0.168)), keyMat, cols * rows - 5);
  const dummy = new Object3D();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === rows - 1 && c >= 4 && c <= 9) continue; // room for the space bar
      dummy.position.set((c - (cols - 1) / 2) * pitchX, deckTop + 0.03, -0.34 + (r - (rows - 1) / 2) * pitchZ);
      dummy.updateMatrix();
      keys.setMatrixAt(k++, dummy.matrix);
    }
  }
  keys.count = k;
  keys.instanceMatrix.needsUpdate = true;
  laptop.add(keys);
  const space = new Mesh(keep(new BoxGeometry(pitchX * 6 - 0.035, 0.05, 0.168)), keyMat);
  space.position.set(((4 + 9) / 2 - (cols - 1) / 2) * pitchX, deckTop + 0.03, -0.34 + 2 * pitchZ);
  laptop.add(space);

  const padRim = new Mesh(keep(new PlaneGeometry(1.08, 0.62)), keep(new MeshBasicMaterial({ color: C.brand, transparent: true, opacity: 0.35, toneMapped: false })));
  padRim.rotation.x = -Math.PI / 2;
  padRim.position.set(0, deckTop + 0.002, 0.66);
  laptop.add(padRim);
  const pad = new Mesh(keep(new PlaneGeometry(1.04, 0.58)), deckMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, deckTop + 0.004, 0.66);
  laptop.add(pad);

  // Lid, hinged at the back edge of the base; the screen is on its inner face.
  const lidPivot = new Group();
  lidPivot.position.set(0, 0.13, -D / 2 + 0.06);
  laptop.add(lidPivot);
  const lidGeo = slabGeometry(W, 2.2, 0.075, 0.13);
  lidGeo.translate(0, 0, 1.1);
  const lid = new Mesh(lidGeo, bodyMat);
  lidPivot.add(lid);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 768;
  screenCanvas.height = 480;
  const sctx = screenCanvas.getContext('2d');
  const screenTex = keep(new CanvasTexture(screenCanvas));
  screenTex.colorSpace = SRGBColorSpace;
  const screen = new Mesh(keep(new PlaneGeometry(3.12, 1.95)), keep(new MeshBasicMaterial({ map: screenTex, toneMapped: false })));
  screen.rotation.x = Math.PI / 2;
  screen.position.set(0, -0.031, 1.12);
  lidPivot.add(screen);
  const screenLight = new PointLight(C.logo, 0, 0, 2);
  screenLight.position.set(0, -0.9, 1.2);
  lidPivot.add(screenLight);

  // Hexagon rings from the logo (a 6-sided torus, pointy top like the HR mark).
  const ringA = new Mesh(keep(new TorusGeometry(2.95, 0.038, 6, 6)), keep(new MeshBasicMaterial({ color: C.brand, toneMapped: false })));
  const ringB = new Mesh(keep(new TorusGeometry(3.45, 0.014, 6, 6)), keep(new MeshBasicMaterial({ color: C.logo, transparent: true, opacity: 0.45, toneMapped: false })));
  for (const ring of [ringA, ringB]) {
    ring.position.set(0, 1.05, -1.9);
    ring.rotation.z = Math.PI / 6;
    rig.add(ring);
  }

  // Soft glow behind the laptop.
  const glowTex = keep(radialTexture(256, [[0, rgba(pal.logo, 0.55)], [0.35, rgba(pal.brand, 0.18)], [1, rgba(pal.brand, 0)]]));
  const glow = new Mesh(keep(new PlaneGeometry(10, 10)), keep(new MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })));
  glow.position.set(0, 1.0, -2.4);
  rig.add(glow);

  // Circuit board floor with traces, plus light pulses that run along them.
  const floorY = -0.62;
  const traces = makeTraces(30);
  const floorTex = keep(circuitTexture(traces, 1024, 16, pal, rgba));
  const floor = new Mesh(keep(new PlaneGeometry(16, 16)), keep(new MeshBasicMaterial({ map: floorTex, transparent: true, depthWrite: false, toneMapped: false })));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  rig.add(floor);
  const shadowTex = keep(radialTexture(128, [[0, rgba(pal.dark, 0.85)], [0.6, rgba(pal.dark, 0.35)], [1, rgba(pal.dark, 0)]]));
  const shadow = new Mesh(keep(new PlaneGeometry(5.2, 3.8)), keep(new MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, floorY + 0.01, 0);
  rig.add(shadow);

  const dotTex = keep(radialTexture(64, [[0, rgba(pal.white, 1)], [0.25, rgba(pal.logo, 0.9)], [1, rgba(pal.brand, 0)]]));
  const pulseCount = small ? 22 : 36;
  const pulsePos = new Float32Array(pulseCount * 3);
  const pulses = [];
  for (let i = 0; i < pulseCount; i++) pulses.push(newPulse(traces, true));
  const pulseGeo = keep(new BufferGeometry());
  pulseGeo.setAttribute('position', new BufferAttribute(pulsePos, 3));
  const pulsePoints = new Points(pulseGeo, keep(new PointsMaterial({ color: C.logo, size: 0.26, map: dotTex, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false })));
  rig.add(pulsePoints);

  const dustCount = small ? 90 : 180;
  const dustBase = new Float32Array(dustCount * 3);
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustBase[i * 3] = (Math.random() - 0.5) * 12;
    dustBase[i * 3 + 1] = Math.random() * 5 - 0.4;
    dustBase[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
  }
  const dustGeo = keep(new BufferGeometry());
  dustGeo.setAttribute('position', new BufferAttribute(dustPos, 3));
  const dust = new Points(dustGeo, keep(new PointsMaterial({ color: C.brand, size: 0.07, map: dotTex, transparent: true, opacity: 0.7, depthWrite: false, blending: AdditiveBlending, toneMapped: false })));
  rig.add(dust);

  /* ---------- Screen content ---------- */
  const logo = new Image();
  let logoReady = false;
  logo.decoding = 'async';
  logo.onload = () => { logoReady = true; lastChars = -1; };
  if (opts.logoUrl) logo.src = opts.logoUrl;
  const totalChars = SCREEN_LINES.reduce((n, l) => n + l.text.length, 0);
  let lastChars = -1;
  const displayFont = getComputedStyle(document.body).getPropertyValue('--font-display') || 'sans-serif';
  const monoFont = getComputedStyle(document.body).getPropertyValue('--font-mono') || 'monospace';

  function drawScreen(chars, cycle) {
    const w = screenCanvas.width;
    const h = screenCanvas.height;
    const g = sctx;
    g.fillStyle = pal.dark;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = rgba(pal.brand, 0.07);
    g.lineWidth = 1;
    for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); g.stroke(); }
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); }
    // window bar
    g.fillStyle = shadeCss(pal, 0.08);
    g.fillRect(0, 0, w, 40);
    [pal.white, rgba(pal.white, 0.5), pal.brand].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(26 + i * 24, 20, 7, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = rgba(pal.white, 0.65);
    g.font = `500 17px ${monoFont}`;
    g.textAlign = 'right';
    g.fillText('HR TECH SOLUTION', w - 20, 26);
    g.textAlign = 'left';
    // logo and name
    if (logoReady) {
      const lh = 96;
      const lw = (logo.naturalWidth / logo.naturalHeight) * lh;
      g.drawImage(logo, 34, 62, lw, lh);
    }
    g.fillStyle = pal.white;
    g.font = `700 46px ${displayFont}`;
    g.fillText('HAKIM RASPBERRY', 136, 108);
    g.fillStyle = pal.brand;
    g.font = `700 27px ${displayFont}`;
    g.fillText('TECH  SOLUTION', 138, 144);
    // terminal lines, typed out
    g.font = `500 22px ${monoFont}`;
    let left = chars;
    let y = 210;
    for (const line of SCREEN_LINES) {
      if (left <= 0) break;
      const shown = line.text.slice(0, left);
      left -= line.text.length;
      g.fillStyle = line.tone === 'brand' ? pal.brand : rgba(pal.white, 0.92);
      if (line.tone === 'ok' && shown.startsWith('[OK]')) {
        g.fillStyle = pal.brand;
        g.fillText('[OK]', 36, y);
        g.fillStyle = rgba(pal.white, 0.92);
        g.fillText(shown.slice(4), 36 + g.measureText('[OK]').width, y);
      } else {
        g.fillText(shown, 36, y);
      }
      if (left < 0 || (left === 0 && chars < totalChars)) {
        const cx = 36 + g.measureText(shown).width + 4;
        if (Math.floor(cycle * 2.5) % 2 === 0) { g.fillStyle = pal.brand; g.fillRect(cx, y - 18, 12, 22); }
      }
      y += 38;
    }
    // progress bar
    const p = chars / totalChars;
    g.fillStyle = rgba(pal.white, 0.1);
    g.fillRect(36, h - 34, w - 72, 10);
    g.fillStyle = pal.brand;
    g.fillRect(36, h - 34, (w - 72) * p, 10);
    screenTex.needsUpdate = true;
  }

  /* ---------- Interaction ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    pointer.tx = MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1.4, 1.4);
    pointer.ty = MathUtils.clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1.4, 1.4);
  };
  addEventListener('pointermove', onPointer, { passive: true });

  function resize() {
    const w = Math.max(1, stage.clientWidth);
    const h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fit = camera.aspect < 1 ? 1 / camera.aspect : 1; // keep the laptop in frame on tall stages
    camera.position.set(0, 2.15, 9.4 * Math.min(fit, 1.6));
    camera.lookAt(0, 0.55, 0);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  /* ---------- Loop ---------- */
  let raf = 0;
  let last = 0;
  let clock = 0;
  let visible = true;
  let stopped = false;
  let slowChecks = 0;
  const samples = [];

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = last ? now - last : 16.7;
    last = now;
    const dt = Math.min(ms / 1000, 0.05);
    clock += dt;
    const t = clock;

    const scrollK = MathUtils.clamp(opts.scrollProgress ? opts.scrollProgress() : 0, 0, 1);
    const open = easeOutCubic(MathUtils.clamp((t - 0.25) / 1.9, 0, 1));
    lidPivot.rotation.x = -open * (OPEN_ANGLE - scrollK * 0.55);
    screenLight.intensity = open * 6;

    const ease = 1 - Math.exp(-dt * 3.5);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    rig.rotation.y = -0.5 + Math.sin(t * 0.22) * 0.16 + pointer.x * 0.32 + scrollK * 0.5;
    rig.rotation.x = pointer.y * 0.1 + scrollK * 0.22;
    rig.position.y = scrollK * 0.9;
    laptop.position.y = 0.22 + Math.sin(t * 1.15) * 0.07;
    laptop.rotation.z = Math.sin(t * 0.7) * 0.015;
    ringA.rotation.z = Math.PI / 6 + t * 0.12;
    ringB.rotation.z = Math.PI / 6 - t * 0.075;
    ringA.rotation.x = Math.sin(t * 0.35) * 0.08;
    glow.material.opacity = 0.85 + Math.sin(t * 1.6) * 0.15;

    for (let i = 0; i < pulseCount; i++) {
      const p = pulses[i];
      p.d += p.speed * dt;
      if (p.d >= p.trace.length) pulses[i] = newPulse(traces, false);
      pointOnTrace(pulses[i], pulsePos, i * 3, floorY + 0.03);
    }
    pulseGeo.attributes.position.needsUpdate = true;

    for (let i = 0; i < dustCount; i++) {
      const j = i * 3;
      dustPos[j] = dustBase[j] + Math.sin(t * 0.3 + i) * 0.25;
      dustPos[j + 1] = ((dustBase[j + 1] + t * 0.12 + 0.4) % 5.4) - 0.4;
      dustPos[j + 2] = dustBase[j + 2];
    }
    dustGeo.attributes.position.needsUpdate = true;

    // Screen: type the check list, hold it, then start again.
    if (open > 0.6) {
      const cycleLen = 9;
      const ct = (t - 1.4) % cycleLen;
      const chars = ct < 0 ? 0 : Math.min(totalChars, Math.floor(ct * 34));
      const blink = Math.floor(t * 2.5);
      const keyState = chars * 2 + (blink % 2);
      if (keyState !== lastChars) { lastChars = keyState; drawScreen(chars, t); }
    } else if (lastChars !== -2) {
      lastChars = -2;
      drawScreen(0, 0);
    }

    renderer.render(scene, camera);
    stats.frames++;
    if (stats.frames === 1) {
      stage.classList.add('is-3d');
      stage.dataset.state = 'running';
      stats.state = 'running';
    }

    // Watchdog: if the device cannot keep up, lower the resolution once, then fall back.
    if (stats.frames > 20 && !opts.force) {
      samples.push(ms);
      if (samples.length === 60) {
        const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
        stats.avgMs = Math.round(avg * 10) / 10;
        samples.length = 0;
        if (avg > 45) {
          slowChecks++;
          if (slowChecks === 1 && dpr > 1) {
            dpr = 1;
            renderer.setPixelRatio(1);
            stats.dpr = 1;
            resize();
          } else {
            fail('slow');
          }
        }
      }
    } else if (stats.frames > 20) {
      samples.push(ms);
      if (samples.length === 60) { stats.avgMs = Math.round((samples.reduce((a, b) => a + b, 0) / 60) * 10) / 10; samples.length = 0; }
    }
  }

  function sync() {
    const run = visible && !document.hidden && !stopped;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); stats.state = stats.frames ? 'running' : stats.state; }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; if (!stopped) stats.state = 'paused'; }
    if (!stopped) stage.dataset.state = run ? 'running' : 'paused';
  }
  const io = new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: 0 });
  io.observe(stage);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context-lost'); });

  function teardown() {
    stopped = true;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    io.disconnect();
    ro.disconnect();
    removeEventListener('pointermove', onPointer);
    document.removeEventListener('visibilitychange', sync);
    disposables.forEach((d) => d.dispose && d.dispose());
    keys.dispose();
    renderer.dispose();
    stage.classList.remove('is-3d');
    setTimeout(() => canvas.remove(), 1300);
  }
  function fail(reason) {
    if (stopped) return;
    stats.state = 'fallback';
    stats.reason = reason;
    stage.dataset.state = 'fallback';
    teardown();
    if (opts.onFallback) opts.onFallback(reason);
  }

  sync();
  return {
    ok: true,
    stop(reason = 'stopped') { if (!stopped) { stats.state = 'stopped'; stats.reason = reason; stage.dataset.state = 'static'; teardown(); } },
  };
}

/* ---------- Helpers ---------- */
function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }

function shadeCss(pal, t) {
  const a = parseInt(pal.dark.slice(1), 16);
  const b = parseInt(pal.white.slice(1), 16);
  const mix = (sh) => Math.round(((a >> sh) & 255) + ((((b >> sh) & 255) - ((a >> sh) & 255)) * t));
  return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
}

function radialTexture(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

// Printed-circuit style traces running outwards from the laptop: straight, a 45-degree bend, straight.
function makeTraces(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
    const r0 = 2.3 + Math.random() * 0.5;
    let x = Math.cos(a) * r0 * 1.25;
    let z = Math.sin(a) * r0;
    const pts = [[x, z]];
    const horizontal = Math.abs(Math.cos(a) * 1.25) > Math.abs(Math.sin(a));
    const sx = Math.sign(Math.cos(a)) || 1;
    const sz = Math.sign(Math.sin(a)) || 1;
    const l1 = 0.4 + Math.random() * 1.4;
    if (horizontal) x += sx * l1; else z += sz * l1;
    pts.push([x, z]);
    const l2 = 0.3 + Math.random() * 0.9;
    x += sx * l2;
    z += sz * l2;
    pts.push([x, z]);
    const l3 = 1.5 + Math.random() * 3;
    if (horizontal) x += sx * l3; else z += sz * l3;
    pts.push([x, z]);
    let length = 0;
    const seg = [0];
    for (let j = 1; j < pts.length; j++) {
      length += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]);
      seg.push(length);
    }
    out.push({ pts, seg, length });
  }
  return out;
}

function circuitTexture(traces, size, extent, pal, rgba) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const px = (v) => (v / extent + 0.5) * size;
  g.strokeStyle = rgba(pal.brand, 0.07);
  g.lineWidth = 1;
  for (let v = -extent / 2; v <= extent / 2; v += 0.5) {
    g.beginPath(); g.moveTo(px(v), 0); g.lineTo(px(v), size); g.stroke();
    g.beginPath(); g.moveTo(0, px(v)); g.lineTo(size, px(v)); g.stroke();
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const t of traces) {
    g.strokeStyle = rgba(pal.brand, 0.42);
    g.lineWidth = 3;
    g.beginPath();
    t.pts.forEach(([x, z], i) => (i ? g.lineTo(px(x), px(z)) : g.moveTo(px(x), px(z))));
    g.stroke();
    for (const [x, z] of [t.pts[0], t.pts[t.pts.length - 1]]) {
      g.fillStyle = pal.dark;
      g.strokeStyle = rgba(pal.logo, 0.8);
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(px(x), px(z), 6, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  // fade towards the edges so the board melts into the page background
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.5);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function newPulse(traces, scatter) {
  const trace = traces[Math.floor(Math.random() * traces.length)];
  return { trace, d: scatter ? Math.random() * trace.length : 0, speed: 1.1 + Math.random() * 1.6 };
}

function pointOnTrace(p, arr, o, y) {
  const { pts, seg } = p.trace;
  let j = 1;
  while (j < seg.length - 1 && seg[j] < p.d) j++;
  const k = (p.d - seg[j - 1]) / (seg[j] - seg[j - 1] || 1);
  arr[o] = pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * k;
  arr[o + 1] = y;
  arr[o + 2] = pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * k;
}
