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

export interface BriefingInfographic {
  src: string;
  alt: string;
  width: number;
  height: number;
}

/**
 * Returns `/img/briefings/<slug>.png` when the generated infographic exists on disk,
 * otherwise falls back to `/og.png`.
 */
export function briefingImageFor(slug: string, imgDir = resolveDefaultImgDir()): string {
  if (!SAFE_SLUG.test(slug)) return '/og.png';
  const candidate = path.join(imgDir, `${slug}.png`);
  return fs.existsSync(candidate) ? `/img/briefings/${slug}.png` : '/og.png';
}

/**
 * Returns embed metadata for the briefing page when the dated PNG exists on disk.
 * Prefers `alt_text` from the sibling `<slug>.json` manifest; falls back to a concise
 * generated alt string when the manifest is missing or malformed.
 * Returns `null` when no PNG exists (page renders unchanged with no embed).
 */
export function briefingInfographicFor(
  slug: string,
  fallback?: { leadTheme?: string; dateLabel?: string; title?: string },
  imgDir = resolveDefaultImgDir(),
): BriefingInfographic | null {
  if (!SAFE_SLUG.test(slug)) return null;
  const pngPath = path.join(imgDir, `${slug}.png`);
  if (!fs.existsSync(pngPath)) return null;

  let alt = '';
  const manifestPath = path.join(imgDir, `${slug}.json`);
  if (fs.existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (typeof manifest?.alt_text === 'string' && manifest.alt_text.trim().length > 0) {
        alt = manifest.alt_text.trim();
      }
    } catch {
      // Ignore malformed manifest and fall back to generated alt text.
    }
  }

  if (!alt) {
    const label = fallback?.dateLabel || slug;
    const topic = fallback?.leadTheme || fallback?.title;
    alt = topic
      ? `Rewrite Labs Daily AI Briefing infographic (${label}): ${topic}`
      : `Rewrite Labs Daily AI Briefing infographic (${label})`;
  }

  return {
    src: `/img/briefings/${slug}.png`,
    alt,
    width: 1600,
    height: 900,
  };
}
