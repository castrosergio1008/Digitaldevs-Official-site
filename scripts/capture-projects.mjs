// Capture real screenshots of the live portfolio projects and convert them to
// lightweight WebP assets consumed by src/components/Portfolio.tsx.
//
// Usage: node scripts/capture-projects.mjs (or `npm run capture:projects`)
//
// Contract (frozen in docs/design/2026-12-08-portafolio-preview.md §4.2/§4.3):
// - viewport 1280x720, deviceScaleFactor 1, viewport-only (fullPage: false)
// - native theme: Playwright defaults to a light color scheme; nothing is forced
// - goto with waitUntil: 'networkidle' and a 30s timeout
// - if goto throws or the response status is >= 400, no file is written and the
//   script exits with code 1 (the project keeps its styled fallback)
// - PNG -> WebP 1120x630 via ImageMagick (`-strip -quality 80`), fed on stdin
// - each capture must weigh <= 80 KB or the script fails
//
// Screenshots are photographs of the sites: the original three were taken on
// 2026-12-08 and dadriana on 2026-12-09. Re-run this script whenever a live
// project is redesigned.

import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, statSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const VIEWPORT = { width: 1280, height: 720 }
const NAV_TIMEOUT_MS = 30_000
// networkidle can resolve before client-side charts finish animating (the admin
// dashboard's Recharts donut renders a spinner otherwise). A short settle delay
// after networkidle gives animations time to complete before the screenshot.
// Documented deviation from the frozen capture spec (approved by the task owner).
const SETTLE_MS = 2_000
const MAX_BYTES = 80 * 1024
const FINAL_WIDTH = 1120
const FINAL_HEIGHT = 630

// Keep this manifest in sync with the `preview` field in src/lib/content.ts.
// `taskmanager` is intentionally absent: its API is down (HTTP 500) and must
// keep the styled fallback instead of a fake or stale capture.
const TARGETS = [
  { key: 'saasify', url: 'https://saasify-landing-mu.vercel.app/', out: 'public/projects/saasify.webp' },
  { key: 'dashboard', url: 'https://dashboard-admin-mu-beige.vercel.app/', out: 'public/projects/dashboard.webp' },
  { key: 'portfolio', url: 'https://portafolio-ten-zeta-22.vercel.app/', out: 'public/projects/portfolio.webp' },
  { key: 'dadriana', url: 'https://dadriana-tienda.vercel.app/', out: 'public/projects/dadriana.webp' },
]

function toKb(bytes) {
  return (bytes / 1024).toFixed(1)
}

function convertPngToWebP(pngBuffer, outPath) {
  const result = spawnSync(
    'magick',
    ['-', '-resize', `${FINAL_WIDTH}x${FINAL_HEIGHT}`, '-strip', '-quality', '80', outPath],
    { input: pngBuffer, maxBuffer: 32 * 1024 * 1024 },
  )
  if (result.error) {
    throw new Error(`magick failed to start: ${result.error.message}`)
  }
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').toString().trim()
    throw new Error(`magick exited with code ${result.status}${detail ? `: ${detail}` : ''}`)
  }
}

function readDimensions(file) {
  const result = spawnSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error(`magick identify failed for ${file}: ${(result.stderr || '').toString().trim()}`)
  }
  const [width, height] = result.stdout.trim().split(/\s+/).map(Number)
  return { width, height }
}

async function captureTarget(browser, target) {
  const outPath = path.join(ROOT, target.out)
  mkdirSync(path.dirname(outPath), { recursive: true })

  // Never silently reuse a previous capture: a failed run must leave no file.
  if (existsSync(outPath)) unlinkSync(outPath)

  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
  })
  try {
    const page = await context.newPage()
    let response
    try {
      response = await page.goto(target.url, { waitUntil: 'networkidle', timeout: NAV_TIMEOUT_MS })
    } catch (error) {
      throw new Error(`navigation failed: ${error instanceof Error ? error.message : String(error)}`)
    }
    const status = response ? response.status() : 0
    if (!response || status >= 400) {
      throw new Error(`unexpected HTTP status ${status} (expected < 400)`)
    }

    await page.waitForTimeout(SETTLE_MS)

    const png = await page.screenshot({ fullPage: false, type: 'png' })
    convertPngToWebP(png, outPath)

    const { size } = statSync(outPath)
    if (size > MAX_BYTES) {
      throw new Error(`capture is ${toKb(size)} KB (limit ${toKb(MAX_BYTES)} KB)`)
    }

    const { width, height } = readDimensions(outPath)
    if (width !== FINAL_WIDTH || height !== FINAL_HEIGHT) {
      throw new Error(`unexpected dimensions ${width}x${height} (expected ${FINAL_WIDTH}x${FINAL_HEIGHT})`)
    }

    return { key: target.key, url: target.url, out: target.out, size, width, height }
  } finally {
    await context.close()
  }
}

async function main() {
  const browser = await chromium.launch()
  const results = []
  try {
    for (const target of TARGETS) {
      results.push(await captureTarget(browser, target))
    }
  } finally {
    await browser.close()
  }

  for (const result of results) {
    console.log(
      `✓ ${result.key}: ${result.width}x${result.height} WebP, ${toKb(result.size)} KB -> ${result.out}`,
    )
  }
  console.log(`Captured ${results.length} project previews.`)
}

main().catch((error) => {
  console.error(`✗ capture:projects failed: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
