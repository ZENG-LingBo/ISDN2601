// Phone <-> laptop link for Punch Pads.
// Local USB mode (node server.js on port 8090): phone POSTs to the server, laptop listens with SSE.
// Online mode (any other address, e.g. isdn1001.lbzeng.com/imu/): a direct WebRTC link through
// PeerJS's free public broker. The laptop owns a 4-digit room code; the phone joins it.
window.PunchLink = (function () {
  const LOCAL = location.port === '8090';
  const PREFIX = 'isdn1001-punchpads-';

  function loadPeer() {
    return new Promise((ok, fail) => {
      if (window.Peer) return ok();
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.onload = ok; s.onerror = () => fail(new Error('could not load PeerJS'));
      document.head.appendChild(s);
    });
  }

  // Laptop side. onMsg(obj) for each phone message; onRoom(code) once the room is ready.
  async function host(onMsg, onRoom) {
    if (LOCAL) {
      const es = new EventSource('/events');
      es.onmessage = (ev) => onMsg(JSON.parse(ev.data));
      onRoom(null);
      return;
    }
    await loadPeer();
    const tryOpen = () => {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      const peer = new Peer(PREFIX + code);
      peer.on('open', () => onRoom(code));
      peer.on('connection', (conn) => conn.on('data', (d) => onMsg(d)));
      peer.on('error', (e) => {
        if (e.type === 'unavailable-id') { peer.destroy(); tryOpen(); }
        else console.error('PeerJS', e);
      });
      peer.on('disconnected', () => peer.reconnect());
    };
    tryOpen();
  }

  // Phone side. Returns send(obj). onState(text) reports the connection.
  async function join(code, onState) {
    if (LOCAL) {
      onState('Connected over USB');
      return (obj) => fetch('/phone', { method: 'POST', body: JSON.stringify(obj), keepalive: true })
        .catch(() => onState('Cannot reach the laptop. Is the server running and adb reverse set?'));
    }
    await loadPeer();
    return new Promise((ok) => {
      const peer = new Peer();
      let conn = null;
      const connect = () => {
        conn = peer.connect(PREFIX + code);
        conn.on('open', () => onState('Connected to laptop ' + code));
        conn.on('close', () => { onState('Lost the laptop, retrying…'); setTimeout(connect, 1000); });
      };
      peer.on('open', () => { connect(); ok((obj) => { if (conn && conn.open) conn.send(obj); }); });
      peer.on('error', (e) => onState(e.type === 'peer-unavailable' ? 'No laptop with code ' + code + '. Check the code.' : 'Link error: ' + e.type));
    });
  }

  return { LOCAL, host, join };
})();
