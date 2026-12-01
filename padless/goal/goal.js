// Padless Goalkeeper: camera pose only. Balls fly from a striker toward the goal; your hands save them.
(function () {
  const P = window.Padless, sfx = P.sfx;
  const $ = (id) => document.getElementById(id);
  const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
  const SHOTS = 10;
  const HANDS = [15, 16, 19, 20]; // wrists and index knuckles
  let landmarker = null, track = null;
  let playing = false, saves = 0, shotNo = 0, streak = 0;
  let ball = null, nextShotAt = 0, handHist = [], effects = [], shake = 0, netFlash = 0;
  const cd = P.countdown();

  function say(t, ms = 900) { $('msg').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => ($('msg').textContent = ''), ms); }

  async function init() {
    try { await P.startCamera(video); } catch (e) { $('loadState').textContent = 'Camera blocked: ' + e.message; return; }
    try { landmarker = await P.loadPose(1); } catch (e) { $('loadState').textContent = 'Body tracking failed to load (needs internet): ' + e.message; return; }
    track = P.poseTracker(landmarker, video);
    $('loadState').textContent = 'Ready. Stand back so the camera sees you from head to knees.';
    $('start').disabled = false;
    requestAnimationFrame(loop);
  }

  $('start').addEventListener('click', () => {
    P.audioOn();
    saves = 0; shotNo = 0; streak = 0; ball = null; effects = [];
    $('center').style.display = 'none';
    cd.start(performance.now());
  });

  function shoot(now, W, H) {
    shotNo++;
    const speed = 1500 - (shotNo - 1) * 80;                 // 1.5 s down to about 0.8 s
    ball = {
      t0: now, dur: Math.max(750, speed),
      fx: W * 0.5, fy: H * 0.38,                             // the striker's spot, far away
      tx: W * (0.14 + Math.random() * 0.72),                 // where it crosses the goal line
      ty: H * (0.2 + Math.random() * 0.6),
      curve: (Math.random() * 2 - 1) * W * 0.12,
    };
    sfx.thump(0.4);
  }

  function loop() {
    const d = P.DPR();
    const W = (canvas.width = canvas.clientWidth * d), H = (canvas.height = canvas.clientHeight * d);
    const now = performance.now();

    ctx.save();
    if (now < shake) ctx.translate((Math.random() * 2 - 1) * 14 * d, (Math.random() * 2 - 1) * 14 * d);
    const map = P.drawVideo(ctx, video, W, H, 0.3);

    // Goal frame: posts near the screen edges.
    const gx0 = W * 0.06, gx1 = W * 0.94, gy0 = H * 0.1, gy1 = H * 0.96;
    ctx.strokeStyle = now - netFlash < 400 ? '#ff5a36' : '#fff'; ctx.lineWidth = 14 * d; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(gx0, gy1); ctx.lineTo(gx0, gy0); ctx.lineTo(gx1, gy0); ctx.lineTo(gx1, gy1); ctx.stroke();
    ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 2 * d;
    for (let x = gx0; x < gx1; x += 40 * d) { ctx.beginPath(); ctx.moveTo(x, gy0); ctx.lineTo(x, gy1); ctx.stroke(); }
    for (let y = gy0; y < gy1; y += 40 * d) { ctx.beginPath(); ctx.moveTo(gx0, y); ctx.lineTo(gx1, y); ctx.stroke(); }

    // Hands.
    const bodies = track ? track(now) : [];
    const hands = [];
    if (bodies[0]) for (const i of HANDS) { const p = map(bodies[0][i]); if (p.v > 0.3) hands.push(p); }
    for (const h of hands) handHist.push({ t: now, x: h.x, y: h.y });
    handHist = handHist.filter((h) => now - h.t < 200);
    ctx.fillStyle = '#3cf';
    if (bodies[0]) for (const i of [15, 16]) {
      const p = map(bodies[0][i]); if (p.v < 0.3) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, 34 * d, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 5 * d; ctx.strokeStyle = '#fff'; ctx.stroke();
    }

    // Ball in flight.
    if (ball) {
      const k = Math.min(1, (now - ball.t0) / ball.dur), e = k * k; // speeds up as it comes
      const x = ball.fx + (ball.tx - ball.fx) * e + ball.curve * Math.sin(Math.PI * k);
      const y = ball.fy + (ball.ty - ball.fy) * e - H * 0.12 * Math.sin(Math.PI * k);
      const r = (10 + 60 * e) * d;
      // Shadow marker grows on the goal line late in flight, to help read depth.
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.lineWidth = 3 * d; ctx.strokeStyle = '#111'; ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(now / 80); ctx.fillStyle = '#111';
      for (let i = 0; i < 5; i++) { ctx.rotate((Math.PI * 2) / 5); ctx.beginPath(); ctx.arc(r * 0.55, 0, r * 0.22, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      // Save if a hand touches the ball in the last part of its flight.
      if (k > 0.7) {
        const hit = handHist.some((h) => Math.hypot(h.x - x, h.y - y) < r + 40 * d);
        if (hit) {
          saves++; streak++; ball = null; nextShotAt = now + 1300;
          effects.push({ x, y, t: now, text: streak >= 3 ? `SAVE! ×${streak}` : 'SAVE!', color: '#3c6' });
          sfx.thump(0.9); sfx.crowd(); shake = now + 200;
        }
      }
      if (ball && k >= 1) {
        streak = 0; ball = null; nextShotAt = now + 1300; netFlash = now;
        effects.push({ x, y, t: now, text: 'GOAL', color: '#ff5a36' });
        sfx.bad();
      }
    }
    ctx.restore();

    // Popups.
    effects = effects.filter((e) => now - e.t < 1000);
    for (const e of effects) { const k = (now - e.t) / 1000; P.bigText(ctx, e.text, e.x, e.y - 90 * d * k, 96, e.color, 1 - k * k); }

    // Flow.
    if (cd.step(ctx, now, W, H)) { playing = true; nextShotAt = now + 400; }
    if (playing && !ball && now > nextShotAt) {
      if (shotNo >= SHOTS) {
        playing = false; sfx.fanfare();
        $('center').style.display = 'flex';
        $('center').querySelector('h1').textContent = `${saves} / ${SHOTS} saved`;
        $('loadState').textContent = saves >= 8 ? 'World-class keeper!' : saves >= 5 ? 'Solid in goal.' : 'The strikers win this time.';
        $('start').textContent = 'Play again';
      } else {
        shoot(now, W, H);
        say(shotNo === SHOTS ? 'Last shot!' : `Shot ${shotNo}`, 700);
      }
    }
    $('score').textContent = saves; $('shot').textContent = shotNo;
    requestAnimationFrame(loop);
  }

  init();
})();
