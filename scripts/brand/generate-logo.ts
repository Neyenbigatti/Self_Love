/**
 * One-off brand asset generator.
 * Source: public/brand/Logo_Cosmetologialu.jpeg (calla lily + "LU" mark in sage green,
 * "Lucía Uncal" script in dusty pink below it).
 * Outputs (public/brand): logo-mark.png; (public): icon-light-32x32.png,
 * icon-dark-32x32.png, apple-icon.png, icon-192x192.png (opaque cream, for Google
 * search favicon: square, multiple of 48px); (app): favicon.ico (PNG-embedded
 * 16/32/48 ICO, served at /favicon.ico by the Next.js file convention).
 * Run: npx tsx scripts/brand/generate-logo.ts
 *
 * The mark's bounding box is detected from pixel data: non-white pixels are
 * classified green (g > r) vs pink (r > g); the script text is excluded by
 * only keeping the first vertical block of green rows.
 */
import sharp, { type Color } from 'sharp'
import path from 'node:path'
import { writeFileSync } from 'node:fs'

const root = path.resolve(__dirname, '..', '..')
const SRC = path.join(root, 'public/brand/Logo_Cosmetologialu.jpeg')
const BRAND_GREEN = { r: 0x94, g: 0xa8, b: 0x9a }
const NON_WHITE = 235 // min(r,g,b) below this counts as ink for bbox detection

async function main() {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: W, height: H } = info
  const px = (x: number, y: number) => {
    const i = (y * W + x) * 3
    return [data[i], data[i + 1], data[i + 2]] as const
  }

  // Rows containing green ink
  const greenRow: boolean[] = new Array(H).fill(false)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = px(x, y)
      if (Math.min(r, g, b) < NON_WHITE && g > r + 4 && g >= b) {
        greenRow[y] = true
        break
      }
    }
  }
  // Take the first contiguous green block (allowing gaps up to 40px, e.g. between lily and LU)
  let top = -1
  let bottom = -1
  let gap = 0
  for (let y = 0; y < H; y++) {
    if (greenRow[y]) {
      if (top < 0) top = y
      bottom = y
      gap = 0
    } else if (top >= 0 && ++gap > 40) break
  }
  if (top < 0) throw new Error('green mark not found')

  let left = W
  let right = 0
  for (let y = top; y <= bottom; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = px(x, y)
      if (Math.min(r, g, b) < NON_WHITE && g > r + 4 && g >= b) {
        if (x < left) left = x
        if (x > right) right = x
      }
    }
  }
  const pad = Math.round((bottom - top) * 0.04)
  const box = {
    left: Math.max(0, left - pad),
    top: Math.max(0, top - pad),
    width: Math.min(W, right + pad + 1) - Math.max(0, left - pad),
    height: Math.min(H, bottom + pad + 1) - Math.max(0, top - pad),
  }
  console.log('mark bbox', box)

  // Crop, then alpha = distance from white, color = brand green (no white halo)
  const crop = await sharp(SRC).extract(box).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const out = Buffer.alloc(box.width * box.height * 4)
  // Ink darkness of the sage stroke ~ (255 - min channel) of the brand green
  const full = 255 - Math.min(BRAND_GREEN.r, BRAND_GREEN.g, BRAND_GREEN.b)
  for (let i = 0, j = 0; i < crop.data.length; i += 3, j += 4) {
    const m = Math.min(crop.data[i], crop.data[i + 1], crop.data[i + 2])
    let a = (255 - m) / full
    a = a < 0.04 ? 0 : Math.min(1, a * 1.0)
    out[j] = BRAND_GREEN.r
    out[j + 1] = BRAND_GREEN.g
    out[j + 2] = BRAND_GREEN.b
    out[j + 3] = Math.round(a * 255)
  }
  const mark = sharp(out, { raw: { width: box.width, height: box.height, channels: 4 } })
  const markPng = await mark.png().toBuffer()
  await sharp(markPng).toFile(path.join(root, 'public/brand/logo-mark.png'))

  const square = async (size: number, inner: number, bg: Color) =>
    sharp({ create: { width: size, height: size, channels: 4, background: bg } })
      .composite([
        {
          input: await sharp(markPng)
            .resize(inner, inner, { fit: 'inside', kernel: 'lanczos3' })
            .toBuffer(),
          gravity: 'centre',
        },
      ])
      .png()

  const transparent = { r: 0, g: 0, b: 0, alpha: 0 }
  await (await square(32, 30, transparent)).toFile(path.join(root, 'public/icon-light-32x32.png'))
  await (await square(32, 30, transparent)).toFile(path.join(root, 'public/icon-dark-32x32.png'))
  await (await square(180, 140, { r: 250, g: 248, b: 245, alpha: 1 })).toFile(
    path.join(root, 'public/apple-icon.png'),
  )

  // Opaque favicons (cream background, no transparency)
  const cream = { r: 250, g: 248, b: 245, alpha: 1 }
  await (await square(192, 150, cream)).flatten({ background: cream }).toFile(
    path.join(root, 'public/icon-192x192.png'),
  )
  const icoSizes = [16, 32, 48]
  const icoPngs = await Promise.all(
    icoSizes.map(async (s) =>
      (await square(s, Math.round(s * 0.84), cream)).flatten({ background: cream }).toBuffer(),
    ),
  )
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(icoSizes.length, 4)
  let offset = 6 + 16 * icoSizes.length
  const entries = icoSizes.map((s, i) => {
    const e = Buffer.alloc(16)
    e[0] = s
    e[1] = s
    e.writeUInt16LE(1, 4) // planes
    e.writeUInt16LE(32, 6) // bpp
    e.writeUInt32LE(icoPngs[i].length, 8)
    e.writeUInt32LE(offset, 12)
    offset += icoPngs[i].length
    return e
  })
  writeFileSync(path.join(root, 'app/favicon.ico'), Buffer.concat([header, ...entries, ...icoPngs]))

  for (const f of ['public/brand/logo-mark.png', 'public/icon-light-32x32.png', 'public/icon-dark-32x32.png', 'public/apple-icon.png', 'public/icon-192x192.png']) {
    const m = await sharp(path.join(root, f)).metadata()
    console.log(f, m.width + 'x' + m.height)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
