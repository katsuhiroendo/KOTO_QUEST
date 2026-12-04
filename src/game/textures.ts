import type Phaser from 'phaser';

function createHiDpiTexture(
  scene: Phaser.Scene,
  key: string,
  logicalW: number,
  logicalH: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  scale = 2,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, logicalW * scale, logicalH * scale);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.save();
  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, logicalW, logicalH);
  draw(ctx, logicalW, logicalH);
  ctx.restore();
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

function drawPlayerIllustrated(
  ctx: CanvasRenderingContext2D,
  pose: 'idle' | 'walk1' | 'walk2' | 'jump' | 'cast' | 'hurt',
): void {
  ctx.save();

  // Soft elliptical contact shadow
  ctx.fillStyle = 'rgba(20, 42, 34, 0.28)';
  ctx.beginPath();
  ctx.ellipse(28, 60.5, pose === 'jump' ? 11 : 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const bobY = pose === 'walk1' ? -2.5 : pose === 'walk2' ? 1 : pose === 'jump' ? -5 : 0;
  ctx.translate(0, bobY);

  // Flowing golden silk scarf with cel shading
  const scarfWave = pose === 'walk1' || pose === 'jump' ? -5 : pose === 'cast' ? -7 : 2;
  const scarfGrad = ctx.createLinearGradient(4, 28, 26, 40);
  scarfGrad.addColorStop(0, '#fde047');
  scarfGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = scarfGrad;
  ctx.strokeStyle = '#6b3a08';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(22, 30);
  ctx.bezierCurveTo(14, 29 + scarfWave, 8, 32 + scarfWave, 3, 37 + scarfWave);
  ctx.quadraticCurveTo(10, 43 + scarfWave, 22, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Adventurer boots with highlights
  ctx.fillStyle = '#3b241c';
  ctx.strokeStyle = '#1f120d';
  ctx.lineWidth = 1.6;
  const leftLegX = pose === 'walk1' ? 17 : pose === 'walk2' ? 24 : pose === 'jump' ? 16 : 20;
  const rightLegX = pose === 'walk1' ? 32 : pose === 'walk2' ? 27 : pose === 'jump' ? 33 : 29;
  const leftLegY = pose === 'jump' ? 46 : 49;
  const rightLegY = pose === 'jump' ? 44 : 49;
  drawRoundedRect(ctx, leftLegX, leftLegY, 7.5, 10.5, 3.2);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, rightLegX, rightLegY, 7.5, 10.5, 3.2);
  ctx.fill();
  ctx.stroke();

  // Indigo-cobalt haori cloak with layered shading
  const cloakGrad = ctx.createLinearGradient(16, 28, 40, 52);
  if (pose === 'hurt') {
    cloakGrad.addColorStop(0, '#f87171');
    cloakGrad.addColorStop(1, '#b91c1c');
  } else {
    cloakGrad.addColorStop(0, '#3b82f6');
    cloakGrad.addColorStop(0.55, '#1d4ed8');
    cloakGrad.addColorStop(1, '#1e3a8a');
  }
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#0f1f44';
  ctx.lineWidth = 1.9;
  drawRoundedRect(ctx, 16, 29, 24, 22.5, 7);
  ctx.fill();
  ctx.stroke();

  // Inner white kimono collar (V-neck)
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.moveTo(24, 29);
  ctx.lineTo(32, 29);
  ctx.lineTo(28, 36);
  ctx.closePath();
  ctx.fill();

  // Gold haori trim & vermilion obi sash
  ctx.fillStyle = '#facc15';
  ctx.fillRect(26.5, 35, 3.2, 16);
  ctx.fillStyle = '#dc2626';
  drawRoundedRect(ctx, 16.8, 41.5, 22.4, 4.5, 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  drawRoundedRect(ctx, 26, 41, 4.5, 5.5, 1.5);
  ctx.fill();

  // Head with warm skin gradient
  const skinGrad = ctx.createRadialGradient(31, 17, 2, 28, 20, 13);
  skinGrad.addColorStop(0, '#ffeedc');
  skinGrad.addColorStop(1, '#f7cba7');
  ctx.fillStyle = skinGrad;
  ctx.strokeStyle = '#5c3828';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(28, 19.5, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layered anime/adventure hair silhouette
  const hairGrad = ctx.createLinearGradient(16, 7, 38, 22);
  hairGrad.addColorStop(0, '#334155');
  hairGrad.addColorStop(1, '#172033');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.arc(27.5, 16.5, 12.2, Math.PI * 0.88, Math.PI * 2.12);
  ctx.lineTo(39, 17.5);
  ctx.quadraticCurveTo(33, 13.5, 29, 16.5);
  ctx.quadraticCurveTo(24, 13.5, 20, 17.5);
  ctx.quadraticCurveTo(16, 16, 15.5, 20.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Hair shine arc
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(27, 15, 8.5, Math.PI * 1.15, Math.PI * 1.65);
  ctx.stroke();

  // Vermilion adventurer headband + golden crest
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, 16.5, 11.2, 23, 4, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(33.5, 13.2, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes & mouth
  if (pose === 'hurt') {
    ctx.strokeStyle = '#2b2024';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(29, 18);
    ctx.lineTo(33.5, 22);
    ctx.moveTo(33.5, 18);
    ctx.lineTo(29, 22);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#172033';
    ctx.beginPath();
    ctx.ellipse(32.2, 20.2, 2.3, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(33, 19.2, 1.0, 0, Math.PI * 2);
    ctx.fill();
    // Determined eyebrow
    ctx.strokeStyle = '#172033';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(29.5, 16.8);
    ctx.lineTo(34.5, 16.2);
    ctx.stroke();
    // Rosy cheek + smile
    ctx.fillStyle = 'rgba(244, 114, 130, 0.45)';
    ctx.beginPath();
    ctx.ellipse(28.5, 23.2, 2.6, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7c4a35';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(31.5, 23.8, 2.4, 0.15 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  // Calligraphy Brush-Staff (筆杖) with luminous ink magic tip
  ctx.save();
  if (pose === 'cast') {
    ctx.translate(43, 25);
    ctx.rotate(-0.55);
  } else if (pose === 'jump') {
    ctx.translate(41, 31);
    ctx.rotate(-0.15);
  } else {
    ctx.translate(40.5, 35);
    ctx.rotate(0.18);
  }
  // Wooden handle
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(0, -14);
  ctx.stroke();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(0, -13);
  ctx.stroke();

  // Golden collar ring
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, -3.5, -15.5, 7, 4.5, 1.5);
  ctx.fill();
  ctx.stroke();

  // Magic glow aura around brush tip
  const tipAura = ctx.createRadialGradient(0, -21, 1, 0, -21, pose === 'cast' ? 14 : 9);
  tipAura.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
  tipAura.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
  tipAura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = tipAura;
  ctx.beginPath();
  ctx.arc(0, -21, pose === 'cast' ? 14 : 9, 0, Math.PI * 2);
  ctx.fill();

  // Brush tip silhouette
  const tipGrad = ctx.createLinearGradient(0, -27, 0, -14);
  tipGrad.addColorStop(0, '#e0f2fe');
  tipGrad.addColorStop(0.55, '#38bdf8');
  tipGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = tipGrad;
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.quadraticCurveTo(5.5, -19, 3.2, -14.5);
  ctx.lineTo(-3.2, -14.5);
  ctx.quadraticCurveTo(-5.5, -19, 0, -27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawMonsterIllustrated(
  ctx: CanvasRenderingContext2D,
  kind: 'slime' | 'ink' | 'lantern' | 'sakura' | 'ghost',
): void {
  // Ground shadow
  ctx.fillStyle = 'rgba(15, 35, 30, 0.25)';
  ctx.beginPath();
  ctx.ellipse(32, 58.5, 19, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'slime') {
    const grad = ctx.createRadialGradient(26, 26, 4, 32, 38, 25);
    grad.addColorStop(0, '#a7f3d0');
    grad.addColorStop(0.55, '#2dd4bf');
    grad.addColorStop(1, '#0f766e');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#115e59';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(11, 48);
    ctx.bezierCurveTo(9, 24, 18, 17, 32, 17);
    ctx.bezierCurveTo(46, 17, 55, 24, 53, 48);
    ctx.quadraticCurveTo(53, 56, 32, 56);
    ctx.quadraticCurveTo(11, 56, 11, 48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute twin sprout leaves
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(37, 13, 7, 3.5, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(27, 14, 5.5, 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular gel shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(21, 27, 5.5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ink') {
    // Glowing indigo sumi-ink spirit
    const aura = ctx.createRadialGradient(32, 34, 10, 32, 34, 28);
    aura.addColorStop(0, 'rgba(99, 102, 241, 0.45)');
    aura.addColorStop(1, 'rgba(99, 102, 241, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(32, 34, 28, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(26, 26, 3, 32, 35, 22);
    grad.addColorStop(0, '#818cf8');
    grad.addColorStop(0.55, '#3730a3');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#0f0d2e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(32, 35, 18.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Floating sumi droplets
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.arc(14, 21, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(50, 23, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c7d2fe';
    ctx.beginPath();
    ctx.arc(24, 25, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'lantern') {
    // Warm chochin glow halo
    const halo = ctx.createRadialGradient(32, 33, 8, 32, 33, 28);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(32, 33, 28, 0, Math.PI * 2);
    ctx.fill();

    // Top & bottom wooden rims
    ctx.fillStyle = '#3b241c';
    drawRoundedRect(ctx, 21, 12, 22, 5.5, 2);
    ctx.fill();
    drawRoundedRect(ctx, 22, 49, 20, 5.5, 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(32, 31, 4, 32, 33, 21);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.55, '#fb923c');
    grad.addColorStop(1, '#c2410c');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(32, 33, 18.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(124, 45, 18, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(15, 26);
    ctx.quadraticCurveTo(32, 29, 49, 26);
    ctx.moveTo(15, 40);
    ctx.quadraticCurveTo(32, 43, 49, 40);
    ctx.stroke();
  } else if (kind === 'sakura') {
    const grad = ctx.createRadialGradient(27, 29, 3, 32, 36, 21);
    grad.addColorStop(0, '#fdf2f8');
    grad.addColorStop(0.55, '#f472b6');
    grad.addColorStop(1, '#be185d');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#831843';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(32, 36, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sakura petal ears
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(17, 19, 8.5, 5, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(47, 19, 8.5, 5, 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Dramatic Memory Ghost with mystical halo & mist
    const aura = ctx.createRadialGradient(32, 32, 8, 32, 32, 30);
    aura.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
    aura.addColorStop(1, 'rgba(124, 58, 237, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, 12, 0, 56);
    grad.addColorStop(0, 'rgba(233, 213, 255, 0.96)');
    grad.addColorStop(0.6, 'rgba(168, 85, 247, 0.92)');
    grad.addColorStop(1, 'rgba(91, 33, 182, 0.88)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#3b0764';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(32, 28, 17, Math.PI, 0);
    ctx.lineTo(49, 52);
    ctx.quadraticCurveTo(43, 45, 38, 52);
    ctx.quadraticCurveTo(32, 45, 26, 52);
    ctx.quadraticCurveTo(20, 45, 15, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Luminous golden halo
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(32, 9.5, 12, 3.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Expressive eyes & rosy cheeks
  const eyeColor = kind === 'ink' || kind === 'ghost' ? '#fef08a' : '#172033';
  ctx.fillStyle = eyeColor;
  ctx.beginPath();
  ctx.ellipse(24, 34, 3.1, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(40, 34, 3.1, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(25.2, 32.8, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(41.2, 32.8, 1.2, 0, Math.PI * 2);
  ctx.fill();

  if (kind !== 'ink' && kind !== 'ghost') {
    ctx.fillStyle = 'rgba(244, 114, 130, 0.38)';
    ctx.beginPath();
    ctx.ellipse(18.5, 38, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(45.5, 38, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = kind === 'ink' || kind === 'ghost' ? '#fef08a' : '#334155';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(32, 38, 4.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

export function generateGameTextures(scene: Phaser.Scene): void {
  // 1. Illustrated Luminous Spring Sky (warm horizon glow, zero greenish tint)
  createHiDpiTexture(
    scene,
    'bg-sky',
    960,
    540,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2563eb');
      grad.addColorStop(0.32, '#38bdf8');
      grad.addColorStop(0.68, '#bae6fd');
      grad.addColorStop(0.9, '#fef3c7');
      grad.addColorStop(1, '#fde68a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Warm golden sunbeam glow
      const sun = ctx.createRadialGradient(785, 98, 14, 785, 98, 165);
      sun.addColorStop(0, 'rgba(255, 255, 245, 1)');
      sun.addColorStop(0.22, 'rgba(254, 249, 195, 0.72)');
      sun.addColorStop(0.55, 'rgba(253, 224, 71, 0.22)');
      sun.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(600, 0, 360, 280);
    },
    1,
  );

  // 2. Soft Layered Painted Clouds (tileable 960x220)
  createHiDpiTexture(
    scene,
    'bg-clouds',
    960,
    220,
    (ctx) => {
      const drawCloud = (cx: number, cy: number, s: number): void => {
        // Subtle blue-lavender shadow underside
        ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.beginPath();
        ctx.ellipse(cx + 26 * s, cy + 12 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        // Creamy sunlit puffs
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(cx, cy, 22 * s, 0, Math.PI * 2);
        ctx.arc(cx + 22 * s, cy - 10 * s, 28 * s, 0, Math.PI * 2);
        ctx.arc(cx + 48 * s, cy - 2 * s, 23 * s, 0, Math.PI * 2);
        ctx.arc(cx + 66 * s, cy + 4 * s, 16 * s, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCloud(75, 84, 1.05);
      drawCloud(355, 58, 0.85);
      drawCloud(590, 96, 1.18);
      drawCloud(825, 64, 0.78);
    },
    1,
  );

  // 3. Majestic Faceted Fuji-style Peak & Layered Atmospheric Ridges (tileable 960x300)
  createHiDpiTexture(
    scene,
    'bg-mountains',
    960,
    300,
    (ctx, w, h) => {
      // Far atmospheric ridges
      const farGrad = ctx.createLinearGradient(0, 110, 0, h);
      farGrad.addColorStop(0, '#93c5fd');
      farGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = farGrad;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, 178);
      ctx.quadraticCurveTo(140, 108, 290, 172);
      ctx.quadraticCurveTo(430, 126, 560, 176);
      ctx.quadraticCurveTo(750, 98, 960, 178);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Sacred snow-capped peak with sunlit right slope & cool shaded left slope
      const mx = 480;
      const peakGrad = ctx.createLinearGradient(mx - 180, 56, mx + 180, h);
      peakGrad.addColorStop(0, '#476b99');
      peakGrad.addColorStop(0.5, '#648bb8');
      peakGrad.addColorStop(1, '#7ca5c8');
      ctx.fillStyle = peakGrad;
      ctx.beginPath();
      ctx.moveTo(mx - 230, h);
      ctx.quadraticCurveTo(mx - 90, 146, mx - 34, 54);
      ctx.lineTo(mx + 34, 54);
      ctx.quadraticCurveTo(mx + 90, 146, mx + 230, h);
      ctx.closePath();
      ctx.fill();

      // Sunlit eastern slope highlight
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
      ctx.beginPath();
      ctx.moveTo(mx, 54);
      ctx.lineTo(mx + 34, 54);
      ctx.quadraticCurveTo(mx + 90, 146, mx + 230, h);
      ctx.lineTo(mx + 35, h);
      ctx.closePath();
      ctx.fill();

      // Snow cap with warm sun edge
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(mx - 34, 54);
      ctx.lineTo(mx + 34, 54);
      ctx.lineTo(mx + 68, 116);
      ctx.lineTo(mx + 36, 102);
      ctx.lineTo(mx + 14, 122);
      ctx.lineTo(mx - 8, 100);
      ctx.lineTo(mx - 32, 120);
      ctx.lineTo(mx - 65, 114);
      ctx.closePath();
      ctx.fill();

      // Cool shadow on left half of snow cap
      ctx.fillStyle = 'rgba(147, 197, 253, 0.35)';
      ctx.beginPath();
      ctx.moveTo(mx - 34, 54);
      ctx.lineTo(mx, 54);
      ctx.lineTo(mx - 8, 100);
      ctx.lineTo(mx - 32, 120);
      ctx.lineTo(mx - 65, 114);
      ctx.closePath();
      ctx.fill();

      // Soft mountain waist mist band
      const mist = ctx.createLinearGradient(0, 165, 0, 235);
      mist.addColorStop(0, 'rgba(255, 255, 255, 0)');
      mist.addColorStop(0.5, 'rgba(240, 249, 255, 0.45)');
      mist.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 165, w, 70);

      // Emerald-teal foothills
      const footGrad = ctx.createLinearGradient(0, 155, 0, h);
      footGrad.addColorStop(0, '#59a684');
      footGrad.addColorStop(1, '#3b7f6c');
      ctx.fillStyle = footGrad;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, 208);
      ctx.quadraticCurveTo(180, 150, 370, 212);
      ctx.quadraticCurveTo(600, 162, 810, 205);
      ctx.quadraticCurveTo(900, 185, 960, 208);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    },
    1,
  );

  // 4. Rolling Meadow Hills with Pagoda, Distant Torii & Layered Sakura Groves
  createHiDpiTexture(
    scene,
    'bg-hills',
    960,
    260,
    (ctx, w, h) => {
      // Distant 4-tier wooden pagoda
      const px = 215;
      ctx.fillStyle = '#365855';
      for (let tier = 0; tier < 4; tier += 1) {
        const y = 116 - tier * 16;
        const rw = 48 - tier * 7;
        ctx.beginPath();
        ctx.moveTo(px - rw / 2 - 7, y + 6);
        ctx.quadraticCurveTo(px, y - 2, px + rw / 2 + 7, y + 6);
        ctx.lineTo(px + rw / 2 - 3, y - 4);
        ctx.lineTo(px - rw / 2 + 3, y - 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(px - rw / 3, y + 5, (rw * 2) / 3, 11);
      }
      ctx.fillRect(px - 1.5, 48, 3, 20);

      // Distant vermilion Torii
      const tx = 735;
      ctx.fillStyle = '#c83e32';
      ctx.fillRect(tx - 16, 108, 4, 34);
      ctx.fillRect(tx + 12, 108, 4, 34);
      ctx.fillRect(tx - 24, 104, 48, 5);
      ctx.fillRect(tx - 19, 114, 38, 4);

      // Back lush hill
      const hillGrad = ctx.createLinearGradient(0, 100, 0, h);
      hillGrad.addColorStop(0, '#72c95b');
      hillGrad.addColorStop(0.55, '#4aa348');
      hillGrad.addColorStop(1, '#2f7a3d');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, 144);
      ctx.quadraticCurveTo(180, 92, 390, 146);
      ctx.quadraticCurveTo(610, 192, 790, 126);
      ctx.quadraticCurveTo(890, 104, 960, 144);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Sunlit ridge highlight on hills
      ctx.strokeStyle = 'rgba(187, 247, 208, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 144);
      ctx.quadraticCurveTo(180, 92, 390, 146);
      ctx.quadraticCurveTo(610, 192, 790, 126);
      ctx.quadraticCurveTo(890, 104, 960, 144);
      ctx.stroke();

      // Distant layered sakura groves
      const drawMiniSakura = (cx: number, cy: number, r: number): void => {
        ctx.fillStyle = '#5c3a2b';
        ctx.fillRect(cx - 2, cy, 4, 18);
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbcfe8';
        ctx.beginPath();
        ctx.arc(cx - r * 0.55, cy - 2, r * 0.75, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.55, cy - 2, r * 0.75, 0, Math.PI * 2);
        ctx.arc(cx, cy - 6, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff1f2';
        ctx.beginPath();
        ctx.arc(cx + 3, cy - 9, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
      };
      drawMiniSakura(115, 134, 16);
      drawMiniSakura(330, 140, 13);
      drawMiniSakura(645, 152, 17);
      drawMiniSakura(860, 128, 15);
    },
    1,
  );

  // 5. Illustrated Foreground Sakura Tree (2x Hi-DPI, gnarled branches & sunlit petal canopy)
  createHiDpiTexture(scene, 'prop-sakura-tree', 156, 180, (ctx) => {
    // Trunk with warm bark shading & flared roots
    const trunkGrad = ctx.createLinearGradient(58, 90, 96, 178);
    trunkGrad.addColorStop(0, '#7c4d32');
    trunkGrad.addColorStop(0.55, '#5b341e');
    trunkGrad.addColorStop(1, '#3e2212');
    ctx.fillStyle = trunkGrad;
    ctx.strokeStyle = '#361c0f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(58, 176);
    ctx.quadraticCurveTo(68, 142, 68, 92);
    ctx.lineTo(44, 72);
    ctx.lineTo(52, 66);
    ctx.lineTo(74, 84);
    ctx.lineTo(100, 66);
    ctx.lineTo(106, 74);
    ctx.lineTo(86, 94);
    ctx.quadraticCurveTo(86, 142, 98, 176);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Deep rose under-canopy shadow
    const shadowClusters: [number, number, number][] = [
      [42, 78, 28],
      [112, 76, 27],
      [78, 82, 32],
    ];
    ctx.fillStyle = '#db2777';
    for (const [x, y, r] of shadowClusters) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mid blossom clusters
    const midClusters: [number, number, number][] = [
      [38, 66, 26],
      [116, 65, 25],
      [78, 52, 34],
      [56, 54, 26],
      [100, 54, 26],
    ];
    ctx.fillStyle = '#f472b6';
    for (const [x, y, r] of midClusters) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft pastel pink mid-highlights
    const lightClusters: [number, number, number][] = [
      [44, 58, 20],
      [110, 56, 19],
      [78, 42, 27],
      [62, 62, 18],
      [96, 62, 18],
    ];
    ctx.fillStyle = '#fbcfe8';
    for (const [x, y, r] of lightClusters) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sunlit white-pink blossom tips
    const sunTips: [number, number, number][] = [
      [84, 32, 14],
      [108, 46, 12],
      [52, 46, 11],
      [72, 46, 12],
    ];
    ctx.fillStyle = '#fff1f2';
    for (const [x, y, r] of sunTips) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 6. Stone Lantern (石灯籠) with warm luminous glow
  createHiDpiTexture(scene, 'prop-lantern', 48, 76, (ctx) => {
    // Warm glow aura
    const glow = ctx.createRadialGradient(24, 30, 3, 24, 30, 22);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(24, 30, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    drawRoundedRect(ctx, 14, 62, 20, 10, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(19.5, 38, 9, 24);
    ctx.strokeRect(19.5, 38, 9, 24);
    drawRoundedRect(ctx, 13, 24, 22, 14, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    drawRoundedRect(ctx, 17, 27, 14, 8, 2);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(4, 24);
    ctx.quadraticCurveTo(24, 15, 44, 24);
    ctx.lineTo(24, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // 7. Seamless Rich Meadow Ground Tile (128x80, 2x Hi-DPI)
  createHiDpiTexture(scene, 'tile-ground', 128, 80, (ctx, w, h) => {
    // Warm layered terracotta soil
    const soil = ctx.createLinearGradient(0, 18, 0, h);
    soil.addColorStop(0, '#9c663b');
    soil.addColorStop(0.5, '#7f4f2a');
    soil.addColorStop(1, '#5c361a');
    ctx.fillStyle = soil;
    ctx.fillRect(0, 14, w, h - 14);

    // Subtle organic strata bands
    ctx.fillStyle = 'rgba(69, 36, 14, 0.22)';
    ctx.fillRect(0, 44, w, 12);
    ctx.fillStyle = 'rgba(255, 228, 196, 0.16)';
    const stones: [number, number, number, number][] = [
      [18, 34, 7, 4],
      [54, 48, 9, 5],
      [96, 36, 6, 3.5],
      [34, 64, 8, 4.5],
      [82, 62, 10, 5],
      [114, 52, 6, 4],
    ];
    for (const [sx, sy, rx, ry] of stones) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lush emerald turf cap
    const grass = ctx.createLinearGradient(0, 0, 0, 22);
    grass.addColorStop(0, '#7ce359');
    grass.addColorStop(0.65, '#34a847');
    grass.addColorStop(1, '#1e7a34');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 0, w, 14);

    // Natural varied overhanging turf tufts
    for (let x = 0; x < w; x += 16) {
      const r = x % 32 === 0 ? 8.5 : 6.5;
      ctx.beginPath();
      ctx.arc(x + 8, 14, r, 0, Math.PI);
      ctx.fill();
    }

    // Top sunlit rim + wildflowers
    ctx.fillStyle = '#bbf7d0';
    ctx.fillRect(0, 0, w, 3.5);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(22, 7, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(74, 8, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(108, 6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  });

  // 8. Illustrated Mossy Timber Platform (128x28, 2x Hi-DPI)
  createHiDpiTexture(scene, 'tile-platform', 128, 28, (ctx, w, h) => {
    const wood = ctx.createLinearGradient(0, 8, 0, h);
    wood.addColorStop(0, '#9a6332');
    wood.addColorStop(1, '#633a18');
    ctx.fillStyle = wood;
    ctx.strokeStyle = '#3f230d';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 2, 8, w - 4, h - 10, 7);
    ctx.fill();
    ctx.stroke();

    // Wood grain brackets
    ctx.fillStyle = 'rgba(63, 35, 13, 0.35)';
    ctx.fillRect(26, 12, 5, 12);
    ctx.fillRect(w - 31, 12, 5, 12);

    const grass = ctx.createLinearGradient(0, 1, 0, 14);
    grass.addColorStop(0, '#7ce359');
    grass.addColorStop(1, '#2f9e44');
    ctx.fillStyle = grass;
    drawRoundedRect(ctx, 1, 1.5, w - 2, 11.5, 5.5);
    ctx.fill();
    ctx.fillStyle = '#bbf7d0';
    drawRoundedRect(ctx, 8, 2.5, w - 16, 3, 1.5);
    ctx.fill();
  });

  // 9. Magic Word Bridge (220x36, 2x Hi-DPI)
  createHiDpiTexture(scene, 'tile-bridge', 220, 36, (ctx, w) => {
    // Luminous golden spirit glow underneath
    ctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
    ctx.fillRect(0, 16, w, 16);

    // Vermilion posts with golden giboshi finials
    for (let x = 8; x < w; x += 48) {
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.4;
      ctx.fillRect(x, 4, 8, 18);
      ctx.strokeRect(x, 4, 8, 18);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x + 4, 3.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(4, 9, w - 8, 4.5);

    const plankGrad = ctx.createLinearGradient(0, 16, 0, 32);
    plankGrad.addColorStop(0, '#d97706');
    plankGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = plankGrad;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 0, 16, w, 15, 5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    for (let x = 22; x < w; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 17);
      ctx.lineTo(x, 30);
      ctx.stroke();
    }
  });

  // 10. Torii Gate (Sealed & Open, 2x Hi-DPI)
  const drawTorii = (ctx: CanvasRenderingContext2D, sealed: boolean): void => {
    const pillarGrad = ctx.createLinearGradient(22, 34, 36, 160);
    pillarGrad.addColorStop(0, '#ef4444');
    pillarGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = pillarGrad;
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 2;
    ctx.fillRect(22, 34, 14, 126);
    ctx.strokeRect(22, 34, 14, 126);
    ctx.fillRect(84, 34, 14, 126);
    ctx.strokeRect(84, 34, 14, 126);

    ctx.fillStyle = '#1e293b';
    drawRoundedRect(ctx, 18, 144, 22, 16, 3);
    ctx.fill();
    drawRoundedRect(ctx, 80, 144, 22, 16, 3);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 44, 100, 11);
    ctx.strokeRect(10, 44, 100, 11);

    ctx.beginPath();
    ctx.moveTo(2, 26);
    ctx.quadraticCurveTo(60, 34, 118, 26);
    ctx.lineTo(114, 38);
    ctx.quadraticCurveTo(60, 43, 6, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, 21);
    ctx.quadraticCurveTo(60, 29, 120, 21);
    ctx.lineTo(118, 27);
    ctx.quadraticCurveTo(60, 34, 2, 27);
    ctx.closePath();
    ctx.fill();

    // Gold-framed shrine plaque
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 50, 36, 20, 23, 3);
    ctx.fill();
    ctx.stroke();

    if (sealed) {
      const barrier = ctx.createLinearGradient(36, 55, 84, 155);
      barrier.addColorStop(0, 'rgba(139, 92, 246, 0.62)');
      barrier.addColorStop(0.5, 'rgba(56, 189, 248, 0.48)');
      barrier.addColorStop(1, 'rgba(244, 114, 182, 0.62)');
      ctx.fillStyle = barrier;
      ctx.fillRect(36, 55, 48, 105);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(38, 57, 44, 101);
      ctx.setLineDash([]);
    }
  };
  createHiDpiTexture(scene, 'prop-torii-sealed', 120, 160, (ctx) => drawTorii(ctx, true));
  createHiDpiTexture(scene, 'prop-torii-open', 120, 160, (ctx) => drawTorii(ctx, false));

  // 11. Grand Golden Goal Shrine
  createHiDpiTexture(scene, 'prop-goal-shrine', 140, 180, (ctx) => {
    const glow = ctx.createRadialGradient(70, 96, 12, 70, 96, 70);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
    glow.addColorStop(0.6, 'rgba(250, 204, 21, 0.25)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 20, 140, 150);

    ctx.save();
    ctx.translate(10, 20);
    drawTorii(ctx, false);
    ctx.restore();

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(42, 78);
    ctx.quadraticCurveTo(70, 92, 98, 78);
    ctx.stroke();

    const bellGrad = ctx.createRadialGradient(67, 91, 2, 70, 94, 11);
    bellGrad.addColorStop(0, '#fef9c3');
    bellGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = bellGrad;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(70, 94, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // 12. Checkpoint Flag
  createHiDpiTexture(scene, 'prop-checkpoint-idle', 36, 68, (ctx) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(15, 12, 6, 56);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 21, 14, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
  });
  createHiDpiTexture(scene, 'prop-checkpoint-active', 36, 68, (ctx) => {
    const glow = ctx.createRadialGradient(26, 23, 2, 26, 23, 16);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(26, 23, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.fillRect(15, 12, 6, 56);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 21, 14, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
  });

  // 13. Bridge Seal Pillar
  createHiDpiTexture(scene, 'prop-bridge-pillar', 52, 84, (ctx) => {
    const aura = ctx.createRadialGradient(26, 42, 4, 26, 42, 24);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.6)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(26, 42, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 10, 20, 32, 62, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(26, 42, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(26, 42, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 14. Bouncy Festival Drum / Spring Pad (太鼓ジャンプ台)
  createHiDpiTexture(scene, 'prop-bounce-pad', 48, 34, (ctx) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(8, 22, 32, 10);
    const padGrad = ctx.createLinearGradient(0, 6, 0, 24);
    padGrad.addColorStop(0, '#f43f5e');
    padGrad.addColorStop(1, '#be123c');
    ctx.fillStyle = padGrad;
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 4, 8, 40, 16, 8);
    ctx.fill();
    ctx.stroke();
    // Golden bounce chevron
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 18);
    ctx.lineTo(24, 12);
    ctx.lineTo(32, 18);
    ctx.stroke();
  });

  // 15. Secret Golden Word Scroll Collectible (言霊の巻物 3/3)
  createHiDpiTexture(scene, 'item-scroll', 38, 38, (ctx) => {
    const halo = ctx.createRadialGradient(19, 19, 4, 19, 19, 18);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    halo.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(19, 19, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(19, 19);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -11, -9, 22, 18, 3);
    ctx.fill();
    ctx.stroke();
    // Scroll rods
    ctx.fillStyle = '#dc2626';
    drawRoundedRect(ctx, -14, -10.5, 5, 21, 2);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 9, -10.5, 5, 21, 2);
    ctx.fill();
    ctx.stroke();
    // Gold ribbon seal
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -9, 6, 18);
    ctx.restore();
  });

  // 16. Player & Monsters (2x Hi-DPI illustrated)
  const poses = ['idle', 'walk1', 'walk2', 'jump', 'cast', 'hurt'] as const;
  for (const pose of poses) {
    createHiDpiTexture(scene, `koto-${pose}`, 56, 64, (ctx) => drawPlayerIllustrated(ctx, pose));
  }

  const monsters = ['slime', 'ink', 'lantern', 'sakura', 'ghost'] as const;
  for (const m of monsters) {
    createHiDpiTexture(scene, `monster-${m}`, 64, 64, (ctx) => drawMonsterIllustrated(ctx, m));
  }

  // 17. Star Coin Collectible (2x Hi-DPI)
  createHiDpiTexture(scene, 'item-coin', 28, 28, (ctx) => {
    const grad = ctx.createRadialGradient(11, 10, 2, 14, 14, 12);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.55, '#facc15');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(14, 14, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10.5, 10.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // 18. FX Particles (Petal, Magic Orb, Sparkle, Dust Puff, Calligraphy Slash Ring)
  createHiDpiTexture(scene, 'fx-petal', 12, 10, (ctx) => {
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(6, 5, 5, 3, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1f2';
    ctx.beginPath();
    ctx.ellipse(5, 4, 2.2, 1.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
  });

  createHiDpiTexture(scene, 'fx-magic-orb', 34, 34, (ctx) => {
    const g = ctx.createRadialGradient(17, 17, 2, 17, 17, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#38bdf8');
    g.addColorStop(0.75, '#facc15');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(17, 17, 16, 0, Math.PI * 2);
    ctx.fill();
  });

  createHiDpiTexture(scene, 'fx-sparkle', 18, 18, (ctx) => {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(11.5, 6.5);
    ctx.lineTo(18, 9);
    ctx.lineTo(11.5, 11.5);
    ctx.lineTo(9, 18);
    ctx.lineTo(6.5, 11.5);
    ctx.lineTo(0, 9);
    ctx.lineTo(6.5, 6.5);
    ctx.closePath();
    ctx.fill();
  });

  createHiDpiTexture(scene, 'fx-dust', 16, 16, (ctx) => {
    ctx.fillStyle = 'rgba(255, 253, 247, 0.82)';
    ctx.beginPath();
    ctx.arc(8, 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });

  createHiDpiTexture(scene, 'fx-shockwave', 80, 80, (ctx) => {
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(40, 40, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(40, 40, 24, 0, Math.PI * 2);
    ctx.stroke();
  });
}
