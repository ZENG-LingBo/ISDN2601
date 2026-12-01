// Phone <-> laptop link for Padless Boxing. Two-way: phones send motion, the laptop sends each
// phone its player color and score. Every phone has an id (pid) so several can play at once.
// Local USB mode (node server.js on port 8090): phones POST to the server, the laptop listens with
// SSE, and the laptop's replies come back to phones over a second SSE stream.
// Online mode: both pages open a WebSocket to the site's Worker (/imu/ws?room=CODE), which relays
// through a Durable Object. Plain HTTPS WebSockets work on any network.
window.PunchLink = (function () {
  const LOCAL = location.port === '8090';

  function myPid() {
    let pid = null;
    try { pid = sessionStorage.getItem('punchPid'); } catch (e) {}
    if (!/^[a-z0-9]{6,12}$/.test(pid || '')) pid = Math.random().toString(36).slice(2, 10).padEnd(8, '0');
    try { sessionStorage.setItem('punchPid', pid); } catch (e) {}
    return pid;
  }

  // Opens a socket that reconnects by itself. onState(true/false) on connect / disconnect.
  function socket(room, role, pid, onMsg, onState) {
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host +
      '/imu/ws?room=' + room + '&role=' + role + (pid ? '&pid=' + pid : '');
    let ws = null;
    const open = () => {
      ws = new WebSocket(url);
      ws.onopen = () => onState(true);
      ws.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch (err) {} };
      ws.onclose = () => { onState(false); setTimeout(open, 1000); };
    };
    open();
    // Keep idle connections from timing out.
    setInterval(() => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'ping', pid })); }, 20000);
    return (obj) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  }

  // Laptop side. onMsg(obj) for each phone message (each has a pid); onRoom(code) once ready.
  // Returns send(obj) to reach the phones; put `to: pid` in obj to address one phone.
  function host(onMsg, onRoom) {
    if (LOCAL) {
      const es = new EventSource('/events');
      es.onmessage = (ev) => onMsg(JSON.parse(ev.data));
      onRoom(null);
      return (obj) => fetch('/host', { method: 'POST', body: JSON.stringify(obj) }).catch(() => {});
    }
    let code = null;
    try { code = sessionStorage.getItem('punchRoom'); } catch (e) {}
    if (!/^\d{4}$/.test(code || '')) code = String(1000 + Math.floor(Math.random() * 9000));
    try { sessionStorage.setItem('punchRoom', code); } catch (e) {}
    const send = socket(code, 'host', null, onMsg, () => {});
    onRoom(code);
    return send;
  }

  // Phone side. Returns send(obj); every message carries this phone's pid.
  // onState(text) reports the connection; onMsg(obj) gets laptop messages meant for this phone.
  async function join(code, onState, onMsg = () => {}) {
    const pid = myPid();
    const mine = (m) => { if (!m.to || m.to === pid) onMsg(m); };
    if (LOCAL) {
      onState('Connected over USB');
      const es = new EventSource('/phone-events');
      es.onmessage = (ev) => { try { mine(JSON.parse(ev.data)); } catch (e) {} };
      return (obj) => fetch('/phone', { method: 'POST', body: JSON.stringify({ ...obj, pid }), keepalive: true })
        .catch(() => onState('Cannot reach the laptop. Is the server running and adb reverse set?'));
    }
    const send = socket(code, 'phone', pid,
      (m) => {
        if (m.type === 'hosts') onState(m.n ? 'Connected to laptop ' + code : 'No laptop is showing code ' + code + ' yet');
        else mine(m);
      },
      (up) => onState(up ? 'Joining ' + code + '…' : 'Reconnecting…'));
    return (obj) => send({ ...obj, pid });
  }

  return { LOCAL, host, join };
})();
