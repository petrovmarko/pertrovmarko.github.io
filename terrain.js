(() => {
  const WIDTH = 420;
  const HEIGHT = 250;
  const COLS = 29;
  const ROWS = 25;
  const INK = 11;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function noise(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  // Layer angular peaks. The maximum of the individual faces gives the range
  // its incised valleys, connected ridges and distinct silhouettes.
  const peaks = [
    [-0.17, -0.28, 1.16, 1.20, 1.46, 0.18],
    [-0.61, -0.25, 0.63, 1.49, 1.52, -0.35],
    [0.43, -0.34, 0.88, 1.48, 1.46, -0.62],
    [0.66, 0.06, 0.60, 1.62, 1.45, 0.37],
    [0.11, 0.40, 0.58, 1.53, 1.60, -0.23],
    [-0.47, 0.46, 0.36, 1.72, 1.48, 0.24]
  ];

  function altitude(x, y) {
    let z = 0;
    for (const [cx, cy, h, rx, ry, a] of peaks) {
      const dx = x - cx, dy = y - cy;
      const u = dx * Math.cos(a) + dy * Math.sin(a);
      const v = dy * Math.cos(a) - dx * Math.sin(a);
      const r = Math.hypot(rx * u, ry * v);
      const theta = Math.atan2(v, u);
      const ribs = 0.14 * Math.cos(theta * 3 + 0.4) + 0.09 * Math.sin(theta * 5);
      z = Math.max(z, h - r * (1 + ribs));
    }
    const relief = 0.020 * Math.sin(x * 14 + y * 8) * Math.cos(y * 16 - x * 2)
                 + 0.014 * Math.sin(x * 31 + y * 19);
    return Math.max(0, z + relief * Math.min(1, z * 5));
  }

  function buildMesh() {
    const nodes = [];
    const faces = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const x = 2 * (col + 0.31 * (noise(col, row) - 0.5)) / (COLS - 1) - 1;
        const y = 2 * (row + 0.33 * (noise(col + 54, row) - 0.5)) / (ROWS - 1) - 1;
        const z = altitude(x, y);
        const d = y - 0.48 * x;
        nodes.push({ x, y, z, d, u: x + 0.48 * y, v: 0.30 * d - 0.98 * z, adj: [] });
      }
    }
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = r * COLS + c;
        const b = a + 1, d = a + COLS, e = d + 1;
        if ((r + c) % 2) faces.push([a, b, e], [a, e, d]);
        else faces.push([a, b, d], [b, e, d]);
      }
    }
    const ymin = Math.min(...nodes.map(p => p.v));
    const ymax = Math.max(...nodes.map(p => p.v));
    const xmin = Math.min(...nodes.map(p => p.u));
    const xmax = Math.max(...nodes.map(p => p.u));
    for (const n of nodes) {
      n.sx = 9 + (WIDTH - 18) * (n.u - xmin) / (xmax - xmin);
      n.sy = 12 + (HEIGHT - 25) * (n.v - ymin) / (ymax - ymin);
    }
    return { nodes, faces };
  }

  function renderLand(nodes, faces) {
    const count = WIDTH * HEIGHT;
    const tone = new Uint8ClampedArray(count).fill(INK);
    const depth = new Float32Array(count).fill(-Infinity);
    const edges = new Map();
    for (const ids of faces) {
      const [a, b, c] = ids.map(i => nodes[i]);
      const den = (b.sy - c.sy) * (a.sx - c.sx) + (c.sx - b.sx) * (a.sy - c.sy);
      if (Math.abs(den) < 0.001) continue;
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      const dx = (uz * vy - vz * uy) / (ux * vy - vx * uy);
      const dy = (ux * vz - vx * uz) / (ux * vy - vx * uy);
      const norm = Math.hypot(dx, dy, 1);
      const light = Math.max(0, (0.68 * dx + 0.32 * dy + 0.56) / norm);
      const maxZ = Math.max(a.z, b.z, c.z);
      for (let i = 0; i < 3; i++) {
        const s = Math.min(ids[i], ids[(i + 1) % 3]);
        const t = Math.max(ids[i], ids[(i + 1) % 3]);
        const tag = s * nodes.length + t;
        if (edges.has(tag)) edges.get(tag).other = light;
        else edges.set(tag, { s, t, light, other: light });
      }
      const x0 = Math.max(0, Math.floor(Math.min(a.sx, b.sx, c.sx)));
      const x1 = Math.min(WIDTH - 1, Math.ceil(Math.max(a.sx, b.sx, c.sx)));
      const y0 = Math.max(0, Math.floor(Math.min(a.sy, b.sy, c.sy)));
      const y1 = Math.min(HEIGHT - 1, Math.ceil(Math.max(a.sy, b.sy, c.sy)));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const wa = ((b.sy - c.sy) * (x - c.sx) + (c.sx - b.sx) * (y - c.sy)) / den;
          const wb = ((c.sy - a.sy) * (x - c.sx) + (a.sx - c.sx) * (y - c.sy)) / den;
          const wc = 1 - wa - wb;
          if (wa < 0 || wb < 0 || wc < 0) continue;
          const index = x + y * WIDTH;
          const d = wa * a.d + wb * b.d + wc * c.d;
          if (d < depth[index]) continue;
          depth[index] = d;
          const z = wa * a.z + wb * b.z + wc * c.z;
          const rim = Math.min(1, z * 3.5);
          const density = Math.min(0.68, rim * (0.022 + 0.64 * light ** 2.6));
          const grain = (bayer[(x & 3) + (y & 3) * 4] + 0.75 * noise(x, y)) / 16;
          const level = z * 39;
          const band = level - Math.floor(level);
          const contour = z > 0.035 && band < (0.12 + light * 0.15);
          tone[index] = maxZ < 0.012 ? INK : grain < density ? 77 + light * 122
            : contour ? 29 + 121 * light * rim : INK;
        }
      }
    }

    function visible(p, threshold = 0.11) {
      const x = Math.round(p.sx), y = Math.round(p.sy);
      return depth[y * WIDTH + x] < p.d + threshold;
    }
    for (const { s, t, light, other } of edges.values()) {
      const a = nodes[s], b = nodes[t];
      const resolution = Math.max(1, Math.ceil(Math.max(Math.abs(a.sx - b.sx), Math.abs(a.sy - b.sy))));
      const flat = Math.max(a.z, b.z) < 0.055;
      const mid = { sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2, d: (a.d + b.d) / 2 };
      if (visible(a) && visible(b) && visible(mid)) {
        const weight = Math.hypot(a.x - b.x, a.y - b.y, 1.3 * (a.z - b.z));
        a.adj.push([t, weight]);
        b.adj.push([s, weight]);
      }
      const lattice = s % COLS === t % COLS || Math.floor(s / COLS) === Math.floor(t / COLS);
      const fringe = Math.max(Math.abs((a.x + b.x) / 2), Math.abs((a.y + b.y) / 2));
      const fade = 1 - Math.max(0, Math.min(1, (fringe - 0.58) / 0.43));
      const crease = Math.abs(light - other);
      const lum = flat ? 19 + 48 * fade : 31 + light * 57 + 151 * crease;
      for (let k = 0; k <= resolution; k++) {
        const f = k / resolution;
        const x = Math.round(a.sx + (b.sx - a.sx) * f);
        const y = Math.round(a.sy + (b.sy - a.sy) * f);
        const idx = x + y * WIDTH;
        if (depth[idx] > a.d + (b.d - a.d) * f + 0.09) continue;
        if (flat && (!lattice || (k % 3 !== 0))) continue;
        if (!flat && crease < 0.22 && k % 2 !== 0) continue;
        tone[idx] = Math.max(tone[idx], lum);
      }
    }

    // Trace exposed mountain crests, where the projected range occludes the
    // distant ground or sky. Keep foreground plate edges stippled and faint.
    for (let y = 1; y < HEIGHT - 1; y++) {
      for (let x = 1; x < WIDTH - 1; x++) {
        const i = x + y * WIDTH;
        if (Number.isFinite(depth[i]) && depth[i] - depth[i - WIDTH] > 0.22 && (tone[i] > 13 || tone[i+WIDTH] > 15)) {
          tone[i] = Math.max(tone[i], noise(x, y) > 0.18 ? 187 : 108);
        }
      }
    }
    return tone;
  }

  function closest(nodes, x, y) {
    let best = 0, error = Infinity;
    nodes.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (p.adj.length && d < error) { best = i; error = d; }
    });
    return best;
  }

  function shortest(nodes, start, end) {
    const dist = new Float64Array(nodes.length).fill(Infinity);
    const prev = new Int32Array(nodes.length).fill(-1);
    const done = new Uint8Array(nodes.length);
    dist[start] = 0;
    while (!done[end]) {
      let best = -1, value = Infinity;
      for (let i = 0; i < nodes.length; i++) {
        if (!done[i] && dist[i] < value) { best = i; value = dist[i]; }
      }
      if (best === -1) return [];
      done[best] = 1;
      for (const [next, cost] of nodes[best].adj) {
        if (value + cost < dist[next]) {
          dist[next] = value + cost;
          prev[next] = best;
        }
      }
    }
    const route = [];
    for (let i = end; i !== -1; i = prev[i]) route.push(nodes[i]);
    return route.reverse();
  }

  class AlgorithmTerrain extends HTMLElement {
    connectedCallback() {
      if (this.canvas) { this.draw(1); return; }
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = '<style>:host{display:block;width:100%;aspect-ratio:1.68}canvas{display:block;width:100%;height:100%;object-fit:contain;image-rendering:pixelated}</style>';
      this.canvas = document.createElement('canvas');
      this.canvas.width = WIDTH;
      this.canvas.height = HEIGHT;
      this.canvas.setAttribute('role', 'img');
      this.canvas.setAttribute('aria-label', 'A shortest path plotted across a dithered mountain range.');
      root.append(this.canvas);
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      if (!this.ctx) return;
      const { nodes, faces } = buildMesh();
      this.nodes = nodes;
      const tone = renderLand(nodes, faces);
      this.land = this.ctx.createImageData(WIDTH, HEIGHT);
      for (let i = 0; i < tone.length; i++) {
        this.land.data.set([tone[i], tone[i], tone[i], 255], i * 4);
      }
      this.routeIndex = -1;
      this.run(false);
    }

    disconnectedCallback() { cancelAnimationFrame(this.frame); }

    run(animate = true) {
      if (!this.ctx) return;
      cancelAnimationFrame(this.frame);
      const endpoints = [
        [-0.91, 0.49, 0.66, 0.08], [-0.60, 0.26, 0.5, -0.14],
        [-0.45, 0.47, 0.87, 0.28], [-0.81, 0.05, 0.21, 0.37]
      ];
      for (let attempts = 0; attempts < endpoints.length; attempts++) {
        this.routeIndex = (this.routeIndex + 1) % endpoints.length;
        const [x1, y1, x2, y2] = endpoints[this.routeIndex];
        this.route = shortest(this.nodes, closest(this.nodes, x1, y1), closest(this.nodes, x2, y2));
        if (this.route.length) break;
      }
      this.dispatchEvent(new CustomEvent('routechange', { detail: { nodes: this.route.length }, bubbles: true }));
      if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { this.draw(1); return; }
      const start = performance.now();
      const tick = now => {
        const fraction = Math.min(1, (now - start) / 980);
        this.draw(fraction);
        if (fraction < 1) this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    }

    draw(fraction) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      ctx.putImageData(this.land, 0, 0);
      const line = (a, b, portion, width, color) => {
        const len = Math.max(1, Math.ceil(Math.max(Math.abs(b.sx - a.sx), Math.abs(b.sy - a.sy))));
        ctx.fillStyle = color;
        for (let i = 0; i <= len * portion; i++) {
          ctx.fillRect(Math.round(a.sx + (b.sx - a.sx) * i / len) - (width >> 1), Math.round(a.sy + (b.sy - a.sy) * i / len) - (width >> 1), width, width);
        }
      };
      const progress = fraction * (this.route.length - 1);
      for (const [w, color] of [[4, '#0b0b0b'], [2, '#f4f4f4']]) {
        for (let i = 0; i < progress; i++) {
          line(this.route[i], this.route[i + 1], Math.min(1, progress - i), w, color);
        }
      }
      for (let i = 0; i <= progress; i++) {
        const n = this.route[i];
        if (!n || (i % 4 !== 0 && i !== this.route.length - 1)) continue;
        const x = Math.round(n.sx), y = Math.round(n.sy);
        const s = i === 0 || i === this.route.length - 1 ? 3 : 2;
        ctx.fillStyle = '#f5f5f5';
        ctx.fillRect(x - s, y - s, 2 * s + 1, 2 * s + 1);
        ctx.fillStyle = '#0b0b0b';
        ctx.fillRect(x - s + 1, y - s + 1, 2 * s - 1, 2 * s - 1);
      }
    }
  }
  if (!customElements.get('algorithm-terrain')) customElements.define('algorithm-terrain', AlgorithmTerrain);
})();
