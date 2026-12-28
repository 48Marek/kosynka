import {
  type Card, type Move, type Pile, type State,
  autoTarget, canFinish, deal, drawCard, finishStep, hint, isRed, isWon, lifted, move, rank, suit,
} from './engine.js';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const NAMES = ['туз', 'двійка', 'трійка', 'четвірка', 'пʼятірка', 'шістка', 'сімка', 'вісімка', 'девʼятка', 'десятка', 'валет', 'дама', 'король'];
const SUITS = ['♠', '♥', '♣', '♦'].map(s => s + '\ufe0e'); // \ufe0e: текст, а не емодзі
const SUIT_NAMES = ['пік', 'червей', 'треф', 'бубон'];
const name = (c: Card) => `${NAMES[rank(c)]} ${SUIT_NAMES[suit(c)]}`;

// ---------- збереження ----------
interface Stats { played: number; won: number; streak: number; best: number }
interface Save { v: 1; state: State; hist: State[]; counted: boolean; stats: Stats; low: boolean; look?: string }
const KEY = 'kosynka';

const newSeed = () => Math.floor(Math.random() * 2 ** 32);
const fresh = (): Save => ({
  v: 1, state: deal(newSeed(), 1), hist: [], counted: false, low: false,
  stats: { played: 0, won: 0, streak: 0, best: 0 },
});
const whole = (s: State) => s.tab.length === 7 && s.found.length === 4 && new Set(
  [...s.stock, ...s.waste, ...s.found.flat(), ...s.tab.flatMap(c => [...c.down, ...c.up])]).size === 52;
function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Save | null;
    if (s?.v === 1 && whole(s.state)) return s;
  } catch { /* сховище недоступне або пошкоджене */ }
  return fresh();
}
function store() {
  try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* гра працює й без збереження */ }
}
const g = load();

// ---------- карти ----------
const board = $('board');
const slots = new Map<Pile, HTMLElement>();
for (const p of ['f0', 'f1', 'f2', 'f3', 'stock', 't0', 't1', 't2', 't3', 't4', 't5', 't6'] as Pile[]) {
  const e = document.createElement('div');
  e.className = 'slot';
  e.textContent = p[0] === 'f' ? SUITS[Number(p[1])]! : p === 'stock' ? '↻' : '';
  board.append(e);
  slots.set(p, e);
}
const cards = Array.from({ length: 52 }, (_, c) => {
  const e = document.createElement('div');
  e.className = `card ${isRed(c) ? 'red' : 'black'}`;
  e.dataset.c = String(c);
  e.innerHTML = `<div class="face"><b>${RANKS[rank(c)]}</b><i>${SUITS[suit(c)]}</i><u>${SUITS[suit(c)]}</u></div>`;
  board.append(e);
  return e;
});

// ---------- розкладка ----------
interface Spot { x: number; y: number; z: number; up: boolean; pile: Pile; n: number }
let W = 0, H = 0, cw = 0, ch = 0, gap = 0, x0 = 0, rowY = 0, tabY = 0, tabH = 0;
let spots: Spot[] = [];
const colX = (i: number) => x0 + i * (cw + gap);

function measure() {
  W = board.clientWidth; H = board.clientHeight;
  gap = Math.max(4, Math.min(12, W * 0.013));
  cw = Math.min((W - gap * 8) / 7, H / 4.6 / 1.46, 104);
  ch = cw * 1.46;
  x0 = (W - cw * 7 - gap * 6) / 2;
  tabH = H - ch - gap * 5;
  rowY = g.low ? H - ch - gap : gap;
  tabY = g.low ? gap : ch + gap * 4;
  board.style.setProperty('--w', `${cw}px`);
}

function layout(s: State): Spot[] {
  const r: Spot[] = [];
  s.stock.forEach((c, i) => r[c] = { x: colX(6), y: rowY, z: i, up: false, pile: 'stock', n: 0 });
  s.waste.forEach((c, i) => {
    const back = Math.min(2, s.waste.length - 1 - i);
    r[c] = { x: colX(5) - back * cw * 0.46, y: rowY, z: i, up: true, pile: 'waste', n: s.waste.length - i };
  });
  s.found.forEach((f, k) => f.forEach((c, i) =>
    r[c] = { x: colX(k), y: rowY, z: i, up: true, pile: `f${k}`, n: f.length - i }));
  s.tab.forEach((col, k) => {
    const want = col.down.length * ch * 0.17 + Math.max(0, col.up.length - 1) * ch * 0.4;
    const q = Math.min(1, (tabH - ch) / (want || 1)); // довгий стовпець стискаємо
    let y = tabY;
    col.down.forEach((c, i) => { r[c] = { x: colX(k), y, z: i, up: false, pile: `t${k}`, n: 0 }; y += ch * 0.17 * q; });
    col.up.forEach((c, i) => {
      r[c] = { x: colX(k), y, z: col.down.length + i, up: true, pile: `t${k}`, n: col.up.length - i };
      y += ch * 0.4 * q;
    });
  });
  return r;
}

const at = (x: number, y: number) => `translate3d(${x}px,${y}px,0)`;
let settle = 0;
function render(animate = true) {
  const old = spots;
  spots = layout(g.state);
  board.classList.toggle('still', !animate);
  cards.forEach((e, c) => {
    const p = spots[c]!, o = old[c];
    const moved = !o || o.x !== p.x || o.y !== p.y || o.pile !== p.pile || e.classList.contains('drag');
    e.classList.remove('drag');
    e.classList.toggle('down', !p.up);
    e.style.transform = at(p.x, p.y);
    e.style.zIndex = String(p.z + (moved && animate ? 100 : 0));
    const playable = p.up && (p.pile[0] === 't' || p.n === 1);
    e.tabIndex = playable ? 0 : -1;
    e.setAttribute('role', playable ? 'button' : 'img');
    e.setAttribute('aria-label', p.up ? name(c) : 'закрита карта');
    e.setAttribute('aria-hidden', String(!playable));
  });
  clearTimeout(settle);
  settle = window.setTimeout(() => cards.forEach((e, c) => {
    if (!e.classList.contains('drag')) e.style.zIndex = String(spots[c]!.z);
  }), 240);
  for (const [p, e] of slots) {
    const i = Number(p[1]);
    e.style.transform = p[0] === 't' ? at(colX(i), tabY) : at(colX(p === 'stock' ? 6 : i), rowY);
  }
  $('moves').textContent = `Ходів: ${g.state.moves}`;
  $<HTMLButtonElement>('undo').disabled = !g.hist.length || isWon(g.state);
  ride();
  $('finish').hidden = busy || !canFinish(g.state);
}

// ---------- прогрес: профіль траси на 108 км, 52 карти на базах = фініш ----------
const KM = 108, PROFILE = [30, 27, 29, 21, 24, 15, 19, 10, 17, 13, 22, 16, 25, 20, 27, 18, 23, 28, 26]; // y у смузі 48px
const hillY = (km: number) => {
  const t = km / KM * (PROFILE.length - 1), i = Math.min(PROFILE.length - 2, Math.floor(t));
  const f = (1 - Math.cos((t - i) * Math.PI)) / 2;
  return PROFILE[i]! * (1 - f) + PROFILE[i + 1]! * f;
};
const line = (to: number) => Array.from({ length: Math.ceil(to) + 1 }, (_, k) => Math.min(k, to)).map(k => `${k} ${hillY(k).toFixed(1)}`);
$('hill').setAttribute('d', `M0 48L${line(KM).join('L')}L${KM} 48z`);
function ride() {
  const km = g.state.found.reduce((n, f) => n + f.length, 0) / 52 * KM;
  const pts = line(km);
  $('done').setAttribute('d', `M${pts.join('L')}L${[...pts].reverse().map(p => { const [x, y] = p.split(' '); return `${x} ${Number(y) + 3}`; }).join('L')}z`);
  const x = Math.max(18, Math.min(W - 18, km / KM * W)), k = x / (W || 1) * KM;
  const tilt = Math.atan2(hillY(Math.min(KM, k + 2)) - hillY(Math.max(0, k - 2)), 4 / KM * W);
  $('rider').style.transform = `translate(${x}px,${hillY(k)}px) rotate(${tilt}rad)`;
  $('km').textContent = `${Math.round(km)} із ${KM} км`;
}

// ---------- хід гри ----------
let busy = false;
function commit(s: State, record = true) {
  if (!g.counted) { g.counted = true; g.stats.played++; }
  if (record) { g.hist.push(g.state); if (g.hist.length > 300) g.hist.shift(); }
  g.state = s;
  say('');
  if (isWon(s)) {
    g.stats.won++; g.stats.streak++;
    g.stats.best = g.stats.best ? Math.min(g.stats.best, s.moves) : s.moves;
    g.hist = [];
    celebrate();
  }
  store();
  render();
}
function start(s: State) {
  if (g.counted && !isWon(g.state)) g.stats.streak = 0;
  g.state = s; g.hist = []; g.counted = false;
  say('');
  store();
  render();
}
function undo() {
  if (busy || isWon(g.state)) return;
  const s = g.hist.pop();
  if (s) { g.state = s; say(''); store(); render(); }
}
function drawTap() {
  const s = drawCard(g.state);
  if (s) commit(s);
}
function tap(c: Card) {
  const p = spots[c]!;
  if (p.pile === 'stock') return drawTap();
  if (!p.up || p.pile[0] === 'f') return;
  const m = autoTarget(g.state, p.pile, p.n);
  const s = m && move(g.state, m);
  if (s) commit(s);
  else if (lifted(g.state, p.pile, p.n)) for (const k of lifted(g.state, p.pile, p.n)!) {
    cards[k]!.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 180);
  }
}
let sayTimer = 0;
function say(t: string) {
  $('say').textContent = t;
  clearTimeout(sayTimer);
  if (t) sayTimer = window.setTimeout(() => { $('say').textContent = ''; }, 3500);
}
function glow(e: HTMLElement) {
  e.animate([{ boxShadow: '0 0 0 0 #ffd24a' }, { boxShadow: '0 0 0 4px #ffd24a', offset: .3 },
    { boxShadow: '0 0 0 4px #ffd24a', offset: .7 }, { boxShadow: '0 0 0 0 #ffd24a' }], 1300);
}
function showHint() {
  if (busy || isWon(g.state)) return;
  const h = hint(g.state);
  if (!h) return say('Корисних ходів не видно. Спробуй скасувати кілька ходів або почни нову гру.');
  if (h === 'draw') {
    const c = g.state.stock.at(-1);
    glow(c === undefined ? slots.get('stock')! : cards[c]!);
    return say(c === undefined ? 'Перегорни колоду.' : 'Візьми карту з колоди.');
  }
  const from = lifted(g.state, h.from, h.n)!;
  const pile = h.to[0] === 'f' ? g.state.found[Number(h.to[1])]! : g.state.tab[Number(h.to[1])]!.up;
  const target = pile.at(-1);
  from.forEach(c => glow(cards[c]!));
  glow(target === undefined ? slots.get(h.to)! : cards[target]!);
  const what = name(from[0]!);
  say(`${what[0]!.toUpperCase()}${what.slice(1)} → ${h.to[0] === 'f' ? 'на базу' : target === undefined ? 'на вільне місце' : name(target)}`);
}
function finish() {
  if (busy || !canFinish(g.state)) return;
  g.hist.push(g.state);
  busy = true;
  const step = () => {
    const s = finishStep(g.state);
    if (!s || isWon(s)) busy = false;
    if (s) commit(s, false);
    if (busy) setTimeout(step, 80);
  };
  step();
}
function celebrate() {
  setTimeout(() => {
    if (!isWon(g.state)) return;
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) cards.forEach((e, c) => e.animate(
      [{ translate: '0 0', rotate: '0deg' }, { translate: `${(Math.random() - .5) * W}px ${(g.low ? -1 : 1) * H * .6 * Math.random()}px`, rotate: `${Math.random() * 360 - 180}deg` }, { translate: '0 0', rotate: '0deg' }],
      { duration: 1500, delay: (12 - rank(c)) * 35, easing: 'ease-in-out' }));
    setTimeout(() => { if (isWon(g.state)) openMenu(); }, 1700);
  }, 300);
}

// ---------- дотики ----------
interface Drag { id: number; card: Card | null; stock: boolean; x: number; y: number; cards: Card[]; on: boolean }
let drag: Drag | null = null;

board.addEventListener('pointerdown', e => {
  if (busy || drag || e.button) return;
  const el = (e.target as Element).closest<HTMLElement>('.card,.slot');
  if (!el) return;
  const card = el.dataset.c === undefined ? null : Number(el.dataset.c);
  const p = card === null ? null : spots[card]!;
  drag = {
    id: e.pointerId, card, x: e.clientX, y: e.clientY, on: false,
    stock: el === slots.get('stock') || p?.pile === 'stock',
    cards: p?.up ? lifted(g.state, p.pile, p.n) ?? [] : [],
  };
  board.setPointerCapture(e.pointerId);
});
board.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on && drag.cards.length && Math.hypot(dx, dy) > 8) drag.on = true;
  if (drag.on) drag.cards.forEach((c, i) => {
    const el = cards[c]!, p = spots[c]!;
    el.classList.add('drag');
    el.style.zIndex = String(500 + i);
    el.style.transform = at(p.x + dx, p.y + dy);
  });
});
board.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24) return;
    if (d.stock) drawTap(); else if (d.card !== null) tap(d.card);
    return;
  }
  const p = spots[d.cards[0]!]!;
  const s = drop(p.pile, d.cards.length, p.x + e.clientX - d.x, p.y + e.clientY - d.y);
  if (s) commit(s); else render();
});
board.addEventListener('pointercancel', () => { if (drag) { drag = null; render(); } });

/** Серед дозволених стосів беремо той, що найбільше перекритий картою. */
function drop(from: Pile, n: number, x: number, y: number): State | null {
  let best: State | null = null, area = 0;
  for (const to of slots.keys()) {
    const s = move(g.state, { from, to, n } satisfies Move);
    if (!s) continue;
    const i = Number(to[1]), up = to[0] === 't' ? g.state.tab[i]!.up.at(-1) : undefined;
    const y1 = to[0] === 't' ? tabY : rowY;
    const y2 = (up === undefined ? y1 : spots[up]!.y) + ch * 1.4;
    const a = Math.max(0, Math.min(x, colX(i)) + cw - Math.max(x, colX(i)))
      * Math.max(0, Math.min(y + ch, y2) - Math.max(y, y1 - ch * .3));
    if (a > area) { area = a; best = s; }
  }
  return best;
}

// ---------- меню та кнопки ----------
const menu = $<HTMLDialogElement>('menu');
function openMenu() {
  const won = isWon(g.state), s = g.stats;
  $('menu-title').textContent = won ? `Фініш! Ходів: ${g.state.moves}` : 'Гра';
  $('s-played').textContent = String(s.played);
  $('s-won').textContent = s.played ? `${Math.round(s.won / s.played * 100)}%` : '–';
  $('s-streak').textContent = String(s.streak);
  $('s-best').textContent = s.best ? String(s.best) : '–';
  $('install').hidden = matchMedia('(display-mode:standalone)').matches;
  $<HTMLInputElement>('low').checked = g.low;
  if (!menu.open) menu.showModal();
}
const pick = (id: string, f: () => void) => $(id).addEventListener('click', () => { menu.close(); f(); });
pick('new1', () => start(deal(newSeed(), 1)));
pick('new3', () => start(deal(newSeed(), 3)));
pick('again', () => start(deal(g.state.seed, g.state.draw)));
pick('close', () => {});
menu.addEventListener('click', e => { if (e.target === menu) menu.close(); });
$('low').addEventListener('change', () => { g.low = $<HTMLInputElement>('low').checked; store(); measure(); render(); });
const COLORS: Record<string, string> = { shose: '#0f5060', lviv: '#263278', guitar: '#5a2d17', hustka: '#7d1428' };
const picks = document.querySelectorAll<HTMLElement>('[data-pick]');
function dress() {
  const look = g.look && COLORS[g.look] ? g.look : 'shose';
  document.body.dataset.look = look;
  document.querySelector('meta[name=theme-color]')!.setAttribute('content', COLORS[look]!);
  picks.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === look)));
}
picks.forEach(b => b.addEventListener('click', () => { g.look = b.dataset.pick!; store(); dress(); }));
dress();
$('undo').addEventListener('click', undo);
$('hint').addEventListener('click', showHint);
$('open').addEventListener('click', () => { if (!busy) openMenu(); });
$('finish').addEventListener('click', finish);

document.addEventListener('keydown', e => {
  if (menu.open || busy || drag) return;
  const c = (document.activeElement as HTMLElement | null)?.dataset.c;
  if (e.code === 'KeyZ') undo();
  else if (e.code === 'KeyD') drawTap();
  else if (e.code === 'KeyH') showHint();
  else if ((e.key === 'Enter' || e.key === ' ') && c !== undefined) { e.preventDefault(); tap(Number(c)); }
});

new ResizeObserver(() => { drag = null; measure(); render(false); }).observe(board);
measure();
render(false);

// ---------- офлайн ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* напр. у попередньому перегляді */ });
navigator.storage?.persist?.().catch(() => {});
