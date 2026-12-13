import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { gsap } from 'gsap';
import { loadStudio, setMetal } from '../jewels/materials.js';
import { COLLECTION } from '../jewels/pieces.js';

/* The private salon: one piece at a time, on a marble plinth, under a jeweller's light. */
export async function createSalon(R, dom) {
  const { renderer } = R;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040916);
  const studio = await loadStudio();
  const pm = new THREE.PMREMGenerator(renderer);
  const envRT = pm.fromEquirectangular(studio);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.05, 80);
  camera.position.set(0, 1, 7);
  window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); });

  // velvet backdrop (navy) with soft light pool
  const back = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { warm: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float warm; varying vec3 vP; void main(){ float f = smoothstep(-0.2, 0.9, vP.z) * smoothstep(-0.6, 0.3, vP.y);
      vec3 base = mix(vec3(0.006,0.012,0.035), vec3(0.04,0.07,0.16), f*f);
      base = mix(base, base*vec3(1.6,1.05,0.6), warm);
      gl_FragColor = vec4(base, 1.0); }`,
  }));
  scene.add(back);
  // plinth
  const marbleT = new THREE.TextureLoader().load('/tex/marble_01_diff.jpg'); marbleT.colorSpace = THREE.SRGBColorSpace;
  const plinth = new THREE.Group(); scene.add(plinth);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.18, 96), new THREE.MeshStandardMaterial({ map: marbleT, color: 0x141c33, roughness: 0.14, envMapIntensity: 0.35 }));
  top.position.y = -1.3; plinth.add(top);
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.03, 12, 128), new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: 1, roughness: 0.3 }));
  ringG.rotation.x = Math.PI / 2; ringG.position.y = -1.21; plinth.add(ringG);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.9, 6, 64), new THREE.MeshStandardMaterial({ color: 0x0a1229, roughness: 0.5 }));
  col.position.y = -4.4; plinth.add(col);

  const key = new THREE.SpotLight(0xffffff, 22, 30, 0.42, 0.7, 1.2); key.position.set(3, 7, 6); scene.add(key, key.target);
  const rim = new THREE.SpotLight(0xb8c8ff, 25, 30, 0.5, 0.8, 1.2); rim.position.set(-5, 4, -4); scene.add(rim, rim.target);
  const candle = new THREE.PointLight(0xff8a3a, 0, 12, 1.6); candle.position.set(1.8, 0.4, 2.2); scene.add(candle);

  const controls = new OrbitControls(camera, dom.section);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enableZoom = false; controls.enablePan = false;
  controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.75;
  controls.rotateSpeed = 0.6;
  let interacting = false;
  controls.addEventListener('start', () => { interacting = true; document.getElementById('cursor')?.classList.add('drag'); });
  controls.addEventListener('end', () => { interacting = false; document.getElementById('cursor')?.classList.remove('drag'); });

  /* pieces */
  const turn = new THREE.Group(); scene.add(turn);
  const built = COLLECTION.map(c => null);
  let current = -1, metal = 'gold22', light = 'day', keyBase = 22;
  function getPiece(i) { if (!built[i]) built[i] = COLLECTION[i].build(); return built[i]; }

  function show(i) {
    if (i === current) return;
    const prev = current >= 0 ? built[current] : null;
    current = i;
    const p = getPiece(i);
    p.userData.metals.forEach(m => setMetal(m, metal));
    if (prev) gsap.to(prev.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.6, ease: 'power3.in', onComplete: () => turn.remove(prev) });
    p.scale.setScalar(0.001); turn.add(p);
    gsap.to(p.scale, { x: 1, y: 1, z: 1, duration: 1.1, delay: prev ? 0.45 : 0, ease: 'expo.out' });
    if (p.userData.frame.sway) turn.rotation.y = -0.9; else gsap.fromTo(turn.rotation, { y: turn.rotation.y - 1.4 }, { y: turn.rotation.y, duration: 1.8, ease: 'expo.out' });
    const f = p.userData.frame;
    const narrow = camera.aspect < 0.9;
    const pos = new THREE.Vector3(...f.pos).multiplyScalar(narrow ? 1.5 : 1);
    gsap.to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: 1.6, ease: 'expo.inOut' });
    gsap.to(controls.target, { x: f.look[0], y: f.look[1] - (narrow ? 0.4 : 0), z: f.look[2], duration: 1.6, ease: 'expo.inOut' });
    key.target.position.set(...f.look);
    keyBase = f.key ?? 22;
    gsap.to(key, { intensity: light === 'candle' ? keyBase * 0.55 : keyBase, duration: 1.2 });
    gsap.to(plinth.position, { y: f.plinth ?? 0, duration: 1.6, ease: 'expo.inOut' });
  }
  function setMetalKind(k) { metal = k; if (current >= 0) built[current].userData.metals.forEach(m => setMetal(m, k)); }
  function setLight(k) {
    light = k;
    const c = k === 'candle';
    gsap.to(key.color, { r: 1, g: c ? 0.72 : 1, b: c ? 0.42 : 1, duration: 1 });
    gsap.to(key, { intensity: c ? keyBase * 0.55 : keyBase, duration: 1 });
    gsap.to(rim, { intensity: c ? 4 : 25, duration: 1 });
    gsap.to(candle, { intensity: c ? 14 : 0, duration: 1 });
    gsap.to(scene, { environmentIntensity: c ? 0.35 : 0.9, duration: 1 });
    gsap.to(back.material.uniforms.warm, { value: c ? 1 : 0, duration: 1 });
  }

  /* ---- loupe: a magnified, lens-distorted view under the cursor ---- */
  const LOUPE = 240, ZOOM = 3.4;
  const loupeRT = new THREE.WebGLRenderTarget(LOUPE * 2, LOUPE * 2, { type: THREE.HalfFloatType, samples: 4 });
  const ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: loupeRT.texture } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D tex; varying vec2 vUv;
      void main(){
        vec2 c = vUv - 0.5; float r = length(c) * 2.0;
        if (r > 1.0) discard;
        vec2 uv = 0.5 + c * (0.82 + 0.18 * r * r);
        vec3 col = texture2D(tex, uv).rgb;
        col *= 1.0 - smoothstep(0.75, 1.0, r) * 0.6;
        float ring = smoothstep(0.93, 0.955, r) * (1.0 - smoothstep(0.975, 1.0, r));
        col = mix(col, vec3(0.95, 0.75, 0.38) * 1.4, ring);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthTest: false, depthWrite: false,
  });
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lensMat);
  const lensScene = new THREE.Scene(); lensScene.add(lens);
  let loupeOn = false;
  const ptr = { x: -9999, y: -9999, inside: false };
  dom.section.addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.inside = true; });
  dom.section.addEventListener('pointerleave', () => { ptr.inside = false; });

  function renderLoupe() {
    if (!loupeOn || !ptr.inside) return;
    const W = window.innerWidth, H = window.innerHeight;
    const w = LOUPE / ZOOM;
    camera.setViewOffset(W, H, ptr.x - w / 2, ptr.y - w / 2, w, w);
    renderer.setRenderTarget(loupeRT);
    renderer.clear();
    renderer.render(scene, camera);
    camera.clearViewOffset();
    renderer.setRenderTarget(null);
    ortho.left = 0; ortho.right = W; ortho.top = H; ortho.bottom = 0; ortho.updateProjectionMatrix();
    lens.position.set(ptr.x, H - ptr.y, 0); lens.scale.set(LOUPE, LOUPE, 1);
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.render(lensScene, ortho);
    renderer.autoClear = ac;
  }

  let t0 = 0;
  return {
    scene, camera, show, setMetal: setMetalKind, setLight,
    setLoupe(v) { loupeOn = v; },
    get loupe() { return loupeOn; },
    update(t, mouseS) {
      const dt = t - t0; t0 = t;
      const sway = current >= 0 && built[current].userData.frame.sway;
      if (!interacting) {
        if (sway) turn.rotation.y += (Math.sin(t * 0.3) * sway - turn.rotation.y) * Math.min(1, dt * 1.5);
        else turn.rotation.y += dt * 0.18;
      }
      controls.update();
      if (current >= 0) {
        const p = built[current];
        p.position.y = Math.sin(t * 0.8) * 0.04;
        p.userData.gems.forEach(g => (g.uniforms.envRot.value = t * 0.15 + mouseS.x * 0.8));
      }
      if (light === 'candle') candle.intensity = 14 * (0.85 + Math.sin(t * 11) * 0.06 + Math.sin(t * 27) * 0.05 + (Math.random() - 0.5) * 0.06);
    },
    afterRender: renderLoupe,
  };
}
