const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

document.getElementById("year").textContent = new Date().getFullYear();

// Theme toggle (remembers choice; falls back to system preference)
document.getElementById("theme-toggle").addEventListener("click", () => {
  const dark = root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
});

// Pointer effects: ruler needles follow the mouse and project panels tilt
if (matchMedia("(hover: hover)").matches && !calm.matches) {
  document.querySelectorAll(".section").forEach((section) => {
    const rule = section.querySelector(".rule");
    section.addEventListener("pointermove", (e) => {
      rule.style.setProperty("--mx", `${e.clientX - section.getBoundingClientRect().left}px`);
    });
  });
  document.querySelectorAll(".project").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const box = card.getBoundingClientRect();
      card.style.setProperty("--ry", `${((e.clientX - box.left) / box.width - 0.5) * 5}deg`);
      card.style.setProperty("--rx", `${((e.clientY - box.top) / box.height - 0.5) * -5}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    });
  });
}

// Reveal things as they scroll into view
const reveal = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("shown");
    reveal.unobserve(entry.target);
  });
}, { rootMargin: "0px 0px -8% 0px" });
document.querySelectorAll(".reveal, .bars").forEach((el) => reveal.observe(el));

// Underline the menu link for the section on screen
const menu = document.querySelectorAll('.nav-links a[href^="#"]');
const spy = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      menu.forEach((a) => a.classList.toggle("active", a.hash === `#${entry.target.id}`));
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
if (menu.length) document.querySelectorAll("main section").forEach((s) => spy.observe(s));

// Copy buttons on code samples
document.querySelectorAll(".code").forEach((block) => {
  if (!navigator.clipboard) return;
  const button = document.createElement("button");
  button.className = "copy";
  button.type = "button";
  button.textContent = "Copy";
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector("code").textContent);
      button.textContent = "Copied";
    } catch (e) {
      button.textContent = "Copy failed";
    }
    setTimeout(() => { button.textContent = "Copy"; }, 1600);
  });
  block.append(button);
});

// Sounds are made in the browser, start only after a click, and can be muted
const sound = (() => {
  let ctx = null;
  let out = null;
  let muted = false;
  try { muted = localStorage.getItem("sound") === "off"; } catch (e) {}
  const ready = () => {
    if (muted || !window.AudioContext) return false;
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  };
  const tone = (freq, { type = "sine", volume = 0.1, length = 0.2, delay = 0, drop = 1 } = {}) => {
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (drop !== 1) osc.frequency.exponentialRampToValueAtTime(freq * drop, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  };
  return {
    get muted() { return muted; },
    set muted(value) {
      muted = value;
      try { localStorage.setItem("sound", value ? "off" : "on"); } catch (e) {}
      if (ctx && value) ctx.suspend();
    },
    click() { if (ready()) { tone(1900, { type: "square", volume: 0.02, length: 0.018 }); tone(190, { volume: 0.13, length: 0.06, drop: 0.5 }); } },
    // Many tiny ticks, like the discs of a station board turning over
    flip() { if (ready()) for (let i = 0; i < 16; i++) tone(1500 + Math.random() * 1800, { type: "square", volume: 0.008, length: 0.012, delay: 0.03 + i * 0.024 + Math.random() * 0.012 }); },
    // Music box: a soft note with a quiet high overtone
    note(row) {
      if (!ready()) return;
      const freq = 349.23 * 2 ** (([0, 2, 4, 7, 9][row % 5] + 12 * Math.floor(row / 5)) / 12);
      tone(freq, { volume: 0.16, length: 1.3 });
      tone(freq * 4, { volume: 0.03, length: 0.35 });
    },
  };
})();

const mute = document.getElementById("mute");
const showMute = () => {
  mute.setAttribute("aria-pressed", sound.muted);
  mute.title = sound.muted ? "Sound is off" : "Sound is on";
};
mute.addEventListener("click", () => { sound.muted = !sound.muted; showMute(); });
showMute();
document.addEventListener("click", (e) => { if (e.target.closest("a, button")) sound.click(); });

// GitHub and Codeforces numbers. A nightly job updates the copy in the repository;
// the copy on the site is the fallback.
let activity = null;
const loadActivity = () => activity ??= (async () => {
  for (const url of ["https://raw.githubusercontent.com/Shashwatx7/portfolio/main/activity.json", "activity.json"]) {
    try {
      const reply = await fetch(url);
      if (reply.ok) return await reply.json();
    } catch (e) {}
  }
  return null;
})();
const DAY = 864e5;
const WINDOW = 35; // days shown, five weeks
const lastDays = (data) => Array.from({ length: WINDOW }, (_, i) => {
  const date = new Date(Date.parse(data.updated) - (WINDOW - 1 - i) * DAY);
  return { date, count: data.github[date.toISOString().slice(0, 10)] || 0 };
});
const sum = (numbers) => numbers.reduce((a, b) => a + b, 0);

// Intro: a flip-dot display. Each key shows a moving picture with the numbers under it.
const display = document.getElementById("dots");
if (display) {
  const COLS = 56;
  const ROWS = 28;
  const ctx = display.getContext("2d");
  const keys = [...document.querySelectorAll(".keys button")];
  const title = document.getElementById("caption-title");
  const text = document.getElementById("caption-text");
  const link = document.getElementById("caption-link");
  const stats = document.getElementById("caption-stats");
  const box = document.querySelector(".console");

  // 5 by 7 letters, one number per row
  const FONT = {
    H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], M: [17, 27, 21, 21, 17, 17, 17], S: [15, 16, 16, 14, 1, 1, 30],
    A: [14, 17, 17, 31, 17, 17, 17], W: [17, 17, 17, 21, 21, 21, 10], T: [31, 4, 4, 4, 4, 4, 4], O: [14, 17, 17, 17, 17, 17, 14], L: [16, 16, 16, 16, 16, 16, 31], V: [17, 17, 17, 17, 17, 10, 4], E: [31, 16, 16, 30, 16, 16, 31], D: [30, 17, 17, 17, 17, 17, 30],
    "'": [4, 4, 8, 0, 0, 0, 0], ",": [0, 0, 0, 0, 4, 4, 8],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2],
    5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  };
  const grid = new Uint8Array(COLS * ROWS); // 0 is navy, 1 is white, 2 is amber
  const dot = (x, y, color = 1) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < COLS && y < ROWS) grid[y * COLS + x] = color; };
  const fill = (x, y, w, h, color) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, color); };
  const frameBox = (x, y, w, h) => { fill(x, y, w, 1); fill(x, y + h - 1, w, 1); fill(x, y, 1, h); fill(x + w - 1, y, 1, h); };
  const line = (x1, y1, x2, y2) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); for (let i = 0; i <= n; i++) dot(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n); };
  const write = (word, x, y, scale = 1) => [...word].forEach((letter, i) => (FONT[letter] || []).forEach((row, j) => {
    for (let b = 0; b < 5; b++) if (row & (16 >> b)) fill(x + (i * 6 + b) * scale, y + j * scale, scale, scale);
  }));

  let data = null;
  // Each picture draws frame f, ten frames a second
  const scenes = {
    hello: {
      title: "Shashwat Sharma", text: "Third year, IIT Roorkee", go: "About me", href: "#about",
      stats: () => [[sum(lastDays(data).map((d) => d.count)), "GitHub contributions"], [sum(Object.values(data.codeforces)), "Codeforces problems"], [document.querySelectorAll(".posts li").length, "articles written"]],
      draw(f) {
        write("HI, I'M", 7, 2);
        write("SHASHWAT", 4, 11);
        for (let x = 0; x < COLS; x++) dot(x, 24 + Math.sin(x / 4 + f / 3) * 2, 2);
      },
    },
    github: {
      title: "GitHub", text: "Shashwatx7", go: "View profile", href: "https://github.com/Shashwatx7",
      stats() {
        const counts = lastDays(data).map((d) => d.count);
        return [[sum(counts), "contributions, 5 weeks"], [counts.filter(Boolean).length, "active days"], [Math.max(...counts), "on my busiest day"]];
      },
      // One bar a day for five weeks, the busiest day in amber
      draw(f) {
        if (!data) return;
        const counts = lastDays(data).map((d) => d.count);
        const most = Math.max(1, ...counts);
        const shown = calm.matches ? WINDOW : f;
        write(String(sum(counts.slice(0, shown))), 2, 1);
        fill(2, 27, 54, 1);
        counts.slice(0, shown).forEach((count, i) => { const h = Math.ceil((count / most) * 17); fill(3 + i * 1.5, 27 - h, 1, h, count === most ? 2 : 1); });
      },
    },
    codeforces: {
      title: "Codeforces", text: "snowman_7", go: "View profile", href: "https://codeforces.com/profile/snowman_7",
      stats() {
        const ratings = Object.keys(data.codeforces).map(Number);
        const easiest = Math.min(...ratings);
        const total = sum(Object.values(data.codeforces));
        return [[total, "problems solved"], [Math.max(...ratings), "hardest rating"], [total - data.codeforces[easiest], `rated above ${easiest}`]];
      },
      // One block a problem, easiest first, the harder ones in amber
      draw(f) {
        if (!data) return;
        const ratings = Object.keys(data.codeforces).map(Number).sort((a, b) => a - b);
        const solved = ratings.flatMap((rating) => Array(data.codeforces[rating]).fill(rating));
        const shown = calm.matches ? solved.length : Math.min(solved.length, f);
        write(String(shown), 2, 2, shown > 99 ? 1 : 2);
        write("SOLVED", 2, 20);
        solved.slice(-48).slice(0, shown).forEach((rating, i) => fill(31 + (i % 8) * 3, 2 + Math.floor(i / 8) * 3, 2, 2, rating > ratings[0] ? 2 : 1));
      },
    },
    email: {
      title: "Email", text: "Say hello", go: "Write to me", href: "mailto:hi@shashwatx.dev",
      stats: () => [["hi@shashwatx.dev", "my email address"]],
      draw(f) {
        frameBox(11, 7, 34, 20);
        const tip = calm.matches ? 17 : 17 + Math.round(Math.sin(f / 5) * 3);
        line(11, 7, 28, tip); line(44, 7, 27, tip);
        if (calm.matches || f % 10 < 6) fill(46, 2, 5, 5, 2);
      },
    },
  };

  const now = new Float32Array(COLS * ROWS);   // 0 is the navy side, 1 is the lit side
  const tint = new Uint8Array(COLS * ROWS).fill(1); // colour of the lit side
  const wait = new Float32Array(COLS * ROWS);  // ms before a disc may turn
  const poked = new Float64Array(COLS * ROWS); // discs turned by the pointer, until this time
  let current = "hello";
  let started = performance.now();
  let pitch = 8;
  let raf = 0;
  let last = 0;

  const paintDot = (i) => {
    const x = (i % COLS) * pitch;
    const y = Math.floor(i / COLS) * pitch;
    const side = now[i];
    const r = pitch * 0.43;
    ctx.fillStyle = "#000";
    ctx.fillRect(x, y, pitch, pitch);
    ctx.fillStyle = side <= 0.5 ? "#14213d" : tint[i] === 2 ? "#fca311" : "#fff";
    ctx.beginPath();
    ctx.ellipse(x + pitch / 2, y + pitch / 2, r, Math.max(0.6, r * Math.abs(Math.cos(Math.PI * side))), -0.5, 0, 7);
    ctx.fill();
  };
  const update = (time, dt) => {
    grid.fill(0);
    scenes[current].draw(Math.floor((time - started) / 100));
    for (let i = 0; i < grid.length; i++) {
      const goal = poked[i] > time ? +!grid[i] : +!!grid[i];
      if (grid[i] && grid[i] !== tint[i]) { tint[i] = grid[i]; paintDot(i); }
      if (now[i] === goal) { wait[i] = 0; continue; }
      if (wait[i] > 0) { wait[i] -= dt; continue; }
      now[i] = goal > now[i] ? Math.min(1, now[i] + dt / 110) : Math.max(0, now[i] - dt / 110);
      paintDot(i);
    }
  };
  const tick = (time) => {
    update(time, Math.min(time - last, 100));
    last = time;
    raf = requestAnimationFrame(tick);
  };
  const still = () => update(performance.now(), 1e6);

  const caption = () => {
    const scene = scenes[current];
    title.textContent = scene.title;
    text.textContent = scene.text;
    link.textContent = scene.go;
    link.href = scene.href;
    const rows = data || current === "email" ? scene.stats() : [];
    stats.replaceChildren(...rows.map(([value, label]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      if (rows.length === 1) row.className = "whole";
      dt.textContent = label;
      dd.textContent = value;
      row.append(dt, dd);
      return row;
    }));
  };

  const show = (name) => {
    current = name;
    started = performance.now() + (calm.matches ? 0 : 250);
    for (let i = 0; i < wait.length; i++) wait[i] = calm.matches ? 0 : (i % COLS) * 7 + Math.random() * 60;
    keys.forEach((key) => key.setAttribute("aria-pressed", key.dataset.scene === name));
    caption();
    if (calm.matches) still();
  };

  // Walk through the keys alone until the visitor presses one
  const order = keys.map((key) => key.dataset.scene);
  const tour = calm.matches ? 0 : setInterval(() => {
    if (document.hidden || box.matches(":hover, :focus-within")) return;
    show(order[(order.indexOf(current) + 1) % order.length]);
  }, 5500);
  keys.forEach((key, i) => key.addEventListener("click", () => {
    clearInterval(tour);
    document.querySelector(".caption").setAttribute("aria-live", "polite");
    show(key.dataset.scene);
    sound.flip();
    sound.note(i + 2);
  }));

  // Brush the discs with the pointer and they turn over, then turn back
  if (!calm.matches) display.addEventListener("pointermove", (e) => {
    const area = display.getBoundingClientRect();
    const px = ((e.clientX - area.left) / area.width) * COLS;
    const py = ((e.clientY - area.top) / area.height) * ROWS;
    for (let y = Math.floor(py) - 2; y <= py + 2; y++) for (let x = Math.floor(px) - 2; x <= px + 2; x++) {
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS || Math.hypot(x + 0.5 - px, y + 0.5 - py) > 1.9) continue;
      poked[y * COLS + x] = performance.now() + 700 + Math.random() * 900;
    }
  });

  new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    pitch = display.clientWidth / COLS;
    display.width = display.clientWidth * ratio;
    display.height = display.clientWidth * ratio * (ROWS / COLS);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    for (let i = 0; i < now.length; i++) paintDot(i);
    if (calm.matches) still();
  }).observe(display);
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(raf);
    if (!entry.isIntersecting || calm.matches) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }).observe(display);
  loadActivity().then((result) => { data = result; caption(); if (calm.matches) still(); });
}

// Activity: a music box. Every contribution or solved problem is a hole in a paper tape.
const tape = document.getElementById("tape");
if (tape) {
  const section = document.getElementById("activity");
  const intro = document.getElementById("tape-intro");
  const readout = document.getElementById("tape-now");
  const play = document.getElementById("tape-play");
  const sources = [...section.querySelectorAll("[data-tape]")];
  const ctx = tape.getContext("2d");
  const ROWS = 12;
  const SPEED = 7; // columns a second
  const TUNE = [0, 2, 4, 3, 5, 4, 6, 7, 6, 4, 5, 3, 2, 1];
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const dayName = (date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  let data = null;
  let columns = []; // { row, group } or { row: -1 } for blank paper
  let groups = [];  // { label, detail, start, count }
  let at = 0;       // the column under the read head
  let target = null; // where the tape is gliding to
  let playing = false;
  let drag = null;
  let hits = new Map();
  let size = { w: 0, h: 0, col: 20 };
  let frame = 0;
  let last = 0;

  const punch = (list) => {
    columns = [];
    groups = [];
    list.forEach((item, g) => {
      if (!item.count) { columns.push({ row: -1, group: -1 }); return; }
      groups.push({ ...item, start: columns.length });
      for (let i = 0; i < item.count; i++) columns.push({ row: Math.min(ROWS - 1, item.base + TUNE[i % TUNE.length]), group: groups.length - 1 });
      columns.push({ row: -1, group: -1 }, { row: -1, group: -1 });
    });
  };
  const tapes = {
    github() {
      const days = lastDays(data);
      const first = days.findIndex((day) => day.count);
      punch(days.slice(Math.max(0, first)).map(({ date, count }) => ({ count, base: date.getUTCDay() % 5, label: dayName(date), detail: plural(count, "contribution") })));
      intro.textContent = "Each hole is one GitHub contribution. Press play to hear my last five weeks.";
      return `${plural(sum(days.map((d) => d.count)), "contribution")} on ${plural(groups.length, "day")}`;
    },
    codeforces() {
      const ratings = Object.keys(data.codeforces).map(Number).sort((a, b) => a - b);
      punch(ratings.map((rating) => ({ count: data.codeforces[rating], base: Math.min(ROWS - 1, Math.round((rating - 800) / 100)), label: `Rated ${rating}`, short: String(rating), detail: `${data.codeforces[rating]} solved` })));
      intro.textContent = "Each hole is one Codeforces problem I solved. Harder problems start on higher notes.";
      return `${plural(sum(Object.values(data.codeforces)), "problem")} solved`;
    },
  };

  const headX = () => Math.min(size.w * 0.5, 620);
  const rowY = (row) => 52 + (ROWS - 1 - row) * ((size.h - 128) / (ROWS - 1));
  const strike = (i) => {
    const column = columns[i];
    if (!column || column.row < 0) return;
    hits.set(i, performance.now());
    sound.note(column.row);
    const group = groups[column.group];
    readout.textContent = `${group.label}: ${group.detail}`;
  };

  const draw = () => {
    const { w, h, col } = size;
    const time = performance.now();
    const x0 = headX() - at * col;
    ctx.clearRect(0, 0, w, h);
    const from = Math.max(0, x0 - col * 2);
    const to = Math.min(w, x0 + (columns.length + 1) * col);
    ctx.fillStyle = "#e5e5e5";
    ctx.fillRect(from, 10, to - from, h - 20);
    ctx.fillStyle = "#b3b8c2";
    for (let row = 0; row < ROWS; row++) ctx.fillRect(from, rowY(row), to - from, 1);

    const firstCol = Math.max(-2, Math.floor((from - x0) / col));
    const lastCol = Math.ceil((to - x0) / col);
    ctx.fillStyle = "#000";
    for (let i = firstCol; i < lastCol; i++) for (const y of [22, h - 22]) {
      ctx.beginPath();
      ctx.arc(x0 + (i + 0.5) * col, y, 2.6, 0, 7);
      ctx.fill();
    }
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    groups.forEach((group) => {
      const x = x0 + group.start * col;
      if (x > w || x < -300) return;
      ctx.fillStyle = "#000";
      ctx.fillRect(x - 1, 34, 2, h - 68);
      // On short runs the full date would touch the next one, so print something shorter
      const room = (group.count + 1.4) * col;
      const label = ctx.measureText(group.label).width < room ? group.label : group.short ?? String(group.count);
      ctx.fillText(label, x + 7, h - 38);
    });
    const radius = Math.min(col * 0.33, 7);
    for (let i = Math.max(0, firstCol); i < Math.min(columns.length, lastCol); i++) {
      const { row } = columns[i];
      if (row < 0) continue;
      const x = x0 + i * col + col / 2;
      const age = (time - (hits.get(i) ?? -1e9)) / 600;
      ctx.fillStyle = age < 1 ? "#fca311" : "#000";
      ctx.beginPath();
      ctx.arc(x, rowY(row), age < 1 ? radius * (1.7 - 0.7 * age) : radius, 0, 7);
      ctx.fill();
      if (age < 1) {
        ctx.strokeStyle = `rgba(20,33,61,${1 - age})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, rowY(row), radius + age * 26, 0, 7);
        ctx.stroke();
      }
    }

    // Read head: a steel bar with one tooth per note; the tooth jumps when it is struck
    const hx = headX();
    ctx.fillStyle = "#14213d";
    ctx.fillRect(hx - 9, 0, 18, h);
    for (let row = 0; row < ROWS; row++) {
      let jump = 0;
      hits.forEach((when, i) => { if (columns[i]?.row === row) jump = Math.max(jump, 1 - (time - when) / 260); });
      ctx.fillStyle = jump > 0 ? "#fca311" : "#e5e5e5";
      const width = 10 + jump * 16;
      ctx.fillRect(hx - width / 2, rowY(row) - 2.5, width, 5);
    }
    hits.forEach((when, i) => { if (time - when > 600) hits.delete(i); });
  };

  const moveTo = (next) => {
    next = Math.min(columns.length, Math.max(-1, next));
    const a = Math.min(at, next);
    const b = Math.max(at, next);
    if (target === null) for (let i = Math.ceil(a - 0.5); i <= Math.floor(b - 0.5); i++) if (i + 0.5 !== at) strike(i);
    at = next;
  };
  const stop = () => { playing = false; play.textContent = "Play"; };
  const tick = (time) => {
    const dt = Math.min((time - last) / 1000, 0.2);
    last = time;
    if (playing) {
      moveTo(at + dt * SPEED);
      if (at >= columns.length) { stop(); target = -1; }
    } else if (target !== null) {
      at += (target - at) * Math.min(1, dt * 4);
      if (Math.abs(target - at) < 0.02) { at = target; target = null; }
    }
    draw();
    frame = playing || drag || target !== null || hits.size ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const load = (name) => {
    stop();
    hits.clear();
    sources.forEach((button) => button.setAttribute("aria-pressed", button.dataset.tape === name));
    readout.textContent = tapes[name]();
    at = calm.matches ? -1 : -Math.ceil(size.w / size.col); // the paper feeds in from the right
    target = calm.matches ? null : -1;
    draw();
    wake();
  };
  sources.forEach((button) => button.addEventListener("click", () => load(button.dataset.tape)));

  play.addEventListener("click", () => {
    if (playing) { stop(); return; }
    if (target !== null || at >= columns.length - 1) at = -1;
    target = null;
    playing = true;
    play.textContent = "Stop";
    if (sound.muted) readout.textContent = "Sound is off. Turn it on with the speaker button at the top.";
    wake();
  });

  // Pull the tape by hand, forwards or backwards
  tape.addEventListener("pointerdown", (e) => {
    if (!columns.length) return;
    stop();
    target = null;
    drag = { x: e.clientX, at };
    tape.setPointerCapture(e.pointerId);
    wake();
  });
  tape.addEventListener("pointermove", (e) => { if (drag) moveTo(drag.at - (e.clientX - drag.x) / size.col); });
  const drop = () => { drag = null; };
  tape.addEventListener("pointerup", drop);
  tape.addEventListener("pointercancel", drop);

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    size = { w: tape.clientWidth, h: tape.clientHeight, col: tape.clientWidth < 600 ? 16 : 22 };
    tape.width = size.w * ratio;
    tape.height = size.h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (columns.length) draw();
  };
  new IntersectionObserver(async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    data = await loadActivity();
    if (!data) { section.hidden = true; return; }
    resize();
    new ResizeObserver(resize).observe(tape);
    load("github");
  }, { threshold: 0.3 }).observe(tape);
  // Stop the music when the tape is scrolled away
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && playing) stop(); }).observe(tape);
}
