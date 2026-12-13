import * as THREE from 'three';

/*
 * Physically-inspired gemstone shader.
 * Light enters through the crown, bounces off the analytic pavilion facets with
 * total internal reflection, and exits with per-channel refraction (dispersion /
 * "fire"). Gem geometry is authored table-up (+Y), girdle radius 1.
 */

const vert = /* glsl */ `
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vCam;
void main(){
  vPos = position;
  vNormal = normal;
  vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const frag = /* glsl */ `
uniform sampler2D envMap;
uniform mat4 modelMatrix;
uniform float envRot;
uniform float ior;
uniform float disp;
uniform vec3 gemColor;
uniform float absorption;
uniform float pavAngle;
uniform float crownAngle;
uniform float sectors;
uniform float envIntensity;
uniform float highlight;
uniform float opacity;
uniform float tableR;
uniform vec2 aspect;
uniform float pavDepth;
uniform float crownH;
uniform float cabochon;
uniform float contrast;
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vCam;
#define PI 3.14159265359

vec3 env(vec3 dObj){
  vec3 d = normalize(mat3(modelMatrix) * dObj);
  float c = cos(envRot), s = sin(envRot);
  d = vec3(c*d.x - s*d.z, d.y, s*d.x + c*d.z);
  vec2 uv = vec2(atan(d.z, d.x) * (0.5/PI) + 0.5, asin(clamp(d.y, -1.0, 1.0)) / PI + 0.5);
  vec3 e = texture2D(envMap, uv).rgb;
  e = min(e, vec3(5.0));
  float l = dot(e, vec3(0.3, 0.59, 0.11));
  e *= pow(clamp(l / 0.85, 0.0, 1.0), contrast - 1.0);
  return e;
}

float schlick(float cosT, float n){
  float r0 = (n - 1.0) / (n + 1.0); r0 *= r0;
  return r0 + (1.0 - r0) * pow(1.0 - clamp(cosT, 0.0, 1.0), 5.0);
}

// exit distance of a ray from inside the cone r = A + B*y
float coneExit(vec3 p, vec3 d, float A, float B){
  float a = d.x*d.x + d.z*d.z - B*B*d.y*d.y;
  float k = A + B*p.y;
  float b = 2.0*(p.x*d.x + p.z*d.z - B*d.y*k);
  float c = p.x*p.x + p.z*p.z - k*k;
  float best = 1e5;
  if (abs(a) < 1e-6) { if (abs(b) > 1e-6) { float t = -c/b; if (t > 1e-4) best = t; } return best; }
  float disc = b*b - 4.0*a*c;
  if (disc < 0.0) return best;
  float sq = sqrt(disc);
  float t1 = (-b - sq) / (2.0*a), t2 = (-b + sq) / (2.0*a);
  if (t1 > 1e-4 && A + B*(p.y + t1*d.y) > 0.0) best = t1;
  if (t2 > 1e-4 && t2 < best && A + B*(p.y + t2*d.y) > 0.0) best = t2;
  return best;
}

// trace an internal ray to the gem surface; move p there, return the outward facet normal
vec3 facet(inout vec3 p, vec3 d){
  const float hg = 0.025;
  vec3 P = vec3(p.x / aspect.x, p.y, p.z / aspect.y);
  vec3 D = vec3(d.x / aspect.x, d.y, d.z / aspect.y);
  float kp = tan(pavAngle), kc = tan(crownAngle);
  float tP = coneExit(P, D, 1.0 + hg/kp, 1.0/kp);
  float tC = cabochon > 0.5 ? 1e5 : coneExit(P, D, 1.0 + hg/kc, -1.0/kc);
  float yT = hg + (1.0 - tableR) * kc;
  float tT = D.y > 1e-5 ? (yT - P.y) / D.y : 1e5;
  if (cabochon > 0.5) {
    // ellipsoid dome x^2+z^2+(y/0.55)^2 = 1
    vec3 Ps = vec3(P.x, P.y/0.55, P.z), Ds = vec3(D.x, D.y/0.55, D.z);
    float a = dot(Ds,Ds), b = 2.0*dot(Ps,Ds), c = dot(Ps,Ps) - 1.0;
    float disc = max(b*b - 4.0*a*c, 0.0);
    tT = (-b + sqrt(disc)) / (2.0*a);
    tP = D.y < -1e-5 ? (0.0 - P.y) / D.y : 1e5;
  }
  float a2 = D.x*D.x + D.z*D.z, b2 = 2.0*(P.x*D.x + P.z*D.z), c2 = P.x*P.x + P.z*P.z - 1.0;
  float tG = a2 > 1e-6 ? (-b2 + sqrt(max(b2*b2 - 4.0*a2*c2, 0.0))) / (2.0*a2) : 1e5;
  float t = min(min(tP, tC), min(tT, tG));
  t = max(t, 1e-3);
  vec3 Q = P + D * t;
  p = vec3(Q.x * aspect.x, Q.y, Q.z * aspect.y);
  float r = length(Q.xz);
  float az = atan(Q.z, Q.x);
  float seg = 2.0 * PI / sectors;
  float azq = (floor(az / seg) + 0.5) * seg;
  vec3 n;
  if (cabochon > 0.5) {
    if (t == tP) n = vec3(0.0, -1.0, 0.0);
    else n = normalize(vec3(Q.x, Q.y / (0.55*0.55), Q.z));
  } else if (t == tT) {
    n = vec3(0.0, 1.0, 0.0);
  } else if (t == tG) {
    n = vec3(cos(azq * 0.5 + az * 0.5), 0.0, sin(azq * 0.5 + az * 0.5));
  } else if (t == tP) {
    // pavilion mains near the culet, lower-girdle facets split in two near the girdle
    bool lower = r > 0.55;
    float a = pavAngle + (lower ? 0.035 : 0.0);
    float azz = lower ? azq + seg * 0.25 * (fract(az / seg) > 0.5 ? 1.0 : -1.0) : azq;
    n = vec3(sin(a)*cos(azz), -cos(a), sin(a)*sin(azz));
  } else {
    bool upper = r > 0.82;
    float a = crownAngle + (upper ? 0.1 : -0.06);
    float azz = upper ? azq + seg * 0.25 * (fract(az / seg) > 0.5 ? 1.0 : -1.0) : azq + seg * 0.5;
    n = vec3(sin(a)*cos(azz), cos(a), sin(a)*sin(azz));
  }
  n.xz /= aspect;
  return normalize(n);
}

float traceCh(vec3 p0, vec3 vin, vec3 N, float eta, int ch){
  vec3 d = refract(vin, N, 1.0 / eta);
  vec3 p = p0;
  float thr = 1.0 - schlick(dot(-vin, N), eta);
  float acc = 0.0;
  float path = 0.0;
  for (int i = 0; i < 5; i++){
    vec3 pp = p;
    vec3 nf = facet(p, d);
    path += length(p - pp);
    float cosi = dot(d, nf);
    vec3 o = refract(d, -nf, eta);
    float absorb = exp(-absorption * path * (1.0 - gemColor[ch]) * 3.0) * mix(1.0, gemColor[ch], 0.35);
    if (dot(o, o) > 0.0) {
      float F = schlick(cosi, eta);
      acc += thr * (1.0 - F) * env(o)[ch] * absorb;
      thr *= F;
    }
    d = reflect(d, -nf);
    if (thr < 0.02) break;
  }
  // leftover energy: ambient body colour
  acc += thr * 0.03 * gemColor[ch];
  return acc;
}

void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vCam - vPos);
  if (dot(N, V) < 0.0) N = -N;
  vec3 vin = -V;
  float Fs = schlick(dot(N, V), ior);
  vec3 refl = env(reflect(vin, N));
  vec3 inner = vec3(
    traceCh(vPos, vin, N, ior - disp, 0),
    traceCh(vPos, vin, N, ior, 1),
    traceCh(vPos, vin, N, ior + disp, 2)
  );
  vec3 col = (Fs * refl + inner) * envIntensity;
  col += highlight * vec3(1.0, 0.82, 0.45) * 0.25;
  gl_FragColor = vec4(col, opacity);
}`;

export function createGemMaterial(envTex, opts = {}) {
  const o = {
    ior: 2.42, dispersion: 0.044, color: new THREE.Color(1, 1, 1), absorption: 0,
    pavilion: 40.75, crown: 34.5, sectors: 16, envIntensity: 1.0, tableR: 0.56,
    aspect: [1, 1], pavDepth: 0.86, crownH: 0.32, cabochon: false, contrast: 1.0, ...opts,
  };
  const m = new THREE.ShaderMaterial({
    uniforms: {
      envMap: { value: envTex },
      envRot: { value: 0 },
      ior: { value: o.ior },
      disp: { value: o.dispersion },
      gemColor: { value: o.color },
      absorption: { value: o.absorption },
      pavAngle: { value: THREE.MathUtils.degToRad(o.pavilion) },
      crownAngle: { value: THREE.MathUtils.degToRad(o.crown) },
      sectors: { value: o.sectors },
      envIntensity: { value: o.envIntensity },
      highlight: { value: 0 },
      opacity: { value: 1 },
      tableR: { value: o.tableR },
      aspect: { value: new THREE.Vector2(...o.aspect) },
      pavDepth: { value: o.pavDepth },
      crownH: { value: o.crownH },
      cabochon: { value: o.cabochon ? 1 : 0 },
      contrast: { value: o.contrast },
    },
    vertexShader: vert,
    fragmentShader: frag,
    transparent: true,
  });
  m.userData.isGem = true;
  return m;
}

export const GEMS = {
  diamond: { ior: 2.42, dispersion: 0.044, color: new THREE.Color(1, 1, 1), absorption: 0 },
  ruby: { ior: 1.77, dispersion: 0.018, color: new THREE.Color(1.0, 0.03, 0.12), absorption: 1.3, pavilion: 43, crown: 36, envIntensity: 2.4 },
  emerald: { ior: 1.58, dispersion: 0.012, color: new THREE.Color(0.03, 0.75, 0.35), absorption: 1.6, pavilion: 45, crown: 38, envIntensity: 2.4, sectors: 8 },
  sapphire: { ior: 1.77, dispersion: 0.018, color: new THREE.Color(0.08, 0.2, 0.95), absorption: 1.7, pavilion: 43, crown: 36, envIntensity: 1.6 },
  yellowSapphire: { ior: 1.77, dispersion: 0.018, color: new THREE.Color(1.0, 0.78, 0.12), absorption: 1.0, pavilion: 43, crown: 36, envIntensity: 1.5 },
  hessonite: { ior: 1.74, dispersion: 0.02, color: new THREE.Color(0.95, 0.42, 0.1), absorption: 1.2, pavilion: 43, crown: 36, envIntensity: 1.5 },
  catseye: { ior: 1.75, dispersion: 0.01, color: new THREE.Color(0.85, 0.75, 0.35), absorption: 1.0, cabochon: true, envIntensity: 1.4 },
};
