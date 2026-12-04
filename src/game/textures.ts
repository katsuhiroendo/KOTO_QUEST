import type Phaser from 'phaser';

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
  tex.refresh();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPlayerBase(
  ctx: CanvasRenderingContext2D,
  pose: 'idle' | 'walk1' | 'walk2' | 'jump' | 'cast' | 'hurt',
): void {
  ctx.save();
  // Soft ground shadow
  ctx.fillStyle = 'rgba(20, 45, 35, 0.22)';
  ctx.beginPath();
  ctx.ellipse(28, 60, 14, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const bobY = pose === 'walk1' ? -2 : pose === 'walk2' ? 1 : pose === 'jump' ? -4 : 0;
  ctx.translate(0, bobY);

  // Flowing golden scarf behind
  ctx.fillStyle = '#f5b82e';
  ctx.strokeStyle = '#9c6208';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const scarfWave = pose === 'walk1' || pose === 'jump' ? -4 : 2;
  ctx.moveTo(22, 30);
  ctx.quadraticCurveTo(8, 30 + scarfWave, 4, 38 + scarfWave);
  ctx.quadraticCurveTo(12, 42 + scarfWave, 22, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs / boots
  ctx.fillStyle = '#3b2b27';
  const leftLegX = pose === 'walk1' ? 18 : pose === 'walk2' ? 24 : pose === 'jump' ? 17 : 21;
  const rightLegX = pose === 'walk1' ? 32 : pose === 'walk2' ? 27 : pose === 'jump' ? 33 : 29;
  const leftLegY = pose === 'jump' ? 47 : 50;
  const rightLegY = pose === 'jump' ? 45 : 50;
  drawRoundedRect(ctx, leftLegX, leftLegY, 7, 10, 3);
  ctx.fill();
  drawRoundedRect(ctx, rightLegX, rightLegY, 7, 10, 3);
  ctx.fill();

  // Cobalt haori cloak / tunic
  ctx.fillStyle = pose === 'hurt' ? '#e05353' : '#2563a6';
  ctx.strokeStyle = '#143359';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 17, 29, 22, 23, 6);
  ctx.fill();
  ctx.stroke();

  // Gold haori trim & sash
  ctx.fillStyle = '#f7c948';
  ctx.fillRect(26, 30, 4, 21);
  ctx.fillStyle = '#d9483b';
  ctx.fillRect(18, 42, 20, 4);

  // Head
  ctx.fillStyle = '#ffe1c6';
  ctx.strokeStyle = '#6e4532';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(28, 19, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = '#24293b';
  ctx.beginPath();
  ctx.arc(27, 16, 12, Math.PI * 0.92, Math.PI * 2.08);
  ctx.lineTo(38, 17);
  ctx.quadraticCurveTo(31, 13, 25, 16);
  ctx.quadraticCurveTo(20, 14, 16, 19);
  ctx.closePath();
  ctx.fill();

  // Vermilion adventurer headband
  ctx.fillStyle = '#e04238';
  ctx.fillRect(17, 12, 22, 3.5);
  // Headband gold medallion
  ctx.fillStyle = '#ffd659';
  ctx.beginPath();
  ctx.arc(33, 13.7, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes
  if (pose === 'hurt') {
    ctx.strokeStyle = '#2b2024';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(29, 18);
    ctx.lineTo(33, 22);
    ctx.moveTo(33, 18);
    ctx.lineTo(29, 22);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1d2233';
    ctx.beginPath();
    ctx.arc(32, 20, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(32.8, 19.2, 0.9, 0, Math.PI * 2);
    ctx.fill();
    // Rosy cheek
    ctx.fillStyle = 'rgba(244, 114, 130, 0.45)';
    ctx.beginPath();
    ctx.ellipse(28.5, 23, 2.5, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Calligraphy Brush-Staff (筆杖)
  ctx.save();
  if (pose === 'cast') {
    ctx.translate(42, 26);
    ctx.rotate(-0.45);
  } else {
    ctx.translate(40, 35);
    ctx.rotate(0.2);
  }
  ctx.strokeStyle = '#6b3f1d';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(0, -14);
  ctx.stroke();
  // Brush ferrule
  ctx.fillStyle = '#f5c242';
  ctx.fillRect(-3, -15, 6, 4);
  // Glowing ink-magic brush tip
  ctx.fillStyle = pose === 'cast' ? '#5ef2ff' : '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.quadraticCurveTo(5, -18, 3, -14);
  ctx.lineTo(-3, -14);
  ctx.quadraticCurveTo(-5, -18, 0, -25);
  ctx.closePath();
  ctx.fill();
  if (pose === 'cast') {
    ctx.fillStyle = 'rgba(125, 249, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(0, -21, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

function drawMonster(
  ctx: CanvasRenderingContext2D,
  kind: 'slime' | 'ink' | 'lantern' | 'sakura' | 'ghost',
): void {
  // Ground shadow
  ctx.fillStyle = 'rgba(15, 35, 30, 0.22)';
  ctx.beginPath();
  ctx.ellipse(32, 58, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'slime') {
    const grad = ctx.createLinearGradient(0, 16, 0, 56);
    grad.addColorStop(0, '#6ee7b7');
    grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#0f4c4c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, 48);
    ctx.quadraticCurveTo(10, 20, 32, 18);
    ctx.quadraticCurveTo(54, 20, 52, 48);
    ctx.quadraticCurveTo(52, 56, 32, 56);
    ctx.quadraticCurveTo(12, 56, 12, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute leaf sprout
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(37, 13, 7, 3.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gloss highlight
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(22, 28, 5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ink') {
    const grad = ctx.createRadialGradient(28, 28, 4, 32, 34, 24);
    grad.addColorStop(0, '#6366f1');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#0f0d2e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(32, 34, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Swirling ink wisps
    ctx.fillStyle = '#4338ca';
    ctx.beginPath();
    ctx.arc(15, 22, 6, 0, Math.PI * 2);
    ctx.arc(49, 24, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'lantern') {
    // Chochin lantern spirit
    ctx.fillStyle = '#3b241c';
    ctx.fillRect(21, 12, 22, 5);
    ctx.fillRect(22, 50, 20, 5);
    const grad = ctx.createRadialGradient(32, 33, 4, 32, 33, 22);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.65, '#f97316');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(32, 33, 18, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Lantern ribs
    ctx.strokeStyle = 'rgba(124, 45, 18, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(15, 26);
    ctx.lineTo(49, 26);
    ctx.moveTo(15, 40);
    ctx.lineTo(49, 40);
    ctx.stroke();
  } else if (kind === 'sakura') {
    const grad = ctx.createLinearGradient(0, 14, 0, 56);
    grad.addColorStop(0, '#fbcfe8');
    grad.addColorStop(1, '#ec4899');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(32, 36, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Petal ears / crown
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.ellipse(18, 19, 8, 5, -0.7, 0, Math.PI * 2);
    ctx.ellipse(46, 19, 8, 5, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Memory Ghost
    const grad = ctx.createLinearGradient(0, 10, 0, 56);
    grad.addColorStop(0, 'rgba(216, 180, 254, 0.95)');
    grad.addColorStop(1, 'rgba(124, 58, 237, 0.85)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#4c1d95';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(32, 28, 17, Math.PI, 0);
    ctx.lineTo(49, 52);
    ctx.quadraticCurveTo(43, 46, 38, 52);
    ctx.quadraticCurveTo(32, 46, 26, 52);
    ctx.quadraticCurveTo(20, 46, 15, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Halo ring
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(32, 10, 11, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Eyes (friendly expressive eyes)
  const eyeColor = kind === 'ink' || kind === 'ghost' ? '#fef08a' : '#1f2937';
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.arc(24, 34, 3.2, 0, Math.PI * 2);
  ctx.arc(40, 34, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(25, 33, 1.1, 0, Math.PI * 2);
  ctx.arc(41, 33, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = kind === 'ink' || kind === 'ghost' ? '#fde047' : '#374151';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(32, 38, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

export function generateGameTextures(scene: Phaser.Scene): void {
  // 1. Spring Meadow Sky
  createCanvasTexture(scene, 'bg-sky', 960, 540, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#3ba4e8');
    grad.addColorStop(0.55, '#8fd3f4');
    grad.addColorStop(0.85, '#dff6f0');
    grad.addColorStop(1, '#fef3d8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Warm sun glow
    const sun = ctx.createRadialGradient(780, 105, 16, 780, 105, 130);
    sun.addColorStop(0, 'rgba(255, 252, 224, 0.95)');
    sun.addColorStop(0.35, 'rgba(255, 236, 179, 0.45)');
    sun.addColorStop(1, 'rgba(255, 236, 179, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(620, 0, 340, 260);
  });

  // 2. Drifting Clouds (tileable 960x220)
  createCanvasTexture(scene, 'bg-clouds', 960, 220, (ctx) => {
    const drawCloud = (cx: number, cy: number, s: number): void => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
      ctx.beginPath();
      ctx.arc(cx, cy, 24 * s, 0, Math.PI * 2);
      ctx.arc(cx + 22 * s, cy - 8 * s, 28 * s, 0, Math.PI * 2);
      ctx.arc(cx + 48 * s, cy, 22 * s, 0, Math.PI * 2);
      ctx.arc(cx + 24 * s, cy + 6 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(90, 82, 1.1);
    drawCloud(360, 56, 0.9);
    drawCloud(610, 96, 1.25);
    drawCloud(835, 64, 0.85);
  });

  // 3. Distant Fuji-style Sacred Mountain & Ridges (tileable 960x300)
  createCanvasTexture(scene, 'bg-mountains', 960, 300, (ctx, w, h) => {
    // Far pale ridges
    ctx.fillStyle = '#9ec5d8';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 175);
    ctx.quadraticCurveTo(140, 100, 290, 170);
    ctx.quadraticCurveTo(430, 125, 560, 175);
    ctx.quadraticCurveTo(750, 95, 960, 175);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Iconic snow-capped mountain
    const mx = 480;
    ctx.fillStyle = '#6c97ba';
    ctx.beginPath();
    ctx.moveTo(mx - 220, h);
    ctx.quadraticCurveTo(mx - 85, 145, mx - 32, 58);
    ctx.lineTo(mx + 32, 58);
    ctx.quadraticCurveTo(mx + 85, 145, mx + 220, h);
    ctx.closePath();
    ctx.fill();

    // Snow cap
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(mx - 32, 58);
    ctx.lineTo(mx + 32, 58);
    ctx.lineTo(mx + 62, 114);
    ctx.lineTo(mx + 32, 102);
    ctx.lineTo(mx + 12, 120);
    ctx.lineTo(mx - 8, 100);
    ctx.lineTo(mx - 30, 118);
    ctx.lineTo(mx - 60, 112);
    ctx.closePath();
    ctx.fill();

    // Mid turquoise foothills
    ctx.fillStyle = '#5c9d89';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 210);
    ctx.quadraticCurveTo(180, 150, 370, 212);
    ctx.quadraticCurveTo(600, 165, 810, 205);
    ctx.quadraticCurveTo(900, 185, 960, 210);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  });

  // 4. Rolling Meadow Hills with Pagoda & Distant Sakura (tileable 960x260)
  createCanvasTexture(scene, 'bg-hills', 960, 260, (ctx, w, h) => {
    // Distant pagoda silhouette on left hill
    const px = 210;
    ctx.fillStyle = '#476b68';
    for (let tier = 0; tier < 3; tier += 1) {
      const y = 112 - tier * 18;
      const rw = 46 - tier * 8;
      ctx.beginPath();
      ctx.moveTo(px - rw / 2 - 6, y + 6);
      ctx.lineTo(px - rw / 2 + 4, y - 4);
      ctx.lineTo(px + rw / 2 - 4, y - 4);
      ctx.lineTo(px + rw / 2 + 6, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(px - rw / 3, y + 6, (rw * 2) / 3, 12);
    }
    ctx.fillRect(px - 2, 58, 4, 18);

    // Distant vermilion torii on right hill
    const tx = 735;
    ctx.fillStyle = '#c84b3c';
    ctx.fillRect(tx - 16, 108, 4, 34);
    ctx.fillRect(tx + 12, 108, 4, 34);
    ctx.fillRect(tx - 24, 105, 48, 5);
    ctx.fillRect(tx - 19, 114, 38, 4);

    // Lush rolling hills
    const hillGrad = ctx.createLinearGradient(0, 110, 0, h);
    hillGrad.addColorStop(0, '#62b85c');
    hillGrad.addColorStop(1, '#3b8c47');
    ctx.fillStyle = hillGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 145);
    ctx.quadraticCurveTo(180, 95, 390, 148);
    ctx.quadraticCurveTo(610, 195, 790, 128);
    ctx.quadraticCurveTo(890, 105, 960, 145);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Distant blooming sakura puffs on hills
    const drawMiniSakura = (cx: number, cy: number, r: number): void => {
      ctx.fillStyle = '#6b4738';
      ctx.fillRect(cx - 2, cy, 4, 18);
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(cx, cy - 4, r, 0, Math.PI * 2);
      ctx.arc(cx - r * 0.7, cy, r * 0.75, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.7, cy, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.arc(cx + 3, cy - 7, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    };
    drawMiniSakura(115, 134, 16);
    drawMiniSakura(330, 140, 13);
    drawMiniSakura(645, 152, 17);
    drawMiniSakura(860, 128, 15);
  });

  // 5. Foreground Sakura Tree
  createCanvasTexture(scene, 'prop-sakura-tree', 140, 170, (ctx) => {
    // Trunk
    ctx.fillStyle = '#6b4226';
    ctx.strokeStyle = '#422514';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(60, 168);
    ctx.quadraticCurveTo(64, 124, 62, 86);
    ctx.lineTo(78, 86);
    ctx.quadraticCurveTo(76, 124, 84, 168);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Canopy clusters
    const puffs: [number, number, number, string][] = [
      [42, 72, 28, '#f9a8d4'],
      [98, 70, 27, '#f9a8d4'],
      [70, 48, 34, '#fbcfe8'],
      [48, 52, 24, '#fce7f3'],
      [92, 50, 25, '#fbcfe8'],
      [70, 72, 28, '#f472b6'],
    ];
    for (const [x, y, r, color] of puffs) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 6. Stone Lantern (石灯籠)
  createCanvasTexture(scene, 'prop-lantern', 44, 72, (ctx) => {
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.fillRect(14, 60, 16, 10);
    ctx.strokeRect(14, 60, 16, 10);
    ctx.fillRect(18, 36, 8, 24);
    ctx.strokeRect(18, 36, 8, 24);
    ctx.fillRect(12, 22, 20, 14);
    ctx.strokeRect(12, 22, 20, 14);
    // Warm inner glow
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(16, 25, 12, 8);
    // Roof
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(4, 22);
    ctx.lineTo(22, 8);
    ctx.lineTo(40, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // 7. Ground Tile (64x80)
  createCanvasTexture(scene, 'tile-ground', 64, 80, (ctx, w, h) => {
    // Rich soil
    const soil = ctx.createLinearGradient(0, 18, 0, h);
    soil.addColorStop(0, '#9a6338');
    soil.addColorStop(1, '#6c4223');
    ctx.fillStyle = soil;
    ctx.fillRect(0, 16, w, h - 16);

    // Pebbles (separate paths so they don't connect)
    ctx.fillStyle = 'rgba(255, 224, 186, 0.24)';
    ctx.beginPath();
    ctx.ellipse(16, 36, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(46, 52, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(24, 66, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lush emerald grass cap
    const grass = ctx.createLinearGradient(0, 0, 0, 22);
    grass.addColorStop(0, '#6cd956');
    grass.addColorStop(1, '#2f9e44');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, w, 16);
    // Scalloped overhang
    for (let x = 0; x < w; x += 16) {
      ctx.beginPath();
      ctx.arc(x + 8, 16, 8, 0, Math.PI);
      ctx.fill();
    }
    // Top highlight & wildflowers
    ctx.fillStyle = '#a3f78b';
    ctx.fillRect(0, 0, w, 4);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(14, 6, 3, 3);
    ctx.fillStyle = '#fbcfe8';
    ctx.fillRect(46, 8, 3, 3);
  });

  // 8. Floating Platform Tile (128x28)
  createCanvasTexture(scene, 'tile-platform', 128, 28, (ctx, w, h) => {
    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#4a2e14';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 2, 8, w - 4, h - 10, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#56c449';
    drawRoundedRect(ctx, 1, 2, w - 2, 11, 5);
    ctx.fill();
    ctx.fillStyle = '#9ef08d';
    ctx.fillRect(8, 3, w - 16, 3);
  });

  // 9. Magic Word Bridge (220x32)
  createCanvasTexture(scene, 'tile-bridge', 220, 32, (ctx, w) => {
    // Glowing aura underneath
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.fillRect(0, 14, w, 14);
    // Vermilion posts
    ctx.fillStyle = '#dc2626';
    for (let x = 8; x < w; x += 48) {
      ctx.fillRect(x, 0, 8, 18);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 1, 0, 10, 4);
      ctx.fillStyle = '#dc2626';
    }
    // Rail
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(4, 6, w - 8, 4);
    // Warm cedar planks
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 0, 14, w, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    for (let x = 20; x < w; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 15);
      ctx.lineTo(x, 27);
      ctx.stroke();
    }
  });

  // 10. Torii Gate (Sealed & Open)
  const drawTorii = (ctx: CanvasRenderingContext2D, sealed: boolean): void => {
    // Pillars
    ctx.fillStyle = '#d93829';
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    ctx.fillRect(22, 34, 14, 126);
    ctx.strokeRect(22, 34, 14, 126);
    ctx.fillRect(84, 34, 14, 126);
    ctx.strokeRect(84, 34, 14, 126);
    // Pillar bases
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(19, 144, 20, 16);
    ctx.fillRect(81, 144, 20, 16);
    // Lower lintel
    ctx.fillStyle = '#d93829';
    ctx.fillRect(10, 44, 100, 11);
    ctx.strokeRect(10, 44, 100, 11);
    // Top kasagi beam
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(2, 26);
    ctx.quadraticCurveTo(60, 34, 118, 26);
    ctx.lineTo(114, 38);
    ctx.quadraticCurveTo(60, 43, 6, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Black top cap
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(60, 30, 120, 22);
    ctx.lineTo(118, 27);
    ctx.quadraticCurveTo(60, 34, 2, 27);
    ctx.closePath();
    ctx.fill();
    // Center tablet
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
    ctx.fillRect(51, 37, 18, 22);
    ctx.strokeRect(51, 37, 18, 22);

    if (sealed) {
      // Shimmering mystical barrier
      const barrier = ctx.createLinearGradient(36, 55, 84, 155);
      barrier.addColorStop(0, 'rgba(139, 92, 246, 0.55)');
      barrier.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
      barrier.addColorStop(1, 'rgba(244, 114, 182, 0.55)');
      ctx.fillStyle = barrier;
      ctx.fillRect(36, 55, 48, 105);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(38, 57, 44, 101);
      ctx.setLineDash([]);
    }
  };
  createCanvasTexture(scene, 'prop-torii-sealed', 120, 160, (ctx) => drawTorii(ctx, true));
  createCanvasTexture(scene, 'prop-torii-open', 120, 160, (ctx) => drawTorii(ctx, false));

  // 11. Goal Shrine
  createCanvasTexture(scene, 'prop-goal-shrine', 140, 180, (ctx) => {
    // Festive golden glow
    const glow = ctx.createRadialGradient(70, 95, 10, 70, 95, 68);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 20, 140, 150);

    ctx.save();
    ctx.translate(10, 20);
    drawTorii(ctx, false);
    ctx.restore();

    // Hanging golden bell + shimenawa
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(42, 78);
    ctx.quadraticCurveTo(70, 92, 98, 78);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(70, 94, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // 12. Checkpoint Flag
  createCanvasTexture(scene, 'prop-checkpoint-idle', 36, 68, (ctx) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(15, 12, 6, 56);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 21, 14, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
  });
  createCanvasTexture(scene, 'prop-checkpoint-active', 36, 68, (ctx) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(15, 12, 6, 56);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 21, 14, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
  });

  // 13. Bridge Pillar Seal (for Gate 1)
  createCanvasTexture(scene, 'prop-bridge-pillar', 52, 84, (ctx) => {
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 10, 20, 32, 62, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(26, 42, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(26, 42, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 14. Player Animations
  const poses = ['idle', 'walk1', 'walk2', 'jump', 'cast', 'hurt'] as const;
  for (const pose of poses) {
    createCanvasTexture(scene, `koto-${pose}`, 56, 64, (ctx) => drawPlayerBase(ctx, pose));
  }

  // 15. Monsters
  const monsters = ['slime', 'ink', 'lantern', 'sakura', 'ghost'] as const;
  for (const m of monsters) {
    createCanvasTexture(scene, `monster-${m}`, 64, 64, (ctx) => drawMonster(ctx, m));
  }

  // 16. Star Coin Collectible
  createCanvasTexture(scene, 'item-coin', 28, 28, (ctx) => {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(14, 14, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(11, 11, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  // 17. FX Particles
  createCanvasTexture(scene, 'fx-petal', 12, 10, (ctx) => {
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(6, 5, 5, 3, 0.35, 0, Math.PI * 2);
    ctx.fill();
  });

  createCanvasTexture(scene, 'fx-magic-orb', 28, 28, (ctx) => {
    const g = ctx.createRadialGradient(14, 14, 2, 14, 14, 13);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, '#38bdf8');
    g.addColorStop(0.8, '#facc15');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(14, 14, 13, 0, Math.PI * 2);
    ctx.fill();
  });

  createCanvasTexture(scene, 'fx-sparkle', 16, 16, (ctx) => {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(10, 6);
    ctx.lineTo(16, 8);
    ctx.lineTo(10, 10);
    ctx.lineTo(8, 16);
    ctx.lineTo(6, 10);
    ctx.lineTo(0, 8);
    ctx.lineTo(6, 6);
    ctx.closePath();
    ctx.fill();
  });
}
