'use strict';

const get = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const screens = [...document.querySelectorAll('figcaption a')];
let text, lang;
let currentScreen = 0;
const describe = () => {
  get('screen').alt = text[screens[currentScreen].dataset.text + 'Alt'];
};

screens.forEach((link, index) => link.addEventListener('click', event => {
  event.preventDefault();
  screens.forEach(item => item.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'true');
  get('screen').src = get('zoom').href = link.href;
  currentScreen = index;
  describe();
}));

get('zoom').addEventListener('click', event => {
  if (!dialog.showModal) return;
  event.preventDefault();
  dialog.querySelector('img').src = get('screen').src;
  dialog.querySelector('img').alt = get('screen').alt;
  dialog.showModal();
});
dialog.addEventListener('click', () => dialog.close());

function notes(entry) {
  const list = document.createElement('ul');
  for (const change of entry.changes[lang]) {
    const item = document.createElement('li');
    item.textContent = change;
    list.append(item);
  }
  return list;
}

function render({releases, preview}) {
  if (!Array.isArray(releases)) throw Error();
  const available = releases.length > 0;
  if (!available && !preview) return;
  if (!available) releases = [preview];
  for (const item of releases) {
    if (!/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}-dev\.(0|[1-9]\d*)$/.test(item.version) ||
        !/^[a-f0-9]{64}$/.test(item.sha256) ||
        !Number.isSafeInteger(item.bytes) || item.bytes <= 0 ||
        !Number.isFinite(Date.parse(item.built)) ||
        !['de', 'en'].every(key => Array.isArray(item.changes[key]) && item.changes[key].length &&
          item.changes[key].every(line => typeof line === 'string'))) throw Error();
  }

  const [current, ...older] = releases;
  const {version, bytes, built, sha256} = current;
  const base = 'https://github.com/Binderos/binderos.github.io/releases/';
  const date = value => new Date(value).toLocaleDateString(lang, {timeZone: 'UTC'});
  const mb = (bytes / 1000000).toLocaleString(lang, {maximumFractionDigits: 2});
  get('build').textContent = text.build + ' ' + version + ' · ' + date(built) + ' · ' + mb + ' MB';
  get('size').textContent = bytes.toLocaleString(lang) +
    ' ' + text.size;

  get('digest').textContent = sha256;
  get('verify').hidden = false;
  get('version').textContent = text.version + ' ' + version;
  get('history').replaceChildren(notes(current));
  for (const item of older) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = text.version + ' ' + item.version + ' · ' + date(item.built);
    details.append(summary, notes(item));
    get('history').append(details);
  }
  if (!available) return;
  get('state').textContent = text.live;
  get('iso').textContent = text.iso + ' · ' + mb + ' MB';
  get('iso').href = base + 'download/v' + version + '/BinderOS-' + version + '-x86_64.iso';
  get('iso').removeAttribute('aria-disabled');
  get('release').href = base + 'tag/v' + version;
  get('checksum').href = get('iso').href + '.sha256';
  get('checksum').hidden = get('release').hidden = false;
}

async function load(file) {
  const response = await fetch(file + '.json', {cache: 'no-cache'});
  if (!response.ok) throw Error();
  return response.json();
}

async function start() {
  const [de, en, info] = await Promise.all([load('de'), load('en'), load('dev').catch(() => null)]);
  const buttons = [...document.querySelectorAll('.languages button')];
  function select(key) {
    lang = key;
    text = key === 'de' ? de : en;
    document.documentElement.lang = key;
    document.querySelector('meta[name=description]').content = text.description;
    for (const node of document.querySelectorAll('[data-text]')) node.textContent = text[node.dataset.text];
    for (const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label', text[node.dataset.label]);
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.lang === key));
    describe();
    try { render(info); } catch { get('state').textContent = text.error; }
  }
  for (const button of buttons) button.addEventListener('click', () => {
    select(button.lang);
    try { localStorage.setItem('language', lang); } catch {}
  });
  let preference;
  try { preference = localStorage.getItem('language'); } catch {}
  const browser = navigator.languages.map(value => value.split('-')[0]).find(key => ['de', 'en'].includes(key));
  select(['de', 'en'].includes(preference) ? preference : browser || 'en');
}
start();
