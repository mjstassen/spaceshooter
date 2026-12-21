/**
 * Builds structured, handcrafted + varied enemy spawn queues for the 4-Sector Conquest campaign
 * (Waves 1-7) and Endless Overdrive (Wave 8+).
 * Each queue entry: { type, delay, opts? }
 */
export function buildWaveQueue(waveNum, width, height) {
  const q = [];
  const push = (type, delay, opts = {}) => q.push({ type, delay, opts });

  if (waveNum === 1) {
    // Sector 1, Wave 1: Antique Voyager probes drifting across deep space + first Relay Beacon
    push("probe", 0.5, { x: width * 0.3 });
    push("probe", 0.65, { x: width * 0.7 });
    push("probe", 0.7, { x: width * 0.5 });
    push("probe", 0.65);
    push("probe", 0.55);
    push("relay", 0.9, { x: width * 0.5 });
    push("probe", 0.65, { x: width * 0.22 });
    push("probe", 0.35, { x: width * 0.78 });
    push("probe", 0.65);
    push("probe", 0.55);
    push("relay", 0.9, { x: width * 0.35 });
    push("probe", 0.5, { x: width * 0.65 });
    return q;
  }

  if (waveNum === 2) {
    // Sector 1, Wave 2: Denser antique probe sweep + twin Relays
    for (let i = 0; i < 4; i++) {
      push("probe", i === 0 ? 0.5 : 0.42, { x: width * (0.2 + i * 0.2) });
    }
    push("relay", 0.85, { x: width * 0.3 });
    push("relay", 0.35, { x: width * 0.7 });
    for (let i = 0; i < 5; i++) push("probe", 0.52);
    push("relay", 0.8, { x: width * 0.5 });
    push("probe", 0.45, { x: width * 0.25 });
    push("probe", 0.3, { x: width * 0.75 });
    push("relay", 0.85);
    return q;
  }

  if (waveNum === 3) {
    // Sector 2, Wave 3: Perimeter Net — Weavers, first Side Flankers, and first Horizontal Laser Sweeper!
    push("weaver", 0.5, { x: width * 0.35 });
    push("weaver", 0.55, { x: width * 0.65 });
    push("flanker", 0.85, { fromLeft: true, y: height * 0.32 });
    push("flanker", 0.45, { fromLeft: false, y: height * 0.44 });
    push("sweeper", 0.9, { side: -1, targetY: height * 0.74 }); // Targets lower zone -> forces upward move!
    push("weaver", 0.7);
    push("weaver", 0.6);
    push("flanker", 0.7, { fromLeft: true, y: height * 0.38 });
    push("sweeper", 0.9, { side: 1, targetY: height * 0.6 });
    push("weaver", 0.6);
    push("flanker", 0.55, { fromLeft: false, y: height * 0.3 });
    push("weaver", 0.55);
    return q;
  }

  if (waveNum === 4) {
    // Sector 2, Wave 4: Coordinated Perimeter pressure
    push("sweeper", 0.55, { side: -1, targetY: height * 0.78 });
    push("weaver", 0.5, { x: width * 0.3 });
    push("weaver", 0.35, { x: width * 0.7 });
    push("flanker", 0.75, { fromLeft: true, y: height * 0.34 });
    push("flanker", 0.3, { fromLeft: false, y: height * 0.34 });
    push("relay", 0.85, { x: width * 0.5 });
    push("sweeper", 0.8, { side: 1, targetY: height * 0.55 });
    push("weaver", 0.55);
    push("weaver", 0.5);
    push("flanker", 0.65, { fromLeft: true, y: height * 0.48 });
    push("sweeper", 0.85, { side: -1, targetY: height * 0.68 });
    push("weaver", 0.5);
    push("flanker", 0.45, { fromLeft: false, y: height * 0.28 });
    return q;
  }

  if (waveNum === 5) {
    // Sector 3, Wave 5: Orbital Armada — Interceptors, Aegis Reflectors (Space-Boost synergy!) & Cruiser
    push("interceptor", 0.45, { x: width * 0.35, vx: 35 });
    push("interceptor", 0.25, { x: width * 0.65, vx: -35 });
    push("reflector", 0.85, { x: width * 0.5 });
    push("interceptor", 0.65, { x: width * 0.25 });
    push("interceptor", 0.3, { x: width * 0.75 });
    push("cruiser", 0.95, { x: width * 0.5 });
    push("flanker", 0.7, { fromLeft: true, y: height * 0.36 });
    push("reflector", 0.8, { x: width * 0.32 });
    push("reflector", 0.4, { x: width * 0.68 });
    push("sweeper", 0.85, { side: 1, targetY: height * 0.72 });
    push("interceptor", 0.45);
    push("interceptor", 0.35);
    return q;
  }

  if (waveNum === 6) {
    // Sector 3, Wave 6: Full Orbital Armada before the Homeworld Core
    push("interceptor", 0.4, { x: width * 0.25 });
    push("interceptor", 0.2, { x: width * 0.5 });
    push("interceptor", 0.2, { x: width * 0.75 });
    push("cruiser", 0.85, { x: width * 0.32 });
    push("reflector", 0.45, { x: width * 0.68 });
    push("sweeper", 0.8, { side: -1, targetY: height * 0.76 });
    push("flanker", 0.55, { fromLeft: false, y: height * 0.34 });
    push("weaver", 0.55);
    push("cruiser", 0.9, { x: width * 0.65 });
    push("reflector", 0.5, { x: width * 0.35 });
    push("sweeper", 0.85, { side: 1, targetY: height * 0.56 });
    push("interceptor", 0.4, { x: width * 0.3 });
    push("interceptor", 0.25, { x: width * 0.7 });
    push("flanker", 0.5, { fromLeft: true, y: height * 0.44 });
    return q;
  }

  if (waveNum === 7) {
    // Sector 4, Wave 7: Short elite Royal Guard escorts -> then AETHERION CORE Boss spawns!
    push("interceptor", 0.45, { x: width * 0.28 });
    push("interceptor", 0.22, { x: width * 0.72 });
    push("reflector", 0.7, { x: width * 0.5 });
    push("flanker", 0.65, { fromLeft: true, y: height * 0.35 });
    push("flanker", 0.3, { fromLeft: false, y: height * 0.35 });
    return q;
  }

  // Endless Overdrive (Wave 8+): Escalating mixes, Boss every 3 waves (10, 13, 16...)
  const isBossWave = (waveNum - 7) % 3 === 0;
  const total = isBossWave ? 6 : 13 + Math.min(12, (waveNum - 7) * 2);
  const pool = ["weaver", "flanker", "sweeper", "interceptor", "reflector", "cruiser", "relay"];
  const baseDelay = Math.max(0.32, 0.72 - (waveNum - 7) * 0.04);

  for (let i = 0; i < total; i++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    push(type, i === 0 ? 0.5 : baseDelay * (0.75 + Math.random() * 0.5));
  }
  return q;
}

export function isBossWaveNumber(waveNum) {
  return waveNum === 7 || (waveNum > 7 && (waveNum - 7) % 3 === 0);
}
