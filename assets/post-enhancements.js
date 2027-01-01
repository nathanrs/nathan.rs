(() => {
  const SIDENOTE_GAP = 18;

  // Lines can break inside KaTeX's inline math, and between it and the punctuation touching it.
  function joinPunctuationToMath() {
    document.querySelectorAll(".post-content :not(.katex-display) > .katex").forEach((math) => {
      const box = math.parentElement;
      const [before, after] = [box.previousSibling, box.nextSibling];
      box.style.whiteSpace = "nowrap";
      if (before?.nodeType === Node.TEXT_NODE) {
        const opening = before.data.match(/[(\[“‘]*$/)[0];
        before.data = before.data.slice(0, before.data.length - opening.length);
        box.prepend(opening);
      }
      if (after?.nodeType === Node.TEXT_NODE) {
        const closing = after.data.match(/^[.,;:!?)\]”’]*/)[0];
        after.data = after.data.slice(closing.length);
        box.append(closing);
      }
    });
  }

  function placeSidenotes() {
    const sidenotes = document.querySelector(".post-sidenotes");
    sidenotes.replaceChildren();
    if (matchMedia("(max-width: 1100px)").matches) return;

    const top = sidenotes.getBoundingClientRect().top;
    let free = 0;
    for (const ref of document.querySelectorAll(".footnote-ref")) {
      const note = document.createElement("div");
      note.className = "post-sidenote";
      note.innerHTML = document.getElementById(decodeURIComponent(ref.hash.slice(1))).innerHTML;
      note.querySelectorAll(".footnote-backref").forEach((link) => link.remove());

      const number = document.createElement("span");
      number.className = "post-sidenote-number";
      number.textContent = ref.textContent;
      note.prepend(number);
      sidenotes.append(note);

      const y = Math.max(free, ref.getBoundingClientRect().top - top);
      note.style.top = `${y}px`;
      free = y + note.offsetHeight + SIDENOTE_GAP;
    }
    sidenotes.style.minHeight = `${free}px`;
  }

  // KaTeX renders in a deferred script, so the text has its final height only from here on.
  document.addEventListener("DOMContentLoaded", () => {
    joinPunctuationToMath();
    placeSidenotes();
  });
  addEventListener("load", placeSidenotes);
  addEventListener("resize", placeSidenotes);
})();
