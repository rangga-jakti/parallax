// PARALLAX scene graph: four hand-drawn vector biomes rendered by one
// parametric pipeline. Both panels run the exact same painter; the ALTERED
// panel receives a set of MutationDescriptors (ids) and each painter flips
// exactly those nodes: EMISSIVE (lit/dark), HUE_SHIFT (complementary color),
// NODE_OMIT (silhouette gone), MIRROR_POSE (direction flipped) and one
// DEPTH_DIFF per biome, an element sitting on the wrong depth layer so it
// drifts against its twin when the cursor moves (the parallax tell).
//
// Every mutation is registered with its hit circle, so click detection is
// derived from the scene graph, never from hand-tuned click coordinates.

export const PANEL_W = 612;
export const PANEL_H = 400;

export const THEMES = [
  { key: 'market', name: 'Night Market', paint: paintMarket },
  { key: 'harbor', name: 'Dusk Harbor', paint: paintHarbor },
  { key: 'forest', name: 'Pine Cabin', paint: paintForest },
  { key: 'oasis', name: 'Oasis', paint: paintOasis },
];

// id, x, y, radius, kind, label. Coordinates are panel-local.
export const MUTATIONS = {
  harbor: [
    ['lamp-room', 96, 104, 30, 'EMISSIVE', 'lighthouse lamp lit / dark'],
    ['dock-flag', 516, 84, 32, 'MIRROR_POSE', 'dock flag flies the other way'],
    ['moon-path', 318, 344, 40, 'NODE_OMIT', 'moonlight path on the water'],
    ['hull-color', 216, 306, 42, 'HUE_SHIFT', 'fishing boat hull red / teal'],
    ['crane-hook', 452, 176, 36, 'MIRROR_POSE', 'crane hook raised / lowered'],
    ['gull-trio', 150, 252, 30, 'NODE_OMIT', 'three gulls on the posts / two'],
    ['cabin-window', 268, 272, 26, 'EMISSIVE', 'boat cabin window lit / dark'],
    ['string-lantern', 392, 128, 30, 'HUE_SHIFT', 'festoon lantern red / green'],
    ['dock-cat', 356, 356, 28, 'NODE_OMIT', 'cat sitting on the dock'],
    ['depth-buoy', 540, 330, 30, 'DEPTH_DIFF', 'buoy rides the wrong depth layer'],
  ],
  market: [
    ['hero-lantern', 306, 92, 40, 'HUE_SHIFT', 'great lantern red / emerald'],
    ['steam-pot', 128, 268, 38, 'NODE_OMIT', 'steam curling from the soup pot'],
    ['neon-sign', 486, 130, 38, 'HUE_SHIFT', 'neon sign bowl / teapot'],
    ['canopy', 452, 226, 42, 'MIRROR_POSE', 'stall canopy open / folded'],
    ['fruit-stack', 196, 322, 36, 'NODE_OMIT', 'pyramid of oranges / one row'],
    ['lucky-cat', 96, 150, 32, 'MIRROR_POSE', 'lucky cat paw up / down'],
    ['bulb-string', 210, 66, 34, 'EMISSIVE', 'one festoon bulb dark'],
    ['banner', 360, 176, 34, 'HUE_SHIFT', 'banner cloth crimson / indigo'],
    ['umbrella', 540, 300, 36, 'HUE_SHIFT', 'parasol stripes pink / cyan'],
    ['depth-lantern', 56, 300, 30, 'DEPTH_DIFF', 'paper lantern on the wrong layer'],
  ],
  forest: [
    ['attic-window', 306, 128, 32, 'EMISSIVE', 'attic window lit / dark'],
    ['woodpile', 452, 316, 40, 'NODE_OMIT', 'firewood stack full / gone'],
    ['cabin-door', 306, 268, 34, 'HUE_SHIFT', 'door maroon / moss green'],
    ['chimney-smoke', 392, 84, 36, 'NODE_OMIT', 'smoke curling from the chimney'],
    ['owl', 128, 150, 30, 'NODE_OMIT', 'owl watching from the branch'],
    ['stepping-stone', 216, 356, 32, 'MIRROR_POSE', 'stepping stone whole / split'],
    ['mushrooms', 96, 340, 30, 'NODE_OMIT', 'mushroom cluster of three / one'],
    ['gate', 512, 300, 34, 'MIRROR_POSE', 'garden gate shut / swung open'],
    ['porch-lantern', 356, 220, 28, 'EMISSIVE', 'porch lantern lit / dark'],
    ['depth-fox', 168, 300, 32, 'DEPTH_DIFF', 'fox on the wrong depth layer'],
  ],
  oasis: [
    ['third-palm', 306, 130, 40, 'NODE_OMIT', 'three palms on the islet / two'],
    ['tent-cloth', 128, 262, 44, 'HUE_SHIFT', 'caravan tent stripes orange / blue'],
    ['camel', 452, 286, 44, 'MIRROR_POSE', 'camel standing / kneeling'],
    ['water-jug', 216, 340, 28, 'MIRROR_POSE', 'water jug upright / tipped'],
    ['lotus', 356, 344, 34, 'NODE_OMIT', 'lotus blooms on the pool'],
    ['dune-peak', 516, 150, 40, 'MIRROR_POSE', 'far dune single peak / double'],
    ['tent-flag', 128, 188, 28, 'HUE_SHIFT', 'tent pennant gold / violet'],
    ['carpet', 306, 366, 38, 'HUE_SHIFT', 'woven carpet rust / teal'],
    ['date-clusters', 196, 168, 32, 'EMISSIVE', 'date clusters glowing / dull'],
    ['depth-jug', 540, 356, 28, 'DEPTH_DIFF', 'brass ewer on the wrong layer'],
  ],
};

export function mutationsFor(themeKey, count, seed) {
  const all = MUTATIONS[themeKey].map(([id, x, y, r, kind, label]) => ({ id, x, y, r, kind, label }));
  const rnd = mulberry(seed * 7919 + themeKey.length * 131);
  const pool = all.slice();
  // Always keep the depth-diff in play: it is the signature mechanic.
  const depth = pool.pop();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count - 1).concat(depth);
}

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- shared vector helpers -------------------------------------------------

function grad(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) g.addColorStop(at, color);
  return g;
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function line(ctx, x0, y0, x1, y1, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function starField(ctx, seed, count, maxY, alpha) {
  const rnd = mulberry(seed);
  for (let i = 0; i < count; i++) {
    const x = rnd() * PANEL_W;
    const y = rnd() * maxY;
    const r = 0.6 + rnd() * 1.4;
    ctx.fillStyle = `rgba(255,246,220,${(alpha * (0.4 + rnd() * 0.6)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function lantern(ctx, x, y, r, body, rib, lit) {
  if (lit) glow(ctx, x, y, r * 3.1, 'rgba(255,190,90,0.30)');
  ellipse(ctx, x, y, r, r * 0.82, body);
  ctx.strokeStyle = rib;
  ctx.lineWidth = 1.4;
  for (const f of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(f) * r + 0.1, r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  rect(ctx, x - r * 0.34, y - r * 0.95, r * 0.68, 4, '#3a2415');
  rect(ctx, x - r * 0.34, y + r * 0.82, r * 0.68, 4, '#3a2415');
  line(ctx, x, y + r * 0.86 + 4, x, y + r * 0.86 + 13, '#d8a03c', 2);
  circle(ctx, x, y + r * 0.86 + 16, 2.6, '#d8a03c');
}

function festoon(ctx, x0, y0, x1, y1, sag, count, colors, darkIndex, t) {
  ctx.strokeStyle = 'rgba(20,14,30,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, Math.max(y0, y1) + sag * 2, x1, y1);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    const f = (i + 0.5) / count;
    const x = (1 - f) * (1 - f) * x0 + 2 * (1 - f) * f * ((x0 + x1) / 2) + f * f * x1;
    const y = (1 - f) * (1 - f) * y0 + 2 * (1 - f) * f * (Math.max(y0, y1) + sag * 2) + f * f * y1;
    const sway = Math.sin(t * 1.4 + i * 1.7) * 1.6;
    if (i === darkIndex) {
      circle(ctx, x + sway, y + 7, 5, '#2c2c38');
    } else {
      glow(ctx, x + sway, y + 7, 17, 'rgba(255,200,110,0.28)');
      circle(ctx, x + sway, y + 7, 5, colors[i % colors.length]);
      circle(ctx, x + sway - 1.6, y + 5.4, 1.7, 'rgba(255,255,255,0.85)');
    }
  }
}

function windowPane(ctx, x, y, w, h, lit) {
  rect(ctx, x - 2, y - 2, w + 4, h + 4, '#241a2e');
  if (lit) {
    glow(ctx, x + w / 2, y + h / 2, w * 1.5, 'rgba(255,196,96,0.35)');
    rect(ctx, x, y, w, h, '#ffd98a');
    rect(ctx, x, y + h * 0.55, w, h * 0.45, '#f5b95e');
  } else {
    rect(ctx, x, y, w, h, '#232c44');
    poly(ctx, [[x, y + h], [x + w * 0.55, y], [x + w * 0.8, y], [x + w * 0.25, y + h]], 'rgba(140,170,220,0.20)');
  }
  line(ctx, x + w / 2, y, x + w / 2, y + h, '#241a2e', 2);
  line(ctx, x, y + h / 2, x + w, y + h / 2, '#241a2e', 2);
}

// ---- Night Market (cover biome: highest luminance contrast) ----------------

function paintMarket(ctx, mut, t, variant, depthShift) {
  const skies = [
    [[0, '#171233'], [0.55, '#33204f'], [1, '#5c2a52']],
    [[0, '#0d1b3a'], [0.55, '#27355e'], [1, '#6e3455']],
    [[0, '#1d0f2e'], [0.55, '#46204a'], [1, '#7a2e4a']],
  ][variant];
  rect(ctx, 0, 0, PANEL_W, PANEL_H, grad(ctx, 0, 0, 0, PANEL_H, skies));
  starField(ctx, 4242, 70, 150, 0.8);
  circle(ctx, 552, 46, 17, '#f7ead0');
  circle(ctx, 544, 40, 15, skies[0][1]);

  // rooftops silhouette
  poly(ctx, [[0, 150], [70, 118], [140, 150], [210, 108], [300, 146], [380, 112], [470, 148], [540, 116], [612, 146], [612, 400], [0, 400]], '#1d1430');
  for (let i = 0; i < 16; i++) {
    const x = 18 + i * 38;
    const y = 132 + ((i * 37) % 26);
    windowPane(ctx, x, y, 11, 14, i % 3 !== 1);
  }

  // festoon strings, one bulb can be dark
  festoon(ctx, -6, 26, 300, 14, 26, 9, ['#ffd98a', '#ff9d7a', '#ffe9b0'], mut.has('bulb-string') ? 4 : -1, t);
  festoon(ctx, 312, 12, 618, 30, 30, 9, ['#ffe9b0', '#ffb27a', '#ffd98a'], -1, t + 2);

  // the great lantern, hero of the cover
  line(ctx, 306, 0, 306, 44, '#120c22', 3);
  const heroBody = mut.has('hero-lantern') ? '#1f9d74' : '#d93b3b';
  const heroRib = mut.has('hero-lantern') ? '#0f5f45' : '#8c1f28';
  lantern(ctx, 306, 92, 40, heroBody, heroRib, true);
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('福', 306, 102);

  // lucky cat on its shelf, paw up or down
  rect(ctx, 58, 186, 76, 8, '#3a2415');
  ellipse(ctx, 96, 162, 21, 24, '#f4ede0');
  circle(ctx, 96, 132, 17, '#f4ede0');
  poly(ctx, [[84, 122], [86, 108], [96, 118]], '#f4ede0');
  poly(ctx, [[108, 122], [106, 108], [96, 118]], '#f4ede0');
  poly(ctx, [[86, 119], [87, 112], [93, 117]], '#e88ca0');
  poly(ctx, [[106, 119], [105, 112], [99, 117]], '#e88ca0');
  circle(ctx, 90, 131, 2.2, '#26202e');
  circle(ctx, 102, 131, 2.2, '#26202e');
  ellipse(ctx, 96, 168, 10, 13, '#e8b84b');
  if (mut.has('lucky-cat')) {
    ellipse(ctx, 116, 172, 7, 12, '#f4ede0', 0.5);
  } else {
    ellipse(ctx, 118, 140, 7, 13, '#f4ede0', -0.35);
    circle(ctx, 121, 128, 6, '#f4ede0');
  }
  ellipse(ctx, 76, 172, 7, 12, '#f4ede0', -0.5);

  // banner cloth between poles
  line(ctx, 330, 140, 330, 216, '#241a2e', 4);
  line(ctx, 390, 140, 390, 216, '#241a2e', 4);
  const wave = Math.sin(t * 2) * 2;
  poly(ctx, [[330, 146], [390, 146 + wave], [390, 206 + wave], [330, 206]], mut.has('banner') ? '#2e4fd9' : '#c22e3e');
  poly(ctx, [[330, 164], [390, 164 + wave], [390, 176 + wave], [330, 176]], 'rgba(255,233,176,0.9)');
  circle(ctx, 360, 156, 6, '#ffe9b0');

  // neon sign: bowl or teapot glyph
  roundRect(ctx, 448, 96, 76, 66, 8, '#140f26');
  ctx.strokeStyle = '#ff5fa2';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(448, 96, 76, 66, 8);
  ctx.stroke();
  glow(ctx, 486, 129, 52, 'rgba(255,95,162,0.22)');
  ctx.strokeStyle = '#7df2ff';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  if (mut.has('neon-sign')) {
    ctx.beginPath(); // teapot
    ctx.ellipse(486, 134, 19, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    line(ctx, 468, 128, 456, 118, '#7df2ff', 3.4);
    ctx.beginPath();
    ctx.arc(506, 132, 8, -1.2, 1.2);
    ctx.stroke();
    line(ctx, 478, 120, 494, 120, '#7df2ff', 3.4);
    circle(ctx, 486, 115, 3.4, '#7df2ff');
  } else {
    ctx.beginPath(); // noodle bowl with chopsticks
    ctx.arc(486, 126, 20, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    line(ctx, 466, 126, 506, 126, '#7df2ff', 3.4);
    line(ctx, 478, 146, 494, 146, '#7df2ff', 3.4);
    line(ctx, 492, 122, 508, 104, '#ffd98a', 3);
    line(ctx, 500, 124, 514, 108, '#ffd98a', 3);
    ctx.beginPath();
    ctx.moveTo(476, 118);
    ctx.quadraticCurveTo(472, 110, 477, 104);
    ctx.stroke();
  }

  // ground and stalls
  rect(ctx, 0, 330, PANEL_W, 70, grad(ctx, 0, 330, 0, 400, [[0, '#2c1c34'], [1, '#170f22']]));
  for (let i = 0; i < 9; i++) ellipse(ctx, 40 + i * 68, 362 + (i % 3) * 12, 30, 5, 'rgba(255,190,110,0.07)');

  // soup stall left: pot with or without steam
  poly(ctx, [[52, 214], [204, 214], [186, 182], [70, 182]], '#7a2e4a');
  poly(ctx, [[70, 182], [100, 182], [92, 214], [52, 214]], '#93395c');
  poly(ctx, [[130, 182], [160, 182], [152, 214], [122, 214]], '#93395c');
  rect(ctx, 62, 214, 8, 118, '#3a2415');
  rect(ctx, 186, 214, 8, 118, '#3a2415');
  rect(ctx, 56, 296, 144, 12, '#5a3a22');
  rect(ctx, 56, 308, 144, 26, '#43301e');
  ellipse(ctx, 128, 292, 34, 9, '#8a93a6');
  poly(ctx, [[94, 292], [162, 292], [154, 318], [102, 318]], '#6b7488');
  ellipse(ctx, 128, 291, 29, 6.5, '#e8a04c');
  circle(ctx, 116, 290, 3, '#7ac74f');
  circle(ctx, 138, 292, 3, '#d93b3b');
  if (!mut.has('steam-pot')) {
    ctx.strokeStyle = 'rgba(240,244,255,0.75)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const dx of [-16, 0, 16]) {
      const ph = Math.sin(t * 2.2 + dx) * 4;
      ctx.beginPath();
      ctx.moveTo(128 + dx, 282);
      ctx.bezierCurveTo(120 + dx + ph, 266, 138 + dx - ph, 254, 128 + dx + ph, 238);
      ctx.stroke();
    }
  }
  lantern(ctx, 76, 238, 13, '#e8862e', '#9c5416', true);
  lantern(ctx, 180, 238, 13, '#d93b3b', '#8c1f28', true);

  // fruit stall center: orange pyramid or a single row
  rect(ctx, 238, 306, 136, 10, '#5a3a22');
  rect(ctx, 238, 316, 136, 20, '#43301e');
  rect(ctx, 248, 336, 8, 22, '#3a2415');
  rect(ctx, 356, 336, 8, 22, '#3a2415');
  const orange = (x, y) => { circle(ctx, x, y, 10, '#f08c1e'); circle(ctx, x - 3, y - 3.4, 3, 'rgba(255,255,255,0.55)'); ellipse(ctx, x + 3, y - 10, 4.4, 2.2, '#4d9d4d', -0.6); };
  for (let i = 0; i < 5; i++) orange(262 + i * 22, 298);
  if (!mut.has('fruit-stack')) {
    for (let i = 0; i < 4; i++) orange(273 + i * 22, 280);
    for (let i = 0; i < 3; i++) orange(284 + i * 22, 262);
    orange(306, 244);
  }
  for (let i = 0; i < 4; i++) { circle(ctx, 252 + i * 20, 326, 8, '#c22e3e'); circle(ctx, 249 + i * 20, 323, 2.4, 'rgba(255,255,255,0.5)'); }

  // right stall: canopy open or folded
  rect(ctx, 408, 296, 120, 12, '#5a3a22');
  rect(ctx, 408, 308, 120, 28, '#43301e');
  line(ctx, 452, 296, 452, 196, '#3a2415', 5);
  if (mut.has('canopy')) {
    poly(ctx, [[452, 196], [466, 252], [452, 262], [438, 252]], '#2e7d6b');
    poly(ctx, [[452, 196], [458, 250], [452, 262]], '#3ba08a');
  } else {
    poly(ctx, [[452, 196], [532, 252], [372, 252]], '#2e7d6b');
    poly(ctx, [[452, 196], [492, 252], [452, 252]], '#3ba08a');
    poly(ctx, [[452, 196], [412, 252], [452, 252]], '#256b5c');
    for (let i = 0; i < 8; i++) circle(ctx, 382 + i * 20, 254, 7, i % 2 ? '#2e7d6b' : '#3ba08a');
  }
  for (let i = 0; i < 5; i++) lantern(ctx, 424 + i * 24, 282, 9, ['#ffd98a', '#ff9d7a', '#a8e063', '#7df2ff', '#ffb3d9'][i], 'rgba(0,0,0,0.35)', true);

  // parasol far right, stripe hue flips
  line(ctx, 540, 356, 540, 272, '#3a2415', 4);
  const stripeA = mut.has('umbrella') ? '#22b8cf' : '#e85d9e';
  const stripeB = mut.has('umbrella') ? '#b8f2ff' : '#ffd3e6';
  for (let i = 0; i < 6; i++) {
    const a0 = Math.PI + (i * Math.PI) / 6;
    const a1 = Math.PI + ((i + 1) * Math.PI) / 6;
    poly(ctx, [[540, 272], [540 + Math.cos(a0) * 52, 272 + Math.sin(a0) * 30], [540 + Math.cos(a1) * 52, 272 + Math.sin(a1) * 30]], i % 2 ? stripeA : stripeB);
  }
  circle(ctx, 540, 266, 4, '#d8a03c');
  rect(ctx, 512, 348, 56, 10, '#5a3a22');
  circle(ctx, 526, 340, 8, '#a8e063');
  circle(ctx, 546, 340, 8, '#e8b84b');
  circle(ctx, 562, 342, 7, '#c22e3e');

  // depth-diff: paper lantern drifting on the wrong layer, ghost trail
  const dx = 56 + depthShift;
  if (Math.abs(depthShift) > 2) {
    ctx.globalAlpha = 0.28;
    lantern(ctx, 56, 300, 17, '#7df2ff', '#2e7d9d', false);
    ctx.globalAlpha = 1;
  }
  line(ctx, dx, 252, dx, 282, '#120c22', 2);
  lantern(ctx, dx, 300, 17, '#2eb8d9', '#17617a', true);
}

// ---- Dusk Harbor -------------------------------------------------------------

function paintHarbor(ctx, mut, t, variant, depthShift) {
  const skies = [
    [[0, '#2b2350'], [0.5, '#8c3a5e'], [0.78, '#e8734a'], [1, '#f7b267']],
    [[0, '#1d2a52'], [0.5, '#6e3a63'], [0.78, '#d95f43'], [1, '#f2a65a']],
    [[0, '#33204a'], [0.5, '#a03a54'], [0.78, '#f07f4a'], [1, '#ffc98a']],
  ][variant];
  rect(ctx, 0, 0, PANEL_W, 262, grad(ctx, 0, 0, 0, 262, skies));
  starField(ctx, 777, 46, 110, 0.65);
  // low sun and its glade
  glow(ctx, 318, 246, 90, 'rgba(255,170,90,0.5)');
  circle(ctx, 318, 246, 30, '#ffd98a');
  circle(ctx, 318, 246, 24, '#ffe9b0');
  // clouds
  for (const [cx, cy, s, col] of [[120, 62, 1, 'rgba(70,44,86,0.9)'], [452, 44, 1.3, 'rgba(70,44,86,0.85)'], [250, 96, 0.8, 'rgba(120,58,92,0.8)'], [540, 108, 0.9, 'rgba(120,58,92,0.75)']]) {
    ellipse(ctx, cx, cy, 52 * s, 13 * s, col);
    ellipse(ctx, cx - 30 * s, cy + 5 * s, 34 * s, 10 * s, col);
    ellipse(ctx, cx + 34 * s, cy + 4 * s, 38 * s, 11 * s, col);
  }
  // distant headland
  poly(ctx, [[0, 262], [0, 214], [90, 196], [190, 224], [260, 262]], '#3a2a52');
  poly(ctx, [[612, 262], [612, 206], [520, 222], [452, 262]], '#33264a');
  // sea
  rect(ctx, 0, 262, PANEL_W, 138, grad(ctx, 0, 262, 0, 400, [[0, '#7a4468'], [0.25, '#4a3568'], [1, '#1d2347']]));
  const rnd = mulberry(99);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * PANEL_W;
    const y = 268 + rnd() * 126;
    const w = 8 + rnd() * 26;
    const shimmer = 0.10 + 0.10 * Math.sin(t * 2 + i * 1.3);
    rect(ctx, x, y, w, 2, `rgba(255,205,150,${Math.max(0.03, shimmer).toFixed(2)})`);
  }
  // moonlight path, present or omitted (it breaks the sun's logic: the tell)
  if (!mut.has('moon-path')) {
    for (let i = 0; i < 15; i++) {
      const y = 272 + i * 8.6;
      const w = 16 + i * 4.4;
      const off = Math.sin(t * 2.4 + i * 1.9) * 5;
      rect(ctx, 318 - w / 2 + off, y, w, 3.2, `rgba(255,226,160,${(0.55 - i * 0.026).toFixed(2)})`);
    }
  }

  // lighthouse on the rocks
  poly(ctx, [[40, 300], [70, 262], [128, 262], [156, 300], [140, 322], [56, 322]], '#2a2138');
  poly(ctx, [[74, 262], [84, 128], [112, 128], [122, 262]], '#e8e0d0');
  poly(ctx, [[79, 222], [117, 222], [120, 248], [76, 248]], '#c22e3e');
  poly(ctx, [[82, 172], [114, 172], [116, 196], [80, 196]], '#c22e3e');
  rect(ctx, 78, 118, 40, 10, '#241a2e');
  windowPane(ctx, 88, 92, 20, 26, !mut.has('lamp-room'));
  poly(ctx, [[80, 92], [98, 72], [116, 92]], '#241a2e');
  circle(ctx, 98, 68, 4, '#d8a03c');
  if (!mut.has('lamp-room')) {
    const sweep = Math.sin(t * 0.7) * 0.16;
    ctx.fillStyle = 'rgba(255,226,160,0.16)';
    ctx.beginPath();
    ctx.moveTo(108, 104);
    ctx.lineTo(330, 60 + sweep * 160);
    ctx.lineTo(330, 150 + sweep * 160);
    ctx.closePath();
    ctx.fill();
  }
  windowPane(ctx, 92, 200, 12, 16, true);

  // festoon from lighthouse to crane, one lantern flips hue
  festoon(ctx, 118, 120, 392, 104, 22, 7, ['#ffd98a', '#ff9d7a', '#ffe9b0'], -1, t);
  lantern(ctx, 392, 128, 15, mut.has('string-lantern') ? '#1f9d74' : '#d93b3b', mut.has('string-lantern') ? '#0f5f45' : '#8c1f28', true);
  line(ctx, 392, 96, 392, 112, '#120c22', 2);

  // cargo crane, hook raised or lowered
  line(ctx, 452, 330, 452, 140, '#241a2e', 7);
  line(ctx, 452, 140, 540, 118, '#241a2e', 6);
  line(ctx, 452, 168, 528, 124, '#241a2e', 3);
  line(ctx, 452, 330, 500, 330, '#241a2e', 6);
  const hookY = mut.has('crane-hook') ? 232 : 176;
  line(ctx, 516, 124, 516, hookY, '#120c22', 2.4);
  roundRect(ctx, 492, hookY, 48, 34, 3, '#b8642e');
  rect(ctx, 492, hookY + 10, 48, 5, '#8c4a20');
  rect(ctx, 492, hookY + 22, 48, 5, '#8c4a20');
  line(ctx, 492, hookY, 516, hookY - 14, '#120c22', 2);
  line(ctx, 540, hookY, 516, hookY - 14, '#120c22', 2);

  // dock flag mast, flag flies left or right
  line(ctx, 516, 330, 516, 58, '#241a2e', 4);
  circle(ctx, 516, 54, 4, '#d8a03c');
  const flap = Math.sin(t * 5) * 3;
  if (mut.has('dock-flag')) {
    poly(ctx, [[516, 60], [474, 68 + flap], [516, 82]], '#2e7dd9');
  } else {
    poly(ctx, [[516, 60], [558, 68 + flap], [516, 82]], '#e8b84b');
  }

  // fishing boat, hull hue and cabin window mutate
  const bob = Math.sin(t * 1.6) * 2.4;
  const hull = mut.has('hull-color') ? '#1f8c8c' : '#b83a2e';
  poly(ctx, [[150, 300 + bob], [286, 300 + bob], [262, 332 + bob], [176, 332 + bob]], hull);
  rect(ctx, 150, 292 + bob, 136, 10, '#5a3a22');
  rect(ctx, 238, 258 + bob, 52, 36, '#e8e0d0');
  poly(ctx, [[234, 258 + bob], [264, 242 + bob], [294, 258 + bob]], '#7a2e4a');
  windowPane(ctx, 256, 266 + bob, 18, 18, !mut.has('cabin-window'));
  line(ctx, 196, 292 + bob, 196, 196 + bob, '#3a2415', 4);
  poly(ctx, [[200, 202 + bob], [200, 284 + bob], [240, 284 + bob]], '#f4ede0');
  poly(ctx, [[192, 210 + bob], [192, 284 + bob], [162, 284 + bob]], '#e8d9b8');
  poly(ctx, [[196, 196 + bob], [222, 202 + bob], [196, 210 + bob]], '#d93b3b');
  ellipse(ctx, 216, 340 + bob * 0.4, 74, 6, 'rgba(255,205,150,0.20)');
  for (let i = 0; i < 4; i++) circle(ctx, 176 + i * 26, 314 + bob, 5, '#f4ede0');

  // mooring posts with gulls, three or two
  for (const px of [120, 150, 180]) {
    rect(ctx, px - 4, 262, 8, 66, '#2c1e30');
    ellipse(ctx, px, 332, 16, 4, 'rgba(255,205,150,0.18)');
  }
  const gull = (x, y) => {
    ellipse(ctx, x, y, 11, 7, '#f4f6fa');
    circle(ctx, x + 9, y - 6, 5, '#f4f6fa');
    poly(ctx, [[x + 13, y - 6], [x + 20, y - 4], [x + 13, y - 2]], '#e8a04c');
    ellipse(ctx, x - 2, y - 1, 7, 4, '#c9d4e4', -0.3);
    circle(ctx, x + 10, y - 7, 1.4, '#26202e');
  };
  gull(120, 252);
  gull(180, 252);
  if (!mut.has('gull-trio')) gull(150, 252);

  // dock planks and the cat
  poly(ctx, [[300, 400], [612, 400], [612, 352], [340, 352]], '#2c1e30');
  for (let i = 0; i < 7; i++) line(ctx, 330 + i * 42, 354, 316 + i * 46, 400, 'rgba(0,0,0,0.35)', 3);
  rect(ctx, 560, 318, 34, 34, '#8c5a2e');
  rect(ctx, 560, 330, 34, 5, '#6b4423');
  circle(ctx, 430, 338, 13, '#b8642e');
  circle(ctx, 430, 338, 8, '#8c4a20');
  if (!mut.has('dock-cat')) {
    const cx = 356, cy = 356;
    ellipse(ctx, cx, cy, 13, 15, '#1d1626');
    circle(ctx, cx, cy - 20, 10, '#1d1626');
    poly(ctx, [[cx - 8, cy - 26], [cx - 6, cy - 36], [cx - 1, cy - 28]], '#1d1626');
    poly(ctx, [[cx + 8, cy - 26], [cx + 6, cy - 36], [cx + 1, cy - 28]], '#1d1626');
    circle(ctx, cx - 3.6, cy - 21, 1.8, '#a8e063');
    circle(ctx, cx + 3.6, cy - 21, 1.8, '#a8e063');
    ctx.strokeStyle = '#1d1626';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(cx + 12, cy + 10);
    ctx.quadraticCurveTo(cx + 26, cy + 6, cx + 24, cy - 12 + Math.sin(t * 2.4) * 3);
    ctx.stroke();
  }

  // depth-diff buoy
  const bx = 540 + depthShift;
  const by = 330 + Math.sin(t * 2) * 2.4;
  if (Math.abs(depthShift) > 2) {
    ctx.globalAlpha = 0.3;
    poly(ctx, [[540, 306], [524, 344], [556, 344]], '#7df2ff');
    ctx.globalAlpha = 1;
  }
  poly(ctx, [[bx, by - 24], [bx - 16, by + 14], [bx + 16, by + 14]], '#d93b3b');
  poly(ctx, [[bx - 11, by - 2], [bx + 11, by - 2], [bx + 14, by + 8], [bx - 14, by + 8]], '#f4ede0');
  circle(ctx, bx, by - 28, 5, '#ffd98a');
  glow(ctx, bx, by - 28, 20, 'rgba(255,217,138,0.4)');
  ellipse(ctx, bx, by + 18, 24, 4.4, 'rgba(255,205,150,0.25)');
}

// ---- Pine Cabin --------------------------------------------------------------

function pineTree(ctx, x, baseY, h, dark, snow) {
  rect(ctx, x - 4, baseY - h * 0.16, 8, h * 0.16, '#3a2415');
  for (let i = 0; i < 3; i++) {
    const w = h * (0.46 - i * 0.11);
    const y = baseY - h * (0.14 + i * 0.27);
    poly(ctx, [[x, y - h * 0.34], [x - w / 2, y], [x + w / 2, y]], dark);
    if (snow) poly(ctx, [[x, y - h * 0.34], [x - w * 0.2, y - h * 0.17], [x + w * 0.2, y - h * 0.17]], 'rgba(240,246,255,0.85)');
  }
}

function paintForest(ctx, mut, t, variant, depthShift) {
  const skies = [
    [[0, '#14264a'], [0.6, '#2c4a6e'], [1, '#7a9db8']],
    [[0, '#1a2a4a'], [0.6, '#3a5a7a'], [1, '#c8a878']],
    [[0, '#101c3a'], [0.6, '#24406a'], [1, '#5e84a8']],
  ][variant];
  rect(ctx, 0, 0, PANEL_W, PANEL_H, grad(ctx, 0, 0, 0, PANEL_H, skies));
  starField(ctx, 31337, 80, 170, 0.9);
  glow(ctx, 84, 58, 56, 'rgba(240,246,255,0.35)');
  circle(ctx, 84, 58, 22, '#f2f5fa');
  circle(ctx, 76, 52, 4, '#d5dde8');
  circle(ctx, 92, 66, 3, '#d5dde8');
  // far ridge and pine layers
  poly(ctx, [[0, 240], [110, 168], [230, 222], [350, 158], [470, 218], [612, 176], [612, 400], [0, 400]], '#2c4460');
  poly(ctx, [[110, 168], [92, 190], [128, 190]], '#e8f0fa');
  poly(ctx, [[350, 158], [330, 182], [370, 182]], '#e8f0fa');
  const rnd = mulberry(55);
  for (let i = 0; i < 15; i++) pineTree(ctx, 16 + i * 42 + rnd() * 10, 268, 74 + rnd() * 40, '#1e3a3a', true);
  // snow ground
  poly(ctx, [[0, 400], [0, 308], [180, 288], [420, 292], [612, 306], [612, 400]], grad(ctx, 0, 288, 0, 400, [[0, '#dfeaf6'], [1, '#aebfd8']]));
  for (let i = 0; i < 40; i++) {
    const x = rnd() * PANEL_W, y = 306 + rnd() * 88;
    circle(ctx, x, y, 1.4, 'rgba(255,255,255,0.8)');
  }
  // footprints to the door (the story tell: they appear on one side only
  // when the smoke is gone, as if someone just came home)
  ellipse(ctx, 262, 384, 7, 3.4, 'rgba(120,150,190,0.55)', 0.4);
  ellipse(ctx, 282, 368, 7, 3.4, 'rgba(120,150,190,0.55)', 0.4);
  ellipse(ctx, 298, 350, 7, 3.4, 'rgba(120,150,190,0.55)', 0.4);

  // cabin body
  rect(ctx, 212, 196, 188, 122, '#6b4423');
  for (let i = 0; i < 6; i++) rect(ctx, 212, 208 + i * 19, 188, 3, 'rgba(0,0,0,0.28)');
  for (const cx of [212, 388]) for (let i = 0; i < 6; i++) circle(ctx, cx + 6, 206 + i * 19, 6, '#8c5a2e');
  // roof with snow
  poly(ctx, [[196, 202], [306, 118], [416, 202]], '#4a2c1a');
  poly(ctx, [[196, 202], [306, 118], [416, 202], [398, 202], [306, 136], [214, 202]], '#eef4fc');
  // chimney and smoke
  rect(ctx, 376, 96, 24, 52, '#7a4a3a');
  rect(ctx, 372, 90, 32, 10, '#5e382c');
  rect(ctx, 372, 84, 32, 8, '#eef4fc');
  if (!mut.has('chimney-smoke')) {
    for (let i = 0; i < 5; i++) {
      const f = (t * 0.22 + i / 5) % 1;
      const x = 388 + Math.sin(f * 6 + i) * 9 + f * 26;
      const y = 80 - f * 62;
      ctx.globalAlpha = 0.55 * (1 - f);
      circle(ctx, x, y, 6 + f * 13, '#e8eef6');
      ctx.globalAlpha = 1;
    }
  }
  // attic window
  windowPane(ctx, 292, 152, 28, 30, !mut.has('attic-window'));
  // side windows
  windowPane(ctx, 232, 226, 30, 34, true);
  windowPane(ctx, 350, 226, 30, 34, true);
  // door, hue flips
  roundRect(ctx, 288, 238, 38, 80, 4, mut.has('cabin-door') ? '#2e7d4f' : '#a02c3a');
  rect(ctx, 288, 238, 38, 8, 'rgba(0,0,0,0.25)');
  windowPane(ctx, 298, 248, 18, 18, true);
  circle(ctx, 319, 284, 3.6, '#e8b84b');
  // wreath
  ctx.strokeStyle = '#2e6b3e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(307, 228, 11, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) circle(ctx, 307 + Math.cos(i * 1.05) * 11, 228 + Math.sin(i * 1.05) * 11, 2.6, '#d93b3b');
  // porch lantern
  line(ctx, 356, 196, 356, 208, '#241a2e', 2.4);
  lantern(ctx, 356, 222, 13, mut.has('porch-lantern') ? '#3a4152' : '#e8862e', 'rgba(0,0,0,0.4)', !mut.has('porch-lantern'));
  if (!mut.has('porch-lantern')) glow(ctx, 356, 222, 44, 'rgba(255,190,90,0.30)');
  // porch steps
  rect(ctx, 282, 318, 50, 8, '#8c5a2e');
  rect(ctx, 276, 326, 62, 8, '#7a4e28');

  // woodpile, full or gone
  if (!mut.has('woodpile')) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 5 - (row === 3 ? 2 : 0); i++) {
        const x = 424 + i * 17 + (row % 2) * 8;
        const y = 330 - row * 16;
        circle(ctx, x, y, 8.4, '#c89a62');
        circle(ctx, x, y, 5.4, '#e0bc84');
        circle(ctx, x, y, 2.2, '#a87848');
      }
    }
    poly(ctx, [[410, 296], [492, 296], [484, 282], [418, 282]], '#eef4fc');
  } else {
    ellipse(ctx, 452, 338, 42, 7, 'rgba(120,150,190,0.4)');
    circle(ctx, 430, 330, 8, '#c89a62');
    circle(ctx, 474, 332, 7, '#c89a62');
  }
  // axe in stump
  rect(ctx, 508, 330, 26, 22, '#8c5a2e');
  ellipse(ctx, 521, 330, 13, 4.4, '#e0bc84');
  line(ctx, 524, 328, 542, 298, '#5a3a22', 4);
  poly(ctx, [[542, 298], [556, 306], [546, 318], [534, 310]], '#8a93a6');

  // fence and gate, shut or swung
  for (let i = 0; i < 4; i++) { rect(ctx, 470 + i * 26, 282, 7, 44, '#5a3a22'); poly(ctx, [[470 + i * 26, 282], [473.5 + i * 26, 272], [477 + i * 26, 282]], '#5a3a22'); }
  rect(ctx, 466, 292, 104, 6, '#6b4423');
  rect(ctx, 466, 312, 104, 6, '#6b4423');
  if (mut.has('gate')) {
    poly(ctx, [[512, 282], [566, 262], [566, 306], [512, 326]], '#7a4e28');
    line(ctx, 512, 292, 566, 274, '#5a3a22', 5);
    line(ctx, 512, 316, 566, 298, '#5a3a22', 5);
  } else {
    rect(ctx, 496, 282, 34, 44, '#7a4e28');
    line(ctx, 496, 292, 530, 292, '#5a3a22', 5);
    line(ctx, 496, 312, 530, 312, '#5a3a22', 5);
    circle(ctx, 524, 302, 3, '#e8b84b');
  }

  // big pines framing, owl branch left
  pineTree(ctx, 52, 372, 238, '#17302e', true);
  pineTree(ctx, 566, 378, 252, '#17302e', true);
  pineTree(ctx, 128, 356, 168, '#1e3a3a', true);
  line(ctx, 92, 168, 164, 158, '#3a2415', 6);
  if (!mut.has('owl')) {
    ellipse(ctx, 128, 142, 13, 17, '#7a5a3a');
    circle(ctx, 128, 126, 11, '#8c6a44');
    poly(ctx, [[119, 118], [121, 108], [127, 116]], '#7a5a3a');
    poly(ctx, [[137, 118], [135, 108], [129, 116]], '#7a5a3a');
    circle(ctx, 123, 126, 4.6, '#f7ead0');
    circle(ctx, 133, 126, 4.6, '#f7ead0');
    const blink = (t % 3.4) > 3.25;
    circle(ctx, 123, 126, blink ? 0.8 : 2.2, '#26202e');
    circle(ctx, 133, 126, blink ? 0.8 : 2.2, '#26202e');
    poly(ctx, [[125, 131], [131, 131], [128, 135]], '#e8a04c');
    ellipse(ctx, 128, 146, 8, 11, '#c8a878');
  }
  // mushrooms
  const mushroom = (x, y, s) => {
    rect(ctx, x - 3 * s, y, 6 * s, 10 * s, '#f0e6d2');
    ctx.fillStyle = '#c22e3e';
    ctx.beginPath();
    ctx.arc(x, y, 10 * s, Math.PI, 0);
    ctx.fill();
    circle(ctx, x - 4 * s, y - 5 * s, 1.8 * s, '#fff');
    circle(ctx, x + 3 * s, y - 7 * s, 1.5 * s, '#fff');
  };
  mushroom(96, 344, 1.15);
  if (!mut.has('mushrooms')) { mushroom(76, 352, 0.85); mushroom(116, 354, 0.95); }
  // stepping stones, whole or split
  ellipse(ctx, 160, 372, 20, 7, '#8a93a6');
  if (mut.has('stepping-stone')) {
    poly(ctx, [[198, 356], [214, 348], [216, 362], [200, 366]], '#8a93a6');
    poly(ctx, [[220, 350], [236, 356], [232, 366], [218, 364]], '#7a8496');
    line(ctx, 216, 348, 218, 366, '#4a5468', 2.4);
  } else {
    ellipse(ctx, 216, 356, 21, 8, '#8a93a6');
    ellipse(ctx, 216, 353, 16, 5, '#aab4c6');
  }
  ellipse(ctx, 262, 340, 17, 6, '#8a93a6');

  // depth-diff fox
  const fx = 168 + depthShift;
  const fy = 300;
  if (Math.abs(depthShift) > 2) {
    ctx.globalAlpha = 0.3;
    ellipse(ctx, 168, fy, 20, 11, '#7df2ff');
    ctx.globalAlpha = 1;
  }
  ellipse(ctx, fx, fy, 20, 11, '#d96c2e');
  circle(ctx, fx + 19, fy - 8, 8.4, '#d96c2e');
  poly(ctx, [[fx + 13, fy - 14], [fx + 15, fy - 23], [fx + 19, fy - 15]], '#b8541f');
  poly(ctx, [[fx + 22, fy - 15], [fx + 26, fy - 23], [fx + 27, fy - 13]], '#b8541f');
  poly(ctx, [[fx + 25, fy - 6], [fx + 34, fy - 3], [fx + 25, fy]], '#f0e6d2');
  circle(ctx, fx + 21, fy - 9, 1.7, '#26202e');
  ellipse(ctx, fx - 24, fy - 2, 14, 6.4, '#d96c2e', -0.5);
  ellipse(ctx, fx - 34, fy - 7, 6, 4, '#f0e6d2', -0.5);
  for (const dx of [-12, 10]) rect(ctx, fx + dx, fy + 8, 4.4, 13, '#8c4218');
  ellipse(ctx, fx, fy + 22, 24, 3.6, 'rgba(120,150,190,0.45)');
}

// ---- Oasis -------------------------------------------------------------------

function palmTree(ctx, x, baseY, h, lean, datesLit, t) {
  ctx.strokeStyle = '#8c5a2e';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * 0.4, baseY - h * 0.6, x + lean, baseY - h);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    const f = i / 6;
    const px = x + lean * f * f;
    const py = baseY - h * f;
    line(ctx, px - 5, py, px + 5, py - 3, 'rgba(0,0,0,0.25)', 2);
  }
  const tx = x + lean, ty = baseY - h;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.92 + i * (Math.PI * 0.84) / 6 + Math.sin(t * 1.3 + i) * 0.03;
    const ex = tx + Math.cos(a) * h * 0.52;
    const ey = ty + Math.sin(a) * h * 0.3 + h * 0.16;
    ctx.strokeStyle = i % 2 ? '#2e8c4f' : '#37a85e';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * h * 0.34, ty + Math.sin(a) * h * 0.34 - 8, ex, ey);
    ctx.stroke();
  }
  for (const dx of [-9, 9]) {
    for (let i = 0; i < 6; i++) {
      circle(ctx, tx + dx + (i % 3 - 1) * 5, ty + 10 + ((i / 3) | 0) * 7, 3.6, datesLit ? '#f0a832' : '#8c6a44');
    }
  }
  circle(ctx, tx, ty + 4, 6, '#6b4423');
}

function paintOasis(ctx, mut, t, variant, depthShift) {
  const skies = [
    [[0, '#f7c873'], [0.55, '#f2a65a'], [1, '#e8734a']],
    [[0, '#ffe3a3'], [0.55, '#f7b267'], [1, '#e88a4c']],
    [[0, '#f2b880'], [0.55, '#e88a5e'], [1, '#d95f43']],
  ][variant];
  rect(ctx, 0, 0, PANEL_W, PANEL_H, grad(ctx, 0, 0, 0, PANEL_H, skies));
  glow(ctx, 96, 64, 80, 'rgba(255,240,200,0.75)');
  circle(ctx, 96, 64, 27, '#fff3d0');
  circle(ctx, 96, 64, 21, '#fffaf0');
  for (const [cx, cy, s] of [[300, 52, 1], [500, 84, 0.8], [180, 110, 0.7]]) {
    ellipse(ctx, cx, cy, 46 * s, 10 * s, 'rgba(255,240,220,0.55)');
    ellipse(ctx, cx + 30 * s, cy + 4 * s, 32 * s, 8 * s, 'rgba(255,240,220,0.45)');
  }
  // birds
  ctx.strokeStyle = 'rgba(90,50,40,0.8)';
  ctx.lineWidth = 2.2;
  for (const [bx, by, s] of [[392, 66, 1], [424, 82, 0.8], [362, 88, 0.7]]) {
    const flap = Math.sin(t * 6 + bx) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 9 * s, by + flap);
    ctx.quadraticCurveTo(bx, by - 5 * s, bx + 1, by);
    ctx.quadraticCurveTo(bx + 3, by - 5 * s, bx + 11 * s, by + flap);
    ctx.stroke();
  }
  // far dunes, peak single or double
  if (mut.has('dune-peak')) {
    poly(ctx, [[330, 252], [452, 150], [512, 206], [566, 158], [612, 252]], '#e0a05e');
    poly(ctx, [[452, 150], [512, 206], [470, 252], [420, 252]], '#c98a4a');
  } else {
    poly(ctx, [[330, 252], [516, 142], [612, 252]], '#e0a05e');
    poly(ctx, [[516, 142], [612, 252], [500, 252]], '#c98a4a');
  }
  poly(ctx, [[0, 258], [150, 186], [330, 258]], '#e8ac68');
  poly(ctx, [[150, 186], [330, 258], [190, 258]], '#d19652');
  // sand foreground
  poly(ctx, [[0, 400], [0, 272], [200, 252], [440, 262], [612, 280], [612, 400]], grad(ctx, 0, 252, 0, 400, [[0, '#f2c078'], [1, '#d98e4a']]));
  const rnd = mulberry(808);
  for (let i = 0; i < 26; i++) {
    const x = rnd() * PANEL_W, y = 286 + rnd() * 104;
    ctx.strokeStyle = 'rgba(180,110,50,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 16, y - 4, x + 34, y);
    ctx.stroke();
  }
  // pool
  ellipse(ctx, 340, 344, 128, 34, '#2e9db8');
  ellipse(ctx, 340, 340, 118, 29, '#3fb8d4');
  ellipse(ctx, 300, 332, 52, 11, 'rgba(255,255,255,0.35)');
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.4 - i * 0.08})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(340, 344, 30 + i * 22 + Math.sin(t * 2 + i) * 3, 8 + i * 5.4, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!mut.has('lotus')) {
    for (const [lx, ly] of [[292, 348], [356, 356], [404, 338]]) {
      ellipse(ctx, lx + 12, ly + 3, 13, 5, '#2e8c4f');
      for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) {
        ellipse(ctx, lx + Math.sin(a) * 8, ly - 5 + Math.abs(a) * 4, 4.6, 8, '#f2a7c3', a);
      }
      circle(ctx, lx, ly - 4, 3, '#ffd98a');
    }
  }
  // palms on the islet, two or three; dates glow or dull
  palmTree(ctx, 252, 330, 148, -34, !mut.has('date-clusters'), t);
  palmTree(ctx, 372, 326, 162, 38, !mut.has('date-clusters'), t + 1);
  if (!mut.has('third-palm')) palmTree(ctx, 310, 322, 186, 6, !mut.has('date-clusters'), t + 2);
  palmTree(ctx, 566, 348, 118, -26, true, t + 3);
  // grass tufts
  for (const gx of [206, 452, 486, 168, 420]) {
    for (let i = -2; i <= 2; i++) line(ctx, gx, 352, gx + i * 6, 330 - Math.abs(i) * -3, '#37a85e', 3);
  }

  // caravan tent, stripes flip hue; pennant flips too
  const stripeA = mut.has('tent-cloth') ? '#2e6fd9' : '#e8732e';
  const stripeB = mut.has('tent-cloth') ? '#bcd8ff' : '#ffe3b8';
  poly(ctx, [[56, 310], [128, 216], [200, 310]], stripeB);
  for (let i = 0; i < 4; i++) {
    const f0 = i / 4, f1 = f0 + 0.125;
    poly(ctx, [[56 + 72 * f0 * 2 * 0.5 + 36 * f0, 310 - 94 * f0], [56 + 72 * f1, 310 - 94 * f1 * 2 * 0.5 - 47 * f1 + 47 * f1], [128, 216]], stripeA);
  }
  poly(ctx, [[56, 310], [92, 263], [128, 216], [104, 310]], stripeA);
  poly(ctx, [[128, 216], [164, 263], [200, 310], [152, 310]], stripeA);
  poly(ctx, [[108, 310], [128, 252], [148, 310]], '#3a2415');
  poly(ctx, [[116, 310], [128, 268], [140, 310]], '#5e382c');
  line(ctx, 128, 216, 128, 182, '#5a3a22', 3.4);
  const flap = Math.sin(t * 5) * 2.6;
  poly(ctx, [[128, 184], [158, 190 + flap], [128, 198]], mut.has('tent-flag') ? '#8c3ad9' : '#e8b84b');
  // crates and sacks by the tent
  rect(ctx, 44, 316, 30, 26, '#a87848');
  rect(ctx, 44, 326, 30, 4, '#8c5a2e');
  ellipse(ctx, 192, 332, 16, 13, '#c8a878');
  ellipse(ctx, 214, 336, 13, 10, '#b89468');

  // camel standing or kneeling
  const cx = 452;
  if (mut.has('camel')) {
    ellipse(ctx, cx, 306, 40, 21, '#c89a62');
    ellipse(ctx, cx - 12, 288, 17, 13, '#b88852');
    ellipse(ctx, cx + 14, 290, 15, 12, '#b88852');
    poly(ctx, [[cx + 34, 296], [cx + 52, 262], [cx + 62, 266], [cx + 46, 304]], '#c89a62');
    ellipse(ctx, cx + 62, 262, 13, 8, '#c89a62', 0.3);
    circle(ctx, cx + 58, 258, 2, '#26202e');
    poly(ctx, [[cx - 38, 330], [cx - 6, 330], [cx - 14, 318], [cx - 34, 318]], '#a87848');
    poly(ctx, [[cx + 8, 330], [cx + 40, 330], [cx + 34, 318], [cx + 14, 318]], '#a87848');
    rect(ctx, cx - 20, 272, 34, 12, '#c22e3e');
    rect(ctx, cx - 20, 280, 34, 4, '#e8b84b');
  } else {
    ellipse(ctx, cx, 272, 42, 22, '#c89a62');
    ellipse(ctx, cx - 13, 252, 18, 14, '#b88852');
    ellipse(ctx, cx + 14, 254, 16, 13, '#b88852');
    poly(ctx, [[cx + 36, 262], [cx + 56, 222], [cx + 66, 227], [cx + 48, 270]], '#c89a62');
    ellipse(ctx, cx + 67, 222, 14, 8.4, '#c89a62', 0.3);
    circle(ctx, cx + 63, 218, 2, '#26202e');
    poly(ctx, [[cx + 56, 214], [cx + 58, 205], [cx + 63, 213]], '#b88852');
    for (const dx of [-30, -14, 22, 36]) {
      rect(ctx, cx + dx, 288, 8, 42, '#b88852');
      ellipse(ctx, cx + dx + 4, 332, 8, 3.6, '#a87848');
    }
    rect(ctx, cx - 21, 236, 36, 13, '#c22e3e');
    rect(ctx, cx - 21, 245, 36, 4, '#e8b84b');
    ctx.strokeStyle = '#a87848';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 42, 264);
    ctx.quadraticCurveTo(cx - 54, 290, cx - 48, 308);
    ctx.stroke();
  }
  ellipse(ctx, cx, 338, 52, 6, 'rgba(160,95,40,0.4)');

  // carpet and jug foreground
  poly(ctx, [[252, 386], [306, 352], [360, 386], [306, 396]], mut.has('carpet') ? '#1f8c8c' : '#b83a2e');
  poly(ctx, [[272, 382], [306, 362], [340, 382], [306, 390]], mut.has('carpet') ? '#7df2ff' : '#e8b84b');
  circle(ctx, 306, 377, 6, mut.has('carpet') ? '#0f5f5f' : '#7a1f28');
  if (mut.has('water-jug')) {
    ellipse(ctx, 216, 348, 17, 12, '#8c5a8c', 0.9);
    ellipse(ctx, 200, 338, 8, 6, '#6b4470', 0.9);
    ellipse(ctx, 238, 358, 20, 4.4, 'rgba(62,184,212,0.55)');
  } else {
    ellipse(ctx, 216, 344, 14, 17, '#8c5a8c');
    rect(ctx, 210, 320, 12, 12, '#6b4470');
    ellipse(ctx, 216, 320, 8, 3.4, '#a878b8');
    ctx.strokeStyle = '#6b4470';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(232, 340, 9, -1.1, 1.1);
    ctx.stroke();
    rect(ctx, 204, 340, 24, 5, '#e8b84b');
  }
  // depth-diff brass ewer
  const ex = 540 + depthShift;
  if (Math.abs(depthShift) > 2) {
    ctx.globalAlpha = 0.3;
    ellipse(ctx, 540, 356, 12, 16, '#7df2ff');
    ctx.globalAlpha = 1;
  }
  ellipse(ctx, ex, 356, 12, 16, '#d9a832');
  rect(ctx, ex - 4, 332, 8, 12, '#b8881f');
  ellipse(ctx, ex, 332, 6, 3, '#f2c95e');
  poly(ctx, [[ex - 10, 344], [ex - 24, 334], [ex - 20, 330], [ex - 8, 338]], '#d9a832');
  ctx.strokeStyle = '#b8881f';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(ex + 14, 350, 9, -1.2, 1.2);
  ctx.stroke();
  ellipse(ctx, ex, 374, 17, 3.6, 'rgba(160,95,40,0.45)');
}
