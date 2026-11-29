// Renders the share image and icons (Titan #817) with Playwright's Chromium:
//   public/og-image.png        1200x630 (Open Graph / Twitter card), from public/hero.jpeg
//   public/apple-touch-icon.png 180x180, from public/favicon.svg
// Run in the Playwright image (browsers included), from the repo root:
//   docker run --rm -u $(id -u):$(id -g) -e HOME=/tmp -v "$PWD":/w -w /w \
//     mcr.microsoft.com/playwright:v1.65.1-noble node scripts/og/generate.mjs
import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'

const root = process.cwd()
const work = await mkdtemp(path.join(tmpdir(), 'og-'))
await copyFile(path.join(root, 'scripts/og/og-image.html'), path.join(work, 'og.html'))
await copyFile(path.join(root, 'public/hero.jpeg'), path.join(work, 'hero.jpeg'))

const browser = await chromium.launch()
try {
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await og.goto(pathToFileURL(path.join(work, 'og.html')).href)
  await og.evaluate(() => document.fonts.ready)
  await og.screenshot({ path: path.join(root, 'public/og-image.png') })

  const svg = await readFile(path.join(root, 'public/favicon.svg'), 'utf8')
  const icon = await browser.newPage({ viewport: { width: 180, height: 180 } })
  await icon.setContent(`<html><body style="margin:0;background:#1d4ed8">${svg.replace('<svg ', '<svg width="180" height="180" ')}</body></html>`)
  await icon.screenshot({ path: path.join(root, 'public/apple-touch-icon.png') })
} finally {
  await browser.close()
  await rm(work, { recursive: true, force: true })
}
console.log('public/og-image.png e public/apple-touch-icon.png gerados')
