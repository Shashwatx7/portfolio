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
document.querySelectorAll('input[name="paint"]').forEach((input) => {
  input.checked = input.value === (root.dataset.paint || "cobalt");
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

// Hero: a crane loads the ship, one container at a time
const scene = document.getElementById("scene");
if (scene && !calm.matches) {
  const trolley = scene.querySelector("#trolley");
  const cable = scene.querySelector("#cable");
  const hook = scene.querySelector("#hook");
  const ship = scene.querySelector("#ship");
  const boxes = [...scene.querySelectorAll(".cargo")];
  const replay = document.getElementById("replay");
  const HOME = 90;   // trolley parking position
  const TOP = 70;    // how high the hook rests
  const smooth = "cubic-bezier(.45, 0, .25, 1)";
  let x = HOME;

  // The dial sets how fast the crane works, from the next move on
  const dial = document.getElementById("speed");
  const speeds = { 1: 0.5, 2: 1, 3: 2.2 };
  dial.addEventListener("input", () => dial.parentElement.style.setProperty("--turn", dial.value));
  dial.value = 2;

  const move = async (el, from, to, duration, easing = smooth) => {
    await el.animate([{ transform: from }, { transform: to }], { duration: duration / speeds[dial.value], easing, fill: "forwards" }).finished;
  };
  const drive = async (to) => {
    await move(trolley, `translateX(${x}px)`, `translateX(${to}px)`, 420);
    x = to;
  };
  const lift = (from, to, duration, box) => Promise.all([
    move(hook, `translateY(${from}px)`, `translateY(${to}px)`, duration),
    move(cable, `scaleY(${from - 40})`, `scaleY(${to - 40})`, duration),
    box && move(box, `translate(${x}px, ${from + 12}px)`, `translate(${x}px, ${to + 12}px)`, duration),
  ]);

  const load = async () => {
    replay.disabled = true;
    for (const box of boxes) {
      const bx = Number(box.dataset.x);
      const by = Number(box.dataset.y);
      const start = x;
      box.style.opacity = 1;
      await Promise.all([
        move(box, `translate(${start}px, ${TOP + 12}px)`, `translate(${bx}px, ${TOP + 12}px)`, 420),
        drive(bx),
      ]);
      await lift(TOP, by - 12, 430, box);
      await lift(by - 12, TOP, 260);
    }
    await drive(HOME);
    replay.disabled = false;
  };

  const clear = () => boxes.forEach((box) => { box.style.opacity = 0; });

  replay.hidden = false;
  replay.addEventListener("click", async () => {
    replay.disabled = true;
    await move(ship, "translateX(0)", "translateX(900px)", 1500, "cubic-bezier(.6, 0, .9, .6)");
    clear();
    await move(ship, "translateX(-900px)", "translateX(0)", 1500, "cubic-bezier(.1, .6, .3, 1)");
    load();
  });

  clear();
  setTimeout(load, 700);
}
