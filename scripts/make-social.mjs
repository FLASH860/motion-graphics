// Social card + app icons, built from the processed hero portrait (original photos are never touched).
// → public/og.jpg (1200x630), public/apple-touch-icon.png, public/icon-192.png, public/icon-512.png
// Usage: node scripts/make-social.mjs
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pub = (f) => path.join(root, 'public', f)

// ── social card: the portrait on the site's own dark ground with its brass glow, name beneath ──
const W = 1200
const H = 630
const portrait = await sharp(path.join(root, 'assets/processed/me-front-hero.webp'))
  .resize({ height: 560, fit: 'inside' })
  .toBuffer({ resolveWithObject: true })
const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><radialGradient id="g" cx="50%" cy="42%" r="55%"><stop offset="0" stop-color="#3a2a18" stop-opacity=".9"/><stop offset="1" stop-color="#0b0a09" stop-opacity="0"/></radialGradient></defs>
  <rect width="${W}" height="${H}" fill="#0b0a09"/><rect width="${W}" height="${H}" fill="url(#g)"/>
  <text x="64" y="${H - 128}" font-family="Georgia, 'Times New Roman', serif" font-size="72" fill="#ece6da" letter-spacing="1">Kanishq</text>
  <text x="64" y="${H - 64}" font-family="Georgia, 'Times New Roman', serif" font-size="72" fill="#ece6da" letter-spacing="1">Surendran</text>
  <text x="68" y="${H - 28}" font-family="Arial, Helvetica, sans-serif" font-size="18" fill="#c9a26b" letter-spacing="6">A STUDY IN MOTION</text>
</svg>`)
await sharp(bg)
  .composite([{ input: portrait.data, left: W - portrait.info.width + 150, top: H - portrait.info.height }])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(pub('og.jpg'))

// ── icons from the favicon mark ──
for (const [file, size] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
  await sharp(pub('favicon.svg'), { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(pub(file))
}
console.log('→ public/og.jpg + icons')
