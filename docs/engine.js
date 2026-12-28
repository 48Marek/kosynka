// Правила косинки. Чисті функції: жодного DOM, стан ніколи не мутується.
export const suit = (c) => Math.floor(c / 13);
export const rank = (c) => c % 13;
export const isRed = (c) => suit(c) % 2 === 1;
const top = (a) => a[a.length - 1];
const index = (p) => Number(p.slice(1));
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export function deal(seed, draw) {
    const rand = rng(seed);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const tab = [];
    for (let i = 0; i < 7; i++)
        tab.push({ down: deck.splice(0, i), up: deck.splice(0, 1) });
    return { seed, draw, moves: 0, stock: deck, waste: [], found: [[], [], [], []], tab };
}
/** Взяти карту з колоди або перегорнути відбій. null, якщо брати нічого. */
export function drawCard(s) {
    if (s.stock.length) {
        const k = Math.min(s.draw, s.stock.length);
        return {
            ...s, moves: s.moves + 1,
            stock: s.stock.slice(0, -k),
            waste: [...s.waste, ...s.stock.slice(-k).reverse()],
        };
    }
    if (!s.waste.length)
        return null;
    return { ...s, moves: s.moves + 1, stock: [...s.waste].reverse(), waste: [] };
}
/** Карти, які поїдуть цим ходом, або null, якщо взяти їх не можна. */
export function lifted(s, from, n) {
    if (n < 1)
        return null;
    if (from[0] === 't') {
        const up = s.tab[index(from)].up;
        return n <= up.length ? up.slice(-n) : null;
    }
    if (n !== 1 || from === 'stock')
        return null;
    const c = top(from === 'waste' ? s.waste : s.found[index(from)]);
    return c === undefined ? null : [c];
}
/** Виконати хід. null, якщо він проти правил. */
export function move(s, { from, to, n }) {
    if (from === to)
        return null;
    const cards = lifted(s, from, n);
    if (!cards)
        return null;
    const c = cards[0];
    if (to[0] === 'f') {
        const f = index(to);
        if (n !== 1 || suit(c) !== f || s.found[f].length !== rank(c))
            return null;
    }
    else if (to[0] === 't') {
        const col = s.tab[index(to)], t = top(col.up);
        if (t === undefined ? rank(c) !== 12 : isRed(t) === isRed(c) || rank(t) !== rank(c) + 1)
            return null;
    }
    else
        return null;
    const r = { ...s, moves: s.moves + 1, found: [...s.found], tab: [...s.tab] };
    if (from === 'waste')
        r.waste = s.waste.slice(0, -1);
    else if (from[0] === 'f')
        r.found[index(from)] = s.found[index(from)].slice(0, -1);
    else {
        const col = s.tab[index(from)];
        let down = col.down, up = col.up.slice(0, -n);
        if (!up.length && down.length) {
            up = down.slice(-1);
            down = down.slice(0, -1);
        }
        r.tab[index(from)] = { down, up };
    }
    if (to[0] === 'f')
        r.found[index(to)] = [...r.found[index(to)], c];
    else {
        const t = r.tab[index(to)];
        r.tab[index(to)] = { down: t.down, up: [...t.up, ...cards] };
    }
    return r;
}
export const isWon = (s) => s.found.every(f => f.length === 13);
/** Куди поїде карта по тапу: спершу база, потім непорожній стовпець, потім порожній. */
export function autoTarget(s, from, n) {
    const cards = lifted(s, from, n);
    if (!cards || from[0] === 'f')
        return null;
    const base = { from, n, to: `f${suit(cards[0])}` };
    if (move(s, base))
        return base;
    // Короля з порожньої основи переносити в іншу порожню немає сенсу
    const pointless = from[0] === 't' && !s.tab[index(from)].down.length && n === s.tab[index(from)].up.length;
    for (const empty of [false, true])
        for (let i = 0; i < 7; i++) {
            if (!s.tab[i].up.length !== empty || (empty && pointless))
                continue;
            const m = { from, n, to: `t${i}` };
            if (move(s, m))
                return m;
        }
    return null;
}
/** Корисний хід без колоди: на базу, відкрити карту, звільнити стовпець, зіграти з відбою. */
function usefulMove(s) {
    const sources = ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 'waste'];
    for (const from of sources) {
        const m = autoTarget(s, from, 1);
        if (m?.to[0] === 'f')
            return m;
    }
    const order = s.tab.map((_, i) => i).sort((a, b) => s.tab[b].down.length - s.tab[a].down.length);
    for (const i of order) {
        const col = s.tab[i];
        const m = col.up.length ? autoTarget(s, `t${i}`, col.up.length) : null;
        if (m)
            return m;
    }
    const w = autoTarget(s, 'waste', 1);
    if (w)
        return w;
    for (const i of order) { // зняти частину стосу, щоб карта під нею пішла на базу
        const up = s.tab[i].up;
        for (let n = 1; n < up.length; n++) {
            const under = up[up.length - n - 1];
            if (s.found[suit(under)].length !== rank(under))
                continue;
            const m = autoTarget(s, `t${i}`, n);
            if (m)
                return m;
        }
    }
    return null;
}
/** Хід, 'draw' (варто брати з колоди) або null (корисного не видно). */
export function hint(s) {
    const m = usefulMove(s);
    if (m)
        return m;
    let t = s;
    for (let i = s.stock.length + s.waste.length + 1; i >= 0 && t; i--) {
        t = drawCard(t);
        if (t && autoTarget(t, 'waste', 1))
            return 'draw';
    }
    return null;
}
/** Усі карти відкриті, і партія гарантовано доходить до кінця сама. */
export const canFinish = (s) => !isWon(s) && s.tab.every(c => !c.down.length)
    && (s.draw === 1 || !(s.stock.length + s.waste.length));
/** Один крок автозавершення. */
export function finishStep(s) {
    for (const from of ['t0', 't1', 't2', 't3', 't4', 't5', 't6', 'waste']) {
        const c = lifted(s, from, 1);
        const r = c && move(s, { from, n: 1, to: `f${suit(c[0])}` });
        if (r)
            return r;
    }
    return drawCard(s);
}
