import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

let envPromise = null;
/** Loads the studio HDR once. Returns { equirect, pmrem(renderer) } */
export function loadStudio() {
  if (!envPromise) {
    envPromise = new HDRLoader().loadAsync('/hdr/studio.hdr').then(tex => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      return tex;
    });
  }
  return envPromise;
}

const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);

export const METALS = {
  gold22: { color: lin(1.0, 0.70, 0.30), roughness: 0.16, label: '22k Yellow Gold' },
  gold18: { color: lin(0.98, 0.76, 0.42), roughness: 0.14, label: '18k Yellow Gold' },
  platinum: { color: lin(0.80, 0.80, 0.82), roughness: 0.12, label: 'Platinum' },
  rose: { color: lin(0.98, 0.62, 0.50), roughness: 0.15, label: '18k Rose Gold' },
};

let microNormal = null;
function hammeredNormal() {
  if (microNormal) return microNormal;
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(128,128,255)'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const px = Math.random() * s, py = Math.random() * s, r = 3 + Math.random() * 9;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    const dx = (Math.random() - 0.5) * 50, dy = (Math.random() - 0.5) * 50;
    g.addColorStop(0, `rgba(${128 + dx},${128 + dy},255,0.35)`);
    g.addColorStop(1, 'rgba(128,128,255,0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  microNormal = new THREE.CanvasTexture(c);
  microNormal.wrapS = microNormal.wrapT = THREE.RepeatWrapping;
  microNormal.repeat.set(3, 3);
  return microNormal;
}

export function metalMaterial(kind = 'gold22') {
  const m = METALS[kind];
  return new THREE.MeshPhysicalMaterial({
    color: m.color.clone(), metalness: 1, roughness: m.roughness,
    normalMap: hammeredNormal(), normalScale: new THREE.Vector2(0.06, 0.06),
    envMapIntensity: 1.15, transparent: true,
  });
}

export function setMetal(mat, kind) {
  const m = METALS[kind];
  mat.color.copy(m.color); mat.roughness = Math.max(m.roughness, mat.userData.minRough || 0);
}

export function pearlMaterial(tint = [0.93, 0.90, 0.84]) {
  return new THREE.MeshPhysicalMaterial({
    color: lin(...tint), roughness: 0.22, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.12,
    sheen: 1, sheenColor: lin(1.0, 0.85, 0.9), sheenRoughness: 0.35,
    iridescence: 0.55, iridescenceIOR: 1.45, iridescenceThicknessRange: [250, 650],
    envMapIntensity: 1.0, transparent: true,
  });
}

export function coralMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: lin(0.75, 0.12, 0.06), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2,
    transparent: true, envMapIntensity: 0.9,
  });
}

export function enamelMaterial(c = [0.02, 0.12, 0.05]) {
  // guilloché / meenakari enamel
  return new THREE.MeshPhysicalMaterial({
    color: lin(...c), roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03,
    transmission: 0, transparent: true, envMapIntensity: 1.0,
  });
}
