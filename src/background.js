export class SpaceBackground {
  constructor() {
    this.stars = [];
    this.asteroids = [];
    this.time = 0;
    this.progress = 0; // Smoothly interpolated 0..3 across Sectors 1..4
    this.targetProgress = 0;
  }

  init(width, height) {
    this.stars.length = 0;
    const count = Math.max(75, Math.floor((width * height) / 6800));
    for (let i = 0; i < count; i++) {
      const layer = Math.random() < 0.58 ? 0 : Math.random() < 0.84 ? 1 : 2;
      this.stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: layer === 0 ? 0.9 : layer === 1 ? 1.25 : 1.55,
        speed: layer === 0 ? 20 : layer === 1 ? 52 : 108,
        alpha: layer === 0 ? 0.24 : layer === 1 ? 0.42 : 0.62,
        tint: layer === 0 ? "#8ea0bf" : layer === 1 ? "#b6c5df" : "#dce6f7"
      });
    }

    this.asteroids.length = 0;
    for (let i = 0; i < 8; i++) {
      this.asteroids.push(this._makeAsteroid(width, Math.random() * height));
    }
  }

  _makeAsteroid(width, y) {
    const verts = [];
    const n = 7;
    const r = 10 + Math.random() * 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = r * (0.68 + Math.random() * 0.45);
      verts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
    }
    return {
      x: Math.random() * width,
      y,
      r,
      verts,
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.6,
      speed: 24 + Math.random() * 28
    };
  }

  setSectorTarget(sectorIndex0To3) {
    this.targetProgress = Math.max(0, Math.min(3, sectorIndex0To3));
  }

  update(dt, width, height, speedMult = 1, boostActive = false) {
    this.time += dt;
    this.progress += (this.targetProgress - this.progress) * Math.min(1, dt * 0.55);

    const effectiveSpeed = speedMult * (boostActive ? 1.45 : 1);

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      s.y += s.speed * effectiveSpeed * dt;
      if (s.y > height + 6) {
        s.y = -6;
        s.x = Math.random() * width;
      }
    }

    // Background drifting debris silhouettes (visible mostly in Sector 1-2)
    for (let i = 0; i < this.asteroids.length; i++) {
      const a = this.asteroids[i];
      a.y += a.speed * effectiveSpeed * dt;
      a.rot += a.rotSpd * dt;
      if (a.y > height + 40) {
        Object.assign(a, this._makeAsteroid(width, -40));
      }
    }
  }

  draw(ctx, width, height, sector, boostActive = false) {
    // Oversize fill by 24px margin so screen shake never exposes black border slivers
    const pad = 24;
    const grad = ctx.createLinearGradient(0, -pad, 0, height + pad);
    grad.addColorStop(0, sector.bgTop);
    grad.addColorStop(0.62, sector.bgMid);
    grad.addColorStop(1, sector.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(-pad, -pad, width + pad * 2, height + pad * 2);

    // Subtle deep-space nebula bloom
    const nebX = width * 0.52;
    const nebY = height * 0.24;
    const neb = ctx.createRadialGradient(nebX, nebY, 10, nebX, nebY, width * 0.65);
    neb.addColorStop(0, this.progress > 2 ? "rgba(255, 0, 127, 0.14)" : "rgba(157, 78, 221, 0.11)");
    neb.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = neb;
    ctx.fillRect(-pad, -pad, width + pad * 2, height + pad * 2);

    // Parallax stars (stretch into speed streaks during Focus Boost!)
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.tint;
      const streak = boostActive ? s.speed * 0.085 : 0;
      ctx.fillRect(s.x, s.y - streak, s.size, s.size + streak);
    }
    ctx.globalAlpha = 1;

    // Approaching Alien Homeworld (evolves smoothly from distant star -> massive ringed core)
    this._drawApproachingHomeworld(ctx, width, height);

    // Very faint deep-space asteroid silhouettes in Sectors 1 & 2
    const astAlpha = Math.max(0, 0.07 - Math.max(0, this.progress - 1.5) * 0.05);
    if (astAlpha > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(143, 163, 200, ${astAlpha.toFixed(3)})`;
      ctx.fillStyle = `rgba(12, 16, 36, ${(astAlpha * 1.6).toFixed(3)})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < this.asteroids.length; i++) {
        const a = this.asteroids[i];
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.rot);
        ctx.beginPath();
        for (let j = 0; j < a.verts.length; j++) {
          const v = a.verts[j];
          if (j === 0) ctx.moveTo(v.x, v.y);
          else ctx.lineTo(v.x, v.y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  _drawApproachingHomeworld(ctx, width, height) {
    // progress: 0 (Sector 1 tiny dot) -> 1 (Sector 2 emerging) -> 2 (Sector 3 ringed) -> 3 (Sector 4 huge)
    const p = this.progress;
    const cx = width * (0.76 - p * 0.085);
    const cy = height * (0.16 + p * 0.045);
    const radius = 14 + Math.pow(p / 3, 1.55) * Math.min(width, height) * 0.31;

    ctx.save();

    // Outer atmosphere halo
    const halo = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 1.9);
    halo.addColorStop(0, p > 2.2 ? "rgba(255, 0, 127, 0.28)" : "rgba(157, 78, 221, 0.2)");
    halo.addColorStop(0.5, "rgba(0, 243, 255, 0.07)");
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Back half of orbital ring (visible from progress > 1.0)
    if (p > 0.9) {
      const ringAlpha = Math.min(0.55, (p - 0.9) * 0.35);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.26);
      ctx.scale(1, 0.3);
      ctx.strokeStyle = `rgba(0, 243, 255, ${ringAlpha.toFixed(3)})`;
      ctx.lineWidth = 2.5 + p * 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.55, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Planet body
    const bodyGrad = ctx.createRadialGradient(
      cx - radius * 0.35, cy - radius * 0.35, radius * 0.1,
      cx, cy, radius
    );
    bodyGrad.addColorStop(0, p > 2 ? "#4a1752" : "#24194a");
    bodyGrad.addColorStop(0.58, "#100b26");
    bodyGrad.addColorStop(1, "#05040f");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // Rim lighting
    ctx.strokeStyle = p > 2 ? "rgba(255, 42, 133, 0.55)" : "rgba(0, 243, 255, 0.34)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing planetary tech-veins / city lights in Sectors 3 & 4
    if (p > 1.5) {
      const cityAlpha = Math.min(0.6, (p - 1.5) * 0.42);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2);
      ctx.clip();

      ctx.strokeStyle = `rgba(255, 183, 3, ${(cityAlpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1;
      for (let i = -2; i <= 2; i++) {
        const yOff = i * radius * 0.32;
        ctx.beginPath();
        ctx.ellipse(cx, cy + yOff, radius * 0.95, radius * 0.16, -0.2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Pulsing core beacon on homeworld in Sector 4
      if (p > 2.3) {
        const pulse = 0.55 + Math.sin(this.time * 4) * 0.35;
        ctx.fillStyle = `rgba(255, 0, 127, ${(cityAlpha * pulse).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx - radius * 0.15, cy + radius * 0.1, radius * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Front half of orbital ring
    if (p > 0.9) {
      const ringAlpha = Math.min(0.7, (p - 0.9) * 0.42);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.26);
      ctx.scale(1, 0.3);
      ctx.strokeStyle = `rgba(255, 0, 127, ${(ringAlpha * 0.7).toFixed(3)})`;
      ctx.lineWidth = 2 + p * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.55, 0, Math.PI);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
