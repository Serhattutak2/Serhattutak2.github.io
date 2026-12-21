/* VAMPİR KÖYLÜ — bot kararları (kurucunun tarayıcısında çalışır) */
(function (root) {
  var E = root.VampirEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function rnd(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a.length ? a[rnd(a.length)] : null; }
  function others(st, i) { return E.alive(st).filter(function (k) { return k !== i; }); }
  function knownVamps(st, i) { return E.seenOf(st, i).filter(function (x) { return x[1] && st.players[x[0]].alive; }).map(function (x) { return x[0]; }); }
  function knownSafe(st, i) { return E.seenOf(st, i).filter(function (x) { return !x[1]; }).map(function (x) { return x[0]; }); }
  function decide(st, i) {
    var p = st.players[i]; if (!p || !p.alive) return null;
    var role = E.roleOf(st, i);
    if (st.phase === 'night' && st.night) {
      if (role === 'vampir' && st.night.v[i] == null) {
        var mates = Object.keys(st.night.v).map(function (k) { return st.night.v[k]; });
        if (mates.length && Math.random() < .85) return { type: 'vkill', t: mates[0] };
        var c = others(st, i).filter(function (k) { return !E.isVamp(st, k); });
        var humans = c.filter(function (k) { return !st.players[k].bot; });
        return { type: 'vkill', t: pick(humans.length && Math.random() < .6 ? humans : c) };
      }
      if (role === 'doktor' && st.night.doc == null) {
        var opts = E.alive(st).filter(function (k) { return k !== st.lastDoc; });
        var t = opts.indexOf(i) !== -1 && Math.random() < .35 ? i : pick(opts);
        return t == null ? null : { type: 'protect', t: t };
      }
      if (role === 'gozcu' && st.night.see == null) {
        var seen = E.seenOf(st, i).map(function (x) { return x[0]; });
        var o2 = others(st, i).filter(function (k) { return seen.indexOf(k) === -1; });
        var t2 = pick(o2.length ? o2 : others(st, i));
        return t2 == null ? null : { type: 'see', t: t2 };
      }
      return null;
    }
    if (st.phase === 'vote' && st.votes && st.votes[i] == null) {
      var al = others(st, i), pl = E.plurality(st.votes);
      if (role === 'gozcu') { var kv = knownVamps(st, i); if (kv.length) return { type: 'vote', t: kv[0] }; var safe = knownSafe(st, i); al = al.filter(function (k) { return safe.indexOf(k) === -1; }); }
      if (role === 'vampir') {
        var nv = al.filter(function (k) { return !E.isVamp(st, k); });
        var lead = pl.top.filter(function (k) { return !E.isVamp(st, k); });
        return { type: 'vote', t: lead.length && Math.random() < .7 ? lead[0] : pick(nv) };
      }
      if (Math.random() < .12) return { type: 'vote', t: -1 };
      var lead2 = pl.top.filter(function (k) { return k !== i; });
      if (lead2.length && Math.random() < .55) return { type: 'vote', t: lead2[0] };
      var t3 = pick(al); return { type: 'vote', t: t3 == null ? -1 : t3 };
    }
    return null;
  }
  // Gündüz botların sohbete yazacağı bir cümle (yoksa null)
  function talk(st, i) {
    var p = st.players[i]; if (!p || !p.alive) return null;
    var role = E.roleOf(st, i), al = others(st, i), n = function (k) { return st.players[k].name; };
    if (role === 'gozcu') { var kv = knownVamps(st, i); if (kv.length && Math.random() < .7) return 'Ben gözcüyüm! ' + n(kv[0]) + ' bir vampir, ona oy verin! 🔮'; }
    var lines = ['Bence {x} çok sessiz, şüpheli 🤔', '{x} dün gece neredeydin? 👀', 'Ben köylüyüm, yemin ederim 🙏', '{x} bana hiç güven vermiyor', 'Acele etmeyelim, iyi düşünelim', '{x} vampir olabilir bence 🧛', 'Ben {x}\'e oy vereceğim'];
    if (role === 'vampir') { al = al.filter(function (k) { return !E.isVamp(st, k); }); }
    var x = pick(al); if (x == null) return null;
    return pick(lines).replace('{x}', n(x));
  }
  var api = { decide: decide, talk: talk };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.VampirBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
