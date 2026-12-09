// Decorative illustrations, not plots of research results.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cards = [...document.querySelectorAll('.research-card')];
  const play = card => {
    if (reduced.matches) return;
    card.classList.remove('is-playing');
    void card.offsetWidth;
    card.classList.add('is-playing');
  };
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      play(entry.target);
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.2 });
  for (const card of cards) {
    observer.observe(card);
    const button = card.querySelector('.research-replay');
    button.hidden = reduced.matches;
    button.addEventListener('click', () => play(card));
  }
  reduced.addEventListener('change', () => {
    for (const card of cards) {
      card.querySelector('.research-replay').hidden = reduced.matches;
      if (reduced.matches) card.classList.remove('is-playing');
    }
  });
})();
