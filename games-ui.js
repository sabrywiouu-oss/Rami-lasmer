/* حومتنا — الشكبة التونسية + أونو (أونلاين بغرف خاصة + ضد البوت بـ 3 مستويات) */
/* كل لعبة عندها غرفتها وإعداداتها وطاولتها الخاصة، ويشتركو في نفس الـ XP والفلوس والترتيب */
(()=>{
'use strict';

// ====== أماكن صور الكوارط (كي تبعث التصاور نحطوهم هنا مباشرة بلا ما نبدّلو حتى منطق!) ======
// Chkobba keys: 'dinari_1'..'dinari_10', 'coeur_1'..'coeur_10', 'spada_1'..'spada_10', 'trifla_1'..'trifla_10', 'back'
// افتراضياً نربطوها مباشرة بكوارط اللعبة الموجودة أصلاً (بلا ما نعاودو نرفعو نفس التصاور!)
// ترتيب الشكبة التونسية: Dame(Q)=8، Valet(J)=9، Roi(K)=10
const CHK_DEFAULT_IMG = (() => {
  const m = { back: '/cardback_emerald.jpg' };
  const sMap = { dinari: 'diamonds', coeur: 'hearts', spada: 'spades', trifla: 'clubs' };
  for (const [k, s] of Object.entries(sMap)) {
    m[`${k}_1`] = `/ace_of_${s}.png`;
    for (let r = 2; r <= 7; r++) m[`${k}_${r}`] = `/${r}_of_${s}.png`;
    m[`${k}_8`] = `/queen_of_${s}2.png`;
    m[`${k}_9`] = `/jack_of_${s}2.png`;
    m[`${k}_10`] = `/king_of_${s}2.png`;
  }
  return m;
})();
window.CHK_CARD_IMG = Object.assign({}, CHK_DEFAULT_IMG, window.CHK_CARD_IMG || {});
// UNO keys: 'red_0'..'red_9', 'red_skip', 'red_reverse', 'red_draw2', ..., 'wild', 'wild4', 'back'
window.UNO_CARD_IMG = Object.assign({ back: '/uno_back.jpg' }, window.UNO_CARD_IMG || {});
// اكتشاف تلقائي لكوارط شكبة مخصّصة إذا ترفعت في الميزاجور (تعوّض الافتراضي طول)
(() => {
  const applyManifest = map => {
    if (!map || typeof map !== 'object') return false;
    let changed = false;
    for (const p of Object.keys(map)) {
      const m = /^\/((dinari|coeur|spada|trifla)_([1-9]|10)|chk_back)\.(png|jpg)$/.exec(p);
      if (!m) continue;
      const key = m[1] === 'chk_back' ? 'back' : m[1];
      if (window.CHK_CARD_IMG[key] !== p) { window.CHK_CARD_IMG[key] = p; changed = true; }
    }
    if (changed && typeof active !== 'undefined' && active && active.game === 'chkobba' && typeof renderBoard === 'function') {
      try { renderBoard(); } catch (_) {}
    }
    return changed;
  };
  const fromNet = () => fetch('/files.json?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null)
    .then(j => { if (j && j.files) applyManifest(j.files); })
    .catch(() => {});
  if ('caches' in window) {
    caches.open('rami')
      .then(c => c.match('/__files'))
      .then(r => r ? r.json() : null)
      .then(m => { if (m) applyManifest(m); else fromNet(); })
      .catch(fromNet);
  } else {
    fromNet();
  }
})();

const say = m => { try { if (typeof toast === 'function') toast(m); } catch (_) {} };
const I = (n, s = 16) => (window.RLI ? window.RLI(n, s) : '');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const myName = () => {
  try {
    const h = document.querySelector('#hn');
    return String(localStorage.rnm || (typeof S !== 'undefined' && S.name) || (h && h.value) || 'لاعب').trim().slice(0, 12) || 'لاعب';
  } catch (_) { return 'لاعب'; }
};
const getKey = () => {
  try {
    let k = JSON.parse(localStorage.skey || 'null');
    if (!k || String(k).length < 32) {
      k = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      localStorage.skey = JSON.stringify(k);
    }
    return String(k);
  } catch (_) { return '0'.repeat(32); }
};
const shuffle = a => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
};
const flash = txt => {
  const d = document.createElement('div');
  d.className = 'xg-flash';
  d.textContent = txt;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1450);
};

// ====== رسم الكوارط (يدعم الصور الخارجية تلقائياً، وإلا يرسم SVG فخم) ======
const CHK_SUIT_META = {
  dinari: { label: 'ديناري', col: '#d49a16', svg: '<circle cx="50" cy="50" r="28" fill="#facc15" stroke="#92400e" stroke-width="5"/><circle cx="50" cy="50" r="18" fill="none" stroke="#fef08a" stroke-width="2.5"/><path d="M50 32l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z" fill="#b45309"/>' },
  coeur: { label: 'كور', col: '#c81e3a', svg: '<path d="M50 82C16 58 10 38 22 24c10-12 24-4 28 10 4-14 18-22 28-10 12 14 6 34-28 58z" fill="#dc2626" stroke="#7f1d1d" stroke-width="3"/>' },
  spada: { label: 'سبادة', col: '#1e293b', svg: '<path d="M50 14L72 52c8 14-2 26-14 20 0 8 4 12 10 16H32c6-4 10-8 10-16-12 6-22-6-14-20L50 14z" fill="#0f172a"/>' },
  trifla: { label: 'تريفل', col: '#0f5132', svg: '<circle cx="50" cy="30" r="18" fill="#14532d"/><circle cx="31" cy="56" r="18" fill="#14532d"/><circle cx="69" cy="56" r="18" fill="#14532d"/><path d="M44 52L36 86h28l-8-34z" fill="#14532d"/>' },
};
const CHK_RANK_LBL = r => ({ 8: '8', 9: '9', 10: '10' }[r] || String(r));
const CHK_FACE_LBL = r => ({ 8: 'قاز', 9: 'موصّي', 10: 'رُوَي' }[r] || '');

function chkCardHtml(card) {
  if (!card) {
    const bk = window.CHK_CARD_IMG.back;
    if (bk) return `<img src="${esc(bk)}" alt="ظهر الورقة">`;
    return `<svg viewBox="0 0 64 92" aria-hidden="true"><rect width="64" height="92" rx="8" fill="#0f3d2b"/><rect x="4" y="4" width="56" height="84" rx="6" fill="none" stroke="#f3d58a" stroke-width="2"/><path d="M12 16l40 60M52 16L12 76M32 10v72M10 46h44" stroke="#d9ab55" stroke-opacity=".35" stroke-width="1.5"/><circle cx="32" cy="46" r="12" fill="#8c1b2d" stroke="#ffe7a8" stroke-width="2"/><path d="M32 38l3 6 6 1-4.5 4 1.2 6-5.7-3-5.7 3 1.2-6L23 45l6-1z" fill="#ffe7a8"/></svg>`;
  }
  const key = `${card.s}_${card.r}`;
  if (window.CHK_CARD_IMG[key]) return `<img src="${esc(window.CHK_CARD_IMG[key])}" alt="${esc(key)}">`;
  const m = CHK_SUIT_META[card.s] || CHK_SUIT_META.dinari;
  const sub = CHK_FACE_LBL(card.r);
  return `<svg viewBox="0 0 64 92" aria-hidden="true">
    <rect width="64" height="92" rx="8" fill="#fffaf0"/>
    <rect x="3" y="3" width="58" height="86" rx="6" fill="none" stroke="${m.col}" stroke-opacity=".38" stroke-width="1.4"/>
    <text x="9" y="18" font-size="14" font-weight="800" fill="${m.col}" font-family="Rubik,sans-serif">${CHK_RANK_LBL(card.r)}</text>
    <text x="55" y="84" text-anchor="end" font-size="14" font-weight="800" fill="${m.col}" font-family="Rubik,sans-serif">${CHK_RANK_LBL(card.r)}</text>
    <g transform="translate(12,24) scale(.4)">${m.svg}</g>
    ${sub ? `<text x="32" y="75" text-anchor="middle" font-size="8.5" font-weight="700" fill="${m.col}" font-family="Rubik,sans-serif">${sub}</text>` : ''}
  </svg>`;
}

const UNO_COL_HEX = { red: '#e11d2f', yellow: '#eab308', green: '#16a34a', blue: '#2563eb', wild: '#141418' };
const UNO_COL_GRAD = {
  red: ['#ff4757', '#d9162a', '#8c0b19'],
  yellow: ['#fff176', '#f5b700', '#c47f00'],
  green: ['#4ade80', '#169a47', '#0a5226'],
  blue: ['#60a5fa', '#2563eb', '#133185'],
};
const UNO_COL_LBL = { red: 'أحمر', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق' };
let _uSvgSeq = 0;

function _uSkipIcon(col, cx, cy, r) {
  return `<g transform="translate(${cx},${cy})">
    <circle r="${r}" fill="none" stroke="${col}" stroke-width="${(r * 0.28).toFixed(1)}"/>
    <line x1="${(-r * 0.7).toFixed(1)}" y1="${(-r * 0.7).toFixed(1)}" x2="${(r * 0.7).toFixed(1)}" y2="${(r * 0.7).toFixed(1)}" stroke="${col}" stroke-width="${(r * 0.28).toFixed(1)}" stroke-linecap="round"/>
  </g>`;
}
function _uRevIcon(col, cx, cy, sc) {
  return `<g transform="translate(${cx},${cy}) scale(${sc})">
    <path d="M-16-4 C-16-14 -4-17 7-17 L7-23 L19-12 L7-1 L7-7 C-1-7 -8-5 -8 1 Z" fill="${col}"/>
    <path d="M16 4 C16 14 4 17 -7 17 L-7 23 L-19 12 L-7 1 L-7 7 C1 7 8 5 8-1 Z" fill="${col}"/>
  </g>`;
}
function _uMiniCard(x, y, rot, fill, stroke = '#fff') {
  return `<g transform="translate(${x},${y}) rotate(${rot})">
    <rect x="-11" y="-16" width="22" height="32" rx="3.8" fill="${stroke}" stroke="rgba(0,0,0,.38)" stroke-width="1"/>
    <rect x="-8.5" y="-13.5" width="17" height="27" rx="2.4" fill="${fill}"/>
    <ellipse cx="0" cy="0" rx="5.6" ry="8.4" transform="rotate(-18)" fill="#ffffff30"/>
  </g>`;
}
function _uCornerEmblem(v, x, y, col, align) {
  if (v === 'skip') return _uSkipIcon(col, x + (align === 'end' ? -5.5 : 5.5), y - 4, 5.2);
  if (v === 'reverse') return _uRevIcon(col, x + (align === 'end' ? -6 : 6), y - 4, 0.34);
  if (v === 'wild') {
    const cx = x + (align === 'end' ? -5 : 5), cy = y - 4;
    return `<g transform="translate(${cx},${cy})"><circle cx="-2.8" cy="-2.8" r="2.7" fill="#ef4444"/><circle cx="2.8" cy="-2.8" r="2.7" fill="#facc15"/><circle cx="-2.8" cy="2.8" r="2.7" fill="#22c55e"/><circle cx="2.8" cy="2.8" r="2.7" fill="#3b82f6"/></g>`;
  }
  const txt = v === 'draw2' ? '+2' : v === 'wild4' ? '+4' : v;
  const under = (v === '6' || v === '9') ? `<line x1="${align === 'end' ? x - 8.5 : x + 0.5}" y1="${y + 2}" x2="${align === 'end' ? x - 0.5 : x + 8.5}" y2="${y + 2}" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>` : '';
  return `<text x="${x}" y="${y}" text-anchor="${align}" font-size="${txt.length > 1 ? 13 : 14.5}" font-weight="900" fill="${col}" stroke="#00000066" stroke-width="1.8" paint-order="stroke" font-family="Rubik,sans-serif">${txt}</text>${under}`;
}

function unoCardHtml(card) {
  if (!card) {
    const bk = window.UNO_CARD_IMG.back;
    if (bk) return `<img src="${esc(bk)}" alt="ظهر الورقة">`;
    return `<svg viewBox="0 0 80 120" aria-hidden="true"><rect width="80" height="120" rx="10" fill="#0d0d12"/><rect x="4" y="4" width="72" height="112" rx="7" fill="#18080c" stroke="#f3d58a" stroke-width="2"/><ellipse cx="40" cy="60" rx="26" ry="38" transform="rotate(-18 40 60)" fill="#991b2e" stroke="#ffe7a8" stroke-width="2.2"/><text x="40" y="66" text-anchor="middle" transform="rotate(-18 40 60)" font-size="19" font-weight="900" fill="#ffe7a8" font-family="Orbitron,sans-serif">UNO</text></svg>`;
  }
  const key = card.c === 'wild' ? card.v : `${card.c}_${card.v}`;
  if (window.UNO_CARD_IMG[key]) return `<img src="${esc(window.UNO_CARD_IMG[key])}" alt="${esc(key)}">`;
  const uid = 'uc' + (++_uSvgSeq);

  // Wild & Wild Draw 4 — Obsidian satin card with vibrant 4-color artwork
  if (card.c === 'wild') {
    const is4 = card.v === 'wild4';
    const center = is4
      ? `<g transform="translate(40,61)">
          ${_uMiniCard(-12, 5, -14, '#16a34a')}
          ${_uMiniCard(13, 2, 13, '#eab308')}
          ${_uMiniCard(-6, -7, -6, '#2563eb')}
          ${_uMiniCard(7, -8, 8, '#e11d2f')}
        </g>`
      : `<g clip-path="url(#${uid}-cl)">
          <rect x="6" y="10" width="34" height="50" fill="#ef4444"/>
          <rect x="40" y="10" width="34" height="50" fill="#facc15"/>
          <rect x="6" y="60" width="34" height="50" fill="#22c55e"/>
          <rect x="40" y="60" width="34" height="50" fill="#3b82f6"/>
        </g>
        <ellipse cx="40" cy="60" rx="26.5" ry="37.5" transform="rotate(-21 40 60)" fill="none" stroke="#fff8eb" stroke-width="2.6"/>
        <ellipse cx="40" cy="60" rx="28.5" ry="39.5" transform="rotate(-21 40 60)" fill="none" stroke="#f3d58a" stroke-width="1.2" stroke-opacity=".8"/>`;
    return `<svg viewBox="0 0 80 120" aria-hidden="true">
      <defs>
        <linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2e2e36"/><stop offset="52%" stop-color="#111116"/><stop offset="100%" stop-color="#050507"/></linearGradient>
        <linearGradient id="${uid}-sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity=".22"/><stop offset="48%" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
        <clipPath id="${uid}-cl"><ellipse cx="40" cy="60" rx="26.5" ry="37.5" transform="rotate(-21 40 60)"/></clipPath>
      </defs>
      <rect width="80" height="120" rx="10" fill="#fffdf8"/>
      <rect x="4.5" y="4.5" width="71" height="111" rx="7" fill="url(#${uid}-bg)"/>
      <rect x="6.5" y="6.5" width="67" height="107" rx="5.5" fill="none" stroke="#f3d58a" stroke-opacity=".42" stroke-width="1"/>
      <ellipse cx="40" cy="60" rx="26.5" ry="37.5" transform="rotate(-21 40 60)" fill="#fff8eb"/>
      ${center}
      ${_uCornerEmblem(card.v, 11, 22, '#fff8eb', 'start')}
      <g transform="rotate(180 40 60)">${_uCornerEmblem(card.v, 11, 22, '#fff8eb', 'start')}</g>
      <path d="M5 10 Q40 42 75 16 L75 6 Q75 4.5 73 4.5 L7 4.5 Q5 4.5 5 6 Z" fill="url(#${uid}-sh)"/>
    </svg>`;
  }

  // Colored cards: 0–9, Skip, Reverse, Draw 2
  const [g0, g1, g2] = UNO_COL_GRAD[card.c] || UNO_COL_GRAD.red;
  const ink = card.c === 'yellow' ? '#b87600' : g1;
  const isAction = card.v === 'skip' || card.v === 'reverse' || card.v === 'draw2';
  let center = '';
  if (card.v === 'skip') {
    center = `<g transform="translate(2,3)" opacity=".26">${_uSkipIcon('#000', 40, 60, 19.5)}</g>${_uSkipIcon(ink, 40, 60, 19.5)}`;
  } else if (card.v === 'reverse') {
    center = `<g transform="translate(2,3)" opacity=".25">${_uRevIcon('#000', 40, 60, 1.08)}</g>${_uRevIcon(ink, 40, 60, 1.08)}`;
  } else if (card.v === 'draw2') {
    center = `<g transform="translate(40,60)">${_uMiniCard(-7, 5, -12, g1, '#fffdf8')}${_uMiniCard(8, -5, 11, g0, '#fffdf8')}</g>`;
  } else {
    const numUnder = (card.v === '6' || card.v === '9')
      ? `<line x1="29" y1="84" x2="51" y2="84" stroke="#00000044" stroke-width="5" stroke-linecap="round"/><line x1="29" y1="83" x2="51" y2="83" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`
      : '';
    center = `<text x="42.5" y="79" text-anchor="middle" font-size="48" font-weight="900" fill="#00000038" font-family="Rubik,sans-serif">${card.v}</text>
      <text x="40" y="76.5" text-anchor="middle" font-size="48" font-weight="900" fill="${ink}" stroke="#00000028" stroke-width="1.2" font-family="Rubik,sans-serif">${card.v}</text>${numUnder}`;
  }
  return `<svg viewBox="0 0 80 120" aria-hidden="true">
    <defs>
      <linearGradient id="${uid}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${g0}"/><stop offset="52%" stop-color="${g1}"/><stop offset="100%" stop-color="${g2}"/></linearGradient>
      <linearGradient id="${uid}-ov" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#f3eee2"/></linearGradient>
      <linearGradient id="${uid}-sh" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity=".3"/><stop offset="55%" stop-color="#ffffff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="80" height="120" rx="10" fill="#fffdf8"/>
    <rect x="4.5" y="4.5" width="71" height="111" rx="7" fill="url(#${uid}-bg)"/>
    <rect x="6.5" y="6.5" width="67" height="107" rx="5.5" fill="none" stroke="#ffffff" stroke-opacity=".28" stroke-width="1"/>
    <ellipse cx="41.5" cy="62" rx="26.5" ry="37.5" transform="rotate(-21 41.5 62)" fill="#00000028"/>
    <ellipse cx="40" cy="60" rx="26.5" ry="37.5" transform="rotate(-21 40 60)" fill="url(#${uid}-ov)" stroke="#ffffff" stroke-width="2.2"/>
    ${isAction ? center : center}
    ${_uCornerEmblem(card.v, 11, 22, '#ffffff', 'start')}
    <g transform="rotate(180 40 60)">${_uCornerEmblem(card.v, 11, 22, '#ffffff', 'start')}</g>
    <path d="M5 10 Q40 44 75 18 L75 6 Q75 4.5 73 4.5 L7 4.5 Q5 4.5 5 6 Z" fill="url(#${uid}-sh)"/>
  </svg>`;
}

// ====== إدارة WebSocket للألعاب الإضافية (منفصل تماماً عن غرفة الرامي) ======
let ws = null, wsReady = false, wsQueue = [], active = null, rcTmr = null;
function ensureWs() {
  if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
  const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
  ws = new WebSocket(proto + location.host);
  ws.onopen = () => {
    wsReady = true;
    clearTimeout(rcTmr); rcTmr = null;
    if (active && active.online && active.code && !wsQueue.some(p => p && p.d && (p.d.t === 'join' || p.d.t === 'quick'))) {
      try { ws.send(JSON.stringify({ k: 'xgame', g: active.game, d: { t: 'join', key: getKey(), name: myName(), code: active.code } })); } catch (_) {}
    }
    while (wsQueue.length) { try { ws.send(JSON.stringify(wsQueue.shift())); } catch (_) {} }
  };
  ws.onmessage = ev => {
    let m; try { m = JSON.parse(ev.data); } catch (_) { return; }
    if (m && m.k === 'xgame' && active && active.online && active.game === m.g) {
      onNet(m.g, m.d);
    }
  };
  ws.onclose = () => {
    wsReady = false;
    if (active && active.online && active.code && !rcTmr) {
      say('انقطع الاتصال — جاري إعادة الدخول...');
      rcTmr = setTimeout(() => { rcTmr = null; if (active && active.online && active.code) ensureWs(); }, 1500);
    }
  };
  ws.onerror = () => { wsReady = false; };
}
function sendNet(game, data) {
  ensureWs();
  const pkt = { k: 'xgame', g: game, d: data };
  if (ws && ws.readyState === 1) {
    try { ws.send(JSON.stringify(pkt)); } catch (_) {}
  } else {
    if (wsQueue.length > 20) wsQueue.shift();
    wsQueue.push(pkt);
  }
}

// ====== محركات البوت المحلي (ساهل / متوسط / صعيب) ======
const CHK_SUITS = ['dinari', 'coeur', 'spada', 'trifla'];
function chkCaptures(card, table) {
  const singles = table.filter(c => c.r === card.r).map(c => [c.id]);
  if (singles.length) return singles;
  const out = [];
  const dfs = (idx, sum, chosen) => {
    if (sum === card.r && chosen.length >= 2) { out.push(chosen.slice()); return; }
    if (sum >= card.r || idx >= table.length) return;
    for (let i = idx; i < table.length; i++) {
      if (sum + table[i].r <= card.r) {
        chosen.push(table[i].id); dfs(i + 1, sum + table[i].r, chosen); chosen.pop();
      }
    }
  };
  dfs(0, 0, []);
  return out;
}
function chkLocalDeal(st) {
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < st.n; i++) {
      if (st.deck.length > 0) st.hands[i].push(st.deck.shift());
    }
  }
}
function chkLocalNew(cfg) {
  const deck = shuffle(CHK_SUITS.flatMap((s, si) => Array.from({ length: 10 }, (_, r) => ({ id: si * 10 + r + 1, s, r: r + 1 }))));
  const n = cfg.n;
  const bots = window.HMT_PICK_BOTS ? window.HMT_PICK_BOTS(n - 1) : [];
  const players = [
    { name: myName(), av: '', seat: 0, team: 0, online: true },
    ...Array.from({ length: n - 1 }, (_, i) => {
      const b = bots[i];
      return { name: b ? b.name : ('لاعب ' + (i + 2)), av: b ? b.src : '', seat: i + 1, team: n === 4 ? (i + 1) % 2 : i + 1, online: true };
    })
  ];
  const st = {
    game: 'chkobba', target: cfg.target, n, teams: n === 4 ? 2 : n, diff: cfg.diff || 'med',
    deck, table: [], hands: Array.from({ length: n }, () => []), captured: Array.from({ length: n }, () => []),
    chkobbas: Array.from({ length: n }, () => 0), scores: Array.from({ length: n === 4 ? 2 : n }, () => 0),
    players,
    dealer: 0, turn: 1 % n, lastCapturer: -1, round: 1, over: false, roundOver: false, lastPlay: null, summary: null, winnerTeam: -1,
  };
  chkLocalDeal(st);
  return st;
}
function chkLocalScore(st) {
  const teamOf = i => (st.n === 4 ? i % 2 : i);
  if (st.table.length && st.lastCapturer >= 0) { st.captured[st.lastCapturer].push(...st.table); st.table = []; }
  const tCount = st.scores.length;
  const groups = Array.from({ length: tCount }, () => []);
  const chkPts = Array.from({ length: tCount }, () => 0);
  for (let i = 0; i < st.n; i++) { groups[teamOf(i)].push(...st.captured[i]); chkPts[teamOf(i)] += st.chkobbas[i]; }
  const delta = chkPts.slice();
  const detail = {
    cards: groups.map(g => g.length),
    dinari: groups.map(g => g.filter(c => c.s === 'dinari').length),
    sevens: groups.map(g => g.filter(c => c.r === 7).length),
    sixes: groups.map(g => g.filter(c => c.r === 6).length),
    haya: groups.map(g => g.some(c => c.s === 'dinari' && c.r === 7)),
    chkobbas: chkPts,
    awards: { cards: -1, dinari: -1, haya: -1, bermila: -1 },
  };
  const win = arr => { const mx = Math.max(...arr), ids = arr.map((v, i) => v === mx ? i : -1).filter(i => i >= 0); return ids.length === 1 ? ids[0] : -1; };
  const wc = win(detail.cards); if (wc >= 0) { delta[wc]++; detail.awards.cards = wc; }
  const wd = win(detail.dinari); if (wd >= 0) { delta[wd]++; detail.awards.dinari = wd; }
  const wh = detail.haya.findIndex(Boolean); if (wh >= 0) { delta[wh]++; detail.awards.haya = wh; }
  let wb = win(detail.sevens); if (wb < 0) wb = win(detail.sixes); if (wb >= 0) { delta[wb]++; detail.awards.bermila = wb; }
  for (let t = 0; t < tCount; t++) st.scores[t] += delta[t];
  detail.delta = delta; detail.totals = st.scores.slice();
  st.summary = detail; st.roundOver = true;
  const mx = Math.max(...st.scores), ls = st.scores.map((v, i) => v === mx ? i : -1).filter(i => i >= 0);
  if (mx >= st.target && ls.length === 1) { st.over = true; st.winnerTeam = ls[0]; }
}
function chkLocalPlay(st, seat, cardId, capIds) {
  const hand = st.hands[seat], idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return false;
  const card = hand.splice(idx, 1)[0];
  let got = false, cap = [];
  if (capIds && capIds.length) {
    const s = new Set(capIds);
    cap = st.table.filter(c => s.has(c.id));
    st.table = st.table.filter(c => !s.has(c.id));
    st.captured[seat].push(card, ...cap);
    st.lastCapturer = seat;
    if (st.table.length === 0 && (st.deck.length > 0 || st.hands.some(h => h.length > 0))) {
      st.chkobbas[seat]++; got = true; flash('شكبة!');
    }
  } else {
    st.table.push(card);
  }
  st.lastPlay = { seat, card, captured: cap, chkobba: got };
  st.turn = (st.turn + 1) % st.n;
  if (st.hands.every(h => h.length === 0)) {
    if (st.deck.length > 0) chkLocalDeal(st);
    else chkLocalScore(st);
  }
  return true;
}
function chkBotStep(st) {
  const seat = st.turn, hand = st.hands[seat];
  if (!hand.length) return;
  const opts = [];
  for (const c of hand) {
    for (const sub of chkCaptures(c, st.table)) {
      const taken = [c, ...st.table.filter(t => sub.includes(t.id))];
      const clears = st.table.length === sub.length ? 30 : 0;
      const haya = taken.some(x => x.s === 'dinari' && x.r === 7) ? 20 : 0;
      const din = taken.filter(x => x.s === 'dinari').length * 3;
      const sev = taken.filter(x => x.r === 7).length * 5;
      opts.push({ c, sub, sc: clears + haya + din + sev + sub.length });
    }
  }
  if (opts.length) {
    if (st.diff === 'easy') {
      const pick = opts[Math.floor(Math.random() * opts.length)];
      chkLocalPlay(st, seat, pick.c.id, pick.sub);
    } else {
      opts.sort((a, b) => b.sc - a.sc);
      chkLocalPlay(st, seat, opts[0].c.id, opts[0].sub);
    }
  } else {
    const pick = st.diff === 'hard'
      ? hand.slice().sort((a, b) => (a.r === 7 ? 100 : a.s === 'dinari' ? 20 + a.r : a.r) - (b.r === 7 ? 100 : b.s === 'dinari' ? 20 + b.r : b.r))[0]
      : hand[0];
    chkLocalPlay(st, seat, pick.id, []);
  }
}

const UNO_COLORS = ['red', 'yellow', 'green', 'blue'];
const unoPts = c => (c.v === 'wild' || c.v === 'wild4' ? 50 : ['skip', 'reverse', 'draw2'].includes(c.v) ? 20 : Number(c.v) || 0);
const unoCan = (c, top, col, pd, stack) => (pd > 0 ? (stack && (c.v === 'draw2' || c.v === 'wild4')) : (c.c === 'wild' || c.c === col || c.v === top.v));
function unoMakeDeck() {
  const d = []; let id = 1;
  for (const c of UNO_COLORS) {
    d.push({ id: id++, c, v: '0' });
    for (let r = 1; r <= 9; r++) { d.push({ id: id++, c, v: String(r) }); d.push({ id: id++, c, v: String(r) }); }
    for (const a of ['skip', 'reverse', 'draw2']) { d.push({ id: id++, c, v: a }); d.push({ id: id++, c, v: a }); }
  }
  for (let i = 0; i < 4; i++) { d.push({ id: id++, c: 'wild', v: 'wild' }); d.push({ id: id++, c: 'wild', v: 'wild4' }); }
  return shuffle(d);
}
function unoLocalNew(cfg) {
  const deck = unoMakeDeck(), n = cfg.n;
  const hands = Array.from({ length: n }, () => deck.splice(0, 7));
  let idx = deck.findIndex(c => c.c !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.v));
  const [first] = deck.splice(idx >= 0 ? idx : 0, 1);
  const bots = window.HMT_PICK_BOTS ? window.HMT_PICK_BOTS(n - 1) : [];
  const players = [
    { name: myName(), av: '', seat: 0, online: true },
    ...Array.from({ length: n - 1 }, (_, i) => {
      const b = bots[i];
      return { name: b ? b.name : ('لاعب ' + (i + 2)), av: b ? b.src : '', seat: i + 1, online: true };
    })
  ];
  return {
    game: 'uno', target: cfg.target, stacking: !!cfg.stacking, n, diff: cfg.diff || 'med',
    deck, discard: [first], activeColor: first.c, hands, scores: Array.from({ length: n }, () => 0),
    players,
    turn: 0, dir: 1, pendingDraw: 0, drewThisTurn: null, unoSaid: Array.from({ length: n }, () => false),
    round: 1, over: false, roundOver: false, winner: -1, roundWinner: -1, summary: null, lastPlay: null,
  };
}
function unoRefill(st) {
  if (st.deck.length || st.discard.length <= 1) return;
  const top = st.discard.pop(); st.deck = shuffle(st.discard); st.discard = [top];
}
function unoDrawN(st, seat, k) {
  let last = null;
  for (let i = 0; i < k; i++) { unoRefill(st); if (!st.deck.length) break; last = st.deck.pop(); st.hands[seat].push(last); }
  if (st.hands[seat].length > 1) st.unoSaid[seat] = false;
  return last;
}
const unoNext = (st, f, s = 1) => (f + st.dir * s + st.n * 10) % st.n;
function unoLocalPlay(st, seat, cardId, col) {
  const hand = st.hands[seat], idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return false;
  const card = hand[idx], top = st.discard[st.discard.length - 1];
  if (!unoCan(card, top, st.activeColor, st.pendingDraw, st.stacking)) return false;
  hand.splice(idx, 1); st.discard.push(card);
  st.activeColor = card.c === 'wild' ? (col || 'red') : card.c;
  st.drewThisTurn = null;
  if (hand.length !== 1) st.unoSaid[seat] = false;
  if (hand.length === 0) {
    let pts = 0;
    for (let i = 0; i < st.n; i++) if (i !== seat) pts += st.hands[i].reduce((a, c) => a + unoPts(c), 0);
    st.scores[seat] += pts; st.roundWinner = seat; st.roundOver = true;
    st.summary = { winner: seat, roundPts: pts, totals: st.scores.slice() };
    if (st.target === 1 || st.scores[seat] >= st.target) { st.over = true; st.winner = st.scores.indexOf(Math.max(...st.scores)); }
    return true;
  }
  let step = 1;
  if (card.v === 'reverse') { if (st.n === 2) step = 2; else st.dir *= -1; }
  else if (card.v === 'skip') step = 2;
  else if (card.v === 'draw2') { if (st.stacking) st.pendingDraw += 2; else { unoDrawN(st, unoNext(st, seat), 2); step = 2; } }
  else if (card.v === 'wild4') { if (st.stacking) st.pendingDraw += 4; else { unoDrawN(st, unoNext(st, seat), 4); step = 2; } }
  st.turn = unoNext(st, seat, step);
  return true;
}
function unoBotStep(st) {
  const seat = st.turn, hand = st.hands[seat], top = st.discard[st.discard.length - 1];
  const opts = hand.filter(c => unoCan(c, top, st.activeColor, st.pendingDraw, st.stacking));
  const bestCol = () => UNO_COLORS.map(c => ({ c, n: hand.filter(x => x.c === c).length })).sort((a, b) => b.n - a.n)[0].c;
  if (opts.length) {
    if (st.diff === 'hard') opts.sort((a, b) => unoPts(b) - unoPts(a));
    else if (st.diff === 'med') opts.sort((a, b) => (a.c === 'wild' ? 1 : 0) - (b.c === 'wild' ? 1 : 0));
    const pick = st.diff === 'easy' ? opts[Math.floor(Math.random() * opts.length)] : opts[0];
    if (hand.length === 2 && (st.diff !== 'easy' || Math.random() > 0.35)) { st.unoSaid[seat] = true; flash(st.players[seat].name + ': أونو!'); }
    unoLocalPlay(st, seat, pick.id, pick.c === 'wild' ? bestCol() : pick.c);
    return;
  }
  if (st.pendingDraw > 0) { const k = st.pendingDraw; st.pendingDraw = 0; unoDrawN(st, seat, k); st.turn = unoNext(st, seat); return; }
  const drawn = unoDrawN(st, seat, 1);
  if (drawn && unoCan(drawn, top, st.activeColor, 0, st.stacking)) {
    if (hand.length === 2) st.unoSaid[seat] = true;
    unoLocalPlay(st, seat, drawn.id, drawn.c === 'wild' ? bestCol() : drawn.c);
  } else {
    st.turn = unoNext(st, seat);
  }
}

// ====== واجهة الإعداد + اللوبي + الطاولة ======
let ov = null, subOv = null, timerInt = null, botTmr = null, recordedSig = '';
const clearTimers = () => { clearInterval(timerInt); clearTimeout(botTmr); timerInt = null; botTmr = null; };
const closeSub = () => { if (subOv) { subOv.remove(); subOv = null; } };
const setLand = on => {
  try { document.body.classList.toggle('xg-ing', !!on); } catch (_) {}
  try { if (window.Android && typeof window.Android.land === 'function') window.Android.land(!!on); } catch (_) {}
  try {
    if (on && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    else if (!on && screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
  } catch (_) {}
};
const TEA_SVG = `<svg class="xg-tea" viewBox="0 0 64 84" aria-hidden="true">
  <defs>
    <radialGradient id="xgTeaSh" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#000" stop-opacity=".55"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>
    <linearGradient id="xgTeaLiq" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#8b4208"/><stop offset="35%" stop-color="#d98218"/><stop offset="68%" stop-color="#c46b10"/><stop offset="100%" stop-color="#703206"/></linearGradient>
    <linearGradient id="xgTeaGl" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#fff" stop-opacity=".42"/><stop offset="22%" stop-color="#fff" stop-opacity=".1"/><stop offset="78%" stop-color="#fff" stop-opacity=".06"/><stop offset="100%" stop-color="#fff" stop-opacity=".35"/></linearGradient>
  </defs>
  <ellipse cx="32" cy="74" rx="22" ry="6" fill="url(#xgTeaSh)"/>
  <ellipse cx="32" cy="71" rx="19" ry="5" fill="#d9ab55" fill-opacity=".28" stroke="#f3d58a" stroke-opacity=".45" stroke-width="1"/>
  <path d="M13 18 L51 18 L45 70 C44 73 20 73 19 70 Z" fill="rgba(255,248,235,.16)" stroke="rgba(255,248,235,.58)" stroke-width="1.4"/>
  <path d="M15.5 29 L48.5 29 L43.5 68.5 C42.8 70.6 21.2 70.6 20.5 68.5 Z" fill="url(#xgTeaLiq)"/>
  <ellipse cx="32" cy="29" rx="16.5" ry="3.8" fill="#f6c76d" fill-opacity=".75"/>
  <path d="M24 28 C21 20 27 16 32 23 C36 15 44 19 39 28 C34 31 28 31 24 28 Z" fill="#1e8a4c" stroke="#0d4a26" stroke-width="1"/>
  <path d="M29 24 C30 20 33 20 34 25" fill="none" stroke="#8df0b4" stroke-width=".9" stroke-opacity=".7"/>
  <ellipse cx="38" cy="26" rx="4.5" ry="2.2" transform="rotate(-18 38 26)" fill="#fde047" stroke="#ca8a04" stroke-width=".8"/>
  <path d="M18 22 L23 22 L24 65 L20 65 Z" fill="#fff" fill-opacity=".24"/>
  <path d="M13 18 L51 18 L45 70 C44 73 20 73 19 70 Z" fill="url(#xgTeaGl)"/>
  <ellipse cx="32" cy="18" rx="19" ry="4.4" fill="none" stroke="rgba(255,248,235,.82)" stroke-width="1.5"/>
  <ellipse cx="32" cy="18" rx="17" ry="3.2" fill="none" stroke="#d9ab55" stroke-opacity=".55" stroke-width=".8"/>
</svg>`;
const arcStyle = (i, n, maxDeg = 18, maxDrop = 14) => {
  if (n <= 1) return '--ang:0deg;--dy:0px';
  const t = (i / (n - 1)) * 2 - 1;
  const ang = (t * Math.min(maxDeg, 3.6 * (n - 1))).toFixed(1);
  const dy = (t * t * Math.min(maxDrop, 2.2 * n)).toFixed(1);
  return `--ang:${ang}deg;--dy:${dy}px`;
};
const handOverlap = (n, isUno) => {
  const base = isUno ? -12 : -10;
  if (n <= 5) return base;
  if (n <= 8) return -18;
  if (n <= 12) return -25;
  return -30;
};
const oppCardsHtml = (cnt, game) => {
  const n = Math.max(0, Math.min(7, +cnt || 0));
  const cls = game === 'uno' ? 'uno' : 'chk';
  const bk = game === 'uno' ? (window.UNO_CARD_IMG.back || '') : (window.CHK_CARD_IMG.back || '');
  const fan = Array.from({ length: n }, (_, i) => {
    const mid = (n - 1) / 2;
    const t = n > 1 ? (i - mid) / mid : 0;
    const rot = (i - mid) * 7.5;
    const dy = (t * t * 4.5).toFixed(1);
    return `<i class="xg-opp-mc ${cls}" style="transform:translateY(${dy}px) rotate(${rot.toFixed(1)}deg)">${bk ? `<img src="${esc(bk)}" alt="">` : ''}</i>`;
  }).join('');
  return `<div class="xg-opp-cards" title="${cnt} ورقات">${fan}<span class="xg-opp-cnt">${cnt}</span></div>`;
};
const oppPosClass = (idx, total) => {
  if (total === 1) return 'pos-top';
  if (total === 2) return idx === 0 ? 'pos-right' : 'pos-left';
  return idx === 0 ? 'pos-right' : idx === 1 ? 'pos-top' : 'pos-left';
};
const chairsHtml = total => {
  const list = total === 1 ? ['pos-top'] : total === 2 ? ['pos-right', 'pos-left'] : ['pos-right', 'pos-top', 'pos-left'];
  return list.map(c => `<div class="xg-chair ${c}" aria-hidden="true"></div>`).join('');
};
const closeAll = () => {
  clearTimers(); clearTimeout(rcTmr); rcTmr = null; wsQueue = []; closeSub();
  if (active && active.online && ws && ws.readyState === 1) {
    try { ws.send(JSON.stringify({ k: 'xgame', g: active.game, d: { t: 'leave' } })); } catch (_) {}
  }
  active = null;
  setLand(false);
  if (ov) { ov.remove(); ov = null; }
};
const openSub = html => {
  closeSub();
  subOv = document.createElement('div');
  subOv.className = 'xg-sub-ov';
  subOv.innerHTML = `<div class="xg-box">${html}</div>`;
  document.body.appendChild(subOv);
  return subOv;
};

function recordResultOnce(st) {
  if (!st || !st.over) return;
  const sig = `${active.game}:${active.online ? 'r' : 'b'}:${st.round}:${(st.scores || []).join(',')}`;
  if (sig === recordedSig) return;
  recordedSig = sig;
  const mySeat = active.online ? st.mySeat : 0;
  let won = false, rank = 2, score = 0, players = st.players.length;
  if (active.game === 'chkobba') {
    const myTeam = st.teams === 2 && players === 4 ? mySeat % 2 : mySeat;
    score = st.scores[myTeam] || 0;
    won = st.winnerTeam === myTeam;
    rank = 1 + st.scores.filter(s => s > score).length;
  } else {
    score = st.scores[mySeat] || 0;
    won = st.winner === mySeat;
    rank = 1 + st.scores.filter(s => s > score).length;
  }
  if (window.LASMER && typeof LASMER.recordExternalMatch === 'function') {
    LASMER.recordExternalMatch({ game: active.game, online: active.online, won, rank, players, score, target: st.target });
  }
}

function showRules(game) {
  const html = game === 'chkobba'
    ? `<h3>${I('book', 18)} قواعد الشكبة</h3><ul class="xg-rules-list">
        <li>الكل 40 ورقة (ديناري، كور، سبادة، تريفل) من 1 إلى 10.</li>
        <li>في دورك: إذا فمّا ورقة في الطاولة بنفس الرقم لازمك تهزّها، وإلا تنجم تهز مجموع أوراق يساوي رقم ورقتك، وإلا ترمي ورقة.</li>
        <li>إذا نظّفت الطاولة الكل تعمل <b>شكبة</b> (+1 نقطة).</li>
        <li>نهاية الطرح: الكرطة (الأكثر أوراق +1)، الديناري (+1)، السبعة الحية 7 ديناري (+1)، البرميلة أكثر سبعات (+1).</li>
      </ul><button type="button" class="xg-act-btn" id="xg-rclose">رجوع</button>`
    : `<h3>${I('book', 18)} قواعد الأونو</h3><ul class="xg-rules-list">
        <li>ارمي ورقة من نفس اللون ولا نفس الرقم/الرمز فوق الطاولة، أو ورقة جوكر (تبديل لون / +4).</li>
        <li>⊘ يقفّز الدور، ⇄ يعكس الاتجاه (يعمل قفّز في 2 لاعبين)، +2 و +4 يعطيو عقوبة للسالب الموالي.</li>
        <li>كي تبقى عندك ورقتين أو ورقة، انزل على <b>أونو!</b> قبل ما يقفشك صاحبك (+2 عقوبة).</li>
        <li>اللي يكمّل أوراقو أول واحد يربح نقاط أوراق البقية.</li>
      </ul><button type="button" class="xg-act-btn" id="xg-rclose">رجوع</button>`;
  const el = openSub(html);
  el.querySelector('#xg-rclose').onclick = closeSub;
}

function openCode(game) {
  const isChk = game === 'chkobba';
  const label = isChk ? 'شكبة' : 'أونو';
  const el = openSub(`
    <h3>${I('key', 18)} ادخل لغرفة ${label} بالكود</h3>
    <div class="xg-sec">
      <h4>رمز الغرفة (4 أرقام)</h4>
      <input class="xg-input" id="xg-jcode" maxlength="4" inputmode="numeric" placeholder="XXXX">
    </div>
    <div class="xg-row c2">
      <button type="button" class="xg-act-btn crimson" id="xg-join">${I('target', 15)} ادخل الغرفة</button>
      <button type="button" class="xg-act-btn green" id="xg-quick">${I('bolt', 15)} لعب سريع</button>
    </div>
    <button type="button" class="xg-ibtn" style="justify-content:center" id="xg-cancel">رجوع للرئيسية</button>
  `);
  const jinp = el.querySelector('#xg-jcode');
  const doJoin = () => {
    const code = jinp.value.trim();
    if (!/^\d{4}$/.test(code)) return say('اكتب كود الغرفة (4 أرقام)');
    startOnline(game, { t: 'join', key: getKey(), name: myName(), code });
  };
  el.querySelector('#xg-join').onclick = doJoin;
  jinp.onkeydown = e => { if (e.key === 'Enter') doJoin(); };
  el.querySelector('#xg-quick').onclick = () => {
    const cfg = isChk ? { n: 2, target: 21 } : { n: 4, target: 200, stacking: true };
    startOnline(game, { t: 'quick', key: getKey(), name: myName(), S: cfg });
  };
  el.querySelector('#xg-cancel').onclick = closeSub;
  setTimeout(() => { try { jinp.focus(); } catch (_) {} }, 60);
}

function openSetup(game, focus) {
  const isChk = game === 'chkobba';
  const mode = focus === 'create' ? 'create' : focus === 'bot' ? 'bot' : 'all';
  const title = isChk
    ? (mode === 'create' ? 'شكبة تونسية — إنشاء غرفة' : mode === 'bot' ? 'شكبة تونسية — ضد البوت' : 'شكبة تونسية — إعدادات اللعب')
    : (mode === 'create' ? 'أونو — إنشاء غرفة' : mode === 'bot' ? 'أونو — ضد البوت' : 'أونو — إعدادات اللعب');
  const cfg = isChk
    ? { n: 2, target: 21, diff: 'med' }
    : { n: 4, target: 200, stacking: true, diff: 'med' };
  const draw = () => {
    const showBot = mode === 'bot' || mode === 'all';
    const showOnline = mode === 'create' || mode === 'all';
    const el = openSub(`
      <h3>${I(isChk ? 'star' : 'flame', 18)} ${title}</h3>
      <div class="xg-sec">
        <h4>عدد اللاعبين</h4>
        <div class="xg-row ${isChk ? 'c2' : ''}">
          ${(isChk ? [2, 4] : [2, 3, 4]).map(v => `<button type="button" class="xg-chip ${cfg.n === v ? 'on' : ''}" data-n="${v}">${v === 4 && isChk ? '4 (2 ضد 2)' : v + ' لاعبين'}</button>`).join('')}
        </div>
      </div>
      <div class="xg-sec">
        <h4>${isChk ? 'نقاط الفوز' : 'نظام الفوز'}</h4>
        <div class="xg-row">
          ${(isChk ? [11, 21, 31] : [1, 200, 500]).map(v => `<button type="button" class="xg-chip ${cfg.target === v ? 'on' : ''}" data-t="${v}">${v === 1 ? 'طرح سريع' : v + ' نقطة'}</button>`).join('')}
        </div>
      </div>
      ${isChk ? '' : `<div class="xg-sec">
        <h4>تراكم +2 / +4</h4>
        <div class="xg-row c2">
          <button type="button" class="xg-chip ${cfg.stacking ? 'on' : ''}" data-st="1">مفعّل</button>
          <button type="button" class="xg-chip ${!cfg.stacking ? 'on' : ''}" data-st="0">مغلق</button>
        </div>
      </div>`}
      ${showBot ? `<div class="xg-sec">
        <h4>مستوى البوت (اللعب الفردي)</h4>
        <div class="xg-row">
          ${[['easy', 'ساهل'], ['med', 'متوسط'], ['hard', 'صعيب']].map(([k, lbl]) => `<button type="button" class="xg-chip ${cfg.diff === k ? 'on' : ''}" data-d="${k}">${lbl}</button>`).join('')}
        </div>
      </div>` : ''}
      ${mode === 'create'
        ? `<div class="xg-row c2">
            <button type="button" class="xg-act-btn green" id="xg-create">${I('users', 15)} أنشئ الغرفة</button>
            <button type="button" class="xg-act-btn" id="xg-quick">${I('bolt', 15)} لعب سريع</button>
          </div>`
        : mode === 'bot'
          ? `<button type="button" class="xg-act-btn green" style="width:100%" id="xg-bot">${I('bot', 16)} ابدأ ضد البوت</button>`
          : `<div class="xg-row c2">
              <button type="button" class="xg-act-btn" id="xg-bot">${I('bot', 15)} العب ضد بوت</button>
              <button type="button" class="xg-act-btn green" id="xg-create">${I('users', 15)} أنشئ غرفة</button>
            </div>
            <div class="xg-sec">
              <h4>ادخل لغرفة بالكود</h4>
              <div style="display:flex;gap:7px">
                <input class="xg-input" id="xg-jcode" maxlength="4" inputmode="numeric" placeholder="0000">
                <button type="button" class="xg-act-btn crimson" id="xg-join">دخول</button>
              </div>
            </div>
            <div class="xg-row c2">
              <button type="button" class="xg-act-btn green" id="xg-quick">${I('bolt', 15)} لعب سريع</button>
              <button type="button" class="xg-ibtn" style="justify-content:center" id="xg-rules">${I('book', 15)} القواعد</button>
            </div>`}
      ${showOnline && mode !== 'all' ? `<button type="button" class="xg-ibtn" style="justify-content:center" id="xg-rules">${I('book', 15)} قواعد ${isChk ? 'الشكبة' : 'الأونو'}</button>` : ''}
      <button type="button" class="xg-ibtn" style="justify-content:center" id="xg-cancel">رجوع للرئيسية</button>
    `);
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { cfg.n = +b.dataset.n; draw(); });
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { cfg.target = +b.dataset.t; draw(); });
    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { cfg.stacking = b.dataset.st === '1'; draw(); });
    el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { cfg.diff = b.dataset.d; draw(); });
    const rb = el.querySelector('#xg-rules'); if (rb) rb.onclick = () => showRules(game);
    el.querySelector('#xg-cancel').onclick = closeSub;
    const bb = el.querySelector('#xg-bot'); if (bb) bb.onclick = () => startLocal(game, cfg);
    const cb = el.querySelector('#xg-create'); if (cb) cb.onclick = () => startOnline(game, { t: 'join', key: getKey(), name: myName(), create: cfg });
    const qb = el.querySelector('#xg-quick'); if (qb) qb.onclick = () => startOnline(game, { t: 'quick', key: getKey(), name: myName(), S: cfg });
    const jb = el.querySelector('#xg-join'); if (jb) jb.onclick = () => {
      const code = el.querySelector('#xg-jcode').value.trim();
      if (!/^\d{4}$/.test(code)) return say('اكتب كود الغرفة (4 أرقام)');
      startOnline(game, { t: 'join', key: getKey(), name: myName(), code });
    };
  };
  draw();
}

function startLocal(game, cfg) {
  closeAll();
  recordedSig = '';
  const st = game === 'chkobba' ? chkLocalNew(cfg) : unoLocalNew(cfg);
  active = { game, online: false, st, selCard: null, remMs: 0 };
  mountBoard();
  renderBoard();
  scheduleBot();
}

function startOnline(game, joinMsg) {
  closeAll();
  recordedSig = '';
  active = { game, online: true, lobby: null, st: null, myId: '', code: '', selCard: null, remMs: 0 };
  openSub(`<h3>${game === 'chkobba' ? 'شكبة' : 'أونو'}</h3><div style="text-align:center;color:#f3d58a">جاري الاتصال بالسيرفر...</div><button type="button" class="xg-ibtn" id="xg-c" style="justify-content:center">إلغاء</button>`).querySelector('#xg-c').onclick = closeAll;
  sendNet(game, joinMsg);
}

function onNet(game, d) {
  if (!active || !active.online) return;
  if (d.t === 'err') { say(d.m || 'خطأ'); closeAll(); return; }
  if (d.t === 'banned') { say(d.reason || 'حسابك محظور'); closeAll(); return; }
  if (d.t === 'you') { active.myId = d.id; active.code = d.code; return; }
  if (d.t === 'lobby') { active.lobby = d; renderLobby(); return; }
  if (d.t === 'start') { recordedSig = ''; closeSub(); mountBoard(); return; }
  if (d.t === 'state') {
    const prev = active.st;
    const isNewSeq = !prev || prev.seq !== d.st.seq;
    active.st = d.st; active.remMs = d.remaining || 0; active.deadline = Date.now() + active.remMs;
    const keepModal = subOv && prev && !d.st.roundOver && !d.st.over && (
      subOv.querySelector('#xg-rclose') ||
      ((subOv.querySelector('#xg-cap-x') || subOv.querySelector('#xg-col-x')) && d.st.turn === prev.turn)
    );
    if (!keepModal) closeSub();
    if (!ov) mountBoard();
    renderBoard();
    if (isNewSeq && d.st.lastPlay) {
      if (d.st.lastPlay.chkobba) flash('شكبة!');
      if (d.st.lastPlay.action === 'uno') flash('أونو!');
      if (d.st.lastPlay.action === 'catch') flash('قفشتو! +2');
    }
    if (d.st.roundOver || d.st.over) showRoundModal();
    if (d.st.over) recordResultOnce(d.st);
    return;
  }
  if (d.t === 'rematch') {
    const el = document.querySelector('#xg-rm-st');
    if (el) el.textContent = `التصويت على الإعادة: ${d.votes} / ${d.need}`;
    return;
  }
  if (d.t === 'action_err') {
    if (d.err === 'choose_capture' && d.options && active.selCard) {
      openCapturePicker(active.selCard, d.options, true);
    } else say('حركة غير مسموحة');
  }
}

function renderLobby() {
  const L = active.lobby; if (!L) return;
  const isOwner = L.own === active.myId;
  const need = active.game === 'chkobba' ? L.S.n : 2;
  const canStart = isOwner && L.pl.length >= need;
  const el = openSub(`
    <h3>${active.game === 'chkobba' ? 'غرفة الشكبة' : 'غرفة الأونو'}</h3>
    <div class="xg-code-big">${esc(L.code)}</div>
    <button type="button" class="xg-ibtn" id="xg-copy" style="justify-content:center">${I('copy', 15)} انسخ كود الغرفة</button>
    <div class="xg-sec">
      <h4>اللاعبين (${L.pl.length} / ${L.S.n})</h4>
      ${L.pl.map((p, i) => `<div class="xg-lobby-pl"><span>${i + 1}. ${esc(p.name)}</span><small style="color:#f3d58a">${p.id === L.own ? 'المضيف' : 'جاهز'}</small></div>`).join('')}
    </div>
    ${isOwner
      ? `<button type="button" class="xg-act-btn green" id="xg-go" ${canStart ? '' : 'disabled'}>ابدأ الطرح (${L.pl.length}/${need})</button>`
      : `<div style="text-align:center;color:#dcccb0;font-size:13px">في انتظار المضيف يبدأ الطرح...</div>`}
    <button type="button" class="xg-ibtn red" id="xg-leave" style="justify-content:center">خروج من الغرفة</button>
  `);
  el.querySelector('#xg-copy').onclick = () => {
    try { navigator.clipboard.writeText(L.code); say('تنسخ الكود: ' + L.code); } catch (_) { say(L.code); }
  };
  const go = el.querySelector('#xg-go');
  if (go) go.onclick = () => sendNet(active.game, { t: 'go' });
  el.querySelector('#xg-leave').onclick = closeAll;
}

function mountBoard() {
  if (ov) ov.remove();
  setLand(true);
  ov = document.createElement('div');
  ov.className = 'xg-ov' + (active.game === 'uno' ? ' uno-theme' : '');
  ov.innerHTML = `
    <div class="xg-rot" id="xg-rot">
      <div class="xg-rot-ico">${I('refresh', 38)}</div>
      <b>دوّر التليفون بالعرض باش تلعب</b>
      <small>الطاولة مخدومة للعب بالعرض كيف الشكبة والرامي</small>
      <button type="button" class="xg-ibtn red" id="xg-rot-exit">خروج</button>
    </div>
    <div class="xg-top">
      <div class="xg-title">${I(active.game === 'chkobba' ? 'star' : 'flame', 18)} <span>${active.game === 'chkobba' ? 'شكبة تونسية' : 'أونو'}</span></div>
      <div class="xg-scorebar" id="xg-scorebar"></div>
      <div class="xg-top-btns">
        <button type="button" class="xg-ibtn xg-decb${document.body.classList.contains('no-decor') ? ' off' : ''}" id="xg-b-decor" title="الديكور" aria-label="إظهار أو إخفاء الديكور"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg></button>
        <button type="button" class="xg-ibtn" id="xg-b-rules">${I('book', 14)} القواعد</button>
        <button type="button" class="xg-ibtn red" id="xg-b-exit">خروج</button>
      </div>
    </div>
    <div class="xg-board" id="xg-board"></div>
  `;
  document.body.appendChild(ov);
  const db = ov.querySelector('#xg-b-decor');
  if (db) db.onclick = () => { if (window.HMT_TOGGLE_DECOR) window.HMT_TOGGLE_DECOR(); };
  ov.querySelector('#xg-b-rules').onclick = () => showRules(active.game);
  ov.querySelector('#xg-b-exit').onclick = closeAll;
  ov.querySelector('#xg-rot-exit').onclick = closeAll;
  clearInterval(timerInt);
  timerInt = setInterval(() => {
    const tEl = ov && ov.querySelector('#xg-tm');
    if (tEl && active && active.online && active.deadline) {
      tEl.textContent = Math.max(0, Math.ceil((active.deadline - Date.now()) / 1000)) + 'ث';
    }
  }, 500);
}

function openCapturePicker(cardId, options, isOnline) {
  const st = active.st;
  const el = openSub(`
    <h3>اختار كيفاش تهز</h3>
    <div style="display:grid;gap:8px">
      ${options.map((sub, i) => `
        <button type="button" class="xg-cap-opt" data-i="${i}">
          ${sub.map(id => {
            const c = st.table.find(t => t.id === id);
            return `<span class="xg-card sm">${chkCardHtml(c)}</span>`;
          }).join('')}
        </button>
      `).join('')}
    </div>
    <button type="button" class="xg-ibtn" id="xg-cap-x" style="justify-content:center">إلغاء</button>
  `);
  el.querySelector('#xg-cap-x').onclick = () => { active.selCard = null; closeSub(); renderBoard(); };
  el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const sub = options[+b.dataset.i];
    active.selCard = null; closeSub();
    if (isOnline) sendNet('chkobba', { t: 'play', cardId, capIds: sub });
    else { chkLocalPlay(st, 0, cardId, sub); renderBoard(); if (st.roundOver || st.over) showRoundModal(); else scheduleBot(); }
  });
}

function openColorPicker(cardId) {
  const el = openSub(`
    <h3>اختار اللون</h3>
    <div class="xg-colors">
      ${UNO_COLORS.map(c => `<button type="button" class="xg-cbtn ${c}" data-c="${c}">${UNO_COL_LBL[c]}</button>`).join('')}
    </div>
    <button type="button" class="xg-ibtn" id="xg-col-x" style="justify-content:center">إلغاء</button>
  `);
  el.querySelector('#xg-col-x').onclick = closeSub;
  el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const col = b.dataset.c; closeSub();
    if (active.online) sendNet('uno', { t: 'play', cardId, color: col });
    else { unoLocalPlay(active.st, 0, cardId, col); renderBoard(); if (active.st.roundOver || active.st.over) showRoundModal(); else scheduleBot(); }
  });
}

function showRoundModal() {
  const st = active.st;
  const mySeat = active.online ? st.mySeat : 0;
  let title = '', rows = '';
  if (active.game === 'chkobba') {
    const myTeam = st.teams === 2 && st.players.length === 4 ? mySeat % 2 : mySeat;
    const labelOf = t => (st.n === 4 || st.teams === 2 && st.players.length === 4 ? (t === 0 ? 'فريق 1' : 'فريق 2') : st.players[t].name);
    title = st.over ? (st.winnerTeam === myTeam ? 'مبروك! ربحت الشكبة' : 'هاردلك — خسرنا الطرح') : `نهاية الجولة ${st.round}`;
    const d = st.summary || {};
    const teamAvs = t => st.players.filter((_, i) => (st.teams === 2 && st.players.length === 4 ? i % 2 : i) === t).map(p => {
      const av = oppAvSrc(p);
      return av ? `<img class="xg-mini-av lg" src="${esc(av)}" alt="" style="--bot-ring:${oppRing(p)}">` : '';
    }).join('');
    rows = `<div class="xg-score-tbl">${st.scores.map((sc, t) => `
      <div class="xg-score-row ${st.over && st.winnerTeam === t ? 'win' : ''}">
        <span class="xg-win-p">${teamAvs(t)}<b>${esc(labelOf(t))}</b></span>
        <span>${d.delta ? '+' + d.delta[t] + ' | ' : ''}المجموع: <b>${sc}</b> / ${st.target}</span>
      </div>`).join('')}</div>
      ${d.awards ? `<div style="font-size:12px;color:#f3e8d2;text-align:center;line-height:1.8">
        ${d.awards.cards >= 0 ? `الكرطة: ${esc(labelOf(d.awards.cards))} · ` : ''}
        ${d.awards.dinari >= 0 ? `الديناري: ${esc(labelOf(d.awards.dinari))} · ` : ''}
        ${d.awards.haya >= 0 ? `السبعة الحية: ${esc(labelOf(d.awards.haya))} · ` : ''}
        ${d.awards.bermila >= 0 ? `البرميلة: ${esc(labelOf(d.awards.bermila))}` : ''}
      </div>` : ''}`;
  } else {
    const heroIdx = st.over ? st.winner : st.roundWinner;
    const heroP = heroIdx >= 0 ? st.players[heroIdx] : null;
    const heroAv = heroP ? oppAvSrc(heroP) : '';
    title = st.over ? (st.winner === mySeat ? 'مبروك! ربحت الأونو' : 'فاز ' + st.players[st.winner].name) : `فاز بالجولة: ${st.players[st.roundWinner].name}`;
    rows = `<div class="xg-score-tbl">${st.players.map((p, i) => {
      const av = oppAvSrc(p);
      return `<div class="xg-score-row ${st.over && st.winner === i ? 'win' : ''}">
        <span class="xg-win-p">${av ? `<img class="xg-mini-av lg" src="${esc(av)}" alt="" style="--bot-ring:${oppRing(p)}">` : ''}<b>${esc(p.name)}</b></span>
        <span><b>${st.scores[i]}</b> ${st.target === 1 ? 'نقطة' : '/ ' + st.target}</span>
      </div>`;
    }).join('')}</div>`;
    if (heroAv) title = `__AV__${heroAv}__RG__${oppRing(heroP)}__T__${title}`;
  }
  const titleHtml = title.startsWith('__AV__')
    ? (() => { const m = title.match(/^__AV__(.*?)__RG__(.*?)__T__(.*)$/); return m ? `<h3 class="xg-win-hd"><img class="xg-win-av" src="${esc(m[1])}" alt="" style="--bot-ring:${esc(m[2])}"><span>${esc(m[3])}</span></h3>` : `<h3>${esc(title)}</h3>`; })()
    : `<h3>${esc(title)}</h3>`;
  const el = openSub(`
    ${titleHtml}
    ${rows}
    ${st.over ? `<div id="xg-rm-st" style="text-align:center;color:#f3d58a;font-size:12.5px"></div>` : ''}
    <div class="xg-row c2">
      ${st.over
        ? `<button type="button" class="xg-act-btn green" id="xg-next">طرح جديد</button>`
        : `<button type="button" class="xg-act-btn green" id="xg-next">الجولة الجاية</button>`}
      <button type="button" class="xg-ibtn red" id="xg-home" style="justify-content:center">الرئيسية</button>
    </div>
  `);
  if (!active.online && st.over) recordResultOnce(st);
  el.querySelector('#xg-home').onclick = closeAll;
  el.querySelector('#xg-next').onclick = () => {
    closeSub();
    if (active.online) {
      sendNet(active.game, st.over ? { t: 'rematch' } : { t: 'next', seq: st.seq });
    } else if (st.over) {
      recordedSig = '';
      const cfg = active.game === 'chkobba'
        ? { n: st.n, target: st.target, diff: st.diff }
        : { n: st.n, target: st.target, stacking: st.stacking, diff: st.diff };
      startLocal(active.game, cfg);
    } else {
      if (active.game === 'chkobba') {
        st.deck = shuffle(CHK_SUITS.flatMap((s, si) => Array.from({ length: 10 }, (_, r) => ({ id: si * 10 + r + 1, s, r: r + 1 }))));
        st.table = [];
        st.hands = Array.from({ length: st.n }, () => []);
        st.captured = Array.from({ length: st.n }, () => []);
        st.chkobbas = Array.from({ length: st.n }, () => 0);
        st.dealer = (st.dealer + 1) % st.n; st.turn = (st.dealer + 1) % st.n;
        st.lastCapturer = -1; st.round++; st.roundOver = false; st.summary = null; st.lastPlay = null;
        chkLocalDeal(st);
      } else {
        const deck = unoMakeDeck();
        st.hands = Array.from({ length: st.n }, () => deck.splice(0, 7));
        const idx = deck.findIndex(c => c.c !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.v));
        const [first] = deck.splice(idx >= 0 ? idx : 0, 1);
        st.deck = deck; st.discard = [first]; st.activeColor = first.c;
        st.turn = st.roundWinner >= 0 ? st.roundWinner : 0; st.dir = 1;
        st.pendingDraw = 0; st.drewThisTurn = null;
        st.unoSaid = Array.from({ length: st.n }, () => false);
        st.round++; st.roundOver = false; st.roundWinner = -1; st.summary = null;
      }
      renderBoard(); scheduleBot();
    }
  };
}

function scheduleBot() {
  clearTimeout(botTmr);
  if (!active || active.online || !active.st || active.st.over || active.st.roundOver) return;
  if (active.st.turn === 0) return;
  botTmr = setTimeout(() => {
    if (!active || active.online || !active.st || active.st.over || active.st.roundOver) return;
    if (active.game === 'chkobba') chkBotStep(active.st);
    else unoBotStep(active.st);
    renderBoard();
    if (active.st.roundOver || active.st.over) showRoundModal();
    else scheduleBot();
  }, 750);
}

function oppAvSrc(p) {
  return (p && p.av) || (window.HMT_CHAR_BY_NAME && window.HMT_CHAR_BY_NAME(p && p.name)) || '';
}
function oppRing(p) {
  return (window.HMT_CHAR_RING && window.HMT_CHAR_RING(p && p.name)) || '#d9ab55';
}
function patchXgHand(handEl, cards, attrName, htmlFn, clsFn, onClick) {
  const keep = new Set(cards.map(c => String(c.id)));
  [...handEl.querySelectorAll('.xg-card')].forEach(el => {
    if (el.classList.contains('xg-c-out')) return;
    const id = el.getAttribute(attrName);
    if (!keep.has(id)) {
      el.classList.add('xg-c-out');
      el.style.pointerEvents = 'none';
      setTimeout(() => el.remove(), 210);
    }
  });
  const map = new Map();
  [...handEl.querySelectorAll('.xg-card:not(.xg-c-out)')].forEach(el => map.set(el.getAttribute(attrName), el));
  let prev = null;
  cards.forEach((c, i) => {
    const k = String(c.id);
    let el = map.get(k);
    const stStr = arcStyle(i, cards.length);
    const cls = clsFn(c, i);
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.setAttribute(attrName, k);
      el.className = cls + ' xg-c-in';
      el.setAttribute('style', stStr);
      el.innerHTML = htmlFn(c);
      el.onclick = () => onClick(c.id);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('xg-c-in')));
      map.set(k, el);
    } else {
      el.className = cls;
      el.setAttribute('style', stStr);
      el.onclick = () => onClick(c.id);
    }
    if (prev) { if (prev.nextElementSibling !== el) prev.insertAdjacentElement('afterend', el); }
    else if (handEl.firstElementChild !== el) handEl.insertBefore(el, handEl.firstElementChild);
    prev = el;
  });
}

function renderBoard() {
  if (!ov || !active || !active.st) return;
  const st = active.st;
  const mySeat = active.online ? st.mySeat : 0;
  const hand = active.online ? (st.hand || []) : (st.hands[mySeat] || []);
  const myTurn = st.turn === mySeat && !st.roundOver && !st.over;
  const sb = ov.querySelector('#xg-scorebar');
  const bd = ov.querySelector('#xg-board');
  const orderedOpps = Array.from({ length: st.players.length - 1 }, (_, k) => st.players[(mySeat + 1 + k) % st.players.length]);
  const shellKey = active.game + ':' + orderedOpps.length;
  if (bd.dataset.sk !== shellKey) {
    bd.innerHTML = `<div class="xg-stage">${chairsHtml(orderedOpps.length)}<div class="xg-table-shell" aria-hidden="true"><div class="xg-felt"><div class="xg-felt-brand">حومتنا</div></div></div></div><div class="xg-arena">${window.HMT_PROPS_HTML || TEA_SVG}<div class="xg-deck-slot"></div><div class="xg-opps-slot"></div><div class="xg-center"></div><div class="xg-sheet" aria-label="النقاط"></div><div class="xg-hand-wrap"><div class="xg-my-badge"></div><div class="xg-hand"></div></div><div class="xg-acts-slot"></div></div>`;
    bd.dataset.sk = shellKey;
  }
  const deckSlot = bd.querySelector('.xg-deck-slot');
  const oppsSlot = bd.querySelector('.xg-opps-slot');
  const centerEl = bd.querySelector('.xg-center');
  const sheetEl = bd.querySelector('.xg-sheet');
  const myBadge = bd.querySelector('.xg-my-badge');
  const handEl = bd.querySelector('.xg-hand');
  const actsSlot = bd.querySelector('.xg-acts-slot');
  const oppFanHtml = (cnt) => {
    const fn = Math.min(7, cnt);
    if (!fn) return '';
    return `<div class="xg-opp-fan" aria-hidden="true">${Array.from({ length: fn }, (_, k) => {
      const md = (fn - 1) / 2;
      const rt = ((k - md) * 8).toFixed(1);
      const dy = (Math.abs(k - md) * 1.4).toFixed(1);
      return `<i style="transform:translateY(${dy}px) rotate(${rt}deg)"></i>`;
    }).join('')}</div>`;
  };

  if (active.game === 'chkobba') {
    const labelOf = t => (st.teams === 2 && st.players.length === 4 ? (t === 0 ? 'فريق 1' : 'فريق 2') : st.players[t].name);
    const myTeam = st.teams === 2 && st.players.length === 4 ? mySeat % 2 : mySeat;
    const deckCnt = active.online ? st.deckCount : st.deck.length;
    const stkL = Math.max(1, Math.min(12, Math.round(deckCnt / 3.3))) + 'px';
    const sbHtml = `<span class="xg-meta ${myTurn ? 'turn-me' : ''}"><span>الجولة ${st.round}</span><span class="sep">·</span><span>${myTurn ? '<b>دورك</b>' : 'دور ' + esc(st.players[st.turn].name)}</span></span>` + (active.online ? `<span class="xg-timer" id="xg-tm"></span>` : '');
    if (sb.dataset.k !== sbHtml) { sb.innerHTML = sbHtml; sb.dataset.k = sbHtml; }
    const activeCaps = active.selCard ? chkCaptures(hand.find(c => c.id === active.selCard) || { r: -1 }, st.table) : [];
    const pickIds = new Set(activeCaps.flat());
    const dkHtml = `<div class="hmt-draw-dock xg-draw-dock" aria-label="كومة السحب"><span class="hmt-draw-num">${deckCnt}</span><div class="hmt-deck-stack ${deckCnt <= 0 ? 'empty' : ''}" style="--stk-l:${stkL}"><div class="hmt-deck-top"></div></div></div>`;
    if (deckSlot.dataset.k !== dkHtml) { deckSlot.innerHTML = dkHtml; deckSlot.dataset.k = dkHtml; }
    const opHtml = orderedOpps.map((p, idx) => {
      const cnt = active.online ? st.handCounts[p.seat] : st.hands[p.seat].length;
      const isDlr = st.dealer === p.seat;
      const av = oppAvSrc(p);
      const rg = oppRing(p);
      return `<div class="xg-opp xg-opp-circ ${oppPosClass(idx, orderedOpps.length)} ${st.turn === p.seat ? 'turn' : ''}" style="--bot-ring:${rg}">
        <div class="xg-opp-core">
          <div class="xg-circ-av" style="--bot-ring:${rg}">${av ? `<img src="${esc(av)}" alt="${esc(p.name)}">` : esc(p.name[0])}</div>
          <span class="xg-circ-cnt">${cnt}</span>
          <div class="xg-circ-meta"><b>${esc(p.name)}${isDlr ? '<span class="xg-dlr">م</span>' : ''}</b><small>ش ${st.chkobbas[p.seat]}${active.online && p.online === false ? ' · منقطع' : ''}</small></div>
        </div>
        ${oppFanHtml(cnt)}
      </div>`;
    }).join('');
    if (oppsSlot.dataset.k !== opHtml) { oppsSlot.innerHTML = opHtml; oppsSlot.dataset.k = opHtml; }
    const cHtml = `<div class="xg-status">${myTurn ? 'دورك — اختار ورقة' : 'دور ' + esc(st.players[st.turn].name)}</div>
      <div class="xg-table-row">${st.table.length ? st.table.map(c => {
        const rot = ((c.id * 7) % 7 - 3).toFixed(1);
        return `<div class="xg-card table-c ${pickIds.has(c.id) ? 'pick' : ''}" style="transform:rotate(${rot}deg)">${chkCardHtml(c)}</div>`;
      }).join('') : '<div class="xg-empty-tbl">الطاولة فارغة — أول ورقة تتطيح هنا</div>'}</div>`;
    if (centerEl.dataset.k !== cHtml) { centerEl.innerHTML = cHtml; centerEl.dataset.k = cHtml; }
    const chkMiniAv = t => {
      if (st.teams === 2 && st.players.length === 4) return '';
      const p = st.players[t], av = oppAvSrc(p);
      return av ? `<img class="xg-mini-av" src="${esc(av)}" alt="" style="--bot-ring:${oppRing(p)}">` : '';
    };
    const shHtml = `<div class="xg-sheet-h"><span>النقاط</span><span>/${st.target}</span></div>${st.scores.map((sc, t) => `<div class="xg-sheet-r ${t === myTeam ? 'me' : ''}"><span class="xg-sheet-p">${chkMiniAv(t)}<i>${esc(labelOf(t))}</i></span><b>${sc}</b></div>`).join('')}`;
    if (sheetEl.dataset.k !== shHtml) { sheetEl.innerHTML = shHtml; sheetEl.dataset.k = shHtml; }
    myBadge.innerHTML = `يدك: <b>${hand.length}</b> ${hand.length === 1 ? 'ورقة' : 'ورقات'}${st.dealer === mySeat ? ' · الموزّع' : ''}`;
    handEl.style.setProperty('--ov', handOverlap(hand.length, false) + 'px');
    patchXgHand(
      handEl, hand, 'data-cid', chkCardHtml,
      c => `xg-card ${myTurn && chkCaptures(c, st.table).length ? 'playable' : ''} ${!myTurn ? 'dim' : ''}`,
      cardId => {
        if (!myTurn) return;
        const card = hand.find(c => c.id === cardId);
        if (!card) return;
        const caps = chkCaptures(card, st.table);
        if (caps.length > 1) { active.selCard = cardId; openCapturePicker(cardId, caps, active.online); return; }
        if (active.online) sendNet('chkobba', { t: 'play', cardId, capIds: caps[0] || [] });
        else { chkLocalPlay(st, 0, cardId, caps[0] || []); renderBoard(); if (st.roundOver || st.over) showRoundModal(); else scheduleBot(); }
      }
    );
    if (actsSlot.dataset.k !== '') { actsSlot.innerHTML = ''; actsSlot.dataset.k = ''; }
  } else {
    const top = active.online ? st.top : st.discard[st.discard.length - 1];
    const deckCnt = active.online ? st.deckCount : st.deck.length;
    const stkL = Math.max(1, Math.min(12, Math.round(deckCnt / 9))) + 'px';
    const canUno = hand.length <= 2 && !st.unoSaid[mySeat] && !st.over && !st.roundOver;
    const colHex = UNO_COL_HEX[st.activeColor] || '#f3d58a';
    const sbHtml = `<span class="xg-meta ${myTurn ? 'turn-me' : ''}"><span>الجولة ${st.round}</span><span class="sep">·</span><span>${st.dir === 1 ? '↻' : '↺'}</span><span class="sep">·</span><span>${myTurn ? '<b>دورك</b>' : 'دور ' + esc(st.players[st.turn].name)}</span></span>` + (active.online ? `<span class="xg-timer" id="xg-tm"></span>` : '');
    if (sb.dataset.k !== sbHtml) { sb.innerHTML = sbHtml; sb.dataset.k = sbHtml; }
    const dkHtml = `<div class="hmt-draw-dock xg-draw-dock" aria-label="كومة السحب"><span class="hmt-draw-num" id="xg-draw-n">${deckCnt}</span><button type="button" class="hmt-deck-stack ${deckCnt <= 0 ? 'empty' : ''}" id="xg-draw" style="--stk-l:${stkL}" aria-label="اسحب" ${myTurn ? '' : 'disabled'}><div class="hmt-deck-top"></div></button></div>`;
    if (deckSlot.dataset.k !== dkHtml) {
      deckSlot.innerHTML = dkHtml; deckSlot.dataset.k = dkHtml;
      const dr = deckSlot.querySelector('#xg-draw');
      if (dr) dr.onclick = () => {
        const s = active && active.st;
        if (!s) return;
        const mSeat = active.online ? s.mySeat : 0;
        if (s.turn !== mSeat || s.roundOver || s.over) return;
        if (window.HMT_FLY_DRAW) window.HMT_FLY_DRAW(dr, handEl, window.HMT_DECK_BACK_URI);
        if (active.online) sendNet('uno', { t: 'draw' });
        else {
          const curTop = s.discard[s.discard.length - 1];
          if (s.pendingDraw > 0) { const k = s.pendingDraw; s.pendingDraw = 0; unoDrawN(s, 0, k); s.turn = unoNext(s, 0); }
          else if (s.drewThisTurn == null) {
            const card = unoDrawN(s, 0, 1);
            if (card && unoCan(card, curTop, s.activeColor, 0, s.stacking)) { s.drewThisTurn = card.id; say('تنجم ترمي الورقة اللي سحبتها أو تعدّى الدور'); }
            else s.turn = unoNext(s, 0);
          }
          renderBoard(); scheduleBot();
        }
      };
    } else {
      const dr = deckSlot.querySelector('#xg-draw');
      if (dr) { dr.disabled = !myTurn; dr.style.setProperty('--stk-l', stkL); dr.classList.toggle('empty', deckCnt <= 0); }
      const dn = deckSlot.querySelector('#xg-draw-n');
      if (dn && dn.textContent !== String(deckCnt)) dn.textContent = String(deckCnt);
    }
    const opHtml = orderedOpps.map((p, idx) => {
      const cnt = active.online ? st.handCounts[p.seat] : st.hands[p.seat].length;
      const canCatch = cnt === 1 && !st.unoSaid[p.seat];
      const av = oppAvSrc(p);
      const rg = oppRing(p);
      return `<div class="xg-opp xg-opp-circ ${oppPosClass(idx, orderedOpps.length)} ${st.turn === p.seat ? 'turn' : ''}" style="--bot-ring:${rg}">
        <div class="xg-opp-core">
          <div class="xg-circ-av" style="--bot-ring:${rg}">${av ? `<img src="${esc(av)}" alt="${esc(p.name)}">` : esc(p.name[0])}</div>
          <span class="xg-circ-cnt">${cnt}</span>
          <div class="xg-circ-meta"><b>${esc(p.name)}</b>${st.unoSaid[p.seat] ? '<small>أونو!</small>' : ''}${active.online && p.online === false ? '<small>منقطع</small>' : ''}</div>
          ${canCatch ? `<button type="button" class="xg-catch" data-catch="${p.seat}">أونو! +2</button>` : ''}
        </div>
        ${oppFanHtml(cnt)}
      </div>`;
    }).join('');
    if (oppsSlot.dataset.k !== opHtml) {
      oppsSlot.innerHTML = opHtml; oppsSlot.dataset.k = opHtml;
      oppsSlot.querySelectorAll('[data-catch]').forEach(b => b.onclick = () => {
        const target = +b.dataset.catch;
        if (active.online) sendNet('uno', { t: 'catch', target });
        else if (st.hands[target].length === 1 && !st.unoSaid[target]) {
          unoDrawN(st, target, 2); flash('قفشتو! +2'); renderBoard();
        }
      });
    }
    const cHtml = `<div class="xg-status ${st.pendingDraw > 0 ? 'warn' : ''}">${st.pendingDraw > 0 ? `عقوبة +${st.pendingDraw} ${myTurn ? '— اسحب من الكومة أو زيد +2/+4' : ''}` : (myTurn ? 'دورك' : 'دور ' + esc(st.players[st.turn].name))}</div>
      <div class="xg-piles">
        <div class="xg-dir-ind" aria-label="الاتجاه">${st.dir === 1 ? '↻' : '↺'}</div>
        <div class="xg-pile-col"><div class="xg-uno-top-wrap" style="--uc:${colHex}"><div class="xg-color-ring"></div><div class="xg-card uno-c table-c">${unoCardHtml(top)}</div></div><div class="xg-pile-lbl"><span class="xg-color-lbl"><i style="background:${colHex}"></i>${UNO_COL_LBL[st.activeColor] || ''}</span></div></div>
      </div>`;
    if (centerEl.dataset.k !== cHtml) { centerEl.innerHTML = cHtml; centerEl.dataset.k = cHtml; }
    const shHtml = `<div class="xg-sheet-h"><span>النقاط</span><span>${st.target === 1 ? 'طرح' : '/' + st.target}</span></div>${st.players.map((p, i) => {
      const av = oppAvSrc(p);
      return `<div class="xg-sheet-r ${i === mySeat ? 'me' : ''}"><span class="xg-sheet-p">${av ? `<img class="xg-mini-av" src="${esc(av)}" alt="" style="--bot-ring:${oppRing(p)}">` : ''}<i>${esc(p.name)}</i></span><b>${st.scores[i]}</b></div>`;
    }).join('')}`;
    if (sheetEl.dataset.k !== shHtml) { sheetEl.innerHTML = shHtml; sheetEl.dataset.k = shHtml; }
    myBadge.innerHTML = `يدك: <b>${hand.length}</b> ${hand.length === 1 ? 'ورقة' : 'ورقات'}${st.unoSaid[mySeat] ? ' · أونو!' : ''}`;
    handEl.style.setProperty('--ov', handOverlap(hand.length, true) + 'px');
    patchXgHand(
      handEl, hand, 'data-uid', unoCardHtml,
      c => `xg-card uno-c ${myTurn && unoCan(c, top, st.activeColor, st.pendingDraw, st.stacking) ? 'playable' : 'dim'}`,
      cid => {
        if (!myTurn) return;
        const card = hand.find(c => c.id === cid);
        if (!card || !unoCan(card, top, st.activeColor, st.pendingDraw, st.stacking)) return;
        if (card.c === 'wild') { openColorPicker(cid); return; }
        if (active.online) sendNet('uno', { t: 'play', cardId: cid });
        else { unoLocalPlay(st, 0, cid, card.c); renderBoard(); if (st.roundOver || st.over) showRoundModal(); else scheduleBot(); }
      }
    );
    const acHtml = (canUno || (myTurn && st.drewThisTurn != null))
      ? `<div class="xg-hand-acts">${canUno ? `<button type="button" class="xg-act-btn uno-call" id="xg-uno-btn">أونو!</button>` : ''}${myTurn && st.drewThisTurn != null ? `<button type="button" class="xg-act-btn" id="xg-pass-btn">تعدّى الدور</button>` : ''}</div>`
      : '';
    if (actsSlot.dataset.k !== acHtml) {
      actsSlot.innerHTML = acHtml; actsSlot.dataset.k = acHtml;
      const ub = actsSlot.querySelector('#xg-uno-btn');
      if (ub) ub.onclick = () => {
        if (active.online) sendNet('uno', { t: 'uno' });
        else { st.unoSaid[0] = true; flash('أونو!'); renderBoard(); }
      };
      const pb = actsSlot.querySelector('#xg-pass-btn');
      if (pb) pb.onclick = () => {
        if (active.online) sendNet('uno', { t: 'pass' });
        else { st.drewThisTurn = null; st.turn = unoNext(st, 0); renderBoard(); scheduleBot(); }
      };
    }
  }
}

window.LASMER_GAMES = { openSetup, openCode, close: closeAll, showRules };
})();
