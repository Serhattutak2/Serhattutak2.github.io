/* Uzaklaşan oyuncu: üst üste 2 kez süresini doldurursa yerine bot oynar; geri gelip bir hamle yapınca kendisi devam eder. */
(function(){
  var PH = ['claim', 'place', 'play', 'bid', 'trump', 'choose', 'move'];
  window.AhbapAFK = {
    // oyuncu kendisi bir şey yaptıysa ve bot yerine oynuyorsa geri al
    back: function(state, pid, action, asId){
      if (asId || !state || !state.players || !action || action.type === 'timeout' || action.type === 'qTimeout') return state;
      for (var i = 0; i < state.players.length; i++){ var p = state.players[i]; if (p.id === pid && p.afk){ var s = JSON.parse(JSON.stringify(state)); s.players[i].bot = false; delete s.players[i].afk; if (s.afk) delete s.afk[pid]; return s; } }
      return state;
    },
    after: function(prev, next, action, asId){
      try {
        if (!action) return next;
        if (action.type !== 'timeout'){ if (!asId && next.afk){ next.afk = Object.assign({}, next.afk); } return next; }
        var t = prev.turn; if (t == null || !prev.players[t] || prev.players[t].bot || prev.deadline || PH.indexOf(prev.phase) === -1) return next;
        var id = prev.players[t].id, np = next.players[t]; if (!np || np.id !== id) return next;
        next.afk = Object.assign({}, next.afk || {}); next.afk[id] = (next.afk[id] || 0) + 1;
        if (next.afk[id] >= 2 && !np.bot){ np.bot = true; np.afk = true; np.level = np.level || 'orta'; if (next.log) next.log.push({ t: Date.now(), m: '💤 ' + np.name + ' masada yok gibi, dönene kadar yerine bot oynuyor.' }); }
      } catch(e){}
      return next;
    }
  };
})();
