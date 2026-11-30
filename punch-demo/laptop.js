// Punch Pads, laptop side: camera pose (where the fist is) + phone motion (how hard it hit).
const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const ROUND_S = 45;
const HIT_WINDOW_MS = 450; // a punch counts if a wrist was on the pad in the last 450 ms
const PAD_R = 0.075;       // pad radius, as a fraction of the screen width

const $ = (id) => document.getElementById(id);
const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
let landmarker = null;
let wristHist = [];       // {t, x, y} in screen pixels (already mirrored)
let pad = null;           // {x, y, r, born, touchSince}
let score = 0, hits = 0, best = 0, playing = false, endAt = 0;
let effects = [];         // burst animations
let level = 0, lastPhoneMsg = 0;

function say(text, ms = 900) {
  $('msg').textContent = text;
  clearTimeout(say.t);
  say.t = setTimeout(() => ($('msg').textContent = ''), ms);
}

// ---------- phone link ----------
window.PunchLink.host((m) => {
  lastPhoneMsg = performance.now();
  if (m.type === 'level') level = m.v;
  if (m.type === 'punch') onPunch(m.peak);
}, (code) => {
  if (!code) return; // USB mode: no pairing needed
  const url = new URL('phone.html#' + code, location.href).href;
  $('room').style.display = 'flex';
  $('roomCode').textContent = code;
  $('qr').innerHTML = '';
  new QRCode($('qr'), { text: url, width: 160, height: 160 });
});
setInterval(() => { // phone status, independent of the camera loop
  const connected = performance.now() - lastPhoneMsg < 1500;
  $('dot').className = connected ? 'on' : '';
  $('phoneState').textContent = connected ? 'Phone connected: punch power' : 'Phone not connected';
  $('meterFill').style.width = Math.min(100, (level / 40) * 100) + '%';
}, 100);
document.addEventListener('keydown', (e) => { if (e.key === 'p') onPunch(25); }); // test without a phone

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
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1 });
    try { landmarker = await vision.PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { landmarker = await vision.PoseLandmarker.createFromOptions(files, opts('CPU')); }
  } catch (e) {
    $('loadState').textContent = 'Body tracking failed to load (needs internet): ' + e.message;
    return;
  }
  $('loadState').textContent = 'Ready. Stand back so the camera sees you from the waist up.';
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
let combo = 0, bestCombo = 0, shake = { until: 0, amp: 0 }, missFlash = 0, lastPeak = 0, lastPeakAt = 0;
let shards = [];

$('start').addEventListener('click', () => {
  audioOn();
  score = 0; hits = 0; best = 0; combo = 0; bestCombo = 0; pad = null; effects = []; shards = [];
  countdownUntil = performance.now() + 3000; lastBeep = -1;
  $('center').style.display = 'none';
});

function newPad() {
  const W = canvas.width, H = canvas.height, r = PAD_R * W;
  // Upper-middle area, where a punch at shoulder height lands.
  pad = { x: W * (0.2 + Math.random() * 0.6), y: H * (0.2 + Math.random() * 0.4), r, born: performance.now(), touchSince: 0 };
  sfx.pad();
}

function onPunch(peak) {
  const now = performance.now();
  lastPeak = peak; lastPeakAt = now;
  if (!playing || !pad) { say(`Punch ${Math.round(peak)} m/s²`); sfx.hit(peak, 0); return; }
  const onPad = wristHist.some((w) => now - w.t < HIT_WINDOW_MS && Math.hypot(w.x - pad.x, w.y - pad.y) < pad.r * 1.25);
  if (onPad) {
    combo++; bestCombo = Math.max(bestCombo, combo);
    const mult = 1 + Math.floor(combo / 3) * 0.5;
    const pts = Math.round(peak * 4 * mult);
    score += pts; hits++; best = Math.max(best, peak);
    effects.push({ x: pad.x, y: pad.y, t: now, text: `+${pts}`, sub: `${(peak / 9.81).toFixed(1)} g` });
    const W = canvas.width, n = 18 + Math.round(peak);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * (6 + peak / 3) * devicePixelRatio;
      shards.push({ x: pad.x, y: pad.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, t: now, s: (6 + Math.random() * 12) * devicePixelRatio, r: Math.random() * 6 });
    }
    shake = { until: now + 120 + peak * 6, amp: Math.min(28, 4 + peak * 0.6) * devicePixelRatio };
    sfx.hit(peak, combo);
    say(peak > 30 ? 'HUGE!' : peak > 20 ? 'Nice hit!' : 'Hit', 700);
    newPad();
  } else {
    if (combo >= 3) say(`Combo broken (${combo})`); else say('Missed the pad');
    combo = 0; missFlash = now; sfx.miss();
  }
}

function bigText(text, x, y, size, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${size * devicePixelRatio}px system-ui`;
  ctx.lineWidth = size * 0.12 * devicePixelRatio; ctx.strokeStyle = '#000'; ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.restore();
}

let lastVideoTime = -1;
function loop() {
  const W = (canvas.width = canvas.clientWidth * devicePixelRatio);
  const H = (canvas.height = canvas.clientHeight * devicePixelRatio);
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

  // Pose: wrists 15 and 16.
  let wrists = [];
  if (landmarker && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const res = landmarker.detectForVideo(video, now);
    const lm = res.landmarks && res.landmarks[0];
    if (lm) {
      for (const i of [15, 16]) {
        const p = lm[i];
        if (p.visibility != null && p.visibility < 0.4) continue;
        const x = W - (ox + p.x * dw), y = oy + p.y * dh; // mirror
        wrists.push({ t: now, x, y });
      }
      loop.lastWrists = wrists;
    } else loop.lastWrists = [];
  }
  wrists = loop.lastWrists || [];
  wristHist.push(...wrists.filter((w) => w.t === now));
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
      effects.push({ x: W / 2, y: H / 2, t: now, text: 'GO!', big: true });
      newPad();
    }
  }

  // Pad.
  if (playing && pad) {
    const touching = wrists.some((w) => Math.hypot(w.x - pad.x, w.y - pad.y) < pad.r * 1.25);
    if (touching && !pad.touchSince) pad.touchSince = now;
    if (!touching) pad.touchSince = 0;
    if (pad.touchSince && now - pad.touchSince > 700) { say('Touching is not punching: hit it!', 700); pad.touchSince = now; }
    const grow = Math.max(0.05, Math.min(1, (now - pad.born) / 150));
    const pulse = (1 + 0.05 * Math.sin(now / 120)) * grow;
    ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.r * pulse, 0, Math.PI * 2);
    ctx.fillStyle = touching ? '#ffcc33dd' : '#ff5a36dd'; ctx.fill();
    ctx.lineWidth = 8 * devicePixelRatio; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.r * pulse * 0.55, 0, Math.PI * 2);
    ctx.lineWidth = 4 * devicePixelRatio; ctx.stroke();
  }

  // Fists.
  for (const w of wrists) {
    ctx.beginPath(); ctx.arc(w.x, w.y, 26 * devicePixelRatio, 0, Math.PI * 2);
    ctx.fillStyle = '#3cf'; ctx.fill(); ctx.lineWidth = 5 * devicePixelRatio; ctx.strokeStyle = '#fff'; ctx.stroke();
  }

  // Shattered pad pieces.
  shards = shards.filter((p) => now - p.t < 900);
  for (const p of shards) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.5 * devicePixelRatio; p.r += 0.2;
    const a = 1 - (now - p.t) / 900;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = a;
    ctx.fillStyle = '#ff5a36'; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
    ctx.restore();
  }

  // Hit bursts and popups.
  effects = effects.filter((e) => now - e.t < (e.big ? 600 : 900));
  for (const e of effects) {
    if (e.big) { const k = (now - e.t) / 600; bigText(e.text, e.x, e.y, 200 * (1 + k * 0.4), '#3c6', 1 - k); continue; }
    const k = (now - e.t) / 900;
    ctx.beginPath(); ctx.arc(e.x, e.y, PAD_R * W * (1 + k * 2), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,204,51,${1 - k})`; ctx.lineWidth = 14 * devicePixelRatio * (1 - k); ctx.stroke();
    bigText(e.text, e.x, e.y - 60 * devicePixelRatio * (1 + k), 72, '#fff', 1 - k * k);
    if (e.sub) bigText(e.sub, e.x, e.y + 10 * devicePixelRatio - 60 * devicePixelRatio * k, 40, '#ffcc33', 1 - k * k);
  }

  // Combo.
  if (playing && combo >= 2) {
    const mult = 1 + Math.floor(combo / 3) * 0.5;
    bigText(`${combo} COMBO${mult > 1 ? `  ×${mult}` : ''}`, W / 2, 130 * devicePixelRatio, 56, combo >= 6 ? '#ff5a36' : '#ffcc33');
  }

  // Power gauge on the left: live phone motion, with the last punch marked.
  const gx = 24 * devicePixelRatio, gh = H * 0.5, gy = H * 0.3, gw = 34 * devicePixelRatio;
  ctx.fillStyle = '#000a'; ctx.fillRect(gx, gy, gw, gh);
  const lv = Math.min(1, level / 40);
  ctx.fillStyle = lv > 0.6 ? '#ff5a36' : '#ffcc33'; ctx.fillRect(gx, gy + gh * (1 - lv), gw, gh * lv);
  if (now - lastPeakAt < 2500) {
    const py = gy + gh * (1 - Math.min(1, lastPeak / 40));
    ctx.fillStyle = '#fff'; ctx.fillRect(gx - 6 * devicePixelRatio, py - 3 * devicePixelRatio, gw + 12 * devicePixelRatio, 6 * devicePixelRatio);
    ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = `800 ${26 * devicePixelRatio}px system-ui`;
    ctx.fillStyle = '#fff'; ctx.fillText(`${(lastPeak / 9.81).toFixed(1)} g`, gx + gw + 14 * devicePixelRatio, py);
    ctx.restore();
  }
  ctx.save(); ctx.textAlign = 'center'; ctx.font = `700 ${16 * devicePixelRatio}px system-ui`; ctx.fillStyle = '#fff';
  ctx.fillText('POWER', gx + gw / 2, gy + gh + 22 * devicePixelRatio); ctx.restore();

  ctx.restore(); // end shake

  // Red flash on a miss.
  if (now - missFlash < 250) { ctx.fillStyle = `rgba(255,40,40,${0.35 * (1 - (now - missFlash) / 250)})`; ctx.fillRect(0, 0, W, H); }

  // HUD.
  $('score').textContent = score;
  if (playing) {
    const left = Math.max(0, Math.ceil((endAt - now) / 1000));
    $('time').textContent = left;
    $('time').style.color = left <= 5 ? '#ff5a36' : '';
    if (left <= 5 && left > 0 && left !== lastTick) { lastTick = left; sfx.tick(); }
    if (left === 0) {
      playing = false; pad = null; combo = 0;
      sfx.fanfare();
      $('center').style.display = 'flex';
      $('center').querySelector('h1').textContent = `Score ${score}`;
      $('loadState').textContent = `${hits} pads broken · best combo ${bestCombo} · hardest punch ${(best / 9.81).toFixed(1)} g (${Math.round(best)} m/s²)`;
      $('start').textContent = 'Play again';
    }
  }
  requestAnimationFrame(loop);
}

init();
