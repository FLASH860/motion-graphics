import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { onSceneShown } from '@/lib/scene'
import { reducedMotion } from '@/lib/scroll'
import { getTheme } from '@/lib/theme'

/**
 * 12 - Tempo. The sister film to Flow, with the energy turned up. Twenty seconds, looping,
 * nothing tied to scroll.
 *
 * Picture: five ribbons of light crossing the frame (a fragment shader, half resolution). On
 * every beat the picture itself changes: a ripple runs out from the centre and the ribbons
 * shift colour, so the background cuts with the type instead of sitting behind it.
 *
 * Type: five beats of four seconds. Each one uses the whole screen and is built a different way:
 *   1 WALL     five rows of one line fill the screen, alternate rows running opposite ways
 *   2 CORNERS  four words driven in from the four edges to the four corners
 *   3 REELS    three full-height columns spin like a fruit machine and stop on one line
 *   4 SPREAD   one word, its letters set edge to edge, then stillness
 *   5 FRAME    the line runs round all four edges of the screen, the mark in the middle
 * and each leaves its own way (off the sides, back out the edges, dropping, dissolving, through
 * the camera).
 */
const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uT; uniform float uKick; uniform float uHue;
uniform vec3 uBase; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uHot;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<3;i++){ v += a*noise(p); p = p*2.03 + 9.7; a *= 0.5; } return v; }
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float d = length(uv);
  // the beat: a ring of displacement that runs outward and dies away
  float ring = sin(d * 16.0 - (1.0 - uKick) * 14.0) * exp(-abs(d - (1.0 - uKick) * 1.3) * 5.0);
  uv += normalize(uv + 1e-4) * ring * 0.06 * uKick;
  float t = uT * 0.16;
  vec3 col = uBase;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float y = uv.y + (fi - 2.0) * 0.17
      + 0.30 * sin(uv.x * (1.1 + fi * 0.33) + t * (1.0 + fi * 0.27) + fi * 1.7)
      + 0.20 * (fbm(vec2(uv.x * 1.4 + fi * 3.1, t * 0.7 + fi)) - 0.5);
    float body = exp(-pow(y * (4.6 + fi * 1.2), 2.0));
    float core = exp(-pow(y * (30.0 + fi * 7.0), 2.0));
    // each ribbon takes its colour from a three-stop ramp that the beat rotates
    float k = fract(fi / 5.0 + uHue);
    vec3 c = k < 0.5 ? mix(uA, uB, k * 2.0) : mix(uB, uC, (k - 0.5) * 2.0);
    col = mix(col, c, body * 0.72);
    col = mix(col, uHot, core * (0.55 + 0.45 * uKick));
  }
  // a quieter pool in the middle for the type
  float pool = smoothstep(0.0, 0.9, length(uv * vec2(0.7, 1.3)));
  col = mix(mix(col, uBase, 0.5), col, pool);
  gl_FragColor = vec4(col, 1.0);
}`

/* ── alternative pictures, for comparison ───────────────────────────────────────────────────────
   Same inputs as the ribbons (time, the beat's kick, the palette), so every one of them kicks and
   changes colour on the beat. The page always starts on RIBBONS, the original. See the switch below. */
const HEAD = /* glsl */ `
precision highp float;
uniform vec2 uRes; uniform float uT; uniform float uKick; uniform float uHue;
uniform vec3 uBase; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform vec3 uHot;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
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
const FRAG_SPACE = HEAD + /* glsl */ `
float stars(vec2 uv, float scale, float seed, float t){
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float h = hash(id + seed);
  vec2 off = (vec2(hash(id + seed + 1.7), hash(id + seed + 3.1)) - 0.5) * 0.6;
  float d = length(f - off);
  float tw = 0.65 + 0.35 * sin(t * (0.8 + h * 2.5) + h * 40.0);
  return step(0.80, h) * exp(-d * d * (260.0 + h * 700.0)) * tw * (0.45 + h);
}
void main(){
  vec2 uv = beat((gl_FragCoord.xy - 0.5 * uRes) / uRes.y);
  float lum = dot(uBase, vec3(0.333));
  float t = uT * 0.03;
  // nebula
  vec2 p = uv * 1.2 + vec2(t, -t * 0.5);
  float n1 = fbm(p + 1.4 * vec2(fbm(p * 1.3 + 4.0), fbm(p * 1.3 - 2.0)));
  float n2 = fbm(p * 2.2 - vec2(t * 1.5, 0.0) + 7.0);
  vec3 col = uBase;
  col = mix(col, ramp(n1 * 1.1 + uHue), smoothstep(0.38, 0.80, n1) * (0.55 + 0.25 * uKick));
  col = mix(col, ramp(n2 + 0.5 + uHue), smoothstep(0.55, 0.85, n2) * 0.25);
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
// METAL: liquid gold. A slow flowing surface of polished metal reflecting a studio of soft boxes,
// so the highlights slide and stretch like molten metal. On the beat the surface heaves.
const FRAG_METAL = HEAD + /* glsl */ `
float field(vec2 p, float t){
  vec2 w = vec2(fbm(p * 1.1 + vec2(t, 0.0)), fbm(p * 1.1 + vec2(5.0, -t)));
  return fbm(p + 1.1 * w);
}
void main(){
  vec2 uv = beat((gl_FragCoord.xy - 0.5 * uRes) / uRes.y);
  float lum = dot(uBase, vec3(0.333));
  float t = uT * 0.045;
  vec2 p = uv * 1.25;
  float h = field(p, t);
  float hx = field(p + vec2(0.012, 0.0), t);
  float hy = field(p + vec2(0.0, 0.012), t);
  vec3 n = normalize(vec3((h - hx) * 16.0, (h - hy) * 16.0, 1.0));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  // the studio: a wash of colour with two soft boxes and a rim, all seen in the reflection
  float k = r.y * 0.9 + r.x * 0.45;
  float box = pow(max(0.0, sin(k * 6.5 + 1.2 + uHue * 3.0)), 5.0);
  float box2 = pow(max(0.0, sin(k * 3.1 - r.x * 4.0 + 0.4)), 8.0);
  float fres = pow(1.0 - n.z, 1.4);
  vec3 body = mix(uBase * 0.7, ramp(k * 0.35 + h * 0.6 + uHue), 0.62) * (0.30 + 0.70 * smoothstep(-0.7, 0.85, k));
  vec3 col = body + uHot * (box * 0.50 + box2 * 0.35) * (0.8 + 0.8 * uKick) + ramp(0.15 + uHue) * fres * 0.35;
  col = lum > 0.5 ? mix(uBase, col * 0.95, 0.85) : col;
  gl_FragColor = vec4(pool(col, uv), 1.0);
}`
// BLACK HOLE: a shadow with a bright thin photon ring, a flattened glowing disc of plasma in
// differential rotation (fast near the hole, slow at the rim, brighter on the side moving toward
// you), and the far side of the disc bent up over the hole. The stars behind are pulled around it.
// On the beat the whole thing flares. (Shaped by eye, not raymarched: it stays cheap.)
const FRAG_BLACKHOLE = HEAD + /* glsl */ `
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
const VARIANTS = ['ribbons', 'space', 'metal', 'blackhole'] as const
type Variant = (typeof VARIANTS)[number]
const SOURCES: Record<Variant, string> = { ribbons: FRAG, space: FRAG_SPACE, metal: FRAG_METAL, blackhole: FRAG_BLACKHOLE }
const NAMES: Record<Variant, string> = { ribbons: 'Ribbons (current)', space: 'Space', metal: 'Liquid gold', blackhole: 'Black hole' }
// The comparison switch: press B on the Tempo screen to cycle (or open with ?bg=space, metal, blackhole).
// Off for visitors; on while developing, or with ?bgpreview in the address.
const PREVIEW = import.meta.env.DEV || new URLSearchParams(location.search).has('bgpreview') || new URLSearchParams(location.search).has('bg')

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]
const RIBBON = {
  dark: { base: hex('#070605'), a: hex('#c9a26b'), b: hex('#a3342c'), c: hex('#2a6680'), hot: hex('#fff1d8') },
  light: { base: hex('#ece7dd'), a: hex('#cf9438'), b: hex('#c0503f'), c: hex('#4f8fae'), hot: hex('#ffffff') },
}
const BEAT = 4
const BEATS = 4
const BORDER = 'KANISHQ SURENDRAN · MOTION, BY DESIGN · '.repeat(6)
// three reels: each spins through its column and stops on the word at STOP_AT,
// with a couple more below it so the column reads as a drum, not a list that ran out
const REELS = [
  ['ONE', 'EACH', 'ANY', 'THIS', 'THAT', 'SOME', 'EVERY', 'ALL', 'NO'],
  ['SHOT', 'CUT', 'SCENE', 'BEAT', 'TAKE', 'MOMENT', 'FRAME', 'SECOND', 'SPAN'],
  ['stalls', 'fades', 'drifts', 'waits', 'slips', 'passes', 'counts', 'lasts', 'shows'],
]
const REEL_LEN = REELS[0].length
const STOP_AT = 6

export default function Tempo() {
  const root = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const cv = canvas.current!
    const reduced = reducedMotion()
    const code = el.querySelector<HTMLElement>('.tempo__code')!
    const dots = Array.from(el.querySelectorAll<HTMLElement>('.tempo__beat'))
    const state = { t: 3, kick: 0, hue: 0 }

    // ── picture ──
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
    let frame = () => {}
    let resize = () => {}
    let setVariant: (v: Variant) => void = () => {}
    if (gl) {
      const sh = (type: number, src: string) => {
        const s = gl.createShader(type)!
        gl.shaderSource(s, src)
        gl.compileShader(s)
        return s
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      type Loc = Record<'res' | 't' | 'kick' | 'hue' | 'base' | 'a' | 'b' | 'c' | 'hot', WebGLUniformLocation | null>
      const build = (frag: string): { prog: WebGLProgram; loc: Loc } | null => {
        const prog = gl.createProgram()!
        const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }')
        const fs = sh(gl.FRAGMENT_SHADER, frag)
        if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
          if (import.meta.env.DEV) console.warn('Tempo shader:', gl.getShaderInfoLog(fs))
          return null
        }
        gl.attachShader(prog, vs)
        gl.attachShader(prog, fs)
        gl.bindAttribLocation(prog, 0, 'p')
        gl.linkProgram(prog)
        const u = (n: string) => gl.getUniformLocation(prog, n)
        return { prog, loc: { res: u('uRes'), t: u('uT'), kick: u('uKick'), hue: u('uHue'), base: u('uBase'), a: u('uA'), b: u('uB'), c: u('uC'), hot: u('uHot') } }
      }
      const programs = new Map<Variant, { prog: WebGLProgram; loc: Loc }>()
      const use = (v: Variant) => {
        let p = programs.get(v)
        if (!p) {
          const b = build(SOURCES[v])
          if (!b) return false
          programs.set(v, b)
          p = b
        }
        gl.useProgram(p.prog)
        current = p
        return true
      }
      let current: { prog: WebGLProgram; loc: Loc } | undefined
      use('ribbons')
      setVariant = (v: Variant) => {
        if (use(v)) frame()
      }
      resize = () => {
        // desktop: half size (the picture is soft). A phone's screen is small and held close, so it gets
        // close to full size, capped by pixel count, instead of a quarter of the pixels stretched up.
        const w = Math.max(1, el.clientWidth)
        const h = Math.max(1, el.clientHeight)
        const scale = w <= 900 ? Math.max(0.5, Math.min(1, Math.sqrt(200000 / (w * h)))) : Math.min(0.5, 900 / w)
        cv.width = Math.max(2, Math.round(el.clientWidth * scale))
        cv.height = Math.max(2, Math.round(el.clientHeight * scale))
        gl.viewport(0, 0, cv.width, cv.height)
      }
      frame = () => {
        if (!current) return
        const c = RIBBON[getTheme()]
        const loc = current.loc
        gl.uniform2f(loc.res, cv.width, cv.height)
        gl.uniform1f(loc.t, state.t)
        gl.uniform1f(loc.kick, state.kick)
        gl.uniform1f(loc.hue, state.hue)
        gl.uniform3fv(loc.base, c.base)
        gl.uniform3fv(loc.a, c.a)
        gl.uniform3fv(loc.b, c.b)
        gl.uniform3fv(loc.c, c.c)
        gl.uniform3fv(loc.hot, c.hot)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
    } else {
      el.classList.add('is-flat')
    }
    let running = false
    const tick = (_t: number, deltaMs: number) => {
      state.t += Math.min(deltaMs, 64) / 1000
      frame()
    }
    const run = (on: boolean) => {
      if (on === running || reduced) return
      running = on
      if (on) gsap.ticker.add(tick)
      else gsap.ticker.remove(tick)
    }
    resize()
    frame()
    const onResize = () => {
      resize()
      frame()
    }
    window.addEventListener('resize', onResize)

    // ── comparison switch (preview only): B cycles the picture, ribbons first, so it is always one
    // press away from the original ──
    let variant: Variant = 'ribbons'
    let offKey = () => {}
    if (PREVIEW && gl) {
      const want = new URLSearchParams(location.search).get('bg') as Variant | null
      if (want && VARIANTS.includes(want)) {
        variant = want
        setVariant(variant)
      }
      const tag = document.createElement('div')
      tag.style.cssText =
        'position:absolute;left:50%;top:76px;transform:translateX(-50%);z-index:5;padding:7px 14px;border-radius:99px;font:500 11px/1 var(--sans,sans-serif);letter-spacing:.18em;text-transform:uppercase;color:#f1ebe0;background:rgba(10,9,8,.62);backdrop-filter:blur(8px);opacity:0;transition:opacity .5s;pointer-events:none'
      el.appendChild(tag)
      let hideTag = 0
      const say = () => {
        tag.textContent = `Background: ${NAMES[variant]}  ·  press B`
        tag.style.opacity = '1'
        window.clearTimeout(hideTag)
        hideTag = window.setTimeout(() => (tag.style.opacity = '0'), 2200)
      }
      const onKey = (e: KeyboardEvent) => {
        if (e.key.toLowerCase() !== 'b' || e.metaKey || e.ctrlKey || e.altKey || !running) return
        variant = VARIANTS[(VARIANTS.indexOf(variant) + 1) % VARIANTS.length]
        setVariant(variant)
        say()
      }
      window.addEventListener('keydown', onKey)
      offKey = () => {
        window.removeEventListener('keydown', onKey)
        window.clearTimeout(hideTag)
        tag.remove()
      }
    }
    const mo = new MutationObserver(() => frame())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    // ── type ──
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        repeat: -1,
        onUpdate: () => {
          const t = tl.time()
          code.textContent = `00:${String(Math.floor(t)).padStart(2, '0')}:${String(Math.floor((t % 1) * 24)).padStart(2, '0')}`
          const beat = Math.min(BEATS - 1, Math.floor(t / BEAT))
          dots.forEach((dot, i) => dot.classList.toggle('is-on', i === beat))
        },
      })
      const at = (i: number) => (i - 1) * BEAT
      const out = (i: number) => at(i) + BEAT - 0.95 // every beat spends its last second leaving
      const show = (i: number) => tl.set(`.tempo__b${i + 1}`, { autoAlpha: 1 }, at(i))
      const hide = (i: number) => tl.set(`.tempo__b${i + 1}`, { autoAlpha: 0 }, at(i) + BEAT)
      // every beat kicks the picture: a ripple, and the ribbons move one step round the palette
      for (let i = 1; i <= BEATS; i++) {
        tl.fromTo(state, { kick: 1 }, { kick: 0, duration: 1.8, ease: 'power2.out' }, at(i))
        tl.to(state, { hue: i / BEATS, duration: 1.6, ease: 'power2.inOut' }, at(i))
      }

      /* 2 ─ CORNERS. Four words, one driven in from each edge to its own corner, with a cross of
             hairlines drawn through the middle. Leaves: every word back out the way it came. */
      show(1)
      const corners: [string, gsap.TweenVars][] = [
        ['.t2__w--tl', { xPercent: -130 }],
        ['.t2__w--tr', { yPercent: -150 }],
        ['.t2__w--bl', { yPercent: 150 }],
        ['.t2__w--br', { xPercent: 130 }],
      ]
      corners.forEach(([sel, from], i) => {
        tl.fromTo(sel, { xPercent: 0, yPercent: 0, ...from }, { xPercent: 0, yPercent: 0, duration: 1.5, ease: 'expo.out' }, at(1) + 0.08 + i * 0.12)
          .to(sel, { ...from, duration: 0.9, ease: 'power3.in' }, out(1) + i * 0.03)
      })
      tl.fromTo('.t2__h', { scaleX: 0 }, { scaleX: 1, duration: 1.6, ease: 'expo.inOut' }, at(1) + 0.3)
        .fromTo('.t2__v', { scaleY: 0 }, { scaleY: 1, duration: 1.6, ease: 'expo.inOut' }, at(1) + 0.45)
        .fromTo('.t2__note', { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 1, ease: 'expo.out' }, at(1) + 1.1)
        .to('.t2__h', { scaleX: 0, duration: 0.7, ease: 'power3.in' }, out(1))
        .to('.t2__v', { scaleY: 0, duration: 0.7, ease: 'power3.in' }, out(1))
        .to('.t2__note', { opacity: 0, duration: 0.4 }, out(1))
      hide(1)

      /* 3 ─ REELS. Three full-height columns spin like a fruit machine and stop, one after the
             other, on a line across the middle. Leaves: the reels run on and drop away. */
      show(2)
      gsap.utils.toArray<HTMLElement>('.t3__reel', el).forEach((reel, i) => {
        const stop = -(100 * STOP_AT) / REEL_LEN
        tl.fromTo(reel, { yPercent: 0, opacity: 1 }, { yPercent: stop, duration: 1.9 + i * 0.35, ease: 'expo.inOut' }, at(2) + 0.05)
          .to(reel, { yPercent: stop - 16, opacity: 0, duration: 0.8, ease: 'power3.in' }, out(2) + i * 0.05)
      })
      tl.fromTo('.t3__band', { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 1.8, ease: 'expo.inOut' }, at(2) + 0.2)
        .to('.t3__band', { opacity: 0, duration: 0.5 }, out(2))
      hide(2)

      /* 4 ─ SPREAD. One word, four letters, set edge to edge across the whole width; each rises
             on its own, then nothing moves. Leaves: the letters drift apart and dissolve. */
      show(3)
      tl.set('.t4__l', { x: 0, opacity: 1, filter: 'blur(0px)' }, at(3))
        .fromTo('.t4__l > span', { yPercent: 118 }, { yPercent: 0, duration: 1.7, ease: 'expo.out', stagger: 0.2 }, at(3) + 0.1)
        .fromTo('.t4__lead > span', { yPercent: 118 }, { yPercent: 0, duration: 1.2, ease: 'expo.out' }, at(3) + 0.2)
        .fromTo('.t4__base', { scaleX: 0 }, { scaleX: 1, duration: 2.2, ease: 'expo.out' }, at(3) + 0.3)
        .to('.t4__l', { x: (i: number) => (i - 1.5) * 90, opacity: 0, filter: 'blur(14px)', duration: 0.9, ease: 'power2.in', stagger: 0.04 }, out(3))
        .to('.t4__lead > span', { yPercent: -118, duration: 0.7, ease: 'power3.in' }, out(3))
        .to('.t4__base', { scaleX: 0, duration: 0.7, ease: 'power3.in' }, out(3))
      hide(3)

      /* 5 ─ FRAME. The line runs round all four edges of the screen like a border in motion,
             with the mark in the middle. Leaves: the mark flies through the camera. */
      show(4)
      tl.set('.t5__core', { scale: 1, opacity: 1, filter: 'blur(0px)' }, at(4))
        .fromTo('.t5__run', { xPercent: (i: number) => (i === 2 ? -25 : 0) }, { xPercent: (i: number) => (i === 2 ? 0 : -25), duration: BEAT, ease: 'none' }, at(4))
        .fromTo('.t5__strip > div', { yPercent: 110 }, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, at(4) + 0.05)
        .fromTo('.t5__mark > span', { yPercent: 115 }, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09 }, at(4) + 0.25)
        .fromTo('.t5__rule', { scaleX: 0 }, { scaleX: 1, duration: 1.5, ease: 'expo.out' }, at(4) + 0.55)
        .fromTo('.t5__small > span', { yPercent: 115 }, { yPercent: 0, duration: 1.2, ease: 'expo.out' }, at(4) + 0.75)
        .to('.t5__core', { scale: 7, opacity: 0, filter: 'blur(18px)', duration: 0.95, ease: 'power3.in' }, out(4))
        .to('.t5__strip > div', { yPercent: 110, duration: 0.7, ease: 'power3.in', stagger: 0.04 }, out(4))
      hide(4)

      if (reduced) {
        tl.time(1.8)
        return
      }
      const play = () => {
        run(true)
        tl.play()
      }
      const pause = () => {
        run(false)
        tl.pause()
      }
      onSceneShown(el, play, pause, 0.35)
      const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.progress() > 0 && play() : pause()))
      io.observe(el)
      return () => io.disconnect()
    }, el)

    return () => {
      run(false)
      mo.disconnect()
      window.removeEventListener('resize', onResize)
      offKey()
      ctx.revert()
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

  return (
    <section className="tempo" ref={root} aria-label="Tempo: a short kinetic film">
      <canvas className="tempo__picture" ref={canvas} aria-hidden />

      <div className="tempo__stage serif" aria-hidden>
        {/* 2 · corners */}
        <div className="tempo__beatbox tempo__b2">
          <i className="t2__h" />
          <i className="t2__v" />
          <p className="t2__w t2__w--tl">MAKE</p>
          <p className="t2__w t2__w--tr">IT</p>
          <p className="t2__w t2__w--bl">MEAN</p>
          <p className="t2__w t2__w--br tempo__em">something.</p>
          <p className="t2__note caps">Movement is not the point</p>
        </div>

        {/* 3 · reels */}
        <div className="tempo__beatbox tempo__b3">
          <i className="t3__band" />
          <div className="t3__reels">
            {REELS.map((words, i) => (
              <div className="t3__col" key={i}>
                <div className={`t3__reel${i === 2 ? ' tempo__em' : ''}`}>
                  {words.map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4 · spread */}
        <div className="tempo__beatbox tempo__b4">
          <p className="t4__lead">
            <span>Then let it</span>
          </p>
          <p className="t4__word tempo__em">
            {'REST'.split('').map((c, i) => (
              <span className="t4__l" key={i}>
                <span>{c}</span>
              </span>
            ))}
          </p>
          <i className="t4__base" />
        </div>

        {/* 5 · frame */}
        <div className="tempo__beatbox tempo__b5">
          {(['t', 'r', 'b', 'l'] as const).map((side) => (
            <div className={`t5__strip t5__strip--${side}`} key={side}>
              <div>
                <p className="t5__run">{BORDER}</p>
              </div>
            </div>
          ))}
          <div className="t5__core">
            <p className="t5__mark">
              <span>K</span>
              <span className="t5__dash">·</span>
              <span>S</span>
            </p>
            <i className="t5__rule" />
            <p className="t5__small">
              <span>Motion, by design</span>
            </p>
          </div>
        </div>
      </div>

      <p className="sr-only">Make it move. Make it mean something. Every frame counts. Then let it rest.</p>

      <div className="tempo__hud caps" aria-hidden>
        <span>Film 03 · Tempo</span>
        <span className="tempo__beats">
          {Array.from({ length: BEATS }, (_, i) => (
            <i className="tempo__beat" key={i} />
          ))}
        </span>
        <span className="tempo__code">00:00:00</span>
      </div>
      <p className="scene-tag caps">N° 12 · Tempo</p>
    </section>
  )
}
