const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const X = require('../docs/extras.js');

const DOCS = path.join(__dirname, '..', 'docs');
const read = f => fs.readFileSync(path.join(DOCS, f), 'utf8');
const G = {id: 10, name: 'SECRET <NAME>', cost: 5};

test('an alert shows the name, then our card, then the number', () => {
  const html = X.alertBody(G, {code: 'wa'}, () => '<i>CARD</i>');
  assert.ok(html.indexOf('SECRET') < html.indexOf('CARD') && html.indexOf('CARD') < html.indexOf('#10'));
  assert.ok(html.includes('&lt;NAME&gt;'));
});
test('North Carolina alerts show number and price only', () => {
  const html = X.alertBody(G, {code: 'nc', numbersOnly: true}, () => 'CARD');
  assert.doesNotMatch(html, /SECRET|CARD/); assert.match(html, /#10[\s\S]*\$5 ticket/);
});
test('shuffling keeps every game', () => {
  const list = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(X.shuffle(list, () => 0.3).sort(), list); assert.deepEqual(list, [1, 2, 3, 4, 5, 6]);
});
test('every Washington game on the don\'t get list has its own card with its own number', () => {
  const games = JSON.parse(read('data/latest.json')).games.filter(g => g.top_rem === 0);
  for (const g of games) { assert.ok(fs.existsSync(path.join(DOCS, `tiles/wa/${g.id}-art.svg`)), g.id); assert.ok(read(`tiles/wa/${g.id}.svg`).includes(`#${g.id}`), g.id); }
});
test('a shared link is this state\'s page and carries nothing else', () => {
  assert.equal(X.link({code: 'sc'}, 'https://x.test/s/?state=wa&utm=1#pick'), 'https://x.test/s/?state=sc');
  assert.equal(X.link({code: 'ny', page: 'ny/'}, 'https://x.test/s/ny/?a=1#b'), 'https://x.test/s/ny/');
});
test('the right steps open first', () => {
  assert.equal(X.device('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0)', 5), 'iphone');
  assert.equal(X.device('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5), 'iphone');
  assert.equal(X.device('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 0), 'computer');
  assert.equal(X.device('Mozilla/5.0 (Linux; Android 16)', 5), 'android');
});
test('the comparison is Washington only, and keeps to facts', () => {
  assert.deepEqual(Object.keys(X.WHY), ['wa']);
  assert.doesNotMatch(JSON.stringify(X.WHY), /hide|hidden|won't tell|refus|better than|guarantee|picture|artwork/i);
});
test('Free Slots is a normal button on the Games tab, once, and nothing pins it', () => {
  const html = read('index.html');
  assert.equal(html.split('id="slots-fab"').length, 2);
  assert.match(html, /id="slots-spot" data-room="play"/);
  for (const f of ['styles.css', 'refresh.css', 'rooms.css']) assert.doesNotMatch(read(f), /slots-fab/);
});
test('every section on the main page opens and closes, and no fold reuses an id', () => {
  const html = read('index.html'), app = read('app.js'), list = app.slice(app.indexOf('ScratchExtras.folds(['), app.indexOf('], ST);'));
  const ids = [...html.slice(html.indexOf('<main')).matchAll(/<section[^>]* id="([^"]+)"/g)].map(m => m[1]);
  assert.ok(ids.length > 10);
  for (const id of ids) if (!['about-model', 'slots-spot'].includes(id)) assert.ok(list.includes(`'#${id}'`), id);   // one is already a fold, one is a button
  for (const id of ids) assert.ok(!html.includes(`id="fold-${id}"`), id);
  assert.deepEqual([...list.matchAll(/\['([^']+)'.*true\]/g)].map(m => m[1]), ['#best-odds', '#all-games']);
});
