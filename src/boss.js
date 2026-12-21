export class HomeworldBoss {
  constructor(width, waveNum = 7) {
    const overdriveScale = waveNum > 7 ? 1 + (waveNum - 7) * 0.25 : 1;
    this.name = waveNum > 7 ? `AETHERION CORE MK-${Math.floor((waveNum - 4) / 3)}` : "AETHERION CORE";
    this.x = width * 0.5;
    this.y = -115;
    this.targetY = 158;
    this.radius = 44;

    this.maxHp = Math.round(105 * overdriveScale);
    this.hp = this.maxHp;
    this.phase = 1; // 1, 2, 3
    this.state = "entering"; // entering -> fighting -> dying -> dead

    this.age = 0;
    this.patrolPhase = 0;
    this.hitFlash = 0;
    this.spiralAngle = 0;
    this.fanTimer = 1.4;
    this.sweepTimer = 3.8;
    this.spiralTimer = 0.32;
    this.reflectState = "idle"; // idle -> charging -> active
    this.reflectTimer = 2.6;
    this.reflectFlash = 0;
    this.dyingTimer = 0;
    this.dyingBlastTimer = 0;

    // Two destructible wing turrets!
    const turretHp = Math.round(22 * overdriveScale);
    this.turrets = [
      { id: "left", ox: -78, oy: 12, radius: 19, hp: turretHp, maxHp: turretHp, alive: true, hitFlash: 0, shootTimer: 1.4 },
      { id: "right", ox: 78, oy: 12, radius: 19, hp: turretHp, maxHp: turretHp, alive: true, hitFlash: 0, shootTimer: 1.9 }
    ];
  }

  getPhaseLabel() {
    return this.phase === 1 ? "FASE I" : this.phase === 2 ? "FASE II" : "FASE III • CRITICAL";
  }

  getHpRatio() {
    return Math.max(0, Math.min(1, this.hp / this.maxHp));
  }

  getActiveTurrets() {
    return this.turrets.filter((t) => t.alive);
  }

  update(dt, width, height, player, enemyBullets, effects, audio, callbacks) {
    this.age += dt;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.reflectFlash > 0) this.reflectFlash = Math.max(0, this.reflectFlash - dt);
    for (const t of this.turrets) {
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
      if (t.muzzleFlash > 0) t.muzzleFlash = Math.max(0, t.muzzleFlash - dt);
    }

    if (this.state === "entering") {
      this.y += (this.targetY - this.y) * Math.min(1, dt * 2.6);
      if (Math.abs(this.targetY - this.y) < 3) {
        this.y = this.targetY;
        this.state = "fighting";
      }
      return;
    }

    if (this.state === "dying") {
      this.dyingTimer -= dt;
      this.dyingBlastTimer -= dt;
      if (this.dyingBlastTimer <= 0) {
        this.dyingBlastTimer = 0.16;
        const bx = this.x + (Math.random() - 0.5) * 140;
        const by = this.y + (Math.random() - 0.5) * 70;
        effects.spawnParticles(bx, by, Math.random() < 0.5 ? "#ff007f" : "#ffe600", 24, 60, 300, 2.2, 5.2);
        effects.spawnShockwave(bx, by, "#ff007f", 90);
        audio.playExplosion(true);
        if (callbacks.addShake) callbacks.addShake(9, 0.18);
      }
      if (this.dyingTimer <= 0) {
        this.state = "dead";
        // Final massive detonation
        effects.spawnParticles(this.x, this.y, "#ffffff", 48, 80, 420, 2.5, 6);
        effects.spawnParticles(this.x, this.y, "#00f3ff", 44, 90, 380, 2.5, 5.5);
        effects.spawnParticles(this.x, this.y, "#ff007f", 44, 70, 350, 2.5, 5.5);
        effects.spawnShockwave(this.x, this.y, "#ffffff", 240, 0.55);
        effects.spawnShockwave(this.x, this.y, "#00f3ff", 170, 0.45);
        audio.playVictoryFanfare();
        if (callbacks.addShake) callbacks.addShake(18, 0.55);
        if (callbacks.onDefeated) callbacks.onDefeated();
      }
      return;
    }

    if (this.state !== "fighting") return;

    // Smooth figure-8 / horizontal hover patrol that noticeably accelerates per phase!
    const patrolAmp = Math.min(width * 0.29, 225);
    const freq = this.phase === 3 ? 1.35 : this.phase === 2 ? 0.94 : 0.55;
    const bobAmp = this.phase === 3 ? 22 : this.phase === 2 ? 16 : 10;
    this.patrolPhase += dt * freq;
    this.x = width * 0.5 + Math.sin(this.patrolPhase) * patrolAmp;
    this.y = this.targetY + Math.sin(this.patrolPhase * 2) * bobAmp;

    // Phase transitions
    const ratio = this.hp / this.maxHp;
    const newPhase = ratio <= 0.34 ? 3 : ratio <= 0.67 ? 2 : 1;
    if (newPhase > this.phase) {
      this.phase = newPhase;
      // Trigger emergency Reflector shield shortly after armor layer breaks!
      this.reflectState = "idle";
      this.reflectTimer = 0.65;
      effects.spawnBossArmorShatter(this.x, this.y, newPhase);
      effects.spawnShockwave(this.x, this.y, "#ffe600", 165);
      effects.spawnParticles(this.x, this.y, "#ff007f", 30, 80, 340, 2.2, 5.2);
      effects.spawnParticles(this.x, this.y, "#ffe600", 28, 70, 310, 2, 4.8);
      effects.spawnFloatingText(
        this.x,
        this.y + 42,
        newPhase === 2 ? "FASE II • PANTSERLAAG WEG!" : "FASE III • KERN BLOOTGELEGD!",
        "#ffe600",
        1.3
      );
      audio.playExplosion(true);
      audio.playBossWarning();
      if (callbacks.addShake) callbacks.addShake(14, 0.42);
      if (callbacks.onPhaseShift) callbacks.onPhaseShift(this.x, this.y + 24, this.phase);
      if (callbacks.onSpawnMinions) callbacks.onSpawnMinions(this.x, this.y, this.phase);
      // Clear close enemy bullets for a fair phase shift
      enemyBullets.length = 0;
    }

    // Ongoing battle-damage sparks from exposed hull in Phase 2 & Phase 3!
    if (this.phase >= 2 && Math.random() < dt * (this.phase === 3 ? 16 : 7)) {
      const sx = this.x + (Math.random() - 0.5) * (this.phase === 3 ? 64 : 115);
      const sy = this.y + (Math.random() - 0.5) * 38;
      effects.spawnDirectedParticle(
        sx,
        sy,
        (Math.random() - 0.5) * 90,
        40 + Math.random() * 85,
        Math.random() < 0.5 ? "#ffe600" : "#ff2a55",
        2.3,
        0.3
      );
    }

    const aliveTurrets = this.getActiveTurrets().length;
    const destroyedTurrets = this.turrets.length - aliveTurrets; // 0, 1, or 2

    // Wing Turrets firing aimed twin bursts (and emitting damage sparks once destroyed)
    for (const t of this.turrets) {
      const tx = this.x + t.ox;
      const ty = this.y + t.oy;
      if (!t.alive) {
        if (Math.random() < dt * 4.5) {
          effects.spawnDirectedParticle(
            tx + (Math.random() - 0.5) * 8,
            ty + (Math.random() - 0.5) * 8,
            (Math.random() - 0.5) * 60,
            25 + Math.random() * 55,
            Math.random() < 0.5 ? "#ffb703" : "#ff4d6d",
            2.1,
            0.26
          );
        }
        continue;
      }
      t.shootTimer -= dt;
      if (t.shootTimer <= 0) {
        const angle = Math.atan2(player.y - ty, player.x - tx);
        const spd = 205 + this.phase * 18;
        for (const off of [-0.14, 0.14]) {
          enemyBullets.push({
            x: tx,
            y: ty + 10,
            vx: Math.cos(angle + off) * spd,
            vy: Math.sin(angle + off) * spd,
            radius: 5.5,
            color: "#ff5400"
          });
        }
        t.muzzleFlash = 0.18;
        effects.spawnParticles(tx, ty + 10, "#ff6d00", 7, 40, 120, 1.8, 3.2, 0.22);
        audio.playEnemyLaser();
        t.shootTimer = this.phase === 3 ? 1.75 : 2.15;
      }
    }

    // Central core radial fan: escalates in Phase 2 & 3 instead of getting permanently nerfed!
    const phase1TurretNerf = this.phase === 1 ? destroyedTurrets : 0;
    this.fanTimer -= dt;
    if (this.fanTimer <= 0) {
      const baseCount = this.phase === 1 ? 5 : this.phase === 2 ? 6 : 7;
      const count = Math.max(3, baseCount - phase1TurretNerf);
      const spread = Math.PI * (this.phase === 3 ? 0.74 : 0.66);
      const startA = Math.PI / 2 - spread / 2;
      const spd = 175 + this.phase * 18;
      for (let i = 0; i < count; i++) {
        const a = startA + (i / (count - 1)) * spread;
        enemyBullets.push({
          x: this.x,
          y: this.y + 24,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: 5.5,
          color: "#ff007f"
        });
      }
      audio.playEnemyLaser();
      const baseInterval = this.phase === 1 ? 1.75 : this.phase === 2 ? 1.55 : 1.45;
      this.fanTimer = baseInterval + phase1TurretNerf * 0.35;
    }

    // Phase 2 & 3: Horizontal Sweep Lasers
    if (this.phase >= 2) {
      this.sweepTimer -= dt;
      if (this.sweepTimer <= 0) {
        const laneY = Math.max(height * 0.36, Math.min(height - 54, player.y + (Math.random() - 0.5) * 70));
        effects.spawnHorizontalLaser(laneY, width, 1.65, 0.48, "#ff007f", 14);
        if (this.phase === 3) {
          // Second offset sweep lane in Phase 3 with generous 1.75s warning!
          const otherY = laneY > height * 0.62 ? laneY - 140 : laneY + 140;
          if (otherY > height * 0.28 && otherY < height - 42) {
            effects.spawnHorizontalLaser(otherY, width, 1.75, 0.48, "#ff2a55", 13);
          }
        }
        audio.playLaserWarning();
        this.sweepTimer = this.phase === 3 ? 3.9 : 4.5;
      }
    }

    // Phase 2 & 3: Periodic Reflector Mirror Shield (rewards releasing Space to stop firing!)
    if (this.phase >= 2) {
      this.reflectTimer -= dt;
      if (this.reflectState === "idle" && this.reflectTimer <= 0) {
        this.reflectState = "charging";
        this.reflectTimer = 1.35;
        effects.spawnFloatingText(this.x, this.y + this.radius + 32, "REFLECTOR!", "#80f9ff", 1.15);
        audio.playReflect();
      } else if (this.reflectState === "charging" && this.reflectTimer <= 0) {
        this.reflectState = "active";
        this.reflectTimer = 10.0;
        effects.spawnShockwave(this.x, this.y + 18, "#80f9ff", 82, 0.28);
      } else if (this.reflectState === "active" && this.reflectTimer <= 0) {
        this.reflectState = "idle";
        this.reflectTimer = this.phase === 3 ? 8.5 : 9.5;
      }
    }

    // Phase 3: Crisp rotating spiral that stays exciting even with turrets down!
    if (this.phase === 3) {
      this.spiralTimer -= dt;
      if (this.spiralTimer <= 0) {
        this.spiralAngle += 0.42;
        const spd = 185;
        for (let k = 0; k < 2; k++) {
          const a = this.spiralAngle + k * Math.PI;
          enemyBullets.push({
            x: this.x,
            y: this.y + 10,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 5.0,
            color: "#ff006e"
          });
        }
        this.spiralTimer = 0.28;
      }
    }
  }

  /**
   * Check a player bullet against turrets and central core.
   * Returns { hit: boolean, turretDestroyed?: object, bossKilled?: boolean }
   */
  handleBulletHit(bullet, effects, audio) {
    if (this.state !== "fighting") return { hit: false };

    // 1. Check active wing turrets first
    for (const t of this.turrets) {
      if (!t.alive) continue;
      const tx = this.x + t.ox;
      const ty = this.y + t.oy;
      if (Math.hypot(bullet.x - tx, bullet.y - ty) < t.radius + 7) {
        t.hp -= bullet.dmg;
        t.hitFlash = 0.08;
        effects.spawnParticles(bullet.x, bullet.y, "#ffb703", 5, 45, 140, 1.5, 3);
        if (t.hp <= 0) {
          t.alive = false;
          const remaining = this.getActiveTurrets().length;
          effects.spawnParticles(tx, ty, "#ff9f1c", 34, 70, 290, 2, 5);
          effects.spawnShockwave(tx, ty, "#ffe600", 85);
          effects.spawnDataShards(tx, ty, 6, 50);
          effects.spawnFloatingText(
            tx,
            ty,
            remaining === 0 ? "ARMOR BROKEN! VUURKRACHT OMLAAG!" : "TURRET DOWN • VUURKRACHT -35%",
            "#ffe600",
            1.15
          );
          if (remaining === 0) {
            effects.spawnShockwave(this.x, this.y, "#ffb703", 120);
          }
          audio.playExplosion(true);
          return { hit: true, turretDestroyed: t };
        }
        audio.playHit();
        return { hit: true };
      }
    }

    // 2. Check central core (with active Reflector Mirror Shield bouncing bullets straight back down!)
    const coreHitR = this.reflectState === "active" ? this.radius + 24 : this.radius + 7;
    if (Math.hypot(bullet.x - this.x, bullet.y - this.y) < coreHitR) {
      if (this.reflectState === "active" && bullet.y > this.y - 14) {
        this.reflectFlash = 0.16;
        // Dramatic starburst + ripple right at the mirror impact point!
        effects.spawnShockwave(bullet.x, bullet.y, "#ffffff", 38, 0.2);
        effects.spawnShockwave(bullet.x, bullet.y, "#ff1e56", 54, 0.26);
        effects.spawnParticles(bullet.x, bullet.y, "#ffffff", 10, 90, 260, 2.2, 4.2, 0.28);
        effects.spawnParticles(bullet.x, bullet.y, "#80f9ff", 10, 70, 220, 2, 3.8, 0.3);
        effects.spawnParticles(bullet.x, bullet.y, "#ff1e56", 8, 60, 190, 2, 3.6, 0.28);
        audio.playReflect();
        return { hit: true, reflected: true, bx: bullet.x, by: bullet.y };
      }

      const aliveTurrets = this.getActiveTurrets().length;
      const dmg = aliveTurrets > 0 ? bullet.dmg * 0.75 : bullet.dmg;
      this.hp -= dmg;
      this.hitFlash = 0.07;
      effects.spawnParticles(bullet.x, bullet.y, "#00f3ff", 5, 45, 140, 1.5, 2.8);

      if (this.hp <= 0) {
        this.hp = 0;
        this.state = "dying";
        this.reflectState = "idle";
        this.dyingTimer = 1.55;
        this.dyingBlastTimer = 0.02;
        return { hit: true, bossKilled: true };
      }
      audio.playHit();
      return { hit: true };
    }

    return { hit: false };
  }

  draw(ctx) {
    if (this.state === "dead") return;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Hull / Armor silhouette evolves dramatically across Phases 1 -> 2 -> 3!
    const coreFlash = this.hitFlash > 0;
    const aliveTurrets = this.getActiveTurrets();

    if (this.phase === 1) {
      // PHASE 1: Full heavy armored dreadnought chassis + prow plates
      ctx.strokeStyle = coreFlash ? "#ffffff" : "#ff007f";
      ctx.fillStyle = "#180828";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#ff007f";
      ctx.shadowBlur = 18;

      ctx.beginPath();
      ctx.moveTo(-102, -10);
      ctx.lineTo(-46, -36);
      ctx.lineTo(0, -42);
      ctx.lineTo(46, -36);
      ctx.lineTo(102, -10);
      ctx.lineTo(86, 26);
      ctx.lineTo(38, 40);
      ctx.lineTo(0, 44);
      ctx.lineTo(-38, 40);
      ctx.lineTo(-86, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Heavy outer armor seam lines (visibly shed on Phase 2!)
      ctx.strokeStyle = "rgba(255, 77, 109, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-46, -36); ctx.lineTo(-36, 38);
      ctx.moveTo(46, -36); ctx.lineTo(36, 38);
      ctx.moveTo(-88, 12); ctx.lineTo(-42, 12);
      ctx.moveTo(88, 12); ctx.lineTo(42, 12);
      ctx.stroke();
    } else if (this.phase === 2) {
      // PHASE 2: Outer armor plates shed! Jagged torn frame + glowing exposed inner ribs
      ctx.strokeStyle = coreFlash ? "#ffffff" : "#ff2a55";
      ctx.fillStyle = "#1b0622";
      ctx.lineWidth = 2.2;
      ctx.shadowColor = "#ff2a55";
      ctx.shadowBlur = 16;

      ctx.beginPath();
      ctx.moveTo(-84, 2);
      ctx.lineTo(-54, -18);
      ctx.lineTo(-34, -28);
      ctx.lineTo(-14, -22);
      ctx.lineTo(0, -30);
      ctx.lineTo(16, -21);
      ctx.lineTo(38, -28);
      ctx.lineTo(58, -16);
      ctx.lineTo(84, 4);
      ctx.lineTo(74, 20);
      ctx.lineTo(44, 16);
      ctx.lineTo(28, 30);
      ctx.lineTo(-28, 30);
      ctx.lineTo(-44, 16);
      ctx.lineTo(-74, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing exposed internal power ribs
      ctx.strokeStyle = "rgba(255, 109, 0, 0.65)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-64, 6); ctx.lineTo(-38, -6);
      ctx.moveTo(-60, 14); ctx.lineTo(-36, 8);
      ctx.moveTo(64, 6); ctx.lineTo(38, -6);
      ctx.moveTo(60, 14); ctx.lineTo(36, 8);
      ctx.stroke();
    } else {
      // PHASE 3: CRITICAL EXPOSED SKELETON! All outer armor gone — jagged struts only
      ctx.strokeStyle = coreFlash ? "#ffffff" : "#ffe600";
      ctx.shadowColor = "#ff007f";
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;

      // Torn skeletal wing stubs (extend to turret if turret still alive)
      const leftSpan = this.turrets[0].alive ? -76 : -48;
      const rightSpan = this.turrets[1].alive ? 76 : 48;
      ctx.beginPath();
      ctx.moveTo(leftSpan, 12);
      ctx.lineTo(-32, -8);
      ctx.lineTo(0, -24);
      ctx.lineTo(32, -8);
      ctx.lineTo(rightSpan, 12);
      ctx.moveTo(leftSpan * 0.85, 18);
      ctx.lineTo(-28, 18);
      ctx.moveTo(rightSpan * 0.85, 18);
      ctx.lineTo(28, 18);
      ctx.stroke();

      // Crackling unstable crimson/yellow energy arcs around exposed core
      ctx.strokeStyle = "#ffe600";
      ctx.lineWidth = 1.6;
      for (let k = 0; k < 4; k++) {
        const a = this.age * 4 + (k * Math.PI) / 2;
        const r1 = 22;
        const r2 = 38 + Math.sin(this.age * 19 + k) * 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a + 0.18) * ((r1 + r2) * 0.5), Math.sin(a + 0.18) * ((r1 + r2) * 0.5));
        ctx.lineTo(Math.cos(a - 0.1) * r2, Math.sin(a - 0.1) * r2);
        ctx.stroke();
      }
    }

    // Protective energy conduit lines & core armor ring while at least 1 turret is alive!
    if (aliveTurrets.length > 0) {
      ctx.save();
      const conduitAlpha = 0.5 + Math.sin(this.age * 7) * 0.2;
      ctx.strokeStyle = `rgba(255, 84, 0, ${conduitAlpha.toFixed(3)})`;
      ctx.shadowColor = "#ff5400";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.4;
      for (const t of aliveTurrets) {
        ctx.beginPath();
        ctx.moveTo(t.ox * 0.78, t.oy);
        ctx.lineTo(t.ox > 0 ? this.radius + 4 : -this.radius - 4, 4);
        ctx.stroke();
      }
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Central rotating core armor (intact octagon in Phase 1, cracked in Phase 2, shattered/gone in Phase 3!)
    if (this.phase < 3) {
      ctx.save();
      ctx.rotate(this.age * (0.6 + this.phase * 0.35));
      ctx.strokeStyle = coreFlash ? "#ffffff" : this.phase === 2 ? "#ff4d6d" : "#ff2a55";
      ctx.fillStyle = coreFlash ? "#ffffff" : "rgba(255, 0, 127, 0.25)";
      ctx.lineWidth = 2.6;
      const shellR = this.phase === 2 ? this.radius * 0.88 : this.radius;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? shellR : shellR * 0.78;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Visible glowing fracture cracks across core shell in Phase 2
      if (this.phase === 2) {
        ctx.strokeStyle = "#ffe600";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-24, -14); ctx.lineTo(-6, -4); ctx.lineTo(4, -22);
        ctx.moveTo(22, 12); ctx.lineTo(8, 2); ctx.lineTo(-10, 20);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Glowing reactor eye (larger, brighter & wildly pulsing once exposed in Phase 3!)
    const pulse = 1 + Math.sin(this.age * (5 + this.phase * 4)) * (this.phase === 3 ? 0.2 : 0.12);
    ctx.save();
    ctx.scale(pulse, pulse);
    const eyeR = this.phase === 3 ? 23 : 16;
    ctx.fillStyle = this.phase === 3 ? "#ffe600" : "#ff4d6d";
    ctx.shadowColor = this.phase === 3 ? "#ffe600" : "#ff007f";
    ctx.shadowBlur = this.phase === 3 ? 30 : 22;
    ctx.beginPath();
    ctx.arc(0, 0, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, this.phase === 3 ? 11 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wing Turrets
    for (const t of this.turrets) {
      ctx.save();
      ctx.translate(t.ox, t.oy);
      if (t.alive) {
        const tf = t.hitFlash > 0;
        ctx.strokeStyle = tf ? "#ffffff" : "#ff6d00";
        ctx.fillStyle = tf ? "#ffffff" : "rgba(255, 84, 0, 0.28)";
        ctx.shadowColor = "#ff5400";
        ctx.shadowBlur = 15;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = t.muzzleFlash > 0 ? "#ffffff" : "#ff9e00";
        ctx.beginPath();
        ctx.arc(0, 6, t.muzzleFlash > 0 ? 8.5 : 5, 0, Math.PI * 2);
        ctx.fill();

        // Turret mini HP bar
        if (t.hp < t.maxHp) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = "rgba(255,255,255,0.2)";
          ctx.fillRect(-16, -26, 32, 4);
          ctx.fillStyle = "#ff6d00";
          ctx.fillRect(-16, -26, 32 * Math.max(0, t.hp / t.maxHp), 4);
        }
      } else {
        // Smoking destroyed turret socket
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.beginPath();
        ctx.arc(0, 0, t.radius * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Boss Reflector Mirror Shield (charging telegraph -> unmistakable solid mirror barrier!)
    if (this.state === "fighting" && this.reflectState !== "idle") {
      ctx.save();
      const arcR = this.radius + 22;
      if (this.reflectState === "charging") {
        // Flashing dashed telegraph arc + glowing label so player has 1.35s to release Space
        const blink = 0.4 + 0.6 * Math.abs(Math.sin(this.age * 20));
        ctx.globalAlpha = blink;
        ctx.strokeStyle = "#80f9ff";
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(0, 6, arcR, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#b8fcff";
        ctx.font = "900 11px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("⚠ REFLECT SHIELD", 0, arcR + 22);
      } else {
        const hitFlare = this.reflectFlash > 0;
        // Translucent mirrored energy crescent dome covering the entire lower front
        ctx.fillStyle = hitFlare ? "rgba(255, 255, 255, 0.34)" : "rgba(0, 243, 255, 0.22)";
        ctx.beginPath();
        ctx.arc(0, 6, arcR, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.arc(0, 6, arcR - 14, 0.92 * Math.PI, 0.08 * Math.PI, true);
        ctx.closePath();
        ctx.fill();

        // Outer blazing mirror rim (flashes pure white-red when reflecting a laser!)
        ctx.shadowColor = hitFlare ? "#ffffff" : "#00f3ff";
        ctx.shadowBlur = hitFlare ? 34 : 24;
        ctx.strokeStyle = hitFlare ? "#ffffff" : "#00f3ff";
        ctx.lineWidth = hitFlare ? 9 : 7.5;
        ctx.beginPath();
        ctx.arc(0, 6, arcR, 0.08 * Math.PI, 0.92 * Math.PI);
        ctx.stroke();

        ctx.strokeStyle = hitFlare ? "#ff4d6d" : "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 6, arcR, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();

        // Animated downward chevron wave showing shots bounce straight back down!
        const pulseOff = (this.age * 16) % 8;
        ctx.fillStyle = hitFlare ? "#ff4d6d" : "#ffffff";
        ctx.shadowColor = hitFlare ? "#ff1e56" : "#00f3ff";
        ctx.shadowBlur = 12;
        for (const a of [0.28 * Math.PI, 0.5 * Math.PI, 0.72 * Math.PI]) {
          const cx = Math.cos(a) * (arcR + 10 + pulseOff * 0.5);
          const cy = 6 + Math.sin(a) * (arcR + 10 + pulseOff * 0.5);
          ctx.beginPath();
          ctx.moveTo(cx, cy + 7);
          ctx.lineTo(cx - 6, cy - 3);
          ctx.lineTo(cx + 6, cy - 3);
          ctx.closePath();
          ctx.fill();
        }

        // Clear shield label + live remaining seconds right below arc
        ctx.shadowBlur = 8;
        ctx.fillStyle = hitFlare ? "#ff4d6d" : "#80f9ff";
        ctx.font = "900 10px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`REFLECT ACTIEF (${this.reflectTimer.toFixed(1)}s)`, 0, arcR + 28);
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
