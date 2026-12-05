/**
 * The LiveWave demo scene: a flat, original illustration of a small night-time
 * studio, drawn on a canvas so it can be animated frame by frame.
 *
 * It is used two ways:
 *  - as the "Demo clip" video source in the studio (no camera needed), and
 *  - to render the poster frames behind the streams in the feed.
 *
 * Everything here is drawn with canvas primitives: no external assets, no
 * images, no fonts beyond the ones the page already loads.
 */

const W = 540;
const H = 960;

const PALETTES = {
  night: { sky: ['#1b1140', '#0a0812'], wall: '#171230', accent: '#a855f7', accent2: '#22d3ee', lamp: '#ffb066' },
  warm: { sky: ['#2a1408', '#0a0608'], wall: '#241408', accent: '#fb923c', accent2: '#f97316', lamp: '#ffc078' },
  cool: { sky: ['#07182c', '#05080f'], wall: '#0d1a2b', accent: '#38bdf8', accent2: '#6366f1', lamp: '#7dd3fc' },
  green: { sky: ['#06170f', '#04080a'], wall: '#0a1c14', accent: '#34d399', accent2: '#0ea5e9', lamp: '#a7f3d0' },
  pink: { sky: ['#22081c', '#08040a'], wall: '#1d0a1a', accent: '#f472b6', accent2: '#a855f7', lamp: '#fbcfe8' },
};

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNote(ctx, x, y, s, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.55, s * 0.42, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + s * 0.4, y - s * 2.1, s * 0.16, s * 2.1);
  ctx.beginPath();
  ctx.moveTo(x + s * 0.56, y - s * 2.1);
  ctx.quadraticCurveTo(x + s * 1.1, y - s * 1.8, x + s * 0.72, y - s * 1.2);
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.16;
  ctx.stroke();
  ctx.restore();
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} w  target width in px
 * @param {number} h  target height in px
 * @param {number} t  time in seconds
 * @param {string} palette  key of PALETTES
 */
export function drawScene(ctx, w, h, t, palette = 'night') {
  const p = PALETTES[palette] || PALETTES.night;
  ctx.save();
  ctx.scale(w / W, h / H);

  /* room background */
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, p.sky[0]);
  bg.addColorStop(1, p.sky[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  /* window with night sky */
  const wx = 320;
  const wy = 150;
  const ww = 170;
  const wh = 250;
  ctx.save();
  roundRect(ctx, wx, wy, ww, wh, 14);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#0b1b3a');
  sky.addColorStop(1, '#132a52');
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  // stars
  for (let i = 0; i < 14; i += 1) {
    const sx = wx + ((i * 73) % ww);
    const sy = wy + ((i * 131) % wh);
    const tw = 0.35 + 0.3 * Math.sin(t * 1.6 + i);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dbeafe';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // moon
  glow(ctx, wx + ww * 0.68, wy + wh * 0.28, 60, '#fef3c7', 0.45);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(wx + ww * 0.68, wy + wh * 0.28, 20, 0, Math.PI * 2);
  ctx.fill();
  // city line
  ctx.fillStyle = 'rgba(8, 12, 26, 0.9)';
  for (let i = 0; i < 6; i += 1) {
    const bw = 22 + ((i * 17) % 26);
    const bh = 30 + ((i * 37) % 70);
    ctx.fillRect(wx + i * 30 - 6, wy + wh - bh, bw, bh);
  }
  ctx.restore();
  // window frame
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 5;
  roundRect(ctx, wx, wy, ww, wh, 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.lineWidth = 3;
  ctx.stroke();

  /* shelf with books and a plant */
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  roundRect(ctx, 40, 300, 170, 10, 4);
  ctx.fill();
  const bookCols = ['#f472b6', '#38bdf8', '#fbbf24', '#a78bfa'];
  bookCols.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.globalAlpha = 0.85;
    roundRect(ctx, 52 + i * 16, 300 - 42 + (i % 2) * 6, 12, 42 - (i % 2) * 6, 3);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  // plant
  ctx.fillStyle = '#0f766e';
  roundRect(ctx, 140, 262, 34, 38, 6);
  ctx.fill();
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) {
    const sway = Math.sin(t * 0.9 + i) * 3;
    ctx.beginPath();
    ctx.moveTo(157 + i * 3 - 3, 262);
    ctx.quadraticCurveTo(150 + i * 8 + sway, 232, 146 + i * 9 + sway, 214 - i * 4);
    ctx.stroke();
  }

  /* lamp on the left */
  const lampX = 84;
  const lampY = 470;
  glow(ctx, lampX, lampY + 40, 190, p.lamp, 0.16 + 0.03 * Math.sin(t * 1.1));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(lampX - 3, lampY + 40, 6, 250);
  ctx.fillStyle = p.lamp;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(lampX - 46, lampY + 40);
  ctx.lineTo(lampX + 46, lampY + 40);
  ctx.lineTo(lampX + 30, lampY - 10);
  ctx.lineTo(lampX - 30, lampY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  /* soft room light from the window */
  glow(ctx, wx + ww / 2, wy + wh / 2, 320, p.accent2, 0.1);

  /* ---- character ---- */
  const bob = Math.sin(t * 1.15) * 3.5;
  const breathe = Math.sin(t * 1.15 + 0.4) * 0.012;
  ctx.save();
  ctx.translate(270, 676 + bob);

  // torso
  ctx.fillStyle = p.accent;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(-96, 150);
  ctx.quadraticCurveTo(-92, -6, 0, -6);
  ctx.quadraticCurveTo(92, -6, 96, 150);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // collar
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(-26, -16);
  ctx.quadraticCurveTo(0, 26, 26, -16);
  ctx.quadraticCurveTo(0, 6, -26, -16);
  ctx.fill();

  // neck
  ctx.fillStyle = '#e9b48f';
  roundRect(ctx, -20, -58, 40, 48, 14);
  ctx.fill();

  // head group
  ctx.save();
  ctx.translate(0, -108 + Math.sin(t * 1.15 + 0.8) * 1.5);
  ctx.rotate(Math.sin(t * 0.7) * 0.02);
  ctx.scale(1 + breathe, 1 + breathe);

  // hair back
  ctx.fillStyle = '#221a2e';
  ctx.beginPath();
  ctx.ellipse(0, -6, 70, 72, 0, 0, Math.PI * 2);
  ctx.fill();
  // face
  ctx.fillStyle = '#f2c39c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 62, 0, 0, Math.PI * 2);
  ctx.fill();
  // hair top
  ctx.fillStyle = '#2b2138';
  ctx.beginPath();
  ctx.moveTo(-58, -6);
  ctx.quadraticCurveTo(-64, -72, 0, -70);
  ctx.quadraticCurveTo(64, -72, 58, -6);
  ctx.quadraticCurveTo(40, -42, 0, -40);
  ctx.quadraticCurveTo(-40, -42, -58, -6);
  ctx.fill();

  // eyes with blink
  const blinkPhase = (t % 3.6) / 3.6;
  const eyeOpen = blinkPhase > 0.94 ? 0.12 : 1;
  ctx.fillStyle = '#1f1729';
  [-22, 22].forEach((ex) => {
    ctx.beginPath();
    ctx.ellipse(ex, 2, 5.4, 6.4 * eyeOpen, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  // eyebrows
  ctx.strokeStyle = 'rgba(31,23,41,0.75)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  [-22, 22].forEach((ex) => {
    ctx.beginPath();
    ctx.moveTo(ex - 8, -14);
    ctx.quadraticCurveTo(ex, -18, ex + 8, -14);
    ctx.stroke();
  });

  // mouth: a soft talking pattern
  const talk = Math.max(0, Math.sin(t * 7.4) * 0.5 + Math.sin(t * 3.1) * 0.5);
  const mouthH = 2 + talk * 9;
  ctx.fillStyle = '#b4553f';
  ctx.beginPath();
  ctx.ellipse(0, 34, 11, mouthH, 0, 0, Math.PI * 2);
  ctx.fill();

  // headphones
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, -4, 70, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.fillStyle = p.accent2;
  [-66, 66].forEach((hx) => {
    roundRect(ctx, hx - 12, -14, 24, 44, 11);
    ctx.fill();
  });
  ctx.restore();
  ctx.restore();

  /* desk */
  ctx.fillStyle = 'rgba(10, 8, 18, 0.96)';
  roundRect(ctx, -10, 806, W + 20, 40, 16);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  roundRect(ctx, 20, 812, W - 40, 6, 3);
  ctx.fill();

  /* laptop on the desk */
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundRect(ctx, 316, 700, 150, 96, 10);
  ctx.fill();
  ctx.fillStyle = p.accent2;
  ctx.globalAlpha = 0.55 + 0.12 * Math.sin(t * 2.2);
  roundRect(ctx, 326, 710, 130, 76, 6);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, 300, 792, 180, 10, 5);
  ctx.fill();

  /* coffee cup */
  ctx.fillStyle = '#f8fafc';
  ctx.globalAlpha = 0.85;
  roundRect(ctx, 60, 748, 44, 54, 10);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(248,250,252,0.6)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(106, 774, 14, -1.2, 1.2);
  ctx.stroke();
  // steam
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(74 + i * 14, 742);
    ctx.quadraticCurveTo(70 + i * 14 + Math.sin(t * 2 + i) * 6, 722, 76 + i * 14, 704);
    ctx.stroke();
  }

  /* microphone on a boom arm */
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(470, 806);
  ctx.lineTo(452, 700);
  ctx.lineTo(392, 660);
  ctx.stroke();
  ctx.fillStyle = '#111827';
  roundRect(ctx, 366, 630, 44, 62, 20);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 4; i += 1) {
    roundRect(ctx, 374, 640 + i * 12, 28, 3, 2);
    ctx.fill();
  }

  /* floating notes */
  const notes = [
    { x: 150, s: 16, off: 0, col: p.accent2 },
    { x: 220, s: 12, off: 2.1, col: p.accent },
    { x: 330, s: 18, off: 3.6, col: p.accent2 },
    { x: 400, s: 13, off: 5.2, col: p.accent },
  ];
  notes.forEach((n) => {
    const phase = ((t + n.off) % 6) / 6;
    const y = 700 - phase * 520;
    const alpha = Math.sin(phase * Math.PI) * 0.75;
    drawNote(ctx, n.x + Math.sin(t * 1.4 + n.off) * 14, y, n.s, n.col, alpha);
  });

  /* vignette */
  const vig = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.2, W / 2, H * 0.5, H * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  /* film grain-ish flicker */
  ctx.globalAlpha = 0.02 + 0.01 * Math.sin(t * 11);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  ctx.restore();
}

export function startScene(canvas, palette = 'night') {
  const ctx = canvas.getContext('2d');
  let raf = 0;
  const started = performance.now();
  const frame = () => {
    const t = (performance.now() - started) / 1000;
    drawScene(ctx, canvas.width, canvas.height, t, palette);
    raf = requestAnimationFrame(frame);
  };
  frame();
  return () => cancelAnimationFrame(raf);
}
