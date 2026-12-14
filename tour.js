// The tour: on every way into the kitchen (computers only), the kitchen dims for a moment
// and four 8-bit arrows point at the basics: the radio, the request box, the cleaning wheel
// and Salvia's toys. Each spot is cut out of the dim and framed in gold pixels, with a short
// label beside it. One tap or key anywhere closes it.
//
// Everything is drawn on one small canvas (a cell is PX screen pixels) and scaled up without
// smoothing, so the arrows, the frames and the holes all come out blocky.

const PX = 3;
const GOLD = '#f2c94c';
const DARK = '#1d1a17';
const DIM = 'rgba(20, 18, 16, 0.45)';

const SPOTS = [
  { id: 'radio', text: 'tap the radio to switch station', toward: [1, 0.55] },
  { id: 'request', text: 'request a song here. it goes on air the next day', toward: [0.9, -0.75] },
  { id: 'wheel-open', text: 'the cleaning wheel: open it, and move your clip when your task is done', toward: [-1, 0.6] },
  { id: 'toys', also: ['talisman'], text: 'pet Salvia, shake the treats, tap the fish bowl and the hamsa. there is more to find', toward: [-0.9, -0.7] },
];

// a filled pixel square, in cells
const dot = (ctx, x, y, size, colour) => { ctx.fillStyle = colour; ctx.fillRect(Math.round(x) - (size >> 1), Math.round(y) - (size >> 1), size, size); };

// a pixel line from a to b (Bresenham), each step a little square
function line(ctx, [x0, y0], [x1, y1], size, colour) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    dot(ctx, x0, y0, size, colour);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// the arrow: a dark outline under a gold stroke, and a head made of two short strokes
function arrow(ctx, from, to) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const wing = (turn) => [to[0] - Math.cos(angle + turn) * 6, to[1] - Math.sin(angle + turn) * 6];
  const strokes = [[from, to], [wing(0.6), to], [wing(-0.6), to]];
  for (const [a, b] of strokes) line(ctx, a, b, 4, DARK);
  for (const [a, b] of strokes) line(ctx, a, b, 2, GOLD);
}

// where the segment from the centre of a rect toward a point leaves the rect (plus a margin)
function edgeToward(rect, [px, py], margin) {
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const hw = rect.width / 2 + margin, hh = rect.height / 2 + margin;
  const dx = px - cx, dy = py - cy;
  const t = Math.min(hw / Math.abs(dx || 1e-6), hh / Math.abs(dy || 1e-6));
  return [cx + dx * t, cy + dy * t];
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// one box round several elements (the toys and the hamsa floating above them)
function spotRect(ids) {
  const rects = ids.map((id) => document.getElementById(id))
    .filter((el) => el && !el.hidden)
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width && r.height);
  if (!rects.length) return null;
  const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right)), bottom = Math.max(...rects.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

export function mountTour({ isPhone }) {
  const layer = document.createElement('div');
  layer.id = 'tour';
  layer.hidden = true;
  layer.dataset.log = 'tour: close';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', 'a quick look around; tap anywhere to close');
  const canvas = document.createElement('canvas');
  layer.appendChild(canvas);
  const hint = document.createElement('p');
  hint.className = 'tour-hint';
  hint.textContent = 'a quick look around · tap anywhere to close';
  layer.appendChild(hint);
  const labels = SPOTS.map((spot) => {
    const p = document.createElement('p');
    p.className = 'tour-label';
    p.textContent = spot.text;
    layer.appendChild(p);
    return p;
  });
  document.body.appendChild(layer);

  let timer = null;

  function draw() {
    const w = innerWidth, h = innerHeight;
    canvas.width = Math.ceil(w / PX);
    canvas.height = Math.ceil(h / PX);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = DIM;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const arrows = [];
    SPOTS.forEach((spot, i) => {
      const label = labels[i];
      const rect = spotRect([spot.id, ...(spot.also ?? [])]);
      if (!rect) { label.hidden = true; return; }
      label.hidden = false;

      // the hole and its gold frame, on the cell grid
      const pad = 6;
      const x0 = Math.floor((rect.left - pad) / PX), y0 = Math.floor((rect.top - pad) / PX);
      const x1 = Math.ceil((rect.right + pad) / PX), y1 = Math.ceil((rect.bottom + pad) / PX);
      ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
      ctx.fillStyle = GOLD;
      for (let x = x0; x < x1; x += 2) { ctx.fillRect(x, y0 - 1, 1, 1); ctx.fillRect(x, y1, 1, 1); }
      for (let y = y0; y < y1; y += 2) { ctx.fillRect(x0 - 1, y, 1, 1); ctx.fillRect(x1, y, 1, 1); }

      // the label, out from the spot toward the middle of the screen
      const [tx, ty] = spot.toward;
      label.style.maxWidth = `${Math.min(260, w * 0.3)}px`;
      const lw = label.offsetWidth, lh = label.offsetHeight;
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const reach = 70;
      let lx = cx + tx * (rect.width / 2 + reach) - (tx < 0 ? lw : tx > 0 ? 0 : lw / 2);
      let ly = cy + ty * (rect.height / 2 + reach) - (ty < 0 ? lh : ty > 0 ? 0 : lh / 2);
      lx = clamp(lx, 12, w - lw - 12);
      ly = clamp(ly, 12, h - lh - 12);
      label.style.left = `${lx}px`;
      label.style.top = `${ly}px`;

      // the arrow, from the label's edge to the spot's frame
      const lrect = { left: lx, top: ly, width: lw, height: lh };
      const from = edgeToward(lrect, [cx, cy], 6);
      const to = edgeToward(rect, from, pad + 6);
      arrows.push([from.map((v) => v / PX), to.map((v) => v / PX)]);
    });
    for (const [from, to] of arrows) arrow(ctx, from, to);
  }

  function close() {
    clearTimeout(timer);
    if (layer.hidden) return;
    layer.classList.remove('on');
    setTimeout(() => { layer.hidden = true; }, 250);
    removeEventListener('resize', draw);
    removeEventListener('keydown', close);
  }

  layer.addEventListener('click', close);

  return {
    // shown a moment after coming in, once the radio and the request box are in place
    show(delay = 1200) {
      clearTimeout(timer);
      if (isPhone()) return;
      timer = setTimeout(() => {
        layer.hidden = false;
        draw();
        requestAnimationFrame(() => layer.classList.add('on'));
        addEventListener('resize', draw);
        addEventListener('keydown', close);
      }, delay);
    },
    close,
  };
}
