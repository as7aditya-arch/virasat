import * as THREE from 'three';

/*
 * A jeweller's photo studio as an HDR equirect map: near-black room with
 * hard softboxes, strip lights and a warm key. Diamonds look like diamonds
 * only when they have darkness to contrast against.
 */
let cached = null;
export function gemStudioEnv() {
  if (cached) return cached;
  const W = 1024, H = 512;
  const data = new Float32Array(W * H * 4);
  // lights: [azimuth deg, elevation deg, width deg, height deg, intensity, [r,g,b], softness]
  const lights = [
    [0, 35, 40, 26, 9, [1, 1, 1], 0.08],
    [70, 20, 18, 50, 7, [1, 0.96, 0.9], 0.05],
    [-75, 15, 14, 60, 7, [0.92, 0.95, 1], 0.05],
    [180, 50, 60, 18, 5, [1, 1, 1], 0.1],
    [130, -5, 10, 40, 6, [1, 0.88, 0.7], 0.04],
    [-140, 0, 10, 40, 5, [0.9, 0.93, 1], 0.04],
    [30, 70, 30, 12, 8, [1, 1, 1], 0.06],
    [-30, -30, 22, 10, 3, [1, 0.92, 0.8], 0.08],
    [100, 60, 8, 8, 14, [1, 1, 1], 0.02],
    [-100, 45, 6, 6, 14, [1, 1, 1], 0.02],
    [160, 10, 5, 5, 16, [1, 1, 1], 0.02],
    [-20, 10, 4, 4, 18, [1, 1, 1], 0.02],
  ];
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < H; y++) {
    const el = (y / (H - 1) - 0.5) * 180; // -90..90
    for (let x = 0; x < W; x++) {
      const az = (x / (W - 1) - 0.5) * 360;
      // base: deep studio dark with faint warm floor bounce and cool ceiling
      let r = 0.012, g = 0.014, b = 0.022;
      if (el < -10) { const f = sstep(-10, -60, el) * 0.06; r += f * 1.0; g += f * 0.85; b += f * 0.6; }
      if (el > 40) { const f = sstep(40, 90, el) * 0.05; r += f * 0.8; g += f * 0.9; b += f * 1.1; }
      for (const [laz, lel, lw, lh, I, c, soft] of lights) {
        let dAz = az - laz; dAz = ((dAz + 540) % 360) - 180;
        const ux = Math.abs(dAz) / (lw / 2), uy = Math.abs(el - lel) / (lh / 2);
        const m = Math.max(ux, uy);
        if (m < 1 + soft * 4) {
          const f = 1 - sstep(1 - soft, 1 + soft, m);
          r += I * f * c[0]; g += I * f * c[1]; b += I * f * c[2];
        }
      }
      const i = (y * W + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 1;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  cached = tex;
  return tex;
}
