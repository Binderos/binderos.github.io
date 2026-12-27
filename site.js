'use strict';

const get = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const screens = [...document.querySelectorAll('figcaption a')];
const captions = ['Dateimanager mit den persönlichen Ordnern', 'App-Suche am Desktop',
  'Systemmonitor mit Verlauf', 'Geöffnete Schnelleinstellungen'];

screens.forEach((link, index) => link.addEventListener('click', event => {
  event.preventDefault();
  screens.forEach(item => item.removeAttribute('aria-current'));
  link.setAttribute('aria-current', 'true');
  get('screen').src = get('zoom').href = link.href;
  get('screen').alt = captions[index];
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
  for (const change of entry.changes) {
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
        !Array.isArray(item.changes) || !item.changes.length ||
        !item.changes.every(line => typeof line === 'string')) throw Error();
  }

  const [current, ...older] = releases;
  const {version, bytes, built, sha256} = current;
  const base = 'https://github.com/Binderos/binderos.github.io/releases/';
  const date = value => new Date(value).toLocaleDateString('de-DE', {timeZone: 'UTC'});
  const mb = (bytes / 1000000).toLocaleString('de-DE', {maximumFractionDigits: 2});
  get('build').textContent = 'Testbuild ' + version + ' · ' + date(built) + ' · ' + mb + ' MB';
  get('size').textContent = bytes.toLocaleString('de-DE') +
    ' Byte, gemessen an der fertigen ISO-Datei. 1 MB entspricht 1.000.000 Byte. Der Platzbedarf einer Installation ist ein eigener Messwert.';

  get('digest').textContent = sha256;
  get('verify').hidden = false;
  get('version').textContent = 'Version ' + version;
  get('history').replaceChildren(notes(current));
  for (const item of older) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Version ' + item.version + ' · ' + date(item.built);
    details.append(summary, notes(item));
    get('history').append(details);
  }
  if (!available) {
    get('state').textContent = 'Dieser lokale QEMU-Build ist noch nicht zum Download freigegeben.';
    return;
  }
  get('state').textContent = 'Live-ISO für QEMU · x86-64 · ohne Installer. Änderungen gehen beim Neustart verloren.';
  document.querySelector('.intro .button').firstChild.textContent = 'Zum Download ';
  get('iso').textContent = 'Test-ISO herunterladen · ' + mb + ' MB';
  get('iso').href = base + 'download/v' + version + '/BinderOS-' + version + '-x86_64.iso';
  get('iso').removeAttribute('aria-disabled');
  get('release').href = base + 'tag/v' + version;
  get('checksum').href = get('iso').href + '.sha256';
  get('checksum').hidden = get('release').hidden = false;
}

fetch('dev.json', {cache: 'no-cache'}).then(response => {
  if (!response.ok) throw Error();
  return response.json();
}).then(render).catch(() => {
  get('state').textContent = 'Die Versionsdaten sind gerade nicht verfügbar. Bitte lade die Seite später erneut.';
});
