/* Sesli oda: tarayıcılar arası doğrudan (WebRTC) sesli sohbet. Sinyalleşme oyunun canlı kanalı üzerinden yapılır. */
(function (root) {
  'use strict';
  var ICE = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
    { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }
  ];
  var ch = null, me = null, getName = function () { return ''; };
  var local = null, joined = false, muted = false;
  var peers = {};      // id -> { pc, audio, name, level }
  var roster = {};     // id -> { name, muted, seen }
  var listeners = [];
  var actx = null, meters = {};

  function send(msg) { if (ch) { msg.from = me; ch.send({ type: 'broadcast', event: 'voice', payload: msg }); } }
  function changed() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  function makePeer(id, name) {
    if (peers[id]) return peers[id];
    var pc = new RTCPeerConnection({ iceServers: ICE });
    var audio = document.createElement('audio'); audio.autoplay = true; audio.playsInline = true; audio.style.display = 'none';
    document.body.appendChild(audio);
    var p = peers[id] = { pc: pc, audio: audio, name: name || '', state: 'bağlanıyor' };
    if (local) local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    pc.onicecandidate = function (e) { if (e.candidate) send({ t: 'ice', to: id, c: e.candidate }); };
    pc.ontrack = function (e) {
      audio.srcObject = e.streams[0];
      var pr = audio.play(); if (pr && pr.catch) pr.catch(function () {});
      meter(id, e.streams[0]);
    };
    pc.onconnectionstatechange = function () {
      p.state = { connected: 'bağlı', connecting: 'bağlanıyor', failed: 'bağlanamadı', disconnected: 'koptu', closed: 'kapandı' }[pc.connectionState] || pc.connectionState;
      if (pc.connectionState === 'failed') { try { pc.restartIce(); } catch (e) {} }
      changed();
    };
    changed();
    return p;
  }
  function dropPeer(id) {
    var p = peers[id]; if (!p) return;
    try { p.pc.close(); } catch (e) {}
    p.audio.srcObject = null; p.audio.remove();
    delete peers[id]; delete meters[id];
    changed();
  }

  function meter(id, stream) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var src = actx.createMediaStreamSource(stream), an = actx.createAnalyser();
      an.fftSize = 256; src.connect(an);
      meters[id] = { an: an, buf: new Uint8Array(an.frequencyBinCount), level: 0 };
    } catch (e) {}
  }
  setInterval(function () {
    var any = false;
    Object.keys(meters).forEach(function (id) {
      var m = meters[id]; m.an.getByteTimeDomainData(m.buf);
      var s = 0; for (var i = 0; i < m.buf.length; i++) { var v = (m.buf[i] - 128) / 128; s += v * v; }
      var lv = Math.sqrt(s / m.buf.length) > 0.04;
      if (lv !== m.level) { m.level = lv; any = true; }
    });
    if (any) changed();
    // görünmeyen üyeleri temizle
    var now = Date.now();
    Object.keys(roster).forEach(function (id) { if (now - roster[id].seen > 16000) { delete roster[id]; if (peers[id]) dropPeer(id); any = true; } });
  }, 250);
  setInterval(function () { if (joined) send({ t: 'here', name: getName(), muted: muted }); }, 5000);

  async function onMsg(m) {
    if (!m || m.from === me || (m.to && m.to !== me)) return;
    if (m.t === 'hello' || m.t === 'here') {
      roster[m.from] = { name: String(m.name || '').slice(0, 20), muted: !!m.muted, seen: Date.now() };
      // odada olan taraf yeni geleni arar (ilk 'hello' ya da henüz bağlantı yoksa)
      if (joined && (m.t === 'hello' || (!peers[m.from] && me < m.from))) {
        if (m.t === 'hello' && peers[m.from]) dropPeer(m.from);
        var p = makePeer(m.from, m.name);
        var off = await p.pc.createOffer();
        await p.pc.setLocalDescription(off);
        send({ t: 'offer', to: m.from, sdp: p.pc.localDescription, name: getName() });
      }
      changed();
      return;
    }
    if (!joined) return;
    if (m.t === 'offer') {
      if (peers[m.from]) dropPeer(m.from);
      var p2 = makePeer(m.from, m.name);
      roster[m.from] = roster[m.from] || { name: m.name, muted: false, seen: Date.now() };
      await p2.pc.setRemoteDescription(m.sdp);
      var ans = await p2.pc.createAnswer();
      await p2.pc.setLocalDescription(ans);
      send({ t: 'answer', to: m.from, sdp: p2.pc.localDescription });
    } else if (m.t === 'answer') {
      var p3 = peers[m.from]; if (p3 && p3.pc.signalingState === 'have-local-offer') await p3.pc.setRemoteDescription(m.sdp);
    } else if (m.t === 'ice') {
      var p4 = peers[m.from]; if (p4) { try { await p4.pc.addIceCandidate(m.c); } catch (e) {} }
    } else if (m.t === 'bye') {
      delete roster[m.from]; dropPeer(m.from);
    }
  }

  async function join() {
    if (joined) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Bu tarayıcı mikrofonu desteklemiyor');
    local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    joined = true; muted = false;
    meter(me, local);
    send({ t: 'hello', name: getName(), muted: false });
    changed();
    return true;
  }
  function leave() {
    if (!joined) return;
    send({ t: 'bye' });
    Object.keys(peers).forEach(dropPeer);
    if (local) local.getTracks().forEach(function (t) { t.stop(); });
    local = null; joined = false; delete meters[me];
    changed();
  }
  function toggleMute() {
    if (!local) return;
    muted = !muted;
    local.getAudioTracks().forEach(function (t) { t.enabled = !muted; });
    send({ t: 'here', name: getName(), muted: muted });
    changed();
  }

  // ---------- Arayüz ----------
  var css = '.vpanel{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:48;padding:16px}' +
    '.vpanel .vin{background:var(--panel);border:1px solid var(--line);border-radius:16px;max-width:380px;width:100%;padding:18px;color:var(--text)}' +
    '.vpanel h3{margin:0 0 6px;font-size:18px}.vpanel p{margin:0 0 12px;color:var(--muted);font-size:13px;line-height:1.45}' +
    '.vrow{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:var(--panel2);margin-bottom:6px;font-size:14px}' +
    '.vrow .vn{flex:1}.vrow .vs{font-size:12px;color:var(--muted)}' +
    '.vdot{width:12px;height:12px;border-radius:50%;background:#5a6a63;flex:none;transition:box-shadow .15s,background .15s}' +
    '.vdot.on{background:#5fd08b;box-shadow:0 0 0 4px rgba(95,208,139,.35)}' +
    '.vbtns{display:flex;gap:8px;margin-top:12px}.vbtns button{flex:1}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var panel = null;
  function open() {
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'vpanel';
      panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
      document.body.appendChild(panel);
    }
    panel.style.display = 'flex'; render();
  }
  function close() { if (panel) panel.style.display = 'none'; }
  function E(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function render() {
    if (!panel || panel.style.display === 'none') return;
    panel.innerHTML = '';
    var box = E('div', { class: 'vin' }, [ E('h3', { text: '🎙 Sesli oda' }) ]);
    box.appendChild(E('p', { text: joined ? 'Odadasın. Konuşan kişinin yanındaki nokta yeşil yanar.' : 'Bu oyundaki herkesle tarayıcıdan konuşabilirsin. Katılınca mikrofon izni istenir. Kulaklık takarsan yankı olmaz.' }));
    if (joined) box.appendChild(row(me, getName() + ' (sen)', muted ? 'mikrofon kapalı' : 'konuşabilirsin', meters[me] && meters[me].level && !muted));
    var ids = Object.keys(roster);
    ids.forEach(function (id) {
      var r = roster[id], p = peers[id];
      var stt = r.muted ? 'mikrofon kapalı' : '';
      if (joined) stt = (p ? p.state : 'bağlanıyor') + (r.muted ? ' · mikrofon kapalı' : '');
      box.appendChild(row(id, r.name, stt, meters[id] && meters[id].level));
    });
    if (!joined && !ids.length) box.appendChild(E('p', { text: 'Şu an sesli odada kimse yok. İlk sen katıl!' }));
    var b = E('div', { class: 'vbtns' });
    if (!joined) b.appendChild(E('button', { class: 'primary', text: '🎙 Sesli odaya katıl', onclick: function () {
      join().then(render).catch(function (e) { alert('Mikrofon açılamadı: ' + (e && e.message || e) + '\nTarayıcı ayarlarından bu siteye mikrofon izni ver.'); });
    } }));
    else {
      b.appendChild(E('button', { text: muted ? '🔇 Mikrofonu aç' : '🎤 Sustur', onclick: toggleMute }));
      b.appendChild(E('button', { class: 'danger', text: 'Ayrıl', onclick: leave }));
    }
    b.appendChild(E('button', { text: 'Kapat', onclick: close }));
    box.appendChild(b);
    panel.appendChild(box);
  }
  function row(id, name, sub, speaking) {
    return E('div', { class: 'vrow' }, [ E('span', { class: 'vdot' + (speaking ? ' on' : '') }), E('span', { class: 'vn', text: name }), E('span', { class: 'vs', text: sub || '' }) ]);
  }
  listeners.push(render);

  root.Voice = {
    setChannel: function (c, myId, nameFn) {
      if (joined && ch && ch !== c) leave();
      ch = c; me = myId; if (nameFn) getName = nameFn;
    },
    onMsg: onMsg, join: join, leave: leave, toggleMute: toggleMute, open: open,
    count: function () { return Object.keys(roster).length + (joined ? 1 : 0); },
    isJoined: function () { return joined; },
    onChange: function (f) { listeners.push(f); }
  };
  window.addEventListener('pagehide', leave);
})(window);
