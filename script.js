{
const $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)');

/* ---- top bar: the wheel rolls along while you scroll ---- */
const wheel = $('roll'), menu = $('menu');
let due = false;
addEventListener('scroll', () => {
  if (due || calm.matches) return;
  due = true;
  requestAnimationFrame(() => { due = false; wheel.style.rotate = scrollY / 3 + 'deg'; });
}, { passive: true });
menu.addEventListener('click', e => { if (e.target.closest('a')) menu.open = false; });
document.addEventListener('click', e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') menu.open = false; });

/* ---- lands: a row of pictures you can swipe, click or step through ---- */
const film = $('film'), shots = [...film.children], lands = $('lands'), prev = $('prev'), next = $('next');
let at = -1;
const start = i => shots[i].offsetLeft - shots[0].offsetLeft;
const look = () => {
  const x = film.scrollLeft, end = x >= film.scrollWidth - film.clientWidth - 4;
  let best = 0;
  shots.forEach((s, i) => { if (Math.abs(start(i) - x) < Math.abs(start(best) - x)) best = i; });
  if (end) best = shots.length - 1;
  prev.disabled = x < 4; next.disabled = end;
  if (best !== at) { at = best; lands.style.backgroundColor = shots[at].dataset.c; }
};
let goal = -1, rest = 0;                                  // quick clicks add up, even while it is still moving
const step = d => {
  goal = Math.max(0, Math.min(shots.length - 1, (goal < 0 ? at : goal) + d));
  clearTimeout(rest); rest = setTimeout(() => { goal = -1; }, 700);
  film.scrollTo({ left: start(goal), behavior: calm.matches ? 'auto' : 'smooth' });
};
film.addEventListener('scroll', look, { passive: true });
prev.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
film.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
});
addEventListener('resize', look);
look();

/* ---- the small game: roll, jump, hold to jump higher ---- */
const toy = $('toy'), cv = $('run'), g = cv.getContext('2d'), startBtn = $('start'), hint = $('hint'), scoreBox = $('score'), seedsEl = $('seeds');
const H = 520, GROUND = 382, FRAME = 24, SIZE = .32;      // the strip is always 520 units high
const art = {};
for (const n of ['run-far', 'run-mid', 'run-near', 'run-front', 'run-hamster', 'cloud-0', 'cloud-1', 'cloud-2', 'ui-seed', 'critter-snail']) {
  art[n] = new Image();
  art[n].onload = () => { if (!live) paint(); };
  art[n].src = 'img/' + n + '.webp';
}
let W = 900, k = 1, live = false, playing = false, seen = false, last = 0, raf = 0;
let dist = 300, speed = 70, y = 0, vy = 0, hold = 0, down = false, spin = 0, seeds = 0, bump = 0, nextAt = 0, squash = 0;
let things = [], bits = [], easy = true;

const fit = () => {
  const r = toy.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
  k = cv.height / H; W = cv.width / k;
  if (!live) paint();
};
const heroX = () => Math.max(96, Math.min(300, W * .24));

const strip = (n, s, top, shift) => {                     // one looping layer of the landscape
  const i = art[n]; if (!i.naturalWidth) return;
  const w = i.naturalWidth * s, h = i.naturalHeight * s;
  for (let x = -((shift % w) + w) % w; x < W; x += w - .5) g.drawImage(i, x, top, w, h);
};
const paint = () => {
  g.setTransform(k, 0, 0, k, 0, 0);
  g.clearRect(0, 0, W, H); g.globalAlpha = 1;             // the sky is the page behind it
  for (let c = 0; c < 5; c++) {
    const i = art['cloud-' + c % 3], span = W + 500;
    if (i.naturalWidth) g.drawImage(i, ((c * 430 - dist * .06) % span + span) % span - 260, 20 + (c * 53) % 90, i.naturalWidth * .5, i.naturalHeight * .5);
  }
  strip('run-far', .62, 62, dist * .12);
  strip('run-mid', .6, 24, dist * .35);
  strip('run-near', .8, 214, dist);
  for (const t of things) {
    const x = t.x - dist + heroX();
    if (x < -120 || x > W + 120) continue;
    if (t.snail) {
      const i = art['critter-snail'];
      if (i.naturalWidth) { g.save(); g.translate(x, GROUND + 6); g.scale(1, 1 + Math.sin(dist * .03 + t.x) * .04); g.drawImage(i, -46, -88, 92, 92); g.restore(); }
    } else if (!t.got && art['ui-seed'].naturalWidth) {
      const sy = GROUND - t.y + Math.sin(dist * .02 + t.x) * 4;
      g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(x, sy, 27, 0, 7); g.fill();
      g.drawImage(art['ui-seed'], x - 20, sy - 20, 40, 40);
    }
  }
  g.fillStyle = 'rgba(40,25,10,.26)'; g.beginPath();
  g.ellipse(heroX(), GROUND + 5, 48 * (1 - Math.min(.6, y / 420)), 9, 0, 0, 7); g.fill();
  const h = art['run-hamster'];
  if (h.naturalWidth) {
    const f = Math.floor(spin) % FRAME, w = h.naturalWidth / 6, hh = h.naturalHeight / 4, s = SIZE * 540 / hh;
    g.save(); g.translate(heroX(), GROUND + 9 - y); g.rotate(Math.max(-.22, Math.min(.22, -vy * .00022)));
    g.scale(1 + squash * .16, 1 - squash * .16);
    if (bump > 0 && Math.floor(bump * 14) % 2) g.globalAlpha = .45;
    g.drawImage(h, f % 6 * w, Math.floor(f / 6) * hh, w, hh, -w * s / 2, -hh * s * .966, w * s, hh * s); g.restore();
  }
  for (const b of bits) { g.globalAlpha = Math.max(0, b.t * 2); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  strip('run-front', .5, H - 142, dist * 1.45);
};
const puff = (n, c, x, py) => { for (let i = 0; i < n; i++) bits.push({ x, y: py, vx: (Math.random() - .6) * 240, vy: -Math.random() * 220, r: 3 + Math.random() * 5, t: .5, c }); };

const lay = () => {                                       // put the next seeds and snails on the road
  while (nextAt < dist + W + 400) {
    const kind = easy ? 1 : Math.random(), x = nextAt; easy = false;   // the first ones lie on the road
    if (kind < .38) { things.push({ x: x + 130, snail: 1 }); for (let i = 0; i < 5; i++) things.push({ x: x + 10 + i * 60, y: 90 + Math.sin(i / 4 * Math.PI) * 120 }); nextAt += 520; }
    else if (kind < .7) { for (let i = 0; i < 5; i++) things.push({ x: x + i * 58, y: 190 + Math.sin(i / 4 * Math.PI) * 90 }); nextAt += 500; }
    else { for (let i = 0; i < 4; i++) things.push({ x: x + i * 58, y: 60 }); nextAt += 400; }
  }
  things = things.filter(t => t.x > dist - 500);
};
const jump = () => { if (y <= 0) { vy = 690; hold = .3; squash = -.7; puff(6, '#efdcae', heroX() - 20, GROUND); } };

const tick = now => {
  raf = 0; if (!live) return;
  const dt = Math.min(.033, (now - last) / 1000 || .016); last = now;
  const want = playing ? Math.min(560, 340 + (dist - began) * .006) * (bump > 0 ? .5 : 1) : 70;
  speed += (want - speed) * Math.min(1, dt * 4);
  dist += speed * dt; spin += speed * dt / 268 * FRAME;   // 268 units = once round the wheel
  if (y > 0 || vy > 0) {
    const soft = down && hold > 0 && vy > 0; hold -= dt;
    vy -= (soft ? 700 : 2300) * dt; y += vy * dt;
    if (y <= 0) { y = 0; vy = 0; squash = 1; puff(5, '#efdcae', heroX(), GROUND); if (down && playing) down = false; }
  }
  squash += (0 - squash) * Math.min(1, dt * 11);
  bump -= dt;
  if (playing) {
    lay();
    for (const t of things) {
      const dx = t.x - dist;
      if (t.snail) {
        if (bump <= 0 && !t.hit && Math.abs(dx) < 62 && y < 58) { t.hit = 1; bump = .9; seeds = Math.max(0, seeds - 3); seedsEl.textContent = seeds; puff(10, '#5b3417', heroX(), GROUND - 60); }
      } else if (!t.got && Math.abs(dx) < 50 && t.y > y - 14 && t.y < y + 156) { t.got = 1; seeds++; seedsEl.textContent = seeds; puff(5, '#ffd34a', heroX() + dx, GROUND - t.y); }
    }
  }
  for (const b of bits) { b.x += (b.vx - speed * .4) * dt; b.y += b.vy * dt; b.vy += 700 * dt; b.t -= dt; }
  bits = bits.filter(b => b.t > 0);
  paint(); raf = requestAnimationFrame(tick);
};
let began = 0;
const wake = () => {                                      // only runs while you can see it
  const on = seen && !document.hidden && (playing || !calm.matches);
  if (on === live) return;
  live = on; if (live) { last = performance.now(); if (!raf) raf = requestAnimationFrame(tick); }
};
const play = () => {
  playing = true; toy.classList.add('on'); began = dist; seeds = 0; seedsEl.textContent = 0; things = []; bits = []; nextAt = dist + Math.max(W * .8, 620); easy = true; bump = 0;
  startBtn.hidden = true; startBtn.style.display = 'none'; scoreBox.hidden = false; hint.textContent = 'Hold for a higher jump. Mind the snails.';
  toy.focus({ preventScroll: true }); seen = true; wake();
};
const stop = () => {
  playing = false; toy.classList.remove('on'); down = false; things = [];
  startBtn.hidden = false; startBtn.style.display = ''; startBtn.textContent = 'Roll again';
  hint.textContent = seeds ? 'You brought home ' + seeds + (seeds === 1 ? ' seed.' : ' seeds.') : 'Space or tap to jump. Hold it to jump higher.';
  wake(); if (!live) paint();
};
startBtn.addEventListener('click', e => { e.stopPropagation(); play(); });
toy.addEventListener('pointerdown', e => { if (playing && !e.target.closest('button')) { down = true; jump(); } });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { down = false; });
toy.addEventListener('contextmenu', e => { if (playing) e.preventDefault(); });
toy.addEventListener('keydown', e => {
  if (e.target === startBtn) return;
  if (e.key === 'Escape' && playing) { stop(); return; }
  if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); if (!playing) play(); else if (!e.repeat) { down = true; jump(); } }
});
addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'ArrowUp') down = false; });
const watch = new IntersectionObserver(es => { seen = es[0].isIntersecting; if (!seen && playing) stop(); wake(); }, { threshold: .05 });
watch.observe(toy);
document.addEventListener('visibilitychange', wake);
const size = new ResizeObserver(fit); size.observe(toy);
fit();

/* ---- download: which version is the newest is read from GitHub, by way of api/latest ---- */
const plain = s => s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]*>|\*\*|__|`/g, '').replace(/^\s*([-*+]|\d+\.)\s+/, '').trim();
fetch('/api/latest').then(r => r.json()).then(d => {
  if (!d.version) return;
  const v = 'v' + d.version, lines = (d.notes || '').split('\n').filter(l => l.trim() && !/^\s*(#|\*\*Full Changelog)/.test(l)).map(plain).filter(Boolean).slice(0, 8);
  for (const e of document.querySelectorAll('[data-version]')) { const b = document.createElement('b'); b.textContent = v; e.replaceChildren(b, '. '); }
  const facts = ['Version ' + d.version];
  if (d.file) { $('get').href = d.file.url; facts.push(Math.round(d.file.size / 1e6) + ' MB'); }
  if (d.date) facts.push(new Date(d.date).toLocaleDateString('en', { year: 'numeric', month: 'long', day: 'numeric' }));
  $('facts').textContent = facts.join(', ') + '. For Windows 10 and newer, 64 bit.';
  $('freshv').textContent = 'New in ' + v;
  $('freshl').replaceChildren(...lines.map(l => { const li = document.createElement('li'); li.textContent = l; return li; }));
  $('fresh').hidden = !lines.length;
}).catch(() => {});                                       // without an answer the button still leads to the newest release
}
