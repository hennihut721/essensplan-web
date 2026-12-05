'use strict';
/* Essensplan – Web-Version (gleiche Logik wie die Android-App). Daten bleiben im Browser (localStorage). */

// ==================== Stammdaten ====================
const Z = Object.fromEntries(DATA.ZUTATEN.map(z => [z.id, z]));
const G = Object.fromEntries(DATA.GERICHTE.map(g => [g.id, g]));
const FRUEH_G = {
  id: 'fruehstueck', name: 'Overnight Oats (Frühstück)', min: 5, frisch: false, einfrieren: false, fleisch: false,
  zut: DATA.FRUEH.map(([id, m]) => [id, m * 2]), steps: DATA.FRUEH_STEPS
};
const EINHEIT = { G: 'g', ML: 'ml', STK: 'Stk', DOSE: 'Dose' };
const KAT = {
  OBST_GEMUESE: ['Obst & Gemüse', '🥬'], BROT: ['Brot & Backwaren', '🍞'], KUEHL: ['Kühlregal', '🧀'],
  TROCKEN: ['Trockenware & Konserven', '🥫'], GEWUERZE: ['Gewürze, Öl & Brühe', '🧂'], TK: ['Tiefkühl', '❄️']
};
const ORTE = [['SPEISEKAMMER', '🫙 Kammer'], ['KUEHLSCHRANK', '🧊 Kühlschrank'], ['GEFRIERFACH', '❄️ Gefrier']];
const LAEDEN = {
  ALDI: { label: 'Aldi', f: 1.00, bg: '#1C3F94', fg: '#fff', r: ['OBST_GEMUESE', 'BROT', 'TROCKEN', 'GEWUERZE', 'KUEHL', 'TK'] },
  LIDL: { label: 'Lidl', f: 1.00, bg: '#0050AA', fg: '#FFE500', r: ['OBST_GEMUESE', 'BROT', 'KUEHL', 'TROCKEN', 'GEWUERZE', 'TK'] },
  REWE: { label: 'Rewe', f: 1.06, bg: '#CC071E', fg: '#fff', r: ['OBST_GEMUESE', 'BROT', 'KUEHL', 'TROCKEN', 'GEWUERZE', 'TK'] },
  EDEKA: { label: 'Edeka', f: 1.08, bg: '#FFD400', fg: '#1A3E8C', r: ['OBST_GEMUESE', 'KUEHL', 'BROT', 'TROCKEN', 'GEWUERZE', 'TK'] }
};
const TAGE = ['Samstag', 'Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
const TAGE_K = ['Sa', 'So', 'Mo', 'Di', 'Mi', 'Do', 'Fr'];
const WOCHENTAG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONAT = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

// ==================== Datum ====================
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const heute = () => iso(new Date());
const plusTage = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const samstagVon = s => { const d = parse(s); return plusTage(s, -((d.getDay() + 1) % 7)); };
const tageZwischen = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const kurz = s => { const d = parse(s); return `${d.getDate()}.${d.getMonth() + 1}.`; };
const lang = s => { const d = parse(s); return `${WOCHENTAG[d.getDay()]}, ${d.getDate()}. ${MONAT[d.getMonth()]}`; };
const kw = s => {
  const d = parse(s); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n);
  const j = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - j) / 86400000 + 1) / 7);
};

// ==================== Formatierung ====================
const zahl = x => { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1).replace('.', ','); };
const mengeText = (x, e) => {
  if (e === 'G' && x >= 1000) return (x / 1000).toFixed(2).replace('.', ',').replace(',00', '') + ' kg';
  if (e === 'ML' && x >= 1000) return (x / 1000).toFixed(2).replace('.', ',').replace(',00', '') + ' l';
  if (e === 'DOSE') return zahl(x) + (x === 1 ? ' Dose' : ' Dosen');
  return zahl(x) + ' ' + EINHEIT[e];
};
const euro = x => x.toFixed(2).replace('.', ',') + ' €';
const kcalText = x => (Math.round(x / 10) * 10).toLocaleString('de-DE') + ' kcal';
const halbe = x => { const h = Math.max(1, Math.round(x * 2)); const g = Math.floor(h / 2); return g === 0 ? '½' : (h % 2 ? g + '½' : String(g)); };
const parseZahl = s => { const v = parseFloat(String(s).trim().replace(',', '.')); return isNaN(v) ? null : v; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emoji = g => (g && DATA.EMOJI[g.id]) || '🍽️';

function kuechenMenge(z, menge) {
  const m = DATA.MASS[z.id];
  if (!m && z.e === 'DOSE') return [`${halbe(menge)} ${menge > 1.01 ? 'Dosen' : 'Dose'}`, z.name.replace(' (Dose)', '')];
  if (!m) return [mengeText(menge, z.e), z.name.replace(' (Dose)', '')];
  const [ein, mehr, pro, loeffel] = m;
  if (loeffel) return [`${halbe(menge / pro)} ${ein}`, z.name];
  const t = halbe(menge / pro);
  return [t, (t === '1' || t === '½') ? ein : mehr];
}
function eingabeEinheit(z) {
  const m = DATA.MASS[z.id];
  if (!m) return [EINHEIT[z.e], 1];
  return [m[3] ? m[0] : (m[4] || 'Stk'), m[2]];
}
function vorratText(z, menge) {
  const m = DATA.MASS[z.id];
  if (!m || m[3] || m[2] === 1 || menge <= 0) return mengeText(menge, z.e);
  return mengeText(menge, z.e) + ` (ca. ${halbe(menge / m[2])} St.)`;
}
function marke(laden, z) {
  if (z.kat === 'OBST_GEMUESE' || ['haehnchen', 'eier', 'brot'].includes(z.id)) return '';
  if (laden === 'REWE') return 'ja!';
  if (laden === 'EDEKA') return 'Gut & Günstig';
  if (laden === 'LIDL') {
    const m = { haferflocken: 'Crownfield', nuesse: 'Alesto', nudeln: 'Combino', reis: 'Golden Sun', risottoreis: 'Golden Sun',
      bulgur: 'Golden Sun', couscous: 'Golden Sun', kokosmilch: 'Vitasia', oel: 'Primadonna', parmesan: 'Italiamo', feta: 'Eridanous' };
    if (m[z.id]) return m[z.id];
    return { KUEHL: 'Milbona', TK: 'Freshona', GEWUERZE: 'Kania', TROCKEN: 'Freshona' }[z.kat] || 'Lidl-Eigenmarke';
  }
  if (['nudeln', 'risottoreis', 'parmesan'].includes(z.id)) return 'Cucina Nobile';
  if (['milch', 'quark', 'joghurt', 'kaese'].includes(z.id)) return 'Milsani';
  return 'Aldi-Eigenmarke';
}

// ==================== Kalorien ====================
const kcal = (id, m) => (DATA.KCAL[id] || 0) * m;
const kcalSumme = map => Object.entries(map).reduce((a, [id, m]) => a + kcal(id, m), 0);
const kcalPortion = g => g.zut.reduce((a, [id, m]) => a + kcal(id, m), 0) / 2;
const KCAL_FRUEH = DATA.FRUEH.reduce((a, [id, m]) => a + kcal(id, m), 0);

// ==================== Zustand ====================
const KEY = 'essensplan-v1';
const S = (() => {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
  return Object.assign({ vorrat: {}, logs: {}, overrides: {}, abgehakt: {}, start: samstagVon(heute()), laden: 'ALDI', kcalZiel: 0 }, s);
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* voll/gesperrt */ } };
save();

const LEER = { f: false, b: false, g: false, m: false, id: null, vg: {}, vf: {}, ka: 0, kb: 0, ex: [] };
const log = d => Object.assign({}, LEER, S.logs[d] || {});
const setLog = (d, l) => { S.logs[d] = l; save(); };

const NW = DATA.ROTATION.length;
const rotWoche = d => ((Math.round(tageZwischen(S.start, samstagVon(d)) / 7) % NW) + NW) % NW;
const tagIdx = d => tageZwischen(samstagVon(d), d);
function geplant(w, t) {
  const o = S.overrides[`${w}-${t}`];
  if (o !== undefined) {
    if (o === '-') return null;
    const r = DATA.ROTATION[w][t];
    return [o, r && r[0] === o ? r[1] : 1];
  }
  return DATA.ROTATION[w][t];
}
const geplantAm = d => geplant(rotWoche(d), tagIdx(d));

function abziehen(mengen) {
  const ab = {};
  for (const [id, x] of Object.entries(mengen)) {
    if (x <= 0) continue;
    const da = S.vorrat[id] || 0; const weg = Math.min(da, x);
    if (weg > 0) { S.vorrat[id] = da - weg; ab[id] = weg; }
  }
  return ab;
}
const zurueck = mengen => { for (const [id, x] of Object.entries(mengen)) S.vorrat[id] = (S.vorrat[id] || 0) + x; };

function setFrueh(d, an) {
  const l = log(d); if (an === l.f) return;
  if (an) { l.vf = abziehen(Object.fromEntries(DATA.FRUEH)); l.f = true; }
  else { zurueck(l.vf); l.vf = {}; l.f = false; }
  setLog(d, l);
}
const abendKcal = l => l.ka > 0 ? l.ka : (G[l.id] ? kcalPortion(G[l.id]) : 0);
function boxKcal(d) {
  for (let i = 1; i <= 3; i++) { const l = log(plusTage(d, -i)); if (l.g) return abendKcal(l); }
  const p = geplantAm(plusTage(d, -1)); return p && G[p[0]] ? kcalPortion(G[p[0]]) : 0;
}
function setBox(d, an) { const l = log(d); l.b = an; l.kb = an ? boxKcal(d) : 0; setLog(d, l); }
function setFleisch(d, an) { const l = log(d); l.m = an; setLog(d, l); }
function kochen(d, id, verbrauch, portionen) {
  const l = log(d);
  if (l.g) zurueck(l.vg);
  l.vg = abziehen(verbrauch); l.g = true; l.id = id;
  l.m = l.m || !!(G[id] && G[id].fleisch);
  l.ka = kcalSumme(verbrauch) / Math.max(1, portionen);
  setLog(d, l);
}
function kochenZurueck(d) {
  const l = log(d); if (!l.g) return;
  zurueck(l.vg); const warFleisch = G[l.id] && G[l.id].fleisch;
  Object.assign(l, { g: false, id: null, vg: {}, ka: 0, m: warFleisch ? false : l.m });
  setLog(d, l);
}
function kcalTag(d) {
  const l = log(d);
  const k = { frueh: l.f ? KCAL_FRUEH : 0, box: l.b ? (l.kb > 0 ? l.kb : boxKcal(d)) : 0, abend: l.g ? abendKcal(l) : 0,
    extras: l.ex.reduce((a, e) => a + e.k, 0) };
  k.summe = k.frueh + k.box + k.abend + k.extras; return k;
}
function stats(sa) {
  const s = { f: 0, b: 0, g: 0, m: 0, kcal: 0, tage: 0 };
  for (let i = 0; i < 7; i++) {
    const d = plusTage(sa, i), l = log(d);
    if (l.f) s.f++; if (l.b) s.b++; if (l.g) s.g++; if (l.m) s.m++;
    const k = kcalTag(d).summe; if (k > 0) { s.kcal += k; s.tage++; }
  }
  s.schnitt = s.tage ? s.kcal / s.tage : 0; return s;
}
function bedarf(sa, nurOffen) {
  const sum = {}; const add = (zut, f) => zut.forEach(([id, m]) => { sum[id] = (sum[id] || 0) + m * f; });
  const h = heute(); const w = rotWoche(sa);
  for (let t = 0; t < 7; t++) {
    const d = plusTage(sa, t), l = log(d);
    if (nurOffen && d < h) continue;
    if (!(nurOffen && l.g)) { const p = geplant(w, t); if (p && G[p[0]]) add(G[p[0]].zut, p[1]); }
    if (!(nurOffen && l.f)) add(DATA.FRUEH, 1);
  }
  return sum;
}
function einkaufsliste(sa, nurOffen) {
  return Object.entries(bedarf(sa, nurOffen)).map(([id, br]) => {
    const z = Z[id]; if (!z) return null;
    const fehlt = br - (S.vorrat[id] || 0); if (fehlt <= 0.001) return null;
    return { z, fehlt, pk: Math.max(1, Math.ceil(fehlt / z.pack - 1e-9)) };
  }).filter(Boolean);
}
const preis = p => p.pk * p.z.preis * LAEDEN[S.laden].f;

// ==================== UI-Zustand ====================
const U = {
  tab: 'heute', datum: heute(), planWoche: null, ort: 0, nurVorhanden: false,
  naechste: new Date().getDay() === 5, wagenOffen: false, filter: 0, meldung: null
};
let MODAL = null; // { typ, ... }

// ==================== Bausteine ====================
const pille = (t, cls = '') => `<span class="pille ${cls}">${t}</span>`;
const kreis = (e, size = 48, cls = '') => `<div class="kreis ${cls}" style="width:${size}px;height:${size}px;font-size:${size * 0.5}px">${e}</div>`;
const seg = (opts, sel, action) => `<div class="seg">${opts.map((o, i) =>
  `<button class="${i === sel ? 'an' : ''}" data-a="${action}" data-i="${i}">${o}</button>`).join('')}</div>`;
const titel = t => `<div class="abschnitt">${t}</div>`;
const haken = an => `<span class="haken ${an ? 'an' : ''}">${an ? '✓' : ''}</span>`;
function tags(g, faktor = 1) {
  return `<div class="tags">${pille('⏱ ' + g.min + ' Min.')}${pille('🔥 ' + kcalText(kcalPortion(g)))}
    ${g.frisch ? pille('frisch', 'gruen') : pille('Vorrat', 'gelb')}
    ${faktor > 1 ? pille('3-fach', 'orange') : ''}${g.einfrieren && faktor <= 1 ? pille('einfrierbar') : ''}
    ${g.fleisch ? pille('Fleisch', 'rot') : ''}</div>`;
}

// ==================== Seiten ====================
function seiteHeute() {
  const d = U.datum, l = log(d), p = geplantAm(d), sa = samstagVon(d), istHeute = d === heute();
  const zeig = l.g ? G[l.id] : (p ? G[p[0]] : null);
  const k = kcalTag(d), s = stats(sa), ziel = S.kcalZiel || 0;
  const verbr = l.g && Object.keys(l.vg).length ? 'Verbraucht: ' + Object.entries(l.vg).map(([id, x]) =>
    Z[id] ? kuechenMenge(Z[id], x).join(' ') : id).join(', ') : '';
  let html = `
  <div class="kopfzeile">
    <div class="grow"><h1>${istHeute ? 'Heute' : WOCHENTAG[parse(d).getDay()]}</h1><div class="sub">${lang(d)}</div></div>
    <button class="rund" data-a="tag" data-n="-1">‹</button>
    ${istHeute ? '' : '<button class="link" data-a="heute">Heute</button>'}
    <button class="rund" data-a="tag" data-n="1">›</button>
  </div>
  <div class="hero ${l.g ? 'gekocht' : ''}">
    <div class="zeile"><span class="label grow">${l.g ? 'GEKOCHT' : 'ABENDESSEN · PLANWOCHE ' + (rotWoche(d) + 1)}</span>
      ${zeig ? '<button class="glas" data-a="rezept" data-id="' + zeig.id + '">📖 Rezept</button>' : ''}</div>
    <div class="zeile gap">${kreis(emoji(zeig), 64, 'glas')}
      <div class="grow"><div class="hero-t">${zeig ? esc(zeig.name) : 'Heute ist frei'}</div>
      <div class="hero-s">${!zeig ? 'Reste essen oder auswärts' : l.g ? zeig.min + ' Min.' :
        (p && p[1] > 1 ? zeig.min + ' Min. · 3 Portionen, 1 einfrieren' : zeig.min + ' Min. · 2 Portionen, 1 für die Box')}</div></div></div>
    ${verbr ? `<div class="hero-s klein">${esc(verbr)}</div>` : ''}
    <div class="zeile gap"><button class="weiss" data-a="kochen">${l.g ? 'Verbrauch ändern' : 'Gekocht – eintragen'}</button>
      ${l.g ? '<button class="link hell" data-a="kochenZurueck">Rückgängig</button>' : ''}</div>
  </div>
  ${titel(istHeute ? 'Heute erledigt' : 'Erledigt')}
  <div class="kacheln">
    ${[['f', '🥣', 'Frühstück'], ['b', '🥡', 'Box mittags'], ['m', '🍖', 'Fleisch']].map(([key, e, t]) =>
      `<button class="kachel ${l[key] ? 'an' : ''}" data-a="toggle" data-k="${key}"><span class="gross">${e}</span><span>${t}</span>${haken(l[key])}</button>`).join('')}
  </div>
  <div class="zeile hinweis"><span class="grow klein grau">Frühstück zieht die Zutaten automatisch vom Vorrat ab.</span>
    <button class="chip orange" data-a="rezept" data-id="fruehstueck">📖 Frühstück-Rezept</button></div>
  ${titel('Kalorien')}
  <div class="karte">
    <div class="zeile"><div class="grow kcal-gross">ca. ${kcalText(k.summe)}</div>
      <button class="link" data-a="ziel">${ziel ? 'Ziel ' + kcalText(ziel) + ' ✎' : 'Tagesziel festlegen ✎'}</button></div>
    ${ziel ? `<div class="balken"><i style="width:${Math.min(100, k.summe / ziel * 100)}%;background:${k.summe <= ziel ? 'var(--gruen)' : 'var(--sek)'}"></i></div>
      <div class="klein ${k.summe <= ziel ? 'grau' : 'sek'}">${k.summe <= ziel ? 'noch ca. ' + kcalText(ziel - k.summe) + ' übrig' : 'ca. ' + kcalText(k.summe - ziel) + ' über dem Ziel'}</div>` : ''}
    ${[['🥣', 'Frühstück', k.frueh], ['🥡', 'Box mittags', k.box], ['🍳', 'Abendessen', k.abend]].map(([e, t, v]) =>
      `<div class="zeile kz ${v > 0 ? '' : 'grau'}"><span class="em">${e}</span><span class="grow">${t}</span><b>${v > 0 ? kcalText(v) : '–'}</b></div>`).join('')}
    ${l.ex.map((e, i) => `<div class="zeile kz"><span class="em">➕</span><span class="grow">${esc(e.t)}</span><b>${kcalText(e.k)}</b>
      <button class="x" data-a="extraWeg" data-i="${i}">✕</button></div>`).join('')}
    <button class="breit" data-a="extra">+ Extra eintragen (Snack, Döner, Getränk …)</button>
    <div class="klein grau">Richtwerte aus typischen Nährwerten – Abendessen nach eingetragenem Verbrauch, Box = Portion vom letzten Kochabend.</div>
  </div>
  ${titel(`Woche ${kurz(sa)} – ${kurz(plusTage(sa, 6))}`)}
  <div class="karte">
    <div class="tage">${[0, 1, 2, 3, 4, 5, 6].map(i => {
      const t = plusTage(sa, i), lt = log(t);
      return `<button class="tag ${t === d ? 'an' : ''}" data-a="setDatum" data-d="${t}"><small>${TAGE_K[i]}</small><b>${parse(t).getDate()}</b>
        <span class="punkte"><i class="${lt.f ? 'p1' : ''}"></i><i class="${lt.b ? 'p2' : ''}"></i><i class="${lt.g ? 'p3' : ''}"></i></span></button>`;
    }).join('')}</div>
    <div class="zaehler">
      ${[['🥣', s.f, 'Frühstück', '#E0A526'], ['🥡', s.b, 'Box', '#5B8DEF'], ['🍳', s.g, 'Gekocht', '#2E8B47'], ['🍖', s.m, 'Fleisch', '#D0453A']].map(([e, v, t, c]) =>
        `<div style="background:${c}1f"><span>${e}</span><b>${v}</b><small>${t}</small></div>`).join('')}
    </div>
    ${s.tage ? `<div class="grau">🔥 Ø ca. ${kcalText(s.schnitt)} pro Tag (${s.tage} ${s.tage === 1 ? 'Tag' : 'Tage'} mit Einträgen)</div>` : ''}
  </div>
  ${titel('Verlauf')}
  <div class="karte">${[1, 2, 3, 4, 5, 6].map(w => {
    const wsa = plusTage(sa, -7 * w), st = stats(wsa);
    return `<div class="zeile"><b class="kw">KW ${kw(plusTage(wsa, 2))}</b><span class="grow verlauf">
      <span>🥣 ${st.f}</span><span>🥡 ${st.b}</span><span>🍳 ${st.g}</span><span>🍖 ${st.m}</span></span></div>
      ${st.tage ? `<div class="klein grau einger">Ø ca. ${kcalText(st.schnitt)} / Tag</div>` : ''}`;
  }).join('')}</div>`;
  return html;
}

function seitePlan() {
  const h = heute(), akt = rotWoche(h);
  if (U.planWoche === null) U.planWoche = akt;
  const w = U.planWoche;
  const sa = plusTage(samstagVon(h), 7 * ((((w - akt) % NW) + NW) % NW));
  return `
  <div class="kopfzeile"><div class="grow"><h1>Plan</h1><div class="sub">${NW} Wochen · ${DATA.GERICHTE.length} Gerichte · tippen für Rezept & Tauschen</div></div></div>
  ${seg(DATA.ROTATION.map((_, i) => 'W' + (i + 1) + (i === akt ? ' •' : '')), w, 'planWoche')}
  <div class="zeile hinweis"><span class="grow grau">${w === akt ? 'Läuft gerade' : 'Startet am ' + kurz(sa)}</span>
    <button class="link" data-a="wocheSetzen">Aktuelle Woche ändern</button></div>
  ${[0, 1, 2, 3, 4, 5, 6].map(t => {
    const p = geplant(w, t), g = p ? G[p[0]] : null, tag = plusTage(sa, t), istH = w === akt && tag === h;
    const hinweis = [t === 0 ? '🛒 Einkaufstag' : '', S.overrides[`${w}-${t}`] !== undefined ? '✎ geändert' : ''].filter(Boolean).join('   ');
    return `<button class="karte plan ${istH ? 'heute' : ''}" data-a="${g ? 'planRezept' : 'planTausch'}" data-t="${t}">
      <div class="zeile gap"><div class="datum"><small>${TAGE_K[t]}</small><b>${parse(tag).getDate()}</b></div>
      ${g ? kreis(emoji(g), 44) + `<div class="grow links"><div class="titel">${esc(g.name)}</div>${tags(g, p[1])}</div>`
          : kreis('😌', 44, 'grau-bg') + '<div class="grow links"><div class="titel">Frei</div><div class="klein grau">Reste oder auswärts</div></div>'}</div>
      ${hinweis ? `<div class="klein sek einger2">${hinweis}</div>` : ''}</button>`;
  }).join('')}`;
}

function seiteVorrat() {
  const h = heute(), br = bedarf(samstagVon(h), true), ort = ORTE[U.ort][0];
  const vorhanden = DATA.ZUTATEN.filter(z => (S.vorrat[z.id] || 0) > 0).length;
  const knapp = DATA.ZUTATEN.filter(z => (br[z.id] || 0) > (S.vorrat[z.id] || 0) + 0.001).length;
  const liste = DATA.ZUTATEN.filter(z => z.ort === ort && (!U.nurVorhanden || (S.vorrat[z.id] || 0) > 0));
  return `
  <div class="kopfzeile"><div class="grow"><h1>Vorrat</h1><div class="sub">${vorhanden} Zutaten da · ${knapp} reichen nicht für diese Woche</div></div></div>
  ${seg(ORTE.map(o => o[1]), U.ort, 'ort')}
  <label class="zeile schalter"><span class="grow">Nur Vorhandenes</span><input type="checkbox" data-a="nurVorhanden" ${U.nurVorhanden ? 'checked' : ''}></label>
  ${ort === 'SPEISEKAMMER' ? `<button class="karte gelb-bg zeile gap" data-a="gewuerze"><span class="gross">🧂</span>
    <span class="grow links"><b>Gewürze, Öl & Brühe auffüllen</b><br><span class="klein">setzt alle auf mindestens 1 Packung</span></span></button>` : ''}
  ${liste.length ? '' : '<div class="leer">Hier ist gerade nichts.</div>'}
  ${liste.map(z => {
    const da = S.vorrat[z.id] || 0, b = br[z.id] || 0, zuWenig = b > da + 0.001, bezug = b > 0 ? b : z.pack;
    return `<div class="karte">
      <div class="zeile"><button class="grow links unsichtbar" data-a="vorratEdit" data-id="${z.id}"><div class="titel">${z.name}</div>
        <div><b class="${da <= 0 ? 'grau' : ''}">${vorratText(z, da)}</b>${b > 0 ? ' <span class="klein grau">Bedarf ' + mengeText(b, z.e) + '</span>' : ''}</div></button>
        <button class="rund" data-a="vorratPlus" data-id="${z.id}" data-n="-1">−</button>
        <button class="rund prim" data-a="vorratPlus" data-id="${z.id}" data-n="1">+</button></div>
      <div class="balken duenn"><i style="width:${Math.min(100, da / bezug * 100)}%;background:${zuWenig ? 'var(--rot)' : 'var(--gruen)'}"></i></div>
      ${zuWenig ? `<div class="klein rot">Es fehlen ${mengeText(b - da, z.e)} für diese Woche</div>` : ''}</div>`;
  }).join('')}
  <div class="klein grau mitte">Tippe auf den Namen für eine genaue Menge. − / + ändert um eine Packung.</div>`;
}

function seiteEinkauf() {
  const L = LAEDEN[S.laden];
  let sa = samstagVon(heute()); if (U.naechste) sa = plusTage(sa, 7);
  const liste = einkaufsliste(sa, !U.naechste);
  const offen = liste.filter(p => !S.abgehakt[p.z.id]), wagen = liste.filter(p => S.abgehakt[p.z.id]);
  const summe = liste.reduce((a, p) => a + preis(p), 0), offenSumme = offen.reduce((a, p) => a + preis(p), 0);
  const zeile = (p, an) => `<button class="ezeile" data-a="abhaken" data-id="${p.z.id}">${haken(an)}
    <span class="grow links"><span class="${an ? 'durch' : ''}"><b>${p.z.name}</b></span>
      ${an ? '' : `<br><span class="klein grau">${[marke(S.laden, p.z), 'je ' + mengeText(p.z.pack, p.z.e)].filter(Boolean).join(' · ')}</span>`}</span>
    <span class="anzahl ${an ? 'aus' : ''}">${p.pk}×</span><span class="preis">${euro(preis(p))}</span></button>`;
  return `
  <div class="kopfzeile"><div class="grow"><h1>Einkauf</h1><div class="sub">ab ${kurz(sa)} · Planwoche ${rotWoche(sa) + 1}</div></div>
    <div class="rechts"><div class="summe">ca. ${euro(offenSumme)}</div><div class="klein grau">${wagen.length ? 'noch ' + offen.length + ' von ' + liste.length : liste.length + ' Artikel'}</div></div></div>
  <div class="laeden">${Object.entries(LAEDEN).map(([k, l]) =>
    `<button data-a="laden" data-k="${k}" style="${S.laden === k ? `background:${l.bg};color:${l.fg};font-weight:800` : ''}">${l.label}</button>`).join('')}</div>
  ${seg(['Rest dieser Woche', 'Nächste Woche'], U.naechste ? 1 : 0, 'woche')}
  ${liste.length ? `<div class="balken duenn abstand"><i style="width:${wagen.length / liste.length * 100}%;background:var(--gruen)"></i></div>` : ''}
  ${!liste.length ? '<div class="karte mitte"><div class="gross">🎉</div><b>Alles da – nichts einzukaufen.</b></div>'
    : !offen.length ? '<div class="karte gruen-bg mitte"><b>✓ Alles im Wagen</b></div>' : ''}
  ${L.r.map(k => {
    const ps = offen.filter(p => p.z.kat === k).sort((a, b) => a.z.name.localeCompare(b.z.name, 'de'));
    if (!ps.length) return '';
    return `<div class="kat"><span class="grow">${KAT[k][1]}  ${KAT[k][0]}</span><span class="grau">${ps.length}</span></div>
      <div class="karte liste">${ps.map(p => zeile(p, false)).join('')}</div>`;
  }).join('')}
  ${wagen.length ? `<button class="kat knopf" data-a="wagen"><span class="grow">🛒  Im Wagen</span><span>${wagen.length} ${U.wagenOffen ? '▲' : '▼'}</span></button>
    ${U.wagenOffen ? `<div class="karte liste blass">${wagen.map(p => zeile(p, true)).join('')}</div>` : ''}` : ''}
  ${U.meldung ? `<div class="gruen-t">✓ ${esc(U.meldung)}</div>` : ''}
  <div class="klein grau mitte">Vorrat ist schon abgezogen · Preise geschätzt (gesamt ca. ${euro(summe)}) · Reihenfolge wie typischer Ladenweg</div>
  ${wagen.length ? `<div class="unten-platz"></div><button class="fertig" data-a="fertig">Einkauf fertig · ${wagen.length} in den Vorrat</button>` : ''}`;
}

function seiteRezepte() {
  const liste = [DATA.GERICHTE, DATA.GERICHTE.filter(g => g.frisch), DATA.GERICHTE.filter(g => !g.frisch), DATA.GERICHTE.filter(g => g.einfrieren)][U.filter];
  return `
  <div class="kopfzeile"><div class="grow"><h1>Rezepte</h1><div class="sub">Tippe auf ein Gericht für Zutaten und Zubereitung</div></div></div>
  ${seg(['Alle', 'Frisch', 'Vorrat', 'Einfrieren'], U.filter, 'filter')}
  ${U.filter === 0 ? `<button class="karte orange-bg zeile gap" data-a="rezept" data-id="fruehstueck">${kreis('🥣', 52, 'weiss-bg')}
    <span class="grow links"><b>Frühstück: Overnight Oats</b><br><span class="klein">jeden Tag · abends 5 Min. ansetzen</span></span><span class="pfeil">›</span></button>` : ''}
  ${liste.map(g => `<button class="karte zeile gap" data-a="rezept" data-id="${g.id}">${kreis(emoji(g), 52)}
    <span class="grow links"><span class="titel">${esc(g.name)}</span>${tags(g)}</span><span class="pfeil">›</span></button>`).join('')}`;
}

// ==================== Modale ====================
function modalHtml() {
  if (!MODAL) return '';
  const m = MODAL;
  let inner = '';
  if (m.typ === 'rezept') {
    const g = m.id === 'fruehstueck' ? FRUEH_G : G[m.id];
    const zeigVorrat = m.vorrat;
    inner = `<div class="zeile gap">${kreis(emoji(g), 60)}<div class="grow"><h2>${esc(g.name)}</h2>${tags(g)}</div></div>
      <div class="label2">Portionen</div>${seg(['1', '2', '3', '4'], m.portionen - 1, 'rezeptPortionen')}
      <div class="label2">ZUTATEN FÜR ${m.portionen} PORTIONEN</div>
      ${g.zut.map(([id, x]) => {
        const z = Z[id]; if (!z) return '';
        const menge = x * m.portionen / 2, [a, n] = kuechenMenge(z, menge), da = S.vorrat[id] || 0;
        return `<div class="zeile zut"><b class="prim-t">${a}</b><span class="grow">${n}</span>
          ${zeigVorrat ? (da + 0.001 >= menge ? '<b class="gruen-t">✓</b>' : '<b class="rot">fehlt</b>') : ''}</div>`;
      }).join('')}
      <div class="klein grau">Salz, Pfeffer und Wasser setze ich voraus. Pro Portion ca. ${kcalText(kcalPortion(g))}.</div>
      <div class="label2">ZUBEREITUNG</div>
      ${g.steps.map((s, i) => `<div class="zeile schritt"><span class="nr">${i + 1}</span><span class="grow">${esc(s)}</span></div>`).join('')}
      ${m.tausch !== undefined ? `<button class="fertig statisch" data-a="planTausch" data-t="${m.tausch}">Anderes Gericht für ${TAGE[m.tausch]} wählen</button>` : ''}`;
  } else if (m.typ === 'kochen') {
    const g = G[m.id];
    inner = `<h2>Gekocht am ${kurz(U.datum)}</h2>
      <select class="auswahl" data-c="kochenGericht">${DATA.GERICHTE.map(x =>
        `<option value="${x.id}" ${x.id === m.id ? 'selected' : ''}>${emoji(x)}  ${esc(x.name)}</option>`).join('')}</select>
      <div class="label2">Portionen</div>${seg(['1', '2', '3', '4'], m.portionen - 1, 'kochenPortionen')}
      <div class="klein grau">Was hast du verbraucht? In Stück bzw. Löffeln – wird vom Vorrat abgezogen.</div>
      ${g.zut.map(([id, x]) => {
        const z = Z[id]; if (!z) return '';
        const [einh, f] = eingabeEinheit(z); const w = x * m.portionen / 2 / f;
        const wert = DATA.MASS[id] ? zahl(Math.max(0.5, Math.round(w * 2) / 2)) : zahl(w);
        const name = DATA.MASS[id] && !DATA.MASS[id][3] ? DATA.MASS[id][1] : z.name.replace(' (Dose)', '');
        return `<div class="zeile eingabe"><span class="grow">${name}<br><span class="klein grau">Vorrat: ${vorratText(z, S.vorrat[id] || 0)}</span></span>
          <input inputmode="decimal" data-zut="${id}" value="${wert}"><span class="einh">${einh}</span></div>`;
      }).join('')}
      <div class="zeile gap ende"><button class="link" data-a="zu">Abbrechen</button><button class="prim-knopf" data-a="kochenOk">Eintragen</button></div>`;
  } else if (m.typ === 'extra') {
    inner = `<h2>Extra eintragen</h2><div class="chips">${DATA.EXTRAS.map(([n, k], i) =>
      `<button class="chip" data-a="extraVorlage" data-i="${i}">${esc(n)} · ${k}</button>`).join('')}</div>
      <input class="feld" id="extraText" placeholder="Was?" value="${esc(m.text || '')}">
      <div class="zeile eingabe"><input class="feld grow" id="extraKcal" inputmode="numeric" placeholder="Kalorien" value="${m.kcal || ''}"><span class="einh">kcal</span></div>
      <div class="zeile gap ende"><button class="link" data-a="zu">Abbrechen</button><button class="prim-knopf" data-a="extraOk">Eintragen</button></div>`;
  } else if (m.typ === 'ziel') {
    inner = `<h2>Kalorien-Tagesziel</h2><div class="chips">${[1800, 2000, 2200, 2400, 2600, 2800, 3000].map(z =>
      `<button class="chip ${String(z) === m.wert ? 'an' : ''}" data-a="zielVorlage" data-z="${z}">${z.toLocaleString('de-DE')}</button>`).join('')}</div>
      <div class="zeile eingabe"><input class="feld grow" id="zielFeld" inputmode="numeric" placeholder="Eigener Wert" value="${m.wert || ''}"><span class="einh">kcal</span></div>
      <div class="klein grau">Wie viel du brauchst, hängt von Größe, Gewicht, Alter und Bewegung ab – bei Unsicherheit lieber kurz ärztlich abklären.</div>
      <div class="zeile gap ende"><button class="link" data-a="zielAus">${S.kcalZiel ? 'Kein Ziel' : 'Abbrechen'}</button><button class="prim-knopf" data-a="zielOk">Speichern</button></div>`;
  } else if (m.typ === 'tausch') {
    const w = U.planWoche, t = m.t, akt = geplant(w, t), aktId = akt ? akt[0] : null;
    inner = `<h2>${TAGE[t]} · Woche ${w + 1}</h2>
      <button class="wahl ${aktId === null ? 'an' : ''}" data-a="tauschWahl" data-id="">😌  Frei – nicht kochen</button>
      ${DATA.GERICHTE.map(g => `<button class="wahl ${aktId === g.id ? 'an' : ''}" data-a="tauschWahl" data-id="${g.id}">${emoji(g)}  ${esc(g.name)}${g.fleisch ? ' · Fleisch' : ''}</button>`).join('')}
      <div class="zeile gap ende"><button class="link" data-a="tauschOriginal">Original wiederherstellen</button><button class="link" data-a="zu">Schließen</button></div>`;
  } else if (m.typ === 'woche') {
    const akt = rotWoche(heute());
    inner = `<h2>Welche Planwoche läuft gerade?</h2>${DATA.ROTATION.map((_, w) => w).map(w =>
      `<button class="wahl ${w === akt ? 'an' : ''}" data-a="wocheWahl" data-w="${w}">📅  Woche ${w + 1}</button>`).join('')}
      <div class="zeile ende"><button class="link" data-a="zu">Abbrechen</button></div>`;
  } else if (m.typ === 'vorrat') {
    const z = Z[m.id];
    inner = `<h2>${z.name}</h2><div>Wie viel ist noch da? 1 Packung = ${mengeText(z.pack, z.e)}</div>
      <div class="zeile eingabe"><input class="feld grow" id="vorratFeld" inputmode="decimal" value="${zahl(S.vorrat[z.id] || 0)}"><span class="einh">${EINHEIT[z.e]}</span></div>
      <button class="link" data-a="vorratLeer">Ist leer</button>
      <div class="zeile gap ende"><button class="link" data-a="zu">Abbrechen</button><button class="prim-knopf" data-a="vorratOk">Speichern</button></div>`;
  }
  return `<div class="overlay" data-a="zuHinter"><div class="blatt" data-stop="1"><div class="griff"></div>${inner}</div></div>`;
}

// ==================== Rendern ====================
const SEITEN = { heute: seiteHeute, plan: seitePlan, vorrat: seiteVorrat, einkauf: seiteEinkauf, rezepte: seiteRezepte };
function render(scrollTop = false) {
  const main = document.getElementById('main');
  const y = window.scrollY;
  main.innerHTML = SEITEN[U.tab]();
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('an', b.dataset.tab === U.tab));
  const mod = document.getElementById('modal');
  const blattY = mod.querySelector('.blatt') ? mod.querySelector('.blatt').scrollTop : 0;
  mod.innerHTML = modalHtml();
  if (mod.querySelector('.blatt')) mod.querySelector('.blatt').scrollTop = blattY;
  document.body.classList.toggle('modal-offen', !!MODAL);
  window.scrollTo(0, scrollTop ? 0 : y);
}

// ==================== Aktionen ====================
const A = {
  tag: el => { U.datum = plusTage(U.datum, +el.dataset.n); },
  heute: () => { U.datum = heute(); },
  setDatum: el => { U.datum = el.dataset.d; },
  toggle: el => {
    const k = el.dataset.k, l = log(U.datum);
    if (k === 'f') setFrueh(U.datum, !l.f); else if (k === 'b') setBox(U.datum, !l.b); else setFleisch(U.datum, !l.m);
  },
  rezept: el => {
    const id = el.dataset.id;
    const p = geplantAm(U.datum);
    const ausHeute = U.tab === 'heute';
    MODAL = { typ: 'rezept', id, portionen: id === 'fruehstueck' ? 1 : (ausHeute && p && p[0] === id && p[1] > 1 ? 3 : 2),
      vorrat: ausHeute && !log(U.datum).g };
  },
  rezeptPortionen: el => { MODAL.portionen = +el.dataset.i + 1; },
  kochen: () => {
    const l = log(U.datum), p = geplantAm(U.datum);
    const id = l.id || (p ? p[0] : DATA.GERICHTE[0].id);
    MODAL = { typ: 'kochen', id, portionen: p && p[0] === id && p[1] > 1 ? 3 : 2 };
  },
  kochenPortionen: el => { MODAL.portionen = +el.dataset.i + 1; },
  kochenOk: () => {
    const v = {};
    document.querySelectorAll('[data-zut]').forEach(inp => {
      const id = inp.dataset.zut, z = Z[id];
      v[id] = (parseZahl(inp.value) || 0) * eingabeEinheit(z)[1];
    });
    kochen(U.datum, MODAL.id, v, MODAL.portionen); MODAL = null;
  },
  kochenZurueck: () => kochenZurueck(U.datum),
  extra: () => { MODAL = { typ: 'extra' }; },
  extraVorlage: el => { const [n, k] = DATA.EXTRAS[+el.dataset.i]; MODAL.text = n; MODAL.kcal = k; },
  extraOk: () => {
    const t = document.getElementById('extraText').value.trim() || 'Extra';
    const k = parseInt(document.getElementById('extraKcal').value, 10);
    if (!isNaN(k) && k > 0) { const l = log(U.datum); l.ex = [...l.ex, { t, k }]; setLog(U.datum, l); }
    MODAL = null;
  },
  extraWeg: el => { const l = log(U.datum); l.ex = l.ex.filter((_, i) => i !== +el.dataset.i); setLog(U.datum, l); },
  ziel: () => { MODAL = { typ: 'ziel', wert: S.kcalZiel ? String(S.kcalZiel) : '' }; },
  zielVorlage: el => { MODAL.wert = el.dataset.z; },
  zielOk: () => {
    const v = parseInt(document.getElementById('zielFeld').value, 10);
    if (!isNaN(v) && v > 0) { S.kcalZiel = Math.min(10000, v); save(); }
    MODAL = null;
  },
  zielAus: () => { S.kcalZiel = 0; save(); MODAL = null; },
  planWoche: el => { U.planWoche = +el.dataset.i; },
  planRezept: el => {
    const t = +el.dataset.t, p = geplant(U.planWoche, t);
    MODAL = { typ: 'rezept', id: p[0], portionen: p[1] > 1 ? 3 : 2, vorrat: false, tausch: t };
  },
  planTausch: el => { MODAL = { typ: 'tausch', t: +el.dataset.t }; },
  tauschWahl: el => { S.overrides[`${U.planWoche}-${MODAL.t}`] = el.dataset.id || '-'; save(); MODAL = null; },
  tauschOriginal: () => { delete S.overrides[`${U.planWoche}-${MODAL.t}`]; save(); MODAL = null; },
  wocheSetzen: () => { MODAL = { typ: 'woche' }; },
  wocheWahl: el => { const w = +el.dataset.w; S.start = plusTage(samstagVon(heute()), -7 * w); save(); U.planWoche = w; MODAL = null; },
  ort: el => { U.ort = +el.dataset.i; },
  gewuerze: () => { DATA.ZUTATEN.filter(z => z.kat === 'GEWUERZE').forEach(z => { if ((S.vorrat[z.id] || 0) < z.pack) S.vorrat[z.id] = z.pack; }); save(); },
  vorratPlus: el => { const z = Z[el.dataset.id]; S.vorrat[z.id] = Math.max(0, (S.vorrat[z.id] || 0) + z.pack * +el.dataset.n); save(); },
  vorratEdit: el => { MODAL = { typ: 'vorrat', id: el.dataset.id }; },
  vorratLeer: () => { document.getElementById('vorratFeld').value = '0'; return 'keinRender'; },
  vorratOk: () => { const v = parseZahl(document.getElementById('vorratFeld').value); if (v !== null) { S.vorrat[MODAL.id] = Math.max(0, v); save(); } MODAL = null; },
  laden: el => { S.laden = el.dataset.k; save(); },
  woche: el => { U.naechste = el.dataset.i === '1'; U.meldung = null; },
  abhaken: el => { const id = el.dataset.id; if (S.abgehakt[id]) delete S.abgehakt[id]; else S.abgehakt[id] = true; save(); },
  wagen: () => { U.wagenOffen = !U.wagenOffen; },
  fertig: () => {
    let sa = samstagVon(heute()); if (U.naechste) sa = plusTage(sa, 7);
    let n = 0;
    einkaufsliste(sa, !U.naechste).forEach(p => { if (S.abgehakt[p.z.id]) { S.vorrat[p.z.id] = (S.vorrat[p.z.id] || 0) + p.pk * p.z.pack; n++; } });
    S.abgehakt = {}; save(); U.wagenOffen = false; U.meldung = `${n} Artikel in den Vorrat übernommen.`;
  },
  filter: el => { U.filter = +el.dataset.i; },
  zu: () => { MODAL = null; },
  zuHinter: (el, ev) => { if (ev.target === el) MODAL = null; else return 'keinRender'; }
};

document.addEventListener('click', ev => {
  const nav = ev.target.closest('nav button');
  if (nav) { U.tab = nav.dataset.tab; U.meldung = null; MODAL = null; render(true); return; }
  const el = ev.target.closest('[data-a]');
  if (!el || !A[el.dataset.a]) return;
  if (el.tagName === 'INPUT') return;
  const r = A[el.dataset.a](el, ev);
  if (r !== 'keinRender') render();
});
document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.dataset.a === 'nurVorhanden') { U.nurVorhanden = el.checked; render(); }
  if (el.dataset.c === 'kochenGericht') { MODAL.id = el.value; render(); }
});
// Datumswechsel um Mitternacht / beim Zurückkehren in die App
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
