// Phone <-> laptop link for Punch Pads.
// Local USB mode (node server.js on port 8090): phone POSTs to the server, laptop listens with SSE.
// Online mode (isdn1001.lbzeng.com/imu/): both pages open a WebSocket to the site's Worker
// (/imu/ws?room=CODE), which relays phone messages to the laptop through a Durable Object.
// Plain HTTPS WebSockets work on any network, unlike peer-to-peer WebRTC.
window.PunchLink = (function () {
  const LOCAL = location.port === '8090';

  // Opens a socket that reconnects by itself. onState(true/false) on connect / disconnect.
  function socket(room, role, onMsg, onState) {
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/imu/ws?room=' + room + '&role=' + role;
    let ws = null;
    const open = () => {
      ws = new WebSocket(url);
      ws.onopen = () => onState(true);
      ws.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch (err) {} };
      ws.onclose = () => { onState(false); setTimeout(open, 1000); };
    };
    open();
    // Keep idle connections from timing out.
    setInterval(() => { if (ws && ws.readyState === 1 && role === 'phone') ws.send('{"type":"ping"}'); }, 20000);
    return (obj) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  }

  // Laptop side. onMsg(obj) for each phone message; onRoom(code) once the room is ready.
  function host(onMsg, onRoom) {
    if (LOCAL) {
      const es = new EventSource('/events');
      es.onmessage = (ev) => onMsg(JSON.parse(ev.data));
      onRoom(null);
      return;
    }
    let code = null;
    try { code = sessionStorage.getItem('punchRoom'); } catch (e) {}
    if (!/^\d{4}$/.test(code || '')) code = String(1000 + Math.floor(Math.random() * 9000));
    try { sessionStorage.setItem('punchRoom', code); } catch (e) {}
    socket(code, 'host', onMsg, () => {});
    onRoom(code);
  }

  // Phone side. Returns send(obj). onState(text) reports the connection.
  async function join(code, onState) {
    if (LOCAL) {
      onState('Connected over USB');
      return (obj) => fetch('/phone', { method: 'POST', body: JSON.stringify(obj), keepalive: true })
        .catch(() => onState('Cannot reach the laptop. Is the server running and adb reverse set?'));
    }
    return socket(code, 'phone',
      (m) => { if (m.type === 'hosts') onState(m.n ? 'Connected to laptop ' + code : 'No laptop is showing code ' + code + ' yet'); },
      (up) => onState(up ? 'Joining ' + code + '…' : 'Reconnecting…'));
  }

  return { LOCAL, host, join };
})();
