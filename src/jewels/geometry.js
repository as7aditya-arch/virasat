import * as THREE from 'three';

/* ---------- helpers ---------- */
function fromTris(tris) {
  const pos = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => t.forEach((v, j) => pos.set(v, i * 9 + j * 3)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals(); // non-indexed => flat facets
  return g;
}
const polar = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];

/* Round brilliant: 57 facets. Girdle radius 1, table up (+Y). */
export function brilliantGeometry({ aspect = [1, 1], pointed = 0 } = {}) {
  const hg = 0.025, tableR = 0.56, crownTan = Math.tan(THREE.MathUtils.degToRad(34.5));
  const pavDepth = 0.86;
  const crownY = r => hg + (1 - r) * crownTan;
  const pavY = r => -hg - (1 - r) * pavDepth;
  const tris = [];
  const T = [], S = [], G = [], Gb = [], Q = [];
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    T.push(polar(a, tableR, crownY(tableR)));
    S.push(polar(a + Math.PI / 8, 0.76, crownY(0.76)));
    Q.push(polar(a + Math.PI / 8, 0.42, pavY(0.42)));
  }
  for (let j = 0; j < 16; j++) {
    const a = j * Math.PI / 8;
    G.push(polar(a, 1, hg));
    Gb.push(polar(a, 1, -hg));
  }
  const top = [0, crownY(tableR), 0];
  const cul = [0, -hg - pavDepth, 0];
  for (let k = 0; k < 8; k++) {
    const k1 = (k + 1) % 8;
    tris.push([top, T[k1], T[k]]);                     // table
    tris.push([T[k], T[k1], S[k]]);                    // star
    tris.push([T[k], S[k], G[(2 * k) % 16]]);          // kite (bezel) half
    tris.push([T[k1], G[(2 * k + 2) % 16], S[k]]);     // kite other half
    tris.push([S[k], G[(2 * k + 1) % 16], G[(2 * k) % 16]]);   // upper girdle
    tris.push([S[k], G[(2 * k + 2) % 16], G[(2 * k + 1) % 16]]);
    // pavilion
    tris.push([cul, Q[k], Q[k1]]);
    tris.push([Q[k], Gb[(2 * k) % 16], Gb[(2 * k + 1) % 16]]);
    tris.push([Q[k], Gb[(2 * k + 1) % 16], Gb[(2 * k + 2) % 16]]);
    tris.push([Q[k], Gb[(2 * k + 2) % 16], Q[k1]]);
  }
  for (let j = 0; j < 16; j++) { // girdle
    const j1 = (j + 1) % 16;
    tris.push([G[j], G[j1], Gb[j]]);
    tris.push([G[j1], Gb[j1], Gb[j]]);
  }
  // winding: ensure outward normals
  const g = fromTris(tris.map(t => [t[0], t[2], t[1]]));
  fixWinding(g);
  if (pointed) { // pear: pull one side into a point
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      if (x > 0) {
        const f = x; // 0..1
        p.setX(i, x * (1 + pointed * f));
        p.setZ(i, z * (1 - f * f * 0.85));
      }
    }
    g.computeVertexNormals();
  }
  g.scale(aspect[0], 1, aspect[1]);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/* Generic step cut (emerald / baguette / asscher). */
export function stepCutGeometry({ w = 1.4, d = 1, corner = 0.22, crown = [[1, 0.03], [0.9, 0.13], [0.8, 0.2], [0.7, 0.24]], pav = [[1, -0.03], [0.8, -0.28], [0.55, -0.52], [0.25, -0.74]] } = {}) {
  const outline = (s) => {
    const hw = w * s, hd = d * s, c = corner * s;
    return [[hw - c, -hd], [hw, -hd + c], [hw, hd - c], [hw - c, hd], [-hw + c, hd], [-hw, hd - c], [-hw, -hd + c], [-hw + c, -hd]];
  };
  const rings = [];
  for (let i = crown.length - 1; i >= 0; i--) rings.push(outline(crown[i][0]).map(([x, z]) => [x, crown[i][1], z]));
  for (const [s, y] of pav) rings.push(outline(s).map(([x, z]) => [x, y, z]));
  const tris = [];
  const n = 8;
  // table cap
  const top = rings[0];
  const c0 = [0, top[0][1], 0];
  for (let i = 0; i < n; i++) tris.push([c0, top[(i + 1) % n], top[i]]);
  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r], B = rings[r + 1];
    for (let i = 0; i < n; i++) {
      const i1 = (i + 1) % n;
      tris.push([A[i], A[i1], B[i]]);
      tris.push([A[i1], B[i1], B[i]]);
    }
  }
  const last = rings[rings.length - 1];
  const keel = [0, last[0][1] - 0.12, 0];
  for (let i = 0; i < n; i++) tris.push([keel, last[i], last[(i + 1) % n]]);
  const g = fromTris(tris);
  fixWinding(g);
  // normalise so that the larger half-width is 1
  const s = 1 / Math.max(w, d);
  g.scale(s, s, s);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/* Cabochon dome (Mughal style) */
export function cabochonGeometry({ aspect = [1, 1], height = 0.55 } = {}) {
  const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(aspect[0], height, aspect[1]);
  return g;
}

function fixWinding(g) {
  // flip any triangle whose normal points toward the centroid
  const p = g.attributes.position;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(m.subVectors(a, b));
    m.copy(a).add(b).add(c).divideScalar(3);
    if (n.dot(m) < 0) {
      p.setXYZ(i + 1, c.x, c.y, c.z);
      p.setXYZ(i + 2, b.x, b.y, b.z);
    }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}

/* Metal settings */
export function colletGeometry(radius = 1, depth = 0.9, aspect = [1, 1], wall = 0.08) {
  // a cup that holds the stone from girdle down
  const pts = [];
  const r = radius;
  pts.push(new THREE.Vector2(r * 0.25, -depth));
  pts.push(new THREE.Vector2(r * 0.55, -depth * 0.95));
  pts.push(new THREE.Vector2(r * 0.95, -depth * 0.45));
  pts.push(new THREE.Vector2(r + wall * 0.6, -0.04));
  pts.push(new THREE.Vector2(r + wall, 0.06));
  pts.push(new THREE.Vector2(r + wall * 0.7, 0.11));
  pts.push(new THREE.Vector2(r - wall * 0.15, 0.1));
  pts.push(new THREE.Vector2(r * 0.97, 0.02));
  pts.push(new THREE.Vector2(r * 0.88, -0.25));
  const g = new THREE.LatheGeometry(pts, 64);
  g.scale(aspect[0], 1, aspect[1]);
  g.computeVertexNormals();
  return g;
}

export function prongGeometry(len = 0.5, rad = 0.05) {
  const g = new THREE.CapsuleGeometry(rad, len, 4, 10);
  return g;
}

export function beadedRim(radius = 1, count = 32, bead = 0.06, aspect = [1, 1]) {
  // millegrain border
  const geos = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const s = new THREE.SphereGeometry(bead, 10, 8);
    s.translate(Math.cos(a) * radius * aspect[0], 0, Math.sin(a) * radius * aspect[1]);
    geos.push(s);
  }
  return mergeGeos(geos);
}

export function mergeGeos(geos) {
  // minimal merge (position + normal + uv) for non-indexed/ indexed inputs
  const parts = geos.map(g => g.index ? g.toNonIndexed() : g);
  let total = 0; parts.forEach(g => total += g.attributes.position.count);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

/* Hinge knuckle: barrel + pin */
export function hingeGeometry(len = 0.3, r = 0.05) {
  const barrel = new THREE.CylinderGeometry(r, r, len, 20, 1);
  barrel.rotateZ(Math.PI / 2);
  const caps = [-1, 1].map(s => { const c = new THREE.SphereGeometry(r * 0.75, 12, 8); c.translate(s * len / 2, 0, 0); return c; });
  return mergeGeos([barrel, ...caps]);
}
