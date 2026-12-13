import * as THREE from 'three';
import { createRenderer } from '../core/renderer.js';
import { archPoints } from '../core/arch.js';
import { loadStudio, metalMaterial } from '../jewels/materials.js';
import { buildNecklace, poseNecklace, CATEGORIES } from '../jewels/necklace.js';
import { ERAS } from './eras.js';

const clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = x => { x = clamp01(x); return x * x * (3 - 2 * x); };
const easeIO = x => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const range = (p, a, b) => clamp01((p - a) / (b - a));

/* ---------------- lineage timeline map ---------------- */
export const TL = {
  introEnd: 0.035,
  erasStart: 0.035, erasEnd: 0.58,
  liftStart: 0.58, liftEnd: 0.63,
  explodeStart: 0.635, explodeEnd: 0.69,
  trayStart: 0.69, trayEnd: 0.735,
  focusStart: 0.745, focusEnd: 0.895,
  assembleStart: 0.9, assembleEnd: 0.95,
  finalStart: 0.955,
};
export function lineageState(p) {
  const n = ERAS.length;
  const ep = range(p, TL.erasStart, TL.erasEnd) * n; // 0..n
  const idx = Math.min(n - 1, Math.floor(ep));
  const local = ep - idx;
  const focusP = range(p, TL.focusStart, TL.focusEnd) * CATEGORIES.length;
  const focusIdx = p >= TL.focusStart && p < TL.focusEnd + 0.004 ? Math.min(CATEGORIES.length - 1, Math.floor(focusP)) : -1;
  return {
    intro: 1 - range(p, 0.0, TL.introEnd + 0.008),
    eraIdx: idx, eraLocal: local, eraShow: local > 0.81 && idx < n - 1 ? idx + 1 : idx, inEras: p >= TL.erasStart - 0.01 && p < TL.liftStart + 0.01,
    eraTotal: range(p, TL.erasStart, TL.erasEnd),
    lift: range(p, TL.liftStart, TL.liftEnd),
    explode: range(p, TL.explodeStart, TL.explodeEnd) * (1 - range(p, TL.assembleStart, TL.assembleEnd)),
    tray: range(p, TL.trayStart, TL.trayEnd) * (1 - range(p, TL.assembleStart, TL.assembleStart + 0.03)),
    focusIdx, focusLocal: focusP - Math.floor(focusP),
    focusAmt: smooth(range(p, TL.focusStart - 0.008, TL.focusStart + 0.01)) * (1 - smooth(range(p, TL.focusEnd - 0.004, TL.focusEnd + 0.01))),
    bdIntro: range(p, TL.liftEnd - 0.01, TL.explodeStart + 0.015) * (1 - range(p, TL.trayStart, TL.trayStart + 0.02)),
    assemble: range(p, TL.assembleStart, TL.assembleStart + 0.015) * (1 - range(p, TL.assembleEnd, TL.assembleEnd + 0.01)),
    final: range(p, TL.finalStart, TL.finalStart + 0.03),
  };
}

export async function createWorld(canvas) {
  const R = createRenderer(canvas, { bloom: 0.32, threshold: 1.25, radius: 0.4, exposure: 1.0 });
  const { renderer } = R;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050b1a);
  scene.fog = new THREE.Fog(0x050b1a, 14, 34);

  const studio = await loadStudio();
  const pm = new THREE.PMREMGenerator(renderer);
  const envRT = pm.fromEquirectangular(studio);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.05, 120);
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); });

  /* ---------------- necklace ---------------- */
  const nk = buildNecklace();
  const holder = new THREE.Group(); // positioned by timeline
  const spinner = new THREE.Group(); // mouse / spin
  holder.add(spinner); spinner.add(nk.group);
  scene.add(holder);
  const ANCHOR = new THREE.Vector3(0, 0.55, 0); // the point that sits on the wearer's neck
  nk.group.position.copy(ANCHOR).multiplyScalar(-1);
  const NECK_W = 4.0;

  /* ---------------- hero stage ---------------- */
  const HERO = new THREE.Vector3(-40, 0, 0);
  {
    const g = new THREE.PlaneGeometry(40, 24);
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; void main(){ vec2 c=(vUv-vec2(0.56,0.52))*vec2(1.6,1.0); float d=length(c);
        vec3 col = mix(vec3(0.045,0.075,0.17), vec3(0.008,0.016,0.04), smoothstep(0.0,0.75,d));
        gl_FragColor=vec4(col,1.0); }`,
      fog: false,
    });
    const back = new THREE.Mesh(g, m); back.position.copy(HERO).add(new THREE.Vector3(0, 0, -7)); scene.add(back);
  }
  // gold dust motes around the hero
  const motes = (() => {
    const n = 260, p = new Float32Array(n * 3), seeds = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = HERO.x + (Math.random() - 0.5) * 16; p[i * 3 + 1] = (Math.random() - 0.5) * 9; p[i * 3 + 2] = (Math.random() - 0.5) * 8; seeds[i] = Math.random() * 100; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.3, 'rgba(255,220,150,.35)'); gr.addColorStop(1, 'rgba(255,220,150,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const m = new THREE.PointsMaterial({ size: 0.06, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xe6c27a, opacity: 0.7 });
    const pts = new THREE.Points(g, m); scene.add(pts);
    return { pts, seeds, base: p.slice() };
  })();
  const heroKey = new THREE.SpotLight(0xfff0d8, 30, 30, 0.5, 0.8, 1.2); heroKey.position.copy(HERO).add(new THREE.Vector3(3, 6, 6)); heroKey.target.position.copy(HERO); scene.add(heroKey, heroKey.target);

  /* ---------------- the Hall of Ages ---------------- */
  const SPACING = 9.5, PY = 2.55;
  const texL = new THREE.TextureLoader();
  const hall = new THREE.Group(); scene.add(hall);
  const gilt = metalMaterial('gold18'); gilt.transparent = false; gilt.roughness = 0.42; gilt.color.multiplyScalar(0.8); gilt.envMapIntensity = 0.45;
  const giltDark = gilt.clone(); giltDark.roughness = 0.5; giltDark.color.multiplyScalar(0.6);
  // wall: navy damask
  const damask = (() => {
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
    x.fillStyle = '#0c1734'; x.fillRect(0, 0, s, s);
    x.strokeStyle = 'rgba(120,150,220,0.10)'; x.fillStyle = 'rgba(120,150,220,0.06)'; x.lineWidth = 2;
    const motif = (cx, cy, k) => {
      x.save(); x.translate(cx, cy); x.scale(k, k);
      x.beginPath(); x.moveTo(0, -90); x.bezierCurveTo(40, -60, 50, -20, 0, 30); x.bezierCurveTo(-50, -20, -40, -60, 0, -90); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(0, 30); x.bezierCurveTo(60, 40, 70, 90, 20, 110); x.moveTo(0, 30); x.bezierCurveTo(-60, 40, -70, 90, -20, 110); x.stroke();
      x.beginPath(); x.arc(0, -30, 12, 0, Math.PI * 2); x.stroke();
      x.restore();
    };
    motif(128, 150, 1); motif(384, 150, 1); motif(0, 406, 1); motif(256, 406, 1); motif(512, 406, 1);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(36, 4); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  })();
  const wallW = SPACING * ERAS.length + 30;
  const wallX = (SPACING * (ERAS.length - 1)) / 2;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(wallW, 9), new THREE.MeshStandardMaterial({ map: damask, roughness: 0.85, color: 0xb8c4e8 }));
  wall.position.set(wallX, 4.5, 0); hall.add(wall);
  const wains = new THREE.Mesh(new THREE.BoxGeometry(wallW, 1.05, 0.08), new THREE.MeshStandardMaterial({ color: 0x0a1229, roughness: 0.5 }));
  wains.position.set(wallX, 0.52, 0.04); hall.add(wains);
  for (const [y, h, d] of [[1.06, 0.06, 0.12], [0.1, 0.12, 0.1], [6.7, 0.14, 0.2], [6.9, 0.06, 0.26]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wallW, h, d), gilt); m.position.set(wallX, y, d / 2); hall.add(m);
  }
  // floor: polished dark marble
  const floorTex = (n, srgb) => { const t = texL.load(`/tex/marble_01_${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 3); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(wallW, 16), new THREE.MeshStandardMaterial({ map: floorTex('diff', true), normalMap: floorTex('nor'), color: 0x2a3555, roughness: 0.12, metalness: 0.0, envMapIntensity: 0.6 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(wallX, 0, 7.5); hall.add(floor);
  // ceiling darkness + soft ambient
  hall.add(new THREE.HemisphereLight(0x1a2a55, 0x0a0805, 0.35));

  const paintings = ERAS.map((e, i) => {
    const H = e.neck[2] < 0.13 ? 3.7 : 3.3;
    const W = H * e.aspect;
    const x = i * SPACING;
    const tex = texL.load(`/img/portraits/${e.img}.jpg`); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const canvasM = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, envMapIntensity: 0.15 }));
    canvasM.position.set(x, PY, 0.12); hall.add(canvasM);
    // gilt frame
    const fw = 0.32;
    const s = new THREE.Shape(); s.moveTo(-W / 2 - fw, -H / 2 - fw); s.lineTo(W / 2 + fw, -H / 2 - fw); s.lineTo(W / 2 + fw, H / 2 + fw); s.lineTo(-W / 2 - fw, H / 2 + fw); s.closePath();
    const hole = new THREE.Path(); hole.moveTo(-W / 2, -H / 2); hole.lineTo(-W / 2, H / 2); hole.lineTo(W / 2, H / 2); hole.lineTo(W / 2, -H / 2); hole.closePath(); s.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.09, bevelSegments: 4, curveSegments: 1 });
    const frame = new THREE.Mesh(fg, gilt); frame.position.set(x, PY, 0.06); hall.add(frame);
    const s2 = new THREE.Shape(); s2.moveTo(-W / 2 - 0.05, -H / 2 - 0.05); s2.lineTo(W / 2 + 0.05, -H / 2 - 0.05); s2.lineTo(W / 2 + 0.05, H / 2 + 0.05); s2.lineTo(-W / 2 - 0.05, H / 2 + 0.05); s2.closePath();
    s2.holes.push(hole);
    const lip = new THREE.Mesh(new THREE.ExtrudeGeometry(s2, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }), giltDark); lip.position.set(x, PY, 0.16); hall.add(lip);
    // cusped arch niche in gold leaf behind the frame
    const aw = W + 2.0;
    const outer = archPoints({ w: aw, spring: H + 0.9, rise: aw * 0.55, lobes: 9, depth: 0.16, samples: 300 });
    const inner = archPoints({ w: aw - 0.16, spring: H + 0.9, rise: aw * 0.55 - 0.08, lobes: 9, depth: 0.16, samples: 300 });
    const as = new THREE.Shape(); outer.forEach(([px, py], k) => (k ? as.lineTo(px, py) : as.moveTo(px, py)));
    const ah = new THREE.Path(); inner.slice().reverse().forEach(([px, py], k) => (k ? ah.lineTo(px, py) : ah.moveTo(px, py))); as.holes.push(ah);
    const arch = new THREE.Mesh(new THREE.ExtrudeGeometry(as, { depth: 0.03, bevelEnabled: false, curveSegments: 1 }), giltDark);
    arch.position.set(x, 1.1, 0.01); hall.add(arch);
    const niche = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(inner.map(([a, b]) => new THREE.Vector2(a, b)))), new THREE.MeshStandardMaterial({ color: 0x08102a, roughness: 0.9 }));
    niche.position.set(x, 1.1, 0.005); hall.add(niche);
    // brass plaque
    const pc = document.createElement('canvas'); pc.width = 512; pc.height = 128; const px = pc.getContext('2d');
    const gr = px.createLinearGradient(0, 0, 512, 128); gr.addColorStop(0, '#b8914a'); gr.addColorStop(0.5, '#e2c486'); gr.addColorStop(1, '#8f6b2c');
    px.fillStyle = gr; px.fillRect(0, 0, 512, 128);
    px.strokeStyle = 'rgba(60,40,10,.6)'; px.lineWidth = 3; px.strokeRect(8, 8, 496, 112);
    px.fillStyle = '#2b1e08'; px.textAlign = 'center'; px.font = '600 40px Cinzel, serif'; px.fillText(e.ruler.toUpperCase(), 256, 62);
    px.font = 'italic 30px "Cormorant Garamond", serif'; px.fillText(`${e.place} · ${e.year}`, 256, 100);
    const pt = new THREE.CanvasTexture(pc); pt.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.275, 0.03), [gilt, gilt, gilt, gilt, new THREE.MeshStandardMaterial({ map: pt, metalness: 0.6, roughness: 0.35 }), gilt]);
    plaque.position.set(x, PY - H / 2 - 0.65, 0.05); hall.add(plaque);
    // picture light
    const sp = new THREE.SpotLight(0xffe2b0, 0, 14, 0.42, 0.65, 1.3);
    sp.position.set(x, 6.4, 3.4); sp.target.position.set(x, PY - 0.2, 0); hall.add(sp, sp.target);
    // neck point in world space
    const neck = new THREE.Vector3(x + (e.neck[0] - 0.5) * W, PY + (0.5 - e.neck[1]) * H, 0.2);
    const scale = (e.neck[2] * W) / NECK_W;
    return { x, W, H, neck, scale, sp, canvasM };
  });

  // breakdown stage, in front of the last portrait
  const last = paintings[paintings.length - 1];
  const STAGE = new THREE.Vector3(last.x, 2.45, 2.6);
  const STAGE_SCALE = 0.58;
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0x050b1a, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  veil.position.set(last.x, 3, 1.2); scene.add(veil);
  const stageKey = new THREE.SpotLight(0xfff4e0, 0, 20, 0.6, 0.7, 1.2); stageKey.position.set(last.x + 2, 7, 8); stageKey.target.position.copy(STAGE); scene.add(stageKey, stageKey.target);

  /* ---------------- interaction ---------------- */
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  let pointerClient = { x: -1, y: -1 };
  const onPtr = (e) => { mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); pointerClient = { x: e.clientX, y: e.clientY }; };
  window.addEventListener('pointermove', onPtr);
  window.addEventListener('pointerdown', onPtr); // a tap names a stone on touch screens
  const ray = new THREE.Raycaster();
  let hovered = null;

  /* ---------------- state from scroll ---------------- */
  const S = { mode: 'hero', hero: 0, lin: 0, active: true, spin: 0 };
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
  const labelsEl = document.getElementById('bd-labels');
  const labelEls = CATEGORIES.map(c => { const d = document.createElement('div'); d.className = 'bd-label'; d.textContent = c.title.replace('The ', ''); labelsEl.appendChild(d); return d; });
  const catAnchor = CATEGORIES.map(c => {
    const list = nk.parts.filter(p => p.userData.cat === c.id);
    const v = new THREE.Vector3(); let minX = Infinity;
    list.forEach(p => { v.add(p.userData.tray.p); minX = Math.min(minX, p.userData.tray.p.x); });
    v.divideScalar(list.length);
    return { center: v, left: new THREE.Vector3(minX - 0.2, v.y, v.z) };
  });

  const clock = new THREE.Clock();
  let lastT = 0;
  const out = { lin: null, hoverName: null };

  function frame() {
    requestAnimationFrame(frame);
    const t = clock.getElapsedTime();
    const dt = Math.min(0.05, t - lastT); lastT = t;
    if (!S.active) return;
    mouseS.lerp(mouse, 0.05);
    if (S.mode === 'salon' && S.salon) {
      S.salon.update(t, mouseS);
      R.render(S.salon.scene, S.salon.camera, t);
      S.salon.afterRender();
      return;
    }
    const narrow = camera.aspect < 0.9;
    let pose = { e: 0, t: 0, focus: null, fAmt: 0, time: t };

    // gem sparkle: let light wander with time and the cursor
    const envR = t * 0.12 + mouseS.x * 1.4;
    for (const k of ['diamond', 'ruby', 'emerald']) nk.mats[k].uniforms.envRot.value = envR;

    if (S.mode === 'hero') {
      const h = S.hero; // 0..1 scroll through hero
      holder.position.copy(HERO).add(tmpV.set(narrow ? 0 : 1.7, (narrow ? 2.3 : -0.15) + h * 1.2, 0));
      holder.scale.setScalar(narrow ? 0.5 : 0.86);
      spinner.rotation.set(-mouseS.y * 0.22 + 0.05, Math.sin(t * 0.25) * 0.25 + mouseS.x * 0.45, 0);
      camPos.copy(HERO).add(tmpV.set(0, 0.2 + h * 0.6, narrow ? 12 : 9.5 - h * 1.5));
      camLook.copy(HERO).add(tmpV.set(0, 0.2 + h * 0.4, 0));
      camera.position.lerp(camPos, 0.12); camera.lookAt(camLook);
      // drifting motes
      const pos = motes.pts.geometry.attributes.position;
      for (let i = 0; i < motes.seeds.length; i++) {
        const s = motes.seeds[i];
        pos.setXYZ(i, motes.base[i * 3] + Math.sin(t * 0.13 + s) * 0.6, motes.base[i * 3 + 1] + Math.sin(t * 0.09 + s * 2) * 0.5, motes.base[i * 3 + 2] + Math.cos(t * 0.11 + s) * 0.4);
      }
      pos.needsUpdate = true;
      paintings.forEach(p => (p.sp.intensity = 0));
    } else {
      const L = lineageState(S.lin);
      out.lin = L;
      // picture lights: the current portrait is lit brighter
      paintings.forEach((p, i) => {
        const d = Math.abs(i - (L.eraIdx + smooth((L.eraLocal - 0.62) / 0.38)));
        p.sp.intensity = (6 + 16 * Math.max(0, 1 - d)) * (1 - L.lift);
        p.canvasM.material.color.setScalar(1 - 0.92 * smooth(L.lift));
      });
      // camera & necklace through the eras
      const n = paintings.length;
      const i0 = L.eraIdx, i1 = Math.min(n - 1, i0 + 1);
      const k = i0 === n - 1 ? 0 : easeIO((L.eraLocal - 0.62) / 0.38); // hold, then travel
      const A = paintings[i0], B = paintings[i1];
      const camDist = narrow ? 10.5 : 8.6;
      const camX = THREE.MathUtils.lerp(A.x, B.x, k);
      const introPull = L.intro; // wide establishing shot
      const side = narrow ? 0 : -1.25;
      camPos.set(camX + side * (1 - introPull) - introPull * 3.2, 2.5 + introPull * 0.5, camDist + introPull * 4.5);
      camLook.set(camX + side * (1 - introPull) - introPull * 2.2, 2.45 - (narrow ? 1.05 * (1 - introPull) : 0), 0);
      // necklace worn at the neck
      const np = tmpV.copy(A.neck).lerp(B.neck, k);
      np.z += Math.sin(Math.PI * k) * 1.4; // lifted between courts
      let sc = THREE.MathUtils.lerp(A.scale, B.scale, k) * (1 + Math.sin(Math.PI * k) * 0.6);
      let spinY = Math.sin(Math.PI * k) * Math.PI * 2 * (k > 0 ? 1 : 0);
      spinner.rotation.set(0, spinY * 0.5 + Math.sin(t * 0.6) * 0.03, 0);
      holder.position.copy(np);
      // lift off the last wearer, onto the stage
      if (L.lift > 0) {
        const lk = easeIO(L.lift);
        holder.position.lerp(STAGE, lk);
        holder.position.z += Math.sin(Math.PI * lk) * 0.6;
        sc = THREE.MathUtils.lerp(last.scale, STAGE_SCALE, lk);
        spinner.rotation.set(0, lk * Math.PI * 2, 0);
        camPos.lerp(tmpV2.set(STAGE.x - (narrow ? 0 : 0.0), STAGE.y + 0.1, STAGE.z + (narrow ? 8.6 : 5.6)), lk);
        camLook.lerp(STAGE, lk);
      }
      holder.scale.setScalar(sc);
      veil.material.opacity = smooth(L.lift) * 0.97;
      veil.renderOrder = -1;
      stageKey.intensity = L.lift * 30;

      // breakdown
      if (S.lin >= TL.explodeStart - 0.01) {
        const focus = L.focusIdx >= 0 ? CATEGORIES[L.focusIdx].id : null;
        pose = { e: L.explode, t: L.tray, focus, fAmt: L.focusAmt, time: t };
        // gentle rotation while exploded, settles for the tray
        const settle = 1 - L.tray;
        spinner.rotation.set(Math.sin(t * 0.3) * 0.12 * settle - mouseS.y * 0.1, Math.sin(t * 0.25) * 0.5 * settle * L.explode + mouseS.x * 0.18, 0);
        holder.position.copy(STAGE);
        holder.scale.setScalar(STAGE_SCALE);
        const drop = 0.32 * (1 - L.tray);
        camPos.set(STAGE.x, STAGE.y + 0.1 + drop, STAGE.z + (narrow ? 8.6 : 5.9));
        camLook.copy(STAGE); camLook.y += drop;
        if (L.tray > 0.01) { // frame the specimen tray
          camPos.y += 0.12 * L.tray; camLook.y += 0.12 * L.tray;
          camPos.z += (narrow ? 2.5 : 0.6) * L.tray;
        }
        if (focus) {
          const a = catAnchor[L.focusIdx].center;
          const w = tmpV2.copy(a).multiplyScalar(STAGE_SCALE).add(STAGE).sub(tmpV2.clone().set(0, ANCHOR.y * STAGE_SCALE, 0));
          const fk = smooth(L.focusAmt);
          const offX = narrow ? 0 : -1.05;
          camPos.lerp(tmpV.set(w.x + offX, w.y + 0.05, STAGE.z + (narrow ? 5.2 : 3.4)), fk);
          camLook.lerp(tmpV.set(w.x + offX, w.y, STAGE.z), fk);
        }
        if (L.final > 0) {
          spinner.rotation.y = Math.sin(t * 0.35) * 0.35 + mouseS.x * 0.3;
          camPos.z += (narrow ? 3 : 1.8) * smooth(L.final);
        }
      }
      camera.position.lerp(camPos, 0.1);
      camera.lookAt(camLook);
    }
    poseNecklace(nk, pose);

    // breakdown labels
    if (S.mode === 'lineage' && out.lin && out.lin.tray > 0.6) {
      const L = out.lin;
      nk.group.updateWorldMatrix(true, false);
      CATEGORIES.forEach((c, i) => {
        const p = tmpV.copy(catAnchor[i].left);
        if (c.id === 'diamond') p.set(-3.0, catAnchor[i].center.y, 0);
        nk.group.localToWorld(p);
        p.project(camera);
        const el = labelEls[i];
        const on = L.focusIdx < 0 || L.focusIdx === i;
        el.style.opacity = (L.tray - 0.6) / 0.4 * (on ? 1 : 0.25) * (p.z < 1 ? 1 : 0);
        el.style.transform = `translate(${((p.x + 1) / 2 * window.innerWidth).toFixed(1)}px, ${((1 - p.y) / 2 * window.innerHeight).toFixed(1)}px) translate(-100%, -50%)`;
        el.classList.toggle('dim', !on);
      });
    } else labelEls.forEach(el => (el.style.opacity = 0));

    // hover a stone
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(nk.parts, false)[0];
    const name = hit ? (hit.object.userData.name || null) : null;
    if (name !== hovered) { hovered = name; out.hoverName = name; window.dispatchEvent(new CustomEvent('world:hover', { detail: { name } })); }

    R.render(scene, camera, t);
  }
  requestAnimationFrame(frame);

  return {
    setHero(p) { S.mode = 'hero'; S.hero = p; },
    setLineage(p) { S.mode = 'lineage'; S.lin = p; },
    setActive(v) { S.active = v; },
    setSalon(salon) { S.salon = salon; },
    setMode(m) { S.mode = m; },
    R,
    get state() { return out; },
    pointer: () => pointerClient,
    nk,
  };
}
