import fs from 'node:fs';
import path from 'node:path';

function resolveDefaultImgDir(): string {
  const cwd = process.cwd();
  const fromContentSite = path.resolve(cwd, '..', 'website', 'img', 'briefings');
  if (fs.existsSync(path.resolve(cwd, '..', 'website'))) return fromContentSite;
  return path.resolve(cwd, 'website', 'img', 'briefings');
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
