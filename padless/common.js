// Padless shared helpers for the camera games: camera, body tracking, drawing, sound.
// Plain script; exposes window.Padless.
window.Padless = (function () {
  const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.20';
  const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
  const DPR = () => window.devicePixelRatio || 1;

  async function startCamera(video) {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' }, audio: false });
    video.srcObject = stream;
    await video.play();
  }

  async function loadPose(numPoses = 1) {
    const vision = await import(CDN + '/vision_bundle.mjs');
    const files = await vision.FilesetResolver.forVisionTasks(CDN + '/wasm');
    const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses });
    try { return await vision.PoseLandmarker.createFromOptions(files, opts('GPU')); }
    catch (e) { return await vision.PoseLandmarker.createFromOptions(files, opts('CPU')); }
  }

  // Draws the camera mirrored and cropped to fill. Returns a function that maps a landmark
  // (0..1, camera space) to screen pixels on the mirrored picture.
  function drawVideo(ctx, video, W, H, dim = 0.35) {
    const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
    const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s, ox = (W - dw) / 2, oy = (H - dh) / 2;
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1);
    if (video.readyState >= 2) ctx.drawImage(video, ox, oy, dw, dh);
    ctx.restore();
    if (dim) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H); }
    return (p) => ({ x: W - (ox + p.x * dw), y: oy + p.y * dh, v: p.visibility == null ? 1 : p.visibility });
  }

  // Runs the pose model once per new camera frame; returns the latest list of bodies (landmark arrays).
  function poseTracker(landmarker, video) {
    let lastTime = -1, bodies = [];
    return (now) => {
      if (landmarker && video.readyState >= 2 && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        try { bodies = landmarker.detectForVideo(video, now).landmarks || []; } catch (e) {}
      }
      return bodies;
    };
  }

  function bigText(ctx, text, x, y, size, color, alpha = 1, align = 'center') {
    const d = DPR();
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha); ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.font = `900 ${size * d}px system-ui, sans-serif`;
    ctx.lineWidth = size * 0.12 * d; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
    ctx.restore();
  }

  // ---- sound, synthesized (nothing to download) ----
  let ac = null;
  function audioOn() {
    try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {}
  }
  function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0 } = {}) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, { vol = 0.3, freq = 1200, q = 1, delay = 0 } = {}) {
    if (!ac) return;
    const t = ac.currentTime + delay, len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(ac.destination); src.start(t);
  }
  const sfx = {
    beep(hi) { tone(hi ? 1320 : 660, hi ? 0.35 : 0.15, { type: 'square', vol: 0.15 }); },
    tick() { tone(1000, 0.05, { type: 'square', vol: 0.08 }); },
    good(n = 0) { tone(660 * Math.pow(1.06, Math.min(n, 12)), 0.12, { type: 'triangle', vol: 0.25 }); tone(990 * Math.pow(1.06, Math.min(n, 12)), 0.18, { type: 'triangle', vol: 0.15, delay: 0.06 }); },
    bad() { noise(0.3, { vol: 0.3, freq: 300, q: 0.7 }); tone(200, 0.35, { type: 'sawtooth', vol: 0.12, slide: 0.5 }); },
    thump(p = 0.5) { tone(110 + 40 * p, 0.25, { vol: 0.5 + 0.5 * p, slide: 0.35 }); noise(0.15, { vol: 0.5 * p + 0.2, freq: 1200 }); },
    whoosh() { noise(0.35, { vol: 0.2, freq: 700, q: 0.5 }); },
    crowd() { noise(1.2, { vol: 0.25, freq: 900, q: 0.3 }); noise(1.0, { vol: 0.15, freq: 2400, q: 0.5, delay: 0.1 }); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.6 : 0.16, { type: 'square', vol: 0.15, delay: i * 0.13 })); },
  };

  // 3-2-1-GO countdown helper. Call step(now) each frame; returns true once, when GO happens.
  function countdown(ms = 3000) {
    let until = 0, last = -1;
    return {
      start(now) { until = now + ms; last = -1; },
      get active() { return until > 0; },
      step(ctx, now, W, H) {
        if (!until) return false;
        const left = Math.ceil((until - now) / 1000);
        if (left !== last) { last = left; sfx.beep(left <= 0); }
        if (left > 0) {
          const k = 1 - ((until - now) % 1000) / 1000;
          bigText(ctx, String(left), W / 2, H / 2, 220 * (1.3 - 0.3 * k), '#ffcc33', 1 - k * 0.6);
          return false;
        }
        until = 0;
        return true;
      },
    };
  }

  return { DPR, startCamera, loadPose, drawVideo, poseTracker, bigText, audioOn, tone, noise, sfx, countdown };
})();
