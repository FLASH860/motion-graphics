/**
 * Liquid glass: real refraction for a rounded element, in the browser.
 *
 * A displacement map is drawn for the element's exact shape: flat across the middle, and bending
 * the backdrop inward through a curved bezel around the edge, strongest at the rim, like light
 * passing through the thick lip of a lens. An SVG feDisplacementMap applies it to whatever is
 * behind the element through `backdrop-filter: url(#filter)`. That reaches only Chromium engines;
 * elsewhere this does nothing and the plain blurred glass in the stylesheet stays.
 * (Straight refraction only: no dispersion or colour fringing.)
 */
const NS = 'http://www.w3.org/2000/svg'
let defs: SVGDefsElement | null = null
let uid = 0

export const canRefract = () =>
  typeof CSS !== 'undefined' && /Chrome\//.test(navigator.userAgent) && CSS.supports('backdrop-filter', 'url(#a)')

function getDefs() {
  if (!defs) {
    const svg = document.createElementNS(NS, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none'
    defs = document.createElementNS(NS, 'defs')
    svg.appendChild(defs)
    document.body.appendChild(svg)
  }
  return defs
}

type Options = {
  /** width of the refracting rim in px, or 'full' for a lens that bends everything (circles) */
  bezel: number | 'full'
  /** how far the backdrop is pulled at the rim, in px */
  depth: number
  blur?: number
  saturate?: number
  brightness?: number
  /** falloff of the bend from the rim inward; higher keeps it tight to the edge */
  falloff?: number
  /** a polygon outline in 0..1 of the element's box (the element must be clipped to the same shape) */
  polygon?: [number, number][]
}

function drawPolyMap(w: number, h: number, pts: [number, number][], bezel: number, falloff: number) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const px = img.data
  const P = pts.map(([x, y]) => [x * w, y * h] as const)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x + 0.5
      const Y = y + 0.5
      // inside test (even-odd) and the nearest point on the outline
      let inside = false
      let best = Infinity
      let bx = 0
      let by = 0
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
        const [x1, y1] = P[j]
        const [x2, y2] = P[i]
        if (y1 > Y !== y2 > Y && X < ((x2 - x1) * (Y - y1)) / (y2 - y1) + x1) inside = !inside
        const ex = x2 - x1
        const ey = y2 - y1
        const t = Math.max(0, Math.min(1, ((X - x1) * ex + (Y - y1) * ey) / (ex * ex + ey * ey)))
        const cx = x1 + t * ex
        const cy = y1 + t * ey
        const d2 = (X - cx) * (X - cx) + (Y - cy) * (Y - cy)
        if (d2 < best) {
          best = d2
          bx = cx
          by = cy
        }
      }
      const i4 = (y * w + x) * 4
      let R = 128
      let G = 128
      const d = Math.sqrt(best)
      if (inside && d > 0.001 && d < bezel) {
        const t = d / bezel
        const m = Math.pow(1 - t, falloff) * Math.min(1, d / 1.5 + 0.35)
        R = 128 + (127 * (X - bx) * m) / d // inward: from the outline toward the point
        G = 128 + (127 * (Y - by) * m) / d
      }
      px[i4] = R
      px[i4 + 1] = G
      px[i4 + 2] = 128
      px[i4 + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return cv.toDataURL('image/png')
}

function drawMap(w: number, h: number, r: number, bezel: number, falloff: number) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const px = img.data
  const cx = w / 2
  const cy = h / 2
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cx
      const dy = y + 0.5 - cy
      const qx = Math.abs(dx) - (cx - r)
      const qy = Math.abs(dy) - (cy - r)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const len = Math.hypot(ox, oy)
      const d = -(len + Math.min(Math.max(qx, qy), 0) - r) // distance in from the edge
      const i = (y * w + x) * 4
      let R = 128
      let G = 128
      if (d >= 0 && d < bezel) {
        // outward normal of the rounded rectangle at this point
        let nx: number
        let ny: number
        if (qx > 0 && qy > 0) {
          nx = (Math.sign(dx) * qx) / len
          ny = (Math.sign(dy) * qy) / len
        } else if (qx > qy) {
          nx = Math.sign(dx)
          ny = 0
        } else {
          nx = 0
          ny = Math.sign(dy)
        }
        const t = d / bezel
        const m = Math.pow(1 - t, falloff) * Math.min(1, d / 1.5 + 0.35) // soft at the very edge, so no hard seam
        R = 128 - 127 * nx * m // inward: always sampled from inside the element's own backdrop
        G = 128 - 127 * ny * m
      }
      px[i] = R
      px[i + 1] = G
      px[i + 2] = 128
      px[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return cv.toDataURL('image/png')
}

/** Give `el` liquid glass. Returns a cleanup. */
export function liquidGlass(el: HTMLElement, o: Options) {
  if (!canRefract()) return () => {}
  const id = `lg${uid++}`
  const filter = document.createElementNS(NS, 'filter')
  filter.setAttribute('id', id)
  filter.setAttribute('filterUnits', 'userSpaceOnUse')
  filter.setAttribute('color-interpolation-filters', 'sRGB')
  const image = document.createElementNS(NS, 'feImage')
  image.setAttribute('preserveAspectRatio', 'none')
  image.setAttribute('result', 'map')
  const disp = document.createElementNS(NS, 'feDisplacementMap')
  disp.setAttribute('in', 'SourceGraphic')
  disp.setAttribute('in2', 'map')
  disp.setAttribute('xChannelSelector', 'R')
  disp.setAttribute('yChannelSelector', 'G')
  filter.append(image, disp)
  getDefs().appendChild(filter)

  const tail = ` blur(${o.blur ?? 0}px) saturate(${o.saturate ?? 1}) brightness(${o.brightness ?? 1})`
  let size = ''
  const build = () => {
    const w = Math.round(el.offsetWidth)
    const h = Math.round(el.offsetHeight)
    if (w < 4 || h < 4 || `${w}x${h}` === size) return
    size = `${w}x${h}`
    const cs = getComputedStyle(el)
    const rad = cs.borderTopLeftRadius
    const half = Math.min(w, h) / 2
    const r = Math.min(half, rad.endsWith('%') ? (parseFloat(rad) / 100) * Math.min(w, h) : parseFloat(rad) || 0)
    const bezel = o.bezel === 'full' ? half : Math.min(o.bezel, half)
    filter.setAttribute('x', '0')
    filter.setAttribute('y', '0')
    filter.setAttribute('width', String(w))
    filter.setAttribute('height', String(h))
    image.setAttribute('x', '0')
    image.setAttribute('y', '0')
    image.setAttribute('width', String(w))
    image.setAttribute('height', String(h))
    image.setAttribute('href', o.polygon ? drawPolyMap(w, h, o.polygon, bezel, o.falloff ?? 2.2) : drawMap(w, h, r, bezel, o.falloff ?? 2.2))
    disp.setAttribute('scale', String(o.depth * 2))
    el.style.setProperty('backdrop-filter', `url(#${id})${tail}`)
  }
  build()
  let timer = 0
  const ro = new ResizeObserver(() => {
    window.clearTimeout(timer)
    timer = window.setTimeout(build, 120)
  })
  ro.observe(el)
  return () => {
    window.clearTimeout(timer)
    ro.disconnect()
    filter.remove()
    el.style.removeProperty('backdrop-filter')
  }
}
