import { BOTS, botById, runDuel, leaderboard, compareVersions, CAPACITY } from './engine.js';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const q = new URLSearchParams(location.search);
let screen = q.get('shot') || 'arena';
if (!['arena','replay','leaderboard','compare','developer'].includes(screen)) screen = 'arena';
const state = { a: q.get('a') || 'sprint', b: q.get('b') || 'taktik', seed: +(q.get('seed') || 42),
  step: +(q.get('step') || 17), playing: false, timer: null,
  x: 'taktik', y: 'sprint', imported: null };
const SCREENS = [['arena','⚔ Arena live duel'],['replay','⏪ Replay'],['leaderboard','🏆 Leaderboard'],['compare','🔀 Version comparison'],['developer','🛠 Developer']];
$('#tabs').innerHTML = SCREENS.map(([id,label]) =>
  `<button data-s="${id}" class="${id===screen?'on':''}">${label}</button>`).join('');
$('#tabs').onclick = e => { const s = e.target.dataset.s; if (s) { screen = s; stop(); render(); } };
const opts = sel => BOTS.map(b => `<option value="${b.id}" ${b.id===sel?'selected':''}>${b.icon} ${b.name}</option>`).join('');
function stop(){ state.playing=false; if(state.timer) clearInterval(state.timer); state.timer=null; }

function botCard(bot, bid, cap, score, isWinner, seatLabel){
  return `<div class="botcard" style="border-color:${bot.color};${isWinner?'background:#d8f3dc':''}">
   <div>${seatLabel} · ${esc(bot.desc)}</div><h2>${bot.icon} ${bot.name} ${isWinner?'👑':''}</h2>
   <div class="bid" style="color:${bot.color}">${bid==null?'PASS':'bid '+bid}</div>
   <div class="big">Score ${score} · Capacity ${cap}/${CAPACITY}</div>
   <div class="bar"><i style="width:${cap/CAPACITY*100}%;background:${bot.color}"></i></div></div>`;
}
function duelView(duel, step, mode){
  const flat = [...duel.halves[0], ...duel.halves[1]];
  step = Math.max(0, Math.min(59, step));
  const row = flat[step], half = row.half;
  const seatBots = half===1 ? [botById(duel.botA), botById(duel.botB)] : [botById(duel.botB), botById(duel.botA)];
  const totA = duel.halves[0].slice(0, half===1?step+1:30).reduce((s,r)=>s+(r.winner===duel.botA?r.profit:0),0)
             + (half===2 ? duel.halves[1].slice(0,step-29).reduce((s,r)=>s+(r.winner===duel.botA?r.profit:0),0) : 0);
  const totB = duel.halves[0].slice(0, half===1?step+1:30).reduce((s,r)=>s+(r.winner===duel.botB?r.profit:0),0)
             + (half===2 ? duel.halves[1].slice(0,step-29).reduce((s,r)=>s+(r.winner===duel.botB?r.profit:0),0) : 0);
  const chips = duel.orders.map((o,i)=>{
    const r = duel.halves[half-1][i], done = (half-1)*30+i <= step;
    const col = !done ? '#fff' : r.winner ? botById(r.winner).color+'55' : '#dee2e6';
    return `<div class="chip ${(half-1)*30+i===step?'cur':''} ${done?'done':''}" style="background:${col}">#${i+1}<br>📦${o.size} ≤${o.ceiling}${done&&r.winner?'<br>'+botById(r.winner).icon+' +'+r.profit:done?'<br>—':''}</div>`;
  }).join('');
  const logRows = flat.slice(0, step+1).map(r=>`<tr class="${r.winner?'win':''}"><td>H${r.half} #${r.index+1}</td><td>📦${r.size} ≤${r.ceiling} cost ${r.cost}</td>
    <td>${r.bids.map(b=>botById(b.bot).name+': '+(b.bid??'pass')).join(' vs ')}</td><td>${r.winner?botById(r.winner).icon+' '+botById(r.winner).name+' +'+r.profit:'no winner'}</td><td>${esc(r.why)}</td></tr>`).join('');
  return `<div class="panel"><div class="big">${mode} · seed ${duel.seed} · duel-log hash <code style="padding:2px 8px">${duel.hash}</code>
    · Half ${half}/2 ${half===2?'(seats swapped)':''} · Order ${row.index+1}/30 · 📦 size ${row.size} · ceiling ${row.ceiling} · cost ${row.cost}
    · Running total: ${botById(duel.botA).name} ${totA} — ${totB} ${botById(duel.botB).name}
    ${step===59?`· FINAL ${duel.totalA}—${duel.totalB} ${duel.winner?'🏆 '+botById(duel.winner).name:'🤝 draw'}`:''}</div>
   <div class="duel">${botCard(seatBots[0], row.bids[0].bid, row.capacityAfter[0], row.scoreAfter[0], row.winnerSeat===0, 'Seat 0 (tie priority)')}
   <div class="vs">VS</div>
   ${botCard(seatBots[1], row.bids[1].bid, row.capacityAfter[1], row.scoreAfter[1], row.winnerSeat===1, 'Seat 1')}</div>
   <div class="big">Why: ${esc(row.why)}${row.winner?` · profit ${row.profit} = bid − cost`:''}</div>
   <h3>30 delivery orders (half ${half})</h3><div class="strip">${chips}</div></div>
   <div class="panel"><h3>Order-by-order log</h3><table><tr><th>Order</th><th>Terms</th><th>Sealed bids revealed</th><th>Winner</th><th>Why won / lost</th></tr>${logRows}</table></div>`;
}
function controls(withPlay){
  return `<div class="panel controls"><label>Bot A <select id="a">${opts(state.a)}</select></label>
   <label>Bot B <select id="b">${opts(state.b)}</select></label>
   <label>Seed <input id="seed" type="number" value="${state.seed}" style="width:130px"></label>
   <button class="btn" id="back">⏮ Back</button><button class="btn" id="step">Step ▶</button>
   ${withPlay?`<button class="btn" id="play">${state.playing?'⏸ Pause':'▶ Play'}</button>`:''}
   <button class="btn" id="reset">↺ Reset</button><span class="big">Step ${state.step+1}/60</span>
   <input id="range" type="range" min="0" max="59" value="${state.step}" style="flex:1"></div>`;
}
function wireControls(){
  const upd = () => { state.a=$('#a').value; state.b=$('#b').value; state.seed=+$('#seed').value>>>0; render(); };
  $('#a').onchange=upd; $('#b').onchange=upd; $('#seed').onchange=upd;
  $('#back').onclick=()=>{state.step=Math.max(0,state.step-1);render();};
  $('#step').onclick=()=>{state.step=Math.min(59,state.step+1);render();};
  $('#reset').onclick=()=>{stop();state.step=0;render();};
  $('#range').oninput=e=>{state.step=+e.target.value;render();};
  const p=$('#play'); if(p) p.onclick=()=>{ if(state.playing){stop();render();}
    else { state.playing=true; state.timer=setInterval(()=>{ if(state.step>=59){stop();} else state.step++; render(); },650); render(); } };
}
function roster(){
  return `<div class="panel"><h3>🤖 12-bot roster — distinct strategies</h3><div class="roster">${
    BOTS.map(b=>`<div style="border-color:${b.color}"><b>${b.icon} ${b.name}</b><br>${esc(b.desc)}</div>`).join('')}</div></div>`;
}
function miniLeaderboard(){
  const rows = leaderboard().slice(0,6).map((r,i)=>`<tr><td>${i+1}</td><td>${botById(r.id).icon} ${r.name}</td><td>${r.pts}</td><td>${r.w}/${r.d}/${r.l}</td><td>${r.avg.toFixed(1)}</td></tr>`).join('');
  return `<div class="panel"><h3>🏆 League mini-table (top 6 of 12)</h3><table><tr><th>#</th><th>Bot</th><th>Pts</th><th>W/D/L</th><th>Avg</th></tr>${rows}</table></div>`;
}
function render(){
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on', b.dataset.s===screen));
  const app = $('#app');
  if (screen==='arena' || screen==='replay'){
    const duel = runDuel(state.a, state.b, state.seed);
    app.innerHTML = controls(screen==='arena') + duelView(duel, state.step, screen==='arena'?'⚔ LIVE DUEL':'⏪ REPLAY')
      + `<div class="grid2">${miniLeaderboard()}${roster()}</div>`;
    wireControls();
  } else if (screen==='leaderboard'){
    const rows = leaderboard().map((r,i)=>`<tr><td>${i+1}</td><td>${botById(r.id).icon} <b>${r.name}</b></td><td>${esc(botById(r.id).desc)}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.pts}</b></td><td>${r.avg.toFixed(2)}</td><td>${r.duels}</td></tr>`).join('');
    app.innerHTML = `<div class="panel"><h2>🏆 Leaderboard — round-robin, every pair in both seat orders</h2>
     <p>12 bots · 66 pairs · 132 duels · each duel = 30 orders played twice with seats swapped · 3 pts win, 1 draw · base seed 20261226 (deterministic)</p>
     <table><tr><th>#</th><th>Bot</th><th>Strategy</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th><th>Duels</th></tr>${rows}</table></div>` + roster();
  } else if (screen==='compare'){
    const opps=['sprint','marge','taktik'], seeds=[42,777,20261226];
    const c = compareVersions(state.x, state.y, opps, seeds);
    app.innerHTML = `<div class="panel controls"><label>Version X <select id="x">${opts(state.x)}</select></label>
     <label>Version Y <select id="y">${opts(state.y)}</select></label>
     <span class="big">vs same 3 opponents (${opps.map(o=>botById(o).name).join(', ')}) · same seeds ${seeds.join(', ')}</span></div>
     <div class="panel"><h2>🔀 ${botById(state.x).name} (X) vs ${botById(state.y).name} (Y): total ${c.totalX} → ${c.totalY} · diff ${c.diff>=0?'+':''}${c.diff}</h2>
     <table><tr><th>Opponent</th><th>Seed</th><th>X score</th><th>Opp vs X</th><th>Y score</th><th>Opp vs Y</th><th>Diff Y−X</th></tr>
     ${c.runs.map(r=>`<tr><td>${botById(r.opp).icon} ${botById(r.opp).name}</td><td>${r.seed}</td><td>${r.scoreX}</td><td>${r.oppVsX}</td><td>${r.scoreY}</td><td>${r.oppVsY}</td><td><b>${r.diff>=0?'+':''}${r.diff}</b></td></tr>`).join('')}</table></div>
     <div class="panel"><h3>Changed orders (${c.changed.length}) — where Y's result differs from X's</h3>
     <table><tr><th>Opponent</th><th>Seed</th><th>Half</th><th>Order</th><th>Terms</th><th>X result</th><th>Y result</th></tr>
     ${c.changed.slice(0,60).map(r=>`<tr><td>${botById(r.opp).name}</td><td>${r.seed}</td><td>${r.half}</td><td>#${r.order}</td><td>📦${r.size} ≤${r.ceiling}</td><td>${r.xResult}</td><td>${r.yResult}</td></tr>`).join('')}</table></div>`;
    $('#x').onchange=e=>{state.x=e.target.value;render();}; $('#y').onchange=e=>{state.y=e.target.value;render();};
  } else {
    const duel = runDuel(state.a, state.b, state.seed);
    app.innerHTML = `<div class="panel"><h2>🛠 Developer — bot interface</h2>
     <p>A bot is a JavaScript function receiving the visible state and returning an integer bid or <b>null</b> to pass.
     Valid: bid &gt; cost (3×size), bid ≤ ceiling, capacity ≥ size. Lowest valid bid wins; tie → seat 0.</p>
     <pre>// visible state s = { size, ceiling, cost, capacity, ordersLeft,
//                    orderIndex, seed, seat, score, oppScore }
const myBot = {
  id: 'mybot', name: 'MyBot', color: '#123456', icon: '🤖',
  desc: 'What makes it different',
  bid: s =&gt; s.capacity &lt; s.size ? null
             : Math.min(s.ceiling, s.cost + 2) // integer bid, or null = pass
};
// Add it to BOTS in game/src/engine.js — it then appears in the
// arena, replay, leaderboard and version comparison automatically.</pre></div>
     <div class="panel"><h3>📤 Export duel log (JSON) — seed ${duel.seed}, hash ${duel.hash}</h3>
     <textarea id="export">${esc(JSON.stringify(duel,null,1))}</textarea>
     <button class="btn" id="dl">⬇ Download duel-log.json</button></div>
     <div class="panel"><h3>📥 Import duel log (JSON)</h3>
     <textarea id="import" placeholder="Paste an exported duel log here"></textarea>
     <button class="btn" id="imp">Import &amp; verify</button> <span id="impmsg" class="big"></span>
     <div id="impview"></div></div>` + roster();
    $('#dl').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#export').value],{type:'application/json'}));a.download='duel-log.json';a.click();};
    $('#imp').onclick=()=>{ try{ const d=JSON.parse($('#import').value);
        if(d.game!=='sealedbid-arena'||!Array.isArray(d.halves)) throw new Error('not a SealedBid duel log');
        const check=runDuel(d.botA,d.botB,d.seed);
        $('#impmsg').textContent = check.hash===d.hash ? `✅ Verified: re-running seed ${d.seed} reproduces hash ${d.hash} exactly` : `⚠ Hash mismatch: log ${d.hash} vs re-run ${check.hash}`;
        $('#impview').innerHTML = duelView(check, 59, '📥 IMPORTED DUEL');
      }catch(err){ $('#impmsg').textContent='❌ '+err.message; } };
  }
}
render();
