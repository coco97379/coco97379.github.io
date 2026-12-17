/* Agenda de travail : interface. Dépend de lib.js (window.AG). */
(function () {
  'use strict';
  const CFG = window.AGENDA_CONFIG || {};
  const Q = new URLSearchParams(location.search);
  const DEMO = Q.get('demo') === '1';
  const LOCK_MS = 5 * 60 * 1000;
  const VERSION = '3.3'; // à changer en même temps que VERSION dans sw.js

  const CATS = {
    C: { c: '#DC2626', t: '#fff', l: 'P', s: 'P', n: 'Congé / permission' }, R: { c: '#16A34A', t: '#fff', l: 'R', s: 'R', n: 'Repos hebdomadaire' },
    RPC: { c: '#0E7490', t: '#fff', l: 'RPC', s: 'RPC', n: 'Repos physiologique compensatoire' }, RR: { c: '#16A34A', t: '#fff', l: 'RR', s: 'RR', n: 'Repos récupérateur' },
    F: { c: '#BFDBFE', t: '#1E3A8A', l: 'SE', s: 'SE', n: 'SE (formation, détachement)' },
    PAM: { c: '#1D4ED8', t: '#FF3B30', l: 'PAM', s: 'PAM', n: 'Permanence PAM' }, A: { c: '#FFFFFF', t: '#111111', l: 'Accueil', s: 'A', n: 'Accueil', w: 1 },
    OPJ: { c: '#166534', t: '#fff', l: 'OPJ', s: 'OPJ', n: 'Permanence OPJ' }, PERM: { c: '#166534', t: '#fff', l: 'Perm', s: 'Perm', n: 'Permanence' },
    M: { c: '#7E22CE', t: '#fff', l: 'M', s: 'M', n: 'Arrêt maladie' }
  };
  const CATS_DEF = JSON.parse(JSON.stringify(CATS)); // couleurs d'origine, validées par Corentin
  const PERM_TYPES = ['PAM', 'A', 'OPJ', 'PERM'];
  const PERM_DEF = ['PAM', 'A', 'OPJ'];
  const PRESETS = { PAM: [['7h–19h', '07:00', '19:00'], ['19h–3h', '19:00', '03:00']], A: [['Matin 7h–13h', '07:00', '13:00'], ['Après-midi 13h–19h', '13:00', '19:00']], OPJ: [], PERM: [] };
  const parsePerms = (v) => { const a = String(v || '').split(',').map((x) => x.trim()).filter((x) => PERM_TYPES.includes(x)); return a.length ? a : PERM_DEF.slice(); };
  const CHIPS = [['_perm', 'Permanence'], ['R', 'Repos'], ['RPC', 'RPC'], ['RR', 'RR'], ['F', 'SE'], ['C', 'Congé / permission'], ['M', 'Arrêt maladie']];
  /* Types de permission (champ « type » du statut C) ; vide = annuelle. */
  /* SE (statut F) : le champ « type » précise ; vide = formation (toutes les saisies d'avant la 3.3). */
  const SE = { '': 'Formation', DET: 'Détachement' };
  const CG = { CFC: { s: 'CFC', n: 'Permission CFC' }, ELO: { s: 'Élo', n: 'Permission d\'éloignement' }, GEN: { s: 'SG', n: 'Sainte-Geneviève' } };
  const TYPES = ['Audition témoin', 'Audition victime', 'Visio', 'GAV', 'Autre'];
  const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const MOIS3 = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUN', 'JUL', 'AOÛ', 'SEP', 'OCT', 'NOV', 'DÉC'];
  const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const now = new Date();
  const todayIso = AG.iso(now.getFullYear(), now.getMonth() + 1, now.getDate());

  const S = {
    phase: 'boot', view: 'mois', dk: null, meta: null, rows: new Map(), pending: new Set(), entries: new Map(),
    y: now.getFullYear(), m: now.getMonth() + 1, date: todayIso, territoire: 'Guyane', local: true,
    cy: now.getFullYear(), perms: PERM_DEF.slice(), permOpen: '', sync: 'idle', syncInfo: '', form: null, toast: '', err: '', busy: false, confirmDel: false, metaDirty: false, tmp: {}, mmode: 'plein', monSel: false, sheetAnim: false, stOpen: '', cTab: 'cpt', colors: {}
  };

  /* Couleurs personnalisées des statuts : préférence d'affichage gardée sur le téléphone (jamais dans le Sheet).
     Seul le fond se choisit ; le texte passe en noir ou blanc selon le contraste. Codes et significations inchangés. */
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16), f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  function applyColors(map) {
    S.colors = {};
    Object.keys(CATS).forEach((k) => {
      const d = CATS_DEF[k], v = map && /^#[0-9a-fA-F]{6}$/.test(map[k] || '') ? map[k].toUpperCase() : '';
      if (v && v !== d.c.toUpperCase()) { const L = lum(v); S.colors[k] = v; CATS[k].c = v; CATS[k].t = L > 0.25 ? '#111111' : '#FFFFFF'; if (L > 0.85) CATS[k].w = 1; else delete CATS[k].w; }
      else { CATS[k].c = d.c; CATS[k].t = d.t; if (d.w) CATS[k].w = 1; else delete CATS[k].w; }
    });
  }

  /* ---------- Stockage local (IndexedDB) ---------- */
  let DB;
  const openDb = () => new Promise((res, rej) => {
    const r = indexedDB.open(DEMO ? 'agenda-demo' : 'agenda', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('rows', { keyPath: 'id' }); r.result.createObjectStore('kv'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const P = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
  const store = (n, mode) => DB.transaction(n, mode).objectStore(n);
  const kvGet = (k) => P(store('kv', 'readonly').get(k));
  const kvSet = (k, v) => P(store('kv', 'readwrite').put(v, k));
  async function persist() {
    const t = DB.transaction(['rows', 'kv'], 'readwrite');
    S.rows.forEach((row, id) => t.objectStore('rows').put({ id, row }));
    t.objectStore('kv').put(Array.from(S.pending), 'pending');
    await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); });
  }
  async function refreshEntries() {
    const m = new Map(); let bad = 0;
    for (const [id, row] of S.rows) { try { m.set(id, await AG.entryFromRow(row, S.dk)); } catch (e) { bad++; } }
    S.entries = m; S.bad = bad;
  }

  /* ---------- Google : connexion et API ---------- */
  function cachedToken() { try { const t = JSON.parse(localStorage.getItem('ag_tok') || 'null'); if (t && t.exp > Date.now()) return t.v; } catch (e) { /* rien */ } return null; }
  let gisLoading;
  function loadGis() {
    if (window.google && google.accounts) return Promise.resolve();
    if (!gisLoading) gisLoading = new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client';
      s.onload = res; s.onerror = () => { gisLoading = null; rej(new Error('réseau')); }; document.head.appendChild(s);
    });
    return gisLoading;
  }
  function googleSignIn() {
    if (DEMO) return Promise.resolve('demo');
    return loadGis().then(() => new Promise((res, rej) => {
      const c = google.accounts.oauth2.initTokenClient({
        client_id: CFG.CLIENT_ID, scope: 'https://www.googleapis.com/auth/spreadsheets',
        callback: (r) => {
          if (r.error) return rej(new Error(r.error));
          localStorage.setItem('ag_tok', JSON.stringify({ v: r.access_token, exp: Date.now() + (r.expires_in - 120) * 1000 }));
          res(r.access_token);
        },
        error_callback: (e) => rej(new Error((e && e.type) || 'annulé'))
      });
      c.requestAccessToken({ prompt: '' });
    }));
  }
  /* Faux Google pour le mode démonstration (?demo=1) */
  const demo = { rows: [], meta: {} }; window.__demo = demo;
  const demoFetch = async (url, opts) => {
    if (window.__demoOffline) throw new Error('offline');
    opts = opts || {}; const u = decodeURIComponent(url); const body = opts.body ? JSON.parse(opts.body) : null;
    const ok = (j) => ({ ok: true, status: 200, json: async () => j || {} });
    let m = u.match(/values\/Jours!A(\d+):AF(\d+)/);
    if (m && opts.method === 'PUT') { body.values.forEach((v, i) => { const x = v.slice(); while (x.length && x[x.length - 1] === '') x.pop(); demo.rows[+m[1] - 2 + i] = x; }); return ok(); }
    if (u.includes('/values/Jours!A2:AF')) return ok({ values: demo.rows });
    if (u.includes('Réglages!A5:B12')) { body.values.forEach(([k, v]) => { demo.meta[k] = v; }); return ok(); }
    if (u.includes('Réglages!A2:B14')) return ok({ values: Object.entries(demo.meta) });
    if (u.includes('Réglages!B2')) return ok({ values: [['Guyane']] });
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const api = () => DEMO ? AG.sheetsApi(demoFetch, async () => 'demo', 'DEMO')
    : AG.sheetsApi((u, o) => fetch(u, o), async () => cachedToken(), CFG.SHEET_ID);

  /* ---------- Synchronisation ---------- */
  let syncTimer;
  function scheduleSync(ms) { clearTimeout(syncTimer); syncTimer = setTimeout(doSync, ms == null ? 800 : ms); }
  async function doSync() {
    if (!S.dk || S.busy) return;
    if (!DEMO && !navigator.onLine) { S.sync = 'off'; render(); return; }
    S.busy = true; S.sync = 'run'; render();
    try {
      const a = api();
      if (S.metaDirty) { await a.setMeta(S.meta); S.metaDirty = false; await kvSet('metaDirty', false); }
      if (!S.metaDirty) { const rm = await a.getMeta().catch(() => null); if (rm) { const up = {}; ['perms', 'cfg'].forEach((k) => { if (rm[k] !== undefined && rm[k] !== ((S.meta && S.meta[k]) || '')) up[k] = rm[k]; }); if (Object.keys(up).length) { S.meta = Object.assign({}, S.meta, up); await kvSet('meta', S.meta); S.perms = parsePerms(S.meta.perms); } } }
      const r = await AG.sync(a, S.rows, S.pending);
      await persist(); await refreshEntries();
      if (!S.tmp.terrChecked) { S.tmp.terrChecked = true; const t = await kvGet('territoire'); if (!t) { const tr = await a.getTerritoire().catch(() => ''); if (AG.TERRITOIRES.includes(tr)) { S.territoire = tr; await kvSet('territoire', tr); } } }
      S.sync = S.pending.size ? 'off' : 'ok'; S.syncInfo = '';
      if (r.conflicts) toast(r.conflicts + ' modification(s) remplacée(s) par une version plus récente faite ailleurs.');
    } catch (e) { S.sync = e.code === 'auth' ? 'auth' : 'off'; S.syncInfo = e.code === 'auth' ? '' : (e.message || 'erreur'); }
    S.busy = false; render();
  }

  /* ---------- Données ---------- */
  async function saveEntry(e) {
    e.maj = Date.now();
    S.rows.set(e.id, await AG.rowFromEntry(e, S.dk));
    S.entries.set(e.id, e); S.pending.add(e.id);
    await persist(); scheduleSync();
  }
  const dayEntries = (date, kinds) => Array.from(S.entries.values()).filter((e) => e.date === date && !e.del && kinds.includes(e.kind))
    .sort((a, b) => (a.debut || '99').localeCompare(b.debut || '99'));
  const statutOf = (date) => { const e = S.entries.get('st-' + date); const c = e && !e.del ? e.statut : ''; return c === 'P' ? 'PERM' : (CATS[c] ? c : ''); };
  const statutEntry = (date) => { const e = S.entries.get('st-' + date); return e && !e.del ? e : null; };
  const isPerm = (c) => PERM_TYPES.includes(c);
  const cgOf = (date) => { const e = statutEntry(date); return e && e.statut === 'C' && CG[e.type] ? e.type : ''; };
  const codeTxt = (date) => { const c = statutOf(date), g = cgOf(date); return g ? CG[g].s : c ? CATS[c].s : ''; };
  const seOf = (date) => { const e = statutEntry(date); return e && e.statut === 'F' && e.type === 'DET' ? 'DET' : ''; };
  const nomTxt = (date) => { const c = statutOf(date), g = cgOf(date); if (c === 'F') return 'SE : ' + SE[seOf(date)].toLowerCase(); return g ? CG[g].n : c ? CATS[c].n : ''; };
  const labelOf = (date, short) => {
    const c = statutOf(date); if (!c) { const k = dayEntries(date, ['activite', 'rdv']).map((e) => e.kind); return [k.includes('rdv') ? 'RDV' : '', k.includes('activite') ? 'AC' : ''].filter(Boolean).join(' '); }
    if (short || c === 'C') return codeTxt(date);
    if (c === 'A') { const e = statutEntry(date); const h = e && e.debut ? +e.debut.slice(0, 2) : -1; return h < 0 ? 'Accueil' : h < 13 ? 'Accueil AM' : 'Accueil PM'; }
    const e = statutEntry(date); return CATS[c].l;
  };
  async function setStatut(date, code, debut, fin, type) {
    const old = S.entries.get('st-' + date);
    if (!code && !old) return;
    if (debut === undefined && isPerm(code)) { const p = (PRESETS[code] || [])[0]; debut = p ? p[1] : ''; fin = p ? p[2] : ''; }
    await saveEntry({ id: 'st-' + date, date, kind: 'statut', statut: code, debut: debut || '', fin: fin || '', type: type || '', del: !code });
  }
  const permsOn = () => S.perms.filter((k) => PERM_TYPES.includes(k));
  async function savePerms(arr) {
    S.perms = arr.length ? arr : PERM_DEF.slice(); S.meta = Object.assign({}, S.meta, { perms: S.perms.join(',') });
    S.metaDirty = true; await kvSet('meta', S.meta); await kvSet('metaDirty', true); scheduleSync(0);
  }
  const holidays = (y) => AG.holidays(y, S.territoire, S.local);
  function toast(msg) { S.toast = msg; render(); setTimeout(() => { if (S.toast === msg) { S.toast = ''; render(); } }, 4500); }

  /* ---------- Verrouillage ---------- */
  let lockTimer;
  function touch() { clearTimeout(lockTimer); if (S.dk) lockTimer = setTimeout(lock, LOCK_MS); }
  function lock() { S.dk = null; S.entries = new Map(); S.form = null; S.per = null; S.monSel = false; S.stOpen = ''; S.view = 'mois'; S.phase = 'unlock'; S.err = ''; render(); }
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (S.dk && hiddenAt && Date.now() - hiddenAt > LOCK_MS) lock();
    else if (S.dk) scheduleSync(300);
  });
  ['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, touch, { passive: true }));
  window.addEventListener('online', () => scheduleSync(500));
  window.addEventListener('offline', () => { S.sync = 'off'; render(); });
  setInterval(() => { if (S.dk && S.pending.size) scheduleSync(0); }, 60000);

  async function afterUnlock(dk) {
    S.dk = dk; await refreshEntries();
    S.phase = 'app'; S.err = ''; touch(); render(); scheduleSync(200);
  }

  /* ---------- Rendu ---------- */
  const app = document.getElementById('app');
  function pill() { const x = pillInner(); return x ? '<span class="pw">' + x + '</span>' : ''; }
  function pillInner() {
    const n = S.pending.size;
    if (S.sync === 'run') return '<span class="pill run">↻ Synchronisation…</span>';
    if (S.sync === 'auth') return '<button class="pill auth" data-act="reauth">Se reconnecter à Google' + (n ? ' · ' + n + ' en attente' : '') + '</button>';
    if (S.sync === 'off' || n) return '<span class="pill off">● ' + (navigator.onLine || DEMO ? '' : 'Hors réseau · ') + n + ' en attente</span>';
    if (S.sync === 'ok') return '<span class="pill ok">✓ Synchronisé</span>';
    return '';
  }
  const gear = '<button class="iconbtn" data-act="settings" aria-label="Réglages"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>';
  const logo = '<div class="logo"><img src="icon-192.png" alt="" width="76" height="76"></div>';
  const chipStyle = (k) => 'background:' + CATS[k].c + ';color:' + CATS[k].t + (CATS[k].w ? ';box-shadow:inset 0 0 0 1px #9CA3AF' : '');
  function legend() { return '<div style="padding:4px 12px 0"><button data-act="legend" class="link">' + (S.leg ? 'Masquer la légende ▴' : 'Légende ▾') + '</button></div>' + (S.leg ? legendBody() : ''); }
  const shortN = (k) => CATS[k].n.replace('Repos physiologique compensatoire', 'Rep. physio. comp.').replace('Repos récupérateur', 'Rep. récup.').replace('Repos hebdomadaire', 'Repos').replace('Congé / permission', 'Congé/perm.').replace('SE (formation, détachement)', 'Form./détach.');
  function legendBody() {
    const ks = Object.keys(CATS).filter((k) => !isPerm(k) || permsOn().includes(k));
    return '<div class="legend">' + ks.map((k) => '<div class="lg"><div class="lgb" style="' + chipStyle(k) + '">' + esc(CATS[k].s) + '</div>' + esc(shortN(k)) + '</div>').join('') +
      '<div class="lg"><div class="lgb" style="background:#fff;color:#111;box-shadow:inset 0 0 0 1px #9CA3AF">RDV</div>Rendez-vous</div><div class="lg"><div class="lgb" style="background:#fff;color:#111;box-shadow:inset 0 0 0 1px #9CA3AF">AC</div>Activité</div></div>';
  }
  const hd = (sub, title, btns) => '<div class="hd"><div class="hd1"><span class="eyebrow">' + sub + '</span>' + pill() + '</div><div class="hd2"><div class="title">' + title + '</div><div class="hbtn">' + btns + '</div></div></div>';
  const accy = (y) => '<span class="acc">' + y + '</span>';
  const evc = (t, title, sub, bg, fg) => '<div class="ev"><div class="evt">' + t + '</div><div class="evc" style="background:' + bg + ';color:' + fg + '"><div class="evh">' + title + '</div>' + (sub ? '<div class="evs">' + sub + '</div>' : '') + '</div></div>';
  const fmtLong = (iso) => { const [y, m, d] = iso.split('-').map(Number); return JOURS[AG.dow(y, m, d)] + ' ' + d + ' ' + MOIS[m - 1].toLowerCase(); };

  /* Photo d'accueil par territoire (dossier accueil/). Elle n'apparaît que sur l'écran de déverrouillage.
     Si le fichier manque ou ne peut pas être chargé hors réseau, le drapeau tricolore reprend sa place. */
  const PHOTOS = { 'Guyane': 'guyane', 'Guadeloupe': 'guadeloupe', 'Martinique': 'martinique', 'La Réunion': 'reunion', 'Mayotte': 'mayotte', 'Saint-Martin': 'saint-martin', 'Saint-Barthélemy': 'saint-barthelemy', 'Saint-Pierre-et-Miquelon': 'saint-pierre-et-miquelon', 'Polynésie française': 'polynesie', 'Wallis-et-Futuna': 'wallis-et-futuna', 'Nouvelle-Calédonie': 'nouvelle-caledonie', 'Métropole': 'metropole' };
  /* Les photos peuvent être dans le dossier accueil/ ou directement à côté de index.html (envoi fichier par fichier sur GitHub).
     On essaie d'abord l'emplacement qui a marché la dernière fois, puis l'autre, puis le drapeau. */
  const phBase = () => { try { return localStorage.getItem('ag_phb') === 'root' ? '' : 'accueil/'; } catch (e) { return 'accueil/'; } };
  window.__agPhOk = (img) => { try { localStorage.setItem('ag_phb', img.getAttribute('src').startsWith('accueil/') ? 'dir' : 'root'); } catch (e) { /* rien */ } };
  window.__agPhErr = (img) => {
    if (!img.dataset.alt) { img.dataset.alt = '1'; img.src = (img.getAttribute('src').startsWith('accueil/') ? '' : 'accueil/') + img.dataset.f; }
    else { img.parentNode.classList.add('nophoto'); img.remove(); }
  };
  function viewLock() {
    const ph = S.phase, err = '<div class="err">' + esc(S.err) + '</div>';
    if (ph === 'boot') return '<div class="center">' + logo + '<h1>Agenda</h1><p>Chargement…</p></div>';
    if (ph === 'signin') return '<div class="center">' + logo + '<h1>Agenda</h1><p>Première utilisation : connecte-toi avec le compte Google qui contient ton Sheet.</p>' + err +
      '<button class="btn pri" data-act="signin">Se connecter à Google</button></div>';
    if (ph === 'setup') return '<div class="center">' + logo + '<h1>Crée ton mot de passe</h1><p>Il protège l\'application et chiffre le nom, l\'UNA et les notes. Choisis une phrase d\'au moins 10 caractères.</p>' +
      '<input class="inp" id="pw1" type="password" autocomplete="new-password" placeholder="Mot de passe"><input class="inp" id="pw2" type="password" autocomplete="new-password" placeholder="Répète le mot de passe">' + err +
      '<button class="btn pri" data-act="setup">Créer</button></div>';
    if (ph === 'recovery') return '<div class="center">' + logo + '<h1>Code de récupération</h1><p>Note ce code sur papier et range-le en lieu sûr. Il permet de choisir un nouveau mot de passe sans perdre tes données. Il ne sera plus affiché.</p>' +
      '<div class="code">' + esc(S.tmp.code) + '</div><label style="font-size:13px;margin-bottom:14px"><input type="checkbox" id="noted"> J\'ai noté ce code</label>' + err +
      '<button class="btn pri" data-act="recoveryDone">Continuer</button></div>';
    if (ph === 'reset') return '<div class="center">' + logo + '<h1>Mot de passe oublié</h1><p>Entre ton code de récupération puis choisis un nouveau mot de passe.</p>' +
      '<input class="inp" id="rc" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off"><input class="inp" id="pw1" type="password" autocomplete="new-password" placeholder="Nouveau mot de passe">' + err +
      '<button class="btn pri" data-act="reset">Valider</button><button class="link" data-act="toUnlock">Retour</button></div>';
    const photo = PHOTOS[S.territoire];
    return '<div class="lock"><div class="hero' + (photo ? ' hasph' : '') + '"><div class="flag"><i></i><i></i><i></i></div>' + (photo ? '<img class="photo" src="' + phBase() + photo + '.jpg" data-f="' + photo + '.jpg" alt="" decoding="async" onload="__agPhOk(this)" onerror="__agPhErr(this)">' : '') + '<div class="shade"></div><div class="brand"><img src="icon-192.png" alt="" width="96" height="96"><h1>Agenda</h1><p>Gendarmerie · ' + esc(S.territoire) + '</p></div></div>' +
      '<div class="sheet"><div class="field lterr"><label for="lterr">Territoire</label><select class="inp" id="lterr" data-act="terr">' + AG.TERRITOIRES.map((t) => '<option' + (t === S.territoire ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
      '<input class="inp" id="pw" type="password" autocomplete="current-password" placeholder="Mot de passe">' + err +
      '<button class="btn pri" data-act="unlock">Déverrouiller</button><button class="link" data-act="toReset">Mot de passe oublié ?</button>' +
      '<p class="note">Se reverrouille après 5 minutes d\'inactivité.</p>' + (S.pending.size ? '<div>' + pill() + '</div>' : '') + '</div></div>';
  }

  function cellStyle(code) { return code ? 'background:' + CATS[code].c + ';color:' + CATS[code].t + ';' : ''; }

  function viewYear() {
    const y = S.y, hol = holidays(y), dis = S.mmode === 'discret', { cnt } = stats(y); let rows = ''; // cnt : mêmes chiffres que l'écran Compteurs
    // Douze blocs, un par mois : chaque bloc est un petit calendrier (lundi à dimanche) qui tient dans la largeur du téléphone.
    for (let m = 1; m <= 12; m++) {
      let cells = ''; const first = AG.dow(y, m, 1), n = AG.daysIn(y, m);
      for (let i = 0; i < first; i++) cells += '<div class="yc none"></div>';
      for (let d = 1; d <= n; d++) {
        const iso = AG.iso(y, m, d), code = statutOf(iso), h = hol[iso], we = AG.dow(y, m, d) >= 5;
        const mark = code ? '' : labelOf(iso, 1).replace('RDV AC', '•').replace('RDV', 'R').replace('AC', 'a');
        cells += '<button class="yc' + (code ? (dis ? ' dis' + (we ? ' we' : '') : ' cat') : we ? ' we' : '') + (iso === todayIso ? ' sel' : '') + (codeTxt(iso).length > 1 ? ' long' : '') + (!code && !mark ? ' num' : '') + '" style="' + (dis ? '' : cellStyle(code)) + '" data-act="goDay" data-date="' + iso + '" aria-label="' + fmtLong(iso) + (code ? ', ' + esc(nomTxt(iso)) : '') + (h ? ', ' + esc(h.nom) : '') + '">' + (code ? codeTxt(iso) : (mark || d)) + (h ? '<i class="dot' + (h.legal ? '' : ' loc') + '"></i>' : '') + (dis && code ? '<u class="yb" style="background:' + CATS[code].c + '"></u>' : '') + '</button>';
      }
      rows += '<div class="ymc" data-m="' + m + '"><button class="ymt" data-act="goMonth" data-m="' + m + '" aria-label="Ouvrir ' + MOIS[m - 1] + ' ' + y + '">' + MOIS[m - 1] + '<span aria-hidden="true">›</span></button><div class="ywk">' + 'LMMJVSD'.split('').map((x) => '<div>' + x + '</div>').join('') + '</div><div class="ymg">' + cells + '</div></div>';
    }
    return hd(esc(S.territoire), 'Année ' + accy(y), '<button class="iconbtn" data-act="yPrev" aria-label="Année précédente">‹</button><button class="iconbtn" data-act="yNext" aria-label="Année suivante">›</button>' + gear) +
      '<div class="ytiles">' + groupsOf((g) => g[2].some((k) => cnt[k])).map((g) => '<div class="yt" title="' + g[2].map((k) => CATS[k].s).join(', ') + '"><i style="background:' + g[3] + '"></i><div><b>' + g[2].reduce((t, k) => t + cnt[k], 0) + ' j</b><span>' + g[1] + '</span></div></div>').join('') + '</div>' +
      legend() + '<div class="sub" style="padding-bottom:6px">Touche un jour pour ouvrir son détail, ou le nom d\'un mois pour l\'ouvrir. Point plein : jour férié. Point creux : usage local.</div>' +
      '<div class="ygrid2">' + rows + '</div>';
  }

  const isLegalHol = (iso) => { const h = holidays(+iso.slice(0, 4))[iso]; return !!(h && h.legal); };
  /* Jours de permission décomptés par type. over (Map date -> {code, type}) simule une saisie avant de l'enregistrer. */
  const permTypes = (over) => {
    const cg = [], add = (date, code, type) => { if (code === 'C') cg.push({ date, type }); };
    S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del && !(over && over.has(e.date))) add(e.date, e.statut, e.type); });
    if (over) over.forEach((v, d) => add(d, v.code, v.type));
    return AG.permTypes(cg, isLegalHol);
  };
  const congeSet = () => { const p = permTypes(); return new Set([...p.A, ...p.CFC, ...p.ELO, ...p.GEN]); };
  const cfg = () => { let o = {}; try { o = JSON.parse((S.meta && S.meta.cfg) || '{}'); } catch (e) { o = {}; } return Object.assign({ q: 45, s: null, sd: '', c: null, cd: '', e: null, ed: '', r: {} }, o); };
  /* Solde CFC ou éloignement : solde saisi, moins les jours décomptés depuis. Les anciens RR rattachés à un CFC comptent encore. */
  const soldeType = (type, over) => {
    const c = cfg(), base = type === 'CFC' ? c.c : c.e, dep = type === 'CFC' ? c.cd : c.ed;
    if (base === null || base === undefined || base === '' || !dep) return null;
    let n = 0; permTypes(over)[type].forEach((iso) => { if (iso > dep) n++; });
    if (type === 'CFC') S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del && e.statut === 'RR' && e.type === 'CFC' && e.date > dep && !(over && over.has(e.date))) n++; });
    return { reste: +base - n, pris: n, base: +base, dep };
  };
  /* Sainte-Geneviève : dates posées dans l'année (permission à part, ou ancien RR rattaché à ce jour avant la 3.3). */
  const genDates = (y, over) => {
    const d = [...permTypes(over).GEN].filter((iso) => +iso.slice(0, 4) === y);
    S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del && e.statut === 'RR' && e.type === 'G:' + y && !(over && over.has(e.date))) d.push(e.date); });
    return d.sort();
  };
  const GEN_DEBUT = +AG.REC_START.slice(0, 4) + 1; // première année créditée : 2027
  const genCarte = (y) => {
    if (y < GEN_DEBUT) return '';
    const d = genDates(y), perdu = !d.length && todayIso > y + '-12-01';
    return '<div class="gencarte" style="display:flex;gap:10px;align-items:center;justify-content:space-between;font-size:13px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)"><div style="min-width:0"><b style="font-weight:600">Sainte-Geneviève ' + y + '</b><div style="font-size:12px;color:var(--muted)">' + (d.length > 1 ? 'Posée ' + d.length + ' fois : un seul jour par an' : d.length ? '1 jour, en plus des permissions' : perdu ? 'Non posée avant le 1er décembre' : 'À poser du 1er janvier au 1er décembre') + '</div></div>' +
      (d.length ? '<button style="flex:none;font-size:12px;font-weight:600;color:#8FB0FF;min-height:44px" data-act="goDay" data-date="' + d[0] + '">' + (d[0] > todayIso ? 'Posée le ' : 'Prise le ') + dFr(d[0]) + '</button>' : '<span style="flex:none;font-weight:700">' + (perdu ? '0 jour' : '1 jour') + '</span>') + '</div>';
  };
  const resteType = (type, y, over) => { if (type === 'GEN') return 1 - genDates(y, over).length; const x = CG[type] ? soldeType(type, over) : AG.soldePerm(cfg(), permTypes(over).A, y); return x ? x.reste : null; };
  /* Choix du type de permission : CFC et éloignement seulement si leur solde est renseigné (ou si le jour le porte déjà). */
  const seChoix = (cur, act) => '<div class="permbox"><div class="lab" style="margin:6px 0 4px">TYPE DE SE</div>' + Object.keys(SE).map((k) => '<label class="pc"><input type="radio" name="set" data-act="' + act + '" data-id="' + k + '"' + (cur === k ? ' checked' : '') + '><span>' + SE[k] + '</span></label>').join('') + '</div>';
  const cgChoix = (cur, act, y, jour) => {
    const gd = genDates(y), genOk = jour && y >= GEN_DEBUT && AG.genOuverte(jour) && (!gd.length || gd.join() === jour);
    const l = [['', 'Annuelle']].concat([['CFC', 'CFC'], ['ELO', 'Éloignement']].filter(([k]) => k === cur || soldeType(k)));
    const nb = l.length; if (genOk || cur === 'GEN') l.push(['GEN', 'Sainte-Geneviève']);
    return '<div class="permbox"><div class="lab" style="margin:6px 0 4px">TYPE DE PERMISSION</div>' + l.map(([k, n]) => { const v = resteType(k, y); return '<label class="pc"><input type="radio" name="cgt" data-act="' + act + '" data-id="' + k + '"' + (cur === k ? ' checked' : '') + '><span>' + n + '<div style="font-size:12px;color:var(--muted)">' + (v === null ? 'Solde à renseigner dans les Réglages' : jrs(v) + (v < 0 ? ' : solde dépassé' : k === 'GEN' ? ' en ' + y + ', en plus des permissions' : k ? '' : ' pour ' + y)) + '</div></span></label>'; }).join('') +
      (nb < 3 ? '<div style="font-size:12px;color:var(--muted);padding:4px 0">Pour poser ' + (nb === 1 ? 'un CFC ou une permission d\'éloignement' : l[1][0] === 'CFC' ? 'une permission d\'éloignement' : 'un CFC') + ', renseigne d\'abord le solde dans les Réglages.</div>' : '') + '</div>';
  };
  const jrs = (n) => String(n).replace('.', ',') + ' jour' + (Math.abs(n) >= 2 ? 's' : '') + ' restant' + (Math.abs(n) >= 2 ? 's' : '');
  async function saveCfg(patch) { const c = Object.assign(cfg(), patch); S.meta = Object.assign({}, S.meta, { cfg: JSON.stringify({ q: c.q, s: c.s, sd: c.sd, c: c.c, cd: c.cd, e: c.e, ed: c.ed, r: c.r }) }); S.metaDirty = true; await kvSet('meta', S.meta); await kvSet('metaDirty', true); scheduleSync(0); }

  function stats(y) {
    const cnt = {}; Object.keys(CATS).forEach((k) => { cnt[k] = 0; });
    const pre = String(y) + '-', worked = [], hol = holidays(y);
    S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del) { const c = e.statut === 'P' ? 'PERM' : e.statut; if (c === 'C') return; if (e.date.startsWith(pre) && cnt[c] !== undefined) cnt[c]++; } });
    congeSet().forEach((iso) => { if (iso.startsWith(pre)) cnt.C++; });
    recFor(y).filter((x) => x.g === 'F' && !x.auto).forEach((x) => worked.push(x));
    return { cnt, worked };
  }
  function soldesCard(y) {
    const c = cfg(), sp = AG.soldePerm(c, permTypes().A, y), cl = soldeType('CFC'), el = soldeType('ELO'), row = (l, v, b) => '<div style="display:flex;justify-content:space-between;font-size:13px;padding:3px 0"><span style="color:var(--muted)">' + l + '</span><span style="' + (b ? 'font-weight:700' : '') + '">' + v + '</span></div>';
    if (!sp && !cl && !el) return '<div class="sec"><div class="card" style="padding:12px 14px;font-size:13px;color:var(--muted)">Pour suivre tes jours de permission restants, tes CFC et tes permissions d\'éloignement, renseigne tes soldes dans Réglages.<br><button class="btn pri" style="margin-top:10px" data-act="settings">Ouvrir les Réglages</button>' + genCarte(y) + '</div></div>';
    const tot = sp ? (sp.base ? sp.report : sp.report + sp.droits) : 0, pc = tot > 0 ? Math.max(0, Math.min(100, Math.round(sp.reste / tot * 100))) : 0;
    return '<div class="sec"><div class="card" style="padding:16px 18px">' +
      (sp ? '<div class="ringrow"><div class="ringinfo"><span class="lab" style="margin:0;display:block">PERMISSIONS RESTANTES</span><span style="font-size:12px;color:var(--muted)">sur ' + tot + ' jours</span></div><svg class="ring" viewBox="0 0 100 100" role="img" aria-label="' + sp.reste + ' jours de permission restants sur ' + tot + '"><circle class="rbg" cx="50" cy="50" r="42"/>' + (pc > 0 ? '<circle class="rfg" cx="50" cy="50" r="42" transform="rotate(-90 50 50)" stroke-dasharray="' + (RING_C * pc / 100).toFixed(1) + ' ' + RING_C.toFixed(1) + '"/>' : '') + '<text class="rn" x="50" y="54" font-size="' + (String(sp.reste).length > 4 ? 19 : 26) + '">' + sp.reste + '</text><text class="rl" x="50" y="69">jours</text></svg></div><div style="font-weight:600;font-size:13px;margin:12px 0 2px">Détail ' + y + '</div>' + row(sp.base ? 'Solde saisi le ' + dFr(c.sd) : 'Reliquat de ' + (y - 1) + (sp.saisi ? ' (saisi)' : ''), sp.report) + (sp.base ? '' : row('Droits de l\'année', '+ ' + sp.droits)) + row(sp.base ? 'Pris depuis (décomptés)' : 'Pris dans l\'année', '− ' + sp.pris) + row('Reste fin ' + y + ' (reporté sur ' + (y + 1) + ')', sp.reste, 1) : '') +
[['CFC', cl], ['Éloignement', el]].map(([n, x]) => x ? '<div style="font-weight:600;font-size:13px;margin:8px 0 2px">' + n + '</div>' + row('Solde saisi le ' + dFr(x.dep), x.base) + row('Pris depuis (décomptés)', '− ' + x.pris) + row('Restants', x.reste, 1) : '').join('') + genCarte(y) + '</div></div>';
  }
  /* ---------- Statistiques (onglet des Compteurs) : mêmes données que stats(y), présentées en graphiques ---------- */
  const RING_C = 2 * Math.PI * 42;
  const statCol = (k) => CATS[k].w ? '#6B7280' : CATS[k].c === '#BFDBFE' ? '#60A5FA' : CATS[k].c;
  const GROUPS = [['repos', 'Repos', ['R', 'RR', 'RPC'], '#16A34A'], ['pce', 'Permanences', ['PAM', 'A', 'OPJ', 'PERM'], '#4F7DFF'], ['perm', 'Permission', ['C'], '#DC2626'], ['form', 'Form./détach.', ['F'], '#BFDBFE'], ['mal', 'Arrêt maladie', ['M'], '#A855F7']];
  const groupsOf = (has) => GROUPS.filter((g) => g[0] !== 'mal' || has(g)); // l'arrêt maladie n'apparaît que s'il y en a
  /* Par mois : même règle de comptage que stats(y) (statuts saisis ; permission = jours décomptés). */
  function monthStats(y) {
    const pre = String(y) + '-', ms = Array.from({ length: 12 }, () => ({ repos: 0, pce: 0, perm: 0, form: 0, mal: 0 })), gOf = {};
    GROUPS.forEach((g) => g[2].forEach((k) => { gOf[k] = g[0]; }));
    S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del) { const c = e.statut === 'P' ? 'PERM' : e.statut; if (c === 'C' || !gOf[c]) return; if (e.date.startsWith(pre)) ms[+e.date.slice(5, 7) - 1][gOf[c]]++; } });
    congeSet().forEach((iso) => { if (iso.startsWith(pre)) ms[+iso.slice(5, 7) - 1].perm++; });
    return ms;
  }
  function statsBody(y, cnt) {
    const order = ['R', 'PAM', 'RR', 'C', 'OPJ', 'F', 'PERM', 'RPC', 'A', 'M'].filter((k) => cnt[k] > 0), total = order.reduce((t, k) => t + cnt[k], 0);
    if (!total) return '<div class="sec"><div class="card" style="padding:14px 16px;font-size:13px;color:var(--muted)">Aucun statut saisi en ' + y + '. Les graphiques apparaîtront dès les premières saisies.</div></div>';
    const C0 = 2 * Math.PI * 40, gap = order.length > 1 ? 2 : 0; let off = 0;
    const segs = order.map((k) => { const len = cnt[k] / total * C0, s = '<circle cx="60" cy="60" r="40" fill="none" stroke="' + statCol(k) + '" stroke-width="16" stroke-dasharray="' + Math.max(0.5, len - gap).toFixed(2) + ' ' + C0.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>'; off += len; return s; }).join('');
    const leg = order.map((k) => '<div class="dl"><i style="background:' + statCol(k) + '"></i><span>' + esc(CATS[k].s + ' · ' + shortN(k)) + '</span><b>' + cnt[k] + ' j</b><em>' + Math.round(cnt[k] / total * 100) + ' %</em></div>').join('');
    const ms = monthStats(y), tots = ms.map((o) => GROUPS.reduce((t, g) => t + o[g[0]], 0)), max = Math.max(1, ...tots), H = 104;
    const cols = ms.map((o, i) => '<div class="hc" role="img" aria-label="' + MOIS[i] + ' : ' + tots[i] + ' jour' + (tots[i] > 1 ? 's' : '') + GROUPS.filter((g) => o[g[0]]).map((g) => ', ' + g[1].toLowerCase() + ' ' + o[g[0]]).join('') + '"><div class="hn">' + (tots[i] || '') + '</div><div class="hs" style="height:' + Math.round(tots[i] / max * H) + 'px">' + GROUPS.map((g) => o[g[0]] ? '<u style="flex:' + o[g[0]] + ' 0 0;background:' + g[3] + '"></u>' : '').join('') + '</div><div class="hm">' + MOIS[i][0] + '</div></div>').join('');
    const gl = groupsOf((g) => ms.some((o) => o[g[0]])).map((g) => '<div class="dl"><i style="background:' + g[3] + ';border-radius:3px"></i><span>' + g[1] + ' (' + g[2].map((k) => CATS[k].s).join(', ') + ')</span><b>' + ms.reduce((t, o) => t + o[g[0]], 0) + ' j</b></div>').join('');
    return '<div class="sec"><div class="card" style="padding:14px 16px"><div class="lab">RÉPARTITION DES STATUTS ' + y + '</div><div class="donutrow"><svg class="donut" viewBox="0 0 120 120" role="img" aria-label="Répartition de ' + total + ' jours par statut, détaillée dans la liste"><circle cx="60" cy="60" r="40" fill="none" stroke="#2C2C2E" stroke-width="16"/>' + segs + '<text class="rn" x="60" y="62" font-size="24">' + total + '</text><text class="rl" x="60" y="77">jours</text></svg><div class="dleg">' + leg + '</div></div></div></div>' +
      '<div class="sec" style="padding-top:10px"><div class="card" style="padding:14px 16px"><div class="lab">PAR MOIS (JOURS)</div><div class="hist">' + cols + '</div><div style="margin-top:10px">' + gl + '</div></div>' +
      '<div class="sub" style="padding:8px 0 0">Mêmes chiffres que l\'onglet Compteurs : jours ayant un statut saisi. Permission : jours décomptés (lundi au vendredi, hors fériés).</div></div>';
  }
  const seDetail = (y) => { const n = { '': 0, DET: 0 }; S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del && e.statut === 'F' && e.date.startsWith(y + '-')) n[e.type === 'DET' ? 'DET' : '']++; }); return n[''] + n.DET ? 'SE : formation ' + n[''] + ' j, détachement ' + n.DET + ' j.<br>' : ''; };
  function viewCompteurs() {
    const y = S.cy, { cnt, worked } = stats(y), po = ['PAM', 'A', 'OPJ', 'PERM'], totalP = po.reduce((t, k) => t + cnt[k], 0);
    const big = (n, l, c) => '<div class="card" style="padding:12px 14px;flex:1;min-width:0"><div style="font-size:28px;font-weight:700;line-height:1.1;color:' + c + '">' + n + '</div><div style="font-size:12px;color:var(--muted);margin-top:2px">' + l + '</div></div>';
    const barsOf = (keys) => { const max = Math.max(1, ...keys.map((k) => cnt[k])); return keys.map((k) => '<div style="display:flex;align-items:center;gap:8px;min-height:30px"><div style="width:84px;font-size:12px;flex:none">' + esc(k === 'C' ? 'Congé/perm.' : k === 'A' ? 'Accueil' : k === 'PERM' ? 'Perm' : k === 'RR' ? 'RR' : k === 'R' ? 'Repos' : k === 'F' ? 'SE' : k === 'M' ? 'Maladie' : k) + '</div>' +
      '<div style="flex:1;background:#2C2C2E;border-radius:6px;height:20px;overflow:hidden"><div style="height:100%;width:' + Math.round(cnt[k] / max * 100) + '%;background:' + (CATS[k].w ? '#6B7280' : CATS[k].t === '#FF3B30' ? CATS[k].c : CATS[k].c === '#BFDBFE' ? '#60A5FA' : CATS[k].c) + ';border-radius:6px"></div></div><div style="width:30px;text-align:right;font-weight:700;font-size:13px">' + cnt[k] + '</div></div>').join(''); };
    const cr = recSorted(y), restants = cr.filter((x) => !x.used).length, pris = cr.length - restants;
    const grp = (g, titre) => { const it = cr.filter((x) => x.g === g); if (!it.length) return ''; const r = it.filter((x) => !x.used).length;
      return '<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:2px"><span>' + titre + '</span><span style="font-size:12px;padding:2px 8px;border-radius:10px;background:' + (r ? '#14532D;color:#DCFCE7' : '#2C2C2E;color:#D4D4D8') + '">' + r + ' restant' + (r > 1 ? 's' : '') + ' sur ' + it.length + '</span></div>' +
        it.map((x) => '<div style="display:flex;gap:10px;align-items:center;font-size:13px;padding:7px 0;border-top:1px solid var(--line)"><div style="flex:1">' + esc(credLabel(x)) + '<div style="font-size:12px;color:var(--muted)">' + esc(credSub(x)) + '</div></div>' +
          (x.used ? '<button style="font-size:12px;font-weight:600;color:#8FB0FF;min-height:32px" data-act="goDay" data-date="' + x.used + '">' + (x.g === 'F' && x.used === x.iso ? 'Pris le jour J' : 'Pris le ' + dFr(x.used)) + '</button>' : '<span style="font-size:12px;color:#92400E;font-weight:600">À prendre</span>') + '</div>').join('') + '</div>'; };
    const wl = cr.length ? '<div class="kpis3" style="display:flex;gap:8px"><div style="flex:1;text-align:center"><div style="font-size:24px;font-weight:700;color:#166534">' + restants + '</div><div style="font-size:11px;color:var(--muted)">à prendre</div></div><div style="flex:1;text-align:center"><div style="font-size:24px;font-weight:700">' + pris + '</div><div style="font-size:11px;color:var(--muted)">pris</div></div><div style="flex:1;text-align:center"><div style="font-size:24px;font-weight:700">' + cr.length + '</div><div style="font-size:11px;color:var(--muted)">acquis</div></div></div>' +
      grp('F', 'Jours fériés travaillés') + grp('H', 'Repos hebdomadaires non pris') : '<div style="font-size:13px;color:var(--muted)">Rien à récupérer pour l\'instant.</div>';
    const tile = (n, l, c) => '<div class="tile"><div class="tn"' + (c ? ' style="color:' + c + '"' : '') + '>' + n + '</div><div class="tl2">' + l + '</div></div>';
    const head = hd(esc(S.territoire), 'Compteurs ' + accy(y), '<button class="iconbtn" data-act="cPrev" aria-label="Année précédente">‹</button><button class="iconbtn" data-act="cNext" aria-label="Année suivante">›</button>' + gear) +
      '<div class="seg">' + [['cpt', 'Compteurs'], ['stat', 'Statistiques']].map(([k, l]) => '<button class="' + (S.cTab === k ? 'on' : '') + '" aria-pressed="' + (S.cTab === k) + '" data-act="cTab" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
    if (S.cTab === 'stat') return head + statsBody(y, cnt);
    return head + soldesCard(y) +
      '<div class="sec tiles">' + tile(cnt.RR, 'RR pris') + tile(worked.length, 'Fériés travaillés') + tile(restants, 'À récupérer', '#8FB0FF') + '</div>' +
      '<div class="sec" style="padding-top:10px"><div class="card" style="padding:14px 16px"><div class="lab">PERMANENCES</div>' + barsOf(po) + '<div class="sub" style="padding:6px 0 0">' + totalP + ' jours de permanence</div></div></div>' +
      '<div class="sec" style="padding-top:10px"><div class="card" style="padding:14px 16px"><div class="lab">AUTRES STATUTS</div>' + barsOf(['C', 'RR', 'R', 'RPC', 'F', 'M']) + '<div class="sub" style="padding:6px 0 0">' + seDetail(y) + 'Permission : jours décomptés du lundi au vendredi, hors jours fériés. Les CFC et l\'éloignement sont compris dans ce total. Arrêt maladie : tous les jours comptent, sans toucher aux permissions.</div></div></div>' +
      '<div class="sec"><div class="card" style="padding:14px 16px"><div class="lab">JOURS À RÉCUPÉRER (' + esc(S.territoire).toUpperCase() + ')</div>' + wl + '</div>' +
      '<div class="sub" style="padding:8px 0 0">Pour utiliser un jour : mets un RR sur la date, puis choisis le jour récupéré. Repos hebdomadaires : comptés pour les semaines terminées depuis le ' + dFr(AG.REC_START) + ', sans congé ni arrêt maladie, avec moins de 2 R.</div></div>';
  }

  function viewMonth() {
    const y = S.y, m = S.m, hol = holidays(y), first = AG.dow(y, m, 1), n = AG.daysIn(y, m), dis = S.mmode === 'discret';
    const arr = [];
    for (let i = 0; i < first; i++) arr.push('<div></div>');
    for (let d = 1; d <= n; d++) {
      const iso = AG.iso(y, m, d), code = statutOf(iso), h = hol[iso], we = AG.dow(y, m, d) >= 5;
      const cell = '<button class="mc' + (code ? (dis ? ' dis' + (we ? ' we' : '') : ' cat') : we ? ' we' : '') + (iso === S.date ? ' sel' : '') + (iso === todayIso ? ' today' : '') + '" style="' + (dis ? '' : cellStyle(code)) + '" data-act="pickDay" data-date="' + iso + '" aria-label="' + fmtLong(iso) + (code ? ', ' + esc(nomTxt(iso)) : '') + (h ? ', ' + esc(h.nom) : '') + '"><b>' + d + '</b>' +
        (dis && code ? '<span class="sdw"><i class="sd" style="background:' + CATS[code].c + '"></i>' + esc(codeTxt(iso)) + '</span>' : '<span class="' + (labelOf(iso).length > 4 ? 'lbl' : '') + '">' + esc(labelOf(iso)) + '</span>') +
        (h ? '<i class="dot' + (h.legal ? '' : ' loc') + '"></i>' : '') + '</button>';
      arr.push(cell);
    }
    let cells = '';
    for (let r = 0; r * 7 < arr.length; r++) cells += '<div class="wn">' + AG.isoWeekNo(AG.isoOf(AG.addDays(new Date(Date.UTC(y, m - 1, 1)), 7 * r - first))) + '</div>' + arr.slice(r * 7, r * 7 + 7).join('');
    return hd(esc(S.territoire) + ' · Semaine ' + AG.isoWeekNo(S.date), MOIS[m - 1] + ' ' + accy(y), '<button class="iconbtn" data-act="mPrev" aria-label="Mois précédent">‹</button><button class="iconbtn" data-act="mNext" aria-label="Mois suivant">›</button>' + gear) +
      '<div class="calcard"><div class="wk w8"><div>S</div>' + 'LMMJVSD'.split('').map((x) => '<div>' + x + '</div>').join('') + '</div><div class="m7 w8">' + cells + '</div></div>' + legend();
  }

  /* Fiche journée : panneau qui remonte du bas quand on touche une date du mois.
     Aperçu rapide (statut, rendez-vous, activités, note) + choix du statut. Le détail complet reste la vue Jour. */
  const courtTxt = (date) => { const c = statutOf(date), g = cgOf(date); return c === 'A' ? labelOf(date) : c === 'F' ? SE[seOf(date)] : g === 'CFC' ? 'Permission' : g === 'GEN' ? CG.GEN.n : g ? 'Éloignement' : shortN(c); };
  const badgeOf = (date) => { const code = statutOf(date); return code ? '<span class="badge" style="' + chipStyle(code) + '">' + esc(codeTxt(date) + ' · ' + courtTxt(date)) + '</span>' : '<span class="badge none">Aucun statut</span>'; };
  function monthSheet() {
    const sel = S.date, hh = (holidays(+sel.slice(0, 4)) || {})[sel], code = statutOf(sel);
    const se = statutEntry(sel), tl = [];
    if (hh) tl.push(evc('', 'Jour férié', esc(hh.nom), '#F59E0B', '#111111'));
    if (code) tl.push(evc(se && se.debut ? esc(se.debut) : '', esc(code === 'A' ? labelOf(sel) : nomTxt(sel)), se && se.debut ? esc(se.debut) + ' – ' + esc(se.fin) : '', CATS[code].c, CATS[code].t === '#FF3B30' ? '#FFFFFF' : CATS[code].t));
    dayEntries(sel, ['activite', 'rdv']).forEach((e) => tl.push(e.kind === 'rdv' ? evc(esc(e.debut), 'RDV', esc([e.type, e.detail].filter(Boolean).join(' · ')), '#7C3AED', '#FFFFFF') : evc(esc(e.debut), 'Activité', esc(e.detail || ''), '#0E7490', '#FFFFFF')));
    const nRdv = dayEntries(sel, ['rdv']).length, nAct = dayEntries(sel, ['activite']).length, note = S.entries.get('no-' + sel), nNote = note && !note.del && note.detail ? 1 : 0;
    const cnt = (n, l) => '<div class="bsc"><b>' + n + '</b><span>' + l + '</span></div>';
    const badge = badgeOf(sel);
    const anim = S.sheetAnim; S.sheetAnim = false;
    return '<div class="bsheet' + (anim ? ' anim' : '') + '" role="dialog" aria-label="Fiche du ' + esc(fmtLong(sel)) + '">' +
      '<div class="bshead"><div class="grab"></div><div class="bsrow"><b>' + fmtLong(sel).replace(/^./, (c) => c.toUpperCase()) + '</b><button class="iconbtn" data-act="closeSheet" aria-label="Fermer la fiche">✕</button></div>' +
      '<div class="bsmeta">' + badge + '<span>Semaine ' + AG.isoWeekNo(sel) + '</span></div></div>' +
      '<div class="bscount">' + cnt(nRdv, 'RDV') + cnt(nAct, 'Activité' + (nAct > 1 ? 's' : '')) + cnt(nNote, 'Note') + '</div>' +
      '<div class="tl">' + (tl.join('') || '<div class="evs" style="padding:4px 2px;color:var(--muted)">Rien de noté.</div>') + '</div>' +
      '<button class="btn pri" data-act="goDay" data-date="' + sel + '">Voir le détail de la journée →</button>' +
      '<div class="lab" style="margin:16px 0 8px">STATUT</div>' + statusUI(sel) + '</div>';
  }

  const dFr = (iso) => { const [, m, d] = iso.split('-').map(Number); return d + ' ' + MOIS[m - 1].toLowerCase(); };
  const weekRange = (mon) => { const sun = AG.isoOf(AG.addDays(AG.parseIso(mon), 6)); const [, m1, d1] = mon.split('-').map(Number), [, m2, d2] = sun.split('-').map(Number); return m1 === m2 ? 'du ' + d1 + ' au ' + d2 + ' ' + MOIS[m2 - 1].toLowerCase() : 'du ' + dFr(mon) + ' au ' + dFr(sun); };
  const recRefs = () => { const r = {}; S.entries.forEach((e) => { if (e.kind === 'statut' && !e.del && e.statut === 'RR' && e.type) r[e.type] = e.date; }); return r; };
  const recFor = (y) => AG.recup(y, { hol: holidays(y), st: (d) => cgOf(d) === 'GEN' ? 'RR' : statutOf(d), act: (iso) => dayEntries(iso, ['activite', 'rdv']).length > 0, refs: recRefs(), today: todayIso, start: AG.REC_START });
  const credLabel = (x) => x.g === 'F' ? 'Jour férié : ' + (x.nom || dFr(x.iso)) + (x.iso ? ' (' + dFr(x.iso) + ')' : '') : 'Semaine ' + AG.isoWeekNo(x.iso) + ' · ' + weekRange(x.iso) + (x.k > 1 ? ' (' + x.k + 'e repos)' : '');
  const credSub = (x) => x.orphan ? 'Ce crédit n\'existe plus (semaine ou jour modifié)' : x.g === 'F' ? (x.auto === 'conge' ? 'Pendant une permission : pris le jour J' : x.auto === 'maladie' ? 'Semaine d\'arrêt maladie : rien à récupérer' : x.auto === 'weekend' ? 'Week-end en semaine de permission : pris le jour J' : x.auto === 'repos' ? 'Repos hebdomadaire déjà complet : pris le jour J' : x.how === 'ACT' ? 'Activité / rendez-vous' : x.how === 'BLANC' ? 'Jour travaillé (case blanche)' : CATS[x.how === 'P' ? 'PERM' : x.how].n) : 'Repos hebdomadaire non pris';
  const ORDER = { F: 0, H: 1 };
  const recSorted = (y) => recFor(y).sort((a, b) => ORDER[a.g] - ORDER[b.g] || (a.iso || '').localeCompare(b.iso || '') || (a.k || 0) - (b.k || 0));

  function statusUI(date) {
    const code = statutOf(date);
    const po = permsOn(), perm = isPerm(code), open = perm || S.permOpen === date;
    const chips = CHIPS.map(([k, n]) => { const on = k === '_perm' ? open : code === k; return '<button class="chip' + (on ? ' on' : '') + '" style="' + (on ? (k === '_perm' ? 'background:#4F7DFF;color:#fff' : chipStyle(k)) : '') + '" data-act="statut" data-code="' + k + '">' + n + '</button>'; }).join('');
    const se = statutEntry(date);
    let panel = '';
    if (open) {
      if (po.length > 1) panel += '<div class="permbox">' + po.map((k) => '<label class="pc"><input type="checkbox" data-act="permType" data-code="' + k + '"' + (code === k ? ' checked' : '') + '><span>' + esc(CATS[k].n) + '</span><i class="pb" style="' + chipStyle(k) + '">' + esc(CATS[k].s) + '</i></label>').join('') + '</div>';
      if (perm) {
        const pr = PRESETS[code] || [];
        panel += '<div class="permbox"><div class="lab" style="margin:0 0 6px">HORAIRE</div><div class="row2"><div class="field"><label for="h-d">De</label><input class="inp" type="time" id="h-d" data-h="debut" value="' + esc(se ? se.debut : '') + '"></div><div class="field"><label for="h-f">À</label><input class="inp" type="time" id="h-f" data-h="fin" value="' + esc(se ? se.fin : '') + '"></div></div>' +
          (pr.length ? '<div class="chips" style="margin-top:6px">' + pr.map((p, i) => '<button class="chip" style="height:36px;font-size:13px" data-act="preset" data-i="' + i + '">' + p[0] + '</button>').join('') + '</div>' : '') + '</div>';
      }
    }
    if (code === 'F') panel += seChoix(seOf(date), 'cgType');
    if (code === 'C') panel += cgChoix(cgOf(date), 'cgType', +date.slice(0, 4), date);
    if (code === 'RR') {
      const cur = se && se.type || '', y0 = +date.slice(0, 4);
      const opts = recSorted(y0 - 1).concat(recSorted(y0)).filter((x) => !x.used || x.used === date);
      // Les CFC se posent par Permission depuis la 3.1 ; un RR déjà rattaché à un CFC reste affiché tel quel.
      const anc = cur === 'CFC' ? ['CFC', 'Les CFC se posent'] : /^G:/.test(cur) ? ['Sainte-Geneviève ' + cur.slice(2), 'La Sainte-Geneviève se pose'] : null;
      const cfcOpt = anc ? '<label class="pc"><input type="radio" name="rec" data-act="recRef" data-id="' + esc(cur) + '" checked><span>' + esc(anc[0]) + '<div style="font-size:12px;color:var(--muted)">Ancienne saisie. ' + anc[1] + ' maintenant par Congé / permission.</div></span></label>' : '';
      panel += '<div class="permbox"><div class="lab" style="margin:6px 0 4px">JOUR RÉCUPÉRÉ</div>' + cfcOpt + (opts.length ? opts.map((x) => '<label class="pc"><input type="radio" name="rec" data-act="recRef" data-id="' + esc(x.id) + '"' + (cur === x.id ? ' checked' : '') + '><span>' + esc(credLabel(x)) + '<div style="font-size:12px;color:var(--muted)">' + esc(credSub(x)) + '</div></span></label>').join('') : (cfcOpt ? '' : '<div style="font-size:13px;color:var(--muted);padding:6px 0">Aucun jour à récupérer pour l\'instant.</div>')) +
        (cur ? '<button class="chip" style="height:34px;font-size:13px;margin-top:6px" data-act="recClear">Ne rien rattacher</button>' : '') + '</div>';
    }
    return '<div class="chips">' + chips + '</div>' + panel +
      '<div class="row2" style="margin-top:10px">' + (code ? '<button class="btn" data-act="statut" data-code="">✕ Effacer le statut</button>' : '') + '<button class="btn" data-act="openPer">📅 Plusieurs jours…</button></div>';
  }

  /* Heures : outils d'affichage seulement (durées et créneaux libres de la frise du jour). */
  const toMin = (h) => { const x = /^(\d{1,2}):(\d{2})$/.exec(h || ''); return x ? +x[1] * 60 + +x[2] : null; };
  const fmtHM = (n) => AG.pad(Math.floor(n / 60)) + ':' + AG.pad(n % 60);
  const fmtDur = (n) => n < 60 ? n + ' min' : Math.floor(n / 60) + ' h' + (n % 60 ? ' ' + AG.pad(n % 60) : '');
  const hSpan = (d, fin) => { const a = toMin(d), b = toMin(fin); if (a === null) return ''; if (b === null) return d; return d + ' – ' + fin + ' · ' + fmtDur(b >= a ? b - a : b + 1440 - a); };

  function viewDay() {
    const date = S.date, [y, m, d] = date.split('-').map(Number), code = statutOf(date), hh = holidays(y)[date], se = statutEntry(date);
    const card = (e) => {
      const una = [e.cu, e.np, e.an].filter(Boolean).join('/'), rdv = e.kind === 'rdv', when = hSpan(e.debut, e.fin);
      const lines = rdv ? [[e.nom, una ? 'UNA ' + una : ''].filter(Boolean).join(' · '), e.detail].filter(Boolean) : [];
      return '<button class="tlc ' + (rdv ? 'rv' : 'ac') + '" data-act="editEntry" data-id="' + esc(e.id) + '"><div class="tlh"><span>' + esc(rdv ? e.type : (e.detail || 'Activité')) + '</span>' + (rdv ? '<span class="tag">RDV</span>' : '') + '</div>' +
        (when ? '<div class="tls">' + esc(when) + '</div>' : '') + lines.map((l) => '<div class="tls">' + esc(l) + '</div>').join('') + '</button>';
    };
    const row = (t, cls, inner, node) => '<div class="tli' + (cls ? ' ' + cls : '') + '"><div class="tlt">' + t + '</div><div class="tln"><i' + (node ? ' style="' + node + '"' : '') + '></i></div>' + inner + '</div>';
    const all = dayEntries(date, ['activite', 'rdv']), timed = all.filter((e) => toMin(e.debut) !== null), loose = all.filter((e) => toMin(e.debut) === null), rows = [];
    if (code) rows.push(row(se && toMin(se.debut) !== null ? esc(se.debut) : '', 'st', '<div class="tlc" style="background:' + CATS[code].c + ';color:' + (CATS[code].t === '#FF3B30' ? '#FFFFFF' : CATS[code].t) + ';box-shadow:none"><div class="tlh"><span>' + esc(code === 'A' ? labelOf(date) : nomTxt(date)) + '</span></div><div class="tls" style="color:inherit;opacity:.88">' + (se && toMin(se.debut) !== null ? esc(hSpan(se.debut, se.fin)) : 'Toute la journée') + '</div></div>', 'background:' + CATS[code].c + ';border-color:' + CATS[code].c));
    loose.forEach((e) => rows.push(row('—', '', card(e))));
    // Créneaux libres : seulement entre deux entrées dont on connaît la fin et le début, à partir de 30 minutes.
    let end = null, unknown = false, stop = false;
    timed.forEach((e) => {
      const a = toMin(e.debut), b = toMin(e.fin);
      if (!stop && !unknown && end !== null && a - end >= 30) rows.push(row('', 'free', '<div class="tlf">Créneau libre · ' + fmtHM(end) + ' – ' + esc(e.debut) + ' · ' + fmtDur(a - end) + '</div>'));
      rows.push(row(esc(e.debut), '', card(e)));
      unknown = b === null; if (b !== null && b < a) stop = true;
      end = Math.max(end === null ? a : end, b !== null && b >= a ? b : a);
    });
    const note = S.entries.get('no-' + date); const noteTxt = note && !note.del ? note.detail : '';
    // Le choix du statut est replié derrière la pastille de la carte du jour : un toucher l'ouvre (pour ce jour seulement).
    const stOpen = S.stOpen === date;
    const stBtn = '<button class="badge stbtn' + (code ? '' : ' none') + '" style="' + (code ? chipStyle(code) : '') + '" data-act="stToggle" aria-expanded="' + stOpen + '" aria-label="' + (code ? esc(nomTxt(date)) + '. Changer le statut du jour' : 'Choisir un statut pour ce jour') + '">' + esc(code ? codeTxt(date) + ' · ' + courtTxt(date) : 'Choisir un statut') + ' <span aria-hidden="true">' + (stOpen ? '▴' : '▾') + '</span></button>';
    return hd('<button data-act="backMonth" class="eb">‹ ' + MOIS[m - 1] + ' ' + y + '</button>', fmtLong(date).replace(/^./, (c) => c.toUpperCase()), gear) +
      '<div class="sec"><div class="daycard"><div class="dtile"><span>' + JOURS[AG.dow(y, m, d)].slice(0, 3).toUpperCase() + '</span><b>' + d + '</b></div><div class="dinfo"><b>' + MOIS[m - 1] + ' ' + y + '</b><span>Semaine ' + isoWeek(y, m, d) + '</span></div>' + stBtn + '</div></div>' +
      (hh ? '<div class="banner">Jour férié : ' + esc(hh.nom) + '</div>' : '') +
      (stOpen ? '<div class="sec"><div class="lab">STATUT DU JOUR</div>' + statusUI(date) + '</div>' : '') +
      '<div class="sec"><div class="lab">PLANNING DE LA JOURNÉE</div><div class="tline">' + (rows.join('') || '<div class="tlempty">Rien de prévu.</div>') + '</div>' +
      '<div class="row2"><button class="btn" data-act="newRdv">+ Rendez-vous</button><button class="btn" data-act="newAct">+ Activité</button></div></div>' +
      '<div class="sec"><div class="lab">NOTES</div><textarea class="inp" id="note" placeholder="Écrire ici…">' + esc(noteTxt) + '</textarea></div>';
  }
  function isoWeek(y, m, d) {
    const dt = new Date(Date.UTC(y, m - 1, d)); const day = (dt.getUTCDay() + 6) % 7; dt.setUTCDate(dt.getUTCDate() - day + 3);
    const fy = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4)); return 1 + Math.round(((dt - fy) / 86400000 - 3 + ((fy.getUTCDay() + 6) % 7)) / 7);
  }

  const perDays = (per) => {
    const out = []; if (!per.from || !per.to || per.to < per.from) return out;
    let t = Date.parse(per.from + 'T00:00:00Z'); const end = Date.parse(per.to + 'T00:00:00Z');
    for (; t <= end && out.length < 400; t += 86400000) {
      const d = new Date(t), iso = AG.iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      if (per.skipWe && AG.dow(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()) >= 5) continue;
      out.push(iso);
    }
    return out;
  };
  /* Permission sur plusieurs jours : jours décomptés et solde après la saisie, calculés avant d'enregistrer. */
  function perBilan(P, days) {
    const over = new Map(days.map((d) => [d, { code: 'C', type: P.type }])), set = permTypes(over)[P.type || 'A'], n = days.filter((d) => set.has(d)).length, v = days.length ? resteType(P.type, +P.to.slice(0, 4), over) : null;
    return '<br>' + n + ' jour' + (n > 1 ? 's' : '') + ' décompté' + (n > 1 ? 's' : '') + (v === null ? '.' : ', ' + jrs(v) + ' ensuite.' + (v < 0 ? ' <b style="color:#FCA5A5">Le solde est dépassé.</b>' : ''));
  }
  function viewPer() {
    const P = S.per, days = perDays(P), erase = P.code === '-';
    const chips = permsOn().map((k) => [k, CATS[k].n]).concat(CHIPS.slice(1)).map(([k, n]) => '<button class="chip' + (P.code === k ? ' on' : '') + '" style="' + (P.code === k ? chipStyle(k) : '') + '" data-act="perCode" data-code="' + k + '">' + n + '</button>').join('') +
      '<button class="chip' + (erase ? ' on' : '') + '" style="' + (erase ? 'background:#52525B' : '') + '" data-act="perCode" data-code="-">✕ Effacer</button>';
    const msg = P.to < P.from ? 'La date de fin est avant la date de début.' : !P.code ? 'Choisis un statut.' : days.length + ' jour' + (days.length > 1 ? 's' : '') + (erase ? ' à effacer' : ' à enregistrer') + (days.length >= 400 ? ' (maximum)' : '') + '.' + (P.code === 'C' ? perBilan(P, days) : '');
    const ok = P.code && days.length > 0 && P.to >= P.from;
    return '<div class="top" style="padding-bottom:0"><button data-act="cancelPer" style="height:44px;font-size:14px;font-weight:600;color:#8FB0FF">‹ Retour</button><div>' + pill() + '</div></div>' +
      '<div class="sec" style="padding-top:0"><div class="title">Saisir sur plusieurs jours</div></div>' +
      '<div class="sec"><div class="lab">STATUT</div><div class="chips">' + chips + '</div>' + (P.code === 'C' ? cgChoix(P.type, 'perType', +P.from.slice(0, 4), P.from === P.to ? P.from : '') : P.code === 'F' ? seChoix(P.type, 'perType') : '') + '</div>' +
      '<div class="sec"><div class="row2"><div class="field"><label for="p-from">Du</label><input class="inp" type="date" id="p-from" data-p="from" value="' + P.from + '"></div>' +
      '<div class="field"><label for="p-to">Au (inclus)</label><input class="inp" type="date" id="p-to" data-p="to" value="' + P.to + '"></div></div>' +
      '<label style="display:flex;align-items:center;gap:10px;font-size:14px;margin:6px 0 12px;min-height:44px"><input type="checkbox" data-act="perWe" ' + (P.skipWe ? 'checked' : '') + ' style="width:22px;height:22px"> Ne pas toucher les samedis et dimanches</label>' +
      '<div class="card" style="padding:12px 16px;font-size:14px;margin-bottom:12px">' + msg + '</div>' +
      '<div class="row2"><button class="btn" data-act="cancelPer">Annuler</button><button class="btn pri" data-act="applyPer" style="flex:1.4;' + (ok ? '' : 'opacity:.4') + '">' + (erase ? 'Effacer' : 'Appliquer') + '</button></div></div>';
  }
  async function applyPer() {
    const P = S.per, days = perDays(P);
    if (!P.code || !days.length) return;
    const code = P.code === '-' ? '' : P.code;
    for (const d of days) await setStatut(d, code, undefined, undefined, code === 'C' || code === 'F' ? P.type : '');
    S.date = P.from; S.y = +P.from.slice(0, 4); S.m = +P.from.slice(5, 7); S.view = S.perBack || 'mois'; S.per = null;
    toast(days.length + ' jour' + (days.length > 1 ? 's' : '') + (code ? ' enregistré' : ' effacé') + (days.length > 1 ? 's' : '') + '.');
  }
  function viewForm() {
    const f = S.form, rdv = f.kind === 'rdv';
    const types = TYPES.map((t) => '<button class="chip' + (f.type === t ? ' on' : '') + '" style="' + (f.type === t ? 'background:#312E81' : '') + '" data-act="setType" data-type="' + t + '">' + t + '</button>').join('');
    const inp = (k, label, attrs) => '<div class="field"><label for="f-' + k + '">' + label + '</label><input class="inp" id="f-' + k + '" data-f="' + k + '" value="' + esc(f[k]) + '" ' + (attrs || '') + '></div>';
    return '<div class="top" style="padding-bottom:0"><button data-act="cancelForm" style="height:44px;font-size:14px;font-weight:600;color:#8FB0FF">‹ ' + fmtLong(f.date) + '</button><div>' + pill() + '</div></div>' +
      '<div class="sec" style="padding-top:0"><div class="title">' + (f.id ? 'Modifier' : 'Nouveau') + (rdv ? ' rendez-vous' : 'e activité') + '</div></div>' +
      (rdv ? '<div class="sec"><div class="lab">TYPE</div><div class="chips">' + types + '</div>' +
        (f.type === 'Autre' ? '<div style="margin-top:10px">' + inp('typeLibre', 'Préciser le type', 'placeholder="Type libre…"') + '</div>' : '') + '</div>' : '') +
      '<div class="sec"><div class="row2">' + inp('debut', 'Début', 'type="time"') + inp('fin', 'Fin', 'type="time"') + '</div></div>' +
      (rdv ? '<div class="sec"><div class="lab">PERSONNE CONCERNÉE</div>' + inp('nom', 'Nom', 'placeholder="NOM Prénom" autocomplete="off"') + '</div>' +
        '<div class="sec"><div class="lab">UNA</div><div class="row2" style="gap:8px">' + inp('cu', 'Code unité', 'inputmode="numeric" placeholder="000" autocomplete="off"') + inp('np', 'N° de procédure', 'inputmode="numeric" placeholder="00000" autocomplete="off"') + inp('an', 'Année', 'inputmode="numeric" placeholder="' + f.date.slice(0, 4) + '" maxlength="4" autocomplete="off"') + '</div></div>' : '') +
      '<div class="sec"><div class="field"><label for="f-detail">' + (rdv ? 'Remarque (facultatif)' : 'Activité') + '</label><textarea class="inp" id="f-detail" data-f="detail" style="height:64px">' + esc(f.detail) + '</textarea></div>' +
      '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">Hors réseau, c\'est gardé dans le téléphone et envoyé au retour du réseau.</div>' +
      '<div class="row2"><button class="btn" data-act="cancelForm">Annuler</button><button class="btn pri" data-act="saveForm" style="flex:1.4">Enregistrer</button></div>' +
      (f.id ? '<div class="sp"></div><button class="btn warn" data-act="delEntry">' + (S.confirmDel ? 'Confirmer la suppression' : 'Supprimer') + '</button>' : '') + '<div class="err" style="margin-top:8px">' + esc(S.err) + '</div></div>';
  }

  /* Reliquat reporté de l'année précédente : calculé, ou saisi à la main (prioritaire).
     L'année où le solde a été saisi, il est déjà dans ce solde : on propose alors le report vers l'année suivante. */
  function relField() {
    const c = cfg(), cy = +todayIso.slice(0, 4), y = c.s !== null && c.sd.slice(0, 4) === String(cy) ? cy + 1 : cy, r = Object.assign({}, c.r), v = r[y]; delete r[y];
    const auto = AG.soldePerm(Object.assign({}, c, { r }), permTypes().A, y);
    return '<div class="field"><label for="cf-r">Reliquat de ' + (y - 1) + ' reporté sur ' + y + ' (jours)</label><input class="inp" type="number" inputmode="decimal" step="0.5" id="cf-r" data-act="relSet" data-y="' + y + '" value="' + (v === undefined ? '' : esc(v)) + '" placeholder="' + (auto ? 'Calculé : ' + auto.report : '') + '"><div style="font-size:12px;color:var(--muted);margin-top:4px">' + (v !== undefined && auto ? 'Calculé par l\'appli : ' + auto.report + '. ' : '') + 'Laisse vide pour le transfert automatique, ou saisis le chiffre exact.</div></div>';
  }
  function viewSettings() {
    const n = S.pending.size;
    return '<div class="top"><button data-act="closeSettings" style="height:44px;font-size:14px;font-weight:600;color:#8FB0FF">‹ Retour</button>' + pill() + '</div>' +
      '<div class="sec" style="padding-top:0"><div class="title">Réglages</div></div>' +
      '<div class="set"><h3>TERRITOIRE</h3><div style="font-size:13px;color:var(--muted);margin-bottom:8px">Sert aux jours fériés et à la photo de l\'écran de connexion.</div><div class="field"><label for="terr">Territoire</label><select class="inp" id="terr" data-act="terr">' + AG.TERRITOIRES.map((t) => '<option' + (t === S.territoire ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
      '<label style="font-size:13px;display:flex;gap:8px;align-items:center"><input type="checkbox" id="loc" data-act="loc"' + (S.local ? ' checked' : '') + '> Montrer les usages locaux (jours gras en Guyane)</label></div>' +
      '<div class="set"><h3>AFFICHAGE DU CALENDRIER</h3><div class="chips">' + [['plein', 'Cases colorées'], ['discret', 'Indicateurs discrets']].map(([k, l]) => '<button class="chip' + (S.mmode === k ? ' on' : '') + '" style="' + (S.mmode === k ? 'background:#4F7DFF' : '') + '" aria-pressed="' + (S.mmode === k) + '" data-act="mmode" data-v="' + k + '">' + l + '</button>').join('') + '</div>' +
      '<div style="font-size:13px;color:var(--muted);margin-top:8px">Cases colorées : toute la case prend la couleur du statut. Indicateurs discrets : fond neutre et pastille de couleur. Ce choix ne change aucune donnée.</div></div>' +
      '<div class="set"><h3>COULEURS DES STATUTS</h3><div style="font-size:13px;color:var(--muted);margin-bottom:6px">Touche un carré de couleur pour le changer. Les codes et leur signification ne changent pas. Ce choix reste sur ce téléphone.</div>' +
      Object.keys(CATS).map((k) => '<label class="colrow"><i class="pb" style="' + chipStyle(k) + '">' + esc(CATS[k].s) + '</i><span>' + esc(CATS[k].n) + '</span><input type="color" data-act="col" data-code="' + k + '" value="' + CATS[k].c.toLowerCase() + '" aria-label="Couleur de ' + esc(CATS[k].n) + '"></label>').join('') +
      (Object.keys(S.colors).length ? '<button class="btn" style="margin-top:10px" data-act="colReset">Rétablir les couleurs d\'origine</button>' : '') + '</div>' +
      '<div class="set"><h3>SOLDES (À RÉGLER TOI-MÊME)</h3><div style="font-size:13px;color:var(--muted);margin-bottom:8px">Saisis ce qu\'il te reste aujourd\'hui. L\'appli déduit ensuite les jours pris et ajoute le droit annuel chaque 1er janvier. Laisse vide ce que tu n\'as pas : CFC et éloignement ne sont proposés que si leur solde est renseigné.</div>' +
      '<div class="field"><label for="cf-s">Jours de permission restants à prendre</label><input class="inp" type="number" inputmode="decimal" step="0.5" id="cf-s" data-act="cfgSet" data-k="s" value="' + (cfg().s === null ? '' : esc(cfg().s)) + '"></div>' +
      '<div class="field"><label for="cf-q">Droit annuel de permission (jours)</label><input class="inp" type="number" inputmode="decimal" id="cf-q" data-act="cfgSet" data-k="q" value="' + esc(cfg().q) + '"></div>' + relField() +
      '<div class="field"><label for="cf-c">CFC restants à prendre</label><input class="inp" type="number" inputmode="decimal" step="0.5" id="cf-c" data-act="cfgSet" data-k="c" value="' + (cfg().c === null ? '' : esc(cfg().c)) + '"></div>' +
      '<div class="field"><label for="cf-e">Permissions d\'éloignement restantes à prendre</label><input class="inp" type="number" inputmode="decimal" step="0.5" id="cf-e" data-act="cfgSet" data-k="e" value="' + (cfg().e === null ? '' : esc(cfg().e)) + '"></div>' +
      ([['s', 'sd', 'annuelles'], ['c', 'cd', 'CFC'], ['e', 'ed', 'éloignement']].filter((x) => cfg()[x[0]] !== null && cfg()[x[1]]).map((x, i) => (i ? ', ' : '<div style="font-size:12px;color:var(--muted)">Soldes saisis : ') + x[2] + ' le ' + dFr(cfg()[x[1]])).join('') || '<div>') + '</div></div>' +
      '<div class="set"><h3>TYPES DE PERMANENCE</h3><div style="font-size:13px;color:var(--muted);margin-bottom:8px">Coche ceux que tu veux voir. Un seul coché : le bouton Permanence s\'applique directement.</div>' +
      PERM_TYPES.map((k) => '<label class="pc"><input type="checkbox" data-act="permSet" data-code="' + k + '"' + (permsOn().includes(k) ? ' checked' : '') + '><span>' + esc(k === 'PERM' ? 'Permanence simple (Perm)' : CATS[k].n) + '</span><i class="pb" style="' + chipStyle(k) + '">' + esc(CATS[k].s) + '</i></label>').join('') + '</div>' +
      '<div class="set"><h3>SYNCHRONISATION</h3><div style="font-size:13px;color:var(--muted);margin-bottom:10px">' + (n ? n + ' modification(s) en attente d\'envoi.' : S.sync === 'off' ? 'La dernière synchronisation a échoué' + (S.syncInfo ? ' (' + esc(S.syncInfo) + ')' : '') + '.' : 'Tout est envoyé dans le Sheet.') + '</div>' +
      '<div class="row2"><button class="btn" data-act="syncNow">Synchroniser</button><button class="btn" data-act="reauth">Connexion Google</button></div></div>' +
      '<div class="set"><h3>MOT DE PASSE</h3><div class="field"><input class="inp" id="op" type="password" placeholder="Mot de passe actuel" autocomplete="current-password"></div><div class="field"><input class="inp" id="np2" type="password" placeholder="Nouveau mot de passe (10 caractères minimum)" autocomplete="new-password"></div>' +
      '<button class="btn" data-act="chgPw">Changer le mot de passe</button><div class="err" style="margin-top:8px">' + esc(S.err) + '</div></div>' +
      '<div class="set"><button class="btn pri" data-act="lock">Verrouiller maintenant</button></div>' + (S.bad ? '<div class="sub">' + S.bad + ' ligne(s) illisible(s) ignorée(s).</div>' : '') +
      '<div class="sub" style="padding-top:14px">Territoire et option sont gardés sur ce téléphone.<br>Agenda, version ' + VERSION + '</div>';
  }

  function render() {
    let html;
    if (S.phase !== 'app') html = (['signin', 'unlock'].includes(S.phase) ? majBar() : '') + viewLock();
    else if (S.view === 'form') html = '<div class="main">' + viewForm() + '</div>';
    else if (S.view === 'settings') html = '<div class="main">' + viewSettings() + '</div>';
    else if (S.view === 'periode' && S.per) html = '<div class="main">' + viewPer() + '</div>';
    else {
      const v = S.view === 'annee' ? viewYear() : S.view === 'jour' ? viewDay() : S.view === 'compteurs' ? viewCompteurs() : viewMonth();
      const sheet = S.monSel && !['annee', 'jour', 'compteurs'].includes(S.view) ? monthSheet() : '';
      html = '<div class="main' + (sheet ? ' hasSheet' : '') + '">' + majBar() + v + '</div>' + sheet + '<div class="tabs">' + [['annee', 'Année'], ['mois', 'Mois'], ['jour', 'Jour'], ['compteurs', 'Compteurs']].map(([k, n]) => '<button class="' + (S.view === k ? 'on' : '') + '" data-act="tab" data-v="' + k + '">' + n + '</button>').join('') + '</div>';
    }
    const ids = ['pw', 'pw1', 'pw2', 'rc', 'op', 'np2'], sig = S.phase + '|' + S.view, saved = {};
    if (sig === S._sig) ids.forEach((id) => { const el = document.getElementById(id); if (el && el.value) saved[id] = el.value; });
    S._sig = sig;
    const ms = app.querySelector('.main'); const st = ms ? ms.scrollTop : 0;
    const bs = app.querySelector('.bsheet'); const bst = bs ? bs.scrollTop : 0;
    app.innerHTML = html + (S.toast ? '<div class="toast">' + esc(S.toast) + '</div>' : '');
    const ms2 = app.querySelector('.main'); if (ms2 && S.keepScroll) ms2.scrollTop = st;
    const bs2 = app.querySelector('.bsheet');
    if (bs2) {
      if (S.keepScroll) bs2.scrollTop = bst;
      const c = app.querySelector('.mc.sel');
      if (c && ms2) { const over = c.getBoundingClientRect().bottom + 10 - bs2.getBoundingClientRect().top; if (over > 0) ms2.scrollTop += over; }
    }
    Object.keys(saved).forEach((id) => { const el = document.getElementById(id); if (el) el.value = saved[id]; });
  }

  /* ---------- Actions ---------- */
  const val = (id) => (document.getElementById(id) || {}).value || '';
  function fail(msg) { S.err = msg; render(); }
  const openForm = (kind, e) => {
    const base = e ? Object.assign({}, e) : { id: null, kind, date: S.date, type: '', debut: '', fin: '', detail: '', nom: '', cu: '', np: '', an: '' };
    let typeLibre = '';
    if (base.type && base.type.startsWith('Autre : ')) { typeLibre = base.type.slice(8); base.type = 'Autre'; }
    S.form = Object.assign(base, { typeLibre }); S.err = ''; S.confirmDel = false; S.view = 'form'; S.keepScroll = false; render();
  };
  async function saveForm() {
    const f = S.form;
    if (f.kind === 'rdv' && !f.type) return fail('Choisis un type de rendez-vous.');
    if (f.kind === 'rdv' && f.type === 'Autre' && !f.typeLibre.trim()) return fail('Précise le type de rendez-vous.');
    if (f.kind === 'activite' && !f.detail.trim()) return fail('Décris l\'activité.');
    const e = Object.assign({}, f, { id: f.id || (f.kind === 'rdv' ? 'rv-' : 'ac-') + AG.uuid(), del: false });
    e.type = f.kind === 'rdv' ? (f.type === 'Autre' ? 'Autre : ' + f.typeLibre.trim() : f.type) : '';
    delete e.typeLibre;
    await saveEntry(e); S.view = 'jour'; S.form = null; S.err = ''; S.keepScroll = false; render();
  }

  app.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.f && S.form) S.form[el.dataset.f] = el.value;
  });
  app.addEventListener('focusout', async (ev) => {
    if (ev.target.id === 'note' && S.dk) {
      const txt = ev.target.value.trim(), old = S.entries.get('no-' + S.date);
      if (txt === ((old && !old.del && old.detail) || '')) return;
      await saveEntry({ id: 'no-' + S.date, date: S.date, kind: 'note', detail: txt, del: !txt });
    }
  });
  app.addEventListener('change', async (ev) => {
    const el = ev.target, a = el.dataset && el.dataset.act;
    if (a === 'terr') { S.territoire = el.value; await kvSet('territoire', el.value); render(); }
    if (a === 'col') { const m = Object.assign({}, S.colors); m[el.dataset.code] = el.value; applyColors(m); await kvSet('colors', S.colors); S.keepScroll = true; render(); }
    if (a === 'loc') { S.local = el.checked; await kvSet('local', el.checked); render(); }
    if (el.dataset && el.dataset.p && S.per) { S.per[el.dataset.p] = el.value; if (el.dataset.p === 'from' && S.per.to < el.value) S.per.to = el.value; if (S.per.type === 'GEN' && (S.per.from !== S.per.to || !AG.genOuverte(S.per.from) || genDates(+S.per.from.slice(0, 4)).some((d) => d !== S.per.from))) S.per.type = ''; S.keepScroll = true; render(); }
    if (a === 'cfgSet') { const k = el.dataset.k, v = el.value === '' ? null : +el.value; const p = {}; p[k] = v; if (k === 's') p.sd = todayIso; if (k === 'c') p.cd = todayIso; if (k === 'e') p.ed = todayIso; await saveCfg(p); S.keepScroll = true; render(); }
    if (a === 'relSet') { const r = Object.assign({}, cfg().r); if (el.value === '') delete r[el.dataset.y]; else r[el.dataset.y] = +el.value; await saveCfg({ r }); S.keepScroll = true; render(); }
    if (a === 'recRef') { const e = statutEntry(S.date); if (e) { S.keepScroll = true; await saveEntry(Object.assign({}, e, { type: el.dataset.id })); render(); } }
    if (a === 'cgType') { const e = statutEntry(S.date); if (e) { S.keepScroll = true; await saveEntry(Object.assign({}, e, { type: el.dataset.id })); render(); } }
    if (a === 'perType' && S.per) { S.per.type = el.dataset.id; S.keepScroll = true; render(); }
    if (a === 'permType') { const k = el.dataset.code; S.keepScroll = true; if (el.checked) await setStatut(S.date, k); else await setStatut(S.date, ''); S.permOpen = S.date; render(); }
    if (a === 'permSet') { const k = el.dataset.code, cur = permsOn(); await savePerms(el.checked ? PERM_TYPES.filter((x) => cur.includes(x) || x === k) : cur.filter((x) => x !== k)); S.keepScroll = true; render(); }
    if (el.dataset && el.dataset.h) { const e = statutEntry(S.date); if (e) { const n = Object.assign({}, e); n[el.dataset.h] = el.value; await saveEntry(n); S.keepScroll = true; render(); } }
    if (a === 'perWe' && S.per) { S.per.skipWe = el.checked; S.keepScroll = true; render(); }
  });
  let tx = 0, ty = 0, tHead = false;
  const closeSheet = () => { if (!S.monSel) return; S.monSel = false; S.keepScroll = true; render(); };
  app.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; tHead = !!e.target.closest('.bshead'); }, { passive: true });
  app.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (tHead) { tHead = false; if (dy > 50 && dy > Math.abs(dx)) closeSheet(); return; } // glisser l'en-tête de la fiche vers le bas la ferme
    if (S.view !== 'mois' || S.phase !== 'app' || e.target.closest('input,textarea,select,.permbox,.bsheet')) return;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) { S.monSel = false; S.m += dx < 0 ? 1 : -1; if (S.m > 12) { S.m = 1; S.y++; } if (S.m < 1) { S.m = 12; S.y--; } render(); }
  }, { passive: true });
  app.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b) { if (S.monSel && S.phase === 'app' && !ev.target.closest('.bsheet,.tabs,.toast')) closeSheet(); return; } // toucher à côté ferme la fiche
    if (b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
    const a = b.dataset.act; S.keepScroll = false;
    try {
      if (a === 'tab') { S.monSel = false; S.view = b.dataset.v; if (S.view === 'annee') S.y = +S.date.slice(0, 4); if (S.view === 'compteurs') S.cy = +S.date.slice(0, 4); render(); }
      else if (a === 'settings') { S.view = 'settings'; S.err = ''; render(); }
      else if (a === 'legend') { S.leg = !S.leg; S.keepScroll = true; render(); }
      else if (a === 'closeSettings') { S.view = 'mois'; render(); }
      else if (a === 'cPrev') { S.cy--; render(); } else if (a === 'cNext') { S.cy++; render(); }
      else if (a === 'yPrev') { S.y--; render(); } else if (a === 'yNext') { S.y++; render(); }
      else if (a === 'mPrev') { S.monSel = false; S.m--; if (S.m < 1) { S.m = 12; S.y--; } render(); }
      else if (a === 'mNext') { S.monSel = false; S.m++; if (S.m > 12) { S.m = 1; S.y++; } render(); }
      else if (a === 'closeSheet') closeSheet();
      else if (a === 'colReset') { applyColors(null); await kvSet('colors', {}); S.keepScroll = true; render(); }
      else if (a === 'goMonth') { S.m = +b.dataset.m; S.monSel = false; S.view = 'mois'; render(); }
      else if (a === 'cTab') { S.cTab = b.dataset.v === 'stat' ? 'stat' : 'cpt'; render(); }
      else if (a === 'stToggle') { S.stOpen = S.stOpen === S.date ? '' : S.date; S.keepScroll = true; render(); }
      else if (a === 'mmode') { S.mmode = b.dataset.v === 'discret' ? 'discret' : 'plein'; await kvSet('mmode', S.mmode); S.keepScroll = true; render(); }
      else if (a === 'pickDay') { const same = S.monSel && S.date === b.dataset.date; S.sheetAnim = !S.monSel; S.date = b.dataset.date; S.monSel = !same; S.permOpen = ''; S.keepScroll = true; render(); }
      else if (a === 'goDay') { S.date = b.dataset.date; S.y = +S.date.slice(0, 4); S.m = +S.date.slice(5, 7); S.view = 'jour'; render(); }
      else if (a === 'backMonth') { S.monSel = false; S.y = +S.date.slice(0, 4); S.m = +S.date.slice(5, 7); S.view = 'mois'; render(); }
      else if (a === 'statut') {
        S.keepScroll = true; const c = b.dataset.code;
        if (c === '_perm') { const po = permsOn(); if (po.length === 1 && !isPerm(statutOf(S.date))) await setStatut(S.date, po[0]); else S.permOpen = S.date; }
        else { S.permOpen = ''; if (c !== statutOf(S.date)) await setStatut(S.date, c); }
        render();
      }
      else if (a === 'recClear') { const e = statutEntry(S.date); if (e) { S.keepScroll = true; await saveEntry(Object.assign({}, e, { type: '' })); render(); } }
      else if (a === 'preset') { const e = statutEntry(S.date), p = (PRESETS[e && e.statut] || [])[+b.dataset.i]; if (e && p) { S.keepScroll = true; await saveEntry(Object.assign({}, e, { debut: p[1], fin: p[2] })); render(); } }
      else if (a === 'openPer') { S.per = { from: S.date, to: S.date, code: '', type: '', skipWe: false }; S.perBack = S.view; S.view = 'periode'; render(); }
      else if (a === 'perCode') { if (S.per.code !== b.dataset.code) S.per.type = ''; S.per.code = b.dataset.code; S.keepScroll = true; render(); }
      else if (a === 'cancelPer') { S.view = S.perBack || 'mois'; S.per = null; render(); }
      else if (a === 'applyPer') await applyPer();
      else if (a === 'newRdv') openForm('rdv'); else if (a === 'newAct') openForm('activite');
      else if (a === 'editEntry') openForm(S.entries.get(b.dataset.id).kind, S.entries.get(b.dataset.id));
      else if (a === 'setType') { S.form.type = b.dataset.type; S.keepScroll = true; render(); }
      else if (a === 'cancelForm') { S.view = 'jour'; S.form = null; render(); }
      else if (a === 'saveForm') await saveForm();
      else if (a === 'delEntry') {
        if (!S.confirmDel) { S.confirmDel = true; render(); } else { const e = S.entries.get(S.form.id); await saveEntry(Object.assign({}, e, { del: true })); S.view = 'jour'; S.form = null; S.confirmDel = false; render(); }
      }
      else if (a === 'majGo') { if (!majClic) appliquerMaj(); }
      else if (a === 'syncNow') scheduleSync(0);
      else if (a === 'reauth') { try { await googleSignIn(); S.sync = 'idle'; scheduleSync(0); } catch (e) { toast('Connexion Google impossible (réseau ou annulée).'); } }
      else if (a === 'lock') lock();
      else if (a === 'signin') {
        try { await googleSignIn(); const meta = await api().getMeta(); if (meta.wrapPw) { S.meta = meta; await kvSet('meta', meta); S.phase = 'unlock'; } else S.phase = 'setup'; S.err = ''; }
        catch (e) { S.err = 'Connexion impossible. Vérifie le réseau et la configuration (config.js).'; }
        render();
      }
      else if (a === 'setup') {
        const p1 = val('pw1'), p2 = val('pw2');
        if (p1.length < 10) return fail('10 caractères minimum.'); if (p1 !== p2) return fail('Les deux mots de passe sont différents.');
        S.busy = true; const k = await AG.setupKeys(p1); S.busy = false;
        S.tmp.setup = k; S.tmp.code = k.recoveryCode; S.phase = 'recovery'; S.err = ''; render();
      }
      else if (a === 'recoveryDone') {
        if (!document.getElementById('noted').checked) return fail('Coche la case une fois le code noté.');
        const k = S.tmp.setup; S.meta = k.meta; await kvSet('meta', k.meta);
        try { await api().setMeta(k.meta); } catch (e) { S.metaDirty = true; await kvSet('metaDirty', true); }
        S.tmp.setup = null; S.tmp.code = ''; await afterUnlock(k.dk);
        if (DEMO) await seedDemo();
      }
      else if (a === 'unlock') {
        try { const dk = await AG.unlock(S.meta, val('pw')); await afterUnlock(dk); } catch (e) { fail('Mot de passe incorrect.'); }
      }
      else if (a === 'toReset') { S.phase = 'reset'; S.err = ''; render(); } else if (a === 'toUnlock') { S.phase = 'unlock'; S.err = ''; render(); }
      else if (a === 'reset') {
        if (val('pw1').length < 10) return fail('10 caractères minimum pour le nouveau mot de passe.');
        try {
          S.meta = await AG.changePassword(S.meta, { recoveryCode: val('rc') }, val('pw1')); await kvSet('meta', S.meta); S.metaDirty = true; await kvSet('metaDirty', true);
          await afterUnlock(await AG.unlock(S.meta, val('pw1')));
        } catch (e) { fail('Code de récupération incorrect.'); }
      }
      else if (a === 'chgPw') {
        if (val('np2').length < 10) return fail('10 caractères minimum.');
        try { S.meta = await AG.changePassword(S.meta, { oldPassword: val('op') }, val('np2')); await kvSet('meta', S.meta); S.metaDirty = true; await kvSet('metaDirty', true); S.err = ''; toast('Mot de passe changé.'); scheduleSync(0); S.view = 'mois'; render(); }
        catch (e) { fail('Mot de passe actuel incorrect.'); }
      }
    } catch (e) { console.error(e); fail('Une erreur est survenue : ' + (e.message || e)); }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') closeSheet(); });
  app.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && S.phase !== 'app') { const b = app.querySelector('.btn.pri'); if (b) b.click(); } });

  /* ---------- Démonstration ---------- */
  async function seedDemo() {
    const jobs = [];
    const st = (date, c) => jobs.push(saveEntry({ id: 'st-' + date, date, kind: 'statut', statut: c }));
    const mk = (a, b, c, y, m) => { for (let d = a; d <= b; d++) st(AG.iso(y, m, d), c); };
    mk(6, 6, 'PAM', 2027, 3); mk(7, 7, 'A', 2027, 3); mk(8, 8, 'RR', 2027, 3); mk(10, 10, 'R', 2027, 3); mk(15, 16, 'C', 2027, 3); mk(22, 22, 'RPC', 2027, 3); mk(23, 25, 'F', 2027, 3); mk(27, 27, 'OPJ', 2027, 3); mk(28, 28, 'PERM', 2027, 3); mk(29, 29, 'RR', 2027, 3);
    mk(15, 26, 'C', 2027, 2); mk(2, 20, 'C', 2027, 8); mk(20, 31, 'C', 2027, 12);
    jobs.push(saveEntry({ id: 'rv-demo1', date: '2027-03-06', kind: 'rdv', type: 'Audition témoin', debut: '14:00', fin: '15:00', nom: 'NOM Prénom', cu: '000', np: '00000', an: '2027', detail: '' }));
    jobs.push(saveEntry({ id: 'ac-demo1', date: '2027-03-06', kind: 'activite', debut: '08:00', fin: '09:00', detail: 'Prise de permanence' }));
    jobs.push(saveEntry({ id: 'ac-demo2', date: '2027-03-06', kind: 'activite', debut: '17:00', fin: '18:00', detail: 'Compte rendu et passation' }));
    await Promise.all(jobs); render();
  }

  /* ---------- Mise à jour ----------
     La nouvelle version se télécharge en silence (sw.js) et ne s'applique qu'au clic sur « Mettre à jour ». */
  let majReg = null, majClic = false;
  const majBar = () => S.maj ? '<div class="majbar" role="status"><span>Une nouvelle version est prête.</span><button data-act="majGo">' + (majClic ? 'Un instant…' : 'Mettre à jour') + '</button></div>' : '';
  async function surveillerMaj() {
    const sw = navigator.serviceWorker;
    sw.addEventListener('controllerchange', () => { if (majClic) location.reload(); });
    const r = majReg = await sw.register('sw.js', { updateViaCache: 'none' });
    const voir = () => {
      if (!r.waiting || !sw.controller) return;
      const w = r.waiting, ch = new MessageChannel();
      ch.port1.onmessage = (ev) => {
        if (ev.data === VERSION) { w.postMessage('appliquer'); return; } // page déjà à jour : rien à demander
        S.maj = true; const f = document.activeElement;
        if (!['form', 'settings', 'periode'].includes(S.view) && !(f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) { S.keepScroll = true; render(); }
      };
      w.postMessage('version', [ch.port2]);
    };
    voir();
    r.addEventListener('updatefound', () => { const n = r.installing; if (n) n.addEventListener('statechange', () => { if (n.state === 'installed') voir(); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }
  function appliquerMaj() {
    majClic = true; render();
    if (majReg && majReg.waiting) majReg.waiting.postMessage('appliquer');
    setTimeout(() => location.reload(), 5000); // au cas où le téléphone ne signale pas le changement
  }

  /* ---------- Démarrage ---------- */
  async function boot() {
    render();
    if ('serviceWorker' in navigator && !DEMO && location.protocol !== 'file:') surveillerMaj().catch(() => {});
    DB = await openDb();
    const rows = await P(store('rows', 'readonly').getAll()); rows.forEach((r) => S.rows.set(r.id, r.row));
    (await kvGet('pending') || []).forEach((id) => S.pending.add(id));
    S.meta = await kvGet('meta'); S.metaDirty = !!(await kvGet('metaDirty')); S.perms = parsePerms(S.meta && S.meta.perms);
    S.territoire = (await kvGet('territoire')) || 'Guyane'; const loc = await kvGet('local'); S.local = loc === undefined ? true : !!loc;
    S.mmode = (await kvGet('mmode')) === 'discret' ? 'discret' : 'plein';
    applyColors(await kvGet('colors'));
    if (Q.get('date')) { S.date = Q.get('date'); S.y = +S.date.slice(0, 4); S.m = +S.date.slice(5, 7); }
    if (Q.get('view')) S.view = Q.get('view');
    if (S.pending.size) S.sync = 'off';
    if (S.meta) S.phase = 'unlock'; else S.phase = 'signin';
    if (DEMO && !S.meta && Q.get('fresh') !== '1') {
      const k = await AG.setupKeys('demo'); S.meta = k.meta; await kvSet('meta', k.meta); await api().setMeta(k.meta); S.phase = 'unlock';
      if (Q.get('auto') === '1') { await afterUnlock(k.dk); await seedDemo(); S.sync = 'ok'; render(); }
    } else if (DEMO && Q.get('auto') === '1') { await afterUnlock(await AG.unlock(S.meta, 'demo')); }
    if (Q.get('state') === 'offline') { S.sync = 'off'; }
    render();
  }
  window.__AG_STATE = S;
  boot().catch((e) => { console.error(e); app.innerHTML = '<div class="center"><h1>Erreur</h1><p>' + esc(e.message || e) + '</p></div>'; });
})();
