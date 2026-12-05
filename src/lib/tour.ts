import { useSyncExternalStore } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { jumpTo } from '@/lib/scroll'
import { TRANSITION } from '@/lib/scene'

/**
 * The guided tour. Everything on the page is driven by scroll position, so the tour is one
 * timeline that moves the scroll position at a chosen pace: slowly and evenly through each
 * scene's own stretch (so a scrubbed film plays at about its natural speed and a self-playing
 * film gets its full length), and with a long eased move through every transition. The visitor
 * is never "scrolling": nothing jumps, nothing stops, it just plays. Any wheel, touch, key or
 * click hands the page straight back. At the end the page dissolves to the top and rests there.
 */

/** seconds each scene is allowed once it is fully open (index 1-based, see App.tsx) */
// (the two scrubbed films, Movement and Imprint, get exactly their ten seconds: 240 frames at 24 fps.
//  The self-playing films start while their rectangle is still opening, so they get their own
//  length minus that head start.)
const HOLD = [1.8, 11, 7, 9, 14, 10, 13, 12, 10, 35, 14, 15.5, 7]
const MOVE = 2.8 // seconds for every transition to open
const FADE = 1.6 // seconds for the page to dissolve out at the end, and again to come back

export type TourState = 'idle' | 'playing' | 'ending'
let state: TourState = 'idle'
let progress = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const set = (s: TourState) => {
  state = s
  emit()
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
export const useTour = () => useSyncExternalStore(subscribe, () => state)
export const useTourProgress = () => useSyncExternalStore(subscribe, () => progress)

let tl: gsap.core.Timeline | null = null
let veil: HTMLElement | null = null
let off: (() => void) | null = null
let heroHeld = false
let prep: (() => void) | null = null

/** the tour is carrying the page: films should follow the clock exactly, with no easing lag */
export const isTouring = () => state === 'playing'
/** App registers what to fetch before the tour starts (the film frames) */
export const registerTourPrep = (fn: () => void) => {
  prep = fn
}

export const registerVeil = (el: HTMLElement | null) => {
  veil = el
}

/** where every scene begins (its track meets the top of the screen) and where the page ends */
function layout() {
  const unit = window.innerHeight / 100
  const tops = Array.from(document.querySelectorAll<HTMLElement>('.scene')).map((t) => Math.round(t.getBoundingClientRect().top + window.scrollY))
  const end = ScrollTrigger.maxScroll(window)
  return { unit, tops, end }
}

export function stopTour() {
  if (state === 'idle') return
  tl?.kill()
  tl = null
  off?.()
  off = null
  if (veil) {
    gsap.killTweensOf(veil)
    gsap.set(veil, { autoAlpha: 0 })
  }
  // never leave the home page waiting half-built
  if (heroHeld) window.dispatchEvent(new Event('hero:play'))
  heroHeld = false
  progress = 0
  set('idle')
}

export function startTour() {
  if (state !== 'idle') return
  prep?.()
  ScrollTrigger.refresh()
  const { unit, tops, end } = layout()
  const proxy = { y: window.scrollY }
  const line = gsap.timeline({ defaults: { ease: 'none' } })
  tl = line

  // an eased move across a transition, an even drift across a scene's own stretch
  tops.forEach((top, i) => {
    const open = i === 0 ? top : top + TRANSITION * unit
    const next = i < tops.length - 1 ? tops[i + 1] : end
    if (i > 0 && open > proxy.y)
      line.to(proxy, { y: open, duration: MOVE, ease: 'power2.inOut' })
    if (next > Math.max(open, proxy.y)) line.to(proxy, { y: next, duration: HOLD[i] ?? 12 })
    else line.to({}, { duration: 0.01 })
  })
  if (tops.length && proxy.y >= tops[0] && line.duration() === 0) line.to({}, { duration: 0.01 })

  // keep updating with the timeline
  line.eventCallback('onUpdate', () => {
    jumpTo(proxy.y)
    progress = line.progress()
    emit()
  })
  const total = line.duration()

  // ending: the page dissolves into the background, the top is restored out of sight, and the
  // home page then builds itself exactly as it does when the site first opens
  line.add(() => set('ending'), total)
  if (veil) {
    line.to(veil, { autoAlpha: 1, duration: FADE, ease: 'power2.inOut' }, total)
    line.add(() => {
      jumpTo(0)
      heroHeld = true
      window.dispatchEvent(new Event('hero:reset'))
    }, total + FADE + 0.2)
    line.add(() => {
      heroHeld = false
      window.dispatchEvent(new Event('hero:play'))
    }, total + FADE + 0.7)
    line.to(veil, { autoAlpha: 0, duration: FADE * 1.3, ease: 'power2.inOut' }, total + FADE + 0.7)
    line.add(() => stopTour(), total + FADE * 2.3 + 0.8)
  } else {
    line.add(() => {
      jumpTo(0)
      stopTour()
    }, total + 0.2)
  }

  // the visitor takes over at the first sign of intent
  const take = (e: Event) => {
    if ((e.target as Element | null)?.closest?.('[data-tour-keep]')) return
    stopTour()
  }
  const opts = { capture: true, passive: true } as const
  const evs = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
  evs.forEach((n) => window.addEventListener(n, take, opts))
  off = () => evs.forEach((n) => window.removeEventListener(n, take, opts))

  set('playing')
}
