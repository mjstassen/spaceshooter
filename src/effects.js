export class EffectsManager {
  constructor() {
    this.particles = [];
    this.hullShards = [];     // Physical ship hull fragments (Step 3 of impact)
    this.reformStreaks = [];  // Converging energy lines (Step 4 of impact)
    this.shockwaves = [];
    this.floatingTexts = [];
    this.shards = [];         // Collectible energy shards dropped by enemies
    this.hazardBeams = [];    // Horizontal sweep lasers (vertical dodge threat!)
  }

  clear() {
    this.particles.length = 0;
    this.hullShards.length = 0;
    this.reformStreaks.length = 0;
    this.shockwaves.length = 0;
    this.floatingTexts.length = 0;
    this.shards.length = 0;
    this.hazardBeams.length = 0;
  }

  spawnParticles(x, y, color, count, speedMin, speedMax, sizeMin = 2, sizeMax = 4.5, lifeMax = 0.65) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 360) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const life = 0.22 + Math.random() * (lifeMax - 0.22);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color
      });
    }
  }

  spawnDirectedParticle(x, y, vx, vy, color, size, life) {
    if (this.particles.length > 360) this.particles.shift();
    this.particles.push({
      x, y, vx, vy, life, maxLife: life, size, color
    });
  }

  spawnHullShatter(x, y, tilt = 0, isFinal = false) {
    // 6 distinct triangular/polygonal fragments of the player's ship that fly off-screen!
    const pieces = [
      { pts: [[0, -22], [7, -4], [-7, -4]], angle: -Math.PI / 2, spd: 290 },        // Nose cone
      { pts: [[-7, -4], [-18, 16], [-6, 11]], angle: 2.55, spd: 320 },              // Left wing
      { pts: [[7, -4], [18, 16], [6, 11]], angle: 0.58, spd: 320 },                 // Right wing
      { pts: [[-6, -4], [6, -4], [4, 10], [-4, 10]], angle: -0.6, spd: 210 },       // Cockpit core
      { pts: [[-6, 10], [0, 17], [-12, 16]], angle: 2.1, spd: 260 },                // Left thruster
      { pts: [[6, 10], [12, 16], [0, 17]], angle: 1.05, spd: 260 }                  // Right thruster
    ];

    const boost = isFinal ? 1.35 : 1.05;
    for (const p of pieces) {
      const a = p.angle + tilt + (Math.random() - 0.5) * 0.45;
      const speed = (p.spd + Math.random() * 110) * boost;
      this.hullShards.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        rot: tilt,
        vrot: (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 7),
        pts: p.pts,
        life: isFinal ? 2.0 : 1.35,
        maxLife: isFinal ? 2.0 : 1.35,
        sparkTimer: 0,
        fillColor: "#082038",
        strokeColor: "#00f3ff"
      });
    }
  }

  spawnBossArmorShatter(x, y, newPhase) {
    // Physical armor plates blasting off the Boss on Phase 2 & Phase 3 transitions!
    const phase2Plates = [
      { pts: [[-98, -8], [-42, -32], [-50, 2], [-86, 14]], ox: -68, oy: -6, a: 2.75, spd: 210 },
      { pts: [[98, -8], [42, -32], [50, 2], [86, 14]], ox: 68, oy: -6, a: 0.38, spd: 210 },
      { pts: [[-42, -32], [0, -38], [-12, -16], [-44, -12]], ox: -22, oy: -24, a: -2.2, spd: 180 },
      { pts: [[42, -32], [0, -38], [12, -16], [44, -12]], ox: 22, oy: -24, a: -0.95, spd: 180 },
      { pts: [[-36, 36], [-8, 42], [-18, 18], [-44, 22]], ox: -26, oy: 28, a: 2.1, spd: 230 },
      { pts: [[36, 36], [8, 42], [18, 18], [44, 22]], ox: 26, oy: 28, a: 1.05, spd: 230 }
    ];

    const phase3Plates = [
      { pts: [[-44, 0], [-28, -32], [-12, -14], [-22, 16]], ox: -28, oy: -6, a: 2.9, spd: 260 },
      { pts: [[44, 0], [28, -32], [12, -14], [22, 16]], ox: 28, oy: -6, a: 0.25, spd: 260 },
      { pts: [[-26, -34], [26, -34], [14, -14], [-14, -14]], ox: 0, oy: -26, a: -1.57, spd: 240 },
      { pts: [[-26, 34], [26, 34], [14, 14], [-14, 14]], ox: 0, oy: 26, a: 1.57, spd: 270 },
      { pts: [[-66, 6], [-38, 26], [-32, 6]], ox: -46, oy: 14, a: 2.35, spd: 240 },
      { pts: [[66, 6], [38, 26], [32, 6]], ox: 46, oy: 14, a: 0.78, spd: 240 }
    ];

    const plates = newPhase === 2 ? phase2Plates : phase3Plates;
    for (const p of plates) {
      const a = p.a + (Math.random() - 0.5) * 0.35;
      const spd = p.spd + Math.random() * 90;
      this.hullShards.push({
        x: x + p.ox * 0.45,
        y: y + p.oy * 0.45,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 35,
        rot: 0,
        vrot: (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 4.5),
        pts: p.pts,
        life: 1.85,
        maxLife: 1.85,
        sparkTimer: 0,
        fillColor: newPhase === 3 ? "#330a24" : "#1d0930",
        strokeColor: newPhase === 3 ? "#ffe600" : "#ff007f"
      });
    }
  }

  spawnReformStreaks(x, y) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const dist = 62 + Math.random() * 44;
      this.reformStreaks.push({
        targetX: x,
        targetY: y,
        startX: x + Math.cos(a) * dist,
        startY: y + Math.sin(a) * dist,
        life: 0.26,
        maxLife: 0.26
      });
    }
  }

  spawnShockwave(x, y, color, maxRadius, duration = 0.34) {
    this.shockwaves.push({
      x,
      y,
      radius: 8,
      maxRadius,
      color,
      life: duration,
      maxLife: duration
    });
  }

  spawnFloatingText(x, y, text, color = "#ffffff", scale = 1) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      scale,
      life: 0.9,
      maxLife: 0.9
    });
  }

  spawnDataShards(x, y, count = 2, value = 40) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 75;
      this.shards.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 18,
        value,
        life: 3.1,
        maxLife: 3.1,
        radius: 7,
        age: Math.random() * 6
      });
    }
  }

  spawnHorizontalLaser(y, width, warningDuration = 0.95, activeDuration = 0.52, color = "#ff2a55", halfHeight = 14) {
    this.hazardBeams.push({
      y,
      width,
      warningDuration,
      activeDuration,
      timer: 0,
      color,
      halfHeight,
      firedSfx: false
    });
  }

  update(dt, width, height, player, onShardCollect, onBeamFire, onBeamHitPlayer) {
    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const drag = Math.exp(-2.8 * dt);
      pt.vx *= drag;
      pt.vy *= drag;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Physical hull shards flying off-screen
    for (let i = this.hullShards.length - 1; i >= 0; i--) {
      const h = this.hullShards[i];
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.rot += h.vrot * dt;
      h.life -= dt;
      h.sparkTimer -= dt;
      if (h.sparkTimer <= 0 && h.life > 0.25) {
        h.sparkTimer = 0.045;
        this.spawnDirectedParticle(
          h.x, h.y,
          (Math.random() - 0.5) * 40,
          (Math.random() - 0.5) * 40,
          Math.random() < 0.5 ? "#00f3ff" : "#ff6b35",
          2.2,
          0.22
        );
      }
      if (h.life <= 0 || h.x < -80 || h.x > width + 80 || h.y < -80 || h.y > height + 80) {
        this.hullShards.splice(i, 1);
      }
    }

    // Reform streaks
    for (let i = this.reformStreaks.length - 1; i >= 0; i--) {
      const rs = this.reformStreaks[i];
      rs.life -= dt;
      if (rs.life <= 0) this.reformStreaks.splice(i, 1);
    }

    // Shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = 8 + (sw.maxRadius - 8) * (1 - Math.pow(1 - progress, 3));
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }

    // Floating texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 48 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Collectible Energy Shards: consistent with the core tradeoff!
    // Not firing (Space released) = Mobility & Collect mode (strong magnet pull);
    // Firing (Space held) = Combat mode (must fly directly onto shards).
    const canCollect = player && player.canBeControlled();
    const magnetActive = Boolean(canCollect && !player.firing);
    const magnetRange = magnetActive ? 190 : 0;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.age += dt;
      s.life -= dt;
      if (s.life <= 0 || s.y > height + 30) {
        this.shards.splice(i, 1);
        continue;
      }

      // Gentle drift downward
      const drag = Math.exp(-3.2 * dt);
      s.vx *= drag;
      s.vy = s.vy * drag + 42 * (1 - drag);

      if (canCollect) {
        const dx = player.x - s.x;
        const dy = player.y - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist < player.radius + s.radius + 8) {
          this.shards.splice(i, 1);
          if (onShardCollect) onShardCollect(s);
          continue;
        }
        if (magnetActive && dist < magnetRange && dist > 1) {
          const pull = 720 * (1 - dist / magnetRange);
          s.vx += (dx / dist) * pull * dt * 6;
          s.vy += (dy / dist) * pull * dt * 6;
        }
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.x = Math.max(12, Math.min(width - 12, s.x));
    }

    // Horizontal Sweep Hazard Beams
    for (let i = this.hazardBeams.length - 1; i >= 0; i--) {
      const b = this.hazardBeams[i];
      b.timer += dt;
      const total = b.warningDuration + b.activeDuration;
      if (b.timer >= total) {
        this.hazardBeams.splice(i, 1);
        continue;
      }
      if (b.timer >= b.warningDuration) {
        if (!b.firedSfx) {
          b.firedSfx = true;
          if (onBeamFire) onBeamFire(b);
        }
        // Check hit with player
        if (player && player.isVulnerableToHit()) {
          const hitDist = Math.abs(player.y - b.y);
          if (hitDist < b.halfHeight + player.getHitboxRadius() * 0.85) {
            if (onBeamHitPlayer) onBeamHitPlayer(b);
          }
        }
      }
    }
  }

  drawHazardBeams(ctx, width) {
    for (let i = 0; i < this.hazardBeams.length; i++) {
      const b = this.hazardBeams[i];
      ctx.save();
      if (b.timer < b.warningDuration) {
        // Telegraph warning line (flashes faster as it nears firing)
        const progress = b.timer / b.warningDuration;
        const blink = 0.45 + 0.55 * Math.abs(Math.sin(b.timer * (8 + progress * 22)));
        ctx.fillStyle = `rgba(255, 42, 85, ${(0.08 + progress * 0.14) * blink})`;
        ctx.fillRect(0, b.y - b.halfHeight, width, b.halfHeight * 2);

        ctx.strokeStyle = b.color;
        ctx.globalAlpha = blink;
        ctx.lineWidth = 1.5 + progress * 1.5;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(0, b.y);
        ctx.lineTo(width, b.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Edge warning triangles
        ctx.fillStyle = "#ffe600";
        ctx.font = "900 11px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("⚠ SWEEP", 12, b.y - b.halfHeight - 9);
        ctx.textAlign = "right";
        ctx.fillText("SWEEP ⚠", width - 12, b.y - b.halfHeight - 9);
      } else {
        // Active full-width laser beam!
        const activeT = (b.timer - b.warningDuration) / b.activeDuration;
        const envelope = activeT < 0.15 ? activeT / 0.15 : activeT > 0.72 ? (1 - activeT) / 0.28 : 1;
        const h = b.halfHeight * (0.65 + envelope * 0.55);

        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.35 * envelope;
        ctx.fillRect(0, b.y - h * 1.6, width, h * 3.2);

        ctx.globalAlpha = 0.82 * envelope;
        ctx.fillRect(0, b.y - h, width, h * 2);

        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.95 * envelope;
        ctx.fillRect(0, b.y - h * 0.42, width, h * 0.84);
      }
      ctx.restore();
    }
  }

  drawShards(ctx, player = null) {
    const magnetActive = Boolean(player && player.canBeControlled() && !player.firing);
    const magnetRange = 190;

    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      // Blink rapidly in final 0.8s so player feels urgency to swoop in
      if (s.life < 0.8 && Math.floor(s.life * 20) % 2 === 0) continue;

      // Draw subtle emerald magnet tether line ONLY in non-firing Mobility/Collect mode!
      if (magnetActive) {
        const dist = Math.hypot(player.x - s.x, player.y - s.y);
        if (dist < magnetRange) {
          const pullAlpha = (1 - dist / magnetRange) * 0.45;
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.strokeStyle = `rgba(0, 255, 157, ${pullAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(player.x, player.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      // Friendly EMERALD-GREEN 4-point energy star + pickup ring (100% distinct from crimson enemy bullets!)
      const pulse = 1 + Math.sin(s.age * 8) * 0.14;
      const r = s.radius * 1.15;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(pulse, pulse);

      // Soft emerald outer pickup halo + thin circle ring
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "rgba(0, 255, 157, 0.24)";
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(0, 255, 157, 0.72)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating 4-point energy star / "+" crystal
      ctx.rotate(s.age * 2.2);
      ctx.fillStyle = "#00ff9d";
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const rad = k % 2 === 0 ? r : r * 0.36;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Crisp bright mint core
      ctx.fillStyle = "#eafff5";
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawEffects(ctx) {
    // Shockwaves
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3 * alpha + 0.8;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Fast additive particles (no expensive shadowBlur inside the loop!)
    if (this.particles.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const alpha = Math.max(0, pt.life / pt.maxLife);
        // Soft outer halo
        ctx.globalAlpha = alpha * 0.34;
        ctx.fillStyle = pt.color;
        const haloSize = pt.size * 2.2;
        ctx.fillRect(pt.x - haloSize * 0.5, pt.y - haloSize * 0.5, haloSize, haloSize);
        // Bright core
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      ctx.restore();
    }

    // Physical shattered ship hull pieces (flying off screen!)
    for (let i = 0; i < this.hullShards.length; i++) {
      const h = this.hullShards[i];
      const alpha = Math.max(0, Math.min(1, h.life / (h.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rot);
      ctx.fillStyle = h.fillColor || "#082038";
      ctx.strokeStyle = h.strokeColor || "#00f3ff";
      ctx.lineWidth = 2;
      ctx.shadowColor = h.strokeColor || "#00f3ff";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      h.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Converging energy streaks when ship reforms
    if (this.reformStreaks.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 2;
      for (let i = 0; i < this.reformStreaks.length; i++) {
        const rs = this.reformStreaks[i];
        const p = 1 - rs.life / rs.maxLife; // 0 -> 1
        const curX = rs.startX + (rs.targetX - rs.startX) * p;
        const curY = rs.startY + (rs.targetY - rs.startY) * p;
        const tailP = Math.max(0, p - 0.35);
        const tailX = rs.startX + (rs.targetX - rs.startX) * tailP;
        const tailY = rs.startY + (rs.targetY - rs.startY) * tailP;
        ctx.globalAlpha = Math.sin(p * Math.PI);
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(curX, curY);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Floating texts
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(15 * ft.scale)}px 'Segoe UI', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
