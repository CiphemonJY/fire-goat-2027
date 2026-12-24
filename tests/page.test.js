'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { Solar, LunarUtil } = require('lunar-javascript');
const { build } = require('../build.js');

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const ROOT = path.join(__dirname, '..');
const matrix = require('../data/lny2027_matrix.json');
const wishes = require('../data/wish_verdicts.json');
const html = build();

// The logic is tested as the page runs it: the script up to the page section.
const logic = html.slice(html.indexOf('<script>') + 8, html.indexOf('// ---------- page'));
const page = vm.runInNewContext(`${logic}\n({ dayMaster, dayPillar, monthBranch, isStrong, animals, stems, element, readStick, gradeFor, bucketFor, pull, read, monthDay, calendarFile, languageOf, TEXT, setLang: (l) => { lang = l; }, setYear: (y) => { YEAR = y; }, yearOf, yearly, yearWords, ruler })`);
page.setYear(2027); // whatever day the tests run
const bucket = (w) => page.bucketFor(w);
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
    assert.ok(m.green_light && m.image, stem);
    assert.equal(new Set(m.vibe).size, 3, stem);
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

// The same keys, and as many lines under each.
const shape = (v) => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);

test('both Chinese versions have every line, and the phone picks the script', () => {
  const { en, 'zh-Hant': hant, 'zh-Hans': hans } = page.TEXT;
  for (const [name, zh] of Object.entries({ hant, hans })) {
    assert.deepEqual(Object.keys(zh.ui), Object.keys(en.ui), name);
    assert.deepEqual(Object.keys(zh.matrix), Object.keys(matrix), name);
    for (const m of Object.values(zh.matrix)) {
      for (const key of Object.keys(matrix.甲)) assert.ok(m[key], `${name} ${key}`);
      assert.equal(new Set(m.vibe).size, 3, name);
    }
    assert.deepEqual(Object.keys(zh.verdicts), wishes.buckets.map((b) => b.id), name);
    assert.deepEqual(shape(zh.reasons), shape(en.reasons), name);
    assert.deepEqual(shape(zh.general), shape(en.general), name);
    assert.deepEqual(shape(zh.fallback), shape(wishes.fallback), name);
    assert.equal(new Set(zh.animals).size, 12, name);
    for (const b of wishes.buckets) assert.deepEqual(shape(zh.verdicts[b.id]), shape(b.verdict), `${name} ${b.id}`);
    assert.match(zh.verdicts.crisis, /988/);
  }
  for (const [tag, want] of Object.entries({ 'en-US': 'en', '': 'en', 'es-MX': 'en', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant', 'zh-Hant-US': 'zh-Hant', 'zh-CN': 'zh-Hans', 'zh-Hans-HK': 'zh-Hans', zh: 'zh-Hans' }))
    assert.equal(page.languageOf(tag), want, tag);
  // The same pull reads the same line in every language.
  const p = page.pull('2000-01-01', 'gloves');
  page.setLang('zh-Hant');
  const f = page.read(p);
  page.setLang('en');
  const { grade } = page.readStick(p.stick, p.day, p.strong);
  assert.equal(f.verdict.text, hant.fallback[grade][p.line].replace('{animal}', '羊'));
  assert.equal(page.read(p).verdict.text, wishes.fallback[grade][p.line].replace('{animal}', 'Goat'));
  assert.match(f.who, /火羊年/);
  assert.equal(f.master, page.read(p).master, 'a pull is kept the same way in every language');
});

test('the page turns to the coming year on December 1', () => {
  for (const [day, want] of [['2026-12-23', 2027], ['2027-02-05', 2027], ['2027-11-30', 2027], ['2027-12-01', 2028], ['2028-01-01', 2028]])
    assert.equal(page.yearOf(new Date(`${day}T12:00:00`)), want, day);
});

test('all sixty years have the right name, reading and words', () => {
  const gods = { same0: '比肩', same1: '劫财', output0: '食神', output1: '伤官', wealth0: '偏财', wealth1: '正财', control0: '七杀', control1: '正官', feeds0: '偏印', feeds1: '正印' };
  const { en } = page.TEXT;
  assert.deepEqual(Object.keys(en.years).sort(), Object.keys(gods).sort());
  for (const l of ['zh-Hant', 'zh-Hans']) assert.deepEqual(shape(page.TEXT[l].years), shape(en.years), l);
  for (let year = 2027; year < 2087; year += 1) {
    page.setYear(year);
    const [stem, branch] = Solar.fromYmd(year, 7, 1).getLunar().getYearInGanZhi();
    assert.equal(BRANCHES[page.ruler()], branch, year);
    for (const l of Object.keys(page.TEXT)) {
      page.setLang(l);
      for (let me = 0; me < 10; me += 1) {
        const y = page.yearly(me);
        assert.equal(y.vibe.length, 3);
        if (year !== 2027) assert.equal(y.element_note, page.TEXT[l].years[Object.keys(gods).find((k) => gods[k] === LunarUtil.SHI_SHEN[STEMS[me] + stem])].element_note, `${year} ${me}`);
        for (let vibe = 0; vibe < 3; vibe += 1) for (const bucket of ['fallback', 'money', 'gentle']) {
          const f = page.read({ date: '2000-01-01', wish: 'x', day: me, strong: true, bucket, stick: (year * 7 + me) % 60, extra: 0, vibe, line: bucket === 'gentle' ? 0 : vibe, small: [0, 1, 2, 0] });
          assert.doesNotMatch(JSON.stringify(f), /undefined|null|\{\w+\}/, `${year} ${l}`);
          if (year !== 2027) assert.doesNotMatch(JSON.stringify([f.who, f.image, f.vibe]), /2027/, `${year} ${l}`);
        }
      }
    }
    page.setLang('en');
  }
  page.setYear(2028);
  assert.equal(page.yearWords().name, 'Earth Monkey');
  page.setLang('zh-Hant');
  assert.equal(page.yearWords().name, '土猴');
  page.setLang('en');
  page.setYear(2027);
});

test('there are twelve different animals', () => {
  const { animals } = require('../data/art.json');
  assert.equal(new Set(animals.map((name) => fs.readFileSync(path.join(ROOT, 'art', `${name}.webp`), 'base64'))).size, 12);
});

test('the birth month matches lunar-javascript, except where the hour of birth decides', () => {
  let off = 0; let days = 0;
  for (let t = Date.UTC(1900, 0, 1); t <= Date.UTC(2100, 11, 31); t += 86400000) {
    const d = new Date(t);
    const at = (hour) => Solar.fromYmdHms(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), hour, 0, 0).getLunar().getMonthZhiExact();
    const got = BRANCHES[page.monthBranch(d.toISOString().slice(0, 10))];
    days += 1;
    if (got === at(12)) continue;
    off += 1;
    assert.ok(got === at(11) || got === at(13), d.toISOString());
  }
  assert.ok(off < days / 1000, `${off} of ${days}`);
});

test('sticks are read by the standard BaZi tables', () => {
  for (let a = 0; a < 12; a += 1) for (let b = 0; b < 12; b += 1) {
    assert.equal(page.animals(a, b), page.animals(b, a));
    assert.equal(page.animals(a, b) === 'pair', LunarUtil.HE_ZHI_6[a] === BRANCHES[b], `${a} ${b}`);
    assert.equal(page.animals(a, b) === 'clash', LunarUtil.CHONG[a] === BRANCHES[b], `${a} ${b}`);
  }
  assert.deepEqual([6, 11, 3, 0, 10, 1, 2].map((a) => page.animals(a, 7)), ['pair', 'ally', 'ally', 'annoy', 'bicker', 'clash', 'none']);
  assert.deepEqual([...BRANCHES].filter((_, a) => page.animals(a, a) === 'self'), ['辰', '午', '酉', '亥']); // 自刑
  const gods = { same: '比肩劫财', output: '食神伤官', wealth: '偏财正财', control: '七杀正官', feeds: '偏印正印' };
  for (let me = 0; me < 10; me += 1) for (let stick = 0; stick < 10; stick += 1) {
    assert.ok(gods[page.element(stick, me)].includes(LunarUtil.SHI_SHEN[STEMS[me] + STEMS[stick]]), STEMS[me] + STEMS[stick]);
    assert.equal(page.stems(stick, me) === 'pair', LunarUtil.HE_GAN_5[me] === STEMS[stick]);
  }
  assert.equal(page.isStrong('2000-07-01'), page.element(2, page.dayPillar('2000-07-01') % 10) === 'same' || page.element(2, page.dayPillar('2000-07-01') % 10) === 'feeds', 'July 1 is a fire month');
});

test('every birthday gets a fair cup, and every stick has something to say', () => {
  for (let year = 2027; year < 2039; year += 1) {
    page.setYear(year);
    const count = { yes: 0, maybe: 0, wait: 0 };
    for (let day = 0; day < 60; day += 1) for (const strong of [true, false]) {
      const mine = { yes: 0, maybe: 0, wait: 0 };
      for (let stick = 0; stick < 60; stick += 1) mine[page.readStick(stick, day, strong).grade] += 1;
      assert.ok(mine.yes >= 12 && mine.maybe >= 8 && mine.wait >= 4, `${year} ${day} ${strong} ${JSON.stringify(mine)}`);
      for (const g of Object.keys(count)) count[g] += mine[g];
    }
    assert.ok(count.yes > count.maybe * 0.8 && count.yes > count.wait, JSON.stringify(count));
  }
  page.setYear(2027);
  for (const l of Object.keys(page.TEXT)) {
    page.setLang(l);
    for (let day = 0; day < 60; day += 1) for (const strong of [true, false]) for (let stick = 0; stick < 60; stick += 1) for (let extra = 0; extra < 5; extra += 1) {
      const f = page.read({ date: '2000-01-01', wish: 'x', day, strong, bucket: 'fallback', stick, extra, vibe: 0, line: 0, small: [0, 1, 2, 0] });
      const text = JSON.stringify([f.general, f.verdict, f.who, f.image]);
      assert.doesNotMatch(text, /undefined|null|\{\w+\}/, `${l} ${day} ${strong} ${stick}`);
      assert.equal(f.general.length, 5);
    }
  }
  page.setLang('en');
});

test('luck never draws the same stick twice running, and serious wishes are never left to luck', () => {
  let p = null;
  const seen = new Set();
  for (let i = 0; i < 1500; i += 1) {
    const next = page.pull('2000-01-01', 'plants', p);
    if (p) { assert.notEqual(next.stick, p.stick); assert.notEqual(next.vibe, p.vibe); }
    seen.add(next.stick);
    p = next;
  }
  assert.equal(seen.size, 60);
  for (const pile of [wishes.fallback, ...wishes.buckets.filter((b) => !b.tone).map((b) => b.verdict)]) {
    for (const g of ['yes', 'maybe', 'wait']) assert.ok(pile[g].length >= 4);
    assert.equal(new Set(Object.values(pile).flat()).size, Object.values(pile).flat().length);
  }
  for (const [wish, tone] of [['beat cancer', 'gentle'], ['I want to die', 'crisis']]) for (let i = 0; i < 20; i += 1) {
    const { verdict } = page.read(page.pull('2000-01-01', wish));
    assert.equal(verdict.tone, tone);
    assert.equal(verdict.text, wishes.buckets.find((b) => b.id === tone).verdict.replace('{year}', '2027'));
    assert.equal(verdict.grade + verdict.why, '');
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

/** Runs `check` inside the built page and gives back the title it leaves. */
function inBrowser(check) {
  const watch = `<script>const Real = Date; Date = class extends Real { constructor(...a) { super(...(a.length ? a : ['2026-12-24T12:00:00'])); } }; window.problems = []; addEventListener('error', (e) => problems.push(e.message)); addEventListener('unhandledrejection', (e) => problems.push(String(e.reason)));
    console.error = (...a) => problems.push(a.join(' '));</script><style>`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lny-'));
  try {
    const file = path.join(dir, 'page.html');
    fs.writeFileSync(file, html.replace('<style>', () => watch).replace('</body>', () => check));
    const r = spawnSync(chrome, ['--headless', '--no-sandbox', '--disable-gpu', `--user-data-dir=${dir}/profile`,
      '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(file).href], { encoding: 'utf8', timeout: 60000, maxBuffer: 1e7 });
    return (/<title>(.*?)<\/title>/.exec(r.stdout) || [])[1];
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

test('all ten Day Masters and five wishes render in three languages without an error', { skip: chrome ? false : 'no Chrome found; set CHROME' }, () => {
  const check = `<script>(async () => {
    const log = window.problems; let shown = 0;
    try {
      for (const l of Object.keys(TEXT)) { const pick = document.querySelector('.lang'); pick.value = l; pick.dispatchEvent(new Event('change')); for (const d of ${JSON.stringify(DATES)}) for (const w of ${JSON.stringify(SAMPLES)}) {
        $('birthday').value = d; $('birthday').dispatchEvent(new Event('input')); $('wish').value = w; $('ask').requestSubmit(); if (!$('shake').hidden) { shaking = null; show(read(pull(d, w))); }
        const f = last;
        if (!$('picked').textContent.includes('2000') || $('picked').textContent === t('pick')) log.push('picked ' + d);
        for (const [id, text] of [['who', f.who], ['tag', f.tag], ['image', f.image], ['vibe', f.vibe], ['grade', f.verdict.grade], ['why', f.verdict.why], ['verdict', f.verdict.text]])
          if (!text || $(id).textContent !== text || !$(id).offsetHeight) log.push(id + ' ' + d + ' ' + w);
        // Switching language on the card keeps the pull and changes the words.
        const card = document.querySelectorAll('.lang')[1]; const other = l === 'en' ? 'zh-Hant' : 'en';
        card.value = other; card.dispatchEvent(new Event('change'));
        if ($('vibe').textContent === f.vibe) log.push('card language ' + l);
        card.value = l; card.dispatchEvent(new Event('change'));
        if ($('vibe').textContent !== f.vibe || $('verdict').textContent !== f.verdict.text) log.push('card kept ' + l);
        shown += 1; $('again').click();
        if ($('birthday').value !== d || $('wish').value !== '') log.push('reset ' + d);
      } }
      // The whole way through, tapping the cup as someone who can't shake the phone would.
      lastWho = ''; $('wish').value = 'Learn to surf'; $('ask').requestSubmit();
      if ($('shake').hidden) log.push('no cup');
      for (let i = 0; i < 6; i += 1) $('tap').click();
      for (let i = 0; i < 60 && $('reveal').hidden; i += 1) await new Promise((r) => setTimeout(r, 50));
      if ($('reveal').hidden || !$('shake').hidden || $('verdict').textContent !== last.verdict.text || !Object.keys(WISHES.fallback).some((g) => pileFor('fallback', g).includes(last.verdict.text))) log.push('no card after the cup');
      // A few moments of the clip, drawn without waiting for a recording.
      const f = read(pull('2000-01-01', 'Learn to surf'));
      const looks = new Set();
      const layers = [await paint(f, false), await paint(f)];
      for (const time of [0, 1, 2.6, 4, 5, 9]) { frame($('reel').getContext('2d'), f, ...layers, time); looks.add($('reel').toDataURL('image/jpeg', 0.3)); }
      if (looks.size !== 6) log.push('clip frames ' + looks.size);
      // The other eleven animals load and fill the card.
      for (YEAR = 2028; YEAR < 2039; YEAR += 1) {
        const img = new Image(); img.src = ART[ruler()]; await img.decode();
        if (img.naturalWidth !== 759 || img.naturalHeight !== 828) log.push('art ' + YEAR);
        show(read(pull('2000-01-01', 'Learn to surf'))); setLang(lang);
        if (!$('who').textContent.includes(YEAR) || !document.title.includes(YEAR)) log.push('year ' + YEAR);
      }
      YEAR = 2027;
      const png = await draw(read(pull('2000-01-01', 'Win the lottery')));
      if (!png || png.size < 10000) log.push('no picture');
    } catch (e) { log.push(String(e)); }
    document.title = 'checked ' + shown + ' ' + JSON.stringify(log);
  })();</script></body>`;
  assert.equal(inBrowser(check), 'checked 150 []');
});

test('the cup listens for a shake, and says so when it cannot', { skip: chrome ? false : 'no Chrome found; set CHROME' }, () => {
  const check = `<script>(async () => {
    const log = window.problems;
    try {
      // Shaking: "shake" is only promised once the phone reports movement, and a refusal says so.
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const real = performance.now.bind(performance); let clock = 0;
      const move = (x) => { clock += 45; performance.now = () => clock; const e = new Event('devicemotion'); e.accelerationIncludingGravity = { x, y: 0, z: 9.8 }; dispatchEvent(e); performance.now = real; };
      for (const answer of [null, 'granted', 'denied', 'too soon']) {
        let asks = 0;
        DeviceMotionEvent.requestPermission = answer && (async () => { asks += 1; if (answer === 'too soon' && asks === 1) throw new Error('no tap'); return answer === 'denied' ? 'denied' : 'granted'; });
        $('reveal').hidden = true;
        shakeFor(read(pull('2000-01-01', 'Learn to surf')));
        await wait(10);
        if ($('how').textContent !== t('tap')) log.push('promised a shake: ' + answer);
        if (answer === 'too soon') { $('tap').click(); await wait(10); }
        const before = shaking.done;
        for (let i = 0; i < 20; i += 1) move(Math.sin(i) * 2); // carried, not shaken
        if (shaking.done !== before) log.push('too easy: ' + answer);
        const words = answer === 'denied' ? [t('tap'), t('off')] : [t('shake'), t('either')];
        if ($('how').textContent !== words[0] || $('or').textContent !== words[1]) log.push('shake words: ' + answer);
        for (let i = 0; i < 250; i += 1) move(i % 2 ? 9 : -9);
        if (answer === 'denied') { if (shaking.done) log.push('felt without leave'); for (let i = 0; i < 6; i += 1) $('tap').click(); }
        for (let i = 0; i < 60 && $('reveal').hidden; i += 1) await wait(50);
        if ($('reveal').hidden) log.push('no card after a shake: ' + answer);
      }
    } catch (e) { log.push(String(e)); }
    document.title = 'checked ' + JSON.stringify(log);
  })();</script></body>`;
  assert.equal(inBrowser(check), 'checked []');
});
