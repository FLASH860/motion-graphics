/**
 * Which frame set to use for the scrubbed films.
 * The full set is 1920x1080. Small screens, Save-Data and low-memory machines get 1280x720:
 * about 40% fewer bytes over the wire, and a decoded frame is under half the memory, which is
 * what keeps scrubbing smooth on an old PC. On a screen that narrow the larger set would only
 * be scaled back down, so nothing visible is lost.
 */
const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }

export const SAVE_DATA = !!nav.connection?.saveData
/** a connection the browser reports as slower than 4G: there the loader keeps the line to itself */
export const SLOW_NET = SAVE_DATA || (!!nav.connection?.effectiveType && nav.connection.effectiveType !== '4g')

const physicalWidth = Math.min(window.screen.width, window.innerWidth) * (window.devicePixelRatio || 1)
export const SMALL = SAVE_DATA || (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) || physicalWidth <= 1500

export const FRAME_W = SMALL ? 1280 : 1920
export const FRAME_H = SMALL ? 720 : 1080

/** bump when the frames are re-rendered: the files are cached for a year */
const ASSET_V = 1

export function frameUrl(film: 'watch' | 'strands', i: number) {
  return `/${film}/${SMALL ? 'sm/' : ''}${String(i + 1).padStart(4, '0')}.webp?v=${ASSET_V}`
}
