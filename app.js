const CODICE_PRO = 'SPESE1966';
const GIORNI_PROVA = 14;
const MAX_MOV_FREE = 10;

const PALETTE = ['#1E88E5','#FF7043','#8E24AA','#E53935','#00ACC1','#FFB300','#D81B60','#43A047','#5E35B1'];
const MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];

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
  dark: false,
  primoAvvio: Date.now(),
  pro: false
};
if (!state.primoAvvio) { state.primoAvvio = Date.now(); localStorage.setItem('lemiespese_pwa', JSON.stringify(state)); }

let tab = 'riepilogo';
let meseCorrente = new Date().getMonth();
let annoCorrente = new Date().getFullYear();
let tipoSelezionato = 'Uscita';
let idModifica = null;

if (state.dark) document.body.classList.add('dark');
document.getElementById('btnTema').textContent = state.dark ? '☀️' : '🌙';

function salvaState() { localStorage.setItem('lemiespese_pwa', JSON.stringify(state)); }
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
function fmt(n) { return n.toFixed(2).replace('.', ',') + ' €'; }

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
function creaEl(tag, cls, html) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (html !== undefined) el.innerHTML = html;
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
  sel.innerHTML = state.categorie.map(c => `<option value="${c.nome}">${c.icona} ${c.nome}</option>`).join('') +
    `<option value="__NUOVA__">➕ Crea nuova voce...</option>`;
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

  if (tab === 'riepilogo') {
    const perCat = {};
    movMese.filter(m => m.tipo === 'Uscita').forEach(m => {
      perCat[m.categoria] = (perCat[m.categoria] || 0) + Number(m.importo);
    });

    app.appendChild(creaEl('div', 'card mese-bar',
      `<button class="icon-btn" onclick="cambiaMese(-1)">◀</button>
       <span>${MESI[meseCorrente]} ${annoCorrente}</span>
       <button class="icon-btn" onclick="cambiaMese(1)">▶</button>`
    ));
    app.appendChild(creaEl('div', 'grid-2',
      `<div class="box-in"><div class="lbl">↓ ENTRATE</div><div class="val">${fmt(entrateMese)}</div></div>
       <div class="box-out"><div class="lbl">↑ USCITE</div><div class="val">${fmt(usciteMese)}</div></div>`
    ));

    const cardTorta = creaEl('div', 'card',
      `<div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:12px;">
         <span>SPESE PER CATEGORIA</span><span style="color:var(--sub)">Totale: ${fmt(usciteMese)}</span>
       </div>`
    );
    if (usciteMese <= 0) {
      cardTorta.appendChild(creaEl('div', '', '<span style="color:var(--sub);font-size:14px;">Nessuna uscita in questo mese.</span>'));
    } else {
      const wrap = creaEl('div', 'torta-wrap');
      const canvas = document.createElement('canvas');
      canvas.id = 'tortaCanvas'; canvas.width = 200; canvas.height = 175;
      const leg = creaEl('div', ''); leg.id = 'legenda'; leg.style.width = '100%'; leg.style.marginTop = '12px';
      wrap.appendChild(canvas); wrap.appendChild(leg);
      cardTorta.appendChild(wrap);
    }
    app.appendChild(cardTorta);

    app.appendChild(creaEl('div', '', '<div style="font-size:13px;font-weight:700;margin:12px 0 8px;">ULTIMI MOVIMENTI</div>'));
    const ultimi = movMese.slice().reverse().slice(0, 5);
    if (!ultimi.length) app.appendChild(creaEl('div', '', '<span style="color:var(--sub);font-size:14px;">Nessun movimento in questo mese.</span>'));
    ultimi.forEach(m => app.appendChild(creaMovEl(m)));
    if (usciteMese > 0) disegnaTorta3D(perCat, usciteMese);

  } else if (tab === 'movimenti') {
    app.appendChild(creaEl('div', 'card mese-bar',
      `<button class="icon-btn" onclick="cambiaMese(-1)">◀</button>
       <span>${MESI[meseCorrente]} ${annoCorrente}</span>
       <button class="icon-btn" onclick="cambiaMese(1)">▶</button>`
    ));
    app.appendChild(creaEl('div', 'grid-2',
      `<div class="box-in"><div class="lbl">↓ ENTRATE MESE</div><div class="val">${fmt(entrateMese)}</div></div>
       <div class="box-out"><div class="lbl">↑ USCITE MESE</div><div class="val">${fmt(usciteMese)}</div></div>`
    ));
    app.appendChild(creaEl('div', '', `<div style="font-weight:700;margin-bottom:10px;">Movimenti di ${MESI[meseCorrente]} (${movMese.length})</div>`));
    if (!movMese.length) {
      app.appendChild(creaEl('div', '', '<span style="color:var(--sub);font-size:14px;">Nessun movimento in questo mese.</span>'));
    } else {
      movMese.slice().reverse().forEach(m => app.appendChild(creaMovEl(m)));
    }

  } else if (tab === 'conti') {
    const patTot = Object.values(saldi).reduce((a, b) => a + b, 0);
    app.appendChild(creaEl('div', 'card',
      `<div style="display:flex;justify-content:space-between;align-items:center;">
         <div><strong>💰 Patrimonio Complessivo</strong><div style="font-size:12px;color:var(--sub);">Tutti i mesi e conti</div></div>
         <strong style="font-size:18px;">${fmt(patTot)}</strong>
       </div>`
    ));
    state.conti.forEach(c => {
      app.appendChild(creaEl('div', 'card',
        `<div style="display:flex;justify-content:space-between;align-items:center;">
           <div><strong>🏦 ${c.nome}</strong><div style="font-size:12px;color:var(--sub);">Saldo conto</div></div>
           <strong style="font-size:18px;">${fmt(saldi[c.id] || 0)}</strong>
         </div>`
      ));
    });
    const addBox = creaEl('div', 'card', '<strong>+ Aggiungi Conto</strong>');
    const inNome = creaEl('input'); inNome.id = 'nuovoContoNome'; inNome.placeholder = 'Nome conto (es. Postepay)';
    const inSaldo = creaEl('input'); inSaldo.id = 'nuovoContoSaldo'; inSaldo.type = 'number'; inSaldo.placeholder = 'Saldo iniziale (€)';
    const btn = creaEl('button', 'btn-3d', 'Aggiungi Conto'); btn.style.width = '100%'; btn.onclick = aggiungiConto;
    addBox.append(inNome, inSaldo, btn);
    app.appendChild(addBox);

  } else if (tab === 'altro') {
    const licBox = creaEl('div', 'card', state.pro
      ? `<strong>✅ Versione Completa Attiva</strong><div style="font-size:13px;color:var(--sub);margin-top:4px;">Tutte le funzioni sbloccate senza limiti.</div>`
      : `<strong>🔒 Licenza Prova (${giorniRimasti()} gg / ${Math.max(0, MAX_MOV_FREE - state.movimenti.length)} mov. rimasti)</strong>
         <p style="font-size:13px;color:var(--sub);">Inserisci il codice di attivazione per sbloccare l'app senza limiti.</p>`
    );
    if (!state.pro) {
      const inCod = creaEl('input'); inCod.id = 'codiceInput'; inCod.placeholder = 'Inserisci codice di sblocco';
      const btnCod = creaEl('button', 'btn-3d', '🔓 Sblocca Versione Completa');
      btnCod.style.width = '100%'; btnCod.onclick = () => sbloccaConCodice('codiceInput');
      licBox.append(inCod, btnCod);
    }

    const catBox = creaEl('div', 'card', '<strong>+ Nuova Voce / Categoria</strong>');
    const inIco = creaEl('input'); inIco.id = 'nuovaCatIcona'; inIco.placeholder = 'Emoji (es. ✈️, 🐶, 🏋️)';
    const inCat = creaEl('input'); inCat.id = 'nuovaCatNome'; inCat.placeholder = 'Nome nuova voce';
    const btnCat = creaEl('button', 'btn-3d', 'Aggiungi Voce'); btnCat.style.width = '100%'; btnCat.onclick = aggiungiCat;
    catBox.append(inIco, inCat, btnCat);

    const listaCat = creaEl('div', 'card', '<strong>Voci Attive</strong><div style="margin-top:8px;"></div>');
    state.categorie.forEach((c, idx) => {
      listaCat.appendChild(creaEl('div', 'legenda-row',
        `<span style="flex:1;">${c.icona} ${c.nome}</span>
         <button class="icon-btn" style="font-size:14px;" onclick="eliminaCat(${idx})">🗑️</button>`
      ));
    });

    const expBox = creaEl('div', 'card',
      `<strong>Esporta Dati</strong>
       <p style="font-size:13px;color:var(--sub);">Scarica i movimenti in formato CSV per Excel.</p>
       <button class="btn-3d" style="width:100%;" onclick="esportaCSV()">📥 Esporta CSV</button>`
    );
    app.append(licBox, catBox, listaCat, expBox);
  }
}

function creaMovEl(m) {
  const catObj = state.categorie.find(c => c.nome === m.categoria);
  const ico = m.tipo === 'Giroconto' ? '🔄' : (catObj ? catObj.icona : '📌');
  const col = m.tipo === 'Entrata' ? 'var(--green)' : (m.tipo === 'Uscita' ? 'var(--red)' : 'var(--primary)');
  const seg = m.tipo === 'Entrata' ? '+' : (m.tipo === 'Uscita' ? '-' : '');
  return creaEl('div', 'mov-item',
    `<div style="flex:1;min-width:0;padding-right:8px;"><strong>${ico} ${m.tipo === 'Giroconto' ? 'Giroconto' : m.categoria}</strong>
     <div style="font-size:12px;color:var(--sub);">${m.note || ''} • ${m.data}</div></div>
     <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
       <strong style="color:${col};margin-right:4px;white-space:nowrap;">${seg}${fmt(Number(m.importo))}</strong>
       <button class="icon-btn" style="font-size:14px;padding:4px;" onclick="apriModal('${m.id}')">✏️</button>
       <button class="icon-btn" style="font-size:14px;padding:4px;" onclick="eliminaMov('${m.id}')">🗑️</button>
     </div>`
  );
}

function scurisciHex(hex, fattore) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.round(((n >> 16) & 255) * fattore);
  const g = Math.round(((n >> 8) & 255) * fattore);
  const b = Math.round((n & 255) * fattore);
  return `rgb(${r},${g},${b})`;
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
      ctx.beginPath();
      ctx.moveTo(cx, 72 + y);
      ctx.ellipse(cx, 72 + y, rx, ry, 0, start, start + sweep);
      ctx.closePath();
      ctx.fillStyle = scurisciHex(PALETTE[i % PALETTE.length], 0.62);
      ctx.fill();
      start += sweep;
    });
  }

  let startTop = -Math.PI / 2;
  entries.forEach(([cat, val], i) => {
    const sweep = (val / totale) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, 72);
    ctx.ellipse(cx, 72, rx, ry, 0, startTop, startTop + sweep);
    ctx.closePath();
    ctx.fillStyle = PALETTE[i % PALETTE.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    startTop += sweep;
  });

  const leg = document.getElementById('legenda');
  entries.forEach(([cat, val], i) => {
    const perc = Math.round((val / totale) * 100);
    const ico = (state.categorie.find(c => c.nome === cat) || {}).icona || '📌';
    leg.appendChild(creaEl('div', 'legenda-row',
      `<span class="dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
       <span style="flex:1;">${ico} ${cat}</span>
       <span style="color:var(--sub);margin-right:10px;">${perc}%</span>
       <strong>${fmt(val)}</strong>`
    ));
  });
}

function apriModal(editId) {
  idModifica = editId || null;
  if (!idModifica && !puoInserire()) { sbloccaConCodice(); return; }
  aggiornaSelectCategorie();
  const sel = document.getElementById('cat');
  sel.onchange = () => { if (sel.value === '__NUOVA__') { sel.value = state.categorie[0].nome; creaCategoriaRapida(); } };
  const optConti = state.conti.map(c => `<option value="${c.id}">🏦 ${c.nome}</option>`).join('');
  document.getElementById('contoDa').innerHTML = optConti;
  document.getElementById('contoA').innerHTML = optConti;

  const titolo = document.querySelector('#modal strong');
  if (idModifica) {
    const m = state.movimenti.find(x => x.id === idModifica);
    if (titolo) titolo.textContent = 'Modifica Movimento';
    setTipo(m.tipo);
    document.getElementById('imp').value = m.importo;
    if (m.tipo !== 'Giroconto') document.getElementById('cat').value = m.categoria;
    document.getElementById('contoDa').value = m.contoDa;
    if (m.contoA) document.getElementById('contoA').value = m.contoA;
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
function esportaCSV() {
  if (!state.pro) { sbloccaConCodice(); return; }
  const righe = ['Data;Tipo;Categoria;Importo;Note', ...state.movimenti.map(m => `${m.data};${m.tipo};${m.categoria};${m.importo};${m.note}`)];
  const blob = new Blob([righe.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'le_mie_spese.csv'; a.click();
}
render();

render();
