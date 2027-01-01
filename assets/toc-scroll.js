document.addEventListener("DOMContentLoaded", () => {
  const links = new Map();
  for (const link of document.querySelectorAll(".post-toc a")) links.set(document.getElementById(decodeURIComponent(link.hash.slice(1))), link);
  if (!links.size) return;

  let active;
  function update() {
    const passed = [...links.keys()].filter((target) => target.getBoundingClientRect().top <= innerHeight * 0.33);
    active?.classList.remove("active");
    active = links.get(passed.at(-1) ?? links.keys().next().value);
    active.classList.add("active");
  }
  addEventListener("scroll", update, { passive: true });
  update();
});
