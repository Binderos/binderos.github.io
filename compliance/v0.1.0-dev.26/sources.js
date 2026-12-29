'use strict';
const selector = document.querySelector('#lang');
const codes = Array.from(selector.options, item => item.value);
const originals = new Map(Array.from(document.querySelectorAll('[data-key]'), n => [n,n.textContent]));
let seq = 0;
async function display(code, save) {
  const request = ++seq;
  let translation;
  try {
    if (code !== 'en') {
      const response = await fetch('./' + code + '.json');
      if (!response.ok) throw Error();
      translation = await response.json();
      for (const [node] of originals) if (!translation[node.dataset.key]) throw Error();
    }
  } catch { code = 'en'; translation = undefined; }
  if (request !== seq) return;
  for (const [node, fallback] of originals)
    node.textContent = translation ? translation[node.dataset.key] : fallback;
  document.documentElement.lang = selector.value = code;
  document.title = document.querySelector('h1').textContent + ' · ' + document.title.split(' · ').pop();
  if (save) { try { localStorage.setItem('language', code); } catch {} }
}
let saved;
try { saved = localStorage.getItem('language'); } catch {}
const browser = (navigator.languages || [navigator.language]).map(s=>s.split('-')[0]);
selector.addEventListener('change',()=>display(selector.value, true));
display([saved, ...browser].find(s=>codes.includes(s)) || 'en',false);
