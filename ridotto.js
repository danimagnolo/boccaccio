'use strict';
/* Testo ridotto di Proemio e Introduzione. I passi da mostrare, i numeri di riga e i riassunti stanno nello spazio privato, in dati/testi/inizio-ridotto.json.
   Qui si cercano quei passi nella pagina del testo intero, si nasconde il resto e si aggiunge l'interruttore. Se un passo non si ritrova, l'interruttore non compare. */
{
const K = 'boccaccio-ridotto', PAGINA = '#novella-inizio-testo', LETTERA = /[a-zàèéìòùïáíóú]/, $ = s => document.querySelector(s);
let acceso = false, dati = null, chiesti = false; try { acceso = localStorage.getItem(K) === '1'; } catch { /* memoria non disponibile */ }
document.head.append(Object.assign(document.createElement('style'), { textContent: `
body:not(.rid) .mk,body.rid #nvl .om,body.rid #nvl .lu,body.rid .rno{display:none!important}
#nvl .rs{font:italic 500 .95em/1.5 Rosario,sans-serif;margin:.2em 0 1em;padding-left:14px;border-left:3px solid var(--v)}` }));

const nuovo = (tag, classe, testo) => { const e = document.createElement(tag); e.className = classe; if (testo) e.textContent = testo; return e; };

/* Prepara il testo una volta sola. Dopo, l'interruttore cambia soltanto una classe della pagina. */
function prepara(nv, D) {
  const nodi = [], tasti = []; let T = '';
  const W = document.createTreeWalker(nv, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => {
    if (n.nodeType === 3) return NodeFilter.FILTER_ACCEPT;
    if (n.matches('button.n')) { tasti.push([n, T.length]); return NodeFilter.FILTER_REJECT; }
    return n.matches('header,button,h2,.rub,.rub2,.pf') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP; } });
  for (let n; n = W.nextNode();) { nodi.push([n, T.length]); for (const c of n.data.toLowerCase()) if (LETTERA.test(c)) T += c; }
  const pos = []; let da = 0;
  for (const [a, l, z] of D.seg) { const i = T.indexOf(a, da); if (i < 0 || !T.slice(i, i + l).endsWith(z)) { console.warn('Testo ridotto, passo non trovato', a); return false; } pos.push(i); da = i + l; }

  /* si = lettere da mostrare, taglio = dopo questa lettera il testo intero continua con una parte omessa */
  const N = T.length, si = new Uint8Array(N), taglio = new Uint8Array(N + 1), prima = new Map(), dopo = new Map(), metti = (M, i, e) => M.set(i, [...(M.get(i) || []), e]);
  D.seg.forEach(([, l, , coda, testa], n) => {
    si.fill(1, pos[n], pos[n] + l); const fine = pos[n] + l, poi = pos[n + 1];
    if (poi !== fine) { metti(dopo, fine - 1, nuovo('span', 'mk', coda)); if (poi !== undefined && D.seg[n + 1][4]) metti(prima, poi, nuovo('span', 'mk', D.seg[n + 1][4])); }
  });
  for (const [r, s, o] of D.ri) { const e = nuovo('i', 'nr mk'); e.dataset.r = r; metti(prima, pos[s] + o, e); }
  const vede = i => i < 0 ? !!si[0] : i >= N ? !!si[N - 1] : !!si[i];

  nv.querySelectorAll('.nr').forEach(e => e.classList.add('lu'));
  tasti.forEach(([b, i], k) => { const f = k + 1 < tasti.length ? tasti[k + 1][1] : N; if (!b.closest('.rub,.rub2')) { if (!si.subarray(i, f).includes(1)) b.classList.add('om'); else if (!si[i] || (i && !si[i - 1])) b.after(nuovo('span', 'mk', '\u2009')); } });
  const vivi = new Set(), ultimo = new Map(D.ria.map(([s, t]) => [pos[s] + D.seg[s][1] - 1, t])), riassunti = [];
  for (const [n, inizio] of nodi) {
    const F = document.createDocumentFragment(), blocco = n.parentElement.closest('.sq > *'); let i = inizio, buf = '', stato = true;
    const chiudi = () => { if (buf) F.append(stato ? buf : nuovo('span', 'om', buf)); buf = ''; };
    for (const c of n.data) {
      const lettera = LETTERA.test(c.toLowerCase()), v = lettera ? !!si[i] : vede(i - 1) && vede(i);
      if (v !== stato) { chiudi(); stato = v; }
      if (lettera && prima.has(i)) { chiudi(); F.append(...prima.get(i)); }
      buf += c;
      if (lettera) { if (v) vivi.add(blocco); if (dopo.has(i)) { chiudi(); F.append(...dopo.get(i)); } if (ultimo.has(i)) riassunti.push([blocco, ultimo.get(i)]); i++; }
    }
    chiudi(); n.replaceWith(F);
  }
  for (const [b, t] of riassunti) b.after(nuovo('p', 'rs mk', t));
  for (const s of nv.querySelectorAll('section.sq')) { const B = [...s.children].filter(e => e.matches('.pp,p') && !e.matches('.rs')); let uno = false; for (const b of B) if (vivi.has(b) || b.matches('.rub2')) uno = true; else b.classList.add('om'); if (!uno) s.classList.add('om'); }
  return true;
}

/* Quando si cambia, il paragrafo che si sta leggendo resta dov'era */
function cambia(v, ricorda = true) {
  const B = [...document.querySelectorAll('#nvl .pp,#nvl p')].filter(e => !e.matches('.om,.rs,.om *,.pf *') && e.getClientRects().length), e = B.find(x => x.getBoundingClientRect().bottom > 190), y = e?.getBoundingClientRect().top;
  acceso = v; document.body.classList.toggle('rid', v); $('[data-ridotto]')?.setAttribute('aria-pressed', v); if (ricorda) try { localStorage.setItem(K, v ? '1' : '0'); } catch { /* memoria non disponibile */ }
  if (!e || scrollY + ($('#m')?.scrollTop || 0) < 40) return; const d = e.getBoundingClientRect().top - y; let s = e; while ((s = s.parentElement) && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))); (s || document.scrollingElement).scrollBy({ top: d, behavior: 'instant' });
}

async function guarda() {
  const nv = $('#nvl'), tg = $('#tx .tg'); if (!nv || !tg || !location.hash.startsWith(PAGINA)) { if (!nv) document.body.classList.remove('rid'); return; }
  if (!dati) { if (chiesti) return; chiesti = true; try { dati = await window.Archivio.json('testi/inizio-ridotto.json'); } catch { return; } return guarda(); }
  if (nv.dataset.ridotto) return; const D = dati[$('[data-ed][aria-pressed=true]')?.dataset.ed]; if (!D) return;
  nv.dataset.ridotto = prepara(nv, D) ? '1' : '0'; if (nv.dataset.ridotto === '0') { document.body.classList.remove('rid'); return; }
  const b = nuovo('button', ''); b.type = 'button'; b.dataset.ridotto = ''; b.setAttribute('aria-pressed', acceso); b.append(document.createElement('i'), 'Testo ridotto'); b.onclick = () => cambia(!acceso); tg.append(b);
  const nota = [...document.querySelectorAll('#tx > .mu')].find(p => /^I numeri di riga/.test(p.textContent));
  if (nota) { nota.classList.add('rno'); const r = nuovo('p', nota.className.replace('rno', 'mk'), 'Si legge il testo ridotto, con i suoi numeri di riga. Il passo in corsivo riassume una parte omessa.'); r.style.cssText = nota.style.cssText; nota.after(r); }
  /* chi arriva da un collegamento a un passo omesso vede il testo intero */
  const m = /-testo-\D*(\d+)/.exec(location.hash), meta = m && ($('#nvl #sq' + m[1]) || $('#nvl #n' + m[1]));
  cambia(acceso && !meta?.closest('.om'), false);
}
document.addEventListener('click', e => { const v = e.target.closest?.('[data-vs]'); if (v && document.body.classList.contains('rid') && $('#nvl #sq' + v.dataset.vs)?.matches('.om')) cambia(false); }, true);
new MutationObserver(guarda).observe($('#m'), { childList: true, subtree: true }); addEventListener('hashchange', guarda); guarda();
}
