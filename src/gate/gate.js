import * as THREE from 'three';
import { gsap } from 'gsap';
import { createRenderer } from '../core/renderer.js';
import { archPoints } from '../core/arch.js';
import { loadStudio, metalMaterial } from '../jewels/materials.js';

const texLoader = new THREE.TextureLoader();
function pbr(name, repeat = 1, { color = null, normalScale = 1, aniso = 8 } = {}) {
  const load = (suf, srgb) => {
    const t = texLoader.load(`/tex/${name}_${suf}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const m = new THREE.MeshStandardMaterial({
    map: load('diff', true), normalMap: load('nor'), roughnessMap: load('rough'), aoMap: load('ao'),
    normalScale: new THREE.Vector2(normalScale, normalScale),
  });
  if (color) m.color = new THREE.Color(color);
  return m;
}

function shapeFrom(pts, offX = 0) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x + offX, y) : s.moveTo(x + offX, y)));
  s.closePath();
  return s;
}
function pathFrom(pts) {
  const p = new THREE.Path();
  // holes must wind opposite: reverse
  const r = pts.slice().reverse();
  r.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
}

export async function createGate(canvas, { onEntered } = {}) {
  const R = createRenderer(canvas, { bloom: 0.5, threshold: 0.9, radius: 0.6, exposure: 1.05 });
  const { renderer } = R;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  R.finish.uniforms.vignette.value = 1.0;

  const scene = new THREE.Scene();
  const NAVY = new THREE.Color(0x050b1a);
  scene.background = NAVY;
  scene.fog = new THREE.FogExp2(0x060d1f, 0.022);

  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 200);
  const camBase = new THREE.Vector3(0, 2.6, 15.5);
  camera.position.copy(camBase);
  const lookAt = new THREE.Vector3(0, 6.2, 0);
  const fit = () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    // keep the whole portal (and jharokhas) in frame on tall screens
    camBase.z = 15.5 * Math.max(1, 1.25 / camera.aspect);
  };
  fit(); window.addEventListener('resize', fit);

  const studio = await loadStudio();
  const pm = new THREE.PMREMGenerator(renderer);
  const envRT = pm.fromEquirectangular(studio);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.12;

  /* ---------------- materials ---------------- */
  const sandstone = pbr('red_sandstone_wall', 0.13, { color: 0xffb8a0, normalScale: 1.4 });
  const sandstoneDark = pbr('red_sandstone_wall', 0.2, { color: 0xd98d72, normalScale: 1.4 });
  const limewash = new THREE.MeshStandardMaterial({ color: 0xf1e4cf, roughness: 0.85 });
  const wood = pbr('wooden_gate', 0.42, { color: 0xe0b894, normalScale: 1.4 });
  const brass = metalMaterial('gold18');
  brass.transparent = false; brass.roughness = 0.42; brass.color.multiplyScalar(0.85);
  const iron = new THREE.MeshStandardMaterial({ color: 0x1b1a1a, metalness: 0.85, roughness: 0.45 });
  const floorMat = pbr('marble_01', 0.25, { color: 0xd8c8b8 });
  floorMat.roughness = 0.2; floorMat.roughnessMap = null;
  const dark = new THREE.MeshStandardMaterial({ color: 0x120a08, roughness: 1 });

  const add = (geo, mat, cast = true, recv = true) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; scene.add(m); return m;
  };

  /* ---------------- facade ---------------- */
  const AW = 5.4, SPR = 5.6, RISE = 3.0;
  const archHole = archPoints({ w: AW, spring: SPR, rise: RISE, lobes: 9, depth: 0.32, samples: 420 });
  const facadeW = 26, facadeH = 17, wallD = 1.6;
  {
    const s = new THREE.Shape();
    s.moveTo(-facadeW / 2, 0); s.lineTo(facadeW / 2, 0); s.lineTo(facadeW / 2, facadeH); s.lineTo(-facadeW / 2, facadeH); s.closePath();
    s.holes.push(pathFrom(archHole));
    // side niches (blind arches) are separate
    const g = new THREE.ExtrudeGeometry(s, { depth: wallD, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -wallD);
    const m = add(g, sandstone);
    m.geometry.setAttribute('uv2', m.geometry.attributes.uv);
  }
  // white limewash cusp outline (painted Jaipur border) around the arch
  {
    const outer = archPoints({ w: AW + 0.7, spring: SPR, rise: RISE + 0.38, lobes: 9, depth: 0.32, samples: 420 });
    const s = shapeFrom(outer);
    s.holes.push(pathFrom(archPoints({ w: AW + 0.18, spring: SPR, rise: RISE + 0.1, lobes: 9, depth: 0.32, samples: 420 })));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 1 });
    add(g, limewash);
  }
  // pishtaq: raised rectangular frame around the arch, with painted borders
  const frameBox = (x, y, w, h, d, mat, z = 0) => { const m = add(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z + d / 2); return m; };
  const PW = 8.2, PH = 10.6;
  frameBox(-PW / 2, PH / 2, 0.5, PH, 0.35, sandstoneDark);
  frameBox(PW / 2, PH / 2, 0.5, PH, 0.35, sandstoneDark);
  frameBox(0, PH, PW + 0.5, 0.55, 0.35, sandstoneDark);
  for (const [x, y, w, h] of [[-PW / 2 + 0.38, PH / 2, 0.07, PH - 0.4], [PW / 2 - 0.38, PH / 2, 0.07, PH - 0.4], [0, PH - 0.38, PW - 0.7, 0.07]]) frameBox(x, y, w, h, 0.05, limewash, 0.01);
  for (const [x, y, w, h] of [[-PW / 2 - 0.38, PH / 2, 0.06, PH], [PW / 2 + 0.38, PH / 2, 0.06, PH], [0, PH + 0.42, PW + 1.2, 0.06]]) frameBox(x, y, w, h, 0.05, limewash, 0.01);

  // spandrel rosettes (carved lotus medallions)
  const rosette = (x, y, r) => {
    const s = new THREE.Shape();
    const petals = 12;
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * Math.PI * 2;
      const rr = r * (0.78 + 0.22 * Math.pow(Math.abs(Math.cos(a * petals / 2)), 0.6));
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i ? s.lineTo(px, py) : s.moveTo(px, py);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3 });
    const m = add(g, limewash); m.position.set(x, y, 0.02);
    const c = add(new THREE.SphereGeometry(r * 0.32, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), brass);
    c.rotation.x = Math.PI / 2; c.position.set(x, y, 0.1);
  };
  rosette(-2.85, 8.95, 0.62); rosette(2.85, 8.95, 0.62);

  // chhajja (sloping eave) + jharokha row + kangura parapet
  {
    const ch = add(new THREE.BoxGeometry(facadeW, 0.22, 1.5), sandstoneDark); ch.position.set(0, 11.55, 0.55); ch.rotation.x = 0.2;
    for (let i = 0; i < 80; i++) { // brackets
      const b = add(new THREE.BoxGeometry(0.12, 0.45, 0.55), sandstoneDark, false); b.position.set(-facadeW / 2 + 0.2 + i * (facadeW / 80), 11.2, 0.28);
    }
    const nich = archPoints({ w: 1.0, spring: 0.8, rise: 0.55, lobes: 5, depth: 0.07, samples: 120 });
    for (let i = -4; i <= 4; i++) {
      const x = i * 1.55;
      const g = new THREE.ExtrudeGeometry(shapeFrom(nich), { depth: 0.04, bevelEnabled: false });
      const n = add(g, dark, false); n.position.set(x, 12.1, 0.02);
      const ringS = shapeFrom(archPoints({ w: 1.22, spring: 0.8, rise: 0.68, lobes: 5, depth: 0.07, samples: 120 }));
      ringS.holes.push(pathFrom(nich));
      const r = add(new THREE.ExtrudeGeometry(ringS, { depth: 0.07, bevelEnabled: false }), limewash, false); r.position.set(x, 12.1, 0.01);
      const ledge = add(new THREE.BoxGeometry(1.45, 0.14, 0.5), sandstoneDark); ledge.position.set(x, 12.05, 0.25);
      // jali screen in each niche
      const jal = add(new THREE.PlaneGeometry(0.95, 0.75), jaliMaterial()); jal.position.set(x, 12.5, 0.05);
    }
    const band = add(new THREE.BoxGeometry(facadeW, 0.35, 0.6), sandstoneDark); band.position.set(0, 13.75, 0.2);
    const kang = new THREE.Shape();
    kang.moveTo(-0.3, 0); kang.lineTo(0.3, 0); kang.lineTo(0.3, 0.45); kang.quadraticCurveTo(0.3, 0.75, 0, 0.95); kang.quadraticCurveTo(-0.3, 0.75, -0.3, 0.45); kang.closePath();
    const kg = new THREE.ExtrudeGeometry(kang, { depth: 0.4, bevelEnabled: false });
    for (let i = -17; i <= 17; i++) { const k = add(kg, sandstone); k.position.set(i * 0.8, 13.9, -0.1); }
  }
  // flanking blind arches with jali + lanterns on brackets
  for (const sx of [-1, 1]) {
    const nich = archPoints({ w: 2.4, spring: 3.4, rise: 1.5, lobes: 7, depth: 0.16, samples: 240 });
    const g = new THREE.ExtrudeGeometry(shapeFrom(nich), { depth: 0.05, bevelEnabled: false });
    const n = add(g, sandstoneDark, false); n.position.set(sx * 7.6, 1.1, 0.01);
    const ringS = shapeFrom(archPoints({ w: 2.8, spring: 3.4, rise: 1.75, lobes: 7, depth: 0.16, samples: 240 }));
    ringS.holes.push(pathFrom(nich));
    const r = add(new THREE.ExtrudeGeometry(ringS, { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), limewash);
    r.position.set(sx * 7.6, 1.1, 0.0);
    const jal = add(new THREE.PlaneGeometry(2.1, 3.2), jaliMaterial(true)); jal.position.set(sx * 7.6, 2.75, 0.08);
    const plinth = add(new THREE.BoxGeometry(3.4, 1.1, 0.6), sandstoneDark); plinth.position.set(sx * 7.6, 0.55, 0.3);
  }

  /* ---------------- doors ---------------- */
  const DW = AW + 0.25;
  const doorPts = archPoints({ w: DW, spring: SPR, rise: RISE + 0.05, lobes: 9, depth: 0, cusped: false, samples: 160 });
  const half = DW / 2;
  const leftPts = [], rightPts = [];
  for (const [x, y] of doorPts) { if (x <= 0.0001) leftPts.push([x, y]); if (x >= -0.0001) rightPts.push([x, y]); }
  leftPts.push([0, 0]); rightPts.unshift([0, 0]);
  // seam points exactly on x=0
  leftPts.forEach(p => { if (Math.abs(p[0]) < 1e-3) p[0] = 0; });
  rightPts.forEach(p => { if (Math.abs(p[0]) < 1e-3) p[0] = 0; });
  const doorD = 0.32;
  const leaves = [];
  const studGeo = new THREE.SphereGeometry(0.075, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); studGeo.rotateX(Math.PI / 2);
  const spikeGeo = new THREE.ConeGeometry(0.07, 0.42, 14); spikeGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const pts = side < 0 ? leftPts : rightPts;
    const shape = shapeFrom(pts, -side * half);
    const g = new THREE.ExtrudeGeometry(shape, { depth: doorD, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 1 });
    const pivot = new THREE.Group();
    pivot.position.set(side * half, 0, -wallD * 0.55);
    scene.add(pivot);
    const leaf = new THREE.Mesh(g, wood); leaf.castShadow = leaf.receiveShadow = true;
    pivot.add(leaf);
    const zF = doorD + 0.02;
    const inner = (x) => -side * half + x; // local x helper: x measured from centre seam
    // brass bands
    for (const y of [0.6, 2.2, 3.8, 5.3]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(half - 0.05, 0.12, 0.04), brass);
      b.position.set(inner(side * half / 2), y, zF); b.castShadow = true; pivot.add(b);
    }
    // studs & spikes (Rajput war-gate spikes on the middle register)
    const studs = new THREE.InstancedMesh(studGeo, brass, 400);
    const spikes = new THREE.InstancedMesh(spikeGeo, iron, 60);
    let si = 0, pi = 0; const mtx = new THREE.Matrix4();
    for (let y = 0.3; y < SPR + 1.6; y += 0.4) {
      for (let x = 0.22; x < half - 0.1; x += 0.4) {
        const px = side * x;
        // keep inside the arch outline
        const t = Math.abs(px);
        const archTop = y > SPR ? (() => { const c = ((RISE + 0.05) ** 2 - half ** 2) / DW; const Rr = half + c; return SPR + Math.sqrt(Math.max(0, Rr * Rr - (t + c) ** 2)); })() : 99;
        if (y > archTop - 0.25) continue;
        const isSpike = y > 2.35 && y < 3.7;
        if (isSpike && pi < 60) { mtx.makeTranslation(inner(px), y, zF + 0.18); spikes.setMatrixAt(pi++, mtx); }
        else if (si < 400) { mtx.makeTranslation(inner(px), y, zF - 0.01); studs.setMatrixAt(si++, mtx); }
      }
    }
    studs.count = si; spikes.count = pi; studs.castShadow = spikes.castShadow = true;
    pivot.add(studs, spikes);
    // knocker: lion-plate + ring
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), brass);
    plate.rotation.x = Math.PI / 2; plate.position.set(inner(side * 0.55), 3.05, zF + 0.02); pivot.add(plate);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 14, 48), brass);
    ring.position.set(inner(side * 0.55), 2.8, zF + 0.09); ring.castShadow = true; ring.userData.knocker = true;
    pivot.add(ring);
    leaves.push({ pivot, ring, side });
  }

  /* ---------------- ground, steps ---------------- */
  const ground = add(new THREE.PlaneGeometry(80, 60), floorMat, false, true);
  ground.rotation.x = -Math.PI / 2; ground.position.z = 10;
  for (let i = 0; i < 3; i++) {
    const st = add(new THREE.BoxGeometry(AW + 2.4 - i * 0.6, 0.18, 1.2 - i * 0.3), sandstoneDark);
    st.position.set(0, -0.09 + 0.0 - i * 0.0, 0.7 + (2 - i) * 0.4); st.position.y = 0.09 + 0; st.scale.y = 1 + (2 - i) * 0.0;
    st.position.y = (3 - i) * 0.06; st.position.z = 0.45 + (i) * 0.35;
  }

  /* ---------------- inner sanctum light ---------------- */
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), glowMat); glow.position.set(0, 6, -14); scene.add(glow);
  const innerFloor = add(new THREE.PlaneGeometry(14, 14), floorMat, false, true); innerFloor.rotation.x = -Math.PI / 2; innerFloor.position.set(0, 0.01, -8);
  const innerLight = new THREE.PointLight(0xffc27a, 0, 40, 1.4); innerLight.position.set(0, 4.5, -4); scene.add(innerLight);
  // god rays
  const rayMat = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float strength; uniform float time; varying vec2 vUv;
      void main(){ float a = smoothstep(0.0,0.35,vUv.x)*smoothstep(1.0,0.65,vUv.x); a *= pow(clamp(1.0-vUv.y, 0.0, 1.0), 1.4);
      a *= 0.75 + 0.25*sin(vUv.x*40.0 + time*0.6);
      gl_FragColor = vec4(vec3(1.0,0.78,0.48)*a*strength, 1.0); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const rays = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(4.6 - i * 0.4, 16, 1, 1);
    g.translate(0, -8, 0);
    const m = new THREE.Mesh(g, rayMat);
    m.position.set((i - 2) * 0.5, 7.2, -1.2);
    m.rotation.set(-1.18 + i * 0.03, (i - 2) * 0.16, 0);
    rays.add(m);
  }
  scene.add(rays);
  // dust
  const dustN = 900; const dp = new Float32Array(dustN * 3);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (Math.random() - 0.5) * 7; dp[i * 3 + 1] = Math.random() * 8; dp[i * 3 + 2] = -3 + Math.random() * 12; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dustMat = new THREE.PointsMaterial({ size: 0.035, map: softDot(), color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const dust = new THREE.Points(dustGeo, dustMat); scene.add(dust);

  /* ---------------- night lighting ---------------- */
  const moon = new THREE.DirectionalLight(0x9fb4ff, 1.15);
  moon.position.set(-12, 22, 16); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); moon.shadow.camera.left = -16; moon.shadow.camera.right = 16; moon.shadow.camera.top = 18; moon.shadow.camera.bottom = -4; moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03;
  scene.add(moon);
  scene.add(new THREE.HemisphereLight(0x2c3f72, 0x2a1810, 0.7));
  const fill = new THREE.SpotLight(0x8ea2e0, 60, 40, 0.35, 0.8, 1.2); fill.position.set(0, 6, 18); fill.target.position.set(0, 3.5, -1); scene.add(fill, fill.target);
  const lanterns = [];
  for (const sx of [-1, 1]) {
    const grp = new THREE.Group(); grp.position.set(sx * 4.9, 5.3, 0.9); scene.add(grp);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9), iron); arm.rotation.x = Math.PI / 2; arm.position.set(0, 0.85, -0.45); grp.add(arm);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5), brass); chain.position.set(0, 0.62, 0); grp.add(chain);
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.62, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0x6a5030, metalness: 0.9, roughness: 0.4, wireframe: true })); grp.add(cage);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.18, 0.58, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.6) })); grp.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.32, 6), brass); cap.position.y = 0.46; grp.add(cap);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), brass); finial.position.y = 0.66; grp.add(finial);
    const bottom = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 6), brass); bottom.rotation.x = Math.PI; bottom.position.y = -0.4; grp.add(bottom);
    const L = new THREE.PointLight(0xff9a45, 22, 14, 1.8); L.position.set(0, 0, 0.35); L.castShadow = sx > 0; L.shadow.mapSize.set(512, 512); L.shadow.bias = -0.002; grp.add(L);
    lanterns.push({ grp, L, glass, seed: Math.random() * 10 });
  }
  // sky: stars
  {
    const n = 1400, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI - Math.PI, e = 0.15 + Math.random() * 1.2; p[i * 3] = Math.cos(a) * 90 * Math.cos(e); p[i * 3 + 1] = Math.sin(e) * 90; p[i * 3 + 2] = Math.sin(a) * 90 * Math.cos(e) - 20; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.18, color: 0xbfcbff, map: softDot(), transparent: true, depthWrite: false, fog: false, opacity: 0.8 })));
  }

  /* ---------------- interaction ---------------- */
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  const onMove = (e) => { mouse.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); };
  window.addEventListener('pointermove', onMove);
  const ray = new THREE.Raycaster();
  let hoverKnock = false;

  const state = { open: 0, push: 0, light: 0, shake: 0 };
  let opening = false;
  const clock = new THREE.Clock();
  let raf = true;

  function frame() {
    if (!raf) return;
    const t = clock.getElapsedTime();
    mouseS.lerp(mouse, 0.04);
    for (const l of lanterns) {
      const f = 0.82 + Math.sin(t * 9 + l.seed) * 0.06 + Math.sin(t * 23 + l.seed * 2) * 0.05 + (Math.random() - 0.5) * 0.08;
      l.L.intensity = 22 * f;
      l.glass.material.color.setRGB(3.2 * f, 1.7 * f, 0.6 * f);
      l.grp.rotation.z = Math.sin(t * 0.8 + l.seed) * 0.02;
    }
    leaves.forEach(({ pivot, side }) => { pivot.rotation.y = -side * state.open * 1.62 + (side * Math.sin(t * 0.6) * 0.002); });
    innerLight.intensity = state.light * 160;
    glowMat.color.setRGB(4.2 * state.light, 2.9 * state.light, 1.6 * state.light);
    rayMat.uniforms.strength.value = state.light * 0.2; rayMat.uniforms.time.value = t;
    dustMat.opacity = state.light * 0.9;
    const pos = dust.geometry.attributes.position;
    for (let i = 0; i < dustN; i++) { let y = pos.getY(i) + 0.0025 + Math.sin(t + i) * 0.0015; if (y > 8) y = 0; pos.setY(i, y); pos.setX(i, pos.getX(i) + Math.sin(t * 0.5 + i) * 0.0012); }
    pos.needsUpdate = true;
    // camera
    const shake = state.shake * 0.04;
    camera.position.set(
      camBase.x + mouseS.x * 0.9 * (1 - state.push) + (Math.random() - 0.5) * shake,
      camBase.y + mouseS.y * 0.45 * (1 - state.push) + state.push * 1.6 + (Math.random() - 0.5) * shake,
      camBase.z - state.push * (camBase.z + 5) + Math.sin(t * 0.4) * 0.08,
    );
    camera.lookAt(lookAt.x + mouseS.x * 0.4, lookAt.y + state.push * -0.6, lookAt.z - state.push * 10);
    camera.fov = 46 + state.push * 14; camera.updateProjectionMatrix();
    R.bloomPass.strength = 0.45 + state.light * state.light * 0.8;
    // hover knocker
    if (!opening) {
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(leaves.map(l => l.ring), false).length > 0;
      if (hit !== hoverKnock) { hoverKnock = hit; document.body.classList.toggle('gate-hover', hit); leaves.forEach(l => l.ring.material.emissive?.setRGB(hit ? 0.25 : 0, hit ? 0.17 : 0, hit ? 0.05 : 0)); }
    }
    R.render(scene, camera, t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function open({ fast = false } = {}) {
    if (opening) return; opening = true;
    document.body.classList.remove('gate-hover');
    const tl = gsap.timeline({ onComplete: () => onEntered && onEntered() });
    if (!fast) {
      // two knocks
      [0, 0.55].forEach((d, i) => {
        tl.call(() => { leaves.forEach(l => gsap.fromTo(l.ring.rotation, { x: -0.6 }, { x: 0, duration: 0.35, ease: 'bounce.out' })); window.dispatchEvent(new CustomEvent('gate:knock', { detail: i })); }, null, d);
        tl.fromTo(state, { shake: 1 }, { shake: 0, duration: 0.3 }, d);
      });
    }
    const t0 = fast ? 0 : 1.3;
    tl.call(() => window.dispatchEvent(new CustomEvent('gate:open')), null, t0);
    tl.to(state, { open: 1, duration: fast ? 1.6 : 4.2, ease: 'power2.inOut' }, t0);
    tl.to(state, { light: 0.42, duration: fast ? 1.0 : 3.4, ease: 'sine.inOut' }, t0 + 0.2);
    tl.to(state, { light: 1, duration: fast ? 1.0 : 2.2, ease: 'power2.in' }, t0 + (fast ? 1.0 : 3.4));
    tl.to(state, { push: 1, duration: fast ? 1.8 : 3.0, ease: 'power3.in' }, t0 + (fast ? 0.6 : 3.0));
    tl.call(() => window.dispatchEvent(new CustomEvent('gate:through')), null, t0 + (fast ? 1.6 : 5.0));
    return tl;
  }

  canvas.addEventListener('click', () => open());

  return {
    open, _debug: { state, R, scene, camera, rayMat, dustMat, glowMat, innerLight },
    destroy() { raf = false; window.removeEventListener('pointermove', onMove); R.dispose(); envRT.dispose(); },
  };
}

function softDot() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/* procedural jali (pierced stone lattice) alpha texture */
let jaliTex = null;
function jaliMaterial(big = false) {
  if (!jaliTex) {
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d');
    x.fillStyle = '#e9b39a'; x.fillRect(0, 0, s, s);
    x.globalCompositeOperation = 'destination-out';
    const n = 8, cell = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const cx = i * cell + cell / 2, cy = j * cell + cell / 2;
      // eight-pointed star hole
      x.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, r = k % 2 ? cell * 0.2 : cell * 0.4;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        k ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.closePath(); x.fill();
      x.beginPath(); x.arc(i * cell, j * cell, cell * 0.08, 0, Math.PI * 2); x.fill();
    }
    jaliTex = new THREE.CanvasTexture(c); jaliTex.colorSpace = THREE.SRGBColorSpace;
    jaliTex.wrapS = jaliTex.wrapT = THREE.RepeatWrapping;
  }
  const t = jaliTex.clone(); t.needsUpdate = true; t.repeat.set(big ? 2.6 : 1.2, big ? 4 : 1);
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.5, roughness: 0.9, color: 0xe7a083, side: THREE.DoubleSide });
}
