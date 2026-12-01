// Padless Boxing, laptop side: camera pose (where the fists are) + phones (how hard they hit).
// Multiplayer: every phone that joins is a player with its own color, pad and score.
// A player's punch counts when any tracked fist is on that player's pad at the moment the phone feels it.
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const ROUND_S = 45;
const HIT_WINDOW_MS = 600; // a punch counts if a fist was on the pad in the last 600 ms
const REACH = 1.6;         // a fist counts as on the pad within 1.6 pad radii (forgiving)
const MAX_PLAYERS = 4;
const COLORS = [
  { color: '#ff5a36', name: 'orange' },
  { color: '#33c3ff', name: 'blue' },
  { color: '#7ee04a', name: 'green' },
  { color: '#c77dff', name: 'purple' },
];

const $ = (id) => document.getElementById(id);
const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
const DPR = () => window.devicePixelRatio || 1;
let landmarker = null;
let wristHist = [];        // {t, x, y} for every tracked fist, screen pixels (mirrored)
let playing = false, endAt = 0;
let effects = [], shards = [];
const players = new Map(); // pid -> player

function say(text, ms = 900) {
  $('msg').textContent = text;
  clearTimeout(say.t);
  say.t = setTimeout(() => ($('msg').textContent = ''), ms);
}

// ---------- players ----------
function resetStats(p) { Object.assign(p, { score: 0, hits: 0, best: 0, combo: 0, bestCombo: 0, pad: null }); }
function addPlayer(pid) {
  let p = players.get(pid);
  if (p) { p.gone = false; return p; }
  const used = new Set([...players.values()].filter((q) => !q.gone).map((q) => q.n));
  let n = 1; while (used.has(n)) n++;
  if (n > MAX_PLAYERS) return null;
  // Reuse the slot of a player who left, so colors stay unique.
  for (const [k, q] of players) if (q.gone && q.n === n) players.delete(k);
  p = { pid, n, ...COLORS[n - 1], level: 0, lastMsg: 0, gone: false };
  resetStats(p);
  players.set(pid, p);
  tellPhone(p);
  renderRoster();
  if (playing) newPad(p);
  say(`Player ${n} joined`, 1200);
  return p;
}
function active() { return [...players.values()].filter((p) => !p.gone).sort((a, b) => a.n - b.n); }
function tellPhone(p) { if (p.pid !== 'kbd') send({ type: 'you', to: p.pid, n: p.n, color: p.color, name: p.name, score: p.score }); }

function renderRoster() {
  const list = active();
  $('board').innerHTML = list.length
    ? list.map((p) => `<div class="pl" style="--c:${p.color}"><span class="sw"></span>P${p.n} <b>${p.score}</b></div>`).join('')
    : '<div class="pl">Waiting for phones…</div>';
  $('roster').textContent = list.length
    ? `${list.length} player${list.length > 1 ? 's' : ''} ready: ` + list.map((p) => `P${p.n} ${p.name}`).join(', ')
    : 'Waiting for phones to join…';
}

// ---------- phone link ----------
const send = window.PunchLink.host((m) => {
  if (m.type === 'ping') return;
  const pid = m.pid || 'solo';
  if (m.type === 'bye') {
    const p = players.get(m.pid);
    if (p) { p.gone = true; p.pad = null; renderRoster(); say(`Player ${p.n} left`); }
    return;
  }
  const p = players.get(pid) || addPlayer(pid);
  if (!p) return; // room full
  p.lastMsg = performance.now();
  if (m.type === 'level') p.level = m.v;
  if (m.type === 'punch') onPunch(p, m.peak);
}, (code) => {
  if (!code) return; // USB mode: no pairing needed
  const url = new URL('phone.html#' + code, location.href).href;
  $('room').style.display = 'flex';
  $('roomCode').textContent = code;
  $('qr').innerHTML = '';
  new QRCode($('qr'), { text: url, width: 150, height: 150, correctLevel: QRCode.CorrectLevel.M });
  // The big join code on the how-to screen.
  $('qr2').innerHTML = '';
  new QRCode($('qr2'), { text: url, width: 190, height: 190, correctLevel: QRCode.CorrectLevel.M });
  $('roomCode2').textContent = code;
  $('joinBox').style.display = 'flex';
  $('joinBox').parentElement.querySelector('img').style.display = 'none'; // the real code replaces the cartoon
});
setInterval(() => { // connection status, independent of the camera loop
  const now = performance.now();
  const n = active().filter((p) => now - p.lastMsg < 3000 && p.pid !== 'kbd').length;
  $('dot').className = n ? 'on' : '';
  $('phoneState').textContent = n ? `${n} phone${n > 1 ? 's' : ''} connected` : 'No phone connected';
}, 250);
document.addEventListener('keydown', (e) => { // test without a phone: p punches as player "kbd"
  if (e.key === 'p') { const p = players.get('kbd') || addPlayer('kbd'); if (p) onPunch(p, 25); }
});
renderRoster();

// ---------- camera + pose ----------
async function init() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    video.srcObject = stream;
    await video.play();
  } catch (e) {
    $('loadState').textContent = 'Camera blocked: ' + e.message;
    return;
  }
  try {
    const vision = await import(CDN + '/vision_bundle.mjs');
    const files = await vision.FilesetResolver.forVisionTasks(CDN + '/wasm');
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: MAX_PLAYERS });
    try { landmarker = await vision.PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { landmarker = await vision.PoseLandmarker.createFromOptions(files, opts('CPU')); }
  } catch (e) {
    $('loadState').textContent = 'Body tracking failed to load (needs internet): ' + e.message;
    return;
  }
  $('loadState').textContent = 'Ready. Players stand side by side, two or three steps back.';
  $('start').disabled = false;
  requestAnimationFrame(loop);
}

// ---------- sound (Web Audio, made in code: nothing to download) ----------
let ac = null;
function audioOn() {
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
  } catch (e) {}
}
function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0 } = {}) {
  if (!ac) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { vol = 0.3, freq = 1200, q = 1, delay = 0 } = {}) {
  if (!ac) return;
  const t = ac.currentTime + delay, len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
const sfx = {
  hit(peak, combo) {
    const p = Math.min(1, peak / 40);
    tone(120 + 40 * p, 0.25, { vol: 0.5 + 0.5 * p, slide: 0.35 });          // body thump
    noise(0.12 + 0.15 * p, { vol: 0.4 + 0.5 * p, freq: 900 + 1500 * p });    // smack
    tone(520 * Math.pow(1.06, Math.min(combo, 12)), 0.12, { type: 'square', vol: 0.08, delay: 0.05 }); // combo blip rises
  },
  miss() { noise(0.25, { vol: 0.25, freq: 400, q: 0.7 }); tone(300, 0.25, { type: 'triangle', vol: 0.12, slide: 0.5 }); },
  pad() { tone(880, 0.06, { type: 'triangle', vol: 0.08 }); },
  beep(hi) { tone(hi ? 1320 : 660, hi ? 0.35 : 0.15, { type: 'square', vol: 0.15 }); },
  tick() { tone(1000, 0.05, { type: 'square', vol: 0.08 }); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.6 : 0.16, { type: 'square', vol: 0.15, delay: i * 0.13 })); },
};

// ---------- round ----------
let countdownUntil = 0, lastBeep = -1, lastTick = -1;
let shake = { until: 0, amp: 0 }, missFlash = { t: 0, color: '#f00' }, lastPeak = 0, lastPeakAt = 0, lastPeakColor = '#fff';
let banner = null; // latest combo banner {p, until}

$('start').addEventListener('click', () => {
  audioOn();
  for (const p of active()) { resetStats(p); tellPhone(p); }
  effects = []; shards = []; banner = null;
  renderRoster();
  countdownUntil = performance.now() + 3000; lastBeep = -1;
  send({ type: 'round', state: 'countdown', ms: 3000 });
  $('center').style.display = 'none';
});

function padRadius() {
  const n = Math.max(1, active().length);
  return canvas.width * (n <= 1 ? 0.085 : n === 2 ? 0.075 : 0.065);
}
function newPad(p) {
  const W = canvas.width, H = canvas.height, r = padRadius();
  const others = active().filter((q) => q !== p && q.pad).map((q) => q.pad);
  let best = null;
  for (let i = 0; i < 12; i++) { // upper-middle area, away from other players' pads
    // Put the pad within arm's reach of a tracked person (near their shoulders), so it's always
    // reachable; with nobody tracked, keep it in the middle of the screen.
    const b = bodiesNow.length ? bodiesNow[(p.n - 1) % bodiesNow.length] : null;
    const c = b
      ? { x: b.cx + (Math.random() * 2 - 1) * b.sw * 1.2, y: b.sy + (Math.random() * 1.1 - 0.7) * b.sw }
      : { x: W * (0.3 + Math.random() * 0.4), y: H * (0.3 + Math.random() * 0.25) };
    c.x = Math.max(W * 0.12, Math.min(W * 0.88, c.x)); c.y = Math.max(H * 0.15, Math.min(H * 0.75, c.y));
    const gap = Math.min(Infinity, ...others.map((o) => Math.hypot(o.x - c.x, o.y - c.y)));
    if (!best || gap > best.gap) best = { ...c, gap };
    if (gap > r * 3) break;
  }
  p.pad = { x: best.x, y: best.y, r, born: performance.now(), touchSince: 0 };
  sfx.pad();
}

function onPunch(p, peak) {
  const now = performance.now();
  lastPeak = peak; lastPeakAt = now; lastPeakColor = p.color;
  if (!playing || !p.pad) { say(`P${p.n} punch ${(peak / 9.81).toFixed(1)} g`); sfx.hit(peak, 0); return; }
  const pad = p.pad;
  const onPad = wristHist.some((w) => now - w.t < HIT_WINDOW_MS && Math.hypot(w.x - pad.x, w.y - pad.y) < pad.r * REACH);
  if (onPad) {
    p.combo++; p.bestCombo = Math.max(p.bestCombo, p.combo);
    const mult = 1 + Math.floor(p.combo / 3) * 0.5;
    const pts = Math.round(peak * 4 * mult);
    p.score += pts; p.hits++; p.best = Math.max(p.best, peak);
    effects.push({ x: pad.x, y: pad.y, t: now, text: `+${pts}`, sub: `${(peak / 9.81).toFixed(1)} g`, color: p.color });
    const n = 18 + Math.round(peak);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * (6 + peak / 3) * DPR();
      shards.push({ x: pad.x, y: pad.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, t: now, s: (6 + Math.random() * 12) * DPR(), r: Math.random() * 6, color: p.color });
    }
    shake = { until: now + 120 + peak * 6, amp: Math.min(28, 4 + peak * 0.6) * DPR() };
    sfx.hit(peak, p.combo);
    if (p.combo >= 2) banner = { p, until: now + 1500 };
    if (p.pid !== 'kbd') send({ type: 'scored', to: p.pid, pts, score: p.score, combo: p.combo, g: +(peak / 9.81).toFixed(1) });
    renderRoster();
    newPad(p);
  } else {
    if (p.combo >= 3) say(`P${p.n} combo broken (${p.combo})`); else say(`P${p.n} missed`);
    p.combo = 0; missFlash = { t: now, color: p.color }; sfx.miss();
    if (p.pid !== 'kbd') send({ type: 'missed', to: p.pid, score: p.score });
  }
}

function bigText(text, x, y, size, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${size * DPR()}px system-ui`;
  ctx.lineWidth = size * 0.12 * DPR(); ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}

function endRound() {
  playing = false;
  const list = active().sort((a, b) => b.score - a.score);
  for (const p of list) p.pad = null;
  list.forEach((p, i) => { if (p.pid !== 'kbd') send({ type: 'round', state: 'end', to: p.pid, rank: i + 1, of: list.length, score: p.score, hits: p.hits, best: +(p.best / 9.81).toFixed(1) }); });
  sfx.fanfare();
  $('center').style.display = 'flex';
  if (list.length > 1) {
    $('center').querySelector('h1').textContent = `P${list[0].n} wins!`;
    $('loadState').innerHTML = list.map((p, i) =>
      `<span style="color:${p.color};font-weight:800">${i + 1}. Player ${p.n}</span>: ${p.score} points, ${p.hits} pads, hardest ${(p.best / 9.81).toFixed(1)} g`).join('<br>');
  } else if (list.length === 1) {
    const p = list[0];
    $('center').querySelector('h1').textContent = `Score ${p.score}`;
    $('loadState').textContent = `${p.hits} pads broken · best combo ${p.bestCombo} · hardest punch ${(p.best / 9.81).toFixed(1)} g (${Math.round(p.best)} m/s²)`;
  } else {
    $('center').querySelector('h1').textContent = 'Time!';
    $('loadState').textContent = 'No phones joined. Scan the QR code to play.';
  }
  $('start').textContent = 'Play again';
}

let lastVideoTime = -1, fists = [], bodiesNow = []; // bodiesNow: {cx, sy, sw} per person
function loop() {
  const d = DPR();
  const W = (canvas.width = canvas.clientWidth * d);
  const H = (canvas.height = canvas.clientHeight * d);
  const now = performance.now();

  // Screen shake on hits.
  ctx.save();
  if (now < shake.until) ctx.translate((Math.random() * 2 - 1) * shake.amp, (Math.random() * 2 - 1) * shake.amp);

  // Draw mirrored video, cropped to fill.
  const vw = video.videoWidth, vh = video.videoHeight;
  const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
  ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1);
  ctx.drawImage(video, ox, oy, dw, dh);
  ctx.restore();
  ctx.fillStyle = '#0005'; ctx.fillRect(0, 0, W, H);

  // Pose: wrists 15 and 16 of every body.
  if (landmarker && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    fists = [];
    try {
      bodiesNow = [];
      for (const lm of landmarker.detectForVideo(video, now).landmarks || []) {
        const ls = lm[11], rs = lm[12];
        const lx = W - (ox + ls.x * dw), rx = W - (ox + rs.x * dw);
        bodiesNow.push({ cx: (lx + rx) / 2, sy: oy + ((ls.y + rs.y) / 2) * dh, sw: Math.max(40, Math.hypot(lx - rx, (ls.y - rs.y) * dh)) });
        for (const i of [15, 16, 19, 20]) { // wrists and index knuckles
          const p = lm[i];
          if (p.visibility != null && p.visibility < 0.3) continue;
          fists.push({ t: now, x: W - (ox + p.x * dw), y: oy + p.y * dh, k: i > 16 });
        }
      }
    } catch (e) {}
    bodiesNow.sort((a, b) => a.cx - b.cx);
    wristHist.push(...fists);
  }
  wristHist = wristHist.filter((w) => now - w.t < 1000);

  // Countdown 3-2-1-GO.
  if (countdownUntil) {
    const left = Math.ceil((countdownUntil - now) / 1000);
    if (left !== lastBeep) { lastBeep = left; sfx.beep(left <= 0); }
    if (left > 0) {
      const k = 1 - ((countdownUntil - now) % 1000) / 1000;
      bigText(String(left), W / 2, H / 2, 220 * (1.3 - 0.3 * k), '#ffcc33', 1 - k * 0.6);
    } else {
      countdownUntil = 0; playing = true; endAt = now + ROUND_S * 1000; lastTick = -1;
      send({ type: 'round', state: 'go', seconds: ROUND_S });
      effects.push({ x: W / 2, y: H / 2, t: now, text: 'GO!', big: true });
      for (const p of active()) newPad(p);
    }
  }

  // Pads, one per player, in the player's color with their number.
  if (playing) {
    for (const p of active()) {
      const pad = p.pad; if (!pad) continue;
      const touching = fists.some((w) => Math.hypot(w.x - pad.x, w.y - pad.y) < pad.r * REACH);
      if (touching && !pad.touchSince) pad.touchSince = now;
      if (!touching) pad.touchSince = 0;
      if (pad.touchSince && now - pad.touchSince > 900) { say(`P${p.n}: touching is not punching, hit it!`, 700); pad.touchSince = now; }
      const grow = Math.max(0.05, Math.min(1, (now - pad.born) / 150));
      const pulse = (1 + 0.05 * Math.sin(now / 120 + p.n)) * grow;
      ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.r * pulse, 0, Math.PI * 2);
      ctx.fillStyle = p.color; ctx.globalAlpha = touching ? 1 : 0.85; ctx.fill(); ctx.globalAlpha = 1;
      ctx.lineWidth = (touching ? 12 : 8) * d; ctx.strokeStyle = '#fff'; ctx.stroke();
      bigText(`P${p.n}`, pad.x, pad.y, 40 * grow, '#fff');
    }
  }

  // Fists.
  for (const w of fists.filter((f) => !f.k)) {
    ctx.beginPath(); ctx.arc(w.x, w.y, 24 * d, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 5 * d; ctx.strokeStyle = '#111'; ctx.stroke();
  }

  // Shattered pad pieces.
  shards = shards.filter((p) => now - p.t < 900);
  for (const p of shards) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.5 * d; p.r += 0.2;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = 1 - (now - p.t) / 900;
    ctx.fillStyle = p.color; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
    ctx.restore();
  }

  // Hit bursts and popups.
  effects = effects.filter((e) => now - e.t < (e.big ? 600 : 900));
  for (const e of effects) {
    if (e.big) { const k = (now - e.t) / 600; bigText(e.text, e.x, e.y, 200 * (1 + k * 0.4), '#3c6', 1 - k); continue; }
    const k = (now - e.t) / 900;
    ctx.beginPath(); ctx.arc(e.x, e.y, padRadius() * (1 + k * 2), 0, Math.PI * 2);
    ctx.strokeStyle = e.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = 14 * d * (1 - k); ctx.stroke(); ctx.globalAlpha = 1;
    bigText(e.text, e.x, e.y - 60 * d * (1 + k), 72, '#fff', 1 - k * k);
    if (e.sub) bigText(e.sub, e.x, e.y + 10 * d - 60 * d * k, 40, e.color, 1 - k * k);
  }

  // Combo banner for whoever is on a streak.
  if (playing && banner && now < banner.until && banner.p.combo >= 2) {
    const mult = 1 + Math.floor(banner.p.combo / 3) * 0.5;
    bigText(`P${banner.p.n}  ${banner.p.combo} COMBO${mult > 1 ? `  ×${mult}` : ''}`, W / 2, 130 * d, 56, banner.p.color);
  }

  // Power gauges on the left, one per player: live phone motion, last punch marked.
  const list = active();
  const gh = H * 0.5, gy = H * 0.3, gw = 26 * d;
  list.forEach((p, i) => {
    const gx = 20 * d + i * (gw + 10 * d);
    ctx.fillStyle = '#000a'; ctx.fillRect(gx, gy, gw, gh);
    const lv = Math.min(1, p.level / 40);
    ctx.fillStyle = p.color; ctx.fillRect(gx, gy + gh * (1 - lv), gw, gh * lv);
  });
  if (list.length && now - lastPeakAt < 2500) {
    const py = gy + gh * (1 - Math.min(1, lastPeak / 40)), gx = 20 * d, x1 = gx + list.length * (gw + 10 * d);
    ctx.fillStyle = '#fff'; ctx.fillRect(gx - 6 * d, py - 3 * d, x1 - gx + 2 * d, 6 * d);
    ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `800 ${26 * d}px system-ui`;
    ctx.fillStyle = lastPeakColor; ctx.lineWidth = 4 * d; ctx.strokeStyle = '#000';
    ctx.strokeText(`${(lastPeak / 9.81).toFixed(1)} g`, x1 + 8 * d, py); ctx.fillText(`${(lastPeak / 9.81).toFixed(1)} g`, x1 + 8 * d, py);
    ctx.restore();
  }
  if (list.length) {
    ctx.save(); ctx.textAlign = 'left'; ctx.font = `700 ${16 * d}px system-ui`; ctx.fillStyle = '#fff';
    ctx.fillText('POWER', 20 * d, gy + gh + 24 * d); ctx.restore();
  }

  ctx.restore(); // end shake

  // Flash in the missing player's color.
  if (now - missFlash.t < 250) {
    ctx.globalAlpha = 0.35 * (1 - (now - missFlash.t) / 250); ctx.fillStyle = missFlash.color; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }

  // Timer.
  if (playing) {
    const left = Math.max(0, Math.ceil((endAt - now) / 1000));
    $('time').textContent = left;
    $('time').style.color = left <= 5 ? '#ff5a36' : '';
    if (left <= 5 && left > 0 && left !== lastTick) { lastTick = left; sfx.tick(); }
    if (left === 0) endRound();
  }
  requestAnimationFrame(loop);
}

init();
