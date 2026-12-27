'use strict';
// Server-authoritative multiplayer engines for Chkobba (شكبة) and UNO (أونو).
// Completely isolated from Rummy rooms in game.js; shares only player identity & ban status.
const crypto = require('crypto');

const tx = (w, g, d) => {
  if (w && w.readyState === 1) {
    try { w.send(JSON.stringify({ k: 'xgame', g, d })); } catch (_) {}
  }
};
const clean = (s, n) => String(s || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, n);
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
};
const pickNum = (v, list, def) => (list.includes(Number(v)) ? Number(v) : def);

// Shared room maps (isolated by game key)
const pools = { chkobba: new Map(), uno: new Map() };
const fails = new Map();
setInterval(() => fails.clear(), 6e4).unref();

const newCode = (pool) => {
  for (let t = 0; t < 40; t++) {
    const c = String(crypto.randomInt(0, 10000)).padStart(4, '0');
    if (!pool.has(c)) return c;
  }
  for (let c = 0; c < 10000; c++) {
    const k = String(c).padStart(4, '0');
    if (!pool.has(k)) return k;
  }
  return '';
};

// =====================================================================
//  CHKOBBA (الشكبة التونسية) — 40 cards, 2 or 4 players (2v2 in 4p)
// =====================================================================
const CHK_SUITS = ['dinari', 'coeur', 'spada', 'trifla'];

function chkDeck() {
  const d = [];
  let id = 1;
  for (const s of CHK_SUITS) {
    for (let r = 1; r <= 10; r++) {
      d.push({ id: id++, s, r });
    }
  }
  return shuffle(d);
}

// Returns array of valid capture subsets (each subset is an array of table card ids).
// Classic Chkobba rule: if single matching rank exists on table, player MUST take a single card of that rank.
function chkCaptures(card, table) {
  const singles = table.filter(c => c.r === card.r).map(c => [c.id]);
  if (singles.length) return singles;
  const out = [];
  const n = table.length;
  function dfs(idx, sum, chosen) {
    if (sum === card.r && chosen.length >= 2) { out.push(chosen.slice()); return; }
    if (sum >= card.r || idx >= n) return;
    for (let i = idx; i < n; i++) {
      if (sum + table[i].r <= card.r) {
        chosen.push(table[i].id);
        dfs(i + 1, sum + table[i].r, chosen);
        chosen.pop();
      }
    }
  }
  dfs(0, 0, []);
  return out;
}

function chkDealCards(st, firstDeal) {
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < st.n; i++) {
      if (st.hands[i].length < 3 && st.deck.length > 0) {
        st.hands[i].push(st.deck.shift());
      }
    }
  }
  if (firstDeal) {
    while (st.table.length < 4 && st.deck.length > 0) {
      st.table.push(st.deck.shift());
    }
  }
}

function chkStartCut(st) {
  st.phase = 'cut';
  st.cutCard = st.deck.length > 0 ? st.deck.pop() : null;
  st.turn = st.cutter;
}

function chkCut(st, seat, choice) {
  if (st.over || st.roundOver || st.phase !== 'cut') return { ok: false, err: 'not_cut_phase' };
  if (seat !== st.cutter) return { ok: false, err: 'not_cutter' };
  if (choice !== 'keep' && choice !== 'table') return { ok: false, err: 'bad_choice' };
  const card = st.cutCard;
  if (card) {
    if (choice === 'keep') st.hands[st.cutter].push(card);
    else st.table.push(card);
  }
  st.cutCard = null;
  st.cutChoice = choice;
  st.phase = 'play';
  chkDealCards(st, true);
  st.turn = st.cutter;
  st.lastPlay = { seat: st.cutter, action: 'cut', choice, card: choice === 'table' ? card : null };
  st.seq++;
  return { ok: true, choice, card };
}

function chkCreateMatch(S, players) {
  const deck = chkDeck();
  const n = players.length;
  const dealer = n - 1;
  const cutter = (dealer + 1) % n;
  const st = {
    game: 'chkobba',
    target: S.target === 11 ? 11 : 21,
    n,
    teams: n === 4 ? 2 : n,
    deck,
    table: [],
    hands: Array.from({ length: n }, () => []),
    captured: Array.from({ length: n }, () => []),
    chkobbas: Array.from({ length: n }, () => 0),
    scores: Array.from({ length: n === 4 ? 2 : n }, () => 0),
    dealer,
    cutter,
    phase: 'cut',
    cutCard: null,
    cutChoice: null,
    turn: cutter,
    lastCapturer: -1,
    round: 1,
    over: false,
    roundOver: false,
    lastPlay: null,
    summary: null,
    seq: 1,
  };
  chkStartCut(st);
  return st;
}

function chkScoreRound(st) {
  const teamOf = (i) => (st.n === 4 ? i % 2 : i);
  if (st.table.length && st.lastCapturer >= 0) {
    st.captured[st.lastCapturer].push(...st.table);
    st.table = [];
  }
  const tCount = st.scores.length;
  const groups = Array.from({ length: tCount }, () => []);
  const chkPts = Array.from({ length: tCount }, () => 0);
  for (let i = 0; i < st.n; i++) {
    const t = teamOf(i);
    groups[t].push(...st.captured[i]);
    chkPts[t] += st.chkobbas[i];
  }
  const delta = Array.from({ length: tCount }, (_, t) => chkPts[t]);
  const detail = {
    cards: groups.map(g => g.length),
    dinari: groups.map(g => g.filter(c => c.s === 'dinari').length),
    sevens: groups.map(g => g.filter(c => c.r === 7).length),
    sixes: groups.map(g => g.filter(c => c.r === 6).length),
    haya: groups.map(g => g.some(c => c.s === 'dinari' && c.r === 7)),
    chkobbas: chkPts,
    bermilaBaji: false,
    awards: { cards: -1, dinari: -1, haya: -1, bermila: -1 },
  };
  const awardUnique = (arr) => {
    const max = Math.max(...arr);
    const idxs = arr.map((v, i) => (v === max ? i : -1)).filter(i => i >= 0);
    return idxs.length === 1 ? idxs[0] : -1;
  };
  // الكارطة (التعادل 20-20 دون نقطة)
  const wCards = awardUnique(detail.cards);
  if (wCards >= 0) { delta[wCards] += 1; detail.awards.cards = wCards; }
  // الديناري (الأكثر بشرط 6 على الأقل، التعادل دون نقطة)
  const wDin = awardUnique(detail.dinari);
  if (wDin >= 0 && detail.dinari[wDin] >= 6) { delta[wDin] += 1; detail.awards.dinari = wDin; }
  // الحيّة (صاحب 7 ديناري)
  const wHaya = detail.haya.findIndex(Boolean);
  if (wHaya >= 0) { delta[wHaya] += 1; detail.awards.haya = wHaya; }
  // البرميلة: 3 سبعات، أو سبعتان مع 3 ستّات (إذا لكل لاعب سبعتان وستّتان = باجي، لا أحد يأخذها)
  const bermWinners = detail.sevens
    .map((sv, i) => (sv >= 3 || (sv === 2 && detail.sixes[i] >= 3) ? i : -1))
    .filter(i => i >= 0);
  if (bermWinners.length === 1) {
    delta[bermWinners[0]] += 1;
    detail.awards.bermila = bermWinners[0];
  } else {
    detail.bermilaBaji = true;
  }

  for (let t = 0; t < tCount; t++) st.scores[t] += delta[t];
  detail.delta = delta;
  detail.totals = st.scores.slice();
  st.summary = detail;
  st.roundOver = true;

  const maxScore = Math.max(...st.scores);
  const leaders = st.scores.map((v, i) => (v === maxScore ? i : -1)).filter(i => i >= 0);
  if (maxScore >= st.target && leaders.length === 1) {
    st.over = true;
    st.winnerTeam = leaders[0];
  }
  st.seq++;
}

function chkNextRound(st) {
  if (st.over) return;
  st.deck = chkDeck();
  st.table = [];
  st.hands = Array.from({ length: st.n }, () => []);
  st.captured = Array.from({ length: st.n }, () => []);
  st.chkobbas = Array.from({ length: st.n }, () => 0);
  st.dealer = (st.dealer + 1) % st.n;
  st.cutter = (st.dealer + 1) % st.n;
  st.turn = st.cutter;
  st.cutChoice = null;
  st.lastCapturer = -1;
  st.round++;
  st.roundOver = false;
  st.summary = null;
  st.lastPlay = null;
  chkStartCut(st);
  st.seq++;
}

function chkPlay(st, seat, cardId, capIds) {
  if (st.over || st.roundOver || st.phase === 'cut' || seat !== st.turn) return { ok: false, err: 'not_turn' };
  const hand = st.hands[seat];
  const idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return { ok: false, err: 'card_missing' };
  const card = hand[idx];
  const legal = chkCaptures(card, st.table);
  let chosen = null;
  if (legal.length) {
    if (Array.isArray(capIds) && capIds.length) {
      const want = capIds.slice().sort((a, b) => a - b).join(',');
      chosen = legal.find(s => s.slice().sort((a, b) => a - b).join(',') === want) || null;
      if (!chosen) return { ok: false, err: 'bad_capture' };
    } else if (legal.length === 1) {
      chosen = legal[0];
    } else {
      return { ok: false, err: 'choose_capture', options: legal };
    }
  }
  hand.splice(idx, 1);
  let gotChkobba = false;
  let capturedCards = [];
  if (chosen) {
    const idSet = new Set(chosen);
    capturedCards = st.table.filter(c => idSet.has(c.id));
    st.table = st.table.filter(c => !idSet.has(c.id));
    st.captured[seat].push(card, ...capturedCards);
    st.lastCapturer = seat;
    // الشكبة: إفراغ الطاولة = نقطة، ولا تُحسب بآخر ورقة في الكومة/الجولة
    const anyLeft = st.deck.length > 0 || st.hands.some(h => h.length > 0);
    if (st.table.length === 0 && anyLeft) {
      st.chkobbas[seat] += 1;
      gotChkobba = true;
    }
  } else {
    st.table.push(card);
  }
  st.lastPlay = { seat, card, captured: capturedCards, chkobba: gotChkobba };
  st.turn = (st.turn + 1) % st.n;
  st.seq++;

  if (st.hands.every(h => h.length === 0)) {
    if (st.deck.length > 0) {
      chkDealCards(st, false);
    } else {
      chkScoreRound(st);
    }
  }
  return { ok: true, gotChkobba };
}

function chkTeamDinari(st, seat) {
  const t = st.n === 4 ? seat % 2 : seat;
  let cnt = 0;
  for (let i = 0; i < st.n; i++) {
    if ((st.n === 4 ? i % 2 : i) !== t) continue;
    for (const c of st.captured[i]) if (c.s === 'dinari') cnt++;
  }
  return cnt;
}

function chkPickCut(card) {
  if (!card) return 'table';
  if (card.s === 'dinari' && card.r === 7) return 'keep';
  if (card.r === 7) return 'keep';
  if (card.s === 'dinari' && card.r >= 5) return 'keep';
  if (card.r === 6) return 'keep';
  return 'table';
}

// Hard Bot AI: prioritizes 7 dinari > 7s > dinari (chasing 6 dinari) & avoids leaving table sum <= 10.
function chkPickMove(st, seat) {
  const hand = st.hands[seat] || [];
  if (!hand.length) return null;
  const myDin = chkTeamDinari(st, seat);
  const needDin = myDin < 6;
  const anyLeftAfter = st.deck.length > 0 || st.hands.some((h, i) => (i === seat ? h.length > 1 : h.length > 0));
  let best = null;
  for (const c of hand) {
    const caps = chkCaptures(c, st.table);
    for (const sub of caps) {
      const idSet = new Set(sub);
      const taken = [c, ...st.table.filter(t => idSet.has(t.id))];
      const rem = st.table.filter(t => !idSet.has(t.id));
      const remSum = rem.reduce((a, x) => a + x.r, 0);
      const clears = rem.length === 0 && anyLeftAfter ? 160 : 0;
      const haya = taken.some(x => x.s === 'dinari' && x.r === 7) ? 1000 : 0;
      const sev = taken.filter(x => x.r === 7).length * 120;
      const dinTaken = taken.filter(x => x.s === 'dinari').length;
      const din = dinTaken * (needDin ? 45 : 20) + (needDin && dinTaken > 0 && myDin + dinTaken >= 6 ? 80 : 0);
      const six = taken.filter(x => x.r === 6).length * 25;
      const leavePenalty = rem.length > 0 && remSum <= 10 ? -90 : 0;
      const sc = haya + sev + din + clears + six + taken.length * 6 + leavePenalty;
      if (!best || sc > best.sc) best = { card: c, cap: sub, sc };
    }
  }
  if (best) return best;
  const tableSum = st.table.reduce((a, x) => a + x.r, 0);
  let toss = null;
  for (const c of hand) {
    const newSum = tableSum + c.r;
    const isHaya = c.s === 'dinari' && c.r === 7 ? -1000 : 0;
    const isSev = c.r === 7 ? -180 : 0;
    const isDin = c.s === 'dinari' ? (needDin ? -110 : -60) : 0;
    const isSix = c.r === 6 ? -25 : 0;
    const sumPenalty = newSum <= 10 ? -120 : 0;
    const sc = isHaya + isSev + isDin + isSix + sumPenalty - c.r;
    if (!toss || sc > toss.sc) toss = { card: c, cap: [], sc };
  }
  return toss;
}

function chkAuto(st) {
  if (st.roundOver && !st.over) { chkNextRound(st); return; }
  if (st.over) return;
  if (st.phase === 'cut') {
    chkCut(st, st.cutter, chkPickCut(st.cutCard));
    return;
  }
  const seat = st.turn;
  const mv = chkPickMove(st, seat);
  if (mv) chkPlay(st, seat, mv.card.id, mv.cap);
}

function chkView(st, seat, players) {
  return {
    game: 'chkobba',
    seq: st.seq,
    target: st.target,
    round: st.round,
    dealer: st.dealer,
    cutter: st.cutter,
    phase: st.phase || 'play',
    cutCard: st.phase === 'cut' && seat === st.cutter ? st.cutCard : null,
    turn: st.turn,
    mySeat: seat,
    deckCount: st.deck.length,
    table: st.table,
    hand: st.hands[seat] || [],
    handCounts: st.hands.map(h => h.length),
    capturedCounts: st.captured.map(c => c.length),
    chkobbas: st.chkobbas,
    scores: st.scores,
    teams: st.teams,
    players: players.map((p, i) => ({ id: p.id, name: p.name, seat: i, team: st.n === 4 ? i % 2 : i, online: !!p.w })),
    lastPlay: st.lastPlay,
    roundOver: st.roundOver,
    over: st.over,
    summary: st.summary,
    winnerTeam: st.winnerTeam != null ? st.winnerTeam : -1,
  };
}

// =====================================================================
//  UNO (أونو) — 108 cards, 2 to 4 players
// =====================================================================
const UNO_COLORS = ['red', 'yellow', 'green', 'blue'];

function unoDeck() {
  const d = [];
  let id = 1;
  for (const c of UNO_COLORS) {
    d.push({ id: id++, c, v: '0' });
    for (let r = 1; r <= 9; r++) {
      d.push({ id: id++, c, v: String(r) });
      d.push({ id: id++, c, v: String(r) });
    }
    for (const a of ['skip', 'reverse', 'draw2']) {
      d.push({ id: id++, c, v: a });
      d.push({ id: id++, c, v: a });
    }
  }
  for (let i = 0; i < 4; i++) {
    d.push({ id: id++, c: 'wild', v: 'wild' });
    d.push({ id: id++, c: 'wild', v: 'wild4' });
  }
  return shuffle(d);
}

function unoCardPoints(card) {
  if (card.v === 'wild' || card.v === 'wild4') return 50;
  if (card.v === 'skip' || card.v === 'reverse' || card.v === 'draw2') return 20;
  return Number(card.v) || 0;
}

function unoCanPlay(card, top, activeColor, pendingDraw, stacking) {
  if (pendingDraw > 0) {
    if (!stacking) return false;
    return card.v === 'draw2' || card.v === 'wild4';
  }
  if (card.c === 'wild') return true;
  return card.c === activeColor || card.v === top.v;
}

function unoRefillDeck(st) {
  if (st.deck.length > 0) return;
  if (st.discard.length <= 1) return;
  const top = st.discard.pop();
  st.deck = shuffle(st.discard);
  st.discard = [top];
}

function unoDrawCards(st, seat, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    unoRefillDeck(st);
    if (!st.deck.length) break;
    const c = st.deck.pop();
    st.hands[seat].push(c);
    drawn.push(c);
  }
  if (st.hands[seat].length > 1) st.unoSaid[seat] = false;
  return drawn;
}

function unoCreateMatch(S, players) {
  const deck = unoDeck();
  const n = players.length;
  const hands = Array.from({ length: n }, () => deck.splice(0, 7));
  // Flip a number card to start cleanly
  let idx = deck.findIndex(c => c.c !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.v));
  if (idx < 0) idx = 0;
  const [first] = deck.splice(idx, 1);
  return {
    game: 'uno',
    target: S.target,
    stacking: !!S.stacking,
    n,
    deck,
    discard: [first],
    activeColor: first.c,
    hands,
    scores: Array.from({ length: n }, () => 0),
    turn: 0,
    dir: 1,
    pendingDraw: 0,
    drewThisTurn: null,
    unoSaid: Array.from({ length: n }, () => false),
    round: 1,
    over: false,
    roundOver: false,
    winner: -1,
    roundWinner: -1,
    lastPlay: null,
    summary: null,
    seq: 1,
  };
}

function unoNextIdx(st, from, steps = 1) {
  return (from + st.dir * steps + st.n * 10) % st.n;
}

function unoFinishRound(st, winnerSeat) {
  let pts = 0;
  for (let i = 0; i < st.n; i++) {
    if (i === winnerSeat) continue;
    pts += st.hands[i].reduce((a, c) => a + unoCardPoints(c), 0);
  }
  st.scores[winnerSeat] += pts;
  st.roundWinner = winnerSeat;
  st.roundOver = true;
  st.summary = { winner: winnerSeat, roundPts: pts, totals: st.scores.slice() };
  if (st.target === 1 || st.scores[winnerSeat] >= st.target) {
    st.over = true;
    const maxScore = Math.max(...st.scores);
    st.winner = st.scores.indexOf(maxScore);
  }
  st.seq++;
}

function unoNextRound(st) {
  if (st.over) return;
  const deck = unoDeck();
  st.hands = Array.from({ length: st.n }, () => deck.splice(0, 7));
  let idx = deck.findIndex(c => c.c !== 'wild' && !['skip', 'reverse', 'draw2'].includes(c.v));
  if (idx < 0) idx = 0;
  const [first] = deck.splice(idx, 1);
  st.deck = deck;
  st.discard = [first];
  st.activeColor = first.c;
  st.turn = st.roundWinner >= 0 ? st.roundWinner : 0;
  st.dir = 1;
  st.pendingDraw = 0;
  st.drewThisTurn = null;
  st.unoSaid = Array.from({ length: st.n }, () => false);
  st.round++;
  st.roundOver = false;
  st.roundWinner = -1;
  st.summary = null;
  st.lastPlay = null;
  st.seq++;
}

function unoPlay(st, seat, cardId, chosenColor) {
  if (st.over || st.roundOver || seat !== st.turn) return { ok: false, err: 'not_turn' };
  const hand = st.hands[seat];
  const idx = hand.findIndex(c => c.id === cardId);
  if (idx < 0) return { ok: false, err: 'card_missing' };
  const card = hand[idx];
  const top = st.discard[st.discard.length - 1];
  if (!unoCanPlay(card, top, st.activeColor, st.pendingDraw, st.stacking)) {
    return { ok: false, err: 'illegal_card' };
  }
  if (card.c === 'wild') {
    if (!UNO_COLORS.includes(chosenColor)) return { ok: false, err: 'pick_color' };
  }
  hand.splice(idx, 1);
  st.discard.push(card);
  st.activeColor = card.c === 'wild' ? chosenColor : card.c;
  st.drewThisTurn = null;
  if (hand.length !== 1) st.unoSaid[seat] = false;
  st.lastPlay = { seat, card, color: st.activeColor, action: 'play' };

  if (hand.length === 0) {
    unoFinishRound(st, seat);
    return { ok: true, won: true };
  }

  let step = 1;
  if (card.v === 'reverse') {
    if (st.n === 2) step = 2;
    else st.dir *= -1;
  } else if (card.v === 'skip') {
    step = 2;
  } else if (card.v === 'draw2') {
    if (st.stacking) {
      st.pendingDraw += 2;
    } else {
      const target = unoNextIdx(st, seat, 1);
      unoDrawCards(st, target, 2);
      step = 2;
    }
  } else if (card.v === 'wild4') {
    if (st.stacking) {
      st.pendingDraw += 4;
    } else {
      const target = unoNextIdx(st, seat, 1);
      unoDrawCards(st, target, 4);
      step = 2;
    }
  }
  st.turn = unoNextIdx(st, seat, step);
  st.seq++;
  return { ok: true };
}

function unoDraw(st, seat) {
  if (st.over || st.roundOver || seat !== st.turn) return { ok: false, err: 'not_turn' };
  if (st.pendingDraw > 0) {
    const cnt = st.pendingDraw;
    st.pendingDraw = 0;
    unoDrawCards(st, seat, cnt);
    st.lastPlay = { seat, action: 'draw_penalty', count: cnt };
    st.turn = unoNextIdx(st, seat, 1);
    st.seq++;
    return { ok: true, count: cnt };
  }
  if (st.drewThisTurn != null) return { ok: false, err: 'already_drew' };
  const [card] = unoDrawCards(st, seat, 1);
  if (!card) {
    st.turn = unoNextIdx(st, seat, 1);
    st.seq++;
    return { ok: true, pass: true };
  }
  const top = st.discard[st.discard.length - 1];
  if (unoCanPlay(card, top, st.activeColor, 0, st.stacking)) {
    st.drewThisTurn = card.id;
    st.lastPlay = { seat, action: 'draw', count: 1 };
    st.seq++;
    return { ok: true, cardId: card.id, canPlay: true };
  }
  st.lastPlay = { seat, action: 'draw_pass', count: 1 };
  st.turn = unoNextIdx(st, seat, 1);
  st.seq++;
  return { ok: true, canPlay: false };
}

function unoPass(st, seat) {
  if (st.over || st.roundOver || seat !== st.turn) return { ok: false, err: 'not_turn' };
  if (st.drewThisTurn == null) return { ok: false, err: 'must_draw' };
  st.drewThisTurn = null;
  st.lastPlay = { seat, action: 'pass' };
  st.turn = unoNextIdx(st, seat, 1);
  st.seq++;
  return { ok: true };
}

function unoSay(st, seat) {
  if (st.over || st.roundOver) return { ok: false };
  if (st.hands[seat] && st.hands[seat].length <= 2) {
    st.unoSaid[seat] = true;
    st.lastPlay = { seat, action: 'uno' };
    st.seq++;
    return { ok: true };
  }
  return { ok: false };
}

function unoCatch(st, callerSeat, targetSeat) {
  if (st.over || st.roundOver || callerSeat === targetSeat) return { ok: false };
  if (targetSeat < 0 || targetSeat >= st.n) return { ok: false };
  if (st.hands[targetSeat].length === 1 && !st.unoSaid[targetSeat]) {
    unoDrawCards(st, targetSeat, 2);
    st.lastPlay = { seat: callerSeat, target: targetSeat, action: 'catch', count: 2 };
    st.seq++;
    return { ok: true };
  }
  return { ok: false };
}

function unoAuto(st) {
  if (st.roundOver && !st.over) { unoNextRound(st); return; }
  if (st.over) return;
  const seat = st.turn;
  const hand = st.hands[seat];
  const top = st.discard[st.discard.length - 1];
  const playable = hand.filter(c => unoCanPlay(c, top, st.activeColor, st.pendingDraw, st.stacking));
  if (playable.length) {
    const choice = playable.sort((a, b) => (a.c === 'wild' ? 1 : 0) - (b.c === 'wild' ? 1 : 0))[0];
    let col = st.activeColor;
    if (choice.c === 'wild') {
      const counts = UNO_COLORS.map(c => ({ c, n: hand.filter(x => x.c === c).length })).sort((a, b) => b.n - a.n);
      col = counts[0].c;
    }
    if (hand.length === 2) st.unoSaid[seat] = true;
    unoPlay(st, seat, choice.id, col);
    return;
  }
  if (st.drewThisTurn != null) { unoPass(st, seat); return; }
  const res = unoDraw(st, seat);
  if (res.canPlay) {
    const drawn = hand.find(c => c.id === res.cardId);
    if (drawn) {
      let col = st.activeColor;
      if (drawn.c === 'wild') {
        const counts = UNO_COLORS.map(c => ({ c, n: hand.filter(x => x.c === c).length })).sort((a, b) => b.n - a.n);
        col = counts[0].c;
      }
      if (hand.length === 2) st.unoSaid[seat] = true;
      unoPlay(st, seat, drawn.id, col);
    }
  }
}

function unoView(st, seat, players) {
  return {
    game: 'uno',
    seq: st.seq,
    target: st.target,
    stacking: st.stacking,
    round: st.round,
    turn: st.turn,
    dir: st.dir,
    mySeat: seat,
    deckCount: st.deck.length,
    top: st.discard[st.discard.length - 1],
    activeColor: st.activeColor,
    pendingDraw: st.pendingDraw,
    drewThisTurn: seat === st.turn ? st.drewThisTurn : null,
    hand: st.hands[seat] || [],
    handCounts: st.hands.map(h => h.length),
    unoSaid: st.unoSaid.slice(),
    scores: st.scores.slice(),
    players: players.map((p, i) => ({ id: p.id, name: p.name, seat: i, online: !!p.w })),
    lastPlay: st.lastPlay,
    roundOver: st.roundOver,
    over: st.over,
    summary: st.summary,
    winner: st.winner,
    roundWinner: st.roundWinner,
  };
}

// =====================================================================
//  WebSocket Room Router
// =====================================================================
const sendLobby = (g, R) => {
  const pkt = { t: 'lobby', code: R.code, game: g, pl: R.P.map(p => ({ id: p.id, name: p.name })), S: R.S, own: R.own, quick: !!R.quick };
  R.P.forEach(p => tx(p.w, g, pkt));
};

const sendState = (g, R) => {
  if (!R.st) return;
  const now = Date.now();
  const key = R.st.seq + ':' + R.st.turn + ':' + R.st.roundOver + ':' + R.st.over;
  if (key !== R.key) {
    R.key = key;
    R.t = now;
    R.deadline = now + (g === 'chkobba' ? 45000 : 40000);
  }
  const rem = Math.max(0, R.deadline - now);
  R.P.forEach((p, i) => {
    const view = g === 'chkobba' ? chkView(R.st, i, R.P) : unoView(R.st, i, R.P);
    tx(p.w, g, { t: 'state', st: view, remaining: rem });
  });
};

const startMatch = (g, R) => {
  R.rm = new Set();
  R.key = '';
  R.st = g === 'chkobba' ? chkCreateMatch(R.S, R.P) : unoCreateMatch(R.S, R.P);
  R.P.forEach(p => tx(p.w, g, { t: 'start', seats: R.P.map(x => x.id), S: R.S }));
  sendState(g, R);
};

function message(w, g, m, ip, isBannedFn) {
  if (!pools[g] || !m || typeof m !== 'object') return;
  const pool = pools[g];

  if (m.t === 'join' || m.t === 'quick') {
    if ((fails.get(ip) || 0) > 15) return tx(w, g, { t: 'err', m: 'برشا محاولات، استنى دقيقة' });
    if (typeof m.key !== 'string' || m.key.length < 32) return tx(w, g, { t: 'err', m: 'حدّث اللعبة' });
    const id = crypto.createHash('sha256').update(m.key).digest('hex').slice(0, 16);
    if (isBannedFn && isBannedFn(id)) {
      tx(w, g, { t: 'banned', reason: 'حسابك محظور بسبب الغش أو التلاعب' });
      try { w.close(); } catch (_) {}
      return;
    }
    // Detach from any previous extra-game room on same socket
    leave(w);

    let code = String(m.code || '').slice(-4);
    let R = m.t === 'quick' ? null : pool.get(code);
    if (m.t === 'quick') {
      for (const [c, r] of pool) {
        if (r.quick && !r.st && r.P.length < r.S.n && r.P.some(x => x.w)) { code = c; R = r; break; }
      }
      if (!R) {
        if (pool.size > 1500) return tx(w, g, { t: 'err', m: 'السيرفر معبّي' });
        code = newCode(pool);
        if (!code) return tx(w, g, { t: 'err', m: 'السيرفر معبّي' });
        const s = m.S || {};
        R = {
          code, game: g, own: id, quick: true, rm: new Set(), P: [], st: null, key: '', t: Date.now(), seen: Date.now(),
          S: g === 'chkobba'
            ? { n: pickNum(s.n, [2, 4], 2), target: pickNum(s.target, [11, 21], 21) }
            : { n: pickNum(s.n, [2, 3, 4], 4), target: pickNum(s.target, [1, 200, 500], 200), stacking: !!s.stacking },
        };
        pool.set(code, R);
      }
    } else if (m.create) {
      if (pool.size > 1500) return tx(w, g, { t: 'err', m: 'السيرفر معبّي' });
      code = newCode(pool);
      if (!code) return tx(w, g, { t: 'err', m: 'السيرفر معبّي' });
      const s = m.create;
      R = {
        code, game: g, own: id, quick: false, rm: new Set(), P: [], st: null, key: '', t: Date.now(), seen: Date.now(),
        S: g === 'chkobba'
          ? { n: pickNum(s.n, [2, 4], 2), target: pickNum(s.target, [11, 21], 21) }
          : { n: pickNum(s.n, [2, 3, 4], 2), target: pickNum(s.target, [1, 200, 500], 200), stacking: !!s.stacking },
      };
      pool.set(code, R);
    } else if (!/^\d{4}$/.test(code) || !R) {
      fails.set(ip, (fails.get(ip) || 0) + 1);
      return tx(w, g, { t: 'err', m: 'الغرفة هذي ما لقيناهاش' });
    }

    let p = R.P.find(x => x.id === id);
    if (!p) {
      if (R.st) return tx(w, g, { t: 'err', m: 'اللعبة بدات' });
      if (R.P.length >= R.S.n) return tx(w, g, { t: 'err', m: 'الغرفة مليانة' });
      p = { id, name: clean(m.name, 12) || 'لاعب' };
      R.P.push(p);
    } else if (p.w && p.w !== w) {
      p.w.XR = null;
      try { p.w.close(); } catch (_) {}
    }
    p.w = w;
    if (!R.st) p.name = clean(m.name, 12) || 'لاعب';
    w.XR = R;
    w.XPID = id;
    tx(w, g, { t: 'you', id, code });
    if (R.st) {
      tx(w, g, { t: 'start', seats: R.P.map(x => x.id), S: R.S });
      const idx = R.P.indexOf(p);
      const view = g === 'chkobba' ? chkView(R.st, idx, R.P) : unoView(R.st, idx, R.P);
      tx(w, g, { t: 'state', st: view, remaining: Math.max(0, (R.deadline || Date.now()) - Date.now()) });
      if (R.st.over && R.rm && R.rm.size) {
        const live = R.P.filter(q => q.w);
        const need = Math.max(2, live.length);
        const votes = live.filter(q => R.rm.has(q.id)).length;
        tx(w, g, { t: 'rematch', votes, need });
      }
    } else {
      sendLobby(g, R);
    }
    return;
  }

  const R = w.XR;
  if (!R || R.game !== g) return;
  const seat = R.P.findIndex(p => p.id === w.XPID);
  const p = R.P[seat];
  if (!p) return;
  if (isBannedFn && isBannedFn(p.id)) {
    tx(w, g, { t: 'banned', reason: 'حسابك محظور' });
    try { w.close(); } catch (_) {}
    return;
  }

  if (m.t === 'leave') { leave(w); return; }
  if (m.t === 'go') {
    if (!R.st && p.id === R.own && R.P.length === R.S.n) startMatch(g, R);
    else if (!R.st && p.id === R.own && g === 'uno' && R.P.length >= 2) startMatch(g, R);
    return;
  }
  if (m.t === 'next' && R.st && R.st.roundOver && !R.st.over) {
    if (m.seq != null && Number(m.seq) !== R.st.seq) return;
    if (g === 'chkobba') chkNextRound(R.st); else unoNextRound(R.st);
    sendState(g, R);
    return;
  }
  if (m.t === 'rematch' && R.st && R.st.over) {
    if (!R.rm) R.rm = new Set();
    R.rm.add(p.id);
    const live = R.P.filter(q => q.w);
    const need = Math.max(2, live.length);
    const votes = live.filter(q => R.rm.has(q.id)).length;
    R.P.forEach(q => tx(q.w, g, { t: 'rematch', votes, need }));
    if (live.length >= 2 && votes >= need) startMatch(g, R);
    return;
  }
  if (!R.st) return;

  if (g === 'chkobba') {
    if (m.t === 'cut') {
      const choice = m.choice === 'keep' ? 'keep' : m.choice === 'table' ? 'table' : '';
      const res = chkCut(R.st, seat, choice);
      if (!res.ok) tx(w, g, { t: 'action_err', err: res.err });
      else sendState(g, R);
    } else if (m.t === 'play') {
      const cardId = Number(m.cardId);
      if (!Number.isInteger(cardId)) return;
      const capIds = Array.isArray(m.capIds) ? m.capIds.map(Number).filter(Number.isInteger) : [];
      const res = chkPlay(R.st, seat, cardId, capIds);
      if (!res.ok) tx(w, g, { t: 'action_err', err: res.err, options: res.options || null });
      else sendState(g, R);
    }
  } else if (g === 'uno') {
    if (m.t === 'play') {
      const cardId = Number(m.cardId);
      if (!Number.isInteger(cardId)) return;
      const res = unoPlay(R.st, seat, cardId, String(m.color || ''));
      if (!res.ok) tx(w, g, { t: 'action_err', err: res.err });
      else sendState(g, R);
    } else if (m.t === 'draw') {
      const res = unoDraw(R.st, seat);
      if (!res.ok) tx(w, g, { t: 'action_err', err: res.err });
      else sendState(g, R);
    } else if (m.t === 'pass') {
      const res = unoPass(R.st, seat);
      if (!res.ok) tx(w, g, { t: 'action_err', err: res.err });
      else sendState(g, R);
    } else if (m.t === 'uno') {
      if (unoSay(R.st, seat).ok) sendState(g, R);
    } else if (m.t === 'catch') {
      const target = Number(m.target);
      if (!Number.isInteger(target)) return;
      if (unoCatch(R.st, seat, target).ok) sendState(g, R);
    }
  }
}

function leave(w) {
  const R = w && w.XR;
  if (!R) return;
  w.XR = null;
  const p = R.P.find(x => x.w === w);
  if (!p) return;
  p.w = null;
  if (!R.st) {
    const idx = R.P.indexOf(p);
    if (idx >= 0) R.P.splice(idx, 1);
    if (!R.P.length) { pools[R.game].delete(R.code); return; }
    if (R.own === p.id && R.P[0]) R.own = R.P[0].id;
    sendLobby(R.game, R);
  } else if (R.rm && R.rm.size) {
    R.rm.delete(p.id);
    const live = R.P.filter(q => q.w);
    const need = Math.max(2, live.length);
    const votes = live.filter(q => R.rm.has(q.id)).length;
    R.P.forEach(q => tx(q.w, R.game, { t: 'rematch', votes, need }));
    if (live.length >= 2 && votes >= need) startMatch(R.game, R);
  }
}

// Auto-play disconnected (>10s) or expired turns, and clean up abandoned rooms
setInterval(() => {
  const now = Date.now();
  for (const g of ['chkobba', 'uno']) {
    const pool = pools[g];
    pool.forEach((R, code) => {
      if (R.P.some(p => p.w)) R.seen = now;
      else if (!R.st || now - R.seen > 18e5) return pool.delete(code);
      if (!R.st || R.st.over) return;
      if (R.st.roundOver) return;
      const p = R.P[R.st.turn];
      const offline = p && !p.w && now - R.t > 10000;
      const expired = p && p.w && now >= R.deadline;
      if (R.P.some(q => q.w) && (offline || expired)) {
        if (g === 'chkobba') chkAuto(R.st); else unoAuto(R.st);
        R.t = now;
        R.key = '';
        sendState(g, R);
      }
    });
  }
}, 1000).unref();

module.exports = {
  message,
  leave,
  // Exported for automated tests
  chk: { createMatch: chkCreateMatch, cut: chkCut, captures: chkCaptures, play: chkPlay, scoreRound: chkScoreRound, nextRound: chkNextRound, pickMove: chkPickMove, pickCut: chkPickCut, auto: chkAuto, view: chkView, deck: chkDeck },
  uno: { createMatch: unoCreateMatch, canPlay: unoCanPlay, play: unoPlay, draw: unoDraw, pass: unoPass, say: unoSay, catchUno: unoCatch, auto: unoAuto, view: unoView, deck: unoDeck, cardPoints: unoCardPoints },
};
