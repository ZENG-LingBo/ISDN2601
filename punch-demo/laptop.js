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

$('start').addEventListener('click', () => {
  score = 0; hits = 0; best = 0;
  playing = true;
  endAt = performance.now() + ROUND_S * 1000;
  $('center').style.display = 'none';
  newPad();
});

function newPad() {
  const W = canvas.width, H = canvas.height, r = PAD_R * W;
  // Upper-middle area, where a punch at shoulder height lands.
  pad = { x: W * (0.2 + Math.random() * 0.6), y: H * (0.2 + Math.random() * 0.4), r, born: performance.now(), touchSince: 0 };
}

function onPunch(peak) {
  if (!playing || !pad) { say(`Punch ${Math.round(peak)}`); return; }
  const now = performance.now();
  const onPad = wristHist.some((w) => now - w.t < HIT_WINDOW_MS && Math.hypot(w.x - pad.x, w.y - pad.y) < pad.r * 1.25);
  if (onPad) {
    const pts = Math.round(peak * 4);
    score += pts; hits++; best = Math.max(best, peak);
    effects.push({ x: pad.x, y: pad.y, t: now, text: `+${pts}` });
    say(peak > 30 ? 'HUGE!' : peak > 20 ? 'Nice hit!' : 'Hit');
    newPad();
  } else {
    say('Punch missed the pad');
  }
}

let lastVideoTime = -1;
function loop() {
  const W = (canvas.width = canvas.clientWidth * devicePixelRatio);
  const H = (canvas.height = canvas.clientHeight * devicePixelRatio);
  const now = performance.now();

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

  // Pad.
  if (playing && pad) {
    const touching = wrists.some((w) => Math.hypot(w.x - pad.x, w.y - pad.y) < pad.r * 1.25);
    if (touching && !pad.touchSince) pad.touchSince = now;
    if (!touching) pad.touchSince = 0;
    if (pad.touchSince && now - pad.touchSince > 700) { say('Touching is not punching: hit it!', 700); pad.touchSince = now; }
    const pulse = 1 + 0.05 * Math.sin(now / 120);
    ctx.beginPath(); ctx.arc(pad.x, pad.y, pad.r * pulse, 0, Math.PI * 2);
    ctx.fillStyle = touching ? '#ffcc33cc' : '#ff5a36cc'; ctx.fill();
    ctx.lineWidth = 6 * devicePixelRatio; ctx.strokeStyle = '#fff'; ctx.stroke();
  }

  // Fists.
  for (const w of wrists) {
    ctx.beginPath(); ctx.arc(w.x, w.y, 22 * devicePixelRatio, 0, Math.PI * 2);
    ctx.fillStyle = '#3cf'; ctx.fill(); ctx.lineWidth = 4 * devicePixelRatio; ctx.strokeStyle = '#fff'; ctx.stroke();
  }

  // Hit bursts.
  effects = effects.filter((e) => now - e.t < 700);
  for (const e of effects) {
    const k = (now - e.t) / 700;
    ctx.beginPath(); ctx.arc(e.x, e.y, PAD_R * W * (1 + k * 1.5), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,204,51,${1 - k})`; ctx.lineWidth = 10 * devicePixelRatio; ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${1 - k})`; ctx.font = `800 ${48 * devicePixelRatio}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText(e.text, e.x, e.y - 40 * devicePixelRatio * (1 + k));
  }

  // HUD.
  $('score').textContent = score;
  if (playing) {
    const left = Math.max(0, Math.ceil((endAt - now) / 1000));
    $('time').textContent = left;
    if (left === 0) {
      playing = false; pad = null;
      $('center').style.display = 'flex';
      $('center').querySelector('h1').textContent = `Score ${score}`;
      $('loadState').textContent = `${hits} pads broken. Hardest punch: ${Math.round(best)} m/s² (${(best / 9.81).toFixed(1)} g).`;
      $('start').textContent = 'Play again';
    }
  }
  requestAnimationFrame(loop);
}

init();
