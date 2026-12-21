import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function resolveDefaultImgDir(): string {
  // Walk upward from import.meta.url so this works both unbundled (node --test)
  // and when Astro bundles the module inside content-site/dist/.
  let dir = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const candidate = path.join(dir, 'website');
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return path.join(candidate, 'img', 'briefings');
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(process.cwd(), '..', 'website', 'img', 'briefings');
}

const SAFE_SLUG = /^[a-z0-9-]+$/i;

/**
 * Returns `/img/briefings/<slug>.png` when the generated infographic exists on disk,
 * otherwise falls back to `/og.png`.
 */
export function briefingImageFor(slug: string, imgDir = resolveDefaultImgDir()): string {
  if (!SAFE_SLUG.test(slug)) return '/og.png';
  const candidate = path.join(imgDir, `${slug}.png`);
  return fs.existsSync(candidate) ? `/img/briefings/${slug}.png` : '/og.png';
}
