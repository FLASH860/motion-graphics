/**
 * The hash behind every value-noise shader (Flow, Tempo, ink).
 *
 * The original hash multiplies by ~456 and then squares up, so a one-bit difference in the last
 * place changes the whole result. Desktop GPUs compute it identically at every call site, but
 * phone GPUs may fuse the maths differently where the compiler inlines `hash(i)` and
 * `hash(i + 1)`, and the same lattice point then hashes to two different values on either side of
 * a cell edge. On screen that is hard-edged rectangles through the picture.
 * This variant (Hoskins' "hash without sine") keeps every intermediate small, so there is nothing
 * to amplify. It is used on phones and touch screens only: desktop keeps the original noise,
 * so its picture is exactly as before.
 */
const ROBUST = window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.screen.width) <= 900

export const HASH = ROBUST
  ? `float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }`
  : `float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`

/**
 * Which lattice cell a point is in, and where inside it. The original reads `f` from fract(p) and `i`
 * from floor(p) separately; if a phone GPU rounds the two differently right at a cell edge, a strip of
 * pixels takes the wrong cell and shows as a hard vertical or horizontal seam through the picture.
 * Deriving `f` from `i` (f = p - i) makes the two agree by construction, so the noise stays continuous
 * whatever the rounding. Phones only; desktop keeps the original line.
 */
export const CELL = ROBUST ? `vec2 i = floor(p); vec2 f = p - i;` : `vec2 i = floor(p), f = fract(p);`

/**
 * Flow's silk on a phone: the noise comes from a texture instead of being computed per pixel.
 * Hashing and floor/fract on the GPU is what left a hard seam through the picture on some phones; a
 * texture lookup has no cell edges to get wrong (the hardware interpolates and wraps it), so the
 * picture is continuous by construction. The texture is the same value noise, drawn once on the CPU
 * at 32 texels per cell with the same smooth fade. Desktop keeps the per-pixel version.
 */
export const TEXTURE_NOISE = ROBUST
export const FLOW_NOISE = ROBUST
  ? `uniform sampler2D uNoise;
float noise(vec2 p){ return texture2D(uNoise, p * 0.0625).r; }`
  : `${HASH}
float noise(vec2 p){ ${CELL} f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }`

export function makeNoiseTexture(gl: WebGLRenderingContext) {
  const CELLS = 16 // the texture tiles every 16 lattice cells (the shader reads it at p / 16)
  const PER = 32 // texels per cell
  const N = CELLS * PER
  let seed = 1234567
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const lattice = Array.from({ length: CELLS * CELLS }, rnd)
  const at = (x: number, y: number) => lattice[(y % CELLS) * CELLS + (x % CELLS)]
  const fade = (t: number) => t * t * (3 - 2 * t)
  const data = new Uint8Array(N * N)
  for (let y = 0; y < N; y++) {
    const gy = y / PER
    const iy = Math.floor(gy)
    const fy = fade(gy - iy)
    for (let x = 0; x < N; x++) {
      const gx = x / PER
      const ix = Math.floor(gx)
      const fx = fade(gx - ix)
      const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx
      const bottom = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx
      data[y * N + x] = Math.round((top + (bottom - top) * fy) * 255)
    }
  }
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, N, N, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
  return tex
}
