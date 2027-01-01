// Animated demonstrations. Side view, facing right, so the near leg is the right leg;
// the whole scene is mirrored for a left knee.
// Angles are in degrees: 0 points down, 90 points right (forwards), 180 points up.
// N = near (injured) leg, F = far leg. A leg is given as:
//   {a:[x,y]} ankle position, knee solved | {t,k} thigh angle and knee bend | {p:[[knee],[ankle]]} fixed points

const THIGH = 42, SHIN = 42, TORSO = 50, UPPER = 26, FORE = 24, FOOT = 15;
const rad = Math.PI / 180;
const go = ([x, y], ang, len) => [x + Math.sin(ang * rad) * len, y + Math.cos(ang * rad) * len];

function leg(hip, l) {
  if (l.p) return { hip, knee: l.p[0], ankle: l.p[1], toe: go(l.p[1], l.f ?? 90, FOOT), flex: null };
  let t, shin;
  if (l.a) {
    const dx = l.a[0] - hip[0], dy = l.a[1] - hip[1];
    const dist = Math.min(Math.hypot(dx, dy), THIGH + SHIN - 0.01);
    const bend = Math.acos(dist / 2 / THIGH) / rad;
    const dir = Math.atan2(dx, dy) / rad;
    t = dir + bend; shin = dir - bend;
  } else { t = l.t; shin = l.t - l.k; }
  const knee = go(hip, t, THIGH), ankle = go(knee, shin, SHIN);
  return { hip, knee, ankle, toe: go(ankle, l.f ?? (l.a ? 90 : shin + 90), FOOT), flex: t - shin };
}

export function solve(p) {
  const w = p.w || 0;
  const shoulder = go(p.hip, p.torso, TORSO);
  const elbow = go(shoulder, p.arm[0], UPPER);
  const out = {
    hip: p.hip, shoulder, head: go(shoulder, p.head ?? p.torso, 19), elbow, hand: go(elbow, p.arm[1], FORE),
    N: leg([p.hip[0] - w, p.hip[1]], p.N), F: leg([p.hip[0] + w, p.hip[1]], p.F), glow: p.glow || 0,
  };
  if (p.w) { const e = go(shoulder, -p.arm[0], UPPER); out.elbow2 = e; out.hand2 = go(e, -p.arm[1], FORE); }
  return out;
}

const mix = (a, b, k) => {
  if (typeof a === 'number') return a + ((b ?? a) - a) * k;
  if (Array.isArray(a)) return a.map((v, i) => mix(v, b[i], k));
  const o = {};
  for (const key of Object.keys(a)) o[key] = mix(a[key], b[key] ?? a[key], k);
  return o;
};

const mat = '<rect class="d-prop" x="36" y="175" width="248" height="7" rx="3.5"/>';
const chairFront = '<path class="d-line" d="M184 74V176M184 124H216V176"/>';
const seat = '<path class="d-line" d="M82 66V176M82 132H122V176"/>';
const step = (x, y, w) => `<rect class="d-prop" x="${x}" y="${y}" width="${w}" height="${176 - y}" rx="3"/>`;
const supine = { hip: [130, 165], torso: 270, arm: [88, 92] };
const sit = { hip: [112, 163], torso: 205, arm: [338, 342] };
const stand = { hip: [150, 87], torso: 180, arm: [20, 62], N: { a: [150, 170], f: 90 }, F: { a: [146, 170], f: 90 } };
const on = (base, x) => ({ ...base, ...x });

export const DEMOS = {
  heel_slide: {
    prop: mat, poses: {
      a: on(supine, { N: { a: [213, 169], f: 175 }, F: { a: [213, 169], f: 175 } }),
      b: on(supine, { N: { a: [165, 169], f: 140 }, F: { a: [213, 169], f: 175 } }),
    }, seq: [['b', 2.2, 'Slide in'], ['b', 1, 'Pause'], ['a', 2.2, 'Slide out'], ['a', 0.6, 'Straight']],
  },
  quad_set: {
    prop: mat, poses: {
      a: on(sit, { glow: 0, N: { a: [194.6, 168], f: 145 }, F: { a: [157, 170], f: 90 } }),
      b: on(sit, { glow: 1, N: { a: [196, 166], f: 190 }, F: { a: [157, 170], f: 90 } }),
    }, seq: [['b', 1, 'Tighten'], ['b', 5, 'Hold 5 s'], ['a', 1, 'Relax'], ['a', 1, 'Rest']],
  },
  irq: {
    prop: mat + '<circle class="d-prop2" cx="153" cy="164" r="11"/>', poses: {
      a: on(sit, { glow: 0, N: { t: 109, k: 50 }, F: { a: [194, 169], f: 175 } }),
      b: on(sit, { glow: 1, N: { t: 109, k: 1 }, F: { a: [194, 169], f: 175 } }),
    }, seq: [['b', 1.4, 'Lift heel'], ['b', 3, 'Hold 3 s'], ['a', 2, 'Lower'], ['a', 0.6, 'Rest']],
  },
  slr: {
    prop: mat, poses: {
      a: on(supine, { glow: 0, N: { t: 92, k: 0 }, F: { a: [170, 169], f: 90 } }),
      b: on(supine, { glow: 1, N: { t: 128, k: 0 }, F: { a: [170, 169], f: 90 } }),
    }, seq: [['b', 1.6, 'Lift'], ['b', 1, 'Pause'], ['a', 3, 'Lower 3 s'], ['a', 0.6, 'Rest']],
  },
  bridge: {
    prop: mat, poses: {
      a: on(supine, { head: 270, N: { a: [178, 169], f: 90 }, F: { a: [182, 169], f: 90 } }),
      b: { hip: [122, 139], torso: 302, head: 270, arm: [88, 90], N: { a: [178, 169], f: 90 }, F: { a: [182, 169], f: 90 } },
    }, seq: [['b', 1.5, 'Lift hips'], ['b', 2, 'Hold 2 s'], ['a', 2.2, 'Lower'], ['a', 0.5, 'Rest']],
  },
  slbridge: {
    prop: mat, poses: {
      a: on(supine, { head: 270, N: { a: [178, 169], f: 90 }, F: { t: 122, k: 0 } }),
      b: { hip: [122, 139], torso: 302, head: 270, arm: [88, 90], N: { a: [178, 169], f: 90 }, F: { t: 122, k: 0 } },
    }, seq: [['b', 1.5, 'Lift hips'], ['b', 2, 'Hold 2 s'], ['a', 2.2, 'Lower'], ['a', 0.5, 'Rest']],
  },
  clam: {
    prop: mat, band: (j) => [j.N.knee, j.F.knee], poses: {
      a: { hip: [140, 158], torso: 270, arm: [60, 110], N: { p: [[178, 152], [216, 161]], f: 110 }, F: { p: [[180, 166], [216, 169]], f: 100 } },
      b: { hip: [140, 158], torso: 270, arm: [60, 110], N: { p: [[172, 124], [214, 160]], f: 110 }, F: { p: [[180, 166], [216, 169]], f: 100 } },
    }, seq: [['b', 1.6, 'Open'], ['b', 1, 'Pause'], ['a', 2, 'Close slowly'], ['a', 0.5, 'Rest']],
  },
  calf: {
    prop: chairFront, poses: {
      a: stand,
      b: on(stand, { hip: [154, 75], arm: [18, 45], N: { a: [154, 158], f: 42 }, F: { a: [150, 158], f: 42 } }),
    }, seq: [['b', 1.8, 'Rise'], ['b', 1, 'Pause'], ['a', 3, 'Lower 3 s'], ['a', 0.5, 'Rest']],
  },
  hamcurl: {
    prop: chairFront, poses: {
      a: on(stand, { N: { t: 1, k: 2 }, F: { a: [151, 170], f: 90 } }),
      b: on(stand, { N: { t: 1, k: 88 }, F: { a: [151, 170], f: 90 } }),
    }, seq: [['b', 1.8, 'Curl'], ['b', 1, 'Pause'], ['a', 3, 'Lower 3 s'], ['a', 0.5, 'Rest']],
  },
  tke: {
    prop: '<path class="d-line" d="M262 84V176"/>', band: (j) => [j.N.knee, [262, 130]], poses: {
      a: { hip: [143, 93], torso: 178, glow: 0, arm: [10, 60], N: { a: [152, 170], f: 90 }, F: { a: [130, 170], f: 90 } },
      b: { hip: [147, 87], torso: 180, glow: 1, arm: [10, 60], N: { a: [152, 170], f: 90 }, F: { a: [130, 170], f: 90 } },
    }, seq: [['b', 1.2, 'Push straight'], ['b', 2, 'Hold 2 s'], ['a', 1.6, 'Release'], ['a', 0.5, 'Rest']],
  },
  sts: {
    prop: seat, poses: {
      a: { hip: [110, 121], torso: 180, arm: [70, 88], N: { a: [144, 170], f: 90 }, F: { a: [148, 170], f: 90 } },
      m: { hip: [116, 117], torso: 142, arm: [70, 88], N: { a: [144, 170], f: 90 }, F: { a: [148, 170], f: 90 } },
      b: { hip: [144, 87], torso: 180, arm: [70, 88], N: { a: [144, 170], f: 90 }, F: { a: [148, 170], f: 90 } },
    }, seq: [['m', 0.9, 'Lean forwards'], ['b', 1.3, 'Stand'], ['b', 0.8, 'Tall'], ['m', 2.2, 'Lower 3 s'], ['a', 0.8, 'Lower 3 s']],
  },
  stagger: {
    prop: seat, poses: {
      a: { hip: [110, 121], torso: 180, arm: [70, 88], N: { a: [138, 170], f: 90 }, F: { a: [166, 170], f: 90 } },
      m: { hip: [116, 117], torso: 142, arm: [70, 88], N: { a: [138, 170], f: 90 }, F: { a: [166, 170], f: 90 } },
      b: { hip: [142, 88], torso: 180, arm: [70, 88], N: { a: [138, 170], f: 90 }, F: { a: [158, 170], f: 90 } },
    }, seq: [['m', 0.9, 'Lean forwards'], ['b', 1.3, 'Stand'], ['b', 0.8, 'Tall'], ['m', 2.2, 'Lower 3 s'], ['a', 0.8, 'Lower 3 s']],
  },
  minisquat: {
    prop: chairFront, poses: {
      a: stand,
      b: on(stand, { hip: [134, 99], torso: 153, arm: [40, 75] }),
    }, seq: [['b', 2, 'Hips back'], ['b', 0.8, 'Pause'], ['a', 1.6, 'Push up'], ['a', 0.5, 'Tall']],
  },
  balance: {
    prop: '<path class="d-line" d="M214 74V176M214 124H246V176"/>', poses: {
      a: on(stand, { arm: [14, 30], F: { t: 4, k: 6 } }),
      b: on(stand, { hip: [148, 88], arm: [40, 60], F: { t: 38, k: 78 } }),
      c: on(stand, { hip: [151, 88], torso: 182, arm: [46, 66], F: { t: 36, k: 78 } }),
    }, seq: [['b', 1.2, 'Lift foot'], ['c', 1.5, 'Hold steady'], ['b', 1.5, 'Hold steady'], ['c', 1.5, 'Hold steady'], ['a', 1, 'Lower']],
  },
  reach: {
    prop: '<path class="d-prop2" d="M206 176l6-16 6 16zM84 176l6-16 6 16z"/>', poses: {
      a: on(stand, { hip: [147, 90], arm: [50, 70], F: { a: [156, 158], f: 80 } }),
      b: on(stand, { hip: [138, 95], torso: 176, arm: [50, 70], F: { a: [194, 156], f: 100 } }),
      c: on(stand, { hip: [144, 95], torso: 158, arm: [50, 70], F: { a: [104, 160], f: 50 } }),
    }, seq: [['b', 1.5, 'Tap in front'], ['a', 1.2, 'Back to middle'], ['c', 1.5, 'Tap behind'], ['a', 1.2, 'Back to middle']],
  },
  stepup: {
    prop: step(162, 154, 62), poses: {
      a: { hip: [146, 89], torso: 170, arm: [20, 50], N: { a: [180, 149], f: 90 }, F: { a: [140, 170], f: 90 } },
      m: { hip: [166, 76], torso: 166, arm: [20, 50], N: { a: [180, 149], f: 90 }, F: { a: [154, 146], f: 70 } },
      b: { hip: [180, 66], torso: 180, arm: [20, 50], N: { a: [180, 149], f: 90 }, F: { a: [184, 149], f: 90 } },
    }, seq: [['m', 0.9, 'Push through heel'], ['b', 0.9, 'Stand tall'], ['b', 0.7, 'Stand tall'], ['m', 1.4, 'Lower 3 s'], ['a', 1.4, 'Lower 3 s'], ['a', 0.4, 'Reset']],
  },
  stepdown: {
    prop: step(132, 161, 56), poses: {
      a: { hip: [156, 73], torso: 180, arm: [70, 88], N: { a: [156, 156], f: 90 }, F: { a: [162, 152], f: 100 } },
      b: { hip: [146, 86], torso: 164, arm: [70, 88], N: { a: [156, 156], f: 90 }, F: { a: [164, 168], f: 112 } },
    }, seq: [['b', 2.4, 'Lower'], ['b', 0.5, 'Tap heel'], ['a', 1.8, 'Push up'], ['a', 0.5, 'Tall']],
  },
  splitsquat: {
    prop: '', poses: {
      a: { hip: [147, 96], torso: 180, arm: [20, 62], N: { a: [184, 170], f: 90 }, F: { a: [112, 163], f: 50 } },
      b: { hip: [150, 110], torso: 176, arm: [20, 62], N: { a: [184, 170], f: 90 }, F: { a: [112, 163], f: 50 } },
    }, seq: [['b', 2.2, 'Lower halfway'], ['b', 0.6, 'Pause'], ['a', 1.6, 'Push up'], ['a', 0.5, 'Tall']],
  },
  bandwalk: {
    prop: '', band: (j) => [j.N.knee, j.F.knee], poses: {
      a: { w: 8, hip: [182, 95], torso: 180, arm: [-38, 48], N: { p: [[171, 132], [172, 170]], f: -45 }, F: { p: [[193, 132], [192, 170]], f: 45 } },
      b: { w: 8, hip: [164, 97], torso: 180, arm: [-38, 48], N: { p: [[144, 133], [136, 170]], f: -45 }, F: { p: [[184, 133], [192, 170]], f: 45 } },
      c: { w: 8, hip: [146, 95], torso: 180, arm: [-38, 48], N: { p: [[135, 132], [136, 170]], f: -45 }, F: { p: [[157, 132], [156, 170]], f: 45 } },
    }, seq: [['b', 1, 'Step out'], ['c', 1, 'Follow slowly'], ['c', 0.4, 'Keep tension'], ['b', 1, 'Step back'], ['a', 1, 'Follow slowly'], ['a', 0.4, 'Keep tension']],
  },
  cycle: {
    prop: '<path class="d-line" d="M118 98H142M130 98L158 144L198 90M192 86H206M158 144L130 176M158 144L196 176M118 176H208"/><circle class="d-ring" cx="158" cy="144" r="17"/>',
    poses: Object.fromEntries([0, 1, 2, 3].map((q) => [q, pedal(q * 90)])),
    at: (time) => ({ pose: pedal(time * 150), label: 'Smooth and easy' }), seq: [],
  },
};

function pedal(deg) {
  const c = (d) => [158 + Math.sin(d * rad) * 17, 138 - Math.cos(d * rad) * 17];
  return { hip: [130, 90], torso: 152, arm: [40, 60], N: { a: c(deg), f: 82 }, F: { a: c(deg + 180), f: 82 } };
}

function sample(demo, time) {
  if (demo.at) return demo.at(time);
  const total = demo.seq.reduce((s, x) => s + x[1], 0);
  let left = time % total;
  let from = demo.seq[demo.seq.length - 1][0];
  for (const [to, dur, label] of demo.seq) {
    if (left < dur) {
      const k = left / dur;
      return { pose: mix(demo.poses[from], demo.poses[to], k * k * (3 - 2 * k)), label };
    }
    left -= dur; from = to;
  }
  return { pose: demo.poses[from], label: '' };
}

const P = (pts) => pts.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L');
const line = (cls, ...pts) => `<path class="${cls}" d="M${P(pts)}"/>`;

export function frame(demo, time) {
  const { pose, label } = sample(demo, time);
  const j = solve(pose);
  const L = (l, c) => line(`d-thigh ${c}`, l.hip, l.knee) + line(`d-shin ${c}`, l.knee, l.ankle) + line(`d-foot ${c}`, l.ankle, l.toe);
  const svg = demo.prop + L(j.F, 'far') + (j.elbow2 ? line('d-arm', j.shoulder, j.elbow2, j.hand2) : '')
    + line('d-torso', j.hip, j.shoulder) + `<circle class="d-head" cx="${j.head[0].toFixed(1)}" cy="${j.head[1].toFixed(1)}" r="10.5"/>`
    + L(j.N, 'near') + (j.glow ? `<g opacity="${j.glow.toFixed(2)}">${line('d-glow', go2(j.N.hip, j.N.knee, 0.3), go2(j.N.hip, j.N.knee, 0.8))}</g>` : '')
    + (demo.band ? line('d-band', ...demo.band(j)) : '')
    + `<circle class="d-knee" cx="${j.N.knee[0].toFixed(1)}" cy="${j.N.knee[1].toFixed(1)}" r="5"/>` + line('d-arm', j.shoulder, j.elbow, j.hand);
  return { svg, label };
}
const go2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** Mounts a looping demo in el. Stops by itself once el leaves the page. */
export function mount(el, id, { mirror = false, still = false, name = '' } = {}) {
  const demo = DEMOS[id];
  const flip = mirror ? ' transform="matrix(-1 0 0 1 320 0)"' : '';
  const lying = demo.prop.startsWith(mat);
  const svgHead = `<svg viewBox="${lying ? '35 30 250 161' : '0 -24 320 206'}" role="img" aria-label="Animated demonstration: ${name}"><path class="d-floor" d="M20 ${lying ? 182 : 176}H300"/><g${flip}></g></svg>`;
  if (still) {
    el.innerHTML = svgHead;
    const t = demo.seq.length ? demo.seq[0][1] + (demo.seq[1][0] === demo.seq[0][0] ? 0.05 : 0) : 0.3;
    el.querySelector('g').innerHTML = frame(demo, t).svg;
    return;
  }
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let speed = 1, time = 0, prev = performance.now();
  el.innerHTML = `${svgHead}<p class="d-label" aria-hidden="true"></p><div class="d-ctl"><button type="button" data-d="play"></button><button type="button" data-d="slow" aria-pressed="false">Slow</button></div>`;
  const g = el.querySelector('g'), lab = el.querySelector('.d-label'), play = el.querySelector('[data-d=play]'), slow = el.querySelector('[data-d=slow]');
  const draw = () => { const f = frame(demo, time); g.innerHTML = f.svg; if (lab.textContent !== f.label) lab.textContent = f.label; };
  const tick = (now) => {
    if (!el.isConnected || !playing) return;
    time += Math.min(now - prev, 100) / 1000 * speed; prev = now; draw(); requestAnimationFrame(tick);
  };
  const run = () => { play.textContent = playing ? 'Pause' : 'Play'; if (playing) { prev = performance.now(); requestAnimationFrame(tick); } };
  play.onclick = () => { playing = !playing; run(); };
  slow.onclick = () => { speed = speed === 1 ? 0.5 : 1; slow.setAttribute('aria-pressed', String(speed !== 1)); };
  draw(); run();
}
