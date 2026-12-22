import { CELL, HASH } from '@/lib/noise'

/**
 * Tempo's alternative backgrounds (Space, Black hole), for the B-key comparison switch on desktop.
 * Kept in their own module so a phone never downloads or parses them; Tempo.tsx imports this lazily.
 */
/* ── alternative pictures, for comparison ───────────────────────────────────────────────────────
   Same inputs as the ribbons (time, the beat's kick, the palette), so every one of them kicks and
   changes colour on the beat. The page always starts on RIBBONS, the original. See the switch below. */
const HEAD = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uT; uniform float uKick; uniform float uHue;
uniform vec3 uBase; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uHot;
${HASH}
float noise(vec2 p){ ${CELL} f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<4;i++){ v += a*noise(p); p = p*2.03 + 9.7; a *= 0.5; } return v; }
vec3 ramp(float k){ k = fract(k); return k < 0.5 ? mix(uA, uB, k * 2.0) : mix(uB, uC, (k - 0.5) * 2.0); }
vec2 beat(vec2 uv){
  float d = length(uv);
  float ring = sin(d * 16.0 - (1.0 - uKick) * 14.0) * exp(-abs(d - (1.0 - uKick) * 1.3) * 5.0);
  return uv + normalize(uv + 1e-4) * ring * 0.06 * uKick;
}
vec3 pool(vec3 col, vec2 uv){
  float p = smoothstep(0.0, 0.9, length(uv * vec2(0.7, 1.3)));
  return mix(mix(col, uBase, 0.5), col, p);
}
`
// SPACE: a deep-space plate. Nebula clouds, two layers of stars drifting at different depths, a
// bright star with spikes that flares on the beat, and a planet's limb catching the light.
export const FRAG_SPACE = HEAD + /* glsl */ `
float stars(vec2 uv, float scale, float seed, float t){
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float h = hash(id + seed);
  vec2 off = (vec2(hash(id + seed + 1.7), hash(id + seed + 3.1)) - 0.5) * 0.6;
  float d = length(f - off);
  float tw = 0.65 + 0.35 * sin(t * (0.8 + h * 2.5) + h * 40.0);
  return step(0.80, h) * exp(-d * d * (260.0 + h * 700.0)) * tw * (0.45 + h);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float lum = dot(uBase, vec3(0.333));
  float t = uT * 0.03;
  // nebula
  vec2 p = uv * 1.2 + vec2(t, -t * 0.5);
  float n1 = fbm(p + 1.4 * vec2(fbm(p * 1.3 + 4.0), fbm(p * 1.3 - 2.0)));
  float n2 = fbm(p * 2.2 - vec2(t * 1.5, 0.0) + 7.0);
  vec3 col = uBase;
  col = mix(col, ramp(n1 * 1.1 + uHue), smoothstep(0.30, 1.05, n1) * smoothstep(0.30, 1.05, n1) * (0.50 + 0.18 * uKick));
  col = mix(col, ramp(n2 + 0.5 + uHue), smoothstep(0.45, 1.0, n2) * 0.14);
  // stars, in the colour that reads on the page: bright on dark, ink on light
  vec3 sc = lum > 0.5 ? uC * 0.35 : uHot;
  float st = stars(uv + vec2(uT * 0.004, 0.0), 14.0, 1.0, uT) + stars(uv + vec2(uT * 0.009, 0.0), 30.0, 9.0, uT) * 0.8;
  col += sc * st * (lum > 0.5 ? -0.0 : 1.0);
  col = lum > 0.5 ? mix(col, sc, clamp(st, 0.0, 1.0)) : col;
  // the bright star, upper right, with spikes
  vec2 sp = uv - vec2(0.62, 0.28);
  float sd = length(sp);
  float flare = exp(-sd * 18.0) * 0.9 + exp(-abs(sp.x) * 90.0) * exp(-abs(sp.y) * 5.0) * 0.6 + exp(-abs(sp.y) * 90.0) * exp(-abs(sp.x) * 5.0) * 0.6;
  col = lum > 0.5 ? mix(col, sc, clamp(flare * (0.5 + uKick), 0.0, 0.9)) : col + uHot * flare * (0.45 + 0.9 * uKick);
  // a planet, bottom left, lit from the upper right
  vec2 pc = uv - vec2(-0.78, -0.62);
  float pr = length(pc);
  float disc = smoothstep(0.62, 0.615, pr);
  vec2 nrm = pc / 0.62;
  float lit = clamp(dot(normalize(vec3(nrm, sqrt(max(0.0, 1.0 - dot(nrm, nrm))))), normalize(vec3(0.7, 0.55, 0.45))), 0.0, 1.0);
  vec3 pcol = mix(uBase * 0.5, ramp(0.1 + uHue * 0.5), pow(lit, 1.6) * 0.8);
  col = mix(col, pcol, disc);
  col += ramp(0.2) * exp(-abs(pr - 0.62) * 38.0) * (1.0 - disc * 0.0) * 0.55 * smoothstep(-0.2, 0.7, dot(normalize(pc + 1e-4), vec2(0.7, 0.6)));
  gl_FragColor = vec4(pool(col, uv), 1.0);
}`
// BLACK HOLE: a shadow with a bright thin photon ring, a flattened glowing disc of plasma in
// differential rotation (fast near the hole, slow at the rim, brighter on the side moving toward
// you), and the far side of the disc bent up over the hole. The stars behind are pulled around it.
// On the beat the whole thing flares. (Shaped by eye, not raymarched: it stays cheap.)
export const FRAG_BLACKHOLE = HEAD + /* glsl */ `
float starfield(vec2 uv, float scale, float seed){
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float h = hash(id + seed);
  vec2 off = (vec2(hash(id + seed + 1.7), hash(id + seed + 3.1)) - 0.5) * 0.6;
  float d = length(f - off);
  return step(0.86, h) * exp(-d * d * (300.0 + h * 900.0)) * (0.4 + h);
}
void main(){
  vec2 uv = beat((gl_FragCoord.xy - 0.5 * uRes) / uRes.y);
  uv += 0.004 * vec2(sin(uT * 0.2), cos(uT * 0.17));
  float lum = dot(uBase, vec3(0.333));
  float t = uT * 0.10;
  float Rs = 0.27;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  // what is behind the hole, pulled in toward it (so it looks magnified and wrapped round)
  float k = smoothstep(Rs * 5.0, 0.0, r);
  vec2 luv = uv * (1.0 - 0.5 * k * k);
  float starL = starfield(luv + vec2(uT * 0.003, 0.0), 18.0, 1.0) + 0.7 * starfield(luv, 42.0, 7.0);
  float neb = fbm(luv * 1.6 + t * 0.2) * smoothstep(0.35, 0.9, fbm(luv * 0.8 - 3.0));
  vec3 d = ramp(0.55 + uHue) * neb * 0.22 + vec3(starL) * (0.6 + 0.2 * sin(uT * 2.0 + a * 40.0));
  d *= smoothstep(Rs * 0.99, Rs * 1.03, r);
  // the disc, seen nearly edge-on
  vec2 q = vec2(uv.x, uv.y / 0.13);
  float rq = length(q);
  float aq = atan(q.y, q.x);
  float rin = Rs * 1.30, rout = Rs * 4.3;
  float band = smoothstep(rin, rin * 1.10, rq) * (1.0 - smoothstep(rout * 0.5, rout, rq));
  float spd = 1.0 / pow(rq / Rs, 1.5);
  // (noise sampled on the circle, so there is no seam where the angle wraps round)
  float a1 = aq + t * 9.0 * spd;
  float a2 = aq - t * 6.0 * spd;
  float tex = 0.6 * fbm(vec2(cos(a1), sin(a1)) * 2.6 + vec2(rq * 44.0, 0.0)) + 0.4 * fbm(vec2(cos(a2 * 2.0), sin(a2 * 2.0)) * 3.5 + vec2(rq * 120.0, 5.0));
  float dop = 0.5 - 0.5 * cos(aq + 0.25);
  float tr = smoothstep(rin, rout, rq);
  vec3 hot = mix(uHot, mix(uA, uB, tr), smoothstep(0.0, 0.40, tr));
  float front = uv.y < 0.0 ? 1.0 : smoothstep(Rs * 0.98, Rs * 1.04, r);
  float disc = band * (0.22 + 1.15 * tex) * (0.25 + 1.5 * dop * dop) * exp(-tr * 1.4) * front;
  d += hot * disc * (1.5 + 0.9 * uKick);
  // the far side of the disc, bent up over the shadow, and a ring of light all the way round it
  // the far side of the disc, bent all the way round the shadow: a crisp bright ring (thick over
  // the top, thin underneath) inside a wider, fainter glow of the same light
  float ha = a + t * 3.0;
  float streak = 0.45 + 0.9 * fbm(vec2(cos(ha), sin(ha)) * 2.4 + vec2(r * 60.0, 3.0));
  float side = 0.30 + 1.3 * (0.5 - 0.5 * cos(a + 0.25));
  float topBias = 0.45 + 1.0 * smoothstep(-0.5, 0.9, uv.y / max(r, 1e-3));
  float ringCore = exp(-pow((r - Rs * 1.055) / (Rs * 0.085), 2.0));
  float ringWide = exp(-pow((r - Rs * 1.14) / (Rs * 0.32), 2.0));
  float halo = (ringCore * 1.5 + ringWide * 0.38) * streak * side * topBias;
  d += mix(uHot, uA, 0.35) * halo * (1.1 + 0.8 * uKick);
  // the faint edge of the shadow itself
  d += uHot * exp(-pow((r - Rs * 1.004) * 300.0, 2.0)) * (0.18 + 1.6 * uKick);
  // a soft bloom outside the edge
  d += ramp(0.1 + uHue) * exp(-(r - Rs) * 3.6) * step(Rs, r) * (0.07 + 0.12 * uKick);
  d = 1.0 - exp(-d * 1.15); // a film-like roll-off, so the brightest parts stay smooth
  vec3 col = lum > 0.5 ? clamp(uBase - d * vec3(0.88, 0.84, 0.78), 0.0, 1.0) : uBase * 0.7 + d;
  gl_FragColor = vec4(col, 1.0);
}`
