import * as THREE from 'three';
import { brilliantGeometry, stepCutGeometry, cabochonGeometry, colletGeometry, prongGeometry, beadedRim, mergeGeos } from './geometry.js';
import { createGemMaterial, GEMS } from './gemMaterial.js';
import { metalMaterial, pearlMaterial, coralMaterial, enamelMaterial } from './materials.js';
import { gemStudioEnv } from './gemEnv.js';
import { buildNecklace } from './necklace.js';

const UP = new THREE.Quaternion(); // table +Y
const FACE = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));

function mk(geo, mat, { p = [0, 0, 0], q = null, s = 1, sv = null } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  if (q) m.quaternion.copy(q);
  if (sv) m.scale.set(...sv); else m.scale.setScalar(s);
  return m;
}

/* ---------- 1. The Bombay Deco ring ---------- */
export function buildRing() {
  const env = gemStudioEnv();
  const g = new THREE.Group();
  const metal = metalMaterial('platinum');
  const emerald = createGemMaterial(env, { ...GEMS.emerald, aspect: [1, 0.8] });
  const diamond = createGemMaterial(env, { ...GEMS.diamond, sectors: 8, pavilion: 42, crown: 36 });
  // shank: a slightly flattened band with knife-edge
  const shankGeo = new THREE.TorusGeometry(0.92, 0.085, 28, 160); shankGeo.scale(1, 1, 1.9);
  const shank = mk(shankGeo, metal, { q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)) });
  shank.position.y = -0.02; g.add(shank);
  // centre emerald, table up
  const top = 1.12;
  const em = mk(stepCutGeometry({ w: 1.3, d: 1.0, corner: 0.2 }), emerald, { p: [0, top, 0], s: 0.5 });
  g.add(em);
  // basket + claws
  const basket = new THREE.Shape(); const bw = 0.62, bd = 0.48, c = 0.1;
  basket.moveTo(-bw + c, -bd); basket.lineTo(bw - c, -bd); basket.lineTo(bw, -bd + c); basket.lineTo(bw, bd - c); basket.lineTo(bw - c, bd); basket.lineTo(-bw + c, bd); basket.lineTo(-bw, bd - c); basket.lineTo(-bw, -bd + c); basket.closePath();
  const hole = new THREE.Path(); const hw = 0.55, hd = 0.41, hc = 0.08;
  hole.moveTo(-hw + hc, -hd); hole.lineTo(-hw, -hd + hc); hole.lineTo(-hw, hd - hc); hole.lineTo(-hw + hc, hd); hole.lineTo(hw - hc, hd); hole.lineTo(hw, hd - hc); hole.lineTo(hw, -hd + hc); hole.lineTo(hw - hc, -hd); hole.closePath(); basket.holes.push(hole);
  const bg = new THREE.ExtrudeGeometry(basket, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 });
  bg.rotateX(-Math.PI / 2);
  for (const y of [top - 0.02, top - 0.24]) g.add(mk(bg, metal, { p: [0, y, 0] }));
  for (const [x, z] of [[-0.6, -0.39], [0.6, -0.39], [-0.6, 0.39], [0.6, 0.39]]) {
    for (const dx of [-0.07, 0.07]) {
      const cl = mk(prongGeometry(0.36, 0.026), metal, { p: [x + (x > 0 ? dx * 0.3 : -dx * 0.3), top - 0.12, z + (z > 0 ? dx : -dx) * 0.6] });
      cl.rotation.z = x > 0 ? -0.12 : 0.12; g.add(cl);
    }
  }
  // stepped deco shoulders with baguettes
  const bag = stepCutGeometry({ w: 1.6, d: 0.55, corner: 0.0, crown: [[1, 0.03], [0.86, 0.14], [0.72, 0.2]], pav: [[1, -0.03], [0.7, -0.3], [0.35, -0.55]] });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = 0.5 + i * 0.21;
      const r = 1.0;
      const y = Math.cos(a) * r - 0.02, z = Math.sin(a) * r * side;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(side * a, 0, 0));
      const sc = 0.13 - i * 0.015;
      const b = mk(bag, diamond, { p: [0, y, z], s: sc }); b.quaternion.copy(q); g.add(b);
      // stepped deco seat under each baguette
      const seat = mk(new THREE.BoxGeometry(0.34 - i * 0.04, 0.07, 0.17), metal, { p: [0, y - Math.cos(a) * 0.05, z - Math.sin(a) * 0.05 * side] });
      seat.quaternion.copy(q); g.add(seat);
    }
  }
  g.userData = { metals: [metal], gems: [emerald, diamond], frame: { pos: [3.4, 2.6, 4.6], look: [0, 0.45, 0], plinth: -0.1 } };
  return g;
}

/* ---------- 2. Girandole de Versailles earrings ---------- */
export function buildEarrings() {
  const env = gemStudioEnv();
  const g = new THREE.Group();
  const metal = metalMaterial('gold18');
  const diamond = createGemMaterial(env, GEMS.diamond);
  const pearl = pearlMaterial([0.95, 0.92, 0.88]);
  const bril = brilliantGeometry();
  const collet = colletGeometry(1, 0.85);
  const pearlGeo = new THREE.SphereGeometry(1, 48, 32);
  for (const side of [-1, 1]) {
    const e = new THREE.Group(); e.position.x = side * 0.95; e.rotation.y = side * -0.18; g.add(e);
    // top cluster
    const stone = (x, y, r) => { e.add(mk(bril, diamond, { p: [x, y, 0.05], q: FACE, s: r })); e.add(mk(collet, metal, { p: [x, y, 0.05], q: FACE, s: r * 1.03 })); };
    stone(0, 1.2, 0.17);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; stone(Math.cos(a) * 0.27, 1.2 + Math.sin(a) * 0.27, 0.07); }
    // bow
    const bow = new THREE.TorusGeometry(0.14, 0.035, 12, 40); bow.scale(1.6, 1, 0.6);
    e.add(mk(bow, metal, { p: [-0.2, 0.72, 0.02] })); e.add(mk(bow, metal, { p: [0.2, 0.72, 0.02] }));
    stone(0, 0.72, 0.075);
    // girandole: three drops on articulated links
    for (const [dx, len, sc] of [[-0.42, 0.55, 0.15], [0, 0.85, 0.19], [0.42, 0.55, 0.15]]) {
      const top = 0.6;
      const lk = mk(new THREE.CylinderGeometry(0.014, 0.014, len), metal, { p: [dx * 0.6, top - len / 2, 0] }); lk.rotation.z = -dx * 0.5; e.add(lk);
      const bx = dx * 0.6 - Math.sin(-dx * 0.5) * len / 2 * 0, by = top - len;
      stone(dx, by + 0.02, 0.05);
      e.add(mk(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), metal, { p: [dx, by - 0.06, 0], s: 0.07 }));
      e.add(mk(pearlGeo, pearl, { p: [dx, by - 0.06 - sc * 1.25, 0], sv: [sc, sc * 1.35, sc] }));
    }
    // hook
    const hook = new THREE.TorusGeometry(0.2, 0.018, 10, 40, Math.PI * 1.3);
    e.add(mk(hook, metal, { p: [0, 1.55, -0.05], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0.6)) }));
  }
  g.userData = { metals: [metal], gems: [diamond], frame: { pos: [0, 0.7, 6.2], look: [0, 0.5, 0], plinth: -0.6, sway: 0.7 } };
  return g;
}

/* ---------- 3. Navratna brooch ---------- */
export function buildBrooch() {
  const env = gemStudioEnv();
  const g = new THREE.Group();
  const metal = metalMaterial('gold22');
  const bril = brilliantGeometry();
  const collet = colletGeometry(1, 0.85);
  const gm = (k, extra = {}) => createGemMaterial(env, { ...GEMS[k], ...extra });
  const ruby = gm('ruby');
  const nine = [
    ['diamond', gm('diamond')], ['pearl', pearlMaterial()], ['coral', coralMaterial()], ['emerald', gm('emerald', { sectors: 16 })],
    ['yellowSapphire', gm('yellowSapphire')], ['sapphire', gm('sapphire')], ['hessonite', gm('hessonite')], ['catseye', gm('catseye')],
  ];
  // scalloped lotus plate
  const s = new THREE.Shape();
  for (let i = 0; i <= 400; i++) {
    const a = i / 400 * Math.PI * 2; const r = 1.0 + 0.08 * Math.pow(Math.abs(Math.cos(a * 4)), 0.5);
    const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  const plate = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 4 });
  // the plate is matt-finished ('frosted') gold, so the polished collets read against it
  const plateMat = metal.clone(); plateMat.roughness = 0.38; plateMat.metalness = 1; plateMat.envMapIntensity = 0.55; plateMat.userData.minRough = 0.38;
  g.add(mk(plate, plateMat, { p: [0, 0, -0.14] }));
  const rimG = beadedRim(1.02, 120, 0.02); rimG.rotateX(Math.PI / 2); g.add(mk(rimG, metal, { p: [0, 0, -0.02] }));
  const rim2 = beadedRim(0.5, 60, 0.018); rim2.rotateX(Math.PI / 2); g.add(mk(rim2, metal, { p: [0, 0, 0.0] }));
  // green meenakari enamel ring between centre and the nine
  const enamel = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.62, 96), enamelMaterial([0.01, 0.18, 0.07])); enamel.position.z = -0.03; g.add(enamel);
  // centre: Manik (ruby), the sun
  g.add(mk(bril, ruby, { p: [0, 0, 0.06], q: FACE, s: 0.34 }));
  g.add(mk(collet, metal, { p: [0, 0, 0.06], q: FACE, s: 0.35 }));
  const pr = prongGeometry(0.08, 0.025);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const m = mk(pr, metal, { p: [Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.1] }); m.rotation.x = Math.PI / 2; g.add(m); }
  // the eight planets
  const cab = cabochonGeometry({ height: 0.55 });
  const pearlGeo = new THREE.SphereGeometry(1, 40, 28);
  nine.forEach(([k, mat], i) => {
    const a = i / 8 * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * 0.78, y = Math.sin(a) * 0.78;
    const r = 0.17;
    if (k === 'pearl') g.add(mk(pearlGeo, mat, { p: [x, y, 0.08], s: r * 0.95 }));
    else if (k === 'coral' || k === 'catseye') g.add(mk(cab, mat, { p: [x, y, 0.02], q: FACE, s: r }));
    else g.add(mk(bril, mat, { p: [x, y, 0.06], q: FACE, s: r }));
    g.add(mk(collet, metal, { p: [x, y, 0.06], q: FACE, s: r * 1.06 }));
  });
  g.rotation.x = -0.32;
  g.userData = { metals: [metal, plateMat], gems: [ruby, ...nine.map(n => n[1]).filter(m => m.userData.isGem)], frame: { pos: [0, 0.9, 6.6], look: [0, 0.1, 0], plinth: -0.2, sway: 0.5, key: 5 } };
  return g;
}

/* ---------- 4. The Lineage necklace (salon copy) ---------- */
export function buildNecklacePiece() {
  const nk = buildNecklace();
  const g = new THREE.Group(); g.add(nk.group);
  nk.group.position.y = -0.3;
  g.userData = { metals: [nk.mats.gold, nk.mats.hinge], gems: [nk.mats.diamond, nk.mats.ruby, nk.mats.emerald], frame: { pos: [0, 0.9, 10.6], look: [0, 0.25, 0], plinth: -1.35, sway: 0.45 } };
  return g;
}

export const COLLECTION = [
  { id: 'necklace', name: 'The Lineage Necklace', period: 'Mughal × Belle Époque', build: buildNecklacePiece,
    desc: 'The necklace of our legend, made again: a kundan-spirited collar of Burmese rubies and Golconda-type diamonds, a Muzo emerald drop, and a double strand of natural pearls.',
    spec: [['Centre', '9.4 ct old-mine diamond'], ['Rubies', '4 Burmese ovals, unheated'], ['Emerald', '6.1 ct Colombian'], ['Hinges', '13, hand-filed'], ['Hours', 'c. 1,400']] },
  { id: 'ring', name: 'The Bombay Deco Ring', period: 'Art Deco · India, 1930s', build: buildRing,
    desc: 'In the 1930s, Paris made Art Deco for India’s maharajas. This ring brings that meeting back: a step-cut emerald in a stepped platinum basket, with shoulders of graduated baguettes.',
    spec: [['Emerald', '5.2 ct, step cut'], ['Diamonds', '6 baguettes'], ['Metal', 'Platinum, millegrain'], ['Hours', 'c. 260']] },
  { id: 'earrings', name: 'Girandole de Versailles', period: 'Georgian · France, 1770s', build: buildEarrings,
    desc: 'The girandole was the earring of the court of Louis XVI: a cluster, a bow and three swinging drops. Ours move as the old ones did, on hinges too fine to see.',
    spec: [['Pearls', '6 natural drops'], ['Diamonds', '2 × 12 round brilliants'], ['Metal', '18k gold'], ['Hours', 'c. 340']] },
  { id: 'brooch', name: 'Navratna Brooch', period: 'Mughal · Jaipur', build: buildBrooch,
    desc: 'Nine gems for the nine celestial bodies, arranged as the old texts prescribe: the ruby sun at the centre, surrounded by its planets, set on a lotus of 22k gold with an enamel garden.',
    spec: [['Centre', 'Burmese ruby'], ['Gems', 'Nine, per Jyotish order'], ['Metal', '22k gold, meenakari'], ['Hours', 'c. 480']] },
];
