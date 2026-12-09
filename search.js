// A real breadth-first traversal of a connected, unweighted pixel graph.
class AlgorithmSearch extends HTMLElement {
  connectedCallback() {
    if (this.canvas) return;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 420;
    this.canvas.height = 220;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Breadth-first search explores a graph, then highlights its shortest path.');
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;
    this.replaceChildren(this.canvas);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.nodes = Array.from({ length: 77 }, (_, i) => ({
      x: 42 + (i % 11) * 27 + Math.floor(i / 11) * 9,
      y: 24 + Math.floor(i / 11) * 23 + (i % 11) * 3,
      adj: []
    }));
    this.edges = [];
    this.nodes.forEach((node, i) => {
      // Horizontal rows plus staggered vertical links guarantee connectivity.
      const neighbors = [];
      if (i % 11 < 10) neighbors.push(i + 1);
      if (i < 66 && (i % 3 === 0 || i % 11 === 10)) neighbors.push(i + 11);
      for (const j of neighbors) {
        node.adj.push(j);
        this.nodes[j].adj.push(i);
        this.edges.push([i, j]);
      }
    });
    this.routeIndex = -1;
    this.run(false);
    this.observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        this.run();
        this.observer.disconnect();
      }
    }, { threshold: 0.35 });
    this.observer.observe(this);
    const button = document.querySelector('#search-run');
    if (button) {
      button.hidden = false;
      button.addEventListener('click', () => this.run());
    }
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
  }

  run(animate = true) {
    cancelAnimationFrame(this.frame);
    const pairs = [[0, 76], [66, 10], [22, 65], [55, 21]];
    this.routeIndex = (this.routeIndex + 1) % pairs.length;
    const [start, goal] = pairs[this.routeIndex];
    this.start = start;
    this.goal = goal;
    const parent = new Map([[start, null]]);
    const queue = [start];
    this.order = [];
    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      this.order.push(current);
      if (current === goal) break;
      for (const next of this.nodes[current].adj) {
        if (parent.has(next)) continue;
        parent.set(next, current);
        queue.push(next);
      }
    }
    this.path = [];
    for (let node = goal; node !== null; node = parent.get(node)) this.path.unshift(node);
    const status = document.querySelector('#search-status');
    const complete = () => {
      if (status) status.textContent = 'Shortest path found: ' + (this.path.length - 1) + ' edges, ' + this.order.length + ' vertices explored.';
    };
    if (!animate || this.reduced.matches) {
      this.draw(1);
      if (animate) complete();
      return;
    }
    if (status) status.textContent = 'Exploring the graph…';
    const startTime = performance.now();
    const tick = now => {
      const progress = Math.min(1, (now - startTime) / 2600);
      this.draw(progress);
      if (progress < 1) this.frame = requestAnimationFrame(tick);
      else complete();
    };
    this.frame = requestAnimationFrame(tick);
  }

  draw(progress) {
    const ctx = this.ctx;
    ctx.fillStyle = '#0b0b0b';
    ctx.fillRect(0, 0, 420, 220);
    const visited = new Set(this.order.slice(0, Math.floor(Math.min(1, progress / .72) * this.order.length)));
    const line = (a, b, color, width = 1) => {
      const from = this.nodes[a], to = this.nodes[b];
      ctx.fillStyle = color;
      const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
      for (let i = 0; i <= steps; i++) {
        ctx.fillRect(Math.round(from.x + (to.x - from.x) * i / steps),
          Math.round(from.y + (to.y - from.y) * i / steps), width, width);
      }
    };
    for (const [a, b] of this.edges) line(a, b, visited.has(a) && visited.has(b) ? '#777' : '#303030');
    const length = Math.max(0, (progress - .72) / .28 * (this.path.length - 1));
    for (let i = 0; i < Math.floor(length); i++) line(this.path[i], this.path[i + 1], '#f3f3f3', 2);
    this.nodes.forEach((node, i) => {
      ctx.fillStyle = visited.has(i) ? '#b5b5b5' : '#484848';
      ctx.fillRect(node.x - 2, node.y - 2, 5, 5);
    });
    for (const id of [this.start, this.goal]) {
      const node = this.nodes[id];
      ctx.fillStyle = '#f3f3f3';
      ctx.fillRect(node.x - 5, node.y - 5, 11, 11);
      ctx.fillStyle = '#0b0b0b';
      ctx.fillRect(node.x - 3, node.y - 3, 7, 7);
      ctx.fillStyle = '#f3f3f3';
      ctx.fillRect(node.x - 1, node.y - 1, 3, 3);
    }
  }
}
customElements.define('algorithm-search', AlgorithmSearch);
