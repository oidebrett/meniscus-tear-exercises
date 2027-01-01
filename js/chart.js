// Single-series line chart with tap/hover read-out and an accessible table.
const fmt = (s) => new Date(`${s}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export function lineChart({ points, max, unit = '', guide, label }) {
  const W = 340, H = 150, l = 30, r = 14, t = 14, b = 24;
  const n = points.length;
  const x = (i) => (n === 1 ? (l + W - r) / 2 : l + (i * (W - l - r)) / (n - 1));
  const y = (v) => t + (1 - v / max) * (H - t - b);
  const ticks = [0, max / 2, max];
  const last = points[n - 1];
  return `<figure class="chart" data-chart='${JSON.stringify(points.map((p, i) => [x(i), y(p.value), `${fmt(p.date)}: ${p.value}${unit === '%' ? '' : ' '}${unit}`]))}'>
  <p class="read" aria-live="polite">${fmt(last.date)}: ${last.value}${unit === '%' ? '' : ' '}${unit}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
    ${ticks.map((v) => `<path class="grid" d="M${l} ${y(v)}H${W - r}"/><text x="${l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
    ${guide ? `<path class="guide" d="M${l} ${y(guide.value)}H${W - r}"/><text x="${W - r}" y="${y(guide.value) - 5}" text-anchor="end">${guide.label}</text>` : ''}
    <path class="series" d="M${points.map((p, i) => `${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join('L')}"/>
    <path class="cross" d=""/><circle class="dot" cx="${x(n - 1)}" cy="${y(last.value)}" r="5"/>
    <text x="${n === 1 ? x(0) : l}" y="${H - 6}" text-anchor="${n === 1 ? 'middle' : 'start'}">${fmt(points[0].date)}</text>${n > 1 ? `<text x="${W - r}" y="${H - 6}" text-anchor="end">${fmt(last.date)}</text>` : ''}
  </svg>
  <details><summary>Show as table</summary><table><tr><th>Date</th><th>${label}</th></tr>${points.map((p) => `<tr><td>${fmt(p.date)}</td><td>${p.value} ${unit}</td></tr>`).join('')}</table></details></figure>`;
}

export function wire(root) {
  root.querySelectorAll('[data-chart]').forEach((fig) => {
    const pts = JSON.parse(fig.dataset.chart), svg = fig.querySelector('svg');
    const show = (e) => {
      const box = svg.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * 340;
      const p = pts.reduce((a, c) => (Math.abs(c[0] - px) < Math.abs(a[0] - px) ? c : a));
      svg.querySelector('.dot').setAttribute('cx', p[0]); svg.querySelector('.dot').setAttribute('cy', p[1]);
      svg.querySelector('.cross').setAttribute('d', `M${p[0]} 14V126`); fig.querySelector('.read').textContent = p[2];
    };
    svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show);
  });
}
