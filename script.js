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

// Paint buttons change the colour set (remembered between pages)
const paints = [...document.querySelectorAll('input[name="paint"]')];
const painted = paints.find((input) => input.value === root.dataset.paint) || paints[0];
paints.forEach((input) => {
  input.checked = input === painted;
  input.addEventListener("change", () => {
    root.dataset.paint = input.value;
    try { localStorage.setItem("paint", input.value); } catch (e) {}
  });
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

// Hero: a small Kubernetes simulation. Crash pods or nodes and it heals itself.
const cluster = document.getElementById("cluster");
if (cluster) {
  const $ = (id) => document.getElementById(id);
  const board = cluster.querySelector(".board");
  const canvas = cluster.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const gateway = cluster.querySelector(".gateway");
  const nodes = [...cluster.querySelectorAll(".bay")].map((bay, i) => ({
    name: `node-${i + 1}`, bay, slots: [...bay.querySelectorAll(".slot")], down: false,
  }));
  const MAX = 12;
  let want = 6;
  let pods = [];
  let served = 0;

  const say = (text) => { $("event").textContent = text; };
  const podName = () => Array.from({ length: 5 }, () => "bcdfghjklmnpqrstvwxz2456789"[Math.floor(Math.random() * 27)]).join("");
  const running = () => pods.filter((pod) => pod.ready);

  const status = () => {
    $("ready").textContent = `${running().length} of ${want}`;
    $("want").textContent = want;
    $("fewer").disabled = want === 1;
    $("more").disabled = want === MAX;
    $("crash-node").disabled = nodes.filter((node) => !node.down).length < 2;
  };

  const remove = (pod) => {
    pods = pods.filter((other) => other !== pod);
    clearTimeout(pod.timer);
    const focused = pod.el === document.activeElement;
    pod.el.remove();
    if (focused && pods.length) pods[0].el.focus();
  };

  const start = (node, slot) => {
    const pod = { name: podName(), node, ready: false, el: document.createElement("button") };
    pod.el.type = "button";
    pod.el.className = "pod";
    pod.el.textContent = pod.name;
    pod.el.setAttribute("aria-label", `Crash pod ${pod.name} on ${node.name}`);
    pod.el.addEventListener("click", () => {
      burst(pod);
      remove(pod);
      status();
      say(`Pod ${pod.name} crashed.`);
      setTimeout(() => heal(`Pod ${pod.name} crashed.`), 450);
    });
    pod.timer = setTimeout(() => {
      pod.ready = true;
      pod.el.classList.add("ready");
      status();
    }, 700 + Math.random() * 500);
    slot.append(pod.el);
    pods.push(pod);
    return pod;
  };

  // The control loop: compare what is running with what was asked for, then fix the gap
  const heal = (reason) => {
    const started = [];
    while (pods.length > want) remove(pods[pods.length - 1]);
    while (pods.length < want) {
      const count = (node) => pods.filter((pod) => pod.node === node).length;
      const node = nodes.filter((n) => !n.down && count(n) < n.slots.length).sort((a, b) => count(a) - count(b))[0];
      if (!node) break;
      started.push(start(node, node.slots.find((slot) => !slot.firstChild)));
    }
    status();
    const waiting = want - pods.length;
    const result = waiting ? `No room for ${waiting} pod${waiting > 1 ? "s" : ""} yet.`
      : started.length === 1 ? `Started ${started[0].name} on ${started[0].node.name}.`
      : started.length ? `Started ${started.length} new pods.` : "";
    if (reason) say(`${reason} ${result}`.trim());
  };

  const scale = (by) => {
    want = Math.min(MAX, Math.max(1, want + by));
    heal(`Scaled to ${want}.`);
  };
  $("fewer").addEventListener("click", () => scale(-1));
  $("more").addEventListener("click", () => scale(1));

  $("crash-node").addEventListener("click", () => {
    const up = nodes.filter((node) => !node.down);
    if (up.length < 2) return;
    // Pick the busiest node, so there is something to see
    const load = (node) => pods.filter((pod) => pod.node === node).length;
    const node = up.sort((a, b) => load(b) - load(a) || Math.random() - 0.5)[0];
    node.down = true;
    node.bay.classList.add("down");
    pods.filter((pod) => pod.node === node).forEach((pod) => { burst(pod); remove(pod); });
    status();
    say(`${node.name} went down.`);
    setTimeout(() => heal(`${node.name} went down.`), 700);
    setTimeout(() => {
      node.down = false;
      node.bay.classList.remove("down");
      heal(`${node.name} is back.`);
    }, 7000);
  });

  // Traffic: each request travels from the service, along the wires, to a running pod
  let dots = [];
  let shards = [];
  let wires = null;
  let colour = {};
  let spikeUntil = 0;
  let nextDot = 0;
  let last = 0;
  let frame = 0;

  const measure = () => {
    const box = board.getBoundingClientRect();
    const scaleBy = Math.min(devicePixelRatio || 1, 2);
    canvas.width = box.width * scaleBy;
    canvas.height = box.height * scaleBy;
    ctx.setTransform(scaleBy, 0, 0, scaleBy, 0, 0);
    const g = gateway.getBoundingClientRect();
    const top = nodes[0].bay.getBoundingClientRect().top - box.top;
    const gy = g.bottom - box.top;
    wires = {
      gx: g.left + g.width / 2 - box.left, gy, bus: (gy + top) / 2,
      rails: nodes.map((node) => node.bay.getBoundingClientRect().left - box.left + 9),
      stops: nodes.map((node) => node.slots.map((slot) => {
        const s = slot.getBoundingClientRect();
        return { x: s.left - box.left, y: s.top - box.top + s.height / 2, w: s.width, h: s.height };
      })),
    };
    dots = [];
    const css = getComputedStyle(root);
    colour = { key: css.getPropertyValue("--glow").trim(), wire: "rgba(255,255,255,.3)" };
    draw(0);
  };
  const stopOf = (pod) => wires.stops[nodes.indexOf(pod.node)][pod.node.slots.indexOf(pod.el.parentElement)];

  const route = (pod) => {
    const rail = wires.rails[nodes.indexOf(pod.node)];
    const stop = stopOf(pod);
    return [[wires.gx, wires.gy], [wires.gx, wires.bus], [rail, wires.bus], [rail, stop.y], [stop.x, stop.y]];
  };
  const pointAt = (path, distance) => {
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1];
      const [bx, by] = path[i];
      const length = Math.hypot(bx - ax, by - ay);
      if (distance <= length) {
        const t = length ? distance / length : 1;
        return [ax + (bx - ax) * t, ay + (by - ay) * t];
      }
      distance -= length;
    }
    return null;
  };

  function burst(pod) {
    if (calm.matches || !wires) return;
    const s = stopOf(pod);
    for (let i = 0; i < 16; i++) {
      shards.push({
        x: s.x + Math.random() * s.w, y: s.y + (Math.random() - 0.5) * s.h,
        vx: (Math.random() - 0.5) * 420, vy: -80 - Math.random() * 260,
        size: 4 + Math.random() * 9, turn: Math.random() * 6, life: 1, hot: i % 3 === 0,
      });
    }
  }

  const draw = (dt) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.strokeStyle = colour.wire;
    ctx.beginPath();
    ctx.moveTo(wires.gx, wires.gy);
    ctx.lineTo(wires.gx, wires.bus);
    ctx.moveTo(Math.min(...wires.rails, wires.gx), wires.bus);
    ctx.lineTo(Math.max(...wires.rails, wires.gx), wires.bus);
    nodes.forEach((node, n) => {
      if (node.down) return;
      const stops = wires.stops[n];
      ctx.moveTo(wires.rails[n], wires.bus);
      ctx.lineTo(wires.rails[n], stops[stops.length - 1].y);
      stops.forEach((stop) => { ctx.moveTo(wires.rails[n], stop.y); ctx.lineTo(stop.x, stop.y); });
    });
    ctx.stroke();

    ctx.strokeStyle = colour.key;
    ctx.lineWidth = 6;
    dots = dots.filter((dot) => {
      if (!pods.includes(dot.pod)) return false;
      dot.at += dt * 430;
      const head = pointAt(dot.path, dot.at);
      if (!head) {
        served++;
        $("served").textContent = served;
        dot.pod.el.animate([{ backgroundColor: colour.key }, {}], 350);
        return false;
      }
      ctx.beginPath();
      ctx.moveTo(...pointAt(dot.path, Math.max(0, dot.at - 14)));
      ctx.lineTo(...pointAt(dot.path, Math.max(0, dot.at - 7)));
      ctx.lineTo(...head);
      ctx.stroke();
      return true;
    });

    shards = shards.filter((s) => {
      s.life -= dt * 1.5;
      if (s.life <= 0) return false;
      s.vy += 900 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      ctx.save();
      ctx.globalAlpha = s.life;
      ctx.translate(s.x, s.y);
      ctx.rotate(s.turn + s.life * 5);
      ctx.fillStyle = s.hot ? colour.key : "#f4f6f8";
      ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.7);
      ctx.restore();
      return true;
    });
  };

  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (now > nextDot) {
      const ready = running();
      if (ready.length) {
        const pod = ready[Math.floor(Math.random() * ready.length)];
        dots.push({ pod, path: route(pod), at: 0 });
      }
      nextDot = now + (now < spikeUntil ? 45 : 420);
    }
    draw(dt);
    frame = requestAnimationFrame(tick);
  };

  $("spike").addEventListener("click", () => {
    spikeUntil = performance.now() + 3000;
    nextDot = 0;
    say(`Traffic spike, shared between ${running().length} pod${running().length === 1 ? "" : "s"}.`);
  });

  new ResizeObserver(measure).observe(board);
  new MutationObserver(measure).observe(root, { attributeFilter: ["data-paint"] });
  document.fonts?.ready.then(measure);
  // Only animate while the board is on screen
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (entry.isIntersecting && !calm.matches) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }).observe(board);

  measure();
  heal();
}

// Activity: one falling block per GitHub contribution or solved Codeforces problem
const blocks = document.getElementById("blocks");
if (blocks) {
  const section = document.getElementById("activity");
  const text = document.getElementById("activity-text");
  const buttons = [...section.querySelectorAll("[data-show]")];
  const ctx = blocks.getContext("2d");
  const DAYS = 35;
  const TOP = 84; // space for the labels above the tallest stack
  let data = null;
  let columns = []; // { label, title, count, stack: [{ y, v, tilt }] }
  let picked = 0;
  let floor = true;
  let size = { w: 0, h: 0 };
  let frame = 0;
  let last = 0;
  let timer = 0;

  const dayName = (date, month) => date.toLocaleDateString("en-GB", { day: "numeric", month, timeZone: "UTC" });
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  const views = {
    github() {
      const end = Date.parse(data.updated);
      columns = Array.from({ length: DAYS }, (_, i) => {
        const date = new Date(end - (DAYS - 1 - i) * 864e5);
        const count = data.github[date.toISOString().slice(0, 10)] || 0;
        return { count, label: (DAYS - 1 - i) % 7 ? "" : dayName(date, "short"), title: dayName(date, "long") };
      });
      const total = columns.reduce((sum, c) => sum + c.count, 0);
      const best = columns.reduce((a, b) => (b.count > a.count ? b : a));
      text.textContent = `${plural(total, "GitHub contribution")} in the five weeks to ${dayName(new Date(end), "long")}.`
        + (best.count ? ` The tallest stack is ${best.title}, with ${best.count}.` : "");
    },
    codeforces() {
      const ratings = Object.keys(data.codeforces).map(Number);
      const hardest = Math.max(...ratings);
      const top = Math.max(1600, hardest + 200);
      columns = [];
      for (let rating = 800; rating <= top; rating += 100) {
        columns.push({ count: data.codeforces[rating] || 0, label: String(rating), title: `Rated ${rating}` });
      }
      const total = columns.reduce((sum, c) => sum + c.count, 0);
      text.textContent = `${plural(total, "Codeforces problem")} solved, stacked by difficulty. The hardest so far is rated ${hardest}.`;
    },
  };

  const shape = () => {
    const tallest = Math.max(1, ...columns.map((c) => c.count));
    const step = size.w / columns.length;
    return { step, width: Math.min(step - 2, 84), height: Math.min(18, (size.h - TOP) / tallest) };
  };

  const drop = () => {
    const { height } = shape();
    picked = columns.reduce((best, c, i) => (c.count > columns[best].count ? i : best), 0);
    columns.forEach((column, i) => {
      column.stack = Array.from({ length: column.count }, (_, n) => ({
        // y is the height of the block's bottom edge above the floor
        y: calm.matches ? n * height : size.h + n * height * 2.4 + (i / columns.length) * 420 + Math.random() * 30,
        v: 0, tilt: Math.random() - 0.5,
      }));
    });
    wake();
  };

  const step = (dt, height) => {
    let moving = false;
    columns.forEach(({ stack }) => stack.forEach((block, n) => {
      block.v -= 2400 * dt;
      block.y += block.v * dt;
      const below = stack[n - 1];
      const rest = !floor ? -Infinity : below ? below.y + height : 0;
      if (block.y <= rest) {
        block.y = rest;
        const bounce = -block.v * 0.28;
        block.v = bounce > 60 ? bounce : Math.max(0, below ? below.v : 0);
      }
      if (floor ? block.v || block.y > n * height + 0.5 : block.y > -60) moving = true;
    }));
    return moving;
  };

  const draw = () => {
    const css = getComputedStyle(root);
    const key = css.getPropertyValue("--glow").trim();
    const { step: gap, width, height } = shape();
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.textBaseline = "top";
    columns.forEach((column, i) => {
      const x = gap * (i + 0.5);
      if (column.label) {
        ctx.fillStyle = "rgba(255,255,255,.12)";
        ctx.fillRect(x - 0.5, 24, 1, size.h);
        ctx.font = '600 13px "JetBrains Mono", monospace';
        ctx.textAlign = i === columns.length - 1 && gap < 40 ? "right" : i === 0 && gap < 40 ? "left" : "center";
        ctx.fillStyle = "#b4bcc6";
        ctx.fillText(column.label, ctx.textAlign === "right" ? size.w : ctx.textAlign === "left" ? 0 : x, 2);
      }
      ctx.fillStyle = "rgba(255,255,255,.28)";
      ctx.fillRect(x - width / 2, size.h - 3, width, 3);
      column.stack.forEach((block, n) => {
        const air = Math.min(1, Math.max(0, block.y - n * height) / 120);
        ctx.save();
        ctx.translate(x, size.h - block.y - height / 2);
        ctx.rotate(block.tilt * air);
        ctx.fillStyle = i === picked ? key : n % 2 ? "#dfe4e9" : "#f6f8fa";
        ctx.fillRect(-width / 2, -height / 2 + 0.75, width, height - 1.5);
        ctx.restore();
      });
    });

    // Label on top of the picked stack
    const column = columns[picked];
    const x = gap * (picked + 0.5);
    const top = column.stack.length ? column.stack[column.stack.length - 1].y + height : 0;
    const y = size.h - top - 50;
    if (y < 26) return; // still falling
    ctx.font = '600 15px "Instrument Sans", sans-serif';
    const half = ctx.measureText(column.title).width / 2;
    const cx = Math.min(size.w - half, Math.max(half, x));
    ctx.textAlign = "center";
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#050608";
    ctx.strokeText(column.title, cx, y + 27);
    ctx.fillStyle = "#fff";
    ctx.fillText(column.title, cx, y + 27);
    ctx.font = '800 25px "Archivo", sans-serif';
    ctx.strokeText(column.count, cx, y);
    ctx.fillText(column.count, cx, y);
  };

  const tick = (now) => {
    // Small fixed steps, so slow screens see the same speed as fast ones
    let left = Math.min((now - last) / 1000, 0.5);
    last = now;
    const { height } = shape();
    let moving = true;
    while (left > 0 && moving) {
      moving = step(Math.min(left, 1 / 60), height);
      left -= 1 / 60;
    }
    draw();
    frame = moving ? requestAnimationFrame(tick) : 0;
  };
  function wake() {
    if (calm.matches) { draw(); return; }
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    size = { w: blocks.clientWidth, h: blocks.clientHeight };
    blocks.width = size.w * ratio;
    blocks.height = size.h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!columns.length) return;
    const { height } = shape();
    if (!frame) columns.forEach((c) => c.stack.forEach((block, n) => { block.y = n * height; }));
    draw();
  };

  const show = (name) => {
    buttons.forEach((button) => button.setAttribute("aria-pressed", button.dataset.show === name));
    clearTimeout(timer);
    const next = () => { floor = true; views[name](); drop(); };
    if (!columns.length || calm.matches) { next(); return; }
    floor = false; // the old blocks fall through before the new ones land
    wake();
    timer = setTimeout(next, 480);
  };
  buttons.forEach((button) => button.addEventListener("click", () => show(button.dataset.show)));

  // Passing the pointer over a stack picks it and knocks it into the air
  const touch = (e) => {
    if (!columns.length || !floor) return;
    const box = blocks.getBoundingClientRect();
    const i = Math.min(columns.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * columns.length)));
    if (i === picked && e.type === "pointermove") return;
    picked = i;
    if (!calm.matches) columns[i].stack.forEach((block, n) => { block.v = 190 + n * 16; });
    wake();
  };
  blocks.addEventListener("pointermove", touch);
  blocks.addEventListener("pointerdown", touch);

  // A daily job updates the file in the repository; the copy on the site is the fallback
  const load = async () => {
    for (const url of ["https://raw.githubusercontent.com/Shashwatx7/portfolio/main/activity.json", "activity.json"]) {
      try {
        const reply = await fetch(url);
        if (reply.ok) return await reply.json();
      } catch (e) {}
    }
    return null;
  };
  new IntersectionObserver(async ([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    data = await load();
    if (!data) { section.hidden = true; return; }
    new ResizeObserver(resize).observe(blocks);
    new MutationObserver(wake).observe(root, { attributeFilter: ["data-paint"] });
    resize();
    show("github");
  }, { threshold: 0.3 }).observe(blocks);
}
