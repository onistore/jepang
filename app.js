(function () {
  'use strict';
  if (!sessionStorage.getItem('srexsApprovedUser')) { location.replace('../login.html'); return; }

  var D = window.DECK, KEY = 'srexsjp:' + D.id;
  var st = { prog: {}, custom: [] };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); };
  var $ = function (id) { return document.getElementById(id); };

  var cards = function () {
    var base = (window.DATA || []).map(function (c, i) { return Object.assign({ id: 'd' + i }, c); });
    return base.concat(st.custom);
  };

  var view = { dir: D.kana ? 'jp-id' : 'jp-id', filter: 'all', shuffle: true, queue: [], pos: 0, flipped: false, tab: 'study' };
  var hasTab = D.custom;

  // ---------- skeleton ----------
  $('app').innerHTML =
    '<main class="wrap">' +
    '<header class="top"><div class="brand"><div class="logo">日</div><span>SREXS LEARN JAPANESE</span></div>' +
    '<div class="userline"><a class="outline" style="text-decoration:none;padding:11px 15px;border-radius:12px;font-weight:700;color:inherit" href="../index.html">← Materi</a>' +
    '<button id="logout" class="outline" type="button">Keluar</button></div></header>' +
    '<div class="layout"><aside class="side">' +
    '<button class="nav active" data-tab="study">🎴 Belajar</button>' +
    '<button class="nav" data-tab="list">📋 Daftar</button>' +
    (hasTab ? '<button class="nav" data-tab="add">➕ Tambah</button>' : '') +
    '<div class="side-note">Progres tersimpan di browser ini (localStorage), tidak sinkron antar perangkat.</div></aside>' +
    '<section>' +
    '<div class="heading"><div><h1 class="jp">' + esc(D.title) + '</h1><div class="muted" id="sub"></div></div></div>' +
    '<div class="stats"><div class="stat"><div class="num" id="sTotal">0</div><div class="label">Total kartu</div></div>' +
    '<div class="stat"><div class="num" id="sKnown" style="color:var(--green)">0</div><div class="label">Sudah hafal</div></div>' +
    '<div class="stat"><div class="num" id="sReview" style="color:var(--red)">0</div><div class="label">Perlu diulang</div></div></div>' +
    '<div id="study" class="section active"></div>' +
    '<div id="list" class="section"></div>' +
    (hasTab ? '<div id="add" class="section"></div>' : '') +
    '</section></div></main><div id="toast" class="toast hidden"></div>';

  $('logout').onclick = function () { sessionStorage.removeItem('srexsApprovedUser'); location.replace('../login.html'); };

  var toast = function (m) { var t = $('toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.add('hidden'); }, 1800); };

  document.querySelectorAll('.nav').forEach(function (b) {
    b.onclick = function () {
      view.tab = b.dataset.tab;
      document.querySelectorAll('.nav').forEach(function (x) { x.classList.toggle('active', x === b); });
      document.querySelectorAll('.section').forEach(function (s) { s.classList.toggle('active', s.id === view.tab); });
      if (view.tab === 'list') renderList();
    };
  });

  // ---------- stats ----------
  function stats() {
    var all = cards(), k = 0, r = 0;
    all.forEach(function (c) { if (st.prog[c.id] === 'known') k++; else if (st.prog[c.id] === 'review') r++; });
    $('sTotal').textContent = all.length; $('sKnown').textContent = k; $('sReview').textContent = r;
    $('sub').textContent = all.length ? 'Sudah hafal ' + Math.round(k / all.length * 100) + '%' : 'Belum ada kartu';
  }

  // ---------- study ----------
  function buildQueue(keep) {
    var all = cards().filter(function (c) {
      var s = st.prog[c.id];
      if (view.filter === 'review') return s === 'review';
      if (view.filter === 'todo') return s !== 'known';
      return true;
    });
    if (view.shuffle) for (var i = all.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = all[i]; all[i] = all[j]; all[j] = t; }
    view.queue = all; if (!keep) view.pos = 0; view.flipped = false;
  }

  function speak(t) {
    if (!('speechSynthesis' in window)) return toast('Browser tidak mendukung suara');
    var u = new SpeechSynthesisUtterance(t); u.lang = 'ja-JP'; u.rate = 0.85;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }

  function renderStudy() {
    var el = $('study'), q = view.queue, c = q[view.pos];
    var controls =
      '<div class="row study-tools" style="margin-bottom:14px">' +
      '<label for="dir">Arah</label><select id="dir" class="field direction-select">' +
      '<option value="jp-id"' + (view.dir === 'jp-id' ? ' selected' : '') + '>日本語 → Indonesia</option>' +
      '<option value="id-jp"' + (view.dir === 'id-jp' ? ' selected' : '') + '>Indonesia → 日本語</option></select>' +
      '<label for="flt">Tampilkan</label><select id="flt" class="field direction-select">' +
      '<option value="all"' + (view.filter === 'all' ? ' selected' : '') + '>Semua kartu</option>' +
      '<option value="todo"' + (view.filter === 'todo' ? ' selected' : '') + '>Belum hafal</option>' +
      '<option value="review"' + (view.filter === 'review' ? ' selected' : '') + '>Perlu diulang</option></select>' +
      '<button id="shuf" class="soft smallbtn">' + (view.shuffle ? '🔀 Acak: ON' : '➡️ Acak: OFF') + '</button></div>';

    if (!c) {
      el.innerHTML = '<div class="panel">' + controls + '<div class="empty">' +
        (cards().length ? 'Tidak ada kartu di filter ini. 🎉' : 'Belum ada kartu.' + (hasTab ? ' Tambahkan dulu lewat menu <b>Tambah</b>.' : '')) + '</div></div>';
      bindControls(); return;
    }
    var jpSide = '<div class="korean jp">' + esc(c.jp) + '</div>' + (c.read && D.kana === false ? '<div class="reading jp">' + esc(c.read) + '</div>' : '');
    var idSide = '<div class="meaning">' + esc(c.mean) + '</div>';
    var front, back;
    if (view.dir === 'jp-id') { front = jpSide + '<button class="speak" data-say="1" type="button" aria-label="Putar suara">🔊</button>'; back = (c.read && !D.kana ? '<div class="reading jp">' + esc(c.read) + '</div>' : '') + idSide; }
    else { front = idSide; back = jpSide + '<button class="speak" data-say="1" type="button" aria-label="Putar suara">🔊</button>'; }

    el.innerHTML = '<div class="panel">' + controls +
      '<div class="flash-top"><span class="muted tiny">Kartu ' + (view.pos + 1) + ' / ' + q.length + '</span>' +
      '<span class="pill ' + (st.prog[c.id] === 'known' ? 'known">Hafal' : st.prog[c.id] === 'review' ? 'review">Diulang' : 'new">Baru') + '</span></div>' +
      '<div class="progress"><span style="width:' + ((view.pos + 1) / q.length * 100) + '%"></span></div>' +
      '<div class="card-scene"><div class="flashcard' + (view.flipped ? ' flipped' : '') + '" id="fc" tabindex="0">' +
      '<div class="card-face">' + front + '<div class="tap">Ketuk untuk membalik</div></div>' +
      '<div class="card-face card-back">' + back + '</div></div></div>' +
      '<div class="actions"><button class="danger" id="bReview">🔁 Ulangi lagi (1)</button><button class="good" id="bKnown">✅ Sudah hafal (2)</button></div>' +
      '<div class="row" style="justify-content:space-between;margin-top:12px"><button class="outline smallbtn" id="bPrev">← Sebelumnya</button><button class="outline smallbtn" id="bNext">Berikutnya →</button></div>' +
      '<div class="hint">Pintasan: Spasi = balik · ← → = pindah · 1 = ulangi · 2 = hafal</div></div>';

    $('fc').onclick = function (e) {
      if (e.target.dataset.say) { speak(c.read || c.jp); return; }
      flip();
    };
    $('bReview').onclick = function () { mark('review'); };
    $('bKnown').onclick = function () { mark('known'); };
    $('bPrev').onclick = function () { go(-1); };
    $('bNext').onclick = function () { go(1); };
    bindControls();
  }

  function bindControls() {
    var d = $('dir'), f = $('flt'), s = $('shuf');
    if (d) d.onchange = function () { view.dir = d.value; view.flipped = false; renderStudy(); };
    if (f) f.onchange = function () { view.filter = f.value; buildQueue(); renderStudy(); };
    if (s) s.onclick = function () { view.shuffle = !view.shuffle; buildQueue(); renderStudy(); };
  }
  function flip() { view.flipped = !view.flipped; var fc = $('fc'); if (fc) fc.classList.toggle('flipped', view.flipped); }
  function go(n) { if (!view.queue.length) return; view.pos = (view.pos + n + view.queue.length) % view.queue.length; view.flipped = false; renderStudy(); }
  function mark(s) {
    var c = view.queue[view.pos]; if (!c) return;
    st.prog[c.id] = s; save(); stats();
    if (view.filter !== 'all') { view.queue.splice(view.pos, 1); if (view.pos >= view.queue.length) view.pos = 0; view.flipped = false; renderStudy(); }
    else go(1);
  }

  document.addEventListener('keydown', function (e) {
    if (view.tab !== 'study' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === ' ') { e.preventDefault(); flip(); }
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === '1') mark('review');
    else if (e.key === '2') mark('known');
  });

  // ---------- list ----------
  function renderList() {
    var el = $('list');
    if (!el.dataset.ready) {
      el.dataset.ready = 1;
      el.innerHTML = '<div class="panel"><div class="searchrow"><input id="q" class="field" placeholder="Cari kata, bacaan, atau arti…">' +
        '<button id="reset" class="danger smallbtn">Reset progres</button></div><div class="tablewrap" id="tbl"></div></div>';
      $('q').oninput = rows;
      $('reset').onclick = function () { if (confirm('Reset semua progres deck ini?')) { st.prog = {}; save(); stats(); buildQueue(); rows(); renderStudy(); toast('Progres direset'); } };
    }
    rows();
  }
  function rows() {
    var q = ($('q').value || '').toLowerCase().trim();
    var all = cards().filter(function (c) { return !q || (c.jp + ' ' + (c.read || '') + ' ' + c.mean).toLowerCase().indexOf(q) > -1; });
    if (!all.length) { $('tbl').innerHTML = '<div class="empty">Tidak ada data.</div>'; return; }
    $('tbl').innerHTML = '<table><thead><tr><th>Jepang</th><th>Bacaan</th><th>Arti</th><th>Status</th>' + (hasTab ? '<th></th>' : '') + '</tr></thead><tbody>' +
      all.map(function (c) {
        var s = st.prog[c.id];
        return '<tr><td class="jp"><span class="jpword">' + esc(c.jp) + '</span></td><td class="jp">' + esc(c.read || '—') + '</td><td>' + esc(c.mean) + '</td>' +
          '<td><span class="pill ' + (s === 'known' ? 'known">Hafal' : s === 'review' ? 'review">Diulang' : 'new">Baru') + '</span></td>' +
          (hasTab && c.id[0] === 'c' ? '<td><button class="danger smallbtn" data-del="' + c.id + '">Hapus</button></td>' : (hasTab ? '<td></td>' : '')) + '</tr>';
      }).join('') + '</tbody></table>';
    document.querySelectorAll('[data-del]').forEach(function (b) {
      b.onclick = function () { st.custom = st.custom.filter(function (c) { return c.id !== b.dataset.del; }); delete st.prog[b.dataset.del]; save(); stats(); buildQueue(); rows(); renderStudy(); };
    });
  }

  // ---------- add (deck "buat") ----------
  function renderAdd() {
    if (!hasTab) return;
    $('add').innerHTML = '<div class="panel"><div class="formgrid">' +
      '<div><label for="aJp">Tulisan Jepang *</label><input id="aJp" class="field jp" placeholder="例: 食べる"></div>' +
      '<div><label for="aRead">Cara baca (kana)</label><input id="aRead" class="field jp" placeholder="例: たべる"></div>' +
      '<div class="full"><label for="aMean">Arti (Indonesia) *</label><input id="aMean" class="field" placeholder="makan"></div></div>' +
      '<div class="row" style="margin-top:16px"><button id="aSave" class="primary">Simpan kartu</button>' +
      '<button id="aExp" class="soft">Ekspor JSON</button><button id="aImp" class="soft">Impor JSON</button>' +
      '<input id="aFile" type="file" accept="application/json" class="hidden"></div>' +
      '<div class="database-note" style="margin-top:16px">Data disimpan di browser ini saja. Pakai Ekspor untuk backup atau pindah perangkat.</div></div>';
    $('aSave').onclick = function () {
      var jp = $('aJp').value.trim(), mean = $('aMean').value.trim();
      if (!jp || !mean) return toast('Tulisan Jepang dan arti wajib diisi');
      st.custom.push({ id: 'c' + Date.now() + Math.floor(Math.random() * 99), jp: jp, read: $('aRead').value.trim(), mean: mean });
      save(); stats(); buildQueue(); renderStudy();
      ['aJp', 'aRead', 'aMean'].forEach(function (i) { $(i).value = ''; }); $('aJp').focus(); toast('Kartu tersimpan ✔');
    };
    $('aExp').onclick = function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(st.custom, null, 2)], { type: 'application/json' }));
      a.download = 'kosakata-jepang.json'; a.click();
    };
    $('aImp').onclick = function () { $('aFile').click(); };
    $('aFile').onchange = function (e) {
      var f = e.target.files[0]; if (!f) return; var r = new FileReader();
      r.onload = function () {
        try {
          var arr = JSON.parse(r.result), n = 0;
          arr.forEach(function (c) { if (c && c.jp && c.mean) { st.custom.push({ id: 'c' + Date.now() + n++ + Math.floor(Math.random() * 99), jp: String(c.jp), read: String(c.read || ''), mean: String(c.mean) }); } });
          save(); stats(); buildQueue(); renderStudy(); toast(n + ' kartu diimpor');
        } catch (err) { toast('File JSON tidak valid'); }
      };
      r.readAsText(f); e.target.value = '';
    };
  }

  buildQueue(); stats(); renderStudy(); renderAdd();
})();
