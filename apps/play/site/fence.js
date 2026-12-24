// The fence at the top of the landing page: two posts, one straight line, and a count of the sheep
// on the right side of it. The page reads fine without it.
{
  const meadow = document.querySelector('[data-fence]');
  const svg = meadow.querySelector('svg');
  const night = meadow.querySelector('[data-night]');
  const rails = meadow.querySelectorAll('[data-rail]');
  const verdict = meadow.querySelector('.verdict');
  const posts = [...meadow.querySelectorAll('[data-post]')].map((el) => ({
    el,
    x: Number(el.dataset.post),
    y: 40,
  }));
  const sheep = [...meadow.querySelectorAll('[data-sheep]')].map((el) => {
    const [x, y, dark] = el.dataset.sheep.split(',').map(Number);
    return { el, x, y, dark: dark === 1 };
  });
  const [left, right] = posts;
  const at = (x) => left.y + ((right.y - left.y) * (x - left.x)) / (right.x - left.x);

  function draw(moved) {
    const line = `M0 ${at(0)} L200 ${at(200)}`;
    for (const rail of rails) rail.setAttribute('d', line);
    night.setAttribute('d', `${line} V84 H0 Z`);
    for (const post of posts) {
      post.el.setAttribute('transform', `translate(${post.x} ${post.y})`);
      post.el.setAttribute('aria-valuenow', Math.round(post.y));
    }
    let home = 0;
    for (const s of sheep) {
      const safe = s.y > at(s.x) === s.dark;
      s.el.classList.toggle('astray', !safe);
      if (safe) home++;
    }
    const done = home === sheep.length;
    meadow.classList.toggle('done', done);
    if (!moved) return;
    verdict.textContent = done
      ? 'All home. That line is a linear classifier: you just trained one.'
      : `${home} of ${sheep.length} sheep are on their own side.`;
  }

  for (const post of posts) {
    const move = (y) => {
      post.y = Math.min(80, Math.max(4, y));
      draw(true);
    };
    post.el.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      post.el.focus({ preventScroll: true });
      post.el.setPointerCapture(event.pointerId);
    });
    post.el.addEventListener('pointermove', (event) => {
      if (!post.el.hasPointerCapture(event.pointerId)) return;
      const point = new DOMPoint(event.clientX, event.clientY);
      move(point.matrixTransform(svg.getScreenCTM().inverse()).y);
    });
    post.el.addEventListener('keydown', (event) => {
      const step = { ArrowUp: -2, ArrowDown: 2, ArrowRight: 2, ArrowLeft: -2 }[event.key];
      if (!step) return;
      event.preventDefault();
      move(post.y + step);
    });
  }
  draw(false);
}
