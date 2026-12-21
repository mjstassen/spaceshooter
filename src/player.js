export const PLAYER_PHASE = {
  ALIVE: "alive",
  CRACK_FREEZE: "crack_freeze",
  SHATTERED: "shattered",
  REFORMING: "reforming",
  DEAD: "dead"
};

export class Player {
  constructor() {
    this.x = 400;
    this.y = 500;
    this.vx = 0;
    this.vy = 0;
    this.radius = 18;
    this.fireHitbox = 11;
    this.evadeHitbox = 6;

    // Holding Space = Firing (deliberate combat speed); Released = Fast Evade!
    this.fireAccel = 1950;
    this.fireMaxSpeed = 255;
    this.evadeAccel = 4600;
    this.evadeMaxSpeed = 590;
    this.friction = 9.0;

    this.fireCooldown = 0;
    this.baseFireRate = 0.155;

    // Power-ups & invulnerability
    this.invuln = 0;
    this.invulnMax = 2.3;
    this.shield = false;
    this.tripleTimer = 0;
    this.tripleDuration = 8.5;
    this.pierceTimer = 0;
    this.pierceDuration = 7.5;

    // Modes & visuals
    this.firing = false;
    this.boosting = false; // True when in fast-evade mode and moving quickly
    this.tilt = 0;
    this.wingFold = 1; // 0 = combat wings open (firing), 1 = sleek evade silhouette
    this.afterimages = [];
    this.afterimageTimer = 0;

    // 5-step impact choreography state
    this.phase = PLAYER_PHASE.ALIVE;
    this.phaseTimer = 0;
    this.pendingFatal = false;
    this.crackLines = [];
  }

  reset(width, height) {
    this.x = width * 0.5;
    this.y = height - Math.max(82, height * 0.14);
    this.vx = 0;
    this.vy = 0;
    this.fireCooldown = 0;
    this.invuln = 1.4;
    this.invulnMax = 1.4;
    this.shield = false;
    this.tripleTimer = 0;
    this.pierceTimer = 0;
    this.firing = false;
    this.boosting = false;
    this.tilt = 0;
    this.wingFold = 1;
    this.afterimages.length = 0;
    this.phase = PLAYER_PHASE.ALIVE;
    this.phaseTimer = 0;
    this.pendingFatal = false;
    this.crackLines.length = 0;
  }

  isInHitStop() {
    return this.phase === PLAYER_PHASE.CRACK_FREEZE;
  }

  canBeControlled() {
    return this.phase === PLAYER_PHASE.ALIVE;
  }

  isVulnerableToHit() {
    return this.phase === PLAYER_PHASE.ALIVE && this.invuln <= 0;
  }

  getHitboxRadius() {
    return this.firing ? this.fireHitbox : this.evadeHitbox;
  }

  clamp(width, height) {
    const marginX = 24;
    const marginTop = 76;
    const marginBottom = 28;
    if (this.x < marginX) {
      this.x = marginX;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > width - marginX) {
      this.x = width - marginX;
      if (this.vx > 0) this.vx = 0;
    }
    if (this.y < marginTop) {
      this.y = marginTop;
      if (this.vy < 0) this.vy = 0;
    } else if (this.y > height - marginBottom) {
      this.y = height - marginBottom;
      if (this.vy > 0) this.vy = 0;
    }
  }

  /**
   * Step 1 & 2 of impact choreography:
   * Immediately generate glowing cracks on the ship and enter a crisp hit-stop freeze
   * (NO screen shake during the freeze!).
   */
  beginCrackFreeze(isFatal) {
    this.phase = PLAYER_PHASE.CRACK_FREEZE;
    this.phaseTimer = isFatal ? 0.165 : 0.135;
    this.pendingFatal = isFatal;
    this.firing = false;
    this.boosting = false;
    this.crackLines = this._generateCracks();
  }

  _generateCracks() {
    // Jagged fracture lines radiating from ship center across hull
    return [
      [[0, -2], [-4, -10], [1, -20]],
      [[0, -2], [6, -7], [14, 4], [18, 15]],
      [[0, -2], [-7, 2], [-15, 11]],
      [[0, -2], [3, 6], [-2, 15]],
      [[-4, -10], [5, -13]]
    ];
  }

  /**
   * Called with REAL (unfrozen) dt ONLY while in CRACK_FREEZE.
   * Returns "shatter" the exact frame the freeze ends so main loop launches fragments + shake!
   */
  tickHitStop(realDt) {
    if (this.phase !== PLAYER_PHASE.CRACK_FREEZE) return null;
    this.phaseTimer -= realDt;
    if (this.phaseTimer <= 0) {
      if (this.pendingFatal) {
        this.phase = PLAYER_PHASE.DEAD;
        this.phaseTimer = 0;
        return "shatter_fatal";
      } else {
        this.phase = PLAYER_PHASE.SHATTERED;
        this.phaseTimer = 0.44;
        this.vx = 0;
        this.vy = 0;
        return "shatter_survive";
      }
    }
    return null;
  }

  /**
   * Updates non-frozen player timers, movement, shooting & shatter->reform progression.
   * Returns events: { reformed?: boolean, startedReform?: boolean, firedBullets?: Array, fireMode?: string }
   */
  update(dt, width, height, input, effects) {
    const events = {};

    // Fade afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    if (this.phase === PLAYER_PHASE.DEAD) {
      return events;
    }

    // Step 3 -> Step 4 transition: ship is shattered while world keeps moving
    if (this.phase === PLAYER_PHASE.SHATTERED) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = PLAYER_PHASE.REFORMING;
        this.phaseTimer = 0.24;
        this.clamp(width, height);
        effects.spawnReformStreaks(this.x, this.y);
        events.startedReform = true;
      }
      return events;
    }

    // Step 4 -> ALIVE: ship materializes at position with timed respawn shield ring
    if (this.phase === PLAYER_PHASE.REFORMING) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = PLAYER_PHASE.ALIVE;
        this.invuln = 2.3;
        this.invulnMax = 2.3;
        this.crackLines.length = 0;
        events.reformed = true;
      }
      return events;
    }

    // Normal ALIVE update: hold Space to fire (slower, wider hitbox); release to evade fast!
    this.firing = Boolean(input.fire);
    const targetFold = this.firing ? 0 : 1;
    this.wingFold += (targetFold - this.wingFold) * Math.min(1, dt * 16);

    // Movement physics
    let ix = input.ix;
    let iy = input.iy;
    if (ix !== 0 && iy !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iy *= inv;
    }

    if (!input.touchActive) {
      const accel = this.firing ? this.fireAccel : this.evadeAccel;
      const maxSpd = this.firing ? this.fireMaxSpeed : this.evadeMaxSpeed;
      const fric = this.firing ? this.friction : 10.2;

      this.vx += ix * accel * dt;
      this.vy += iy * accel * dt;

      const damp = Math.exp(-fric * dt);
      if (ix === 0) this.vx *= damp;
      if (iy === 0) this.vy *= damp;

      const spd = Math.hypot(this.vx, this.vy);
      if (spd > maxSpd) {
        const s = maxSpd / spd;
        this.vx *= s;
        this.vy *= s;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.clamp(width, height);
    } else {
      this.vx *= Math.exp(-12 * dt);
      this.vy *= Math.exp(-12 * dt);
    }

    const currentSpeed = Math.hypot(this.vx, this.vy);
    this.boosting = !this.firing && currentSpeed > 280;

    // Banking tilt
    const targetTilt = Math.max(-0.34, Math.min(0.34, this.vx / 900));
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 15);

    // Fast-evade afterimages & thruster exhaust sparks
    if (this.boosting) {
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.036;
        this.afterimages.push({
          x: this.x,
          y: this.y,
          tilt: this.tilt,
          wingFold: this.wingFold,
          life: 0.15,
          maxLife: 0.15
        });
      }
      for (let i = 0; i < 2; i++) {
        effects.spawnDirectedParticle(
          this.x + (Math.random() - 0.5) * 6,
          this.y + 16,
          (Math.random() - 0.5) * 35,
          190 + Math.random() * 130,
          i === 0 ? "#ffffff" : "#00f3ff",
          2.0 + Math.random() * 1.6,
          0.17
        );
      }
    } else if (Math.random() < 0.72) {
      effects.spawnDirectedParticle(
        this.x + (Math.random() - 0.5) * 7,
        this.y + 16,
        (Math.random() - 0.5) * 26,
        95 + Math.random() * 105,
        "#00f3ff",
        1.8 + Math.random() * 1.6,
        0.2
      );
    }

    // Timers
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.tripleTimer > 0) this.tripleTimer = Math.max(0, this.tripleTimer - dt);
    if (this.pierceTimer > 0) this.pierceTimer = Math.max(0, this.pierceTimer - dt);

    // Hold Space to fire!
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.firing && this.fireCooldown <= 0) {
      const fired = this._createBullets();
      events.firedBullets = fired.bullets;
      events.fireMode = fired.mode;
    }

    return events;
  }

  _createBullets() {
    const isTriple = this.tripleTimer > 0;
    const isPierce = this.pierceTimer > 0;
    const bulletSpeed = isPierce ? 920 : 790;
    const bullets = [];

    const color = isPierce ? "#e066ff" : "#00f3ff";
    const dmg = isPierce ? 2 : 1;

    if (isTriple) {
      const angles = [-0.16, 0, 0.16];
      for (const a of angles) {
        bullets.push({
          x: this.x + Math.sin(a) * 12,
          y: this.y - 20,
          vx: Math.sin(a) * bulletSpeed,
          vy: -Math.cos(a) * bulletSpeed,
          len: isPierce ? 28 : 20,
          color,
          dmg,
          pierce: isPierce ? 2 : 0,
          hitIds: isPierce ? new Set() : null
        });
      }
    } else {
      bullets.push({
        x: this.x,
        y: this.y - 22,
        vx: 0,
        vy: -bulletSpeed,
        len: isPierce ? 30 : 22,
        color,
        dmg,
        pierce: isPierce ? 2 : 0,
        hitIds: isPierce ? new Set() : null
      });
    }

    let rate = this.baseFireRate;
    if (isTriple) rate *= 0.94;
    if (isPierce) rate *= 0.85;
    this.fireCooldown = rate;

    const mode = isPierce ? "pierce" : isTriple ? "triple" : "normal";
    return { bullets, mode };
  }

  draw(ctx, nowMs) {
    // Draw boost afterimages even right after shatter
    for (let i = 0; i < this.afterimages.length; i++) {
      const g = this.afterimages[i];
      const alpha = (g.life / g.maxLife) * 0.34;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(g.x, g.y);
      ctx.rotate(g.tilt);
      this._traceShipPath(ctx, g.wingFold);
      ctx.fillStyle = "#00f3ff";
      ctx.fill();
      ctx.restore();
    }

    if (this.phase === PLAYER_PHASE.SHATTERED || this.phase === PLAYER_PHASE.DEAD) {
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);

    // Step 4: Holographic materialization scale-in
    if (this.phase === PLAYER_PHASE.REFORMING) {
      const p = 1 - this.phaseTimer / 0.24; // 0 -> 1
      ctx.globalAlpha = 0.25 + p * 0.75;
      const scale = 1.45 - p * 0.45;
      ctx.scale(scale, scale);
    }

    // Timed Respawn Invulnerability Countdown Ring (visually distinct from blue Power-up Shield!)
    if (this.phase === PLAYER_PHASE.ALIVE && this.invuln > 0) {
      const frac = Math.max(0, Math.min(1, this.invuln / this.invulnMax));
      ctx.save();
      // Faint full track
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 1, 34, 0, Math.PI * 2);
      ctx.stroke();

      // Shrinking amber/white countdown arc
      ctx.strokeStyle = frac < 0.28 ? "#ff4d6d" : "#ffe600";
      ctx.shadowColor = frac < 0.28 ? "#ff4d6d" : "#ffe600";
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.arc(0, 1, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.rotate(this.tilt);

    // Power-up Shield (solid pulsing cyan energy bubble)
    if (this.shield && this.phase === PLAYER_PHASE.ALIVE) {
      const pulse = 1 + Math.sin(nowMs * 0.008) * 0.05;
      ctx.save();
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = "#00f3ff";
      ctx.shadowColor = "#00f3ff";
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(0, 243, 255, 0.12)";
      ctx.fill();
      ctx.restore();
    }

    // Slipstream aura when Focus/Boost is held
    if (this.boosting && this.phase === PLAYER_PHASE.ALIVE) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(184, 252, 255, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(14, 10);
      ctx.moveTo(0, -32);
      ctx.lineTo(-14, 10);
      ctx.stroke();
      ctx.restore();
    }

    // Main triangular ship hull
    const isCrack = this.phase === PLAYER_PHASE.CRACK_FREEZE;
    ctx.shadowColor = isCrack ? "#ff2a55" : this.boosting ? "#ffffff" : "#00f3ff";
    ctx.shadowBlur = isCrack ? 24 : 16;
    ctx.strokeStyle = isCrack ? "#ffffff" : this.boosting ? "#c8fcff" : "#00f3ff";
    ctx.lineWidth = 2.2;
    ctx.fillStyle = isCrack ? "#3a0b1d" : this.boosting ? "#0d354f" : "#071a2b";

    this._traceShipPath(ctx, this.wingFold);
    ctx.fill();
    ctx.stroke();

    // Inner cockpit glow
    ctx.shadowBlur = 8;
    ctx.fillStyle = isCrack ? "#ff9eb5" : "#d8fdff";
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(4.5, 4);
    ctx.lineTo(0, 1);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();

    // Visible precision core hitbox while in fast-evade mode (weapons off)!
    if (!this.firing && this.phase === PLAYER_PHASE.ALIVE) {
      ctx.save();
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, this.evadeHitbox * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#00f3ff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, this.evadeHitbox + 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Step 1: Bright fracture/crack lines across ship during freeze!
    if (isCrack && this.crackLines.length > 0) {
      ctx.save();
      ctx.shadowColor = "#ff2a55";
      ctx.shadowBlur = 16;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const line of this.crackLines) {
        ctx.beginPath();
        line.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt[0], pt[1]);
          else ctx.lineTo(pt[0], pt[1]);
        });
        ctx.stroke();
      }
      // Hot crimson core flash
      ctx.fillStyle = "rgba(255, 42, 85, 0.75)";
      ctx.beginPath();
      ctx.arc(0, -2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _traceShipPath(ctx, wingFold) {
    const wingX = 18 - wingFold * 5.5;
    const noseY = -22 - wingFold * 4;
    ctx.beginPath();
    ctx.moveTo(0, noseY);
    ctx.lineTo(wingX, 16);
    ctx.lineTo(6, 11);
    ctx.lineTo(0, 17);
    ctx.lineTo(-6, 11);
    ctx.lineTo(-wingX, 16);
    ctx.closePath();
  }
}
