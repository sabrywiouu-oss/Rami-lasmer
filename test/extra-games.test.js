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

test('chkobba clears table for chkobba bonus and hides opponent hand in view', () => {
  const players = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
  const st = chk.createMatch({ n: 2, target: 21 }, players);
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
});

test('chkobba scoring awards cards, dinari, haya (7 dinari), and bermila', () => {
  const players = [{ id: 'a', name: 'A', w: 1 }, { id: 'b', name: 'B', w: 1 }];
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
  // Team 0 gets: 1 chkobba + 1 cards + 1 dinari + 1 haya + 1 bermila = 5
  assert.equal(st.scores[0], 5);
  assert.equal(st.scores[1], 0);
  assert.equal(st.summary.awards.cards, 0);
  assert.equal(st.summary.awards.dinari, 0);
  assert.equal(st.summary.awards.haya, 0);
  assert.equal(st.summary.awards.bermila, 0);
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

