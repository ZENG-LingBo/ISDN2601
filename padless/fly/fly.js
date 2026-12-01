// Padless Flying: camera pose only. Arms spread = wings, tilt = turn, arm height = climb/dive.
(function () {
  const P = window.Padless, sfx = P.sfx;
  const $ = (id) => document.getElementById(id);
  const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');
  const ROUND_S = 45;
  let landmarker = null, track = null;
  let playing = false, endAt = 0, score = 0, streak = 0, bestStreak = 0, lastTick = -1;
  const cd = P.countdown();
  // Plane position in 0..1 screen space, smoothed.
  const plane = { x: 0.5, y: 0.5, bank: 0, wings: false };
  let rings = [], clouds = [], effects = [], nextRing = 0, groundOff = 0;

  function say(t, ms = 900) { $('msg').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => ($('msg').textContent = ''), ms); }

  async function init() {
    try { await P.startCamera(video); } catch (e) { $('loadState').textContent = 'Camera blocked: ' + e.message; return; }
    try { landmarker = await P.loadPose(1); } catch (e) { $('loadState').textContent = 'Body tracking failed to load (needs internet): ' + e.message; return; }
    track = P.poseTracker(landmarker, video);
    $('loadState').textContent = 'Ready. Stand back so the camera sees your arms and shoulders.';
    $('start').disabled = false;
    for (let i = 0; i < 8; i++) clouds.push({ x: Math.random() * 2 - 1, y: Math.random() * 0.6 - 0.5, z: Math.random() });
    requestAnimationFrame(loop);
  }

  $('start').addEventListener('click', () => {
    P.audioOn();
    score = 0; streak = 0; bestStreak = 0; rings = []; effects = [];
    $('center').style.display = 'none';
    cd.start(performance.now());
  });

  // Reads the wings from a body. Returns null if the arms aren't visible.
  function readWings(lm, map) {
    const ls = map(lm[11]), rs = map(lm[12]), lw = map(lm[15]), rw = map(lm[16]);
    if (Math.min(ls.v, rs.v, lw.v, rw.v) < 0.3) return null;
    const sw = Math.hypot(ls.x - rs.x, ls.y - rs.y) || 1;
    const [L, R] = lw.x < rw.x ? [lw, rw] : [rw, lw];
    const span = (R.x - L.x) / sw;               // arms spread: about 3+ shoulder widths
    const tilt = Math.atan2(R.y - L.y, R.x - L.x); // right wing low = positive = turn right
    const shoulderY = (ls.y + rs.y) / 2, wristY = (lw.y + rw.y) / 2;
    const lift = (shoulderY - wristY) / sw;      // arms above shoulders = positive = climb
    return { span, tilt, lift, pts: [ls, rs, lw, rw] };
  }

  function project(x, y, z, W, H) {
    // z: 1 far (horizon) .. 0 at the player. Perspective scale.
    const s = 1 / (0.15 + z * 3);
    return { x: W / 2 + x * W * 0.5 * s * 0.6, y: H * 0.45 + y * H * 0.5 * s * 0.6, s };
  }

  function loop() {
    const d = P.DPR();
    const W = (canvas.width = canvas.clientWidth * d), H = (canvas.height = canvas.clientHeight * d);
    const now = performance.now();
    const dt = Math.min(50, now - (loop.last || now)) / 1000; loop.last = now;

    // Sky and ground.
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.45);
    sky.addColorStop(0, '#2a6fdb'); sky.addColorStop(1, '#9fd3ff');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H * 0.45);
    ctx.fillStyle = '#3f8f3a'; ctx.fillRect(0, H * 0.45, W, H * 0.55);
    groundOff = (groundOff + dt * (playing ? 0.9 : 0.3)) % 1;
    ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 3 * d;
    for (let i = 0; i < 12; i++) {
      const z = 1 - ((i / 12 + groundOff) % 1);
      const y = H * 0.45 + (H * 0.55) * (1 / (0.15 + z * 3)) * 0.15;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Clouds drift toward you.
    for (const c of clouds) {
      c.z -= dt * 0.12; if (c.z < 0.02) { c.z = 1; c.x = Math.random() * 2 - 1; c.y = Math.random() * 0.5 - 0.6; }
      const p = project(c.x, c.y, c.z, W, H);
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.8, (1 - c.z) * 1.5)})`;
      for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(p.x + (k - 1) * 40 * p.s * d, p.y, 34 * p.s * d, 0, Math.PI * 2); ctx.fill(); }
    }

    // Pose -> wings.
    const bodies = track ? track(now) : [];
    let wings = null, map = null;
    {
      // Camera picture-in-picture in the corner, with the arms drawn on it.
      const pw = W * 0.24, ph = pw * 9 / 16, px = W - pw - 16 * d, py = H - ph - 16 * d;
      ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
      ctx.translate(px, py);
      map = P.drawVideo(ctx, video, pw, ph, 0.1);
      wings = bodies[0] ? readWings(bodies[0], map) : null;
      if (wings) {
        const [ls, rs, lw, rw] = wings.pts;
        ctx.strokeStyle = wings.span > 2.2 ? '#3cf' : '#ff5a36'; ctx.lineWidth = 5 * d; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(lw.x, lw.y); ctx.lineTo(ls.x, ls.y); ctx.lineTo(rs.x, rs.y); ctx.lineTo(rw.x, rw.y); ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * d; ctx.strokeRect(px, py, pw, ph);
    }

    // Steer.
    plane.wings = !!(wings && wings.span > 2.2);
    if (wings) {
      const tilt = Math.max(-0.7, Math.min(0.7, wings.tilt));
      const t2 = Math.abs(tilt) < 0.08 ? 0 : tilt; // small dead zone: level arms fly straight
      plane.bank += (t2 - plane.bank) * Math.min(1, dt * 6);
      if (playing || cd.active) {
        plane.x += plane.bank * dt * 1.0;
        // Arm height sets altitude, gently: a dead zone around shoulder height, and a narrow range
        // that matches where the rings are, so small arm moves are enough.
        const lift = Math.abs(wings.lift) < 0.2 ? 0 : wings.lift - Math.sign(wings.lift) * 0.2;
        const targetY = 0.475 - Math.max(-1, Math.min(1, lift * 1.4)) * 0.25;
        plane.y += (targetY - plane.y) * Math.min(1, dt * 1.8);
      }
    }
    if (playing && !plane.wings) plane.y += dt * 0.1; // folded wings: you sink
    plane.x = Math.max(0.08, Math.min(0.92, plane.x)); plane.y = Math.max(0.2, Math.min(0.75, plane.y));

    // Rings.
    if (playing && now > nextRing) {
      const hard = 1 - Math.max(0, (endAt - now) / (ROUND_S * 1000));
      rings.push({ x: (Math.random() * 0.7 - 0.35), y: (Math.random() * 0.45 - 0.2), z: 1, gold: Math.random() < 0.2 });
      nextRing = now + 2600 - hard * 800;
    }
    const speed = playing ? 0.28 + 0.12 * (1 - Math.max(0, (endAt - now) / (ROUND_S * 1000))) : 0.3;
    rings.sort((a, b) => b.z - a.z);
    const planeSX = plane.x * W, planeSY = plane.y * H;
    for (const r of rings) {
      r.z -= dt * speed;
      const p = project(r.x, r.y, r.z, W, H);
      const R = 42 * p.s * d;
      if (r.z <= 0.05 && !r.done) {
        r.done = true;
        if (Math.hypot(p.x - planeSX, p.y - planeSY) < R * 1.5) {
          streak++; bestStreak = Math.max(bestStreak, streak);
          const pts = r.gold ? 3 : 1; score += pts;
          effects.push({ x: p.x, y: p.y, t: now, text: r.gold ? '+3 GOLD' : '+1' });
          sfx.good(streak); say(streak >= 3 ? `${streak} in a row!` : 'Through!', 700);
        } else { streak = 0; sfx.whoosh(); }
      }
      if (r.z > 0.02) {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, R, R, 0, 0, Math.PI * 2);
        ctx.lineWidth = Math.max(3, 16 * p.s) * d * 0.5; ctx.strokeStyle = r.gold ? '#ffcc33' : '#ff5a36'; ctx.stroke();
      }
    }
    rings = rings.filter((r) => r.z > 0.02);
    // Guide: a dashed circle where the next ring will pass, so you know where to steer.
    const next = rings.filter((r) => !r.done).sort((a, b) => a.z - b.z)[0];
    if (playing && next && next.z < 0.8) {
      const g = project(next.x, next.y, 0.05, W, H);
      ctx.save(); ctx.setLineDash([12 * d, 10 * d]); ctx.lineWidth = 4 * d; ctx.strokeStyle = next.gold ? '#ffcc33aa' : '#ffffffaa';
      ctx.beginPath(); ctx.arc(g.x, g.y, 42 * g.s * d * 0.6, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }

    // The plane.
    ctx.save(); ctx.translate(planeSX, planeSY); ctx.rotate(plane.bank);
    const s = 60 * d;
    ctx.fillStyle = plane.wings ? '#fff' : '#ccc';
    ctx.beginPath(); ctx.moveTo(-s * 1.6, s * 0.1); ctx.lineTo(0, -s * 0.25); ctx.lineTo(s * 1.6, s * 0.1); ctx.lineTo(0, s * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5a36'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.25, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if ((playing || cd.active) && !plane.wings) P.bigText(ctx, 'Spread your arms!', W / 2, H * 0.2, 54, '#ff5a36', 0.6 + 0.4 * Math.sin(now / 150));

    // Popups.
    effects = effects.filter((e) => now - e.t < 800);
    for (const e of effects) { const k = (now - e.t) / 800; P.bigText(ctx, e.text, e.x, e.y - 80 * d * k, 64, '#fff', 1 - k * k); }

    // Countdown, timer, end.
    if (cd.step(ctx, now, W, H)) { playing = true; endAt = now + ROUND_S * 1000; nextRing = now + 300; lastTick = -1; say('Fly!'); }
    if (playing && streak >= 2) P.bigText(ctx, `${streak} IN A ROW`, W / 2, 110 * d, 48, '#ffcc33');
    $('score').textContent = score;
    if (playing) {
      const left = Math.max(0, Math.ceil((endAt - now) / 1000));
      $('time').textContent = left; $('time').style.color = left <= 5 ? '#ff5a36' : '';
      if (left <= 5 && left > 0 && left !== lastTick) { lastTick = left; sfx.tick(); }
      if (left === 0) {
        playing = false; rings = []; sfx.fanfare();
        $('center').style.display = 'flex';
        $('center').querySelector('h1').textContent = `${score} rings`;
        $('loadState').textContent = `Best streak: ${bestStreak} rings in a row.`;
        $('start').textContent = 'Fly again';
      }
    }
    requestAnimationFrame(loop);
  }

  init();
})();
