/* Satranç botu ayrı iş parçacığında düşünür: ekran asla donmaz. */
self.window = self;
importScripts('../common/gamebase.js?v=1', 'engine.js?v=1', 'bot.js?v=2');
self.onmessage = function (e) { var r = null; try { r = self.SatrancBot.decide(e.data.st, e.data.i); } catch (x) {} self.postMessage({ id: e.data.id, a: r }); };
