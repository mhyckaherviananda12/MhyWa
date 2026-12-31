// Ukuran tampilan. Dijalankan sebelum halaman digambar, jadi tidak ada kedipan dari besar ke kecil.
// Tiap ukuran berisi perbesaran paling besar dan lebar minimal halaman, supaya layar sempit ikut mengecil.
(function () {
  'use strict';
  var SIZES = { kecil: [.75, 480], normal: [.83, 440], besar: [.95, 390] };
  var now = 'normal';
  try { if (SIZES[localStorage.getItem('ukuran')]) now = localStorage.getItem('ukuran'); } catch (e) { /* memakai bawaan */ }
  function apply() {
    var wide = Math.min(screen.width, window.outerWidth || screen.width), s = Math.min(SIZES[now][0], wide / SIZES[now][1]).toFixed(3);
    var text = 'width=device-width, initial-scale=' + s + ', minimum-scale=' + s + ', maximum-scale=' + s + ', viewport-fit=cover, user-scalable=no';
    var meta = document.querySelector('meta[name=viewport]');
    if (meta.content !== text) meta.content = text;
  }
  apply();
  window.addEventListener('resize', apply);
  window.Ukuran = {
    get: function () { return now; },
    set: function (name) {
      now = name;
      try { localStorage.setItem('ukuran', name); } catch (e) { /* cuma berlaku sampai ditutup */ }
      apply();
    }
  };
})();
