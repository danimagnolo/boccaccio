'use strict';
/* I contenuti non stanno in questo archivio pubblico. Arrivano da uno di due archivi GitHub privati, secondo la chiave.
   La chiave del docente apre boccaccio-dati: dati/ (contenuti dell'app), mie/dati.json (esercizi svolti e ripasso, uguali su tutti i dispositivi).
   La chiave della classe apre in sola lettura boccaccio-dati-allievi: dati/app.js e i testi riuniti in pochi file, perché tutte le chiavi
   dello stesso account si dividono il numero di richieste permesse da GitHub. Gli esercizi degli allievi restano sul loro dispositivo. */
{
const DOCENTE = 'danimagnolo/boccaccio-dati', CLASSE = 'danimagnolo/boccaccio-dati-allievi', SPAZI = [DOCENTE, CLASSE];
const $ = s => document.getElementById(s), API = 'https://api.github.com/repos/', MIE = 'mie/dati.json', BASE = ['app.js', 'testi/inizio-originale.json'];
const apri = () => new Promise((s, n) => { const r = indexedDB.open('boccaccio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('file'); }; r.onsuccess = () => s(r.result); r.onerror = () => n(r.error); });
let bd; const tx = async (st, m, f) => { bd ||= apri(); const d = await bd; return new Promise((s, n) => { const t = d.transaction(st, m), r = f(t.objectStore(st)); t.oncomplete = () => s(r?.result); t.onerror = t.onabort = () => n(t.error); }); };
const leggi = (st, k) => tx(st, 'readonly', o => o.get(k)), scrivi = (st, k, v) => tx(st, 'readwrite', o => o.put(v, k));
let chiave = '', repo = '', mie = {}, sporco = false, stato = '', ultimo = 0, avviata = false;
const allievo = () => repo === CLASSE;

class Err extends Error { constructor(c) { super('GitHub ' + c); this.codice = c; } }
async function api(p, o = {}) {
  const r = await fetch(API + repo + p, { cache: 'no-store', ...o, headers: { Authorization: 'Bearer ' + chiave, Accept: o.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
  if (!r.ok) throw new Err(r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after')) ? 429 : r.status); return r;
}
const blob = async sha => (await api('/git/blobs/' + sha, { raw: true })).blob();
const albero = async () => { const t = await (await api('/git/trees/HEAD?recursive=1')).json(); return new Map(t.tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha])); };
const b64 = s => { const u = new TextEncoder().encode(s); let b = ''; for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(b); };

/* Ogni voce ha la sua data { v, t }. Fra due versioni vale la più recente, e v nullo vuol dire eliminata. */
const unisci = (a, b) => { const o = structuredClone(a); for (const [c, L] of Object.entries(b || {})) { o[c] ||= {}; for (const [k, x] of Object.entries(L)) if (!o[c][k] || x.t > o[c][k].t) o[c][k] = x; } return o; };
let ora = null, dopo = false, tim;
function sincronizza() { if (ora) { dopo = true; return ora; } return ora = giro().finally(() => { ora = null; if (dopo) { dopo = false; sincronizza(); } }); }
async function giro() {
  if (!navigator.onLine) return di(sporco ? 'Senza rete. Le modifiche partiranno appena torna.' : 'Senza rete');
  di('Aggiorno…');
  try {
    for (let prova = 0; ; prova++) {
      const T = await albero(), sha = allievo() ? null : T.get(MIE), noto = await leggi('kv', 'shaMie');
      if (sha && sha !== noto) { const r = JSON.parse(await (await blob(sha)).text()); mie = unisci(mie, r); await scrivi('kv', 'mie', mie); await scrivi('kv', 'shaMie', sha); riprendi(); }
      if (sporco && !allievo()) {
        const inviato = JSON.stringify(mie); sporco = false;
        try { const r = await (await api('/contents/' + MIE, { method: 'PUT', body: JSON.stringify({ message: 'Esercizi e ripasso', content: b64(inviato), ...(sha ? { sha } : {}) }) })).json(); await scrivi('kv', 'shaMie', r.content.sha); await scrivi('kv', 'sporco', sporco); }
        catch (e) { sporco = true; if ((e.codice === 409 || e.codice === 422) && prova < 3) continue; throw e; }
      }
      if (await catalogo(T)) avviso(); break;
    }
    ultimo = Date.now(); di(allievo() ? 'Tutto aggiornato. Le tue risposte restano su questo dispositivo.' : 'Tutto aggiornato');
  } catch (e) { console.warn(e); di(e.codice === 401 ? (allievo() ? 'La chiave della classe non è più valida. Chiedi al docente il link nuovo.' : 'La chiave non è più valida.') : e.codice === 403 ? 'GitHub ha rifiutato la richiesta. La chiave potrebbe non avere il permesso di scrittura.' : e.codice === 404 ? 'Archivio non trovato con questa chiave.' : 'Aggiornamento rimandato.', e.codice === 401 || e.codice === 404); }
}
/* scarica i file nuovi e li sostituisce insieme, solo quando sono arrivati tutti. Un file «pacco-…» contiene molti testi: si aprono e si tengono separati, e quelli tolti dal pacco si cancellano */
async function catalogo(T, passo) {
  const L = [...T].filter(([p]) => /^dati\/.+\.(json|js)$/.test(p)), nuovi = [], tolti = []; let prima = true, fatti = 0;
  const manca = []; for (const [p, sha] of L) { const h = await leggi('file', p); if (h) prima = false; if (h?.sha !== sha) manca.push([p, sha]); }
  const c = [...manca]; await Promise.all(Array.from({ length: 5 }, async () => { while (c.length) { const [p, sha] = c.shift(), b = await blob(sha), J = p.endsWith('.json') ? JSON.parse(await b.text()) : null;
    if (/\/pacco-[^/]+$/.test(p)) { const N = Object.keys(J).map(n => 'dati/' + n); for (const n of N) nuovi.push([n, { sha, blob: new Blob([JSON.stringify(J[n.slice(5)])]) }]); for (const n of (await leggi('file', p))?.elenco || []) if (!N.includes(n)) tolti.push(n); nuovi.push([p, { sha, elenco: N }]); } else nuovi.push([p, { sha, blob: b }]);
    passo?.(++fatti, manca.length); } }));
  if (nuovi.length) await tx('file', 'readwrite', o => { for (const n of tolti) o.delete(n); for (const [p, x] of nuovi) o.put(x, p); });
  return !prima && nuovi.length > 0;
}
const di = (t, err) => { stato = t; const e = $('stato'); if (e) { e.textContent = t; const k = document.querySelector('[data-az=richiave]'); if (k) k.hidden = !err; } };
function avviso() { if ($('nuovo')) return; const d = document.createElement('div'); d.id = 'nuovo'; d.setAttribute('role', 'status'); d.innerHTML = '<span>Ci sono contenuti aggiornati.</span><button type="button" class="b">Mostrali</button>'; d.lastChild.onclick = () => location.reload(); document.body.append(d); }
window.Avviso = avviso;
function nota(t) { const d = document.createElement('div'); d.id = 'nuovo'; d.setAttribute('role', 'status'); d.innerHTML = '<span></span><button type="button" class="b">Ho capito</button>'; d.firstChild.textContent = t; d.lastChild.onclick = () => d.remove(); $('nuovo')?.remove(); document.body.append(d); }

async function salvaDoc(c, id, v) { (mie[c] ||= {})[id] = { v: v === null ? null : JSON.parse(JSON.stringify(v)), t: Date.now() }; sporco = !allievo(); await tx('kv', 'readwrite', o => { o.put(mie, 'mie'); o.put(sporco, 'sporco'); }); if (allievo()) return di('Salvato su questo dispositivo'); di('Salvato qui'); clearTimeout(tim); tim = setTimeout(sincronizza, 8000); }
/* Esercizi svolti, spunte del ripasso e novelle nascoste, uguali su tutti i dispositivi */
const PR = ['es', 'ri', 'na']; let prendiS = null;
const riprendi = () => { const S = prendiS?.(); if (S) for (const c of PR) S[c] = Object.fromEntries(Object.entries(mie[c] || {}).filter(([, x]) => x.v !== null).map(([k, x]) => [k, x.v])); };
function progressi() { const S = prendiS?.(); if (!S) return; for (const c of PR) for (const k of new Set([...Object.keys(S[c] ||= {}), ...Object.keys(mie[c] || {})])) { const v = S[c][k] ?? null, o = mie[c]?.[k]?.v ?? null; if (JSON.stringify(v) !== JSON.stringify(o)) salvaDoc(c, k, v); } }
window.Archivio = { collega: f => { prendiS = f; riprendi(); }, progressi, stato: () => stato, async json(n) { const x = await leggi('file', 'dati/' + n); if (!x) throw Error(n); return JSON.parse(await x.blob.text()); } };

/* Avvio */
const avvia = async () => { avviata = true; document.body.classList.remove('chiuso'); $('ingresso').hidden = true; const x = await leggi('file', 'dati/app.js'), s = document.createElement('script'); s.src = URL.createObjectURL(new Blob([await x.blob.text()], { type: 'text/javascript' })); document.body.append(s); };
async function esci() { if (sporco && navigator.onLine) await sincronizza(); (await bd)?.close(); await new Promise(s => { const r = indexedDB.deleteDatabase('boccaccio'); r.onsuccess = r.onerror = r.onblocked = s; }); try { localStorage.removeItem('boccaccio-stato'); sessionStorage.setItem('boccaccio-uscita', '1'); } catch { /* memoria non disponibile */ } location.reload(); }
/* Un altro dispositivo si collega con un codice QR. La chiave viaggia dopo il cancelletto, che il browser non invia a nessun server. */
const codice = (k = chiave, r = repo) => btoa(JSON.stringify([k, r])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/* Si accettano soltanto i due spazi dell'app, così un link preparato da altri non può caricare niente di diverso */
const apriLink = t => { const m = /#(apri|icona)=([\w-]+)$/.exec(t); if (!m) return null; try { const [k, r] = JSON.parse(atob(m[2].replace(/-/g, '+').replace(/_/g, '/'))); return SPAZI.includes(r) ? { k: String(k), r, icona: m[1] === 'icona' } : null; } catch { return null; } };
const daLink = () => { if (!/^#(apri|icona)=/.test(location.hash)) return null; const l = apriLink(location.hash); history.replaceState(null, '', location.pathname); return l; };
const svuota = async () => { await tx('file', 'readwrite', o => o.clear()); await tx('kv', 'readwrite', o => o.clear()); mie = {}; sporco = false; try { localStorage.removeItem('boccaccio-stato'); } catch { /* memoria non disponibile */ } };
/* L'icona dell'app installata porta con sé il collegamento con la chiave. Se il browser svuota la memoria, all'apertura successiva l'app si riprende tutto da sola.
   Finché la chiave manca non si dichiara nessuna scheda di installazione, così un'app già installata non perde la sua. */
async function icona() {
  try {
    const B = new URL('./', location).href.split(/[?#]/)[0], m = await (await fetch('manifest.webmanifest')).json(), l = document.querySelector('link[rel=manifest]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'manifest' }));
    m.id = new URL(m.id, B).href; m.scope = B; m.start_url = B + '#icona=' + codice(); for (const i of m.icons) i.src = new URL(i.src, B).href;
    const v = l.href; l.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' })); if (v.startsWith('blob:')) URL.revokeObjectURL(v);
  } catch (e) { console.warn(e); }
}
async function disegna(testo) {
  if (!window.qrcode) await new Promise((s, n) => { const e = document.createElement('script'); e.src = 'lib/qr.js'; e.onload = s; e.onerror = n; document.head.append(e); });
  const q = qrcode(0, 'L'); q.addData(testo); q.make();
  const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="Codice QR" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#000" d="${p}"/></svg>`;
}
const indirizzo = (k, r) => location.origin + location.pathname + '#apri=' + codice(k, r), CHIUDI = '<form method="dialog"><button class="b s">Chiudi</button></form>';
const riquadro = h => { const d = $('qr'); d.innerHTML = h; d.onclose = () => { d.innerHTML = ''; }; if (!d.open) d.showModal(); return d; };
async function altro() {
  riquadro(`<h2>${allievo() ? 'Collega un altro dispositivo' : 'Collega il mio telefono'}</h2><p>Inquadra il codice con la fotocamera e apri il link. L’app si apre già pronta.</p>${await disegna(indirizzo())}<p class="mu">${allievo() ? 'Il codice contiene la chiave della classe. Non pubblicarlo.' : 'Questo codice è soltanto per te. Per la classe usa «Accesso per la classe».'}</p>${CHIUDI}`);
}
/* Il codice e il link per gli allievi. La loro chiave si conserva nello spazio privato del docente, quindi si ritrova su tutti i suoi dispositivi. */
const risponde = async (r, k) => (await fetch(API + r + '/git/trees/HEAD', { cache: 'no-store', headers: { Authorization: 'Bearer ' + k, Accept: 'application/vnd.github+json' } })).status;
async function classe(cambia) {
  if (allievo()) return; const k = mie.cl?.chiave?.v;
  if (k && cambia !== true) {
    const u = indirizzo(k, CLASSE), d = riquadro(`<h2>Accesso per la classe</h2><p>Gli allievi inquadrano il codice oppure aprono il link. L’app si apre con i contenuti preparati per loro.</p>${await disegna(u)}<button type="button" class="b" data-cp>Copia il link</button><p class="mu">Chi ha il link può entrare. Per chiudere l’accesso a tutti si elimina la chiave degli allievi su GitHub.</p><button type="button" class="b" data-cc>Cambia la chiave degli allievi</button>${CHIUDI}`);
    d.querySelector('[data-cp]').onclick = async e => { try { await navigator.clipboard.writeText(u); e.target.textContent = 'Link copiato'; } catch { e.target.textContent = 'Copia non riuscita, usa il codice'; } }; d.querySelector('[data-cc]').onclick = () => classe(true); return;
  }
  const d = riquadro(`<h2>Accesso per la classe</h2><p>Incolla la chiave degli allievi. L’app controlla che apra soltanto il loro spazio, poi prepara il codice e il link da dare alla classe.</p><form id="cf" style="display:grid;gap:12px"><label style="font-weight:700">Chiave degli allievi<input id="ck" type="password" required autocomplete="off" placeholder="github_pat_…" style="font:inherit;width:100%;min-height:50px;border:2.5px solid var(--v);border-radius:14px;padding:0 14px;margin-top:6px"></label><button class="b s">Controlla e salva</button><p id="cm" role="status" style="min-height:1.4em"></p></form><form method="dialog"><button class="b">Chiudi</button></form>`);
  $('cf').onsubmit = async e => {
    e.preventDefault(); const v = $('ck').value.trim(), m = $('cm'), b = d.querySelector('#cf button'); b.disabled = true; m.textContent = 'Controllo…';
    try {
      const [a, z] = await Promise.all([risponde(CLASSE, v), risponde(DOCENTE, v)]);
      if (z === 200) m.textContent = 'Questa chiave apre anche il tuo spazio. Per la classe serve quella che vede soltanto boccaccio-dati-allievi.';
      else if (a !== 200) m.textContent = a === 401 ? 'GitHub non riconosce questa chiave.' : 'Questa chiave non apre lo spazio degli allievi.';
      else { await salvaDoc('cl', 'chiave', v); sincronizza(); return classe(); }
    } catch { m.textContent = 'Non riesco a collegarmi a GitHub. Controlla la rete.'; }
    b.disabled = false;
  };
}
function ingresso(err) {
  document.body.classList.add('chiuso'); $('ingresso').hidden = false; const m = $('imsg'); m.textContent = err || '';
  $('iform').onsubmit = async e => {
    e.preventDefault(); const b = $('ib'); b.disabled = true; const testo = $('ik').value.trim(), l = apriLink(testo), vecchi = [chiave, repo], c = l ? [l.r] : SPAZI; chiave = l ? l.k : testo;
    try {
      m.textContent = 'Apro l’app…'; let T; for (const r of c) { repo = r; try { T = await albero(); break; } catch (x) { if ((x.codice !== 404 && x.codice !== 403) || r === c.at(-1)) throw x; } }
      if (!(allievo() ? ['app.js'] : BASE).every(f => T.has('dati/' + f))) throw Error('vuoto');
      const usato = await leggi('kv', 'repo'); if (usato && usato !== repo) { if (usato === DOCENTE) throw Error('cambio'); await svuota(); }
      await catalogo(T, (n, t) => { m.textContent = `Scarico i contenuti, ${n} di ${t}`; });
      await tx('kv', 'readwrite', o => { o.put(chiave, 'chiave'); o.put(repo, 'repo'); }); $('ik').value = ''; navigator.storage?.persist?.().catch(() => {}); if (avviata) return location.reload(); icona(); avvia(); sincronizza();
    } catch (x) { [chiave, repo] = vecchi; m.textContent = x.codice === 401 ? 'GitHub non riconosce questa chiave.' : x.codice === 404 || x.codice === 403 ? 'Questa chiave non apre l’app. Controlla di averla copiata per intero.' : x.codice === 429 ? 'In questo momento ci sono troppe richieste. Riprova fra qualche minuto.' : x.message === 'cambio' ? 'Questa è la chiave degli allievi, e qui usi già quella del docente. Per cambiarla premi prima «Esci» nell’app.' : x.message === 'vuoto' || x.codice === 409 ? 'L’archivio non contiene ancora i dati.' : 'Non riesco a collegarmi a GitHub. Controlla la rete.'; }
    b.disabled = false;
  };
}
(async () => {
  try { [chiave, repo, mie, sporco] = await Promise.all(['chiave', 'repo', 'mie', 'sporco'].map(k => leggi('kv', k))); } catch { return ingresso('Questo browser non permette di conservare i dati. Prova fuori dalla navigazione privata.'); }
  mie ||= {}; sporco = !!sporco; 
  const AZ = { ora: sincronizza, altro, classe: () => classe(), richiave: () => ingresso('Inserisci una chiave nuova. Gli esercizi non ancora inviati restano salvati.'), esci: b => { if (b.dataset.si) return esci(); b.dataset.si = 1; b.textContent = 'Conferma l’uscita'; setTimeout(() => { delete b.dataset.si; b.textContent = 'Esci'; }, 5000); } };
  document.addEventListener('click', e => { const b = e.target.closest('[data-az]'); if (b) AZ[b.dataset.az](b); }); addEventListener('hashchange', () => { if (location.hash.startsWith('#apri=')) location.reload(); else if (location.hash.startsWith('#icona=')) history.replaceState(null, '', location.pathname); });
  const l = daLink(), altra = l && !l.icona && l.k !== chiave;
  if (chiave && altra && allievo() && l.r === DOCENTE) { await svuota(); chiave = repo = ''; }
  if (chiave && await leggi('file', 'dati/app.js')) { if (altra && l.r === repo) { chiave = l.k; await scrivi('kv', 'chiave', chiave); } icona(); await avvia(); if (altra && l.r !== repo) nota('Questo è il link degli allievi. Qui resta aperta la tua app. Per provarlo usa una finestra di navigazione in incognito.'); sincronizza(); }
  else { let u = ''; try { if (sessionStorage.getItem('boccaccio-uscita')) u = 'Sei uscito. Se l’app è installata su questo dispositivo, disinstallala, perché la sua icona conserva la chiave.'; sessionStorage.removeItem('boccaccio-uscita'); } catch { /* memoria non disponibile */ } ingresso(u); if (l) { $('ik').value = '#apri=' + codice(l.k, l.r); $('iform').requestSubmit(); } }
  const via = () => { if (document.visibilityState === 'hidden' && sporco && !document.body.classList.contains('chiuso')) sincronizza(); }; addEventListener('visibilitychange', via);
  const torna = () => { if (chiave && document.visibilityState === 'visible' && (sporco || Date.now() - ultimo > 6e4)) sincronizza(); };
  addEventListener('visibilitychange', torna); addEventListener('online', torna);
})();
}
