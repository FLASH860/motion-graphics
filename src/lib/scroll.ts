import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)
// the address bar sliding away on a phone is a height-only resize: it must not re-measure every trigger
ScrollTrigger.config({ ignoreMobileResize: true })

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

let lenis: Lenis | null = null
let locked = false
// phones: the page is scrolled by GSAP's normaliser instead of the browser (see initScroll)
let normalizer: ReturnType<typeof ScrollTrigger.normalizeScroll> | null = null
const touchDevice = () => window.matchMedia('(pointer: coarse)').matches || (import.meta.env.DEV && location.search.includes('touch'))

/** Lenis smooth scroll driven by GSAP's ticker so ScrollTrigger and Lenis share one clock. */
export function initScroll() {
  if (reducedMotion()) return () => {}
  // A phone scrolls natively on the compositor while ScrollTrigger reads the position on the main
  // thread, so anything scrubbed to scroll (every scene change here) trails the page by a frame or
  // two and the pinned scenes visibly slip, and the address bar sliding away resizes the viewport
  // mid-scroll. normalizeScroll takes over touch scrolling so the page and the animation move on
  // the same clock, and it keeps the address bar where it is. Lenis is for wheels, so it sits out.
  if (touchDevice()) {
    normalizer = ScrollTrigger.normalizeScroll({ allowNestedScroll: true, type: 'touch,pointer' }) || null
    if (locked) normalizer?.disable()
    return () => {
      normalizer?.kill()
      normalizer = null
      ScrollTrigger.normalizeScroll(false)
    }
  }
  // lerp, not a fixed duration: the page starts moving on the same frame as the wheel and
  // settles quickly, which is the difference between "smooth" and "behind"
  lenis = new Lenis({ lerp: 0.115, smoothWheel: true })
  if (locked) lenis.stop()
  lenis.on('scroll', ScrollTrigger.update)
  const raf = (time: number) => lenis?.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(raf)
    lenis?.destroy()
    lenis = null
  }
}

export function lockScroll(on: boolean) {
  locked = on
  document.documentElement.classList.toggle('is-locked', on)
  if (on) {
    window.scrollTo(0, 0)
    lenis?.stop()
    normalizer?.disable()
  } else {
    lenis?.start()
    normalizer?.enable()
  }
}

/** Put the page at `y` this instant (no smoothing), keeping Lenis and ScrollTrigger in step. */
export function jumpTo(y: number) {
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
  else window.scrollTo(0, y)
}

/** While the tour carries the page, the visitor's own scrolling is parked (it would fight the tour). */
export function holdScroll(on: boolean) {
  if (on) {
    lenis?.stop()
    normalizer?.disable()
  } else if (!locked) {
    lenis?.start()
    normalizer?.enable()
  }
}
