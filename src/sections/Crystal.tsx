import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { onSceneShown } from '@/lib/scene'
import { reducedMotion } from '@/lib/scroll'
import { liquidGlass } from '@/lib/liquid'

/**
 * 11 - Crystal. Another film, also on its own clock: fifteen seconds, looping, no scroll.
 * Slow pools of coloured light drift behind a slab of glass and three cut crystals. All the
 * interest comes from what the glass does to the light passing behind it.
 *
 * How the glass is made (no images, no WebGL):
 *   refraction  liquid glass (lib/liquid.ts): a displacement map bends the backdrop through a
 *               curved bezel on the slab, the chips and the two lenses; the crystals use a plain
 *               blur + saturate on their outline
 *   bevel       stacked inset shadows: a bright top edge, a dark bottom edge, an inner glow
 *   facets      plain gradient polygons (clip-path) laid over each crystal, lit from one side
 *   specular    one soft band of light that crosses the slab at each change of line
 * Only four elements carry a backdrop-filter, which is what keeps it cheap.
 */
const LINES = [
  ['Clarity is a', 'material.'],
  ['Light does the', 'decorating.'],
  ['Nothing to hide', 'behind.'],
]
const BEAT = 5 // seconds per line → a 15s loop

export default function Crystal() {
  const root = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const reduced = reducedMotion()
    let removeMove = () => {}

    // real refraction on Chromium engines (the plain blurred glass in the stylesheet is the fallback)
    const glass: (() => void)[] = []
    const slab = el.querySelector<HTMLElement>('.cry__slab')!
    glass.push(liquidGlass(slab, { bezel: 58, depth: 64, blur: 6, saturate: 1.55, brightness: 1.05, falloff: 2.0 }))
    el.querySelectorAll<HTMLElement>('.cry__lens').forEach((lens) => glass.push(liquidGlass(lens, { bezel: 'full', depth: 16, blur: 0, saturate: 1.4, brightness: 1.06, falloff: 2.2 })))
    const GEM: [number, number][] = [[0.5, 0], [1, 0.3], [0.82, 1], [0.18, 1], [0, 0.3]]
    el.querySelectorAll<HTMLElement>('.cry__gem').forEach((gem) => glass.push(liquidGlass(gem, { bezel: 0.2 * gem.offsetWidth, depth: 22, blur: 3, saturate: 1.7, brightness: 1.1, falloff: 1.6, polygon: GEM })))
    // (phones: the slab, lenses and gems refract; the tiny chips keep plain glass to spare the GPU one more live filter)
    if (!window.matchMedia('(pointer: coarse)').matches) el.querySelectorAll<HTMLElement>('.cry__chip').forEach((chip) => glass.push(liquidGlass(chip, { bezel: 12, depth: 9, blur: 2, saturate: 1.5, brightness: 1.08, falloff: 1.8 })))

    const ctx = gsap.context(() => {
      // ── ambient: pools of light and floating crystals, each on its own slow orbit ──
      const ambient = gsap.timeline({ paused: true })
      // the light travels: each pool swings wide across the frame, out of step with the others
      gsap.utils.toArray<HTMLElement>('.cry__pool', el).forEach((pool, i) => {
        const dx = [58, -64, 46, -52][i % 4]
        const dy = [-34, 30, 40, -44][i % 4]
        ambient.add(
          gsap.fromTo(pool, { xPercent: -dx, yPercent: -dy, scale: 0.8 }, { xPercent: dx, yPercent: dy, scale: 1.3, duration: 4.2 + i * 0.9, ease: 'sine.inOut', repeat: -1, yoyo: true }),
          0,
        )
      })
      // the crystals tumble: they turn in depth as well as bob, so their facets keep re-lighting
      gsap.utils.toArray<HTMLElement>('.cry__gem', el).forEach((gem, i) => {
        const dir = i % 2 ? -1 : 1
        ambient.add(gsap.fromTo(gem, { y: -30 * dir, x: -18 * dir }, { y: 30 * dir, x: 18 * dir, duration: 3.6 + i * 0.9, ease: 'sine.inOut', repeat: -1, yoyo: true }), 0)
        ambient.add(gsap.fromTo(gem, { rotateY: -42 * dir, rotate: -14 * dir }, { rotateY: 42 * dir, rotate: 14 * dir, duration: 5.2 + i * 1.1, ease: 'sine.inOut', repeat: -1, yoyo: true }), 0)
        // the facets re-light as the stone turns (same clock as the turn)
        ambient.add(gsap.fromTo(gem, { '--ph': -dir }, { '--ph': dir, duration: 5.2 + i * 1.1, ease: 'sine.inOut', repeat: -1, yoyo: true }), 0)
      })
      // the word behind the glass never stops passing
      ambient.add(gsap.fromTo('.cry__word > span', { xPercent: 0 }, { xPercent: -50, duration: 22, ease: 'none', repeat: -1 }), 0)
      // two lenses cross the frame, bending whatever they pass over
      ambient.add(gsap.fromTo('.cry__lens--a', { x: '-20vw', y: '8vh' }, { x: '120vw', y: '-10vh', duration: 11, ease: 'none', repeat: -1 }), 0)
      ambient.add(gsap.fromTo('.cry__lens--b', { x: '118vw', y: '-6vh' }, { x: '-18vw', y: '12vh', duration: 15, ease: 'none', repeat: -1 }), 0)
      // the light source hangs above the slab and sways, so the highlight is always moving a little
      ambient.add(gsap.fromTo('.cry__slab', { '--sy': '-6%' }, { '--sy': '16%', duration: 6.5, ease: 'sine.inOut', repeat: -1, yoyo: true }), 0)
      // and the slab itself floats
      ambient.add(gsap.fromTo('.cry__float', { y: -12, rotate: -0.7 }, { y: 12, rotate: 0.7, duration: 4.4, ease: 'sine.inOut', repeat: -1, yoyo: true }), 0)

      // ── the 15s line cycle ──
      const cycle = gsap.timeline({ paused: true, repeat: -1, defaults: { ease: 'expo.out' } })
      gsap.utils.toArray<HTMLElement>('.cry__line', el).forEach((line, i) => {
        const t = i * BEAT
        const spans = line.querySelectorAll('.mask > span')
        cycle
          .set(line, { autoAlpha: 1 }, t)
          .fromTo(spans, { yPercent: 118 }, { yPercent: 0, duration: 1.7, stagger: 0.12 }, t + 0.15)
          .fromTo('.cry__slab', { '--sx': '-14%' }, { '--sx': '112%', duration: 3.2, ease: 'power2.inOut' }, t)
          .to(spans, { yPercent: -118, duration: 0.9, ease: 'expo.in', stagger: 0.07 }, t + BEAT - 1.0)
          .set(line, { autoAlpha: 0 }, t + BEAT)
      })
      cycle.fromTo('.cry__dot', { scaleX: 0 }, { scaleX: 1, duration: BEAT, ease: 'none', stagger: BEAT }, 0)

      if (reduced) {
        cycle.time(2.2)
        return
      }
      const play = () => {
        ambient.play()
        cycle.play()
      }
      const pause = () => {
        ambient.pause()
        cycle.pause()
      }
      onSceneShown(
        el,
        () => {
          ambient.play()
          cycle.restart()
        },
        () => {
          ambient.pause()
          cycle.pause(0)
        },
        0.4,
      )
      const io = new IntersectionObserver(([e]) => (e.isIntersecting ? cycle.progress() > 0 && play() : pause()))
      io.observe(el)

      // the slab leans toward the pointer; its contents sit on a nearer plane
      if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const slab = el.querySelector<HTMLElement>('.cry__slab')!
        const rx = gsap.quickTo(slab, 'rotateX', { duration: 1.6, ease: 'power3.out' })
        const ry = gsap.quickTo(slab, 'rotateY', { duration: 1.6, ease: 'power3.out' })
        // the highlight slides the opposite way to the tilt, as a reflection does
        gsap.set(slab, { '--px': 0 })
        const px = gsap.quickTo(slab, '--px', { duration: 1.6, ease: 'power3.out' })
        const onMove = (e: PointerEvent) => {
          ry((e.clientX / window.innerWidth - 0.5) * 9)
          rx(-(e.clientY / window.innerHeight - 0.5) * 7)
          px(-(e.clientX / window.innerWidth - 0.5) * 36)
        }
        window.addEventListener('pointermove', onMove, { passive: true })
        removeMove = () => window.removeEventListener('pointermove', onMove)
      }
      return () => io.disconnect()
    }, el)

    return () => {
      glass.forEach((off) => off())
      removeMove()
      ctx.revert()
    }
  }, [])

  return (
    <section className="cry" ref={root} aria-label="Crystal">
      {/* light */}
      <div className="cry__field" aria-hidden>
        <span className="cry__pool cry__pool--a" />
        <span className="cry__pool cry__pool--b" />
        <span className="cry__pool cry__pool--c" />
        <span className="cry__pool cry__pool--d" />
        <p className="cry__word">
          <span>CLARITY · CLARITY · CLARITY · CLARITY · </span>
        </p>
      </div>

      {/* glass */}
      <div className="cry__stage">
        <span className="cry__gem cry__gem--a" aria-hidden>
          <i className="f1" />
          <i className="f2" />
          <i className="f3" />
          <i className="f4" />
          <i className="rim" />
        </span>

        <div className="cry__float">
        <div className="cry__slab">
          <p className="caps cry__label">Glass: nothing but light and blur</p>
          <div className="cry__lines serif">
            {LINES.map(([a, b], i) => (
              <p className="cry__line" key={i} aria-hidden={i > 0}>
                <span className="mask">
                  <span>{a}</span>
                </span>
                <span className="mask">
                  <span>
                    <em>{b}</em>
                  </span>
                </span>
              </p>
            ))}
          </div>
          <div className="cry__foot">
            <div className="cry__chips">
              <span className="cry__chip caps">Refraction</span>
              <span className="cry__chip caps">Bevel</span>
              <span className="cry__chip caps">Specular</span>
            </div>
            <div className="cry__dots" aria-hidden>
              <i>
                <b className="cry__dot" />
              </i>
              <i>
                <b className="cry__dot" />
              </i>
              <i>
                <b className="cry__dot" />
              </i>
            </div>
          </div>
        </div>

        </div>

        <span className="cry__lens cry__lens--a" aria-hidden />
        <span className="cry__lens cry__lens--b" aria-hidden />

        <span className="cry__gem cry__gem--b" aria-hidden>
          <i className="f1" />
          <i className="f2" />
          <i className="f3" />
          <i className="f4" />
          <i className="rim" />
        </span>
        <span className="cry__gem cry__gem--c" aria-hidden>
          <i className="f1" />
          <i className="f2" />
          <i className="f3" />
          <i className="f4" />
          <i className="rim" />
        </span>
      </div>

      <p className="scene-tag caps">N° 11 · Crystal</p>
    </section>
  )
}
