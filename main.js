(() => {
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const rand = (a, b) => a + Math.random() * (b - a);

  const song = $('song'), soundBtn = $('sound');
  const form = $('form'), input = $('answer'), msg = $('msg');
  let started = false, tries = 0, tulips = null;

  /* ---------- music ---------- */
  let wantMusic = false;
  song.volume = 0.7;
  function playSong() {
    const p = song.play();
    if (p && p.catch) p.catch(() => soundBtn.classList.add('nudge'));
  }
  song.addEventListener('playing', () => { soundBtn.textContent = '🔊'; soundBtn.classList.remove('nudge'); });
  song.addEventListener('pause', () => { soundBtn.textContent = '🔇'; });
  soundBtn.addEventListener('click', e => {
    e.stopPropagation();
    if (song.paused) { wantMusic = true; playSong(); } else { wantMusic = false; song.pause(); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) song.pause(); else if (wantMusic) playSong();
  });

  /* ---------- pointer-driven 3D tilt + lantern glow ---------- */
  const tiltEls = [[$('stage'), 14], [$('tilt'), 9]];
  const P = { x: 0, y: 0, tx: 0, ty: 0 };
  const root = document.documentElement.style;
  addEventListener('pointermove', e => { P.tx = e.clientX / innerWidth * 2 - 1; P.ty = e.clientY / innerHeight * 2 - 1; });
  (function motion(now) {
    const t = now / 1000;
    P.x += (P.tx - P.x) * .07; P.y += (P.ty - P.y) * .07;
    const ix = P.x + Math.sin(t * .6) * .25, iy = P.y + Math.cos(t * .5) * .18;
    tiltEls.forEach(([el, k]) => { el.style.transform = `perspective(1000px) rotateX(${(-iy * k).toFixed(2)}deg) rotateY(${(ix * k).toFixed(2)}deg)`; });
    root.setProperty('--gx', (50 + P.x * 28 + Math.sin(t * .3) * 6).toFixed(1) + '%');
    root.setProperty('--gy', (52 + P.y * 22).toFixed(1) + '%');
    root.setProperty('--px', (P.x * -14).toFixed(1) + 'px');
    root.setProperty('--py', (P.y * -10).toFixed(1) + 'px');
    requestAnimationFrame(motion);
  })(performance.now());

  /* ---------- text: per-letter 3D reveal ---------- */
  function split(el) {
    const txt = el.textContent; el.textContent = ''; el.setAttribute('aria-label', txt);
    let i = 0;
    txt.split(' ').forEach((word, wi, arr) => {
      const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      Array.from(word).forEach(ch => {
        const s = document.createElement('span');
        s.className = 'ch'; s.style.setProperty('--i', i++); s.textContent = ch; w.appendChild(s);
      });
      el.appendChild(w);
      if (wi < arr.length - 1) { el.appendChild(document.createTextNode(' ')); i++; }
    });
  }
  split($('goodgirl')); split($('caption'));
  const flash = () => { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };

  /* ---------- loading: a sealed love letter ---------- */
  const loader = $('loader'), ltext = $('ltext'), env = $('env'), seal = $('seal');
  let loaded = false, prog = 0;
  const t0 = performance.now();
  const markLoaded = () => { loaded = true; };
  if (document.readyState === 'complete') markLoaded(); else addEventListener('load', markLoaded);
  song.addEventListener('canplay', markLoaded, { once: true });
  setTimeout(markLoaded, 6000);
  (function tick() {
    const elapsed = (performance.now() - t0) / 1000;
    const target = loaded ? 1 : Math.min(.9, elapsed / 3);
    prog += (target - prog) * .08;
    if (loaded && elapsed > 2.4 && prog > .985) { prog = 1; draw(1); return ready(); }
    draw(prog); requestAnimationFrame(tick);
  })();
  function draw(p) {
    $('barfill').style.width = (p * 100) + '%';
    const el = $('pct'); if (el) el.textContent = Math.round(p * 100) + '%';
  }

  function prepTulips() {
    try { tulips = window.Tulips.init($('gl')); } catch (err) { console.error('tulips failed', err); }
  }

  function ready() {
    setTimeout(prepTulips, 50);
    ltext.textContent = 'tap the heart to open 💌';
    loader.classList.add('ready');
    seal.disabled = false;
    let opened = false;
    const open = async () => {
      if (opened) return; opened = true;
      removeEventListener('keydown', onKey);
      wantMusic = true; song.currentTime = 0; playSong();   // from the very beginning
      ltext.classList.add('hide');
      seal.classList.add('pop');
      env.classList.add('open');
      flash();
      await wait(1900);
      env.classList.add('gone');
      loader.classList.remove('show');
      await wait(650);
      $('login').classList.add('show');
      setTimeout(() => input.focus({ preventScroll: true }), 1000);
    };
    const onKey = e => { if (e.key === 'Enter' || e.key === ' ') open(); };
    seal.addEventListener('click', open);
    loader.addEventListener('click', open);
    addEventListener('keydown', onKey);
  }

  /* ---------- the question ---------- */
  const isBarry = s => /barry/i.test(s.trim());
  const wrongLines = ['hmm… try again 😏', 'nope 😭 think harder', 'hint: it\'s the same name twice 😂', 'shan. SHAN. type his name 🥺'];
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (started) return;
    if (isBarry(input.value)) { started = true; input.blur(); runShow(); return; }
    msg.textContent = wrongLines[Math.min(tries++, wrongLines.length - 1)];
    form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
    input.select();
  });

  /* ---------- the show ---------- */
  async function runShow() {
    const login = $('login'), bloom = $('bloom'), gg = $('goodgirl'), cap = $('caption');

    // the letter folds away in 3D, light blooms
    form.classList.add('flyaway'); flash();
    await wait(1000);
    login.classList.remove('show');
    bloom.classList.add('show');

    // dust swirls into a 3D heart
    window.FX.heart(3400);
    await wait(1700);
    gg.classList.add('in');
    await wait(4600);

    // heart detonates into light
    gg.classList.add('out'); flash();
    window.FX.burst();
    await wait(1100);
    bloom.classList.remove('show');

    // flowers for u hermosa + tulips
    if (!tulips) prepTulips();
    document.body.classList.add('tulips');
    cap.classList.add('in');
    await wait(1500);
    if (tulips) { $('gl').classList.add('on'); tulips.start(); }
    await wait(3600);
    cap.classList.add('top');
    await wait(3200);

    await typeOut('i lysm 😘');
    floatHearts();
  }

  async function typeOut(text) {
    const box = $('typed'), out = $('typedText');
    box.classList.add('on');
    for (const ch of Array.from(text)) {
      out.textContent += ch;
      await wait(ch === ' ' ? 260 : rand(170, 280));
    }
  }

  function floatHearts() {
    const wrap = $('hearts'), set = ['💕', '🤍', '💗', '🌷', '💖'];
    setInterval(() => {
      if (document.hidden) return;
      const h = document.createElement('span');
      h.className = 'heart';
      h.textContent = set[(Math.random() * set.length) | 0];
      h.style.left = rand(3, 94) + '%';
      h.style.fontSize = rand(18, 38) + 'px';
      h.style.setProperty('--dx', rand(-70, 70) + 'px');
      h.style.animationDuration = rand(6, 11) + 's';
      wrap.appendChild(h);
      setTimeout(() => h.remove(), 12000);
    }, 650);
  }
})();
