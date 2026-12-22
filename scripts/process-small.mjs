// Small-screen frame sets: 1280x720 versions of both films, for viewports up to ~1500 physical
// pixels wide, Save-Data, and low-memory devices. Roughly 40% fewer bytes, and a decoded frame is
// less than half the memory (matters for the ImageBitmap window on old machines).
//   watch    re-rendered straight from the 1280x720 source (no upscale), same watermark box
//   strands  the cleaned 1920 frames from `npm run assets:strands`, resampled down
// Usage: npm run assets:small   (needs ffmpeg on PATH; run assets:strands first)
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const watchOut = path.join(root, 'public/watch/sm')
const strandsOut = path.join(root, 'public/strands/sm')
mkdirSync(watchOut, { recursive: true })
mkdirSync(strandsOut, { recursive: true })

execFileSync(
  'ffmpeg',
  ['-v', 'error', '-y', '-i', path.join(root, 'assets/video/watch.mp4'),
   '-vf', 'hqdn3d=1.2:1.2:4:4,drawbox=x=1126:y=566:w=70:h=68:color=black:t=fill,cas=0.3',
   '-c:v', 'libwebp', '-quality', '74', '-compression_level', '6', path.join(watchOut, '%04d.webp')],
  { stdio: 'inherit' },
)

let bytes = 0
for (let i = 1; i <= 240; i++) {
  const n = String(i).padStart(4, '0') + '.webp'
  const buf = await sharp(path.join(root, 'public/strands', n))
    .resize(1280, 720, { kernel: 'lanczos3' })
    .webp({ quality: 64, effort: 6, smartSubsample: true })
    .toBuffer()
  writeFileSync(path.join(strandsOut, n), buf)
  bytes += buf.length
}
console.log('→ public/strands/sm:', (bytes / 1e6).toFixed(1), 'MB')
