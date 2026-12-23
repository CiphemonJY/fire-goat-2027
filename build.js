#!/usr/bin/env node
'use strict';
/* Builds index.html, one file that works offline, from template.html,
 * data/lny2027_matrix.json, data/wish_verdicts.json and fonts/. */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = __dirname;
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const font = (f) => `data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'fonts', f)).toString('base64')}`;
// "<" is escaped so no line of text can close the script tag.
const json = (f) => JSON.stringify(JSON.parse(read(f)), null, 1).replace(/</g, '\\u003c');

function build() {
  const parts = {
    FONT_400: font('text-400.woff2'),
    FONT_700: font('text-700.woff2'),
    FONT_STEMS: font('stems-branches.woff2'),
    MATRIX: json('data/lny2027_matrix.json'),
    WISHES: json('data/wish_verdicts.json'),
  };
  return read('template.html').replace(/\{\{(\w+)\}\}/g, (_, k) => parts[k]);
}

module.exports = { build };
if (require.main === module) {
  fs.writeFileSync(path.join(ROOT, 'index.html'), build());
  console.log('Wrote index.html');
}
