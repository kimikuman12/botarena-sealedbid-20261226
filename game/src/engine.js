// SEALEDBID ARENA engine — deterministic sealed-bid delivery duels.
// Rules: 30 orders, size 1-5, ceiling 8-28, capacity 24 each, cost 3/unit.
// Valid bid: integer > cost, <= ceiling, enough capacity. Lowest valid wins;
// tie -> fixed seat priority (seat 0). Winner spends capacity, earns bid-cost.
// Every sequence is played twice with seats swapped; higher total wins.

export const ORDERS = 30, CAPACITY = 24, COST_PER_UNIT = 3;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) { // FNV-1a 32-bit, hex
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export function makeOrders(seed) {
  const rng = mulberry32(seed >>> 0);
  return Array.from({ length: ORDERS }, (_, i) => ({
    index: i, size: 1 + Math.floor(rng() * 5), ceiling: 8 + Math.floor(rng() * 21),
  }));
}
const clampBid = (bid, s) => {
  const cost = COST_PER_UNIT * s.size;
  if (s.capacity < s.size || s.ceiling <= cost) return null;
  bid = Math.round(bid);
  if (bid <= cost) bid = cost + 1;
  if (bid > s.ceiling) bid = s.ceiling;
  return bid <= cost ? null : bid;
};
// A bot receives visible state s and returns an integer bid or null (pass).
// s = {size, ceiling, cost, capacity, ordersLeft, orderIndex, seed, seat, score, oppScore}
export const BOTS = [
  { id:'sprint', name:'Sprint', color:'#e63946', icon:'⚡', desc:'Bids cost+1/+2 to win volume', bid:s=>clampBid(s.cost+(s.size<=2?1:2),s) },
  { id:'marge', name:'Marge', color:'#2a9d8f', icon:'💰', desc:'Bids ~85% of ceiling, passes thin margin', bid:s=>(s.ceiling-s.cost<6?null:clampBid(Math.floor(s.ceiling*0.85),s)) },
  { id:'taktik', name:'Taktik', color:'#4361ee', icon:'♟', desc:'Adapts to capacity vs orders left, guards scarce capacity', bid:s=>{const r=s.capacity/Math.max(1,s.ordersLeft);if(s.ordersLeft>4&&r<0.7&&(s.ceiling-s.cost)<8)return null;const f=r>1.4?0.6:r>0.8?0.78:0.88;return s.ordersLeft<=3&&s.capacity>=s.size?clampBid(s.cost+1,s):clampBid(s.cost+(s.ceiling-s.cost)*f,s);} },
  { id:'zufall', name:'Zufall-fix', color:'#f4a261', icon:'🎲', desc:'Seeded pseudo-random bid or pass', bid:s=>{const r=mulberry32((s.seed^0x9e3779b9)+s.orderIndex*7919+s.seat*104729)();return r<0.18?null:clampBid(s.cost+1+r*(s.ceiling-s.cost-1),s);} },
  { id:'sniper', name:'Sniper', color:'#7209b7', icon:'🎯', desc:'Only rich small orders, mid bid', bid:s=>(s.size<=3&&s.ceiling-s.cost>=9?clampBid(s.cost+(s.ceiling-s.cost)*0.5,s):null) },
  { id:'hoarder', name:'Hoarder', color:'#606c38', icon:'🐿', desc:'Passes early, strikes late', bid:s=>(s.orderIndex<18&&s.ceiling-s.cost<12?null:clampBid(s.cost+2,s)) },
  { id:'blitz', name:'Blitz', color:'#fb8500', icon:'🔥', desc:'All-in early until capacity runs low', bid:s=>(s.capacity>8?clampBid(s.cost+1,s):clampBid(s.cost+(s.ceiling-s.cost)*0.6,s)) },
  { id:'value', name:'ValueHunter', color:'#0096c7', icon:'🔎', desc:'Needs >=2.2 margin per unit', bid:s=>{const b=Math.floor(s.cost+s.size*2.2);return b<s.ceiling?clampBid(b,s):null;} },
  { id:'undercut', name:'Undercutter', color:'#d90429', icon:'✂', desc:'Bids ceiling-4, shading the cap', bid:s=>clampBid(s.ceiling-4,s) },
  { id:'balanced', name:'Balanced', color:'#588157', icon:'⚖', desc:'Steady 65% of the margin band', bid:s=>clampBid(s.cost+(s.ceiling-s.cost)*0.65,s) },
  { id:'gambler', name:'Gambler', color:'#9d4edd', icon:'🃏', desc:'Alternates pass and cost+1 by hash', bid:s=>(parseInt(hashStr(s.seed+':'+s.orderIndex+':'+s.seat),16)%3===0?null:clampBid(s.cost+1,s)) },
  { id:'guardian', name:'Guardian', color:'#3a86ff', icon:'🛡', desc:'Only efficient size<=2, keeps reserve', bid:s=>(s.size<=2||s.ordersLeft<=4?clampBid(s.cost+3,s):null) },
];
export const botById = id => BOTS.find(b => b.id === id) || BOTS[0];

function playHalf(orders, seatBots, seed, half) {
  const cap = [CAPACITY, CAPACITY], score = [0, 0], rows = [];
  orders.forEach((o, i) => {
    const cost = COST_PER_UNIT * o.size;
    const bids = seatBots.map((bot, seat) => {
      const raw = bot.bid({ size:o.size, ceiling:o.ceiling, cost, capacity:cap[seat],
        ordersLeft: ORDERS - i, orderIndex: i, seed, seat, score: score[seat], oppScore: score[1-seat] });
      const valid = Number.isInteger(raw) && raw > cost && raw <= o.ceiling && cap[seat] >= o.size;
      return { bot: bot.id, bid: raw ?? null, valid };
    });
    let winnerSeat = -1, why;
    const v = bids.map((b, seat) => b.valid ? seat : -1).filter(x => x >= 0);
    if (!v.length) why = o.ceiling <= cost ? `No valid bid possible: ceiling ${o.ceiling} ≤ cost ${cost}` : 'Both passed / no valid bid';
    else if (v.length === 1) { winnerSeat = v[0]; why = `${seatBots[winnerSeat].name} had the only valid bid`; }
    else if (bids[0].bid === bids[1].bid) { winnerSeat = 0; why = `Tie at ${bids[0].bid} — fixed seat priority gives seat 0 (${seatBots[0].name}) the order`; }
    else { winnerSeat = bids[0].bid < bids[1].bid ? 0 : 1; why = `Lowest valid bid wins: ${bids[winnerSeat].bid} < ${bids[1-winnerSeat].bid}`; }
    let profit = 0;
    if (winnerSeat >= 0) { profit = bids[winnerSeat].bid - cost; cap[winnerSeat] -= o.size; score[winnerSeat] += profit; }
    rows.push({ half, index: i, size: o.size, ceiling: o.ceiling, cost, bids,
      winnerSeat, winner: winnerSeat >= 0 ? seatBots[winnerSeat].id : null, profit, why,
      capacityAfter: [...cap], scoreAfter: [...score] });
  });
  return { rows, score, capacity: cap };
}
export function runDuel(idA, idB, seed) {
  seed = seed >>> 0;
  const A = botById(idA), B = botById(idB), orders = makeOrders(seed);
  const h1 = playHalf(orders, [A, B], seed, 1);          // A in seat 0
  const h2 = playHalf(orders, [B, A], seed, 2);          // seats swapped
  const totalA = h1.score[0] + h2.score[1], totalB = h1.score[1] + h2.score[0];
  const log = { game:'sealedbid-arena', seed, botA:idA, botB:idB, orders,
    halves:[h1.rows, h2.rows], halfScores:[h1.score, h2.score],
    totalA, totalB, winner: totalA > totalB ? idA : totalB > totalA ? idB : null };
  log.hash = hashStr(JSON.stringify([seed, idA, idB, h1.rows, h2.rows, totalA, totalB]));
  return log;
}
export function leaderboard(baseSeed = 20261226) {
  const table = new Map(BOTS.map(b => [b.id, { id:b.id, name:b.name, w:0, d:0, l:0, pts:0, score:0, duels:0 }]));
  let pair = 0;
  for (let i = 0; i < BOTS.length; i++) for (let j = i + 1; j < BOTS.length; j++, pair++) {
    for (const [a, b] of [[BOTS[i].id, BOTS[j].id], [BOTS[j].id, BOTS[i].id]]) { // both seat orders
      const d = runDuel(a, b, (baseSeed + pair * 101) >>> 0);
      const ta = table.get(a), tb = table.get(b);
      ta.duels++; tb.duels++; ta.score += d.totalA; tb.score += d.totalB;
      if (!d.winner) { ta.d++; tb.d++; ta.pts++; tb.pts++; }
      else if (d.winner === a) { ta.w++; tb.l++; ta.pts += 3; } else { tb.w++; ta.l++; tb.pts += 3; }
    }
  }
  return [...table.values()].map(r => ({ ...r, avg: r.score / r.duels }))
    .sort((x, y) => y.pts - x.pts || y.avg - x.avg || x.name.localeCompare(y.name));
}
export function compareVersions(idX, idY, opponents, seeds) {
  const runs = [], changed = [];
  let totalX = 0, totalY = 0;
  opponents.forEach((opp, oi) => seeds.forEach((seed, si) => {
    const dx = runDuel(idX, opp, seed), dy = runDuel(idY, opp, seed);
    totalX += dx.totalA; totalY += dy.totalA;
    runs.push({ opp, seed, scoreX: dx.totalA, oppVsX: dx.totalB, scoreY: dy.totalA, oppVsY: dy.totalB, diff: dy.totalA - dx.totalA });
    for (let h = 0; h < 2; h++) for (let i = 0; i < ORDERS; i++) {
      const rx = dx.halves[h][i], ry = dy.halves[h][i];
      const px = rx.winner === idX ? rx.profit : 0, py = ry.winner === idY ? ry.profit : 0;
      if (px !== py || (rx.winner === idX) !== (ry.winner === idY))
        changed.push({ opp, seed, half: h + 1, order: i + 1, size: rx.size, ceiling: rx.ceiling,
          xResult: rx.winner === idX ? `won +${px}` : 'lost/pass', yResult: ry.winner === idY ? `won +${py}` : 'lost/pass' });
    }
  }));
  return { runs, changed, totalX, totalY, diff: totalY - totalX };
}
