/* Subtle Miami Synthwave / GTA 6 Purple Neon Canvas Animation */
(function () {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0;
  let h = 0;
  let dpr = 1;
  let offset = 0;
  let wavePhase = 0;
  let rafId = null;

  const PARTICLE_COUNT = 42;
  let particles = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initParticles();
  }

  function initParticles() {
    const palette = ['#b026ff', '#ff2a85', '#00f0ff', '#ff8c42'];
    particles = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1 + Math.random() * 2.2,
      vy: -(0.12 + Math.random() * 0.28),
      vx: (Math.random() - 0.5) * 0.16,
      alpha: 0.2 + Math.random() * 0.5,
      color: palette[Math.floor(Math.random() * palette.length)],
      pulse: Math.random() * Math.PI * 2,
    }));
  }

  function drawSunsetHorizon(horizonY) {
    // Soft glowing horizon bloom
    const grad = ctx.createRadialGradient(w * 0.5, horizonY, 10, w * 0.5, horizonY, Math.max(w, h) * 0.45);
    grad.addColorStop(0, 'rgba(255, 42, 133, 0.24)');
    grad.addColorStop(0.35, 'rgba(176, 38, 255, 0.16)');
    grad.addColorStop(1, 'rgba(11, 2, 26, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, horizonY - h * 0.4, w, h * 0.7);

    // Subtle synthwave luminous waves near horizon
    for (let layer = 0; layer < 2; layer++) {
      ctx.beginPath();
      const base = horizonY + layer * 16;
      ctx.moveTo(0, base);
      for (let x = 0; x <= w; x += 28) {
        const y = base + Math.sin(x * 0.0045 + wavePhase + layer * 1.4) * (12 + layer * 6);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = layer === 0 ? 'rgba(0, 240, 255, 0.12)' : 'rgba(255, 42, 133, 0.14)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  function drawPerspectiveGrid(horizonY) {
    const gridHeight = h - horizonY;
    const vanishX = w * 0.5;

    ctx.save();
    // Fade mask towards horizon
    const topFade = ctx.createLinearGradient(0, horizonY, 0, h);
    topFade.addColorStop(0, 'rgba(11, 2, 26, 0)');
    topFade.addColorStop(0.25, 'rgba(176, 38, 255, 0.18)');
    topFade.addColorStop(1, 'rgba(255, 42, 133, 0.28)');

    // Vertical converging lines
    const vCount = 18;
    ctx.lineWidth = 1;
    for (let i = -vCount; i <= vCount; i++) {
      const bottomX = vanishX + (i / vCount) * w * 1.65;
      ctx.beginPath();
      ctx.moveTo(vanishX, horizonY);
      ctx.lineTo(bottomX, h);
      ctx.strokeStyle = topFade;
      ctx.stroke();
    }

    // Horizontal scrolling lines (perspective spacing)
    const rows = 14;
    for (let i = 0; i < rows; i++) {
      const t = ((i + offset) / rows);
      const y = horizonY + Math.pow(t, 2.35) * gridHeight;
      const alpha = 0.04 + t * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.strokeStyle = i % 2 === 0
        ? `rgba(176, 38, 255, ${alpha})`
        : `rgba(255, 42, 133, ${alpha * 0.78})`;
      ctx.lineWidth = 0.8 + t * 0.7;
      ctx.stroke();
    }

    // Glowing horizon line
    const lineGrad = ctx.createLinearGradient(0, 0, w, 0);
    lineGrad.addColorStop(0, 'rgba(176, 38, 255, 0)');
    lineGrad.addColorStop(0.3, 'rgba(176, 38, 255, 0.35)');
    lineGrad.addColorStop(0.5, 'rgba(255, 42, 133, 0.55)');
    lineGrad.addColorStop(0.7, 'rgba(0, 240, 255, 0.3)');
    lineGrad.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      if (!prefersReduced) {
        p.x += p.vx;
        p.y += p.vy;
        p.pulse += 0.02;
        if (p.y < -12) {
          p.y = h + 12;
          p.x = Math.random() * w;
        }
        if (p.x < -12) p.x = w + 12;
        if (p.x > w + 12) p.x = -12;
      }

      const glowAlpha = p.alpha * (0.65 + 0.35 * Math.sin(p.pulse));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = glowAlpha;
      ctx.shadowBlur = 12;
      ctx.shadowColor = p.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  function render() {
    ctx.clearRect(0, 0, w, h);

    // Base subtle vertical night gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, 'rgba(11, 2, 26, 0.45)');
    sky.addColorStop(0.58, 'rgba(26, 6, 51, 0.35)');
    sky.addColorStop(1, 'rgba(11, 2, 26, 0.85)');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const horizonY = h * 0.62;
    drawSunsetHorizon(horizonY);
    drawPerspectiveGrid(horizonY);
    drawParticles();

    if (!prefersReduced) {
      offset = (offset + 0.0085) % 1;
      wavePhase += 0.012;
      rafId = requestAnimationFrame(render);
    }
  }

  resize();
  render();
  window.addEventListener('resize', () => {
    resize();
    if (prefersReduced) render();
  });

  window.addEventListener('visibilitychange', () => {
    if (prefersReduced) return;
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!document.hidden && !rafId) {
      rafId = requestAnimationFrame(render);
    }
  });
})();
