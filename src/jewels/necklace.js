import * as THREE from 'three';
import { brilliantGeometry, stepCutGeometry, colletGeometry, prongGeometry, beadedRim, mergeGeos, hingeGeometry } from './geometry.js';
import { createGemMaterial, GEMS } from './gemMaterial.js';
import { metalMaterial, pearlMaterial } from './materials.js';
import { gemStudioEnv } from './gemEnv.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FACE = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)); // table +Y -> +Z

export const CATEGORIES = [
  { id: 'diamond', title: 'The Diamonds', sub: 'Golconda type IIa, old-mine and round brilliants', body: 'A 9.4 carat centre stone of the old Golconda water, ringed by thirty-nine smaller stones. Every facet re-cut by hand to the 57-facet geometry, so light enters, turns twice and leaves as fire.' },
  { id: 'ruby', title: 'The Rubies', sub: 'Burmese, Mogok valley, unheated', body: 'Four oval rubies of the colour the Mughal court called “pigeon’s blood”. Matched for tone over two years, one stone at a time.' },
  { id: 'emerald', title: 'The Emerald', sub: 'Colombian, Muzo mine, step cut', body: 'The drop: an emerald in the same step cut once sent from the Spanish Main to the karkhanas of Agra. Its inclusions, the jardin, are left as nature made them.' },
  { id: 'pearl', title: 'The Pearls', sub: 'Natural Basra and Gulf pearls', body: 'One hundred and thirty-five pearls, graded by lustre, not size. A double strand that sits on the collarbone the way the royal strands did, and a single drop at the heart.' },
  { id: 'gold', title: 'The Gold', sub: '22 karat, hand-raised collets and kundan plates', body: 'Every collet is raised by hand from a single sheet and finished with millegrain, the beaded edge a goldsmith draws one bead at a time.' },
  { id: 'hinge', title: 'Hinges, Pins & Clasp', sub: 'The engineering no one sees', body: 'Thirteen hidden hinges and a box clasp let the collar move like fabric. The old masters filed these by eye. We machine them to a hundredth of a millimetre, then finish them by hand.' },
];

export function buildNecklace() {
  const envTex = gemStudioEnv();
  const group = new THREE.Group();
  group.name = 'necklace';
  const parts = [];

  const mats = {
    diamond: createGemMaterial(envTex, GEMS.diamond),
    ruby: createGemMaterial(envTex, { ...GEMS.ruby, aspect: [1, 1.3] }),
    emerald: createGemMaterial(envTex, { ...GEMS.emerald, aspect: [0.76, 1] }),
    pearl: pearlMaterial(),
    gold: metalMaterial('gold22'),
    hinge: metalMaterial('gold22'),
  };

  const G = {
    brilliant: brilliantGeometry(),
    oval: brilliantGeometry({ aspect: [1, 1.3] }),
    emerald: stepCutGeometry({ w: 1.0, d: 1.32 }),
    pearl: new THREE.SphereGeometry(1, 40, 28),
    collet: colletGeometry(1, 0.9),
    ovalCollet: colletGeometry(1, 0.9, [1, 1.3]),
    hinge: hingeGeometry(1, 0.22),
  };

  /* station frame along the collar curve */
  const R = 1.95;
  const curve = (s) => {
    const f = s * 1.25;
    return { p: V(R * Math.sin(f), R * (1 - Math.cos(f)) * 0.92, -0.55 * (1 - Math.cos(f))), f };
  };
  const frame = (s) => {
    const { p, f } = curve(s);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, f * 0.92));
    return { p, q };
  };

  function add(geo, mat, cat, { pos, own = new THREE.Quaternion(), fr = null, scale = 1, sx = null, name = '' }) {
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    const s = sx || V(scale, scale, scale);
    m.scale.copy(s);
    let p = pos.clone(), q = own.clone();
    if (fr) { p = pos.clone().applyQuaternion(fr.q).add(fr.p); q = fr.q.clone().multiply(own); }
    m.position.copy(p); m.quaternion.copy(q);
    m.userData = { cat, name, home: { p: p.clone(), q: q.clone() }, own: own.clone(), radius: (geo.boundingSphere ? geo.boundingSphere.radius : 1) * Math.max(s.x, s.y, s.z) };
    m.renderOrder = cat === 'diamond' || cat === 'ruby' || cat === 'emerald' ? 2 : 1;
    group.add(m); parts.push(m);
    return m;
  }

  const prongSet = (n, radius, aspect = [1, 1], len = 0.1, rad = 0.022, phase = 0) => {
    const geos = [];
    for (let i = 0; i < n; i++) {
      const a = phase + (i / n) * Math.PI * 2;
      const g = prongGeometry(len, rad);
      g.rotateX(Math.PI / 2);
      g.rotateZ(0); // claw leans inward slightly
      const x = Math.cos(a) * radius * aspect[0], y = Math.sin(a) * radius * aspect[1];
      g.rotateY(0);
      g.translate(x, y, 0.02);
      geos.push(g);
    }
    return mergeGeos(geos);
  };

  /* ---- centre pendant ---- */
  const cY = -0.36, cZ = 0.12;
  add(G.brilliant, mats.diamond, 'diamond', { pos: V(0, cY, cZ), own: FACE, scale: 0.3, name: 'The Virāsat Star · 9.4 ct' });
  add(G.collet, mats.gold, 'gold', { pos: V(0, cY, cZ), own: FACE, scale: 0.3, name: 'Centre collet' });
  add(prongSet(8, 0.305, [1, 1], 0.09, 0.024, Math.PI / 8), mats.gold, 'gold', { pos: V(0, cY, cZ + 0.01), name: 'Eight claws' });
  // halo
  const haloR = 0.44;
  const halo = new THREE.TorusGeometry(haloR, 0.07, 18, 96); halo.scale(1, 1, 0.45);
  add(halo, mats.gold, 'gold', { pos: V(0, cY, cZ - 0.06), name: 'Halo plate' });
  const mg = beadedRim(0.53, 84, 0.018); mg.rotateX(Math.PI / 2);
  add(mg, mats.gold, 'gold', { pos: V(0, cY, cZ - 0.04), name: 'Millegrain border' });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    add(G.brilliant, mats.diamond, 'diamond', { pos: V(Math.cos(a) * haloR, cY + Math.sin(a) * haloR, cZ - 0.0), own: FACE, scale: 0.058, name: 'Halo diamond' });
  }
  // bail
  add(G.hinge, mats.hinge, 'hinge', { pos: V(0, 0.0, 0.02), scale: 0.16, name: 'Bail hinge' });

  /* ---- emerald drop ---- */
  add(G.hinge, mats.hinge, 'hinge', { pos: V(0, -0.86, 0.06), scale: 0.13, name: 'Drop hinge' });
  const eY = -1.13;
  add(G.emerald, mats.emerald, 'emerald', { pos: V(0, eY, 0.1), own: FACE, scale: 0.25, name: 'Muzo emerald · 6.1 ct' });
  {
    const sh = new THREE.Shape();
    const w = 0.24, h = 0.31, c = 0.07;
    sh.moveTo(-w + c, -h); sh.lineTo(w - c, -h); sh.lineTo(w, -h + c); sh.lineTo(w, h - c); sh.lineTo(w - c, h); sh.lineTo(-w + c, h); sh.lineTo(-w, h - c); sh.lineTo(-w, -h + c); sh.closePath();
    const hole = new THREE.Path();
    const w2 = 0.18, h2 = 0.25, c2 = 0.05;
    hole.moveTo(-w2 + c2, -h2); hole.lineTo(-w2, -h2 + c2); hole.lineTo(-w2, h2 - c2); hole.lineTo(-w2 + c2, h2); hole.lineTo(w2 - c2, h2); hole.lineTo(w2, h2 - c2); hole.lineTo(w2, -h2 + c2); hole.lineTo(w2 - c2, -h2); hole.closePath();
    sh.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 4, curveSegments: 4 });
    fg.translate(0, 0, -0.06); fg.computeBoundingSphere();
    add(fg, mats.gold, 'gold', { pos: V(0, eY, 0.08), name: 'Emerald frame' });
  }
  /* ---- pearl drop ---- */
  add(G.hinge, mats.hinge, 'hinge', { pos: V(0, -1.47, 0.06), scale: 0.11, name: 'Pearl hinge' });
  {
    const cap = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
    add(cap, mats.gold, 'gold', { pos: V(0, -1.53, 0.06), scale: 0.075, name: 'Pearl cap' });
  }
  add(G.pearl, mats.pearl, 'pearl', { pos: V(0, -1.68, 0.06), sx: V(0.115, 0.15, 0.115), name: 'Basra drop pearl' });

  /* ---- side stations ---- */
  const stations = [
    { s: 0.26, type: 'ruby' }, { s: 0.45, type: 'rosette' }, { s: 0.64, type: 'ruby' },
  ];
  for (const sign of [-1, 1]) {
    for (const st of stations) {
      const fr = frame(sign * st.s);
      if (st.type === 'ruby') {
        add(G.oval, mats.ruby, 'ruby', { pos: V(0, -0.14, 0.08), own: FACE, scale: 0.13, fr, name: 'Mogok ruby' });
        add(G.ovalCollet, mats.gold, 'gold', { pos: V(0, -0.14, 0.08), own: FACE, scale: 0.13, fr, name: 'Oval collet' });
        add(prongSet(4, 0.135, [1, 1.3], 0.06, 0.017, Math.PI / 4), mats.gold, 'gold', { pos: V(0, -0.14, 0.09), fr, name: 'Ruby claws' });
        for (const dy of [0.12, -0.41]) {
          add(G.brilliant, mats.diamond, 'diamond', { pos: V(0, dy, 0.07), own: FACE, scale: 0.045, fr, name: 'Accent diamond' });
          add(G.collet, mats.gold, 'gold', { pos: V(0, dy, 0.07), own: FACE, scale: 0.047, fr, name: 'Accent collet' });
        }
        add(G.pearl, mats.pearl, 'pearl', { pos: V(0, -0.56, 0.05), scale: 0.06, fr, name: 'Drop pearl' });
      } else {
        const disk = new THREE.CylinderGeometry(0.25, 0.25, 0.05, 64); disk.rotateX(Math.PI / 2); disk.computeBoundingSphere();
        add(disk, mats.gold, 'gold', { pos: V(0, -0.16, 0.0), fr, name: 'Kundan plate' });
        const rim = beadedRim(0.25, 52, 0.014); rim.rotateX(Math.PI / 2); rim.computeBoundingSphere();
        add(rim, mats.gold, 'gold', { pos: V(0, -0.16, 0.03), fr, name: 'Plate millegrain' });
        add(G.brilliant, mats.diamond, 'diamond', { pos: V(0, -0.16, 0.08), own: FACE, scale: 0.085, fr, name: 'Rosette centre' });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          add(G.brilliant, mats.diamond, 'diamond', { pos: V(Math.cos(a) * 0.16, -0.16 + Math.sin(a) * 0.16, 0.06), own: FACE, scale: 0.055, fr, name: 'Rosette petal' });
        }
      }
    }
    for (const hs of [0.17, 0.355, 0.545, 0.72]) {
      const fr = frame(sign * hs);
      add(G.hinge, mats.hinge, 'hinge', { pos: V(0, -0.04, 0.02), scale: 0.15, fr, name: 'Knuckle hinge' });
    }
  }

  /* ---- double pearl strands up to the clasp ---- */
  const clasp = V(0, 2.75, -1.9);
  for (const sign of [-1, 1]) {
    const { p: p0, f } = curve(sign * 0.8);
    const t0 = V(Math.cos(f), Math.sin(f) * 0.92, -0.55 * Math.sin(f)).multiplyScalar(sign).normalize();
    const nrm = V(-t0.y, t0.x, 0).normalize();
    const cap = new THREE.ConeGeometry(0.075, 0.16, 24); cap.computeBoundingSphere();
    {
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), t0);
      add(cap, mats.gold, 'gold', { pos: p0.clone().addScaledVector(t0, 0.02), own: q, name: 'Strand terminal' });
    }
    for (const off of [-0.055, 0.055]) {
      const P0 = p0.clone().addScaledVector(t0, 0.12).addScaledVector(nrm, off);
      const P3 = clasp.clone().add(V(sign * 0.13, off * 0.8, 0));
      const P1 = P0.clone().addScaledVector(t0, 0.9);
      const P2 = P3.clone().add(V(sign * 1.25, -0.25, 0.55));
      const bez = new THREE.CubicBezierCurve3(P0, P1, P2, P3);
      const len = bez.getLength();
      const pr = 0.048 + (off > 0 ? 0 : -0.004);
      const n = Math.floor(len / (pr * 2.15));
      for (let i = 0; i < n; i++) {
        const pt = bez.getPointAt(i / (n - 1));
        add(G.pearl, mats.pearl, 'pearl', { pos: pt, scale: pr * (1 - 0.15 * (i / n)), name: 'Strand pearl' });
      }
    }
  }
  {
    const box = new THREE.BoxGeometry(0.26, 0.16, 0.1, 2, 2, 2); box.computeBoundingSphere();
    add(box, mats.hinge, 'hinge', { pos: clasp, name: 'Box clasp' });
    add(G.brilliant, mats.diamond, 'diamond', { pos: clasp.clone().add(V(0, 0, 0.06)), own: FACE, scale: 0.05, name: 'Clasp diamond' });
    for (const sx of [-1, 1]) add(G.hinge, mats.hinge, 'hinge', { pos: clasp.clone().add(V(sx * 0.17, 0, 0)), scale: 0.1, name: 'Clasp hinge' });
  }

  /* ---- exploded + tray layouts ---- */
  const rand = mulberry(7);
  const centroid = V(0, 0.1, 0);
  for (const m of parts) {
    const h = m.userData.home.p;
    const dir = h.clone().sub(centroid); dir.z = 0; dir.normalize();
    const dist = 0.7 + rand() * 1.1;
    const ep = h.clone().addScaledVector(dir, dist).add(V((rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6, 0.4 + rand() * 1.6));
    const eq = m.userData.home.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4, (rand() - 0.5) * 2.4)));
    m.userData.explode = { p: ep, q: eq };
    m.userData.seed = rand() * 100;
  }
  layoutTray(parts);

  return { group, parts, mats };
}

function layoutTray(parts) {
  const rows = { diamond: 1.95, ruby: 1.05, emerald: 1.05, pearl: 0.2, gold: -0.75, hinge: -1.55 };
  const by = {};
  parts.forEach(p => (by[p.userData.cat] ||= []).push(p));
  const W = 5.8;
  // diamonds: the big stone centre, others in two rows beneath
  const place = (list, y, sp, maxW = W) => {
    const cols = Math.max(1, Math.floor(maxW / sp));
    const rowsN = Math.ceil(list.length / cols);
    list.forEach((m, i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, list.length - r * cols);
      const c = i % cols;
      const x = (c - (inRow - 1) / 2) * sp;
      m.userData.tray = { p: V(x, y - r * sp * 0.95 + (rowsN - 1) * sp * 0.45, 0), q: m.userData.own.clone() };
    });
  };
  const d = by.diamond.sort((a, b) => b.userData.radius - a.userData.radius);
  d[0].userData.tray = { p: V(0, rows.diamond + 0.05, 0.3), q: d[0].userData.own.clone() };
  const restD = d.slice(1);
  const half = Math.ceil(restD.length / 2);
  place(restD.slice(0, half), rows.diamond + 0.12, 0.15, 2.4);
  restD.slice(0, half).forEach(m => m.userData.tray.p.x -= 1.7);
  place(restD.slice(half), rows.diamond + 0.12, 0.15, 2.4);
  restD.slice(half).forEach(m => m.userData.tray.p.x += 1.7);

  by.emerald[0].userData.tray = { p: V(0, rows.emerald, 0.2), q: by.emerald[0].userData.own.clone() };
  by.ruby.forEach((m, i) => {
    const xs = [-1.55, -0.85, 0.85, 1.55];
    m.userData.tray = { p: V(xs[i], rows.ruby, 0.1), q: m.userData.own.clone() };
  });
  const pr = by.pearl.sort((a, b) => b.userData.radius - a.userData.radius);
  place(pr, rows.pearl, 0.118, 6.2);

  // gold: lay out by size along a row (wrapping)
  const gold = by.gold.sort((a, b) => b.userData.radius - a.userData.radius);
  let x = 0; const rowItems = [[]];
  for (const m of gold) {
    const w = Math.min(m.userData.radius, 0.55) * 2 + 0.08;
    if (x + w > W) { rowItems.push([]); x = 0; }
    rowItems[rowItems.length - 1].push({ m, w }); x += w;
  }
  rowItems.forEach((row, ri) => {
    const total = row.reduce((s, r) => s + r.w, 0);
    let cx = -total / 2;
    row.forEach(({ m, w }) => {
      const big = m.userData.radius > 0.4;
      m.userData.tray = { p: V(cx + w / 2, rows.gold - ri * 0.45, big ? -0.3 : 0), q: m.userData.own.clone() };
      cx += w;
    });
  });
  const hg = by.hinge.sort((a, b) => b.userData.radius - a.userData.radius);
  place(hg, rows.hinge, 0.24, 5.4);
}

function mulberry(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/* Drive the assembly state. e: explode 0..1, t: tray 0..1, focus: category id|null, fAmt 0..1 */
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler();
const ease = x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
export function poseNecklace(nk, { e = 0, t = 0, focus = null, fAmt = 0, time = 0 }) {
  const ee = ease(THREE.MathUtils.clamp(e, 0, 1)), tt = ease(THREE.MathUtils.clamp(t, 0, 1));
  for (const m of nk.parts) {
    const u = m.userData;
    _p.copy(u.home.p).lerp(u.explode.p, ee);
    _q.copy(u.home.q).slerp(u.explode.q, ee);
    if (tt > 0) {
      _p.lerp(u.tray.p, tt);
      _e.set(Math.sin(time * 0.7 + u.seed) * 0.22, Math.cos(time * 0.55 + u.seed) * 0.28, 0);
      _q2.copy(u.tray.q).premultiply(_q.identity()).multiply(new THREE.Quaternion().setFromEuler(_e));
      _q.copy(u.home.q).slerp(u.explode.q, ee).slerp(_q2, tt);
    }
    const floatAmt = ee * (1 - tt);
    _p.y += Math.sin(time * 0.8 + u.seed) * 0.05 * floatAmt;
    m.position.copy(_p);
    m.quaternion.copy(_q);
  }
  // focus dimming
  for (const c of CATEGORIES) {
    const mat = nk.mats[c.id];
    const isF = focus === c.id || (focus === 'ruby' && c.id === 'emerald' && false);
    const op = focus ? THREE.MathUtils.lerp(1, isF ? 1 : 0.12, fAmt) : 1;
    if (mat.userData.isGem) { mat.uniforms.opacity.value = op; mat.uniforms.highlight.value = isF ? fAmt * 0.6 : 0; }
    else { mat.opacity = op; mat.depthWrite = op > 0.9; }
  }
}
