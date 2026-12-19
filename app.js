const CODICE_PRO = 'SPESE1966';
const GIORNI_PROVA = 14;
const MAX_MOV_FREE = 10;

const PALETTE = ['#1E88E5','#FF7043','#8E24AA','#E53935','#00ACC1','#FFB300','#D81B60','#43A047','#5E35B1'];
const MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const MESI_BREVE = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];

let state = JSON.parse(localStorage.getItem('lemiespese_pwa')) || {
  conti: [
    { id: 'c1', nome: 'Conto Corrente', saldoIniziale: 0 },
    { id: 'c2', nome: 'Contanti', saldoIniziale: 0 }
  ],
  categorie: [
    { nome: 'Spesa alimentare', icona: '🛒' },
    { nome: 'Ristorante / Bar', icona: '🍔' },
    { nome: 'Trasporti', icona: '⛽' },
    { nome: 'Bollette', icona: '💡' },
    { nome: 'Casa', icona: '🏠' },
    { nome: 'Salute', icona: '💊' },
    { nome: 'Stipendio', icona: '💼' },
    { nome: 'Altro', icona: '📌' }
  ],
  movimenti: [],
  budgets: {},
  programmi: [],
  dark: false,
  primoAvvio: Date.now(),
  pro: false
};
if (!state.primoAvvio) state.primoAvvio = Date.now();
if (!state.budgets) state.budgets = {};
if (!state.programmi) state.programmi = [];
localStorage.setItem('lemiespese_pwa', JSON.stringify(state));

let tab = 'riepilogo';
let meseCorrente = new Date().getMonth();
let annoCorrente = new Date().getFullYear();
let tipoSelezionato = 'Uscita';
let idModifica = null;
let filtroRicerca = '';
let filtroTipoMov = 'Tutti';

if (state.dark) document.body.classList.add('dark');
document.getElementById('btnTema').textContent = state.dark ? '☀️' : '🌙';

function salvaState() { localStorage.setItem('lemiespese_pwa', JSON.stringify(state)); }
function chiaveMese() { return annoCorrente + '-' + String(meseCorrente + 1).padStart(2, '0'); }
function giorniRimasti() {
  const passati = Math.floor((Date.now() - state.primoAvvio) / (1000 * 60 * 60 * 24));
  return Math.max(0, GIORNI_PROVA - passati);
}
function puoInserire() {
  return state.pro || (giorniRimasti() > 0 && state.movimenti.length < MAX_MOV_FREE);
}
function sbloccaConCodice(inputId) {
  const el = document.getElementById(inputId);
  const val = (el ? el.value : prompt('Inserisci il codice di attivazione:') || '').trim().toUpperCase();
  if (val === CODICE_PRO) {
    state.pro = true; salvaState();
    alert('✅ Versione Completa sbloccata per sempre!'); render();
  } else if (val) { alert('❌ Codice non valido.'); }
}
function toggleTema() {
  state.dark = !state.dark;
  document.body.classList.toggle('dark', state.dark);
  document.getElementById('btnTema').textContent = state.dark ? '☀️' : '🌙';
  salvaState(); render();
}
function fmt(n) { return Number(n || 0).toFixed(2).replace('.', ',') + ' €'; }

function calcolaSaldi() {
  const saldi = {};
  state.conti.forEach(c => saldi[c.id] = Number(c.saldoIniziale) || 0);
  state.movimenti.forEach(m => {
    const v = Number(m.importo);
    if (m.tipo === 'Entrata') saldi[m.contoDa] = (saldi[m.contoDa] || 0) + v;
    else if (m.tipo === 'Uscita') saldi[m.contoDa] = (saldi[m.contoDa] || 0) - v;
    else if (m.tipo === 'Giroconto') {
      saldi[m.contoDa] = (saldi[m.contoDa] || 0) - v;
      saldi[m.contoA] = (saldi[m.contoA] || 0) + v;
    }
  });
  return saldi;
}
function cambiaMese(delta) {
  meseCorrente += delta;
  if (meseCorrente < 0) { meseCorrente = 11; annoCorrente--; }
  if (meseCorrente > 11) { meseCorrente = 0; annoCorrente++; }
  render();
}
function cambiaTab(t, btn) {
  tab = t;
  document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  render();
}
function creaEl(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}
function creaCategoriaRapida() {
  const nome = prompt('Nome nuova voce/categoria:');
  if (!nome || !nome.trim()) return;
  const icona = prompt('Emoji per "' + nome.trim() + '" (vuoto = 📌):') || '📌';
  state.categorie.push({ nome: nome.trim(), icona: icona.trim() || '📌' });
  salvaState(); aggiornaSelectCategorie(nome.trim()); render();
}
function aggiornaSelectCategorie(selezionaNome) {
  const sel = document.getElementById('cat');
  if (!sel) return;
  sel.innerHTML = '';
  state.categorie.forEach(c => {
    const opt = creaEl('option', '', c.icona + ' ' + c.nome);
    opt.value = c.nome;
    sel.appendChild(opt);
  });
  const optNew = creaEl('option', '', '➕ Crea nuova voce...');
  optNew.value = '__NUOVA__';
  sel.appendChild(optNew);
  if (selezionaNome) sel.value = selezionaNome;
}
function render() {
  const saldi = calcolaSaldi();
  const movMese = state.movimenti.filter(m => {
    const d = new Date(m.data);
    return d.getMonth() === meseCorrente && d.getFullYear() === annoCorrente;
  });

  const entrateMese = movMese.filter(m => m.tipo === 'Entrata').reduce((a, b) => a + Number(b.importo), 0);
  const usciteMese = movMese.filter(m => m.tipo === 'Uscita').reduce((a, b) => a + Number(b.importo), 0);
  const saldoMese = entrateMese - usciteMese;

  const lblPat = document.querySelector('.pat-label');
  if (lblPat) lblPat.textContent = 'SALDO ' + MESI[meseCorrente].toUpperCase();
  const elPat = document.getElementById('patrimonio');
  elPat.textContent = (saldoMese > 0 ? '+' : '') + fmt(saldoMese);
  elPat.style.color = saldoMese >= 0 ? 'var(--green)' : 'var(--red)';

  const app = document.getElementById('app');
  app.innerHTML = '';

  const barraMese = creaEl('div', 'card mese-bar');
  const bPrev = creaEl('button', 'icon-btn', '◀'); bPrev.onclick = () => cambiaMese(-1);
  const lblM = creaEl('span', '', MESI[meseCorrente] + ' ' + annoCorrente);
  const bNext = creaEl('button', 'icon-btn', '▶'); bNext.onclick = () => cambiaMese(1);
  barraMese.append(bPrev, lblM, bNext);

  const gridEu = creaEl('div', 'grid-2');
  const boxIn = creaEl('div', 'box-in');
  boxIn.append(creaEl('div', 'lbl', '↓ ENTRATE'), creaEl('div', 'val', fmt(entrateMese)));
  const boxOut = creaEl('div', 'box-out');
  boxOut.append(creaEl('div', 'lbl', '↑ USCITE'), creaEl('div', 'val', fmt(usciteMese)));
  gridEu.append(boxIn, boxOut);

  if (tab === 'riepilogo') {
    const perCat = {};
    movMese.filter(m => m.tipo === 'Uscita').forEach(m => {
      perCat[m.categoria] = (perCat[m.categoria] || 0) + Number(m.importo);
    });

    app.appendChild(barraMese);
    const btnStat = creaEl('button', 'btn-outline', '📈 Statistiche e Trend Annuale ' + annoCorrente);
    btnStat.style.marginBottom = '14px';
    btnStat.onclick = () => apriModalInfo('statistiche');
    app.appendChild(btnStat);
    app.appendChild(gridEu);

    const scadMese = state.programmi.filter(p => {
      const d = new Date(p.data);
      return !p.eseguito && d.getMonth() === meseCorrente && d.getFullYear() === annoCorrente;
    });
    if (scadMese.length) {
      const cardScad = creaEl('div', 'card');
      cardScad.appendChild(creaEl('strong', '', '📅 Scadenze Programmate (' + scadMese.length + ')'));
      scadMese.forEach(p => {
        const r = creaEl('div', 'legenda-row');
        r.style.marginTop = '6px';
        const info = creaEl('span', '', p.nome + ' (' + p.data + ') • ' + fmt(p.importo));
        info.style.cssText = 'flex:1;font-size:13px;';
        const bOk = creaEl('button', 'btn-3d', '✅');
        bOk.style.cssText = 'padding:5px 10px;font-size:12px;';
        bOk.onclick = () => confermaProgramma(p.id);
        r.append(info, bOk);
        cardScad.appendChild(r);
      });
      app.appendChild(cardScad);
    }

    const cardTorta = creaEl('div', 'card');
    const headT = creaEl('div');
    headT.style.cssText = 'display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:12px;';
    const subTot = creaEl('span', '', 'Totale: ' + fmt(usciteMese)); subTot.style.color = 'var(--sub)';
    headT.append(creaEl('span', '', 'SPESE PER CATEGORIA'), subTot);
    cardTorta.appendChild(headT);

    if (usciteMese <= 0) {
      const noSp = creaEl('span', '', 'Nessuna uscita in questo mese.');
      noSp.style.cssText = 'color:var(--sub);font-size:14px;';
      cardTorta.appendChild(noSp);
    } else {
      const wrap = creaEl('div', 'torta-wrap');
      const canvas = document.createElement('canvas');
      canvas.id = 'tortaCanvas'; canvas.width = 200; canvas.height = 175;
      const leg = creaEl('div'); leg.id = 'legenda'; leg.style.cssText = 'width:100%;margin-top:12px;';
      wrap.append(canvas, leg);
      cardTorta.appendChild(wrap);
    }
    app.appendChild(cardTorta);

    const titUlt = creaEl('div', '', 'ULTIMI MOVIMENTI');
    titUlt.style.cssText = 'font-size:13px;font-weight:700;margin:12px 0 8px;';
    app.appendChild(titUlt);

    const ultimi = movMese.slice().reverse().slice(0, 5);
    if (!ultimi.length) {
      const vuo = creaEl('span', '', 'Nessun movimento in questo mese.');
      vuo.style.cssText = 'color:var(--sub);font-size:14px;';
      app.appendChild(vuo);
    }
    ultimi.forEach(m => app.appendChild(creaMovEl(m)));
    if (usciteMese > 0) disegnaTorta3D(perCat, usciteMese);

  } else if (tab === 'movimenti') {
    app.appendChild(barraMese);
    app.appendChild(gridEu);

    const inSearch = creaEl('input');
    inSearch.placeholder = '🔍 Cerca categoria o nota...';
    inSearch.value = filtroRicerca;
    inSearch.oninput = (e) => { filtroRicerca = e.target.value; render(); };
    app.appendChild(inSearch);

    const tabsFiltro = creaEl('div', 'tipo-tabs');
    ['Tutti', 'Uscita', 'Entrata'].forEach(t => {
      const b = creaEl('button', 'tipo-btn' + (filtroTipoMov === t ? ' sel' : ''), t === 'Tutti' ? 'Tutti' : t + 'e');
      b.onclick = () => { filtroTipoMov = t; render(); };
      tabsFiltro.appendChild(b);
    });
    app.appendChild(tabsFiltro);

    const filtrati = movMese.filter(m => {
      const okTipo = filtroTipoMov === 'Tutti' || m.tipo === filtroTipoMov;
      const q = filtroRicerca.trim().toLowerCase();
      const okTesto = !q || (m.categoria || '').toLowerCase().includes(q) || (m.note || '').toLowerCase().includes(q);
      return okTipo && okTesto;
    });

    const titM = creaEl('div', '', 'Movimenti di ' + MESI[meseCorrente] + ' (' + filtrati.length + ')');
    titM.style.cssText = 'font-weight:700;margin:8px 0 10px;';
    app.appendChild(titM);

    if (!filtrati.length) {
      const vuo = creaEl('span', '', 'Nessun movimento trovato.');
      vuo.style.cssText = 'color:var(--sub);font-size:14px;';
      app.appendChild(vuo);
    } else {
      filtrati.slice().reverse().forEach(m => app.appendChild(creaMovEl(m)));
    }

  } else if (tab === 'budget') {
    app.appendChild(barraMese);
    const km = chiaveMese();
    const bMese = state.budgets[km] || {};

    const cardAdd = creaEl('div', 'card');
    cardAdd.appendChild(creaEl('strong', '', '🎯 Imposta Budget Mensile'));
    const selCat = creaEl('select'); selCat.id = 'bCat';
    state.categorie.forEach(c => {
      const o = creaEl('option', '', c.icona + ' ' + c.nome); o.value = c.nome; selCat.appendChild(o);
    });
    const inImp = creaEl('input'); inImp.id = 'bImp'; inImp.type = 'number'; inImp.placeholder = 'Limite mensile (€) es. 300';
    const bSave = creaEl('button', 'btn-3d', 'Salva Budget'); bSave.style.width = '100%';
    bSave.onclick = () => {
      const cat = selCat.value;
      const lim = parseFloat(inImp.value);
      if (!lim || lim <= 0) return alert('Inserisci un limite valido.');
      if (!state.budgets[km]) state.budgets[km] = {};
      state.budgets[km][cat] = lim;
      salvaState(); render();
    };
    cardAdd.append(selCat, inImp, bSave);
    app.appendChild(cardAdd);

    const voci = Object.entries(bMese);
    if (!voci.length) {
      const vuo = creaEl('div', 'card', 'Nessun budget impostato per ' + MESI[meseCorrente] + '.');
      vuo.style.color = 'var(--sub)';
      app.appendChild(vuo);
    } else {
      voci.forEach(([cat, lim]) => {
        const speso = movMese.filter(m => m.tipo === 'Uscita' && m.categoria === cat).reduce((a, b) => a + Number(b.importo), 0);
        const perc = Math.min(100, Math.round((speso / lim) * 100));
        const over = speso > lim;
        const ico = (state.categorie.find(c => c.nome === cat) || {}).icona || '📌';

        const cItem = creaEl('div', 'card');
        const top = creaEl('div'); top.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
        const bDel = creaEl('button', 'icon-btn', '🗑️'); bDel.style.fontSize = '14px';
        bDel.onclick = () => { delete state.budgets[km][cat]; salvaState(); render(); };
        top.append(creaEl('strong', '', ico + ' ' + cat), bDel);

        const info = creaEl('div', '', 'Speso: ' + fmt(speso) + ' / ' + fmt(lim) + (over ? ' (Sforato!)' : ' (Restano ' + fmt(lim - speso) + ')'));
        info.style.cssText = 'font-size:13px;margin:6px 0;color:' + (over ? 'var(--red)' : 'var(--sub)');

        const tr = creaEl('div', 'bar-track'); tr.style.height = '10px';
        const fl = creaEl('div', over ? 'bar-fill-out' : 'bar-fill-in');
        fl.style.width = perc + '%';
        if (!over && perc >= 80) fl.style.background = '#FFB300';
        tr.appendChild(fl);

        cItem.append(top, info, tr);
        app.appendChild(cItem);
      });
    }
  }
  else if (tab === 'conti') {
    const patTot = Object.values(saldi).reduce((a, b) => a + b, 0);
    const cPat = creaEl('div', 'card');
    cPat.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
    const lPat = creaEl('div');
    const subP = creaEl('div', '', 'Tutti i mesi e conti'); subP.style.cssText = 'font-size:12px;color:var(--sub);';
    lPat.append(creaEl('strong', '', '💰 Patrimonio Complessivo'), subP);
    const vPat = creaEl('strong', '', fmt(patTot)); vPat.style.fontSize = '18px';
    cPat.append(lPat, vPat);
    app.appendChild(cPat);

    state.conti.forEach(c => {
      const cardC = creaEl('div', 'card');
      cardC.style.cssText = 'display:flex;justify-content:space-between;align-items:center;';
      const leftC = creaEl('div');
      const subC = creaEl('div', '', 'Saldo conto'); subC.style.cssText = 'font-size:12px;color:var(--sub);';
      leftC.append(creaEl('strong', '', '🏦 ' + c.nome), subC);
      const valC = creaEl('strong', '', fmt(saldi[c.id] || 0)); valC.style.fontSize = '18px';
      cardC.append(leftC, valC);
      app.appendChild(cardC);
    });

    const addBox = creaEl('div', 'card');
    addBox.appendChild(creaEl('strong', '', '+ Aggiungi Conto'));
    const inNome = creaEl('input'); inNome.id = 'nuovoContoNome'; inNome.placeholder = 'Nome conto (es. Postepay)';
    const inSaldo = creaEl('input'); inSaldo.id = 'nuovoContoSaldo'; inSaldo.type = 'number'; inSaldo.placeholder = 'Saldo iniziale (€)';
    const btn = creaEl('button', 'btn-3d', 'Aggiungi Conto'); btn.style.width = '100%'; btn.onclick = aggiungiConto;
    addBox.append(inNome, inSaldo, btn);
    app.appendChild(addBox);

  } else if (tab === 'altro') {
    const licBox = creaEl('div', 'card');
    if (state.pro) {
      const subPro = creaEl('div', '', 'Tutte le funzioni sbloccate senza limiti.');
      subPro.style.cssText = 'font-size:13px;color:var(--sub);margin-top:4px;';
      licBox.append(creaEl('strong', '', '✅ Versione Completa Attiva'), subPro);
    } else {
      const subFr = creaEl('p', '', 'Inserisci il codice di attivazione per sbloccare l\'app senza limiti.');
      subFr.style.cssText = 'font-size:13px;color:var(--sub);';
      const inCod = creaEl('input'); inCod.id = 'codiceInput'; inCod.placeholder = 'Inserisci codice di sblocco';
      const btnCod = creaEl('button', 'btn-3d', '🔓 Sblocca Versione Completa');
      btnCod.style.width = '100%'; btnCod.onclick = () => sbloccaConCodice('codiceInput');
      licBox.append(creaEl('strong', '', '🔒 Licenza Prova (' + giorniRimasti() + ' gg / ' + Math.max(0, MAX_MOV_FREE - state.movimenti.length) + ' mov. rimasti)'), subFr, inCod, btnCod);
    }

    // Pagamenti Programmati
    const progBox = creaEl('div', 'card');
    progBox.appendChild(creaEl('strong', '', '📅 Pagamenti Programmati'));
    const pNome = creaEl('input'); pNome.placeholder = 'Descrizione (es. Affitto, Bolletta)';
    const pImp = creaEl('input'); pImp.type = 'number'; pImp.placeholder = 'Importo (€)';
    const pTipo = creaEl('select');
    ['Uscita', 'Entrata'].forEach(t => { const o = creaEl('option', '', t); o.value = t; pTipo.appendChild(o); });
    const pCat = creaEl('select');
    state.categorie.forEach(c => { const o = creaEl('option', '', c.icona + ' ' + c.nome); o.value = c.nome; pCat.appendChild(o); });
    const pConto = creaEl('select');
    state.conti.forEach(c => { const o = creaEl('option', '', '🏦 ' + c.nome); o.value = c.id; pConto.appendChild(o); });
    const pData = creaEl('input'); pData.type = 'date'; pData.value = new Date().toISOString().split('T')[0];
    const bAddP = creaEl('button', 'btn-3d', '+ Aggiungi Scadenza'); bAddP.style.width = '100%';
    bAddP.onclick = () => {
      const imp = parseFloat(pImp.value);
      if (!pNome.value.trim() || !imp || imp <= 0) return alert('Inserisci descrizione e importo.');
      state.programmi.push({
        id: 'p' + Date.now(), nome: pNome.value.trim(), importo: imp,
        tipo: pTipo.value, categoria: pCat.value, contoDa: pConto.value, data: pData.value, eseguito: false
      });
      salvaState(); render();
    };
    progBox.append(pNome, pImp, pTipo, pCat, pConto, pData, bAddP);

    state.programmi.filter(p => !p.eseguito).forEach(p => {
      const r = creaEl('div', 'legenda-row'); r.style.marginTop = '8px';
      const lbl = creaEl('span', '', p.nome + ' • ' + p.data + ' • ' + fmt(p.importo)); lbl.style.cssText = 'flex:1;font-size:13px;';
      const bOk = creaEl('button', 'icon-btn', '✅'); bOk.onclick = () => confermaProgramma(p.id);
      const bDel = creaEl('button', 'icon-btn', '🗑️'); bDel.onclick = () => { state.programmi = state.programmi.filter(x => x.id !== p.id); salvaState(); render(); };
      r.append(lbl, bOk, bDel);
      progBox.appendChild(r);
    });

    const expBox = creaEl('div', 'card');
    const pExp = creaEl('p', '', 'Scarica i dati in Excel (CSV) oppure genera un report PDF stampabile del mese.');
    pExp.style.cssText = 'font-size:13px;color:var(--sub);';
    const rowExp = creaEl('div'); rowExp.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';
    const bCsv = creaEl('button', 'btn-3d', '📥 CSV Excel'); bCsv.onclick = esportaCSV;
    const bPdf = creaEl('button', 'btn-outline', '🖨️ Report PDF'); bPdf.onclick = stampaReportPDF;
    rowExp.append(bCsv, bPdf);
    expBox.append(creaEl('strong', '', '📤 Esportazione & Report'), pExp, rowExp);

    const bkpBox = creaEl('div', 'card');
    const pBkp = creaEl('p', '', 'Salva una copia completa su iCloud Drive / File o ripristina un backup precedente.');
    pBkp.style.cssText = 'font-size:13px;color:var(--sub);';
    const rowBkp = creaEl('div'); rowBkp.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;';
    const bSave = creaEl('button', 'btn-3d', '⬇️ Salva JSON'); bSave.onclick = esportaBackupJSON;
    const bLoad = creaEl('button', 'btn-outline', '⬆️ Ripristina'); bLoad.onclick = () => document.getElementById('fileRipristino').click();
    rowBkp.append(bSave, bLoad);
    bkpBox.append(creaEl('strong', '', '💾 Backup e Ripristino Dati (JSON)'), pBkp, rowBkp);

    const catBox = creaEl('div', 'card');
    catBox.appendChild(creaEl('strong', '', '+ Nuova Voce / Categoria'));
    const inIco = creaEl('input'); inIco.id = 'nuovaCatIcona'; inIco.placeholder = 'Emoji (es. ✈️, 🐶, 🏋️)';
    const inCat = creaEl('input'); inCat.id = 'nuovaCatNome'; inCat.placeholder = 'Nome nuova voce';
    const btnCat = creaEl('button', 'btn-3d', 'Aggiungi Voce'); btnCat.style.width = '100%'; btnCat.onclick = aggiungiCat;
    catBox.append(inIco, inCat, btnCat);

    const listaCat = creaEl('div', 'card');
    listaCat.appendChild(creaEl('strong', '', 'Voci Attive'));
    state.categorie.forEach((c, idx) => {
      const r = creaEl('div', 'legenda-row');
      const sp = creaEl('span', '', c.icona + ' ' + c.nome); sp.style.flex = '1';
      const del = creaEl('button', 'icon-btn', '🗑️'); del.style.fontSize = '14px'; del.onclick = () => eliminaCat(idx);
      r.append(sp, del);
      listaCat.appendChild(r);
    });

    app.append(licBox, progBox, expBox, bkpBox, catBox, listaCat);
  }
}

function confermaProgramma(id) {
  if (!puoInserire()) { sbloccaConCodice(); return; }
  const p = state.programmi.find(x => x.id === id);
  if (!p) return;
  state.movimenti.push({
    id: 'm' + Date.now(), tipo: p.tipo, importo: p.importo,
    categoria: p.categoria, contoDa: p.contoDa, contoA: '',
    note: p.nome + ' (Programmato)', data: p.data
  });
  p.eseguito = true;
  salvaState(); render();
  alert('✅ Movimento "' + p.nome + '" registrato!');
}
function creaMovEl(m) {
  const catObj = state.categorie.find(c => c.nome === m.categoria);
  const ico = m.tipo === 'Giroconto' ? '🔄' : (catObj ? catObj.icona : '📌');
  const col = m.tipo === 'Entrata' ? 'var(--green)' : (m.tipo === 'Uscita' ? 'var(--red)' : 'var(--primary)');
  const seg = m.tipo === 'Entrata' ? '+' : (m.tipo === 'Uscita' ? '-' : '');
  const contoObj = state.conti.find(c => c.id === m.contoDa);
  const nomeConto = contoObj ? contoObj.nome : '';

  const row = creaEl('div', 'mov-item');
  const left = creaEl('div'); left.style.cssText = 'flex:1;min-width:0;padding-right:8px;';
  const sub = creaEl('div', '', (m.note ? m.note + ' • ' : '') + m.data + (nomeConto ? ' • ' + nomeConto : ''));
  sub.style.cssText = 'font-size:12px;color:var(--sub);';
  left.append(creaEl('strong', '', ico + ' ' + (m.tipo === 'Giroconto' ? 'Giroconto' : m.categoria)), sub);

  const right = creaEl('div'); right.style.cssText = 'display:flex;align-items:center;gap:4px;flex-shrink:0;';
  const val = creaEl('strong', '', seg + fmt(Number(m.importo)));
  val.style.cssText = 'color:' + col + ';margin-right:4px;white-space:nowrap;';
  const bEdit = creaEl('button', 'icon-btn', '✏️'); bEdit.style.cssText = 'font-size:14px;padding:4px;'; bEdit.onclick = () => apriModal(m.id);
  const bDel = creaEl('button', 'icon-btn', '🗑️'); bDel.style.cssText = 'font-size:14px;padding:4px;'; bDel.onclick = () => eliminaMov(m.id);
  right.append(val, bEdit, bDel);

  row.append(left, right);
  return row;
}

function scurisciHex(hex, fattore) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.round(((n >> 16) & 255) * fattore);
  const g = Math.round(((n >> 8) & 255) * fattore);
  const b = Math.round((n & 255) * fattore);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function disegnaTorta3D(perCat, totale) {
  const canvas = document.getElementById('tortaCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const entries = Object.entries(perCat).sort((a, b) => b[1] - a[1]);
  const cx = 100, rx = 86, ry = 58, spessore = 20;

  for (let y = spessore; y >= 1; y--) {
    let start = -Math.PI / 2;
    entries.forEach(([cat, val], i) => {
      const sweep = (val / totale) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, 72 + y);
      ctx.ellipse(cx, 72 + y, rx, ry, 0, start, start + sweep);
      ctx.closePath(); ctx.fillStyle = scurisciHex(PALETTE[i % PALETTE.length], 0.62); ctx.fill();
      start += sweep;
    });
  }

  let startTop = -Math.PI / 2;
  entries.forEach(([cat, val], i) => {
    const sweep = (val / totale) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx, 72);
    ctx.ellipse(cx, 72, rx, ry, 0, startTop, startTop + sweep);
    ctx.closePath(); ctx.fillStyle = PALETTE[i % PALETTE.length]; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.stroke();
    startTop += sweep;
  });

  const leg = document.getElementById('legenda');
  entries.forEach(([cat, val], i) => {
    const perc = Math.round((val / totale) * 100);
    const ico = (state.categorie.find(c => c.nome === cat) || {}).icona || '📌';
    const r = creaEl('div', 'legenda-row');
    const dot = creaEl('span', 'dot'); dot.style.background = PALETTE[i % PALETTE.length];
    const lbl = creaEl('span', '', ico + ' ' + cat); lbl.style.flex = '1';
    const prc = creaEl('span', '', perc + '%'); prc.style.cssText = 'color:var(--sub);margin-right:10px;';
    r.append(dot, lbl, prc, creaEl('strong', '', fmt(val)));
    leg.appendChild(r);
  });
}

function apriModalInfo(tipo) {
  const titolo = document.getElementById('modalInfoTitolo');
  const body = document.getElementById('modalInfoBody');
  body.innerHTML = '';

  if (tipo === 'guida') {
    titolo.textContent = '📘 Guida Rapida 2.0';
    const box = creaEl('div'); box.style.cssText = 'font-size:13px;line-height:1.5;display:flex;flex-direction:column;gap:10px;';
    const voci = [
      '🗓️ Saldo Mensile (< >): Il saldo in alto e le schede Riepilogo e Movimenti mostrano i dati del mese selezionato.',
      '📈 Statistiche e Trend Annuale: Confronta entrate, uscite e bilancio dei 12 mesi dell\'anno e le categorie principali.',
      '🎯 Budget Mensile: Imposta limiti di spesa per categoria e controlla le barre di avanzamento.',
      '📅 Pagamenti Programmati: Pianifica scadenze future e confermale con un clic.',
      '➕ Nuovo (+): Registra Uscite, Entrate o Giroconti tra conti.',
      '💾 Backup & Esportazione: In Altro puoi salvare il backup JSON su iCloud Drive, esportare in CSV o stampare in PDF.',
      '🔒 Privacy 100% Offline: Tutti i dati restano salvati solo sul tuo dispositivo.'
    ];
    voci.forEach(v => box.appendChild(creaEl('div', '', v)));
    body.appendChild(box);
  } else if (tipo === 'statistiche') {
    titolo.textContent = '📈 Statistiche e Trend ' + annoCorrente;
    const movAnno = state.movimenti.filter(m => new Date(m.data).getFullYear() === annoCorrente);
    const entAnno = movAnno.filter(m => m.tipo === 'Entrata').reduce((a, b) => a + Number(b.importo), 0);
    const uscAnno = movAnno.filter(m => m.tipo === 'Uscita').reduce((a, b) => a + Number(b.importo), 0);
    const salAnno = entAnno - uscAnno;

    const cardRiep = creaEl('div', 'card'); cardRiep.style.padding = '12px';
    const r1 = creaEl('div'); r1.style.cssText = 'display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;';
    const vE = creaEl('strong', '', '+' + fmt(entAnno)); vE.style.color = 'var(--green)';
    r1.append(creaEl('span', '', 'Entrate ' + annoCorrente + ':'), vE);

    const r2 = creaEl('div'); r2.style.cssText = 'display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;';
    const vU = creaEl('strong', '', '-' + fmt(uscAnno)); vU.style.color = 'var(--red)';
    r2.append(creaEl('span', '', 'Uscite ' + annoCorrente + ':'), vU);

    const r3 = creaEl('div'); r3.style.cssText = 'border-top:1px solid var(--border);padding-top:6px;display:flex;justify-content:space-between;font-size:14px;';
    const vS = creaEl('strong', '', (salAnno > 0 ? '+' : '') + fmt(salAnno));
    vS.style.color = salAnno >= 0 ? 'var(--green)' : 'var(--red)';
    r3.append(creaEl('strong', '', 'Bilancio Annuale:'), vS);

    cardRiep.append(r1, r2, r3);
    body.appendChild(cardRiep);

    const datiMesi = MESI_BREVE.map((nome, idx) => {
      const lm = movAnno.filter(m => new Date(m.data).getMonth() === idx);
      const e = lm.filter(m => m.tipo === 'Entrata').reduce((a, b) => a + Number(b.importo), 0);
      const u = lm.filter(m => m.tipo === 'Uscita').reduce((a, b) => a + Number(b.importo), 0);
      return { nome, e, u, s: e - u };
    });
    const maxV = Math.max(1, ...datiMesi.map(d => Math.max(d.e, d.u)));

    datiMesi.forEach(d => {
      const item = creaEl('div'); item.style.marginBottom = '8px';
      const top = creaEl('div'); top.style.cssText = 'display:flex;justify-content:space-between;font-size:12px;';
      const valM = creaEl('span', '', (d.s > 0 ? '+' : '') + fmt(d.s));
      valM.style.cssText = 'font-weight:700;color:' + (d.e === 0 && d.u === 0 ? 'var(--sub)' : (d.s >= 0 ? 'var(--green)' : 'var(--red)'));
      top.append(creaEl('strong', '', d.nome), valM);
      item.appendChild(top);
      if (d.e > 0) {
        const tr = creaEl('div', 'bar-track');
        const fl = creaEl('div', 'bar-fill-in'); fl.style.width = Math.max(4, Math.round((d.e / maxV) * 100)) + '%';
        tr.appendChild(fl); item.appendChild(tr);
      }
      if (d.u > 0) {
        const tr = creaEl('div', 'bar-track');
        const fl = creaEl('div', 'bar-fill-out'); fl.style.width = Math.max(4, Math.round((d.u / maxV) * 100)) + '%';
        tr.appendChild(fl); item.appendChild(tr);
      }
      body.appendChild(item);
    });
  }
  document.getElementById('modalInfo').classList.add('open');
}
function chiudiModalInfo() { document.getElementById('modalInfo').classList.remove('open'); }
function esportaBackupJSON() {
  const payload = { app: 'LeMieSpese', versione: '2.0', dataEsportazione: new Date().toISOString(), dati: state };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'LeMieSpese_Backup_' + new Date().toISOString().split('T')[0] + '.json';
  a.click();
}

function gestisciFileBackup(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      const dati = parsed.dati || parsed;
      if (!Array.isArray(dati.conti) || !Array.isArray(dati.movimenti) || !Array.isArray(dati.categorie)) {
        alert('❌ File di backup non valido.'); return;
      }
      if (confirm('Ripristinare questo backup?\n• Conti: ' + dati.conti.length + '\n• Categorie: ' + dati.categorie.length + '\n• Movimenti: ' + dati.movimenti.length + '\n\nI dati attuali verranno sostituiti.')) {
        state = {
          ...state,
          conti: dati.conti,
          categorie: dati.categorie,
          movimenti: dati.movimenti,
          budgets: dati.budgets || {},
          programmi: dati.programmi || []
        };
        salvaState(); render();
        alert('✅ Ripristino completato!');
      }
    } catch (_) { alert('❌ Errore nella lettura del file JSON.'); }
    event.target.value = '';
  };
  reader.readAsText(file);
}

function esportaCSV() {
  if (!state.pro) { sbloccaConCodice(); return; }
  const righe = [
    'Data;Tipo;Categoria;Conto;Importo;Note',
    ...state.movimenti.map(m => {
      const conto = (state.conti.find(c => c.id === m.contoDa) || {}).nome || '';
      const notaPulita = (m.note || '').replace(/;/g, ',').replace(/\n/g, ' ');
      return m.data + ';' + m.tipo + ';' + m.categoria + ';' + conto + ';' + String(m.importo).replace('.', ',') + ';' + notaPulita;
    })
  ];
  const blob = new Blob(['\uFEFF' + righe.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'LeMieSpese_' + MESI[meseCorrente] + '_' + annoCorrente + '.csv';
  a.click();
}

function stampaReportPDF() {
  if (!state.pro) { sbloccaConCodice(); return; }
  const movMese = state.movimenti.filter(m => {
    const d = new Date(m.data);
    return d.getMonth() === meseCorrente && d.getFullYear() === annoCorrente;
  });
  const ent = movMese.filter(m => m.tipo === 'Entrata').reduce((a, b) => a + Number(b.importo), 0);
  const usc = movMese.filter(m => m.tipo === 'Uscita').reduce((a, b) => a + Number(b.importo), 0);

  const w = window.open('', '_blank');
  if (!w) { alert('Consenti i popup nel browser per generare il Report PDF.'); return; }
  const doc = w.document;
  doc.title = 'Report ' + MESI[meseCorrente] + ' ' + annoCorrente;
  doc.body.style.fontFamily = '-apple-system, sans-serif';
  doc.body.style.padding = '24px';

  const h1 = doc.createElement('h1'); h1.textContent = 'Le Mie Spese — ' + MESI[meseCorrente] + ' ' + annoCorrente;
  h1.style.color = '#1565C0';
  const sum = doc.createElement('p');
  sum.textContent = 'Entrate: ' + fmt(ent) + '   |   Uscite: ' + fmt(usc) + '   |   Bilancio: ' + fmt(ent - usc);
  sum.style.fontWeight = 'bold';
  doc.body.append(h1, sum);

  const tbl = doc.createElement('table');
  tbl.style.cssText = 'width:100%;border-collapse:collapse;font-size:13px;';
  const thead = tbl.createTHead().insertRow();
  ['Data', 'Tipo', 'Categoria', 'Note', 'Importo'].forEach(h => {
    const th = doc.createElement('th'); th.textContent = h;
    th.style.cssText = 'text-align:left;padding:8px;background:#1565C0;color:#fff;';
    thead.appendChild(th);
  });
  const tbody = tbl.createTBody();
  movMese.forEach(m => {
    const tr = tbody.insertRow();
    [m.data, m.tipo, m.categoria, m.note || '-', (m.tipo === 'Uscita' ? '-' : '+') + fmt(m.importo)].forEach(val => {
      const td = tr.insertCell(); td.textContent = val; td.style.cssText = 'padding:8px;border-bottom:1px solid #DDD;';
    });
  });
  doc.body.appendChild(tbl);
  setTimeout(() => w.print(), 300);
}

function apriModal(editId) {
  idModifica = editId || null;
  if (!idModifica && !puoInserire()) { sbloccaConCodice(); return; }
  aggiornaSelectCategorie();
  const sel = document.getElementById('cat');
  sel.onchange = () => { if (sel.value === '__NUOVA__') { sel.value = state.categorie[0].nome; creaCategoriaRapida(); } };

  const selDa = document.getElementById('contoDa');
  const selA = document.getElementById('contoA');
  selDa.innerHTML = ''; selA.innerHTML = '';
  state.conti.forEach(c => {
    const o1 = creaEl('option', '', '🏦 ' + c.nome); o1.value = c.id; selDa.appendChild(o1);
    const o2 = creaEl('option', '', '🏦 ' + c.nome); o2.value = c.id; selA.appendChild(o2);
  });

  const titolo = document.querySelector('#modal strong');
  if (idModifica) {
    const m = state.movimenti.find(x => x.id === idModifica);
    if (titolo) titolo.textContent = 'Modifica Movimento';
    setTipo(m.tipo);
    document.getElementById('imp').value = m.importo;
    if (m.tipo !== 'Giroconto') document.getElementById('cat').value = m.categoria;
    selDa.value = m.contoDa;
    if (m.contoA) selA.value = m.contoA;
    document.getElementById('note').value = m.note || '';
    document.getElementById('dataMov').value = m.data;
  } else {
    if (titolo) titolo.textContent = 'Nuovo Movimento';
    setTipo('Uscita');
    document.getElementById('imp').value = '';
    document.getElementById('note').value = '';
    document.getElementById('dataMov').value = new Date().toISOString().split('T')[0];
  }
  document.getElementById('modal').classList.add('open');
}

function chiudiModal() { idModifica = null; document.getElementById('modal').classList.remove('open'); }
function setTipo(t) {
  tipoSelezionato = t;
  ['tUscita','tEntrata','tGiro'].forEach(id => document.getElementById(id).classList.remove('sel'));
  if (t === 'Uscita') document.getElementById('tUscita').classList.add('sel');
  if (t === 'Entrata') document.getElementById('tEntrata').classList.add('sel');
  if (t === 'Giroconto') document.getElementById('tGiro').classList.add('sel');
  document.getElementById('cat').style.display = t === 'Giroconto' ? 'none' : 'block';
  document.getElementById('contoA').style.display = t === 'Giroconto' ? 'block' : 'none';
}

function salvaMovimento() {
  const imp = parseFloat(document.getElementById('imp').value);
  if (!imp || imp <= 0) return alert('Inserisci un importo valido');
  const dati = {
    id: idModifica || ('m' + Date.now()),
    tipo: tipoSelezionato,
    importo: imp,
    categoria: document.getElementById('cat').value,
    contoDa: document.getElementById('contoDa').value,
    contoA: document.getElementById('contoA').value,
    note: document.getElementById('note').value,
    data: document.getElementById('dataMov').value
  };
  if (idModifica) {
    const idx = state.movimenti.findIndex(x => x.id === idModifica);
    if (idx >= 0) state.movimenti[idx] = dati;
  } else {
    state.movimenti.push(dati);
  }
  salvaState(); chiudiModal(); render();
}

function eliminaMov(id) {
  if (!confirm('Eliminare questo movimento?')) return;
  state.movimenti = state.movimenti.filter(m => m.id !== id);
  salvaState(); render();
}
function aggiungiConto() {
  if (!puoInserire()) { sbloccaConCodice(); return; }
  const nome = document.getElementById('nuovoContoNome').value.trim();
  const saldo = parseFloat(document.getElementById('nuovoContoSaldo').value) || 0;
  if (!nome) return;
  state.conti.push({ id: 'c' + Date.now(), nome, saldoIniziale: saldo });
  salvaState(); render();
}
function aggiungiCat() {
  const icona = document.getElementById('nuovaCatIcona').value.trim() || '📌';
  const nome = document.getElementById('nuovaCatNome').value.trim();
  if (!nome) return;
  state.categorie.push({ nome, icona });
  salvaState(); render();
}
function eliminaCat(idx) {
  if (state.categorie.length <= 1) return alert('Deve restare almeno una voce.');
  if (!confirm('Eliminare questa voce?')) return;
  state.categorie.splice(idx, 1);
  salvaState(); render();
}

render();


