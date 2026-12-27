'use strict';

// Preserve bookmarks from before the section IDs became language-independent.
function redirectLegacySection() {
  if (location.hash === '#entwicklung') location.replace('#development');
  if (location.hash === '#versionen') location.replace('#versions');
}
window.addEventListener('hashchange', redirectLegacySection);
redirectLegacySection();

const get = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const screens = [...document.querySelectorAll('figcaption a')];
let text, lang;
let currentScreen = 0;
const describe = () => {
  get('screen').alt = text[screens[currentScreen].dataset.text + 'Alt'];
};

screens.forEach((link, index) => link.addEventListener('click', event => {
  if (!text) return;
  event.preventDefault();
  screens.forEach(item => item.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'true');
  get('screen').src = get('zoom').href = link.href;
  currentScreen = index;
  describe();
}));

get('zoom').addEventListener('click', event => {
  if (!text || !dialog.showModal) return;
  event.preventDefault();
  dialog.querySelector('img').src = get('screen').src;
  dialog.querySelector('img').alt = get('screen').alt;
  dialog.showModal();
});
dialog.addEventListener('click', () => dialog.close());

function notes(entry) {
  const list = document.createElement('ul');
  list.lang = 'en';
  for (const change of entry.changes.en) {
    const item = document.createElement('li');
    item.textContent = change;
    list.append(item);
  }
  return list;
}

function newestFirst(left, right) {
  const parts = item => item.version.split(/\.|-dev\./).map(BigInt);
  const a = parts(left), b = parts(right);
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? -1 : 1;
  }
  return 0;
}

function render({releases, preview}) {
  if (!Array.isArray(releases)) throw Error();
  const available = releases.length > 0;
  if (!available && !preview) return;
  if (!available) releases = [preview];
  for (const item of releases) {
    if (item.channel !== "Dev" || !/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}-dev\.(0|[1-9]\d*)$/.test(item.version) ||
        !/^[a-f0-9]{64}$/.test(item.sha256) ||
        !Number.isSafeInteger(item.bytes) || item.bytes <= 0 ||
        !Number.isFinite(Date.parse(item.built)) ||
        !Array.isArray(item.changes.en) || !item.changes.en.length ||
        !item.changes.en.every(line => typeof line === 'string' && line.trim())) throw Error();
  }

  const [current, ...older] = [...releases].sort(newestFirst);
  const {version, bytes, built, sha256} = current;
  const base = 'https://github.com/Binderos/binderos.github.io/releases/';
  const date = value => new Date(value).toLocaleDateString(lang, {timeZone: 'UTC'});
  const mb = (bytes / 1000000).toLocaleString(lang, {maximumFractionDigits: 2});
  get('build').textContent = current.channel + ' ' + version + ' · ' + date(built) + ' · ' + mb + ' MB';
  get('size').textContent = bytes.toLocaleString(lang) +
    ' ' + text.size;

  get('digest').textContent = sha256;
  get('verify').hidden = false;
  get('version').textContent = current.channel + ' ' + version;
  get('history').replaceChildren(notes(current));
  for (const item of older) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = item.channel + ' ' + item.version + ' · ' + date(item.built);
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
  const [names, info] = await Promise.all([
    load('languages').catch(() => null), load('dev').catch(() => null)
  ]);
  if (!names) return; // Keep the pre-rendered page and native image links.
  const picker = get('language');
  const locales = Object.keys(names);
  const translations = new Map();
  const choices = get('choices');
  const group = picker.parentElement;
  function toggle(open, focus = false) {
    choices.hidden = !open;
    picker.setAttribute('aria-expanded', String(open));
    if (open) choices.querySelector('[aria-pressed=true]').focus();
    else if (focus) picker.focus();
  }
  picker.addEventListener('click', () => toggle(choices.hidden));
  document.addEventListener('click', event => {
    if (!choices.hidden && !group.contains(event.target)) toggle(false);
  });
  group.addEventListener('focusout', event => {
    if (!group.contains(event.relatedTarget)) toggle(false);
  });
  group.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !choices.hidden) toggle(false, true);
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (choices.hidden) return toggle(true);
    const buttons = [...choices.children];
    const next = buttons.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
      (next + buttons.length) % buttons.length;
    buttons[index].focus();
  });
  for (const code of locales) {
    const option = document.createElement('button');
    option.type = 'button';
    option.lang = code;
    option.textContent = names[code];
    option.addEventListener('click', async () => {
      toggle(false, true);
      try {
        await select(code);
        localStorage.setItem('language', lang);
      } catch { /* Keep the last working language when offline. */ }
    });
    choices.append(option);
  }
  let requested;
  async function select(key) {
    requested = key;
    if (!translations.has(key)) translations.set(key, await load(key));
    if (requested !== key) return;
    lang = key;
    text = translations.get(key);
    get('locale').textContent = key.toUpperCase();
    picker.setAttribute('aria-label', text.language + ' · ' + names[key]);
    for (const option of choices.children) option.setAttribute('aria-pressed', String(option.lang === key));
    document.documentElement.lang = key;
    document.querySelector('meta[name=description]').content = text.description;
    for (const node of document.querySelectorAll('[data-text]')) node.textContent = text[node.dataset.text];
    for (const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label', text[node.dataset.label]);
    describe();
    try { render(info); } catch { get('state').textContent = text.error; }
  }
  let preference;
  try { preference = localStorage.getItem('language'); } catch {}
  const browser = navigator.languages.map(value => value.split('-')[0]).find(key => locales.includes(key));
  const initial = locales.includes(preference) ? preference : browser || 'en';
  await select(initial).catch(() => select('en'));
  picker.parentElement.hidden = false;
}
start();
