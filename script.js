// Footer year
document.getElementById("year").textContent = new Date().getFullYear();

// Theme toggle (remembers choice; falls back to system preference)
const root = document.documentElement;
const btn = document.getElementById("theme-toggle");

function currentTheme() {
  const set = root.getAttribute("data-theme");
  if (set) return set;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

btn.addEventListener("click", () => {
  const next = currentTheme() === "dark" ? "light" : "dark";
  root.setAttribute("data-theme", next);
  try { localStorage.setItem("theme", next); } catch (e) {}
});

// Project filter buttons
const filters = document.querySelectorAll(".filters button");
filters.forEach((button) => {
  button.addEventListener("click", () => {
    const wanted = button.dataset.filter;
    filters.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    document.querySelectorAll("[data-status]").forEach((card) => {
      card.hidden = wanted !== "all" && card.dataset.status !== wanted;
    });
  });
});

// Light that follows the mouse on cards
document.querySelectorAll(".card").forEach((card) => {
  card.addEventListener("mousemove", (e) => {
    const box = card.getBoundingClientRect();
    card.style.setProperty("--x", `${e.clientX - box.left}px`);
    card.style.setProperty("--y", `${e.clientY - box.top}px`);
    card.classList.add("lit");
  });
  card.addEventListener("mouseleave", () => card.classList.remove("lit"));
});

if ("IntersectionObserver" in window) {
  // Boxes fade in as you scroll to them
  const reveal = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("shown");
        reveal.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -60px 0px" });

  document.querySelectorAll(".box").forEach((box) => {
    box.classList.add("reveal");
    reveal.observe(box);
  });

  // Highlight the menu link for the section on screen
  const links = document.querySelectorAll(".nav-links a");
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("active", a.hash === `#${entry.target.id}`));
    });
  }, { rootMargin: "-40% 0px -55% 0px" });

  document.querySelectorAll("main section").forEach((s) => spy.observe(s));
}
