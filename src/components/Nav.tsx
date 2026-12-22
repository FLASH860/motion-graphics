import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { AnimatePresence, m } from 'motion/react'
import ThemeToggle from './ThemeToggle'
import { reducedMotion } from '@/lib/scroll'
import { SKIP_INTRO, useActiveScene } from '@/lib/scene'

const EASE = [0.16, 1, 0.3, 1] as const
export const SCENE_COUNT = 13

export default function Nav({ play }: { play: boolean }) {
  const root = useRef<HTMLElement>(null)
  const sw = useRef<HTMLDivElement>(null)
  const scene = useActiveScene()

  useEffect(() => {
    if (!play || reducedMotion() || SKIP_INTRO) return
    const tween = gsap.from([...root.current!.children, ...sw.current!.children], {
      autoAlpha: 0,
      y: -14,
      duration: 1.6,
      ease: 'expo.out',
      stagger: 0.12,
      delay: 1.5,
    })
    return () => {
      tween.kill()
    }
  }, [play])

  const num = String(scene.index).padStart(2, '0')

  return (
    <>
    <header className="nav nav--blend" ref={root} style={{ visibility: play ? 'visible' : 'hidden' }}>
      <a className="nav__mark" href="#top" data-cursor="Top" aria-label="Kanishq Surendran, back to top">
        K<span>·</span>S
      </a>

      {/* where you are: the label rolls over as each scene takes the screen */}
      <p className="nav__index caps" aria-live="polite">
        <span className="nav__roll">
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={scene.index}
              className="nav__roll-in"
              initial={{ y: '110%' }}
              animate={{ y: '0%' }}
              exit={{ y: '-110%' }}
              transition={{ duration: 0.9, ease: EASE }}
            >
              {num}
              <span className="nav__name"> · {scene.name}</span>
            </m.span>
          </AnimatePresence>
        </span>
        <span className="nav__total"> / {String(SCENE_COUNT).padStart(2, '0')}</span>
      </p>

    </header>
    <div className="nav nav--switch" ref={sw} style={{ visibility: play ? 'visible' : 'hidden' }}>
      {/* only on the Tempo screen, and only where there is a keyboard to press B on */}
      <AnimatePresence>
        {scene.name === 'Tempo' && (
          <m.span
            className="nav__hint caps"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.9, ease: EASE }}
          >
            Click B to change scenery
          </m.span>
        )}
      </AnimatePresence>
      <ThemeToggle />
    </div>
    </>
  )
}
