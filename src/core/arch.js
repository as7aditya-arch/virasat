/*
 * Rajput / Mughal cusped (multifoil) pointed arch.
 * Returns an array of [x, y] from bottom-left, up over the arch, down to bottom-right.
 */
export function archPoints({ w = 4, spring = 5, rise = 2.4, lobes = 9, depth = 0.25, samples = 360, cusped = true, base = 0 } = {}) {
  const half = w / 2;
  const h = Math.max(rise, half + 0.001);
  const c = (h * h - half * half) / w; // centre offset of each arc
  const R = half + c;
  const pts = [];
  pts.push([-half, base]);
  pts.push([-half, spring]);
  const a0 = Math.PI, a1 = Math.atan2(h, -c);
  const n = samples;
  const arc = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + (a1 - a0) * t;
    arc.push({ x: c + Math.cos(a) * R, y: spring + Math.sin(a) * R, nx: -Math.cos(a), ny: -Math.sin(a) });
  }
  const right = arc.slice().reverse().map(p => ({ x: -p.x, y: p.y, nx: -p.nx, ny: p.ny }));
  const all = arc.concat(right.slice(1));
  const total = all.length - 1;
  all.forEach((p, i) => {
    let off = 0;
    if (cusped) {
      const u = i / total;
      const f = (u * lobes) % 1;
      const k = 2 * f - 1;
      off = depth * (1 - Math.sqrt(Math.max(0, 1 - k * k)));
      // soften the very ends at the springing
      const edge = Math.min(u, 1 - u) * lobes;
      if (edge < 0.5) off *= edge * 2;
    }
    pts.push([p.x + p.nx * off, p.y + p.ny * off]);
  });
  pts.push([half, spring]);
  pts.push([half, base]);
  // drop consecutive duplicates (they break bevels / triangulation)
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) out.push(p);
  }
  return out;
}

/* SVG path for CSS clip-paths / ornaments in a [0..1] box (y down) */
export function archSVGPath(opts = {}, vw = 100, vh = 140, pad = 0) {
  const pts = archPoints({ w: 1, spring: 0.62, rise: 0.38, lobes: 7, depth: 0.045, samples: 160, ...opts });
  const maxY = Math.max(...pts.map(p => p[1]));
  const sx = (vw - pad * 2), sy = (vh - pad * 2) / maxY;
  return 'M' + pts.map(([x, y]) => `${(pad + (x + 0.5) * sx).toFixed(2)},${(vh - pad - y * sy).toFixed(2)}`).join(' L') + ' Z';
}
