import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// The canonical origin. Override with SITE_URL at build time (Vercel: Project Settings → Environment Variables).
const SITE_URL = (process.env.SITE_URL || 'https://kanishq-surendran.vercel.app').replace(/\/$/, '')

/**
 * Build-time SEO/GEO plumbing:
 *  - fills %SITE_URL% in index.html
 *  - preloads the above-the-fold fonts and the hero portrait (their names carry content hashes, so
 *    they can only be known after bundling)
 *  - emits robots.txt, sitemap.xml, llms.txt and the web manifest with the same origin
 */
function seo(): Plugin {
  return {
    name: 'site-seo',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        let out = html.replaceAll('%SITE_URL%', SITE_URL)
        if (ctx.bundle) {
          const want = [
            { re: /cormorant-latin-wght-normal-.*\.woff2$/, as: 'font', type: 'font/woff2' },
            { re: /cormorant-latin-wght-italic-.*\.woff2$/, as: 'font', type: 'font/woff2' },
            { re: /hanken-grotesk-latin-wght-normal-.*\.woff2$/, as: 'font', type: 'font/woff2' },
            { re: /me-front-hero-.*\.webp$/, as: 'image', type: 'image/webp' },
          ]
          const tags = want
            .flatMap((w) => Object.keys(ctx.bundle!).filter((f) => w.re.test(f)).map((f) => ({ f, w })))
            .map(({ f, w }) => `    <link rel="preload" href="/${f}" as="${w.as}" type="${w.type}"${w.as === 'font' ? ' crossorigin' : ''} />`)
          if (tags.length) out = out.replace('</head>', tags.join('\n') + '\n  </head>')
        }
        return out
      },
    },
    generateBundle() {
      const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source })
      emit('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)
      emit(
        'sitemap.xml',
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE_URL}/</loc><changefreq>monthly</changefreq><priority>1.0</priority></url>\n</urlset>\n`,
      )
      emit(
        'llms.txt',
        `# Kanishq Surendran

> Personal site of Kanishq Surendran, a developer with an eye for motion, film and typography. "A study in motion": a slow, cinematic design showcase, not a project portfolio.

## About
- One scrolling page of thirteen scenes: kinetic type, scroll-driven animation, a pinned film of a mechanical watch coming apart movement by movement, a glass study, and a quiet sign-off.
- It is built with React, GSAP, Lenis and Canvas. The site needs JavaScript to play; there is no separate text version of the scenes.

## Links
- [Site](${SITE_URL}/): the showcase itself
- [GitHub](https://github.com/FLASH860): code
- [LinkedIn](https://www.linkedin.com/in/kanishq-surendran-058010333): professional profile
`,
      )
      emit(
        'site.webmanifest',
        JSON.stringify(
          {
            name: 'Kanishq Surendran',
            short_name: 'K·S',
            description: 'A study in motion.',
            start_url: '/',
            display: 'browser',
            background_color: '#0b0a09',
            theme_color: '#0b0a09',
            icons: [
              { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            ],
          },
          null,
          2,
        ),
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), seo()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src'), '@assets': path.resolve(import.meta.dirname, 'assets') } },
  server: { port: 5173, host: true },
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: {
        // stable vendor chunks cache across deploys and parse in parallel
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'gsap', test: /node_modules[\\/]gsap[\\/]/ },
            { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
          ],
        },
      },
    },
  },
})
