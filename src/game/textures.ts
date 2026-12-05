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

  // Soft contact shadow
  ctx.fillStyle = 'rgba(20, 32, 28, 0.32)';
  ctx.beginPath();
  ctx.ellipse(28, 60.5, pose === 'jump' ? 11 : 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const bobY = pose === 'walk1' ? -2.5 : pose === 'walk2' ? 1 : pose === 'jump' ? -5 : 0;
  ctx.translate(0, bobY);

  // Flowing golden silk scarf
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

  // Boots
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

  // Indigo-cobalt haori cloak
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

  // Inner white collar + gold trim + vermilion obi
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.moveTo(24, 29);
  ctx.lineTo(32, 29);
  ctx.lineTo(28, 36);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.fillRect(26.5, 35, 3.2, 16);
  ctx.fillStyle = '#dc2626';
  drawRoundedRect(ctx, 16.8, 41.5, 22.4, 4.5, 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  drawRoundedRect(ctx, 26, 41, 4.5, 5.5, 1.5);
  ctx.fill();

  // Head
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

  // Hair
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

  // Vermilion adventurer headband + gold crest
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

  // Eyes & smile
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

  // Luminous Calligraphy Brush-Staff (筆杖)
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

  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, -3.5, -15.5, 7, 4.5, 1.5);
  ctx.fill();
  ctx.stroke();

  const tipAura = ctx.createRadialGradient(0, -21, 1, 0, -21, pose === 'cast' ? 16 : 10);
  tipAura.addColorStop(0, 'rgba(224, 242, 254, 0.98)');
  tipAura.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
  tipAura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = tipAura;
  ctx.beginPath();
  ctx.arc(0, -21, pose === 'cast' ? 16 : 10, 0, Math.PI * 2);
  ctx.fill();

  const tipGrad = ctx.createLinearGradient(0, -27, 0, -14);
  tipGrad.addColorStop(0, '#ffffff');
  tipGrad.addColorStop(0.5, '#38bdf8');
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
  ctx.fillStyle = 'rgba(18, 28, 26, 0.28)';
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

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(21, 27, 5.5, 3, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'ink') {
    const aura = ctx.createRadialGradient(32, 34, 10, 32, 34, 28);
    aura.addColorStop(0, 'rgba(99, 102, 241, 0.48)');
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
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.arc(14, 21, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(50, 23, 4.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'lantern') {
    const halo = ctx.createRadialGradient(32, 33, 8, 32, 33, 28);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(32, 33, 28, 0, Math.PI * 2);
    ctx.fill();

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
    // Luminous translucent Memory Ghost (Reference 2 inspired glowing spirit!)
    const aura = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
    aura.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    aura.addColorStop(0.45, 'rgba(125, 211, 252, 0.55)');
    aura.addColorStop(0.8, 'rgba(167, 139, 250, 0.25)');
    aura.addColorStop(1, 'rgba(124, 58, 237, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(32, 32, 31, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createLinearGradient(0, 12, 0, 56);
    grad.addColorStop(0, 'rgba(240, 249, 255, 0.96)');
    grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.88)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0.55)');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(32, 28, 16, Math.PI, 0);
    ctx.lineTo(48, 50);
    ctx.quadraticCurveTo(42, 43, 37, 51);
    ctx.quadraticCurveTo(32, 44, 27, 51);
    ctx.quadraticCurveTo(22, 43, 16, 50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cute raised ghost arms
    ctx.beginPath();
    ctx.ellipse(14, 30, 6, 3.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(50, 30, 6, 3.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive eyes
  if (kind === 'ghost') {
    // Serene closed-happy spirit eyes like Reference 2
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(25, 31, 3, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(39, 31, 3, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(32, 35, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    return;
  }

  const eyeColor = kind === 'ink' ? '#fef08a' : '#172033';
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

  ctx.strokeStyle = kind === 'ink' ? '#fef08a' : '#334155';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(32, 38, 4.2, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

export function generateGameTextures(scene: Phaser.Scene): void {
  // 1. Pastel Peach-Pink Fallback Sky (used if external art fails to load)
  createHiDpiTexture(
    scene,
    'bg-sky-fallback',
    960,
    540,
    (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f4a9a8');
      grad.addColorStop(0.45, '#f9d3be');
      grad.addColorStop(0.8, '#fdebd3');
      grad.addColorStop(1, '#d8e2dc');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    },
    1,
  );

  // 2. Reference 1 Muted Olive-Sepia Giant Background Grove (tileable 960x420)
  // Desaturated warm sepia-olive canopy makes the vivid blooming pink sakura POP!
  createHiDpiTexture(
    scene,
    'bg-giant-trees',
    960,
    420,
    (ctx) => {
      const drawGiantTree = (tx: number, scale: number): void => {
        ctx.save();
        ctx.translate(tx, 420);
        ctx.scale(scale, scale);

        // Tall warm sepia trunk & sweeping limbs (opaque here; TileSprite alpha blends smoothly with zero seams!)
        ctx.fillStyle = '#735b52';
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.quadraticCurveTo(-16, -140, -13, -270);
        ctx.lineTo(-76, -318);
        ctx.lineTo(-66, -330);
        ctx.lineTo(-10, -288);
        ctx.lineTo(14, -288);
        ctx.lineTo(72, -326);
        ctx.lineTo(80, -314);
        ctx.lineTo(16, -268);
        ctx.quadraticCurveTo(20, -140, 28, 0);
        ctx.closePath();
        ctx.fill();

        // Unified opaque painterly foliage (deep base -> mid olive -> warm sunlit crown)
        const baseClusters: [number, number, number][] = [
          [-72, -252, 64],
          [66, -246, 62],
          [0, -272, 74],
          [-24, -318, 76],
          [38, -310, 70],
        ];
        ctx.fillStyle = '#7e7657';
        for (const [px, py, r] of baseClusters) {
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        const midClusters: [number, number, number][] = [
          [-56, -268, 52],
          [50, -266, 50],
          [-18, -326, 64],
          [34, -320, 58],
        ];
        ctx.fillStyle = '#978e6b';
        for (const [px, py, r] of midClusters) {
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        const lightClusters: [number, number, number][] = [
          [-30, -342, 42],
          [36, -336, 38],
        ];
        ctx.fillStyle = '#b0a47e';
        for (const [px, py, r] of lightClusters) {
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      drawGiantTree(190, 0.95);
      drawGiantTree(375, 1.08);
      drawGiantTree(785, 0.88);
    },
    1,
  );

  // 3. Soft Pastel Misty Meadow Mid-Hills (tileable 960x220)
  createHiDpiTexture(
    scene,
    'bg-meadow-mid',
    960,
    220,
    (ctx, w, h) => {
      const hillGrad = ctx.createLinearGradient(0, 75, 0, h);
      hillGrad.addColorStop(0, 'rgba(118, 152, 116, 0.78)');
      hillGrad.addColorStop(1, 'rgba(72, 108, 84, 0.92)');
      ctx.fillStyle = hillGrad;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(0, 132);
      ctx.quadraticCurveTo(180, 82, 390, 134);
      ctx.quadraticCurveTo(610, 174, 805, 112);
      ctx.quadraticCurveTo(900, 96, 960, 132);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Distant warm wooden shrine roof silhouette on hill
      ctx.fillStyle = 'rgba(116, 78, 72, 0.72)';
      ctx.beginPath();
      ctx.moveTo(745, 114);
      ctx.lineTo(785, 95);
      ctx.lineTo(825, 114);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(760, 114, 50, 22);
    },
    1,
  );

  // 4. Diagonal Sunlit God-Rays (Reference 2 inspired, additive blend!)
  createHiDpiTexture(
    scene,
    'fx-godrays',
    960,
    540,
    (ctx) => {
      const rays: [number, number, number][] = [
        [240, 130, 0.16],
        [490, 170, 0.2],
        [750, 145, 0.17],
        [920, 110, 0.14],
      ];
      for (const [topX, width, alpha] of rays) {
        const g = ctx.createLinearGradient(topX, 0, topX - 240, 520);
        g.addColorStop(0, `rgba(255, 248, 220, ${alpha})`);
        g.addColorStop(0.55, `rgba(254, 226, 179, ${alpha * 0.6})`);
        g.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(topX, 0);
        ctx.lineTo(topX + width, 0);
        ctx.lineTo(topX + width - 250, 540);
        ctx.lineTo(topX - 270, 540);
        ctx.closePath();
        ctx.fill();
      }
    },
    1,
  );

  // 5. Foreground Grass & Wildflower Silhouette Layer (Reference 2 2.5D depth, tileable 960x130)
  createHiDpiTexture(
    scene,
    'fg-silhouette-grass',
    960,
    130,
    (ctx, w, h) => {
      ctx.fillStyle = '#0f241c';
      ctx.fillRect(0, h - 18, w, 18);

      // Swaying foreground tall dark grass blades & reeds
      for (let x = 0; x < w; x += 14) {
        const bladeH = 26 + ((x * 37) % 58);
        const lean = ((x * 19) % 24) - 12;
        ctx.fillStyle = x % 28 === 0 ? '#153226' : '#0b1b15';
        ctx.beginPath();
        ctx.moveTo(x - 4, h);
        ctx.quadraticCurveTo(x + lean * 0.5, h - bladeH * 0.55, x + lean, h - bladeH);
        ctx.quadraticCurveTo(x + 3 + lean * 0.4, h - bladeH * 0.45, x + 5, h);
        ctx.closePath();
        ctx.fill();
      }

      // Delicate foreground dark silhouettes of blossoms
      const flowers: [number, number][] = [
        [115, 76],
        [370, 68],
        [635, 74],
        [860, 66],
      ];
      for (const [fx, fy] of flowers) {
        ctx.fillStyle = '#831843';
        ctx.beginPath();
        ctx.ellipse(fx, fy, 7, 10, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.ellipse(fx + 1, fy - 3, 3.5, 4.5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    1,
  );

  // 6. Sculpted Painterly Sakura Tree (Reference 1 vivid asymmetric focal cherry blossom!)
  createHiDpiTexture(scene, 'prop-sakura-tree', 190, 190, (ctx) => {
    // Leaning gnarled dark mahogany-brown trunk
    const trunkGrad = ctx.createLinearGradient(65, 95, 130, 186);
    trunkGrad.addColorStop(0, '#6e3f2d');
    trunkGrad.addColorStop(0.55, '#4c261b');
    trunkGrad.addColorStop(1, '#2f150e');
    ctx.fillStyle = trunkGrad;
    ctx.strokeStyle = '#26100a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(92, 186);
    ctx.quadraticCurveTo(106, 145, 92, 106);
    ctx.lineTo(48, 86);
    ctx.lineTo(54, 78);
    ctx.lineTo(94, 94);
    ctx.lineTo(138, 72);
    ctx.lineTo(145, 80);
    ctx.lineTo(108, 108);
    ctx.quadraticCurveTo(124, 146, 124, 186);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sweeping wind-blown blossom layers (deep magenta shadow -> coral rose -> sakura pink -> luminous sunlit white-pink!)
    const drawLayer = (clusters: [number, number, number, number][], color: string): void => {
      ctx.fillStyle = color;
      for (const [x, y, rx, ry] of clusters) {
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawLayer(
      [
        [44, 88, 28, 20],
        [94, 92, 34, 24],
        [146, 84, 30, 22],
        [124, 108, 18, 14],
      ],
      '#be185d',
    );
    drawLayer(
      [
        [36, 76, 26, 20],
        [74, 72, 32, 24],
        [118, 70, 34, 24],
        [152, 74, 24, 18],
        [92, 50, 34, 24],
      ],
      '#f472b6',
    );
    drawLayer(
      [
        [52, 62, 24, 18],
        [88, 44, 30, 22],
        [124, 58, 24, 18],
        [72, 76, 20, 14],
      ],
      '#fbcfe8',
    );
    drawLayer(
      [
        [82, 34, 22, 14],
        [58, 54, 16, 11],
        [112, 46, 15, 10],
      ],
      '#fff1f2',
    );
  });

  // 7. Rustic Japanese Wooden Hut (Reference 1 life & storytelling!)
  createHiDpiTexture(scene, 'prop-wooden-hut', 150, 140, (ctx) => {
    // Timber wall planks
    const wallGrad = ctx.createLinearGradient(16, 48, 134, 138);
    wallGrad.addColorStop(0, '#8c5642');
    wallGrad.addColorStop(1, '#593327');
    ctx.fillStyle = wallGrad;
    ctx.strokeStyle = '#2d1711';
    ctx.lineWidth = 2;
    ctx.fillRect(18, 52, 112, 86);
    ctx.strokeRect(18, 52, 112, 86);

    // Vertical wood board seams
    ctx.strokeStyle = 'rgba(45, 23, 17, 0.45)';
    ctx.lineWidth = 1.5;
    for (let x = 32; x < 126; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, 54);
      ctx.lineTo(x, 136);
      ctx.stroke();
    }

    // Warm sunlit doorway + shimenawa
    ctx.fillStyle = '#331c14';
    ctx.fillRect(58, 84, 34, 54);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(56, 86);
    ctx.quadraticCurveTo(75, 93, 94, 86);
    ctx.stroke();

    // Weathered slate/timber sloped roof
    const roofGrad = ctx.createLinearGradient(0, 18, 0, 58);
    roofGrad.addColorStop(0, '#7c6f82');
    roofGrad.addColorStop(1, '#43384a');
    ctx.fillStyle = roofGrad;
    ctx.strokeStyle = '#241d29';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, 54);
    ctx.lineTo(74, 16);
    ctx.lineTo(146, 54);
    ctx.lineTo(136, 62);
    ctx.lineTo(14, 62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hanging glowing red lantern under eave
    const lglow = ctx.createRadialGradient(118, 72, 2, 118, 72, 18);
    lglow.addColorStop(0, 'rgba(254, 215, 170, 0.85)');
    lglow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = lglow;
    ctx.beginPath();
    ctx.arc(118, 72, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(118, 72, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(118, 72, 2.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // 8. Ceramic Jars & Wooden Fence with Red Lanterns (Reference 1 village charm!)
  createHiDpiTexture(scene, 'prop-village-fence', 130, 54, (ctx) => {
    // Wooden fence posts & rails
    ctx.fillStyle = '#7c4d35';
    ctx.strokeStyle = '#3d2216';
    ctx.lineWidth = 1.6;
    ctx.fillRect(10, 26, 110, 5);
    ctx.fillRect(10, 38, 110, 5);
    for (let x = 14; x <= 114; x += 25) {
      ctx.fillRect(x, 16, 7, 36);
      ctx.strokeRect(x, 16, 7, 36);
    }
    // Ceramic jars beside fence
    ctx.fillStyle = '#854d27';
    ctx.beginPath();
    ctx.ellipse(26, 44, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(42, 46, 6.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hanging glowing red lantern on right post
    const glow = ctx.createRadialGradient(118, 22, 2, 118, 22, 16);
    glow.addColorStop(0, 'rgba(253, 186, 116, 0.85)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(118, 22, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(118, 22, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // 9. Rustic Shrine Bird-Perch Poles (Reference 1 right side landmark!)
  createHiDpiTexture(scene, 'prop-shrine-poles', 72, 130, (ctx) => {
    ctx.strokeStyle = '#5c3c2e';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 128);
    ctx.quadraticCurveTo(20, 82, 24, 34);
    ctx.moveTo(48, 128);
    ctx.quadraticCurveTo(52, 76, 46, 18);
    ctx.stroke();
    // Wooden carved birds perched on top
    ctx.fillStyle = '#6e4532';
    ctx.beginPath();
    ctx.ellipse(24, 32, 11, 4, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(46, 16, 12, 4.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
  });

  // 10. Stone Lantern
  createHiDpiTexture(scene, 'prop-lantern', 48, 76, (ctx) => {
    const glow = ctx.createRadialGradient(24, 30, 3, 24, 30, 24);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(24, 30, 24, 0, Math.PI * 2);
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

  // 11. Textured Painterly Pixel-Inspired Meadow Ground Tile (128x80, 2x Hi-DPI)
  createHiDpiTexture(scene, 'tile-ground', 128, 80, (ctx, w, h) => {
    // Deep rich earth base (matches Reference 1 crisp earthy edge!)
    const soil = ctx.createLinearGradient(0, 16, 0, h);
    soil.addColorStop(0, '#5a3628');
    soil.addColorStop(0.55, '#3e231a');
    soil.addColorStop(1, '#26140f');
    ctx.fillStyle = soil;
    ctx.fillRect(0, 14, w, h - 14);

    // Rich textured earth pebbles & rock flecks
    const pebbles: [number, number, number, number, string][] = [
      [14, 30, 8, 5, '#7c4d3a'],
      [42, 42, 10, 6, '#693d2d'],
      [76, 32, 7, 4.5, '#8c5a44'],
      [106, 46, 9, 5.5, '#693d2d'],
      [26, 58, 9, 5, '#4d2b20'],
      [64, 62, 11, 5.5, '#7c4d3a'],
      [102, 66, 8, 4.5, '#4d2b20'],
    ];
    for (const [px, py, rx, ry, col] of pebbles) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lush emerald-teal multi-tone grass strip
    const grass = ctx.createLinearGradient(0, 0, 0, 22);
    grass.addColorStop(0, '#6ee787');
    grass.addColorStop(0.5, '#2ea46f');
    grass.addColorStop(1, '#166549');
    ctx.fillStyle = grass;
    ctx.fillRect(0, 2, w, 14);

    // Organic grass overhang tufts & top blades
    for (let x = 0; x < w; x += 8) {
      const tipH = (x % 16 === 0 ? 5 : 3);
      ctx.fillStyle = x % 16 === 0 ? '#a7f3d0' : '#4ade80';
      ctx.beginPath();
      ctx.moveTo(x, 6);
      ctx.lineTo(x + 3, 2 - tipH);
      ctx.lineTo(x + 6, 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#166549';
    for (let x = 0; x < w; x += 16) {
      ctx.beginPath();
      ctx.arc(x + 8, 15, x % 32 === 0 ? 8 : 6, 0, Math.PI);
      ctx.fill();
    }

    // Delicate meadow wildflowers
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(28, 7, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(92, 8, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  // 12. Floating Mossy Timber Platform
  createHiDpiTexture(scene, 'tile-platform', 128, 28, (ctx, w, h) => {
    const wood = ctx.createLinearGradient(0, 8, 0, h);
    wood.addColorStop(0, '#7c4d35');
    wood.addColorStop(1, '#47281a');
    ctx.fillStyle = wood;
    ctx.strokeStyle = '#29150d';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 2, 8, w - 4, h - 10, 7);
    ctx.fill();
    ctx.stroke();

    const grass = ctx.createLinearGradient(0, 1, 0, 14);
    grass.addColorStop(0, '#6ee787');
    grass.addColorStop(1, '#1d8a5a');
    ctx.fillStyle = grass;
    drawRoundedRect(ctx, 1, 1.5, w - 2, 11.5, 5.5);
    ctx.fill();
    ctx.fillStyle = '#bbf7d0';
    drawRoundedRect(ctx, 8, 2.5, w - 16, 3, 1.5);
    ctx.fill();
  });

  // 13. Magic Word Bridge
  createHiDpiTexture(scene, 'tile-bridge', 220, 36, (ctx, w) => {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.48)';
    ctx.fillRect(0, 16, w, 16);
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
  });

  // 14. Torii Gate (Sealed & Open) + Goal Shrine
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
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 50, 36, 20, 23, 3);
    ctx.fill();
    ctx.stroke();

    if (sealed) {
      const barrier = ctx.createLinearGradient(36, 55, 84, 155);
      barrier.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
      barrier.addColorStop(0.5, 'rgba(167, 139, 250, 0.48)');
      barrier.addColorStop(1, 'rgba(244, 114, 182, 0.58)');
      ctx.fillStyle = barrier;
      ctx.fillRect(36, 55, 48, 105);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(38, 57, 44, 101);
      ctx.setLineDash([]);
    }
  };
  createHiDpiTexture(scene, 'prop-torii-sealed', 120, 160, (ctx) => drawTorii(ctx, true));
  createHiDpiTexture(scene, 'prop-torii-open', 120, 160, (ctx) => drawTorii(ctx, false));

  createHiDpiTexture(scene, 'prop-goal-shrine', 140, 180, (ctx) => {
    const glow = ctx.createRadialGradient(70, 96, 12, 70, 96, 70);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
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
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(70, 94, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  // 15. Checkpoint, Bridge Pillar, Bounce Pad, Scroll, Coin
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
    ctx.fillStyle = '#78350f';
    ctx.fillRect(15, 12, 6, 56);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, 21, 14, 14, 18, 3);
    ctx.fill();
    ctx.stroke();
  });
  createHiDpiTexture(scene, 'prop-bridge-pillar', 52, 84, (ctx) => {
    const aura = ctx.createRadialGradient(26, 42, 4, 26, 42, 24);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.7)');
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
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(26, 42, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(26, 42, 5.5, 0, Math.PI * 2);
    ctx.fill();
  });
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
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(16, 18);
    ctx.lineTo(24, 12);
    ctx.lineTo(32, 18);
    ctx.stroke();
  });
  createHiDpiTexture(scene, 'item-scroll', 38, 38, (ctx) => {
    const halo = ctx.createRadialGradient(19, 19, 4, 19, 19, 18);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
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
    ctx.fillStyle = '#dc2626';
    drawRoundedRect(ctx, -14, -10.5, 5, 21, 2);
    ctx.fill();
    ctx.stroke();
    drawRoundedRect(ctx, 9, -10.5, 5, 21, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -9, 6, 18);
    ctx.restore();
  });
  // 光る宝玉: one per stage in the hardest spot (+300, HP +1). Drawn in code, no asset licence needed.
  createHiDpiTexture(scene, 'item-treasure', 48, 48, (ctx) => {
    const halo = ctx.createRadialGradient(24, 24, 4, 24, 24, 23);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.45, 'rgba(165, 243, 252, 0.6)');
    halo.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(24, 24, 23, 0, Math.PI * 2);
    ctx.fill();
    // Faceted gem
    const gem = ctx.createLinearGradient(12, 10, 36, 40);
    gem.addColorStop(0, '#f0abfc');
    gem.addColorStop(0.5, '#a855f7');
    gem.addColorStop(1, '#4c1d95');
    ctx.fillStyle = gem;
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(15, 18);
    ctx.lineTo(21, 11);
    ctx.lineTo(27, 11);
    ctx.lineTo(33, 18);
    ctx.lineTo(24, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15, 18);
    ctx.lineTo(33, 18);
    ctx.moveTo(21, 11);
    ctx.lineTo(19, 18);
    ctx.lineTo(24, 38);
    ctx.lineTo(29, 18);
    ctx.lineTo(27, 11);
    ctx.stroke();
    // Sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(36, 6);
    ctx.lineTo(37.5, 10.5);
    ctx.lineTo(42, 12);
    ctx.lineTo(37.5, 13.5);
    ctx.lineTo(36, 18);
    ctx.lineTo(34.5, 13.5);
    ctx.lineTo(30, 12);
    ctx.lineTo(34.5, 10.5);
    ctx.closePath();
    ctx.fill();
  });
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

  // 16. Player & Monsters
  const poses = ['idle', 'walk1', 'walk2', 'jump', 'cast', 'hurt'] as const;
  for (const pose of poses) {
    createHiDpiTexture(scene, `koto-${pose}`, 56, 64, (ctx) => drawPlayerIllustrated(ctx, pose));
  }
  const monsters = ['slime', 'ink', 'lantern', 'sakura', 'ghost'] as const;
  for (const m of monsters) {
    createHiDpiTexture(scene, `monster-${m}`, 64, 64, (ctx) => drawMonsterIllustrated(ctx, m));
  }

  // 17. Priority 3 Luminous Arcane Target Rings & Additive Bloom VFX (Reference 2 inspired!)
  createHiDpiTexture(scene, 'fx-magic-ring-outer', 136, 136, (ctx) => {
    const cx = 68;
    const cy = 68;
    // Soft luminous cyan outer halo
    const glow = ctx.createRadialGradient(cx, cy, 42, cx, cy, 66);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0)');
    glow.addColorStop(0.55, 'rgba(125, 211, 252, 0.42)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fill();

    // 4 glowing segmented arcs (exact Reference 2 segmented reticle vibe!)
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const start = (i * Math.PI) / 2 + 0.22;
      const end = ((i + 1) * Math.PI) / 2 - 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy, 52, start, end);
      ctx.stroke();
    }

    // 4 cardinal diamond stars
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 4; i += 1) {
      const ang = (i * Math.PI) / 2;
      const sx = cx + Math.cos(ang) * 52;
      const sy = cy + Math.sin(ang) * 52;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.lineTo(sx + 4.5, sy);
      ctx.lineTo(sx, sy + 6);
      ctx.lineTo(sx - 4.5, sy);
      ctx.closePath();
      ctx.fill();
    }
  });

  createHiDpiTexture(scene, 'fx-magic-ring-inner', 96, 96, (ctx) => {
    const cx = 48;
    const cy = 48;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  createHiDpiTexture(scene, 'fx-bloom-burst', 120, 120, (ctx) => {
    const g = ctx.createRadialGradient(60, 60, 4, 60, 60, 58);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.28, 'rgba(186, 230, 253, 0.85)');
    g.addColorStop(0.62, 'rgba(253, 224, 71, 0.45)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(60, 60, 58, 0, Math.PI * 2);
    ctx.fill();
  });

  createHiDpiTexture(scene, 'fx-slash-arc', 110, 110, (ctx) => {
    const g = ctx.createLinearGradient(15, 15, 95, 95);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.35, 'rgba(254, 240, 138, 0.95)');
    g.addColorStop(0.65, 'rgba(56, 189, 248, 0.95)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(55, 55, 40, -Math.PI * 0.72, Math.PI * 0.15);
    ctx.stroke();
  });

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

  createHiDpiTexture(scene, 'fx-magic-orb', 38, 38, (ctx) => {
    const g = ctx.createRadialGradient(19, 19, 2, 19, 19, 18);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, '#bae6fd');
    g.addColorStop(0.7, '#facc15');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(19, 19, 18, 0, Math.PI * 2);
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
    ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.beginPath();
    ctx.arc(8, 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });

  createHiDpiTexture(scene, 'fx-shockwave', 90, 90, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(45, 45, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(45, 45, 27, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Arcade-v2: Radial concentration speedlines for battle intensity (transparent center for readability)
  createHiDpiTexture(scene, 'fx-speedlines', 960, 540, (ctx) => {
    const cx = 480;
    const cy = 330;
    const rays = 54;
    for (let i = 0; i < rays; i += 1) {
      const a = (i / rays) * Math.PI * 2 + (i % 3) * 0.018;
      const innerR = 230 + (i % 4) * 32;
      const outerR = 640;
      const spread = i % 5 === 0 ? 0.016 : 0.009;
      const grad = ctx.createLinearGradient(
        cx + Math.cos(a) * innerR,
        cy + Math.sin(a) * innerR,
        cx + Math.cos(a) * outerR,
        cy + Math.sin(a) * outerR,
      );
      grad.addColorStop(0, 'rgba(56, 232, 255, 0)');
      grad.addColorStop(0.45, i % 2 === 0 ? 'rgba(186, 244, 255, 0.28)' : 'rgba(253, 224, 71, 0.22)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a - spread) * outerR, cy + Math.sin(a - spread) * outerR);
      ctx.lineTo(cx + Math.cos(a + spread) * outerR, cy + Math.sin(a + spread) * outerR);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Arcade-v2: Glowing Battle Aura beneath Koto during encounters & combos
  createHiDpiTexture(scene, 'fx-player-aura', 128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 72, 8, 64, 64, 58);
    g.addColorStop(0, 'rgba(255, 250, 210, 0.82)');
    g.addColorStop(0.42, 'rgba(56, 232, 255, 0.52)');
    g.addColorStop(0.76, 'rgba(245, 198, 84, 0.22)');
    g.addColorStop(1, 'rgba(56, 232, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 58, 0, Math.PI * 2);
    ctx.fill();
  });
}
