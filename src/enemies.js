let nextEnemyId = 1;

export function createEnemy(type, width, height, waveNum, opts = {}) {
  const speedScale = 1 + Math.min(0.85, (waveNum - 1) * 0.065);
  const hpScale = waveNum > 7 ? 1 + (waveNum - 7) * 0.15 : 1;
  const id = nextEnemyId++;

  switch (type) {
    case "probe": {
      // Sector 1: Iconic antique Voyager-style space probe (dish + golden solar panels)
      const r = 17;
      const x = opts.x ?? (46 + Math.random() * (width - 92));
      return {
        id,
        type,
        x,
        y: opts.y ?? -r * 2.2,
        baseX: x,
        radius: r,
        hp: Math.round(1 * hpScale),
        maxHp: Math.round(1 * hpScale),
        points: 100,
        shards: 1,
        vy: (108 + Math.random() * 28) * speedScale,
        swayAmp: 14 + Math.random() * 14,
        swayFreq: 1.4 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        rot: (Math.random() - 0.5) * 0.35,
        rotSpd: (Math.random() - 0.5) * 0.4,
        shootTimer: waveNum >= 2 ? (1.8 + Math.random() * 1.5) : 999,
        age: 0,
        hitFlash: 0,
        color: "#ffb703"
      };
    }

    case "relay": {
      // Sector 1: Antique rotating relay beacon firing 4-way pulses
      const r = 22;
      const x = opts.x ?? (70 + Math.random() * (width - 140));
      return {
        id,
        type,
        x,
        y: opts.y ?? -r * 2.2,
        radius: r,
        hp: Math.round(3 * hpScale),
        maxHp: Math.round(3 * hpScale),
        points: 240,
        shards: 2,
        vy: (66 + Math.random() * 16) * speedScale,
        rot: Math.random() * Math.PI * 2,
        shootTimer: 1.2 + Math.random() * 0.8,
        age: 0,
        hitFlash: 0,
        color: "#ff9f1c"
      };
    }

    case "weaver": {
      // Sector 2: Autonomous sine-wave scout drone
      const r = 17;
      const amp = Math.min(88, Math.max(42, width * 0.14));
      const minX = amp + r + 18;
      const maxX = Math.max(minX + 10, width - amp - r - 18);
      const baseX = opts.x ?? (minX + Math.random() * (maxX - minX));
      return {
        id,
        type,
        x: baseX,
        y: opts.y ?? -r * 2,
        baseX,
        amp,
        freq: 2.5 + Math.random() * 0.9,
        phase: opts.phase ?? Math.random() * Math.PI * 2,
        radius: r,
        hp: Math.round(2 * hpScale),
        maxHp: Math.round(2 * hpScale),
        points: 200,
        shards: 2,
        vy: (106 + Math.random() * 22) * speedScale,
        shootTimer: 0.95 + Math.random() * 1.1,
        age: 0,
        hitFlash: 0,
        color: "#ff007f"
      };
    }

    case "flanker": {
      // Sector 2+: Enters from LEFT or RIGHT edge at mid-screen height!
      const r = 16;
      const fromLeft = opts.fromLeft ?? Math.random() < 0.5;
      const y = opts.y ?? (height * (0.24 + Math.random() * 0.34));
      const speedX = (185 + Math.random() * 45) * speedScale;
      return {
        id,
        type,
        x: fromLeft ? -r * 2 : width + r * 2,
        y,
        baseY: y,
        vx: fromLeft ? speedX : -speedX,
        vy: 18,
        fromLeft,
        radius: r,
        hp: 1,
        maxHp: 1,
        points: 230,
        shards: 2,
        shootTimer: 0.65 + Math.random() * 0.5,
        age: 0,
        hitFlash: 0,
        color: "#ff4d6d"
      };
    }

    case "sweeper": {
      // Sector 2+: Flies to side edge at a tactical Y lane (often lower half!) and triggers a horizontal sweep laser
      const r = 20;
      const side = opts.side ?? (Math.random() < 0.5 ? -1 : 1); // -1 = left, 1 = right
      const targetX = side < 0 ? 34 : width - 34;
      const targetY = opts.targetY ?? (height * (0.48 + Math.random() * 0.36));
      return {
        id,
        type,
        x: side < 0 ? -r * 2 : width + r * 2,
        y: Math.max(85, targetY - 90),
        side,
        targetX,
        targetY,
        state: "entering", // entering -> charging -> retreating
        stateTimer: 0,
        radius: r,
        hp: Math.round(3 * hpScale),
        maxHp: Math.round(3 * hpScale),
        points: 340,
        shards: 3,
        age: 0,
        hitFlash: 0,
        color: "#ff2a55"
      };
    }

    case "interceptor": {
      // Sector 3: Fast sleek dive-striker
      const r = 15;
      const x = opts.x ?? (36 + Math.random() * (width - 72));
      return {
        id,
        type,
        x,
        y: opts.y ?? -r * 2,
        vx: opts.vx ?? (Math.random() - 0.5) * 70,
        vy: (215 + Math.random() * 45) * speedScale,
        radius: r,
        hp: 1,
        maxHp: 1,
        points: 250,
        shards: 2,
        shootTimer: 0.65 + Math.random() * 0.7,
        age: 0,
        hitFlash: 0,
        color: "#c724ff"
      };
    }

    case "reflector": {
      // Sector 3: Periodically raises a bright shield that reflects player bullets back!
      // Holding SPACE (Focus/Boost) ceases fire and lets you safely maneuver around it!
      const r = 22;
      const x = opts.x ?? (70 + Math.random() * (width - 140));
      return {
        id,
        type,
        x,
        y: opts.y ?? -r * 2.2,
        baseX: x,
        radius: r,
        hp: Math.round(4 * hpScale),
        maxHp: Math.round(4 * hpScale),
        points: 390,
        shards: 3,
        vy: (78 + Math.random() * 14) * speedScale,
        shieldActive: true,
        shieldTimer: 1.6 + Math.random() * 0.5,
        reflectFlash: 0,
        age: 0,
        hitFlash: 0,
        color: "#e040fb"
      };
    }

    case "cruiser":
    default: {
      // Sector 3: Heavy armored warship with 3-way plasma fan
      const r = 29;
      const x = opts.x ?? (64 + Math.random() * (width - 128));
      return {
        id,
        type: "cruiser",
        x,
        y: opts.y ?? -r * 2.2,
        radius: r,
        hp: Math.round(7 * hpScale),
        maxHp: Math.round(7 * hpScale),
        points: 560,
        shards: 5,
        vy: (54 + Math.random() * 12) * Math.min(1.5, speedScale),
        rot: 0,
        shootTimer: 1.4 + Math.random() * 0.7,
        age: 0,
        hitFlash: 0,
        color: "#d91eff"
      };
    }
  }
}

export function updateEnemy(e, dt, width, height, waveNum, player, enemyBullets, effects, audio) {
  e.age += dt;
  if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

  switch (e.type) {
    case "probe": {
      e.y += e.vy * dt;
      e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.phase) * e.swayAmp;
      e.rot += e.rotSpd * dt;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.y > 40 && e.y < height * 0.58) {
        enemyBullets.push({
          x: e.x, y: e.y + 14, vx: 0, vy: 210, radius: 5.2, color: "#ff2a55"
        });
        audio.playEnemyLaser();
        e.shootTimer = 2.6 + Math.random();
      }
      break;
    }

    case "relay": {
      e.y += e.vy * dt;
      e.rot += dt * 0.9;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.y > 40 && e.y < height * 0.65) {
        const spd = 195 + Math.min(80, waveNum * 10);
        for (let k = 0; k < 4; k++) {
          const a = e.rot + (k * Math.PI) / 2;
          enemyBullets.push({
            x: e.x + Math.cos(a) * 14,
            y: e.y + Math.sin(a) * 14,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 5.4,
            color: "#ff2a55"
          });
        }
        audio.playEnemyLaser();
        e.shootTimer = Math.max(1.6, 2.5 - waveNum * 0.08);
      }
      break;
    }

    case "weaver": {
      e.y += e.vy * dt;
      e.x = e.baseX + Math.sin(e.age * e.freq + e.phase) * e.amp;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.y > 32 && e.y < height * 0.68) {
        fireAimed(e, player, enemyBullets, 255 + Math.min(110, waveNum * 12), "#ff2a55");
        audio.playEnemyLaser();
        e.shootTimer = Math.max(1.15, 2.25 - waveNum * 0.08) + Math.random() * 0.5;
      }
      break;
    }

    case "flanker": {
      e.x += e.vx * dt;
      e.y = e.baseY + Math.sin(e.age * 3.1) * 34 + e.vy * e.age;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.x > 30 && e.x < width - 30) {
        fireAimed(e, player, enemyBullets, 260 + Math.min(90, waveNum * 10), "#ff4d6d");
        audio.playEnemyLaser();
        e.shootTimer = 1.25 + Math.random() * 0.45;
      }
      // Clean up off horizontal edges
      if ((e.fromLeft && e.x > width + 55) || (!e.fromLeft && e.x < -55)) {
        return false;
      }
      break;
    }

    case "sweeper": {
      if (e.state === "entering") {
        e.x += (e.targetX - e.x) * Math.min(1, dt * 4.5);
        e.y += (e.targetY - e.y) * Math.min(1, dt * 4.5);
        if (Math.hypot(e.targetX - e.x, e.targetY - e.y) < 6) {
          e.state = "charging";
          e.stateTimer = 2.15;
          // Trigger horizontal sweep laser with generous 1.55s warning telegraph!
          effects.spawnHorizontalLaser(e.y, width, 1.55, 0.48, "#ff2a55", 13);
          audio.playLaserWarning();
        }
      } else if (e.state === "charging") {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = "retreating";
        }
      } else {
        e.x += e.side * 190 * dt;
        e.y += 45 * dt;
        if (e.x < -55 || e.x > width + 55) return false;
      }
      break;
    }

    case "interceptor": {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < e.radius + 10 || e.x > width - e.radius - 10) {
        e.vx *= -1;
        e.x = Math.max(e.radius + 10, Math.min(width - e.radius - 10, e.x));
      }
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.y > 35 && e.y < height * 0.6) {
        const spd = 300 + Math.min(90, waveNum * 10);
        enemyBullets.push(
          { x: e.x - 8, y: e.y + 12, vx: -20, vy: spd, radius: 4.8, color: "#ff1e56" },
          { x: e.x + 8, y: e.y + 12, vx: 20, vy: spd, radius: 4.8, color: "#ff1e56" }
        );
        audio.playEnemyLaser();
        e.shootTimer = 1.35 + Math.random() * 0.5;
      }
      break;
    }

    case "reflector": {
      e.y += e.vy * dt;
      e.x = e.baseX + Math.sin(e.age * 1.4) * 32;
      if (e.reflectFlash > 0) e.reflectFlash = Math.max(0, e.reflectFlash - dt);
      e.shieldTimer -= dt;
      if (e.shieldTimer <= 0) {
        e.shieldActive = !e.shieldActive;
        e.shieldTimer = e.shieldActive ? 1.85 : 2.15;
      }
      break;
    }

    case "cruiser": {
      e.y += e.vy * dt;
      e.rot += dt * 0.75;
      e.shootTimer -= dt;
      if (e.shootTimer <= 0 && e.y > 40 && e.y < height * 0.62) {
        const baseAngle = Math.atan2(player.y - e.y, player.x - e.x);
        const spd = 240 + Math.min(90, waveNum * 8);
        for (const offset of [-0.26, 0, 0.26]) {
          const a = baseAngle + offset;
          enemyBullets.push({
            x: e.x,
            y: e.y + 16,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            radius: 6,
            color: "#ff0055"
          });
        }
        audio.playEnemyLaser();
        e.shootTimer = Math.max(1.5, 2.35 - waveNum * 0.06);
      }
      break;
    }
  }

  return e.y <= height + e.radius + 45;
}

function fireAimed(e, player, enemyBullets, spd, color) {
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const len = Math.hypot(dx, dy) || 1;
  enemyBullets.push({
    x: e.x,
    y: e.y + e.radius * 0.6,
    vx: (dx / len) * spd,
    vy: (dy / len) * spd,
    radius: 5.2,
    color
  });
}

export function drawEnemy(ctx, e) {
  const flash = e.hitFlash > 0;
  const strokeCol = flash ? "#ffffff" : e.color;

  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = strokeCol;
  ctx.shadowBlur = e.type === "cruiser" ? 18 : 12;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 2;

  switch (e.type) {
    case "probe": {
      // Voyager-style antique space probe: golden solar panels + parabolic dish!
      ctx.rotate(e.rot);
      // Twin solar panel wings
      ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 183, 3, 0.25)";
      ctx.fillRect(-26, -4, 16, 8);
      ctx.strokeRect(-26, -4, 16, 8);
      ctx.fillRect(10, -4, 16, 8);
      ctx.strokeRect(10, -4, 16, 8);
      // Panel grid lines
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-18, -4); ctx.lineTo(-18, 4);
      ctx.moveTo(18, -4); ctx.lineTo(18, 4);
      ctx.stroke();

      // Parabolic dish pointing downward
      ctx.lineWidth = 2;
      ctx.fillStyle = flash ? "#ffffff" : "#221a09";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Antenna boom
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, 18);
      ctx.stroke();
      ctx.fillStyle = "#ffe600";
      ctx.beginPath();
      ctx.arc(0, 18, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "relay": {
      // Rotating octagonal antique relay beacon
      ctx.save();
      ctx.rotate(e.rot);
      ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 159, 28, 0.22)";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? e.radius : e.radius * 0.72;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 4 emitter prongs
      ctx.strokeStyle = flash ? "#ffffff" : "#00f3ff";
      ctx.beginPath();
      ctx.moveTo(-e.radius, 0); ctx.lineTo(e.radius, 0);
      ctx.moveTo(0, -e.radius); ctx.lineTo(0, e.radius);
      ctx.stroke();
      ctx.restore();
      drawHpBar(ctx, e);
      break;
    }

    case "weaver": {
      ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 0, 127, 0.24)";
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(18, -2);
      ctx.lineTo(9, -14);
      ctx.lineTo(0, -7);
      ctx.lineTo(-9, -14);
      ctx.lineTo(-18, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ff9eb5";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "flanker": {
      // Sleek sideways arrow pointing in travel direction
      ctx.save();
      if (!e.fromLeft) ctx.scale(-1, 1);
      ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 77, 109, 0.28)";
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(-13, -13);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-13, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case "sweeper": {
      // Edge-mounted laser cannon pointing inward
      ctx.save();
      if (e.side > 0) ctx.scale(-1, 1);
      ctx.fillStyle = flash ? "#ffffff" : "rgba(255, 42, 85, 0.28)";
      ctx.beginPath();
      ctx.moveTo(20, -6);
      ctx.lineTo(20, 6);
      ctx.lineTo(-10, 16);
      ctx.lineTo(-18, 8);
      ctx.lineTo(-18, -8);
      ctx.lineTo(-10, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Charging muzzle glow
      ctx.fillStyle = e.state === "charging" ? "#ffe600" : "#ff85a1";
      ctx.beginPath();
      ctx.arc(16, 0, e.state === "charging" ? 6 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawHpBar(ctx, e);
      break;
    }

    case "interceptor": {
      ctx.fillStyle = flash ? "#ffffff" : "rgba(199, 36, 255, 0.26)";
      ctx.beginPath();
      ctx.moveTo(0, 17);
      ctx.lineTo(15, -13);
      ctx.lineTo(4, -7);
      ctx.lineTo(0, -15);
      ctx.lineTo(-4, -7);
      ctx.lineTo(-15, -13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case "reflector": {
      // Diamond hull + unmistakable glowing front reflector arc when shieldActive!
      ctx.fillStyle = flash ? "#ffffff" : "rgba(224, 64, 251, 0.25)";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(20, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-20, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner status core
      ctx.fillStyle = e.shieldActive ? "#00f3ff" : "#ff9eb5";
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();

      // Bright glowing reflector shield barrier below it when active (flares white-red on bounce!)
      if (e.shieldActive) {
        const hitFlare = e.reflectFlash > 0;
        ctx.save();
        const arcR = e.radius + 9;
        ctx.fillStyle = hitFlare ? "rgba(255, 255, 255, 0.35)" : "rgba(0, 243, 255, 0.22)";
        ctx.beginPath();
        ctx.arc(0, 2, arcR, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.arc(0, 2, arcR - 8, 0.9 * Math.PI, 0.1 * Math.PI, true);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = hitFlare ? "#ffffff" : "#80f9ff";
        ctx.shadowColor = hitFlare ? "#ffffff" : "#00f3ff";
        ctx.shadowBlur = hitFlare ? 26 : 18;
        ctx.lineWidth = hitFlare ? 6 : 4.5;
        ctx.beginPath();
        ctx.arc(0, 2, arcR, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();

        ctx.strokeStyle = hitFlare ? "#ff4d6d" : "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, arcR, 0.14 * Math.PI, 0.86 * Math.PI);
        ctx.stroke();

        // Downward bounce chevron
        ctx.fillStyle = hitFlare ? "#ff4d6d" : "#ffffff";
        ctx.beginPath();
        ctx.moveTo(0, arcR + 10);
        ctx.lineTo(-4.5, arcR + 3);
        ctx.lineTo(4.5, arcR + 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawHpBar(ctx, e);
      break;
    }

    case "cruiser": {
      ctx.save();
      ctx.rotate(e.rot);
      ctx.fillStyle = flash ? "#ffffff" : "rgba(217, 30, 255, 0.24)";
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = flash ? "#ffffff" : "#ff2a55";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawHpBar(ctx, e);
      break;
    }
  }

  ctx.restore();
}

function drawHpBar(ctx, e) {
  if (e.hp >= e.maxHp) return;
  ctx.save();
  ctx.shadowBlur = 0;
  const bw = Math.max(32, e.radius * 1.6);
  const bh = 4;
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(-bw / 2, -e.radius - 12, bw, bh);
  ctx.fillStyle = "#ff2a55";
  ctx.fillRect(-bw / 2, -e.radius - 12, bw * Math.max(0, e.hp / e.maxHp), bh);
  ctx.restore();
}
