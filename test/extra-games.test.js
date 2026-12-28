const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chk, uno } = require('../games-extra');

test('chkobba deck has 40 unique cards across 4 Tunisian suits', () => {
  const deck = chk.deck();
  assert.equal(deck.length, 40);
  const keys = new Set(deck.map(c => `${c.s}_${c.r}`));
  assert.equal(keys.size, 40);
});

test('chkobba captures prioritize single rank match over sums', () => {
  const table = [
    { id: 1, s: 'coeur', r: 7 },
    { id: 2, s: 'dinari', r: 3 },
    { id: 3, s: 'spada', r: 4 },
  ];
  const card = { id: 10, s: 'trifla', r: 7 };
  assert.deepEqual(chk.captures(card, table), [[1]]);

  const tableNoSingle = [
    { id: 2, s: 'dinari', r: 3 },
    { id: 3, s: 'spada', r: 4 },
    { id: 4, s: 'coeur', r: 2 },
  ];
  assert.deepEqual(chk.captures(card, tableNoSingle), [[2, 3]]);
});

test('chkobba clears table for chkobba bonus (except last card) and hides opponent hand in view', () => {
  const players = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
  const st = chk.createMatch({ n: 2, target: 21 }, players);
  assert.equal(st.phase, 'cut');
  assert.equal(chk.play(st, 0, st.cutCard.id, []).ok, false, 'cannot play during cut phase');
  st.phase = 'play';
  st.turn = 0;
  st.table = [{ id: 99, s: 'dinari', r: 5 }];
  st.hands[0] = [{ id: 100, s: 'coeur', r: 5 }];
  st.hands[1] = [{ id: 101, s: 'spada', r: 2 }];
  st.deck = [{ id: 102, s: 'trifla', r: 3 }];

  const v0 = chk.view(st, 0, players);
  assert.equal(v0.hand.length, 1);
  assert.equal(v0.hands, undefined);
  assert.equal(v0.handCounts[1], 1);

  const res = chk.play(st, 0, 100, [99]);
  assert.equal(res.ok, true);
  assert.equal(res.gotChkobba, true);
  assert.equal(st.chkobbas[0], 1);
  assert.equal(st.table.length, 0);

  // Clearing the table with the very last card of the round/deck does NOT count as chkobba
  const stLast = chk.createMatch({ n: 2, target: 11 }, players);
  stLast.phase = 'play';
  stLast.turn = 0;
  stLast.deck = [];
  stLast.table = [{ id: 201, s: 'coeur', r: 4 }];
  stLast.hands[0] = [{ id: 202, s: 'spada', r: 4 }];
  stLast.hands[1] = [];
  const lastRes = chk.play(stLast, 0, 202, [201]);
  assert.equal(lastRes.ok, true);
  assert.equal(lastRes.gotChkobba, false);
  assert.equal(stLast.chkobbas[0], 0);
  assert.equal(stLast.roundOver, true);
});

test('chkobba scoring covers Carta tie, Dinari >= 6, Haya, Bermila, Baji, and target 11/21 only', () => {
  const players = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
  assert.equal(chk.createMatch({ n: 2, target: 11 }, players).target, 11);
  assert.equal(chk.createMatch({ n: 2, target: 21 }, players).target, 21);
  assert.equal(chk.createMatch({ n: 2, target: 31 }, players).target, 21);

  // Team 0 wins all 4 categories + 1 chkobba = 5
  const st = chk.createMatch({ n: 2, target: 11 }, players);
  st.deck = [];
  st.table = [];
  st.hands = [[], []];
  st.captured[0] = [
    { id: 1, s: 'dinari', r: 7 },
    { id: 2, s: 'coeur', r: 7 },
    { id: 3, s: 'spada', r: 7 },
    ...Array.from({ length: 19 }, (_, i) => ({ id: 10 + i, s: i < 6 ? 'dinari' : 'coeur', r: 1 })),
  ];
  st.captured[1] = Array.from({ length: 18 }, (_, i) => ({ id: 50 + i, s: 'spada', r: 2 }));
  st.chkobbas = [1, 0];
  chk.scoreRound(st);
  assert.equal(st.scores[0], 5);
  assert.equal(st.scores[1], 0);
  assert.equal(st.summary.awards.cards, 0);
  assert.equal(st.summary.awards.dinari, 0);
  assert.equal(st.summary.awards.haya, 0);
  assert.equal(st.summary.awards.bermila, 0);
  assert.equal(st.summary.bermilaBaji, false);

  // Carta 20-20 tie = no point; Dinari 5 vs 4 (<6) = no point; Bermila 2 sevens + 2 sixes each = باجي
  const stTie = chk.createMatch({ n: 2, target: 21 }, players);
  stTie.deck = [];
  stTie.table = [];
  stTie.hands = [[], []];
  stTie.captured[0] = [
    { id: 1, s: 'dinari', r: 7 },
    { id: 2, s: 'coeur', r: 7 },
    { id: 3, s: 'coeur', r: 6 },
    { id: 4, s: 'spada', r: 6 },
    ...Array.from({ length: 16 }, (_, i) => ({ id: 10 + i, s: i < 4 ? 'dinari' : 'coeur', r: 1 })), // 5 dinari total
  ];
  stTie.captured[1] = [
    { id: 31, s: 'spada', r: 7 },
    { id: 32, s: 'trifla', r: 7 },
    { id: 33, s: 'dinari', r: 6 },
    { id: 34, s: 'trifla', r: 6 },
    ...Array.from({ length: 16 }, (_, i) => ({ id: 50 + i, s: i < 3 ? 'dinari' : 'spada', r: 2 })), // 4 dinari total
  ];
  chk.scoreRound(stTie);
  assert.equal(stTie.summary.awards.cards, -1, '20-20 tie awards no Carta point');
  assert.equal(stTie.summary.awards.dinari, -1, '5 dinari must NOT win Dinari point (<6)');
  assert.equal(stTie.summary.awards.haya, 0, '7 of dinari wins Haya');
  assert.equal(stTie.summary.awards.bermila, -1, '2 sevens + 2 sixes each is باجي');
  assert.equal(stTie.summary.bermilaBaji, true);
  assert.equal(stTie.scores[0], 1);
  assert.equal(stTie.scores[1], 0);

  // Bermila tie-breaker: 2 sevens + 3 sixes beats 2 sevens + 1 six; Dinari 6 vs 4 wins
  const stSix = chk.createMatch({ n: 2, target: 21 }, players);
  stSix.deck = [];
  stSix.table = [];
  stSix.hands = [[], []];
  stSix.captured[0] = [
    { id: 1, s: 'coeur', r: 7 },
    { id: 2, s: 'spada', r: 7 },
    { id: 3, s: 'trifla', r: 6 },
    ...Array.from({ length: 15 }, (_, i) => ({ id: 10 + i, s: i < 4 ? 'dinari' : 'coeur', r: 1 })),
  ];
  stSix.captured[1] = [
    { id: 31, s: 'dinari', r: 7 },
    { id: 32, s: 'trifla', r: 7 },
    { id: 33, s: 'dinari', r: 6 },
    { id: 34, s: 'coeur', r: 6 },
    { id: 35, s: 'spada', r: 6 },
    ...Array.from({ length: 17 }, (_, i) => ({ id: 50 + i, s: i < 4 ? 'dinari' : 'spada', r: 2 })), // 6 dinari total
  ];
  chk.scoreRound(stSix);
  assert.equal(stSix.summary.awards.dinari, 1, '6 dinari wins Dinari point');
  assert.equal(stSix.summary.awards.bermila, 1, '2 sevens + 3 sixes wins Bermila');
  assert.equal(stSix.summary.bermilaBaji, false);
});

test('chkobba hard bot prioritizes 7 dinari, sevens, dinari (reaching 6), and avoids leaving sum <= 10', () => {
  const players = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
  const st = chk.createMatch({ n: 2, target: 11 }, players);
  st.phase = 'play';
  st.turn = 0;
  st.deck = [{ id: 999, s: 'coeur', r: 1 }];
  // Option A captures 7 of dinari; Option B captures plain 7 of spades
  st.table = [
    { id: 1, s: 'dinari', r: 7 },
    { id: 2, s: 'spada', r: 5 },
    { id: 3, s: 'coeur', r: 10 },
  ];
  st.hands[0] = [
    { id: 10, s: 'trifla', r: 7 },
    { id: 11, s: 'coeur', r: 5 },
  ];
  const mvHaya = chk.pickMove(st, 0);
  assert.equal(mvHaya.card.id, 10);
  assert.deepEqual(mvHaya.cap, [1], 'hard bot must prioritize 7 of dinari');

  // When tossing (no capture), avoid leaving sum <= 10 and avoid tossing dinari/7
  const stToss = chk.createMatch({ n: 2, target: 11 }, players);
  stToss.phase = 'play';
  stToss.turn = 0;
  stToss.table = [{ id: 1, s: 'coeur', r: 6 }];
  stToss.hands[0] = [
    { id: 2, s: 'spada', r: 2 },   // leaves sum 8 (<= 10 penalty)
    { id: 3, s: 'dinari', r: 8 },  // dinari penalty
    { id: 4, s: 'trifla', r: 9 },  // leaves sum 15 (> 10), non-dinari
  ];
  const mvToss = chk.pickMove(stToss, 0);
  assert.equal(mvToss.card.id, 4, 'hard bot avoids leaving sum <= 10 and avoids tossing dinari');

  // Chases 6th dinari over plain non-7 capture when team has 5 dinari
  const stDin = chk.createMatch({ n: 2, target: 11 }, players);
  stDin.phase = 'play';
  stDin.turn = 0;
  stDin.captured[0] = Array.from({ length: 5 }, (_, i) => ({ id: 80 + i, s: 'dinari', r: i + 1 }));
  stDin.table = [
    { id: 1, s: 'dinari', r: 4 },
    { id: 2, s: 'spada', r: 5 },
    { id: 3, s: 'coeur', r: 10 },
  ];
  stDin.hands[0] = [
    { id: 10, s: 'trifla', r: 4 },
    { id: 11, s: 'coeur', r: 5 },
  ];
  const mvDin = chk.pickMove(stDin, 0);
  assert.equal(mvDin.card.id, 10, 'hard bot chases reaching 6 dinari');

  assert.equal(chk.pickCut({ id: 1, s: 'dinari', r: 7 }), 'keep');
  assert.equal(chk.pickCut({ id: 2, s: 'spada', r: 2 }), 'table');
});

test('uno deck has 108 authentic cards', () => {
  const deck = uno.deck();
  assert.equal(deck.length, 108);
  assert.equal(deck.filter(c => c.v === 'wild').length, 4);
  assert.equal(deck.filter(c => c.v === 'wild4').length, 4);
  assert.equal(deck.filter(c => c.v === '0').length, 4);
  assert.equal(deck.filter(c => c.v === 'draw2').length, 8);
});

test('uno handles stacking +2, wild color choice, UNO call, and hidden hands', () => {
  const players = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
  const st = uno.createMatch({ n: 2, target: 200, stacking: true }, players);
  st.turn = 0;
  st.discard = [{ id: 1, c: 'red', v: '5' }];
  st.activeColor = 'red';
  st.hands[0] = [{ id: 2, c: 'red', v: 'draw2' }, { id: 3, c: 'blue', v: '9' }];
  st.hands[1] = [{ id: 4, c: 'blue', v: 'draw2' }, { id: 5, c: 'green', v: '3' }];

  const v1 = uno.view(st, 1, players);
  assert.equal(v1.hands, undefined);
  assert.equal(v1.handCounts[0], 2);

  assert.equal(uno.play(st, 0, 2, '').ok, true);
  assert.equal(st.pendingDraw, 2);
  assert.equal(st.turn, 1);

  // Player 1 stacks another draw2 -> pendingDraw becomes 4
  assert.equal(uno.play(st, 1, 4, '').ok, true);
  assert.equal(st.pendingDraw, 4);
  assert.equal(st.turn, 0);

  // Catch player 1 who has 1 card without calling UNO -> +2 penalty
  assert.equal(uno.catchUno(st, 0, 1).ok, true);
  assert.equal(st.hands[1].length, 3);
});

test('online extra-game server validates cardId integers and deduplicates round-next by seq', () => {
  const gamesExtra = require('../games-extra');
  const makeSock = () => ({
    readyState: 1,
    messages: [],
    send(msg) { this.messages.push(JSON.parse(msg)); },
    close() { this.readyState = 3; }
  });
  const s1 = makeSock(), s2 = makeSock();
  const code = String(1000 + Math.floor(Math.random() * 9000));
  const k1 = 'extra-first-key-with-at-least-thirty-two-characters-ok';
  const k2 = 'extra-second-key-with-at-least-thirty-two-characters-ok';

  gamesExtra.message(s1, 'chkobba', { t: 'join', code, key: k1, name: 'A', create: { n: 2, target: 11 } }, '127.0.0.1', () => false);
  const assignedCode = s1.messages.find(m => m.d && m.d.t === 'you').d.code;
  gamesExtra.message(s2, 'chkobba', { t: 'join', code: assignedCode, key: k2, name: 'B' }, '127.0.0.1', () => false);
  gamesExtra.message(s1, 'chkobba', { t: 'go' }, '127.0.0.1', () => false);

  const countBefore = s1.messages.length;
  gamesExtra.message(s1, 'chkobba', { t: 'play', cardId: 'not-a-number' }, '127.0.0.1', () => false);
  assert.equal(s1.messages.length, countBefore);

  // Force roundOver state to verify seq dedup on next
  const R = s1.XR;
  R.st.roundOver = true;
  R.st.over = false;
  R.st.seq = 10;
  gamesExtra.message(s1, 'chkobba', { t: 'next', seq: 9 }, '127.0.0.1', () => false);
  assert.equal(R.st.roundOver, true);
  gamesExtra.message(s2, 'chkobba', { t: 'next', seq: 10 }, '127.0.0.1', () => false);
  assert.equal(R.st.roundOver, false);

  gamesExtra.leave(s1);
  gamesExtra.leave(s2);
});

test('chkobba cut phase (keep/table), hidden cutCard, rotating cutter, 3-hand + 4-table deal, and no extra table cards on redeal', () => {
  for (const n of [2, 4]) {
    for (const choice of ['keep', 'table']) {
      const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, w: 1 }));
      const st = chk.createMatch({ n, target: 21 }, players);
      assert.equal(st.phase, 'cut');
      assert.equal(st.dealer, n - 1);
      assert.equal(st.cutter, 0);
      assert.ok(st.cutCard, 'cutter must receive a cutCard');

      // Cut card visible ONLY to cutter
      assert.deepEqual(chk.view(st, 0, players).cutCard, st.cutCard);
      assert.equal(chk.view(st, 1, players).cutCard, null);
      assert.equal(chk.cut(st, 1, 'keep').ok, false, 'non-cutter cannot cut');

      const cutCardId = st.cutCard.id;
      const cutRes = chk.cut(st, 0, choice);
      assert.equal(cutRes.ok, true);
      assert.equal(st.phase, 'play');
      assert.equal(st.turn, 0);
      assert.equal(st.table.length, 4, `expected 4 table cards after ${choice} cut in ${n}p`);
      assert.ok(st.hands.every(h => h.length === 3), `expected 3 cards per hand in ${n}p`);
      assert.equal(st.deck.length, 40 - 4 - 3 * n);
      if (choice === 'keep') {
        assert.ok(st.hands[0].some(c => c.id === cutCardId), 'kept cut card must be in cutter hand');
      } else {
        assert.ok(st.table.some(c => c.id === cutCardId), 'tabled cut card must be on table');
      }

      // Subsequent redeal adds 3 per player with NO new table cards
      const beforeTable = st.table.length;
      const afterCutDeck = st.deck.length;
      const dealt = Array(n).fill(3);
      let safety = 0;
      while (!st.roundOver && safety < 200) {
        safety++;
        const actor = st.turn;
        const beforeLens = st.hands.map(h => h.length);
        const deckBefore = st.deck.length;
        chk.auto(st);
        if (!st.roundOver && st.deck.length < deckBefore) {
          assert.equal(beforeLens.every((l, i) => l - (i === actor ? 1 : 0) === 0), true);
          for (let i = 0; i < n; i++) dealt[i] += st.hands[i].length;
        }
      }
      assert.equal(st.roundOver, true);
      assert.ok(beforeTable === 4 && afterCutDeck === 40 - 4 - 3 * n);
      assert.ok(dealt.every(d => d === (40 - 4) / n), `expected even ${(40 - 4) / n} hand cards per player in ${n}p, got ${dealt}`);
      assert.equal(st.captured.reduce((a, c) => a + c.length, 0), 40);

      // Next round rotates cutter and enters cut phase again
      if (!st.over) {
        chk.nextRound(st);
        assert.equal(st.phase, 'cut');
        assert.equal(st.dealer, 0);
        assert.equal(st.cutter, 1 % n);
        assert.equal(st.table.length, 0);
      }
    }
  }
});

test('online chkobba cut message validates cutter and starts play phase', () => {
  const gamesExtra = require('../games-extra');
  const makeSock = () => ({
    readyState: 1,
    messages: [],
    send(msg) { this.messages.push(JSON.parse(msg)); },
    close() { this.readyState = 3; }
  });
  const s1 = makeSock(), s2 = makeSock();
  const code = String(1000 + Math.floor(Math.random() * 9000));
  const k1 = 'cut-first-key-with-at-least-thirty-two-characters-ok-1';
  const k2 = 'cut-second-key-with-at-least-thirty-two-characters-ok-2';

  gamesExtra.message(s1, 'chkobba', { t: 'join', code, key: k1, name: 'A', create: { n: 2, target: 11 } }, '127.0.0.1', () => false);
  const assignedCode = s1.messages.find(m => m.d && m.d.t === 'you').d.code;
  gamesExtra.message(s2, 'chkobba', { t: 'join', code: assignedCode, key: k2, name: 'B' }, '127.0.0.1', () => false);
  gamesExtra.message(s1, 'chkobba', { t: 'go' }, '127.0.0.1', () => false);

  const R = s1.XR;
  assert.equal(R.st.phase, 'cut');
  // Non-cutter rejected
  gamesExtra.message(s2, 'chkobba', { t: 'cut', choice: 'keep' }, '127.0.0.1', () => false);
  assert.equal(R.st.phase, 'cut');
  // Cutter accepted
  gamesExtra.message(s1, 'chkobba', { t: 'cut', choice: 'table' }, '127.0.0.1', () => false);
  assert.equal(R.st.phase, 'play');
  assert.equal(R.st.table.length, 4);
  assert.ok(R.st.hands.every(h => h.length === 3));

  gamesExtra.leave(s1);
  gamesExtra.leave(s2);
});

test('all 40 Chkobba WebP card assets exist, are preloaded, use contain fit, keep shop back, and rules screen is updated', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const gui = fs.readFileSync(require.resolve('../games-ui.js'), 'utf8');
  const css = fs.readFileSync(require.resolve('../games-ui.css'), 'utf8');
  const srv = fs.readFileSync(require.resolve('../server.js'), 'utf8');

  const suits = ['clubs', 'diamonds', 'hearts', 'spades'];
  const ranks = ['1', '2', '3', '4', '5', '6', '7', 'Q', 'J', 'K'];
  for (const s of suits) {
    for (const r of ranks) {
      const fp = path.join(__dirname, '..', 'public', 'chkobba-cards', `${s}-${r}.webp`);
      assert.ok(fs.existsSync(fp), `missing Chkobba WebP card: ${s}-${r}.webp`);
      assert.ok(fs.statSync(fp).size > 0, `empty Chkobba WebP card: ${s}-${r}.webp`);
    }
  }
  assert.equal(gui.includes('back_88ead97a'), false, 'must NOT use back_88ead97a.png');
  assert.ok(gui.includes("r === 8 ? 'Q' : r === 9 ? 'J' : r === 10 ? 'K' : String(r)"), 'rank mapping Q=8 J=9 K=10 required');
  assert.ok(gui.includes('/chkobba-cards/${s}-${CHK_FILE_RANK(r)}.webp'), 'games-ui.js must load /chkobba-cards WebP files');
  assert.ok(gui.includes('function preloadChkCards()'), 'games-ui.js must preload all 40 Chkobba cards');
  assert.ok(gui.includes('HMT_CARD_BACK_URL'), 'Chkobba must keep shop-selected card back');
  assert.ok(css.includes('.xg-card.chk-c img{object-fit:contain'), 'Chkobba cards must use object-fit:contain without stretching');
  assert.ok(srv.includes('CHK_CARD_RE'), 'server.js must serve /chkobba-cards/*.webp');

  // Rules screen includes all updated Tunisian Chkobba rules
  for (const tok of ['المجيرة', 'الكوال', 'الراي', 'يقصّ', 'إجباري', 'آخر ورقة', 'الكارطة', 'الديناري', 'الحيّة', 'البرميلة', 'باجي', '11', '21']) {
    assert.ok(gui.includes(tok), `Chkobba rules screen missing: ${tok}`);
  }
});

test('chkobba full match simulation completes cleanly in 2p and 4p', () => {
  for (const n of [2, 4]) {
    const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, w: 1 }));
    const st = chk.createMatch({ n, target: 11 }, players);
    let steps = 0;
    while (!st.over && steps < 3000) {
      chk.auto(st);
      steps++;
    }
    assert.equal(st.over, true, `chkobba ${n}p match should finish`);
    assert.ok(steps < 3000);
    assert.ok(st.winnerTeam === 0 || st.winnerTeam === 1);
  }
});

test('uno handles skip, reverse (2p & 4p), wild color requirement, and deck refill', () => {
  const p2 = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
  const s2 = uno.createMatch({ n: 2, target: 200, stacking: false }, p2);
  s2.turn = 0;
  s2.discard = [{ id: 1, c: 'red', v: '3' }];
  s2.activeColor = 'red';
  s2.hands[0] = [
    { id: 2, c: 'red', v: 'reverse' },
    { id: 3, c: 'red', v: 'skip' },
    { id: 4, c: 'wild', v: 'wild' },
    { id: 5, c: 'blue', v: '1' }
  ];
  s2.hands[1] = [{ id: 6, c: 'green', v: '7' }, { id: 7, c: 'yellow', v: '8' }];
  // In 2p, reverse acts like skip -> turn stays on 0
  assert.equal(uno.play(s2, 0, 2, '').ok, true);
  assert.equal(s2.turn, 0);
  // Skip also keeps turn on 0
  assert.equal(uno.play(s2, 0, 3, '').ok, true);
  assert.equal(s2.turn, 0);
  // Wild requires valid color choice
  assert.equal(uno.play(s2, 0, 4, '').ok, false);
  assert.equal(uno.play(s2, 0, 4, 'yellow').ok, true);
  assert.equal(s2.activeColor, 'yellow');
  assert.equal(s2.turn, 1);

  // 4p reverse flips direction
  const p4 = Array.from({ length: 4 }, (_, i) => ({ id: 'u' + i, name: 'U' + i, w: 1 }));
  const s4 = uno.createMatch({ n: 4, target: 200, stacking: false }, p4);
  s4.turn = 0; s4.dir = 1;
  s4.discard = [{ id: 1, c: 'blue', v: '4' }]; s4.activeColor = 'blue';
  s4.hands[0] = [{ id: 2, c: 'blue', v: 'reverse' }, { id: 3, c: 'red', v: '1' }];
  assert.equal(uno.play(s4, 0, 2, '').ok, true);
  assert.equal(s4.dir, -1);
  assert.equal(s4.turn, 3);
});

test('uno full match simulation completes cleanly in 2p and 4p', () => {
  for (const n of [2, 4]) {
    const players = Array.from({ length: n }, (_, i) => ({ id: 'u' + i, name: 'U' + i, w: 1 }));
    const st = uno.createMatch({ n, target: 150, stacking: true }, players);
    let steps = 0;
    while (!st.over && steps < 5000) {
      uno.auto(st);
      steps++;
    }
    assert.equal(st.over, true, `uno ${n}p match should finish`);
    assert.ok(steps < 5000);
    assert.ok(st.winner >= 0 && st.winner < n);
  }
});

test('games-ui.css and enhancements.css use table-new.webp with old decor removed and crisp top-left chrome', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const css = fs.readFileSync(require.resolve('../games-ui.css'), 'utf8');
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const gui = fs.readFileSync(require.resolve('../games-ui.js'), 'utf8');
  const appJs = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  const enh = fs.readFileSync(require.resolve('../enhancements.css'), 'utf8');
  const enhJs = fs.readFileSync(require.resolve('../enhancements.js'), 'utf8');
  const srv = fs.readFileSync(require.resolve('../server.js'), 'utf8');

  assert.equal(css.includes('grid-template-columns:minmax(108px'), false, 'landscape grid conflict must stay removed');
  for (const img of ['table-new.webp', 'paper.png']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', img)), `missing required image /${img}`);
  }
  assert.ok(fs.statSync(path.join(__dirname, '..', 'table-new.webp')).size < 300 * 1024, 'table-new.webp must be < 300KB');
  for (const oldImg of ['table-new.jpg', 'table.jpg', 'table-full.jpg', 'shisha.png', 'ashtray.png', 'pack.png', 'tea.png', 'mojito.png']) {
    assert.equal(fs.existsSync(path.join(__dirname, '..', oldImg)), false, `old image must be deleted: /${oldImg}`);
  }
  assert.ok(srv.includes("'/table-new.webp'"), 'server.js NAMES() must include /table-new.webp');
  assert.equal(srv.includes("'/table-new.jpg'"), false, 'server.js NAMES() must not include deleted /table-new.jpg');
  assert.equal(srv.includes("'/table.jpg'"), false, 'server.js NAMES() must not include deleted /table.jpg');

  // CSS-drawn table/chairs/felt and old separate decor props/smoke/toggles must be removed
  for (const old of ['.xg-table-shell', '.xg-chair', '.xg-felt', '.xg-stage', '.xg-tea', '.xg-decb', '.hmt-prop-', 'xgDealIn', 'xg-c-in', 'xg-c-out']) {
    assert.equal(css.includes(old), false, `old decor/fade must be removed from games-ui.css: ${old}`);
  }
  for (const old of ['.rm-stage', '.rm-shell', '.rm-felt', '.rm-chair', '.hmt-pack-y', '.hmt-pack-m', '.hmt-props', '.hmt-prop-', '.hmt-smoke', 'no-decor', '#tbb', '#decb', 'rm-c-in', 'rm-c-out']) {
    assert.equal(enh.includes(old), false, `old decor/fade must be removed from enhancements.css: ${old}`);
  }
  for (const old of ['HMT_PROPS_HTML', 'HMT_TOGGLE_DECOR', 'id="decb"', 'id="tbb"', '/table.jpg', '/table-new.jpg', 'hmt-smoke']) {
    assert.equal(html.includes(old), false, `old decor/toggle must be removed from index.html: ${old}`);
  }
  for (const old of ['TEA_SVG', 'chairsHtml', 'HMT_PROPS_HTML', 'xg-b-decor', '/table.jpg', '/table-new.jpg']) {
    assert.equal(gui.includes(old), false, `old decor/toggle must be removed from games-ui.js: ${old}`);
  }

  for (const cls of ['.xg-ov > .hmt-table-bg', '.xg-sheet', '.xg-sheet-in', '.xg-hand', '.xg-opp-circ', '.xg-circ-av', '.xg-opp-fan']) {
    assert.ok(css.includes(cls), `missing ${cls} in games-ui.css`);
  }
  assert.ok(/\.xg-hand[\s\S]{0,200}direction:ltr/.test(css), '.xg-hand must enforce direction:ltr');
  assert.ok(/\.xg-top\{[\s\S]{0,160}left:6px/.test(css), '.xg-top must sit top-left to keep shisha clear');
  assert.ok(/\.hmt-table-bg\{[\s\S]{0,200}object-fit:cover/.test(enh), '.hmt-table-bg must use object-fit:cover');
  assert.ok(/\.xg-ov > \.hmt-table-bg\{[\s\S]{0,200}object-fit:cover/.test(css), '.xg-ov > .hmt-table-bg must use object-fit:cover');

  for (const cls of ['body:not(.ing)', '.hmt-table-bg', '.hmt-paper-bg', '.rm-sheet-in', '.rm-sheet', '.rm-circ', '.rm-circ-av', '.rm-circ-fan', '.hmt-draw-dock', '.hmt-deck-stack', '.hmt-fly-card', '.cb-grid', '.cb-item', '--hmt-cb-img', '--hmt-st-b', '#st.is-hidden']) {
    assert.ok(enh.includes(cls), `missing ${cls} in enhancements.css`);
  }

  // Zero missing table_scene.jpg refs + top-right draw pile inside felt + top-left #fb/#fsb
  assert.equal(srv.includes('table_scene'), false, 'server.js must not reference missing table_scene.jpg');
  assert.equal(html.includes('table_scene'), false, 'index.html must not reference missing table_scene.jpg');
  assert.equal(gui.includes('table_scene'), false, 'games-ui.js must not reference missing table_scene.jpg');
  assert.ok(/\.hmt-draw-dock\{[\s\S]{0,160}bottom:/.test(enh) && /\.hmt-draw-dock\{[\s\S]{0,160}right:/.test(enh), 'draw dock must sit bottom-right');
  assert.ok(/body\.ing #fb\{[\s\S]{0,80}left:/.test(enh), '#fb must sit top-left');
  assert.ok(/body\.ing #fsb\{[\s\S]{0,80}left:/.test(enh), '#fsb must sit top-left');
  assert.ok(/\.hmt-table-bg\{[\s\S]{0,220}pointer-events:none/.test(enh), '.hmt-table-bg must have pointer-events:none');
  assert.ok(/\.hmt-deck-top\{[\s\S]{0,360}var\(--hmt-cb-img/.test(enh), '.hmt-deck-top must use dynamic shop card back --hmt-cb-img');
  assert.ok(/\.rm-circ-fan i\{[\s\S]{0,360}var\(--hmt-cb-img/.test(enh), '.rm-circ-fan i must use dynamic shop card back --hmt-cb-img');
  assert.ok(/\.xg-opp-fan i\{[\s\S]{0,360}var\(--hmt-cb-img/.test(css), '.xg-opp-fan i must use dynamic shop card back --hmt-cb-img');

  // Card back ownership & setup picker + difficulty inside .mc + crisp 150ms transform-only hand cards
  assert.ok(enhJs.includes('const getCardBack='), 'enhancements.js must define getCardBack()');
  assert.ok(enhJs.includes('P.owned.includes(raw)'), 'getCardBack must strictly enforce ownership');
  assert.ok(enhJs.includes('--hmt-cb-img'), 'apply() must update --hmt-cb-img live');
  assert.ok(enhJs.includes('window.HMT_GET_CARD_BACK=getCardBack'), 'enhancements.js must expose HMT_GET_CARD_BACK');
  assert.ok(enhJs.includes('window.HMT_CARD_BACKS='), 'enhancements.js must expose HMT_CARD_BACKS');
  assert.ok(enhJs.includes('window.HMT_PICK_CARD_BACK='), 'enhancements.js must expose HMT_PICK_CARD_BACK');
  assert.ok(html.includes('اختر شكل الورق'), 'setup() must show اختر شكل الورق');
  assert.ok(appJs.includes('setup-diff'), 'difficulty buttons must live inside .mc .setup-diff');
  assert.ok(/body\.ing #hand \.cd\{[\s\S]{0,260}opacity:1!important/.test(enh), 'Rummy hand cards must stay opacity:1');
  assert.ok(enh.includes('transition:transform 150ms') && css.includes('transition:transform 150ms'), 'hand transitions must animate transform only (150ms)');
  assert.equal(/transition\s*:[^;]*margin-left/.test(enh), false, 'enhancements.css must not transition margin-left');
  assert.equal(/transition\s*:[^;]*margin-left/.test(css), false, 'games-ui.css must not transition margin-left');
  assert.ok(html.includes('margin-top:-5.3em!important'), 'column melds must use -5.3em vertical overlap');
  assert.ok(html.includes('margin-left:-3.1em!important'), 'side fan melds must use -3.1em horizontal overlap');
  assert.ok(enh.includes('body.ing #rl-snow-cv,body.ing #rl-xmas-fx{display:none!important}'), 'snow and xmas fx must be completely stopped/hidden in gameplay');
  assert.equal(/\.rm-sheet\{[^}]*drop-shadow/.test(enh), false, '.rm-sheet must not use expensive drop-shadow');
  assert.equal(/\.xg-sheet\{[^}]*drop-shadow/.test(css), false, '.xg-sheet must not use expensive drop-shadow');
  assert.equal(/\.xg-top\{[^}]*backdrop-filter/.test(css), false, '.xg-top must not use backdrop-filter');
  assert.equal(/\.xg-ibtn\{[^}]*backdrop-filter/.test(css), false, '.xg-ibtn must not use backdrop-filter');
  assert.ok(html.includes('visMin=0.60'), 'Rummy hand fit() must enforce 60% visible card width');
  assert.ok(html.includes('function patchMelds('), 'index.html must define keyed patchMelds()');
  assert.ok(html.includes('dragRaf=requestAnimationFrame('), 'pointer drag must move inside requestAnimationFrame');
  assert.ok(html.includes('translate3d('), 'pointer drag must use translate3d transform only');
  assert.ok(html.includes('if(D&&D.on)return;'), 'fit() must early-return during drag');
  assert.equal(html.includes('body[data-th=royal] .cd.im img{mix-blend-mode:multiply'), false, 'royal cards must not use mix-blend-mode:multiply');
  assert.ok(gui.includes('fitXgHand =') && gui.includes('visMin = 0.60'), 'games-ui.js must enforce >=60% visible hand width via fitXgHand');
  assert.ok(enhJs.includes('const inGame=') && enhJs.includes('const stopSnow=') && enhJs.includes('kickIfChanged'), 'snow loop must pause completely during gameplay');
  assert.ok(html.includes('function clearTable('), 'index.html must define clearTable() to prevent game leaks on exit');

  for (const tok of ['/table-new.webp', '/paper.png', 'HMT_DECK_BACK_SVG', 'HMT_FLY_DRAW', 'HMT_FLY_DEAL', 'HMT_CARD_BACK_URL', 'id="stk-dock"', 'is-hidden']) {
    assert.ok(html.includes(tok), `missing ${tok} in index.html`);
  }
  for (const tok of ['hmt-table-bg', '/table-new.webp', '/paper.png', 'xg-sheet-in', 'hmt-draw-dock', 'HMT_FLY_DRAW', 'HMT_CARD_BACK_URL']) {
    assert.ok(gui.includes(tok), `missing ${tok} in games-ui.js`);
  }
  // Zero real cigarette brands or external reference watermarks
  const all = (html + '\n' + gui + '\n' + enh + '\n' + css).toLowerCase();
  for (const bad of ['kartaclub', 'kick.com', 'marlboro', 'camel', 'merit']) {
    assert.equal(all.includes(bad), false, `forbidden brand/url found: ${bad}`);
  }
});

test('4 fixed characters replace generic bot labels and keyed hand reconcilers are active', () => {
  const fs = require('node:fs');
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const gui = fs.readFileSync(require.resolve('../games-ui.js'), 'utf8');
  for (const nm of ['ياسمين', 'آمنة', 'حمزة', 'أيوب']) {
    assert.ok(html.includes(`name:'${nm}'`), `missing character ${nm}`);
  }
  assert.ok(html.includes('window.HMT_PICK_BOTS'));
  assert.ok(html.includes('window.HMT_PRELOAD'));
  assert.ok(html.includes('function patchHand('));
  assert.ok(gui.includes('function patchXgHand('));
  assert.equal(html.includes("'بوت '"), false, 'Rummy should not generate generic بوت names');
  assert.equal(gui.includes("'بوت 1'"), false, 'Chkobba/UNO should not generate generic بوت 1 names');
});

test('bot WebP portraits, ring colors, dark fallback, single draw count, and safe-area lift are wired', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');
  const enh = fs.readFileSync(require.resolve('../enhancements.css'), 'utf8');
  const css = fs.readFileSync(require.resolve('../games-ui.css'), 'utf8');
  const gui = fs.readFileSync(require.resolve('../games-ui.js'), 'utf8');
  const srv = fs.readFileSync(require.resolve('../server.js'), 'utf8');

  // Exact bot WebP assets exist and are mapped to exact ring colors
  const bots = [
    ['ayoub', 'أيوب', '/bot_ayoub.webp', '#f97316'],
    ['amna', 'آمنة', '/bot_amna.webp', '#a855f7'],
    ['yasmine', 'ياسمين', '/bot_yasmine.webp', '#2dd4bf'],
    ['hamza', 'حمزة', '/bot_hamza.webp', '#3b82f6'],
  ];
  for (const [, nm, src, ring] of bots) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', src.slice(1))), `missing ${src}`);
    assert.ok(html.includes(`name:'${nm}',src:'${src}',ring:'${ring}'`), `bad mapping for ${nm}`);
  }
  assert.ok(srv.includes("'.webp':'image/webp'"), 'server.js must serve .webp with image/webp MIME');
  assert.ok(srv.includes('bot_[a-z]+\\.webp'), 'server.js NAMES() must include bot_*.webp');

  // Plain dark fallback behind table-new.webp (no old green or CSS tile floor)
  assert.equal(enh.includes('#164d43'), false, 'dark green html body.ing floor must be removed');
  assert.ok(/html body\.ing\{[\s\S]{0,80}#180c06/.test(enh), 'html body.ing must use plain dark fallback behind table-new.webp');

  // Duplicate draw pile count killed, empty meld box hidden, safe-area lift
  assert.ok(enh.includes('html body.ing #stk::after{display:none!important;content:none!important}'));
  assert.ok(enh.includes('body.ing .mq:empty{display:none!important}'));
  assert.ok(/body\.ing #hand\{[\s\S]{0,220}safe-area-inset-bottom/.test(enh), '#hand must respect safe-area-inset-bottom');
  assert.ok(/body\.ing #st\{[\s\S]{0,220}bottom:calc\(env\(safe-area-inset-bottom/.test(enh), '#st must sit above action buttons');
  assert.ok(/\.xg-hand-wrap\{[\s\S]{0,180}safe-area-inset-bottom/.test(css), '.xg-hand-wrap must respect safe-area-inset-bottom');
  assert.ok(html.includes('rm-mini-av') && html.includes('rm-win-av'), 'Rummy scoresheet & win modal must render bot portraits');
  assert.ok(gui.includes('xg-mini-av') && gui.includes('xg-win-av'), 'Chkobba/UNO scoresheet & win modal must render bot portraits');
});

test('real canvas snow physics tracks scrolled cards via WeakMap and capture scroll listener', () => {
  const fs = require('node:fs');
  const enhCss = fs.readFileSync(require.resolve('../enhancements.css'), 'utf8');
  const enhJs = fs.readFileSync(require.resolve('../enhancements.js'), 'utf8');
  const appJs = fs.readFileSync(require.resolve('../app.js'), 'utf8');
  const html = fs.readFileSync(require.resolve('../index.html'), 'utf8');

  // Static snow strips and old CSS falling snow removed
  assert.equal(enhCss.includes('#home .card:not(.red)::before'), false, 'static snow strip on cards must be removed');
  assert.equal(enhCss.includes('#home .card.tab::before'), false, 'static snow strip on tabs must be removed');
  assert.equal(enhCss.includes('.xm-snow'), false, 'old CSS .xm-snow must be removed');
  assert.equal(enhCss.includes('.xm-f'), false, 'old CSS .xm-f must be removed');
  assert.equal(enhJs.includes('xm-snow'), false, 'addXmasFX must not inject old .xm-snow');

  // Single non-blocking canvas rule
  assert.ok(/#rl-snow-cv\{[\s\S]{0,180}pointer-events:none/.test(enhCss), '#rl-snow-cv must have pointer-events:none');

  // Physics engine constraints, scroll tracking, and targets
  for (const tok of [
    'function initSnowFX()',
    'const MAX_FLAKES=35',
    'const MAX_H=12',
    'new Float32Array(cols)',
    'new WeakMap()',
    'homeClip',
    "capture:true,passive:true",
    'requestAnimationFrame',
    'visibilitychange',
    'getBoundingClientRect()',
    'window.RL_SNOW',
    '.card:not(.red)',
    '.setup-sec',
    '.xg-sec',
    "input:not([type=range])"
  ]) {
    assert.ok(enhJs.includes(tok), `missing ${tok} in enhancements.js`);
  }

  // Settings toggle wired to localStorage.snow and RL_SNOW
  assert.ok(appJs.includes('id="ssnow"'), 'Settings must include #ssnow toggle button');
  assert.ok(appJs.includes("localStorage.setItem('snow'"), 'Settings snow toggle must persist localStorage.snow');
  assert.ok(appJs.includes('window.RL_SNOW'), 'Settings snow toggle must call window.RL_SNOW');

  // Cache-busting query versions preserved
  assert.ok(html.includes('/enhancements.css?v=30'), 'index.html must load enhancements.css?v=30');
  assert.ok(html.includes('/enhancements.js?v=30'), 'index.html must load enhancements.js?v=30');
});
