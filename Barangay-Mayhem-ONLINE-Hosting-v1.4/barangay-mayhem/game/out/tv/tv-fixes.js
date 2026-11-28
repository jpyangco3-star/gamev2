/* Barangay Mayhem - TV fixes v2
   - scales the host/watch screen to the TV's real size (fixes squashed QR + cut-off lobby)
   - energetic story narrator (best natural voice available, lively pacing, no talking over itself)
   - story screen shows one line at a time, in sync with the voice
   Plain ES5 on purpose so older smart-TV browsers can run it. */
(function () {
  'use strict';
  var path = location.pathname || '';
  var BIG_SCREEN = /^\/(host|watch)/.test(path);
  if (BIG_SCREEN) {
    // Smart-TV browsers (Samsung, LG) often use a bigger default text size, which blew up
    // every card. Lock the design size so the layout is identical on every TV.
    var de = document.documentElement;
    de.className += ' bm-big';
    try { de.style.setProperty('font-size', '16px', 'important'); } catch (e) { de.style.fontSize = '16px'; }
    de.style.webkitTextSizeAdjust = '100%'; de.style.textSizeAdjust = '100%';
  }

  /* ---------- 1. Fit the big screen to any TV size ----------
     The host screen is designed for 1920x1080. Many TV browsers (Android TV, some LG/Samsung
     modes) report 1280x720 or 960x540, which squashed the QR code and cut off the lobby.
     We lay the stage out at 1920x1080 and scale it uniformly to fit the TV. */
  var ROOT_SEL = '.fixed.inset-0.overflow-hidden.select-none';
  var lastKey = '';
  function fit() {
    if (!BIG_SCREEN) return;
    var root = document.querySelector(ROOT_SEL);
    if (!root) return;
    var w = window.innerWidth || 1920, h = window.innerHeight || 1080;
    var sc = Math.min(w / 1920, h / 1080);
    var key = w + 'x' + h + (root.getAttribute('data-bm-fit') || '');
    if (key === lastKey && root.getAttribute('data-bm-fit')) return;
    var ox = Math.max(0, (w - 1920 * sc) / 2), oy = Math.max(0, (h - 1080 * sc) / 2);
    var st = root.style;
    st.right = 'auto'; st.bottom = 'auto';
    st.left = ox + 'px'; st.top = oy + 'px';
    st.width = '1920px'; st.height = '1080px';
    st.webkitTransformOrigin = '0 0'; st.transformOrigin = '0 0';
    st.webkitTransform = 'scale(' + sc + ')'; st.transform = 'scale(' + sc + ')';
    root.setAttribute('data-bm-fit', '1');
    document.documentElement.className += /bm-fit/.test(document.documentElement.className) ? '' : ' bm-fit';
    document.documentElement.style.background = '#14213d';
    lastKey = w + 'x' + h + '1';
  }
  // Shrink a centre card (story / lobby) if it is taller or wider than the stage.
  function fitCards() {
    if (!BIG_SCREEN) return;
    var cards = document.querySelectorAll('.bm-story, .bm-lobby');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var h = c.offsetHeight, w = c.offsetWidth;
      if (!h || !w) continue;
      var k = Math.min(1, 860 / h, 1800 / w);
      var cur = parseFloat(c.getAttribute('data-bm-k') || '1');
      if (Math.abs(k - cur) > 0.01) {
        c.style.webkitTransform = 'scale(' + k + ')'; c.style.transform = 'scale(' + k + ')';
        c.setAttribute('data-bm-k', String(k));
      }
    }
  }
  setInterval(fitCards, 300);
  window.addEventListener('resize', function () { lastKey = ''; fit(); });
  document.addEventListener('fullscreenchange', function () { lastKey = ''; setTimeout(fit, 60); });
  setInterval(fit, 400);

  /* ---------- 2. Voice: pick the most natural, lively voice ---------- */
  var synth = window.speechSynthesis;
  var BAD = /espeak|robot|novelty|whisper|bad news|good news|bells|boing|bubbles|cellos|zarvox|trinoids|jester|albert|organ|superstar|hysterical|deranged|wobble|pipe/i;
  function score(v) {
    var n = v.name || '', l = (v.lang || '').replace('_', '-'), s = 0;
    if (/^en-PH/i.test(l)) s += 22;
    else if (/^en-(US|GB|AU|CA|IE|NZ)/i.test(l)) s += 14;
    else if (/^en/i.test(l)) s += 9;
    else if (/^(fil|tl)/i.test(l)) s += 3;
    else s -= 100;
    if (/natural|neural|online|premium|enhanced/i.test(n)) s += 50;
    if (/google/i.test(n)) s += 28;
    if (/aria|jenny|ava|emma|rosa|james|guy|andrew|brian|michelle|samantha|karen|daniel/i.test(n)) s += 6;
    if (BAD.test(n)) s -= 90;
    if (v.localService === false) s += 2;
    return s;
  }
  function pickVoice(list) {
    list = list || (synth ? synth.getVoices() : []);
    var best = null, bs = -1e9;
    for (var i = 0; i < list.length; i++) {
      var sc = score(list[i]);
      if (sc > bs) { bs = sc; best = list[i]; }
    }
    return best;
  }
  window.bmPickVoice = pickVoice;

  /* ---------- text shaping: make it sound like a hyped emcee ---------- */
  var STRIP;
  try { STRIP = new RegExp("[^\\p{L}\\p{N}\\s.,!?'%\\-…]", 'gu'); }
  catch (e) { STRIP = /[^A-Za-z0-9À-ɏ\s.,!?'%\-…]/g; }
  function clean(t) {
    t = String(t || '').replace(STRIP, ' ');
    // ALL CAPS words -> normal words so the voice doesn't spell them out
    t = t.replace(/\b([A-Z][A-Z']{3,})\b/g, function (w) { return w.charAt(0) + w.slice(1).toLowerCase(); });
    return t.replace(/\s+/g, ' ').trim();
  }
  // split "Then... DISASTER strikes." into dramatic beats
  function beats(line) {
    var raw = String(line || '');
    var parts = raw.split(/…|\.\.\./);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = clean(parts[i]);
      if (!p) continue;
      var suspense = i < parts.length - 1;
      // the punchline after a "..." gets an exclamation for extra energy
      if (i > 0 && !suspense) p = p.replace(/\.$/, '!');
      out.push({ text: p + (suspense ? '...' : ''), suspense: suspense });
    }
    return out;
  }
  function makeUtter(b, wasShout) {
    var u = new SpeechSynthesisUtterance(b.text);
    var v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    var excited = /!\s*$/.test(b.text) || wasShout;
    if (b.suspense) { u.rate = 0.98; u.pitch = 1.05; }
    else if (excited) { u.rate = 1.12; u.pitch = 1.25; }
    else { u.rate = 1.08; u.pitch = 1.15; }
    u.volume = 1;
    return u;
  }
  function hasShout(line) { return /\b[A-Z]{4,}\b/.test(String(line)); }

  // short announcer comments (used by the game for live commentary)
  window.bmSpeak = function (text, interrupt) {
    if (!synth) return;
    if (interrupt) synth.cancel(); else if (synth.pending) return;
    var bs = beats(text), shout = hasShout(text);
    try { for (var i = 0; i < bs.length; i++) synth.speak(makeUtter(bs[i], shout)); } catch (e) {}
  };


  /* ---------- 2b. Recorded narration (MP3) - works on smart TVs with no speech engine ----------
     Put files in game/out/voice/ :  prologue.mp3, chapter1.mp3 ... chapter6.mp3,
     ending-legendary-fiesta.mp3, ending-chickenjoy-kingdom.mp3, ... (see VOICE FILES.txt) */
  var player = null, unlocked = false;
  var SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  function getPlayer() {
    if (!player) { try { player = new Audio(); player.preload = 'auto'; } catch (e) { player = null; } }
    return player;
  }
  function unlock() {
    if (unlocked) return;
    var a = getPlayer(); if (!a) return;
    unlocked = true;
    try { if (a.paused && !a.currentTime) { a.src = SILENT; var pr = a.play(); if (pr && pr.catch) pr.catch(function (er) { if (er && er.name === 'NotAllowedError') unlocked = false; }); } } catch (e) { unlocked = false; }
    // also wake up the speech engine inside the user gesture (needed by some browsers)
    try { if (synth) { var u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth.speak(u); } } catch (e) {}
  }
  ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'].forEach(function (ev) {
    window.addEventListener(ev, unlock, true);
  });
  function slug(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function voiceFile(lines) {
    var first = lines[0] || '', m;
    if ((m = /^Chapter\s+(\d+)/i.exec(first))) return 'chapter' + m[1];
    if (/^Sunset/i.test(first)) {
      for (var i = 0; i < lines.length; i++) {
        if ((m = /^The ending:\s*(.+?)!?$/i.exec(lines[i]))) return 'ending-' + slug(m[1]);
      }
      return 'ending';
    }
    if (/^Tomorrow is the annual/i.test(first)) return 'prologue';
    return '';
  }
  // play /voice/<name>.mp3 ; calls onFail() if the file is missing or can't play
  function playFile(name, my, lines, offset, onFail) {
    var a = getPlayer();
    if (!a || !name) return onFail();
    var done = false, exts = ['mp3', 'm4a'], ei = 0;
    function fail() {
      if (done) return;
      if (++ei < exts.length && my === token) { try { a.src = '/voice/' + name + '.' + exts[ei]; var p2 = a.play(); if (p2 && p2.catch) p2.catch(fail); } catch (e) { done = true; onFail(); } return; }
      done = true; onFail();
    }
    a.onerror = fail;
    a.onended = function () { if (!done) { done = true; finish(my); } };
    a.onloadedmetadata = function () {
      if (my !== token) return;
      // spread the on-screen lines across the recording, by length
      var total = 0, i; for (i = 0; i < lines.length; i++) total += lines[i].length + 12;
      var dur = (a.duration && isFinite(a.duration) ? a.duration : 10) * 1000, t = 0;
      for (i = 0; i < lines.length; i++) {
        (function (idx, at) { setTimeout(function () { if (my === token && !done) setLine(Math.max(0, idx - offset)); }, at); })(i, t);
        t += dur * (lines[i].length + 12) / total;
      }
    };
    try {
      a.src = '/voice/' + name + '.' + exts[0];
      a.volume = 1;
      var pr = a.play();
      if (pr && pr.catch) pr.catch(fail);
    } catch (e) { fail(); }
    setTimeout(function () { if (!done && (a.paused || a.currentTime === 0) && my === token) { ei = exts.length; fail(); } }, 5000);
  }
  window.bmStopVoice = function () { stopFile(); finish(token); };
  function stopFile() { try { if (player) { player.onended = player.onerror = null; player.pause(); } } catch (e) {} }

  /* ---------- 3. Story narration synced with the screen ---------- */
  var token = 0, kind = '', startedAt = 0;
  window.bmNarrating = false;

  function setLine(v) { if (document.body) document.body.setAttribute('data-bm-line', String(v)); }
  function finish(my) {
    if (my !== token) return;
    window.bmNarrating = false;
    setLine('done');
  }
  function readTime(line) {
    var words = String(line).split(/\s+/).length;
    return Math.max(2600, words * 340 + 900);
  }
  function timerFrom(my, lines, offset, i) {
    if (my !== token) return;
    if (i >= lines.length) return finish(my);
    setLine(Math.max(0, i - offset));
    setTimeout(function () { timerFrom(my, lines, offset, i + 1); }, readTime(lines[i]));
  }

  window.bmNarrate = function (lines, voiceOn) {
    lines = lines || [];
    var my = ++token;
    kind = /^Sunset/i.test(lines[0] || '') ? 'finale' : 'story';
    startedAt = Date.now();
    window.bmNarrating = true;
    var offset = /^Chapter\s+\d/i.test(lines[0] || '') ? 1 : 0;
    setLine(0);
    stopFile();
    try { synth && synth.cancel(); } catch (e) {}
    if (!voiceOn) return timerFrom(my, lines, offset, 0);
    // 1st choice: recorded MP3 (works on every TV); 2nd: the device's speech voice; 3rd: silent
    playFile(voiceFile(lines), my, lines, offset, function () {
      if (my !== token) return;
      speakLines(my, lines, offset);
    });
  };

  function speakLines(my, lines, offset) {
    if (!synth || !window.SpeechSynthesisUtterance) return timerFrom(my, lines, offset, 0);
    try { synth.cancel(); } catch (e) {}
    var started = false, failed = false, current = 0;
    function fallback() {
      if (failed || my !== token) return;
      failed = true;
      try { synth.cancel(); } catch (e) {}
      timerFrom(my, lines, offset, current);
    }
    // little delay after cancel() - some browsers drop the first utterance otherwise
    setTimeout(function () {
      if (my !== token) return;
      // speech blocked / no voices on this TV -> still step through the lines on screen
      setTimeout(function () { if (!started) fallback(); }, 2200);
      try {
      for (var i = 0; i < lines.length; i++) {
        (function (idx) {
          var bs = beats(lines[idx]), shout = hasShout(lines[idx]);
          for (var j = 0; j < bs.length; j++) {
            (function (first, last) {
              var u = makeUtter(bs[j], shout);
              if (first) u.onstart = function () {
                if (my !== token || failed) return;
                started = true; current = idx; setLine(Math.max(0, idx - offset));
              };
              if (last && idx === lines.length - 1) u.onend = function () { if (!failed) finish(my); };
              u.onerror = function (ev) {
                if (my !== token) return;
                var err = ev && ev.error;
                if (err === 'interrupted' || err === 'canceled') { if (!failed) { failed = true; timerFrom(my, lines, offset, current + 1); } return; }
                fallback();
              };
              synth.speak(u);
            })(j === 0, j === bs.length - 1);
          }
        })(i);
      }
      } catch (e) { fallback(); return; }
      try { synth.resume(); } catch (e) {}
    }, 120);
  }

  // Host skipped the story (Space) -> stop reading it out
  setInterval(function () {
    if (!window.bmNarrating || kind !== 'story') return;
    if (Date.now() - startedAt < 2500) return;
    if (!document.querySelector('.bm-story')) {
      token++;
      window.bmNarrating = false;
      try { synth && synth.cancel(); } catch (e) {}
      stopFile();
    }
  }, 500);

})();
