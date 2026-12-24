#!/usr/bin/env node
'use strict';
/* Builds index.html, one file that works offline, from template.html,
 * the tables in data/ and fonts/. */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const TYPES = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const image = (f) => `data:${TYPES[path.extname(f)]};base64,${fs.readFileSync(path.resolve(ROOT, f)).toString('base64')}`;
const font = (f) => `data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'fonts', f)).toString('base64')}`;
// "<" is escaped so no line of text can close the script tag.
const json = (f) => JSON.stringify(JSON.parse(read(f)), null, 1).replace(/</g, '\\u003c');

/** `art` is { animals, ground }: twelve names from 子 to 亥, each a cut-out in art/, and the red behind them. */
function build(art = JSON.parse(read('data/art.json'))) {
  const parts = {
    FONT_400: font('text-400.woff2'),
    FONT_700: font('text-700.woff2'),
    ARTS: JSON.stringify(art.animals.map((name) => image(`art/${name}.webp`)), null, 1),
    ART_GROUND: art.ground,
    MATRIX: json('data/lny2027_matrix.json'),
    WISHES: json('data/wish_verdicts.json'),
    EN: json('data/en.json'),
    HANT: json('data/zh-Hant.json'),
    HANS: json('data/zh-Hans.json'),
  };
  return read('template.html').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k]);
}

module.exports = { build };
if (require.main === module) {
  fs.writeFileSync(path.join(ROOT, 'index.html'), build());
  console.log('Wrote index.html');
}
