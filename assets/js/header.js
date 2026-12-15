/* Home header: typed title + pixel wave field that reacts to the pointer. */
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- typed title ---------- */
  const nameEl = document.getElementById('typed-name');
  if (nameEl) {
    const FINAL = 'ghost.in.the.hub';
    const ORIGIN = 'ghost.in.the.shell';   // the inspiration; gets corrected to FINAL
    const STEM = 'ghost.in.the.';
    const textEl = nameEl.querySelector('.typed-text');

    const show = str => {
      textEl.innerHTML = str.replace(/\./g, '<span>.</span>');
    };
    const wait = ms => new Promise(r => setTimeout(r, ms));

    async function typeTo(target, from) {
      for (let i = from.length + 1; i <= target.length; i++) {
        show(target.slice(0, i));
        await wait(70 + Math.random() * 90);
      }
    }
    async function eraseTo(current, keep) {
      for (let i = current.length - 1; i >= keep.length; i--) {
        show(current.slice(0, i));
        await wait(45);
      }
    }

    async function loop() {
      for (;;) {
        show('');
        await wait(500);
        await typeTo(ORIGIN, '');
        await wait(1300);
        await eraseTo(ORIGIN, STEM);
        await wait(300);
        await typeTo(FINAL, STEM);
        await wait(7000);
        await eraseTo(FINAL, '');
        await wait(400);
      }
    }

    if (reduced) show(FINAL); else loop();
  }

  /* ---------- pixel wave field ---------- */
  const host = document.querySelector('.intro');
  const canvas = document.getElementById('pixel-field');
  if (!host || !canvas) return;

  const CELL = 5;            // CSS px per pixel-cell (small = high-res)
  const DAMPING = 0.986;
  const ctx = canvas.getContext('2d');
  let cols = 0, rows = 0, cur, prev, noise, image;
  let last = null;           // last pointer cell
  let running = false, visible = true, raf = 0;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    cols = Math.ceil(w / CELL) + 2;
    rows = Math.ceil(h / CELL) + 2;
    canvas.width = cols;
    canvas.height = rows;
    // the canvas has a 1-cell border outside the visible area so edges stay calm
    canvas.style.width = cols * CELL + 'px';
    canvas.style.height = rows * CELL + 'px';
    canvas.style.left = -CELL + 'px';
    canvas.style.top = -CELL + 'px';
    cur = new Float32Array(cols * rows);
    prev = new Float32Array(cols * rows);
    noise = new Float32Array(cols * rows);
    for (let i = 0; i < noise.length; i++) noise[i] = Math.random();
    image = ctx.createImageData(cols, rows);
    for (let i = 3; i < image.data.length; i += 4) image.data[i] = 255;
    draw();
  }

  function poke(cx, cy, strength, radius) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx, y = cy + dy;
        if (x < 1 || y < 1 || x >= cols - 1 || y >= rows - 1) continue;
        const d = Math.hypot(dx, dy);
        if (d > radius) continue;
        const i = y * cols + x;
        cur[i] = Math.max(-2.5, Math.min(2.5, cur[i] + strength * (1 - d / (radius + 1))));
      }
    }
  }

  function step() {
    for (let y = 1; y < rows - 1; y++) {
      let i = y * cols + 1;
      for (let x = 1; x < cols - 1; x++, i++) {
        prev[i] = ((cur[i - 1] + cur[i + 1] + cur[i - cols] + cur[i + cols]) * 0.5 - prev[i]) * DAMPING;
      }
    }
    const t = cur; cur = prev; prev = t;
  }

  function draw() {
    const d = image.data;
    for (let i = 0, p = 0; i < cur.length; i++, p += 4) {
      const v = cur[i];
      const base = 13 + noise[i] * 9;              // resting pixel texture
      let r = base, g = base, b = base + 1;
      if (v > 0) {
        const a = v > 1 ? 1 : v;                   // crest: toward accent red
        r += (255 - r) * a * 0.85;
        g += (45 - g) * a * 0.85;
        b += (85 - b) * a * 0.85;
        if (v > 1) {                               // hot crest: toward pink-white
          const h = Math.min(1, (v - 1) * 0.8);
          g += (170 - g) * h;
          b += (190 - b) * h;
        }
      } else if (v < 0) {
        const a = v < -1 ? 1 : -v;                 // trough: sink into the background
        r *= 1 - a * 0.7; g *= 1 - a * 0.7; b *= 1 - a * 0.7;
      }
      d[p] = r; d[p + 1] = g; d[p + 2] = b;
    }
    ctx.putImageData(image, 0, 0);
  }

  let acc = 0, then = 0, nextDrop = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!then) then = now;
    acc += Math.min(100, now - then);
    then = now;
    if (now > nextDrop) {                          // idle life: a soft drop now and then
      poke(1 + Math.floor(Math.random() * (cols - 2)), 1 + Math.floor(Math.random() * (rows - 2)), 0.9, 2);
      nextDrop = now + 700 + Math.random() * 1600;
    }
    let n = 0;
    while (acc >= 8 && n < 6) { step(); acc -= 8; n++; }   // ~2 sim steps per 60Hz frame
    draw();
  }
  function start() { if (!running && visible && !document.hidden) { running = true; then = 0; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  function onPointer(e) {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / CELL);
    const y = Math.floor((e.clientY - rect.top) / CELL);
    if (last) {
      const dist = Math.hypot(x - last.x, y - last.y);
      const steps = Math.max(1, Math.ceil(dist / 2));
      const strength = Math.min(0.85, 0.2 + dist * 0.05);
      for (let s = 1; s <= steps; s++) {
        poke(Math.round(last.x + (x - last.x) * s / steps), Math.round(last.y + (y - last.y) * s / steps), strength, 2);
      }
    }
    last = { x, y };
  }

  resize();
  window.addEventListener('resize', resize);
  if (reduced) return;                             // static pixel texture only

  host.addEventListener('pointermove', onPointer);
  host.addEventListener('pointerleave', () => { last = null; });
  host.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    poke(Math.floor((e.clientX - rect.left) / CELL), Math.floor((e.clientY - rect.top) / CELL), 2.2, 3);
  });
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    visible ? start() : stop();
  }).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
})();
