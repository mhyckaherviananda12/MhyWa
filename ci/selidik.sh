#!/bin/bash
# Penyelidikan sementara, mencari bagian tampilan yang membuat emulatornya mati.
OUT=test-out; mkdir -p $OUT; RES=$OUT/hasil.txt; : > $RES
PKG=app.mhywa; EMU=""
A() { timeout 25 adb "$@"; }
catat() { echo "$(date +%T) $1" | tee -a $RES; }
hidup() { kill -0 $EMU 2>/dev/null; }
nyalakan() {
  emulator -avd tab -no-window -gpu $1 -no-snapshot -wipe-data -noaudio -no-boot-anim -camera-back none -camera-front none > $OUT/emulator-$2.log 2>&1 &
  EMU=$!
  timeout 200 adb wait-for-device
  for i in $(seq 1 60); do [ "$(A shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 3; done
  for s in window_animation_scale transition_animation_scale animator_duration_scale; do A shell settings put global $s 0; done
  A shell pm disable-user --user 0 com.google.android.gms >/dev/null; A shell pm disable-user --user 0 com.android.vending >/dev/null
  sleep 15; A shell input keyevent 82
  timeout 90 adb install -r app/build/outputs/apk/debug/app-debug.apk >/dev/null
  A shell am start -n $PKG/.MainActivity >/dev/null; sleep 10
  sambung; js "localStorage.setItem('kaca','0'); localStorage.setItem('animasi','0'); 'ok'" >/dev/null
  sleep 2; A shell am force-stop $PKG
  A push ci/chat.sql ci/contoh/foto.png /data/local/tmp/ >/dev/null 2>&1
  A shell "cat /data/local/tmp/chat.sql | run-as $PKG sqlite3 files/engine/chat.db"
  A shell "cat /data/local/tmp/foto.png | run-as $PKG sh -c 'mkdir -p files/engine/foto files/engine/media; cat > files/engine/foto/00112233445566778899aabbccddeeff.jpg'"
  A shell "cat /data/local/tmp/foto.png | run-as $PKG sh -c 'cat > files/engine/media/fedcba9876543210fedcba9876543210.png'"
  A shell "echo '<map><boolean name=\"paired\" value=\"true\" /><boolean name=\"enabled\" value=\"false\" /></map>' | run-as $PKG sh -c 'cat > shared_prefs/mhywa.xml'"
  buka
}
buka() { A shell am start -n $PKG/.MainActivity >/dev/null; sleep 8; sambung; }
sambung() {
  for i in $(seq 1 12); do
    P=$(A shell pidof $PKG | tr -d '\r'); [ -n "$P" ] && { adb forward --remove-all; adb forward tcp:9222 localabstract:webview_devtools_remote_$P >/dev/null; curl -s -m 4 http://127.0.0.1:9222/json | grep -q appassets && return 0; }
    sleep 1
  done
}
js() { timeout 25 node ci/cdp.js "$1"; }
langkah() { # nama, js, tunggu
  hidup || return 1
  local r; r=$(js "$2" 2>&1 | head -c 120); sleep ${3:-4}
  timeout 15 adb exec-out screencap -p > "$OUT/$V-$1.png"
  sleep 1
  if hidup; then catat "$V  $1 aman ($r)"; else catat "$V  $1 MATI ($r)"; return 1; fi
}
jalan() {
  langkah daftar "$1; 'ok'" && langkah ruang "document.querySelector('#chatList .wa-row[data-id=\"12036@g.us\"]').click(); 'ok'" && langkah status "window.onAndroidBack(); document.querySelector('[data-tab=status]').click(); 'ok'" &&
  langkah anda "document.querySelector('[data-tab=set]').click(); 'ok'" && langkah pilihan "document.querySelector('[data-tab=all]').click(); document.querySelector('#chatMore').click(); 'ok'" && langkah tutup "window.onAndroidBack(); 'ok'"
}
siap() { hidup && return 0; sleep 3; nyalakan ${1:-swiftshader_indirect} $V; hidup || catat "$V  emulatornya tidak menyala"; }
SEMUA="document.querySelector('#tabChat').classList.remove('solid');"
PENUH="$SEMUA (function(){ var NS='http://www.w3.org/2000/svg', d=document.createElementNS(NS,'svg'); d.style.position='absolute'; d.setAttribute('width',0); d.setAttribute('height',0); document.body.appendChild(d); function n(t,k,s){var e=document.createElementNS(NS,k); Object.keys(s).forEach(function(q){e.setAttribute(q,s[q])}); t.appendChild(e); return e;} var i=0; window.__pasang=function(){ document.querySelectorAll('.glass').forEach(function(g){ var w=g.offsetWidth,h=g.offsetHeight; if(!w||!h||g.__ok===w+'x'+h) return; g.__ok=w+'x'+h; var r=Math.min(parseFloat(getComputedStyle(g).borderTopLeftRadius)||0,w/2,h/2), rim=Math.min(20,h*.42), c=document.createElement('canvas'), x=c.getContext('2d'); c.width=w; c.height=h; var m=x.createImageData(w,h), b=m.data; for(var py=0;py<h;py++)for(var px=0;px<w;px++){var cx=px+.5-w/2,cy=py+.5-h/2,qx=Math.abs(cx)-(w/2-r),qy=Math.abs(cy)-(h/2-r),ox=Math.max(qx,0),oy=Math.max(qy,0),l=Math.hypot(ox,oy),p=r-l-Math.min(Math.max(qx,qy),0),nx=0,ny=0,t=Math.min(1,Math.max(0,p/rim)),e=1-Math.sqrt(1-(1-t)*(1-t)); if(l>0){nx=ox/l;ny=oy/l}else if(qx>qy)nx=1;else ny=1; var k=(py*w+px)*4; b[k]=128-127*e*nx*Math.sign(cx); b[k+1]=128-127*e*ny*Math.sign(cy); b[k+2]=128; b[k+3]=255;} x.putImageData(m,0,0); var id='uji'+(++i), f=n(d,'filter',{id:id,x:0,y:0,width:w,height:h,filterUnits:'userSpaceOnUse',primitiveUnits:'userSpaceOnUse','color-interpolation-filters':'sRGB'}); n(f,'feGaussianBlur',{'in':'SourceGraphic',stdDeviation:2.6,result:'halus'}); n(f,'feImage',{href:c.toDataURL(),x:0,y:0,width:w,height:h,preserveAspectRatio:'none',result:'arah'}); n(f,'feDisplacementMap',{'in':'halus',in2:'arah',scale:Math.min(76,h*1.5),xChannelSelector:'R',yChannelSelector:'G',result:'bias'}); n(f,'feColorMatrix',{'in':'bias',type:'saturate',values:1.3}); g.style.backdropFilter='url(#'+id+')'; }); }; window.__pasang(); setInterval(window.__pasang,60); })()"

V=1_tanpa_kaca; siap; jalan "1"
V=2_buram; siap; jalan "$SEMUA 1"
V=3_lensa_penuh; siap; jalan "$PENUH"
V=4_lensa_setengah; siap; hidup && { A shell am force-stop $PKG; buka; }; jalan "ChatView.glass(true)"
V=5_dari_awal; siap; hidup && { A shell am force-stop $PKG; buka; }; jalan "1"
V=6_swangle; hidup && { kill $EMU; sleep 6; }; siap swangle_indirect; jalan "ChatView.glass(true)"
kill $EMU 2>/dev/null
catat SELESAI
exit 0
