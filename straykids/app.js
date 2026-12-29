/* Stray Kids Binder: photocard binder with mini-games.
 * Everything lives on the device (IndexedDB for cards, localStorage for progress).
 * No photos ship with the app: cards are either uploaded by the owner or original bonus art drawn below.
 */
(function () {
  'use strict';

  var MEMBERS = [['Bang Chan', '#7B4DFF'], ['Lee Know', '#FF7A59'], ['Changbin', '#FF3D8B'], ['Hyunjin', '#E0A100'],
    ['Han', '#16C7E8'], ['Felix', '#22B573'], ['Seungmin', '#4D7CFF'], ['I.N', '#B14DFF']];
  var MCOL = {}; MEMBERS.forEach(function (m) { MCOL[m[0]] = m[1]; });

  var PAL = [['#7B4DFF', '#FF3D8B'], ['#FF3D8B', '#FFC928'], ['#16C7E8', '#7B4DFF'], ['#22D39A', '#16C7E8'], ['#FF7A59', '#FF3D8B'], ['#24163F', '#7B4DFF']];
  var BONUS = ['Lucky Star|⭐', 'Heart Beat|💖', 'Thunder|⚡', 'Moonlight|🌙', 'Diamond|💎', 'Crown|👑', 'Headphones|🎧', 'Mic Drop|🎤', 'Clover|🍀', 'Rainbow|🌈',
    'On Fire|🔥', 'Butterfly|🦋', 'Blossom|🌸', 'Strawberry|🍓', 'Disco|🪩', 'Ribbon|🎀', 'Cherry|🍒', 'Sparkle|✨', 'Bubbles|🫧', 'Rocket|🚀',
    'Planet|🪐', 'Lollipop|🍭', 'Compass|🧭', 'Camera|📸', 'Ticket|🎟️', 'Balloon|🎈', 'Sunflower|🌻', 'Snowflake|❄️', 'Comet|☄️', 'Trophy|🏆'
  ].map(function (s, i) {
    var p = s.split('|');
    return { id: i, name: p[0], emo: p[1], rarity: i % 5 === 4 ? 'Holo' : i % 3 === 0 ? 'Rare' : 'Common' };
  });

  var GAMES = {
    match: { name: 'Memory Match', ico: '🃏', cls: 'g1', how: 'Flip two cards at a time and find every pair before you run out of moves.' },
    catch: { name: 'Star Catch', ico: '⭐', cls: 'g2', how: 'Tap the falling stars, hearts and notes. Do not touch the bombs!' },
    word: { name: 'Word Scramble', ico: '🔤', cls: 'g3', how: 'Unscramble three Stray Kids words before the time runs out.' }
  };
  var WORDS = [
    [['HAN', 'Member'], ['ATE', 'Album'], ['STAY', 'Fandom name']],
    [['MIROH', 'Song'], ['FELIX', 'Member'], ['KARMA', 'Album']],
    [['MANIAC', 'Song'], ['DOMINO', 'Song'], ['NOEASY', 'Album']],
    [['HYUNJIN', 'Member'], ['LEEKNOW', 'Member (two words)'], ['MYPACE', 'Song (two words)']],
    [['SEUNGMIN', 'Member'], ['CHANGBIN', 'Member'], ['BANGCHAN', 'Member (two words)']],
    [['BACKDOOR', 'Song (two words)'], ['LEVANTER', 'Song'], ['ODDINARY', 'Album']],
    [['MAXIDENT', 'Album'], ['ROCKSTAR', 'Album'], ['LALALALA', 'Song']],
    [['GODSMENU', 'Song (two words)'], ['CEREMONY', 'Song'], ['MEGAVERSE', 'Song']],
    [['DISTRICT9', 'Song'], ['HELLEVATOR', 'Song'], ['THUNDEROUS', 'Song']],
    [['WOLFGANG', 'Song'], ['TOPLINE', 'Song'], ['CHKCHKBOOM', 'Song (three words)']]
  ];
  var PAIRS = [3, 4, 5, 6, 6, 8, 8, 10, 10, 12];
  var COLS = { 6: 3, 8: 4, 10: 5, 12: 4, 16: 4, 20: 5, 24: 6 };
  var EXTRA = [10, 9, 8, 8, 5, 8, 5, 8, 5, 6];
  var EMO = ['⭐', '💖', '⚡', '🌙', '💎', '👑', '🎧', '🎤', '🍀', '🌈', '🔥', '🌸', '🍓', '🎀', '🚀', '🍭'];

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var app = $('#app'), tabsEl = $('#tabs'), sheetEl = $('#sheet'), stageEl = $('#stage'), prizeEl = $('#prize'), toastEl = $('#toast');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  var toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2200); }

  /* ---------- storage ---------- */
  var db = null, cards = [];
  var S = { lv: { match: 0, catch: 0, word: 0 }, bonus: [] };
  var V = { tab: 'binder', filter: 'all', sort: 'new', page: 0, turn: '' };
  try { var saved = JSON.parse(localStorage.getItem('staybinder') || 'null'); if (saved && saved.lv) S = saved; } catch (e) {}
  function saveS() { try { localStorage.setItem('staybinder', JSON.stringify(S)); } catch (e) {} }
  function openDB() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('staybinder', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('cards', { keyPath: 'id' }); };
        r.onsuccess = function () { db = r.result; res(); };
        r.onerror = function () { res(); };
      } catch (e) { res(); }
    });
  }
  function store(mode, fn) {
    return new Promise(function (res) {
      if (!db) return res();
      try {
        var t = db.transaction('cards', mode), rq = fn(t.objectStore('cards'));
        t.oncomplete = function () { res(rq && rq.result); };
        t.onerror = t.onabort = function () { toast('Could not save. Storage may be full.'); res(); };
      } catch (e) { res(); }
    });
  }
  function putCard(c) { var i = cards.findIndex(function (x) { return x.id === c.id; }); if (i < 0) cards.push(c); else cards[i] = c; return store('readwrite', function (s) { return s.put(c); }); }
  function delCard(id) { cards = cards.filter(function (x) { return x.id !== id; }); return store('readwrite', function (s) { return s.delete(id); }); }

  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 900 / Math.max(im.width, im.height));
        var c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(); };
      im.src = url;
    });
  }
  function bonusImg(b) {
    var p = PAL[b.id % PAL.length], dots = '';
    for (var i = 0; i < 14; i++) dots += '<circle cx="' + ((i * 137 + b.id * 53) % 550) + '" cy="' + ((i * 211 + b.id * 97) % 850) + '" r="' + (10 + (i * 7) % 26) + '" fill="#fff" opacity=".13"/>';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 550 850"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p[0] + '"/><stop offset="1" stop-color="' + p[1] + '"/></linearGradient></defs>' +
      '<rect width="550" height="850" fill="url(#g)"/>' + dots +
      '<rect x="18" y="18" width="514" height="814" rx="34" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="6"/>' +
      '<text x="275" y="92" font-size="30" font-weight="700" letter-spacing="6" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">' + b.rarity.toUpperCase() + ' BONUS</text>' +
      '<circle cx="275" cy="380" r="195" fill="#fff" opacity=".22"/><circle cx="275" cy="380" r="150" fill="#fff" opacity=".25"/>' +
      '<text x="275" y="462" font-size="230" text-anchor="middle">' + b.emo + '</text>' +
      '<rect x="45" y="668" width="460" height="104" rx="52" fill="#fff" opacity=".94"/>' +
      '<text x="275" y="738" font-size="50" font-weight="700" text-anchor="middle" fill="#24163F" font-family="system-ui,sans-serif">' + b.name + '</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  /* ---------- views ---------- */
  function owned() { return cards.filter(function (c) { return !c.locked; }); }
  function pile() { return cards.filter(function (c) { return c.locked; }); }
  function visible() {
    var f = V.filter, list = owned().filter(function (c) {
      if (f === 'all') return true; if (f === 'fav') return c.fav; if (f === 'won') return c.src !== 'upload';
      return c.member === f;
    });
    list.sort(function (a, b) {
      if (V.sort === 'member') { var d = (a.member || 'zz').localeCompare(b.member || 'zz'); if (d) return d; }
      if (V.sort === 'old') return a.t - b.t;
      return b.t - a.t;
    });
    return list;
  }
  function levelsWon() { return S.lv.match + S.lv.catch + S.lv.word; }

  function renderTabs() {
    function t(k, e, n) { return '<button class="tab' + (V.tab === k ? ' on' : '') + '" data-act="tab" data-k="' + k + '"><em>' + e + '</em>' + n + '</button>'; }
    tabsEl.innerHTML = t('binder', '📒', 'Binder') + t('games', '🎮', 'Games') + '<button class="fab" data-act="add" data-dest="binder" aria-label="Add photocards">+</button>' + t('prizes', '🎁', 'Prizes') + t('me', '💜', 'Me');
  }
  function pocket(c) {
    if (!c) return '<button class="pocket" data-act="add" data-dest="binder" aria-label="Add a card">+</button>';
    return '<button class="pocket full" data-act="open" data-id="' + c.id + '"><img src="' + c.img + '" alt="' + esc(c.name || c.member || 'Photocard') + '" loading="lazy">' +
      (c.fav ? '<span class="badge">💖</span>' : c.src !== 'upload' ? '<span class="badge">🎁</span>' : '') +
      (c.member ? '<span class="tag" style="--c:' + MCOL[c.member] + '">' + esc(c.member) + '</span>' : '') + '</button>';
  }
  function viewBinder() {
    var list = visible(), pages = Math.max(1, Math.ceil((list.length + (V.filter === 'all' ? 1 : 0)) / 9));
    if (V.page >= pages) V.page = pages - 1;
    var slice = list.slice(V.page * 9, V.page * 9 + 9), cells = '';
    for (var i = 0; i < 9; i++) cells += pocket(slice[i]);
    function chip(k, n, c) { return '<button class="chip' + (V.filter === k ? ' on' : '') + '" data-act="filter" data-k="' + esc(k) + '"' + (c ? ' style="--c:' + c + '"' : '') + '>' + n + '</button>'; }
    var all = owned();
    return '<section class="hero"><h1>Stray Kids Binder</h1><p>Your photocard collection</p><div class="stats">' +
      '<div class="stat"><b>' + all.length + '</b><span>cards</span></div>' +
      '<div class="stat"><b>' + all.filter(function (c) { return c.fav; }).length + '</b><span>favorites</span></div>' +
      '<div class="stat"><b>' + levelsWon() + '/30</b><span>levels won</span></div></div></section>' +
      '<div class="chips">' + chip('all', 'All') + chip('fav', '💖 Favorites', '#FF3D8B') + chip('won', '🎁 Won', '#E0A100') +
      MEMBERS.map(function (m) { return chip(m[0], m[0], m[1]); }).join('') + '</div>' +
      '<div class="row" style="margin-top:8px"><span class="sub" style="margin:0">' + list.length + (list.length === 1 ? ' card' : ' cards') + '</span>' +
      '<select data-act="sort" aria-label="Sort"><option value="new"' + (V.sort === 'new' ? ' selected' : '') + '>Newest first</option><option value="old"' + (V.sort === 'old' ? ' selected' : '') + '>Oldest first</option><option value="member"' + (V.sort === 'member' ? ' selected' : '') + '>By member</option></select></div>' +
      '<section class="binder" id="binder"><div class="rings"><i></i><i></i><i></i><i></i></div><div class="grid ' + V.turn + '">' + cells + '</div>' +
      (all.length ? '' : '<p class="empty">Tap + to add your first photocards, or win some in Games.</p>') +
      (all.length && !list.length ? '<p class="empty">No cards here yet.</p>' : '') + '</section>' +
      '<div class="pager"><button data-act="page" data-d="-1"' + (V.page === 0 ? ' disabled' : '') + ' aria-label="Previous page">‹</button><span>Page ' + (V.page + 1) + ' of ' + pages + '</span><button data-act="page" data-d="1"' + (V.page >= pages - 1 ? ' disabled' : '') + ' aria-label="Next page">›</button></div>';
  }
  function viewGames() {
    var out = '<h2 style="margin-top:6px;font-size:1.6rem">Games</h2><p class="sub">Beat a new level to win a photocard for your binder.</p>';
    Object.keys(GAMES).forEach(function (k) {
      var g = GAMES[k], done = S.lv[k], lv = '';
      for (var i = 1; i <= 10; i++) lv += '<button class="lv ' + (i <= done ? 'done' : i === done + 1 ? 'next' : 'lock') + '" data-act="play" data-g="' + k + '" data-l="' + i + '">' + (i <= done ? '✓' : i === done + 1 ? i : '🔒') + '</button>';
      out += '<section class="panel game ' + g.cls + '"><span class="ico">' + g.ico + '</span><h3>' + g.name + '</h3><p>' + g.how + '</p><div class="levels">' + lv + '</div></section>';
    });
    var n = pile().length;
    return out + '<section class="panel"><div class="pile"><div class="stack">' + (n || '?') + '</div><p><b>' + (n ? n + (n === 1 ? ' card' : ' cards') + ' waiting in the mystery pile' : 'Mystery pile is empty') + '</b>' +
      (n ? 'Your next win pulls a random card from the pile.' : 'Wins give you a bonus art card for now. Fill the pile in Prizes to win real photocards.') + '</p></div></section>';
  }
  function viewPrizes() {
    var p = pile(), backs = p.map(function (c) { return '<button class="pocket full" data-act="pileCard" data-id="' + c.id + '" style="background:var(--grad);color:#fff">?</button>'; }).join('');
    var have = S.bonus.length, bon = BONUS.map(function (b) {
      return S.bonus.indexOf(b.id) >= 0 ? '<div class="pocket full"><img src="' + bonusImg(b) + '" alt="' + b.name + '"></div>' : '<div class="pocket">?</div>';
    }).join('');
    return '<h2 style="margin-top:6px;font-size:1.6rem">Prizes</h2><p class="sub">What you can win in the games.</p>' +
      '<section class="panel"><h3 style="margin:0 0 4px">🎁 Mystery pile</h3><p class="sub" style="margin:0 0 12px">Add photocard pictures here and they stay hidden. Each new level you beat unlocks one at random and drops it in the binder.</p>' +
      (p.length ? '<div class="grid" style="grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:12px">' + backs + '</div>' : '') +
      '<button class="btn" data-act="add" data-dest="pile">Add cards to the mystery pile</button></section>' +
      '<section class="panel"><div class="row"><h3 style="margin:0">✨ Bonus art cards</h3><b>' + have + '/30</b></div><p class="sub" style="margin:4px 0 0">You win these when the mystery pile is empty.</p><div class="bar"><i style="width:' + (have / 30 * 100) + '%"></i></div>' +
      '<div class="grid" style="grid-template-columns:repeat(5,1fr);gap:8px;margin-top:14px">' + bon + '</div></section>';
  }
  function viewMe() {
    var all = owned(), max = 1, counts = MEMBERS.map(function (m) { var n = all.filter(function (c) { return c.member === m[0]; }).length; if (n > max) max = n; return n; });
    var rows = MEMBERS.map(function (m, i) {
      return '<div class="item"><em style="background:' + m[1] + ';color:#fff">' + m[0].charAt(0) + '</em><div style="flex:1">' + m[0] + ' <small>' + counts[i] + (counts[i] === 1 ? ' card' : ' cards') + '</small><div class="bar"><i style="width:' + (counts[i] / max * 100) + '%;background:' + m[1] + '"></i></div></div></div>';
    }).join('');
    return '<h2 style="margin-top:6px;font-size:1.6rem">My collection</h2><p class="sub">' + all.length + ' cards in the binder, ' + levelsWon() + ' of 30 levels won.</p>' +
      '<section class="panel"><div class="list">' + rows + '</div></section>' +
      '<section class="panel"><h3 style="margin:0 0 4px">Keep your cards safe</h3><p class="sub" style="margin:0">Everything is saved on this device only. Save a backup file now and then, so you can bring the binder back or move it to a new phone.</p>' +
      '<div class="btns two"><button class="btn ghost" data-act="export">Save backup</button><button class="btn ghost" data-act="import">Load backup</button></div>' +
      '<div class="btns"><button class="btn danger" data-act="reset">Start over</button></div></section>';
  }
  function render() {
    app.innerHTML = V.tab === 'games' ? viewGames() : V.tab === 'prizes' ? viewPrizes() : V.tab === 'me' ? viewMe() : viewBinder();
    V.turn = ''; renderTabs();
  }

  /* ---------- sheets ---------- */
  function closeSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; }
  function memberChips(sel) {
    return '<div class="chips wrap">' + MEMBERS.map(function (m) { return '<button class="chip' + (sel === m[0] ? ' on' : '') + '" style="--c:' + m[1] + '" data-act="pickMember" data-k="' + esc(m[0]) + '">' + m[0] + '</button>'; }).join('') + '</div>';
  }
  var pending = null, current = null;
  function sheetAdd() {
    var n = pending.imgs.length, toPile = pending.dest === 'pile';
    sheetEl.innerHTML = '<div class="sheet"><h3>' + (toPile ? 'Add to the mystery pile' : 'Add to your binder') + '</h3><p class="sub" style="margin:0 0 8px">' + n + (n === 1 ? ' photo' : ' photos') + ' ready.</p>' +
      '<div class="thumbs">' + pending.imgs.map(function (s) { return '<img src="' + s + '" alt="">'; }).join('') + '</div>' +
      '<label class="f">Who is on ' + (n === 1 ? 'this card' : 'these cards') + '? (optional)</label>' + memberChips(pending.member) +
      '<label class="f" for="era">Album or era (optional)</label><input class="in" id="era" maxlength="40" placeholder="For example: ATE, 5-STAR, a fan meeting" value="' + esc(pending.era) + '">' +
      '<div class="btns"><button class="btn" data-act="saveAdd">' + (toPile ? 'Hide in the mystery pile' : 'Add to binder') + '</button><button class="btn ghost" data-act="close">Cancel</button></div></div>';
    sheetEl.hidden = false;
  }
  function sheetCard() {
    var c = current;
    sheetEl.innerHTML = '<div class="sheet"><div class="bigcard" id="big"><img src="' + c.img + '" alt=""></div>' +
      '<label class="f" for="cname">Card name</label><input class="in" id="cname" maxlength="40" placeholder="Give it a name" value="' + esc(c.name) + '">' +
      '<label class="f">Member</label>' + memberChips(c.member) +
      '<label class="f" for="cera">Album or era</label><input class="in" id="cera" maxlength="40" placeholder="For example: ATE" value="' + esc(c.era) + '">' +
      '<div class="btns two"><button class="btn ghost" data-act="fav">' + (c.fav ? '💖 Favorite' : '🤍 Add to favorites') + '</button><button class="btn danger" data-act="delete">Remove card</button></div>' +
      '<div class="btns"><button class="btn" data-act="close">Done</button></div></div>';
    sheetEl.hidden = false;
    var big = $('#big');
    big.addEventListener('pointermove', function (e) {
      var r = big.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      big.style.setProperty('--ry', ((x - 0.5) * 22) + 'deg'); big.style.setProperty('--rx', ((0.5 - y) * 18) + 'deg');
      big.style.setProperty('--sx', (x * 100) + '%'); big.style.setProperty('--sy', (y * 100) + '%');
    });
    big.addEventListener('pointerleave', function () { big.style.setProperty('--ry', '0deg'); big.style.setProperty('--rx', '0deg'); });
  }
  function saveFields() {
    if (!current || !$('#cname')) return;
    var n = $('#cname').value.trim(), e = $('#cera').value.trim();
    if (n !== current.name || e !== current.era) { current.name = n; current.era = e; putCard(current); }
  }
  function sheetConfirm(title, text, yes, act) {
    sheetEl.innerHTML = '<div class="sheet"><h3>' + title + '</h3><p class="sub" style="margin:4px 0 0">' + text + '</p><div class="btns"><button class="btn danger" data-act="' + act + '">' + yes + '</button><button class="btn ghost" data-act="close">Cancel</button></div></div>';
    sheetEl.hidden = false;
  }

  /* ---------- games ---------- */
  var G = null;
  function later(fn, ms) { var t = setTimeout(fn, ms); G.timers.push(t); return t; }
  function every(fn, ms) { var t = setInterval(fn, ms); G.timers.push(t); return t; }
  function stopTimers() { if (G) { G.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); G.timers = []; } }
  function exitStage() { stopTimers(); G = null; stageEl.hidden = true; stageEl.innerHTML = ''; render(); }
  function stageShell(hud, body) {
    stageEl.innerHTML = '<header><button data-act="quit" aria-label="Back">✕</button><h3>' + GAMES[G.kind].name + ' · Level ' + G.level + '</h3><div class="hud">' + hud + '</div></header><div class="play">' + body + '</div>';
    stageEl.hidden = false;
  }
  function openGame(kind, level) {
    G = { kind: kind, level: level, timers: [] };
    var g = GAMES[kind], goal = kind === 'match' ? PAIRS[level - 1] + ' pairs in ' + (PAIRS[level - 1] * 2 + EXTRA[level - 1]) + ' moves' : kind === 'catch' ? 'Catch ' + (6 + level * 2) + ' in 30 seconds' : '3 words in ' + (90 - level * 4) + ' seconds';
    stageShell('', '<div class="intro"><div class="big">' + g.ico + '</div><h2>Level ' + level + '</h2><p>' + g.how + '<br><b>' + goal + '</b></p><button class="btn" data-act="go">Start</button></div>');
  }
  function finish(win) {
    stopTimers();
    var first = win && G.level === S.lv[G.kind] + 1;
    if (first) { S.lv[G.kind] = G.level; saveS(); }
    var body;
    if (first) body = '<div class="big">🏆</div><h2>Level ' + G.level + ' cleared!</h2><p>You won a photocard.</p><div class="btns"><button class="btn" data-act="claim">Open your prize</button></div>';
    else if (win) body = '<div class="big">🎉</div><h2>Cleared again!</h2><p>Prizes come from levels you have not beaten yet.</p><div class="btns">' + (G.level < 10 ? '<button class="btn" data-act="next">Next level</button>' : '') + '<button class="btn ghost" data-act="quit">Back to games</button></div>';
    else body = '<div class="big">😵</div><h2>So close!</h2><p>' + (G.why || 'Give it another go.') + '</p><div class="btns"><button class="btn" data-act="retry">Try again</button><button class="btn ghost" data-act="quit">Back to games</button></div>';
    later(function () { $('.play', stageEl).innerHTML = '<div class="result">' + body + '</div>'; }, win ? 500 : 250);
  }

  function runMatch() {
    var pairs = PAIRS[G.level - 1], imgs = shuffle(owned().map(function (c) { return c.img; }));
    var faces = imgs.length >= pairs ? imgs.slice(0, pairs).map(function (s) { return '<img src="' + s + '" alt="">'; }) : shuffle(EMO).slice(0, pairs);
    var deck = shuffle(faces.map(function (f, i) { return i; }).concat(faces.map(function (f, i) { return i; })));
    G.moves = pairs * 2 + EXTRA[G.level - 1]; G.found = 0; G.pairs = pairs; G.open = []; G.busy = false; G.deck = deck;
    stageShell('<span id="hMoves">' + G.moves + ' moves</span><span id="hFound">0/' + pairs + '</span>',
      '<div class="mgrid" style="grid-template-columns:repeat(' + COLS[pairs * 2] + ',1fr)">' + deck.map(function (v, i) { return '<button class="mt" data-act="flip" data-i="' + i + '"><div><b>✦</b><u>' + faces[v] + '</u></div></button>'; }).join('') + '</div>');
  }
  function flip(el) {
    if (!G || G.busy || el.classList.contains('up') || el.classList.contains('ok')) return;
    el.classList.add('up'); G.open.push(el);
    if (G.open.length < 2) return;
    var a = G.open[0], b = G.open[1]; G.open = []; G.moves--;
    $('#hMoves').textContent = G.moves + ' moves'; $('#hMoves').classList.toggle('warn', G.moves <= 3);
    if (G.deck[a.dataset.i] === G.deck[b.dataset.i]) {
      a.classList.add('ok'); b.classList.add('ok'); G.found++; $('#hFound').textContent = G.found + '/' + G.pairs;
      if (G.found === G.pairs) return finish(true);
      if (G.moves <= 0) { G.why = 'You ran out of moves.'; finish(false); }
    } else {
      G.busy = true;
      later(function () { a.classList.remove('up'); b.classList.remove('up'); G.busy = false; if (G.moves <= 0) { G.why = 'You ran out of moves.'; finish(false); } }, 750);
    }
  }

  function runCatch() {
    var L = G.level; G.score = 0; G.lives = 3; G.time = 30; G.target = 6 + L * 2;
    stageShell('<span id="hScore">0/' + G.target + '</span><span id="hLives">❤️❤️❤️</span><span id="hTime">30s</span>', '<div class="arena" id="arena"></div>');
    var arena = $('#arena'), dur = 3.3 - 0.16 * L, bombP = 0.14 + 0.02 * L, good = ['⭐', '💖', '🎵', '💎'];
    arena.style.setProperty('--h', arena.clientHeight + 'px');
    function spawn() {
      var bad = Math.random() < bombP, d = document.createElement('button');
      d.className = 'drop'; d.textContent = bad ? '💣' : good[Math.floor(Math.random() * good.length)]; d.dataset.bad = bad ? '1' : '';
      d.style.left = Math.round(Math.random() * (arena.clientWidth - 60)) + 'px';
      d.style.animationDuration = (dur * (0.85 + Math.random() * 0.3)) + 's'; d.style.setProperty('--rot', (Math.random() * 80 - 40) + 'deg');
      d.addEventListener('animationend', function () { d.remove(); });
      arena.appendChild(d);
    }
    arena.addEventListener('pointerdown', function (e) {
      var d = e.target.closest('.drop'); if (!d || d.classList.contains('hit') || !G) return;
      var y = d.getBoundingClientRect().top - arena.getBoundingClientRect().top + 64;
      d.style.setProperty('--y', y + 'px'); d.style.animationDuration = ''; d.classList.add('hit');
      if (d.dataset.bad) {
        G.lives--; $('#hLives').textContent = '❤️❤️❤️'.slice(0, G.lives * 2) || '💔'; if (navigator.vibrate) navigator.vibrate(120);
        if (G.lives <= 0) { G.why = 'Too many bombs!'; finish(false); }
      } else {
        G.score++; $('#hScore').textContent = G.score + '/' + G.target;
        if (G.score >= G.target) finish(true);
      }
    });
    spawn(); every(spawn, 820 - 45 * L);
    every(function () {
      G.time--; $('#hTime').textContent = G.time + 's'; $('#hTime').classList.toggle('warn', G.time <= 5);
      if (G.time <= 0) { G.why = 'Time ran out. You caught ' + G.score + ' of ' + G.target + '.'; finish(false); }
    }, 1000);
  }

  function runWord() {
    G.words = WORDS[G.level - 1]; G.wi = 0; G.time = 90 - G.level * 4;
    stageShell('<span id="hTime">' + G.time + 's</span>', '<div class="wordbox" id="wb"></div>');
    drawWord();
    every(function () {
      G.time--; $('#hTime').textContent = G.time + 's'; $('#hTime').classList.toggle('warn', G.time <= 10);
      if (G.time <= 0) { G.why = 'Time ran out on word ' + (G.wi + 1) + ' of 3.'; finish(false); }
    }, 1000);
  }
  function drawWord() {
    var w = G.words[G.wi][0], letters;
    do { letters = shuffle(w.split('')); } while (letters.join('') === w);
    G.letters = letters; G.pick = [];
    paintWord();
  }
  function paintWord(cls) {
    var w = G.words[G.wi][0], dots = '', slots = '', lts = '';
    for (var d = 0; d < 3; d++) dots += '<i class="' + (d < G.wi ? 'on' : '') + '"></i>';
    for (var i = 0; i < w.length; i++) slots += '<button class="sl' + (i < G.pick.length ? ' f' : '') + '" data-act="unpick" data-i="' + i + '">' + (i < G.pick.length ? G.letters[G.pick[i]] : '') + '</button>';
    G.letters.forEach(function (ch, j) { lts += '<button class="lt' + (G.pick.indexOf(j) >= 0 ? ' used' : '') + '" data-act="pick" data-i="' + j + '">' + ch + '</button>'; });
    $('#wb').innerHTML = '<div class="dots">' + dots + '</div><span class="hint">Hint: ' + G.words[G.wi][1] + '</span><div class="slots ' + (cls || '') + '">' + slots + '</div><div class="letters">' + lts + '</div>';
  }
  function pickLetter(j) {
    if (!G || G.busy || G.pick.indexOf(j) >= 0) return;
    var w = G.words[G.wi][0]; G.pick.push(j);
    if (G.pick.length < w.length) return paintWord();
    var guess = G.pick.map(function (k) { return G.letters[k]; }).join('');
    G.busy = true;
    if (guess === w) {
      paintWord('good');
      if (G.wi === 2) { G.busy = false; return finish(true); }
      later(function () { G.wi++; G.busy = false; drawWord(); }, 650);
    } else {
      paintWord('bad'); if (navigator.vibrate) navigator.vibrate(80);
      later(function () { G.pick = []; G.busy = false; paintWord(); }, 450);
    }
  }
  function startRun() { if (G.kind === 'match') runMatch(); else if (G.kind === 'catch') runCatch(); else runWord(); }

  /* ---------- prizes ---------- */
  var prizeCard = null;
  function award() {
    var p = pile(), c;
    if (p.length) {
      c = p[Math.floor(Math.random() * p.length)]; c.locked = false; c.src = 'prize'; c.t = Date.now(); c.rarity = 'From your mystery pile';
    } else {
      var left = BONUS.filter(function (b) { return S.bonus.indexOf(b.id) < 0; }), b = (left.length ? left : BONUS)[Math.floor(Math.random() * (left.length || BONUS.length))];
      if (S.bonus.indexOf(b.id) < 0) { S.bonus.push(b.id); saveS(); }
      c = { id: uid(), img: bonusImg(b), name: b.name, member: '', era: 'Bonus art', fav: false, src: 'bonus', locked: false, rarity: b.rarity + ' bonus card', t: Date.now() };
    }
    putCard(c); prizeCard = c;
    prizeEl.innerHTML = '<h2>You won a card!</h2><p>Tap the pack to see what is inside.</p><button class="pack" data-act="reveal">🎁</button>';
    prizeEl.hidden = false;
  }
  function reveal() {
    var c = prizeCard, cols = ['#FF3D8B', '#7B4DFF', '#16C7E8', '#FFC928', '#22D39A', '#fff'], conf = '';
    for (var i = 0; i < 46; i++) conf += '<i class="conf" style="left:' + (Math.random() * 100) + '%;background:' + cols[i % 6] + ';animation-duration:' + (1.6 + Math.random() * 1.8) + 's;animation-delay:' + (Math.random() * 0.5) + 's"></i>';
    prizeEl.innerHTML = conf + '<div class="bigcard reveal"><img src="' + c.img + '" alt=""></div><span class="rar">' + esc(c.rarity || 'New card') + '</span>' +
      (c.name ? '<h2 style="margin-top:10px">' + esc(c.name) + '</h2>' : '') + '<button class="btn" data-act="toBinder">Put it in my binder</button>';
    if (navigator.vibrate) navigator.vibrate([40, 60, 120]);
  }

  /* ---------- backup ---------- */
  function exportData() {
    var blob = new Blob([JSON.stringify({ app: 'staybinder', v: 1, state: S, cards: cards })], { type: 'application/json' });
    var name = 'stray-kids-binder-backup-' + new Date().toISOString().slice(0, 10) + '.json', file;
    try { file = new File([blob], name, { type: 'application/json' }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'Stray Kids Binder backup' }).catch(function () {}); return; }
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('Backup saved');
  }
  function importData(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result); if (d.app !== 'staybinder' || !Array.isArray(d.cards)) throw 0;
        var ok = d.cards.filter(function (c) { return c && c.id && typeof c.img === 'string' && c.img.indexOf('data:image/') === 0; });
        if (d.state && d.state.lv) { ['match', 'catch', 'word'].forEach(function (k) { S.lv[k] = Math.max(S.lv[k], Math.min(10, +d.state.lv[k] || 0)); }); (d.state.bonus || []).forEach(function (b) { if (S.bonus.indexOf(b) < 0 && BONUS[b]) S.bonus.push(b); }); saveS(); }
        Promise.all(ok.map(putCard)).then(function () { toast(ok.length + ' cards loaded'); render(); });
      } catch (e) { toast('That file is not a Stray Kids Binder backup'); }
    };
    r.readAsText(file);
  }

  /* ---------- events ---------- */
  var fileIn = $('#file'), importIn = $('#importFile'), addDest = 'binder';
  fileIn.addEventListener('change', function () {
    var files = Array.prototype.slice.call(fileIn.files || [], 0, 30); fileIn.value = '';
    if (!files.length) return;
    toast('Getting your photos ready...');
    Promise.all(files.map(function (f) { return shrink(f).catch(function () { return null; }); })).then(function (imgs) {
      imgs = imgs.filter(Boolean);
      if (!imgs.length) return toast('Those files could not be opened as pictures');
      pending = { imgs: imgs, dest: addDest, member: '', era: '' }; sheetAdd();
    });
  });
  importIn.addEventListener('change', function () { if (importIn.files[0]) importData(importIn.files[0]); importIn.value = ''; });

  document.addEventListener('change', function (e) {
    if (e.target.dataset.act === 'sort') { V.sort = e.target.value; V.page = 0; render(); }
    if (e.target.id === 'cname' || e.target.id === 'cera') saveFields();
  });
  sheetEl.addEventListener('click', function (e) { if (e.target === sheetEl) { saveFields(); closeSheet(); render(); } });

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el || el.tagName === 'SELECT') return;
    var a = el.dataset.act, c;
    if (a === 'tab') { V.tab = el.dataset.k; render(); window.scrollTo(0, 0); }
    else if (a === 'filter') { V.filter = el.dataset.k; V.page = 0; var sl = $('.chips').scrollLeft; render(); $('.chips').scrollLeft = sl; }
    else if (a === 'page') { turn(+el.dataset.d); }
    else if (a === 'add') { addDest = el.dataset.dest; fileIn.click(); }
    else if (a === 'open') { current = cards.find(function (x) { return x.id === el.dataset.id; }); if (current) sheetCard(); }
    else if (a === 'close') { saveFields(); closeSheet(); pending = null; render(); }
    else if (a === 'pickMember') {
      var m = el.dataset.k;
      if (pending) { pending.era = $('#era').value; pending.member = pending.member === m ? '' : m; sheetAdd(); }
      else if (current) { saveFields(); current.member = current.member === m ? '' : m; putCard(current); sheetCard(); }
    }
    else if (a === 'saveAdd') {
      var era = $('#era').value.trim(), now = Date.now(), p = pending; pending = null;
      Promise.all(p.imgs.map(function (img, i) { return putCard({ id: uid(), img: img, name: '', member: p.member, era: era, fav: false, src: 'upload', locked: p.dest === 'pile', t: now + i }); })).then(function () {
        closeSheet(); if (p.dest === 'binder') { V.tab = 'binder'; V.filter = 'all'; V.sort = 'new'; V.page = 0; }
        render(); toast(p.imgs.length + (p.imgs.length === 1 ? ' card' : ' cards') + (p.dest === 'pile' ? ' hidden in the mystery pile' : ' added to your binder'));
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      });
    }
    else if (a === 'fav') { saveFields(); current.fav = !current.fav; putCard(current); sheetCard(); }
    else if (a === 'delete') { saveFields(); sheetConfirm('Remove this card?', 'It will be taken out of the binder for good.', 'Yes, remove it', 'deleteYes'); }
    else if (a === 'deleteYes') { delCard(current.id).then(function () { current = null; closeSheet(); render(); toast('Card removed'); }); }
    else if (a === 'pileCard') {
      current = cards.find(function (x) { return x.id === el.dataset.id; });
      sheetEl.innerHTML = '<div class="sheet"><h3>Mystery pile card</h3><p class="sub" style="margin:4px 0 0">It stays hidden until a game win unlocks it.</p><div class="btns"><button class="btn ghost" data-act="pileOut">Move it to the binder now</button><button class="btn danger" data-act="deleteYes">Remove it</button><button class="btn" data-act="close">Keep it hidden</button></div></div>';
      sheetEl.hidden = false;
    }
    else if (a === 'pileOut') { current.locked = false; current.t = Date.now(); putCard(current); closeSheet(); render(); toast('Moved to your binder'); }
    else if (a === 'play') { var l = +el.dataset.l; if (l > S.lv[el.dataset.g] + 1) toast('Beat level ' + (S.lv[el.dataset.g] + 1) + ' first'); else openGame(el.dataset.g, l); }
    else if (a === 'go' || a === 'retry') { stopTimers(); G = { kind: G.kind, level: G.level, timers: [] }; startRun(); }
    else if (a === 'next') { openGame(G.kind, G.level + 1); }
    else if (a === 'quit') { exitStage(); }
    else if (a === 'flip') { flip(el); }
    else if (a === 'pick') { pickLetter(+el.dataset.i); }
    else if (a === 'unpick') { if (G && !G.busy && +el.dataset.i < G.pick.length) { G.pick.splice(+el.dataset.i, 1); paintWord(); } }
    else if (a === 'claim') { award(); }
    else if (a === 'reveal') { reveal(); }
    else if (a === 'toBinder') { prizeEl.hidden = true; prizeEl.innerHTML = ''; V.tab = 'binder'; V.filter = 'all'; V.sort = 'new'; V.page = 0; exitStage(); }
    else if (a === 'export') { exportData(); }
    else if (a === 'import') { importIn.click(); }
    else if (a === 'reset') { sheetConfirm('Start over?', 'This removes every card, the mystery pile and all game progress from this device.', 'Yes, clear everything', 'resetYes'); }
    else if (a === 'resetYes') { S = { lv: { match: 0, catch: 0, word: 0 }, bonus: [] }; saveS(); cards = []; store('readwrite', function (s) { return s.clear(); }).then(function () { closeSheet(); V.tab = 'binder'; render(); toast('All cleared'); }); }
  });

  function turn(d) {
    var pages = Math.max(1, Math.ceil((visible().length + (V.filter === 'all' ? 1 : 0)) / 9)), n = V.page + d;
    if (n < 0 || n >= pages) return; V.page = n; V.turn = d > 0 ? 'turnL' : 'turnR'; render();
  }
  var sx = null, sy = 0;
  app.addEventListener('touchstart', function (e) { var b = e.target.closest('#binder'); sx = b ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true });
  app.addEventListener('touchend', function (e) {
    if (sx === null) return; var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
  }, { passive: true });

  openDB().then(function () { return store('readonly', function (s) { return s.getAll(); }); }).then(function (all) {
    cards = all || []; render();
    if (!db) toast('Private mode: cards will not be saved');
  });
  render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
