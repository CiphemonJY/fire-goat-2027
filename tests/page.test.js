'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { Solar } = require('lunar-javascript');
const { build } = require('../build.js');

const ROOT = path.join(__dirname, '..');
const matrix = require('../data/lny2027_matrix.json');
const wishes = require('../data/wish_verdicts.json');
const html = build();

// The logic is tested as the page runs it: the script up to the page section.
const logic = html.slice(html.indexOf('<script>') + 8, html.indexOf('// ---------- page'));
const page = vm.runInNewContext(`${logic}\n({ dayMaster, verdictFor, forecast, monthDay, calendarFile })`);
const bucket = (w) => page.verdictFor(w, '2000-01-01').bucket;
// Ten dates in a row cover all ten Day Masters. No real person's birthday.
const DATES = Array.from({ length: 10 }, (_, i) => `2000-01-${String(i + 1).padStart(2, '0')}`);
const SAMPLES = ['Win the lottery', 'Find love', 'Get a raise without working harder', 'Take a real vacation', 'Finally keep a plant alive'];

test('index.html is up to date with its template and data', () => {
  assert.equal(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), html, 'run: npm run build');
});

test('6 February 2027 opens a Ding Wei Goat year', () => {
  const l = Solar.fromYmd(2027, 2, 6).getLunar();
  assert.deepEqual([l.getMonth(), l.getDay(), l.getYearInGanZhi(), l.getYearShengXiao()], [1, 1, '丁未', '羊']);
});

test('the Day Master matches lunar-javascript for every day from 1900 to 2100', () => {
  for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2100, 11, 31); t += 86400000) {
    const d = new Date(t);
    const date = d.toISOString().slice(0, 10);
    const want = Solar.fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).getLunar().getDayGan();
    if (page.dayMaster(date) !== want) assert.fail(`${date}: ${page.dayMaster(date)}, not ${want}`);
  }
});

test('ten Day Masters, named right and tagged by how Ding (Yin Fire) meets each one', () => {
  const want = {
    甲: ['Yang Wood (Jia)', /Output/], 乙: ['Yin Wood (Yi)', /Output/],
    丙: ['Yang Fire (Bing)', /Rival/], 丁: ['Yin Fire (Ding)', /Mirror/],
    戊: ['Yang Earth (Wu)', /Support/], 己: ['Yin Earth (Ji)', /Support/],
    庚: ['Yang Metal (Geng)', /Rules/], 辛: ['Yin Metal (Xin)', /Spotlight/],
    壬: ['Yang Water (Ren)', /Match/], 癸: ['Yin Water (Gui)', /Clash/], // Ding combines with Ren and clashes with Gui
  };
  assert.deepEqual(Object.keys(matrix), Object.keys(want));
  for (const [stem, m] of Object.entries(matrix)) {
    assert.equal(m.day_master, want[stem][0]);
    assert.match(m.element_note, want[stem][1], stem);
    assert.ok(m.vibe && m.green_light, stem);
  }
});

test('wishes go to the right answer', () => {
  const cases = {
    money: ['Win the lottery', 'be RICH', 'win the lottery and quit my job'],
    love: ['Find love', 'get married', 'a date with someone nice'],
    career: ['Get a raise without working harder', 'new job'],
    travel: ['a real vacation', 'Trip to Japan'],
    gentle: ['beat cancer', 'Mom gets out of the hospital', 'have a baby', 'stay sober', 'get over my divorce'],
    crisis: ['I want to die', 'kill myself'],
    fallback: ['Finally keep a plant alive', 'gloves', 'learn to love myself', 'a release date for my game', 'raise chickens', 'enrich my mind', '<b>hi</b>'],
  };
  for (const [want, list] of Object.entries(cases)) for (const w of list) assert.equal(bucket(w), want, w);
});

test('fifteen fallback lines, seeded by birth day plus wish length', () => {
  assert.equal(new Set(wishes.fallback).size, 15);
  const at = (w, d) => page.verdictFor(w, d).text;
  assert.equal(at('plants', '2000-01-04'), wishes.fallback[10]);
  assert.equal(at('plants', '2000-01-04'), at(' plants ', '1990-07-04'));
  assert.notEqual(at('plants', '2000-01-04'), at('cactuses', '2000-01-04'));
});

test('the page asks nothing of the network', () => {
  assert.doesNotMatch(html, /\b(src|href)="?https?:|url\(https?:|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|\{\{/);
  assert.match(html, /default-src 'none'/);
});

test('the birthday shows as month and day, and the calendar file repeats every year', () => {
  assert.equal(page.monthDay('1996-03-04'), 'March 4');
  const file = (date, now) => page.calendarFile(date, new Date(now), 'x');
  const next = file('1996-03-04', '2026-12-23T12:00:00');
  for (const line of ['DTSTART;VALUE=DATE:20270304', 'DTEND;VALUE=DATE:20270305', 'RRULE:FREQ=YEARLY', 'SUMMARY:Birthday']) assert.ok(next.split('\r\n').includes(line), line);
  assert.doesNotMatch(next, /1996/);
  assert.match(file('1996-12-23', '2026-12-23T12:00:00'), /DTSTART;VALUE=DATE:20261223\r\nDTEND;VALUE=DATE:20261224/);
  const leap = file('1996-02-29', '2026-12-23T12:00:00');
  assert.match(leap, /DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301\r\nRRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1/);
});

// ---------- in a real browser, when there is one ----------

const chrome = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => p && fs.existsSync(p));

test('all ten Day Masters and five wishes render without an error', { skip: chrome ? false : 'no Chrome found; set CHROME' }, () => {
  const check = `<script>(async () => {
    const log = window.problems; let shown = 0;
    try {
      for (const d of ${JSON.stringify(DATES)}) for (const w of ${JSON.stringify(SAMPLES)}) {
        $('birthday').value = d; $('wish').value = w; $('ask').requestSubmit(); if (!$('shake').hidden) { shaking = null; show(forecast(d, w)); }
        const f = forecast(d, w);
        for (const [id, text] of [['who', f.who], ['tag', f.tag], ['vibe', f.vibe], ['move', f.move], ['verdict', f.verdict.text]])
          if (!text || $(id).textContent !== text || !$(id).offsetHeight) log.push(id + ' ' + d + ' ' + w);
        shown += 1; $('again').click();
        if ($('birthday').value !== d || $('wish').value !== '') log.push('reset ' + d);
      }
      // The whole way through, tapping the cup as someone who can't shake the phone would.
      lastWho = ''; $('wish').value = 'Learn to surf'; $('ask').requestSubmit();
      if ($('shake').hidden) log.push('no cup');
      for (let i = 0; i < 4; i += 1) $('tap').click();
      for (let i = 0; i < 60 && $('reveal').hidden; i += 1) await new Promise((r) => setTimeout(r, 50));
      if ($('reveal').hidden || !$('shake').hidden || $('verdict').textContent !== forecast($('birthday').value, 'Learn to surf').verdict.text) log.push('no card after the cup');
      const png = await draw(forecast('2000-01-01', 'Win the lottery'));
      if (!png || png.size < 10000) log.push('no picture');
    } catch (e) { log.push(String(e)); }
    document.title = 'checked ' + shown + ' ' + JSON.stringify(log);
  })();</script></body>`;
  const watch = `<script>window.problems = []; addEventListener('error', (e) => problems.push(e.message)); addEventListener('unhandledrejection', (e) => problems.push(String(e.reason)));
    console.error = (...a) => problems.push(a.join(' '));</script><style>`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lny-'));
  try {
    const file = path.join(dir, 'page.html');
    fs.writeFileSync(file, html.replace('<style>', () => watch).replace('</body>', () => check));
    const r = spawnSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', `--user-data-dir=${dir}/profile`,
      '--virtual-time-budget=10000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 60000, maxBuffer: 1e7 });
    assert.equal((/<title>(.*?)<\/title>/.exec(r.stdout) || [])[1], 'checked 50 []', r.stderr);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
