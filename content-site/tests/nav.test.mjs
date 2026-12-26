import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
const nav = (html) => /<nav class="nav"[\s\S]*?<\/nav>/.exec(html)[0];
const menuLinks = (html) =>
  [...nav(html).split('class="nav__brand"')[0].matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    .filter((m) => m[1] !== '#main')
    .map((m) => `${m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()} ${m[1]}`);

const blog = read('content-site/src/layouts/Base.astro');

test('the blog header and the static page headers offer the same menu', () => {
  assert.ok(menuLinks(blog).includes('Sigil Rooms (invite only) https://rooms.rewritelabs.io'));
  for (const file of ['index.html', 'sites.html', 'case-study.html', 'sigil.html', 'privacy.html', 'about.html']) {
    const html = read(`website/${file}`);
    assert.deepEqual(menuLinks(html), menuLinks(blog), `${file} and Base.astro menus differ`);
    for (const source of [html, blog]) {
      assert.match(nav(source), /class="nav__toggle" aria-label="Menu" aria-expanded="false" aria-controls="nav-menu"/);
      assert.match(nav(source), /id="nav-menu"/);
    }
  }
});
