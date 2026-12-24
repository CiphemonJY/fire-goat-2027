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
const page = vm.runInNewContext(`${logic}\n({ dayMaster, verdictFor, forecast, monthDay, calendarFile, languageOf, TEXT, setLang: (l) => { lang = l; } })`);
const bucket = (w) => page.verdictFor(w).bucket;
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
    love: ['Find love', 'a date with someone nice'],
    marriage: ['finding a wife', 'get married', 'find my soulmate', 'a husband who cooks'],
    career: ['Get a raise without working harder', 'new job'],
    travel: ['a real vacation', 'Trip to Japan'],
    gentle: ['beat cancer', 'Mom gets out of the hospital', 'have a baby', 'stay sober', 'get over my divorce'],
    crisis: ['I want to die', 'kill myself'],
    fallback: ['Finally keep a plant alive', 'gloves', 'learn to love myself', 'a release date for my game', 'raise chickens', 'enrich my mind', '<b>hi</b>'],
  };
  for (const [want, list] of Object.entries(cases)) for (const w of list) assert.equal(bucket(w), want, w);
});

test('wishes typed in Chinese go to the right answer, in both scripts', () => {
  const cases = {
    money: ['中樂透', '中彩票', '發財', '发财', '暴富'],
    love: ['脫單', '脱单', '交女朋友', '找到真愛'],
    marriage: ['結婚', '找个老婆', '娶老婆', '遇見另一半'],
    career: ['加薪，但不用更努力', '升职加薪', '換工作', '换老板'],
    travel: ['去日本玩', '出國旅行', '环球旅游'],
    gentle: ['媽媽早日康復', '妈妈身体健康', '戰勝癌症', '生個孩子', '走出離婚', '失恋了', '戒酒'],
    crisis: ['我不想活了', '我想死', '自殺', '自杀', '伤害自己'],
    fallback: ['終於養活一盆植物', '学会冲浪', '變成早起的人', '准时回一条消息'],
  };
  for (const [want, list] of Object.entries(cases)) for (const w of list) assert.equal(bucket(w), want, w);
});

test('both Chinese versions have every line, and the phone picks the script', () => {
  const { en, 'zh-Hant': hant, 'zh-Hans': hans } = page.TEXT;
  for (const [name, zh] of Object.entries({ hant, hans })) {
    assert.deepEqual(Object.keys(zh.ui), Object.keys(en.ui), name);
    assert.deepEqual(Object.keys(zh.matrix), Object.keys(matrix), name);
    for (const m of Object.values(zh.matrix)) for (const key of Object.keys(matrix.甲)) assert.ok(m[key], `${name} ${key}`);
    assert.deepEqual(Object.keys(zh.verdicts), wishes.buckets.map((b) => b.id), name);
    assert.equal(new Set(zh.fallback).size, 15, name);
    for (const b of wishes.buckets) assert.equal([].concat(zh.verdicts[b.id]).length, [].concat(b.verdict).length, `${name} ${b.id}`);
    assert.match(zh.verdicts.crisis, /988/);
  }
  for (const [tag, want] of Object.entries({ 'en-US': 'en', '': 'en', 'es-MX': 'en', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-Hant-US': 'zh-Hant', 'zh-CN': 'zh-Hans', 'zh-Hans-HK': 'zh-Hans', zh: 'zh-Hans' }))
    assert.equal(page.languageOf(tag), want, tag);
  page.setLang('zh-Hant');
  const f = page.forecast('2000-01-01', 'gloves');
  page.setLang('en');
  assert.ok(hant.fallback.includes(f.verdict.text));
  assert.match(f.who, /火羊年/);
  assert.equal(f.master, page.forecast('2000-01-01', 'gloves').master, 'a pull is kept the same way in every language');
});

test('luck picks the line, from the right pile, and never the same one twice running', () => {
  assert.equal(new Set(wishes.fallback).size, 15);
  const piles = { plants: wishes.fallback, ...Object.fromEntries(['money', 'travel', 'career', 'marriage', 'love'].map((id) => [id, wishes.buckets.find((b) => b.id === id).verdict])) };
  for (const [wish, pile] of Object.entries(piles)) {
    assert.deepEqual(pile.map((_, i) => page.verdictFor(wish, (i + 0.5) / pile.length).text), pile, wish);
    assert.equal(page.verdictFor(wish, 0.9999999).text, pile[pile.length - 1]);
    for (let i = 0; i < 200; i += 1) assert.notEqual(page.forecast('2000-01-01', wish, pile[0]).verdict.text, pile[0]);
  }
  // Serious wishes are never left to luck.
  for (const [wish, tone] of [['beat cancer', 'gentle'], ['I want to die', 'crisis']]) for (const luck of [0, 0.5, 0.99]) {
    const v = page.verdictFor(wish, luck);
    assert.equal(v.tone, tone);
    assert.equal(v.text, wishes.buckets.find((b) => b.id === tone).verdict);
  }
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

test('all ten Day Masters and five wishes render in three languages without an error', { skip: chrome ? false : 'no Chrome found; set CHROME' }, () => {
  const check = `<script>(async () => {
    const log = window.problems; let shown = 0;
    try {
      for (const l of Object.keys(TEXT)) { $('lang').value = l; $('lang').dispatchEvent(new Event('change')); for (const d of ${JSON.stringify(DATES)}) for (const w of ${JSON.stringify(SAMPLES)}) {
        $('birthday').value = d; $('wish').value = w; $('ask').requestSubmit(); if (!$('shake').hidden) { shaking = null; show(forecast(d, w)); }
        const f = last;
        for (const [id, text] of [['who', f.who], ['tag', f.tag], ['vibe', f.vibe], ['move', f.move], ['verdict', f.verdict.text]])
          if (!text || $(id).textContent !== text || !$(id).offsetHeight) log.push(id + ' ' + d + ' ' + w);
        shown += 1; $('again').click();
        if ($('birthday').value !== d || $('wish').value !== '') log.push('reset ' + d);
      } }
      // The whole way through, tapping the cup as someone who can't shake the phone would.
      lastWho = ''; $('wish').value = 'Learn to surf'; $('ask').requestSubmit();
      if ($('shake').hidden) log.push('no cup');
      for (let i = 0; i < 6; i += 1) $('tap').click();
      for (let i = 0; i < 60 && $('reveal').hidden; i += 1) await new Promise((r) => setTimeout(r, 50));
      if ($('reveal').hidden || !$('shake').hidden || $('verdict').textContent !== last.verdict.text || !(TEXT[lang].fallback || WISHES.fallback).includes(last.verdict.text)) log.push('no card after the cup');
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
      '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 60000, maxBuffer: 1e7 });
    assert.equal((/<title>(.*?)<\/title>/.exec(r.stdout) || [])[1], 'checked 150 []', r.stderr);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
});
