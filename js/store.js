// Tiny browser storage helper. Your draft is kept in IndexedDB (large enough for pictures),
// with localStorage as a fallback. It only ever lives in the browser you edit in.
window.Store = (function () {
  var DB = 'portfolio-admin';
  var S = 'kv';

  function open() {
    return new Promise(function (resolve, reject) {
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(S); };
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }

  function run(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(S, mode);
        var req = fn(tx.objectStore(S));
        tx.oncomplete = function () { db.close(); resolve(req && req.result); };
        tx.onerror = function () { db.close(); reject(tx.error); };
        tx.onabort = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function lsKey(k) { return DB + ':' + k; }

  return {
    get: function (k) {
      return run('readonly', function (s) { return s.get(k); }).catch(function () {
        try { var t = localStorage.getItem(lsKey(k)); return t ? JSON.parse(t) : undefined; } catch (e) { return undefined; }
      });
    },
    set: function (k, v) {
      return run('readwrite', function (s) { return s.put(v, k); }).catch(function (err) {
        try { localStorage.setItem(lsKey(k), JSON.stringify(v)); } catch (e) { throw err; }
      });
    },
    del: function (k) {
      try { localStorage.removeItem(lsKey(k)); } catch (e) {}
      return run('readwrite', function (s) { return s.delete(k); }).catch(function () {});
    }
  };
})();
