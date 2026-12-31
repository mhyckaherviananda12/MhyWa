// Pembungkus jembatan Android. Di peramban biasa (uji lokal) memakai cadangan web, jadi halaman yang sama bisa diuji
// tanpa emulator.
(function (global) {
  var A = global.Android;
  global.Native = {
    toast: function (msg) {
      if (A) return A.toast(String(msg));
      var t = document.createElement('div');
      t.className = 'toast';
      t.textContent = msg;
      document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 2000);
    },
    copy: function (text) { if (A) A.copyText(String(text)); else if (navigator.clipboard) navigator.clipboard.writeText(String(text)); },
    openUrl: function (url) { if (A) A.openUrl(url); else global.open(url, '_blank'); },
    vibrate: function (ms) { if (A) A.vibrate(ms || 20); else if (navigator.vibrate) navigator.vibrate(ms || 20); },
    version: function () { return A ? A.version() : 'web'; }
  };
})(window);
