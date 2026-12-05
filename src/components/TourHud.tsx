import { useEffect } from 'react'
import { registerVeil, stopTour, useTour, useTourProgress } from '@/lib/tour'

/** The tour's on-screen presence: a quiet progress hairline with a hint, and the dissolve veil. */
export default function TourHud() {
  const state = useTour()
  const progress = useTourProgress()
  useEffect(() => () => registerVeil(null), [])
  return (
    <>
      <div className="tour-veil" ref={registerVeil} aria-hidden />
      <div className={`tour-hud${state === 'playing' ? ' is-on' : ''}`} role="status" aria-live="polite">
        <span className="caps tour-hud__label">Playing. Scroll or press any key to take over.</span>
        <span className="tour-hud__bar" aria-hidden>
          <i style={{ transform: `scaleX(${progress})` }} />
        </span>
        <button className="caps tour-hud__stop" onClick={stopTour} data-tour-keep data-cursor="Stop" type="button">
          Stop
        </button>
      </div>
    </>
  )
}
