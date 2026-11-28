// Gobble Getaway — stage layouts: farmyard, barn, kitchen.
// One job: turn a seed into the obstacles, cover, corn and spawn points of a stage.
// Obstacles are rectangles: { x, y, w, h, kind } where kind is 'hay' | 'table' |
// 'oven' | 'counter' | 'fence' | 'tree' | 'crate'. Ovens also carry hot zones.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rectsOverlap(a, b, pad = 0) {
  return a.x - pad < b.x + b.w + pad && a.x + a.w + pad > b.x - pad
    && a.y - pad < b.y + b.h + pad && a.y + a.h + pad > b.y - pad;
}

function scatterCorn(random, stage, count, goldenEvery) {
  const corn = [];
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < 400) {
    guard += 1;
    const x = stage.from + 90 + random() * (stage.to - stage.from - 180);
    const y = 120 + random() * (1440 - 240);
    const item = { x, y, radius: 12, golden: placed % goldenEvery === goldenEvery - 1, taken: false };
    corn.push(item);
    placed += 1;
  }
  return corn;
}

function scatterHay(random, stage, count) {
  const bales = [];
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < 300) {
    guard += 1;
    const w = 90 + random() * 50;
    const h = 70 + random() * 40;
    const bale = {
      x: stage.from + 120 + random() * (stage.to - stage.from - 240 - w),
      y: 130 + random() * (1440 - 260 - h),
      w,
      h,
      kind: 'hay',
    };
    if (bales.some((other) => rectsOverlap(bale, other, 130))) continue;
    // Keep the centre lane passable so the run never dead-ends.
    if (bale.y < 820 && bale.y + bale.h > 620) continue;
    bales.push(bale);
    placed += 1;
  }
  return bales;
}

function buildFarmyard(random) {
  const stage = { name: 'FARMYARD', from: 0, to: 1150 };
  const obstacles = scatterHay(random, stage, 7);
  // Fences along the top and bottom, with a wide gate gap in the middle.
  obstacles.push({ x: 0, y: 0, w: 1150, h: 40, kind: 'fence' });
  obstacles.push({ x: 0, y: 1400, w: 1150, h: 40, kind: 'fence' });
  // A pumpkin patch and two trees for cover and colour.
  obstacles.push({ x: 320, y: 1080, w: 150, h: 110, kind: 'pumpkin' });
  obstacles.push({ x: 760, y: 180, w: 70, h: 70, kind: 'tree' });
  obstacles.push({ x: 950, y: 1150, w: 70, h: 70, kind: 'tree' });
  return {
    stage,
    obstacles,
    corn: scatterCorn(random, stage, 14, 5),
    turkeyStart: { x: 120, y: 720 },
    farmerStart: { x: 620, y: 420 },
    waypoints: [
      { x: 300, y: 300 }, { x: 700, y: 1100 }, { x: 980, y: 500 }, { x: 500, y: 900 },
    ],
    gate: null,
  };
}

function buildBarn(random) {
  const stage = { name: 'BARN', from: 1150, to: 2250 };
  const obstacles = scatterHay(random, stage, 8);
  obstacles.push({ x: 1150, y: 0, w: 1100, h: 40, kind: 'fence' });
  obstacles.push({ x: 1150, y: 1400, w: 1100, h: 40, kind: 'fence' });
  // Crates and a feed trough narrow the lanes.
  obstacles.push({ x: 1450, y: 300, w: 110, h: 90, kind: 'crate' });
  obstacles.push({ x: 1750, y: 1050, w: 110, h: 90, kind: 'crate' });
  obstacles.push({ x: 1980, y: 250, w: 150, h: 80, kind: 'crate' });
  obstacles.push({ x: 1300, y: 1250, w: 170, h: 60, kind: 'trough' });
  return {
    stage,
    obstacles,
    corn: scatterCorn(random, stage, 16, 5),
    turkeyStart: null,
    farmerStart: { x: 1700, y: 500 },
    waypoints: [
      { x: 1400, y: 400 }, { x: 1900, y: 1100 }, { x: 2100, y: 600 }, { x: 1600, y: 1000 },
    ],
    gate: null,
  };
}

function buildKitchen(random) {
  const stage = { name: 'KITCHEN', from: 2250, to: 3400 };
  const obstacles = [];
  obstacles.push({ x: 2250, y: 0, w: 1150, h: 40, kind: 'fence' });
  obstacles.push({ x: 2250, y: 1400, w: 1150, h: 40, kind: 'fence' });
  // Two ovens on the top wall with glowing hot zones in front of them.
  const ovens = [
    { x: 2520, y: 40, w: 220, h: 120, kind: 'oven', hot: { x: 2520, y: 160, w: 220, h: 90 } },
    { x: 2980, y: 40, w: 220, h: 120, kind: 'oven', hot: { x: 2980, y: 160, w: 220, h: 90 } },
  ];
  obstacles.push(...ovens);
  // Counters and a big kitchen table block the middle.
  obstacles.push({ x: 2400, y: 700, w: 240, h: 90, kind: 'counter' });
  obstacles.push({ x: 2760, y: 950, w: 260, h: 110, kind: 'table' });
  obstacles.push({ x: 3050, y: 620, w: 200, h: 80, kind: 'counter' });
  obstacles.push({ x: 2620, y: 1180, w: 180, h: 80, kind: 'counter' });
  return {
    stage,
    obstacles,
    ovens,
    corn: scatterCorn(random, stage, 14, 4),
    turkeyStart: null,
    farmerStart: { x: 2900, y: 800 },
    waypoints: [
      { x: 2500, y: 500 }, { x: 3100, y: 1100 }, { x: 2850, y: 700 }, { x: 2350, y: 1100 },
    ],
    gate: { x: 3310, y: 720, width: 60, height: 260 },
  };
}

/** All three stages, laid out left to right, from one seed. */
export function buildStages(seed) {
  const random = mulberry32(seed);
  return [buildFarmyard(random), buildBarn(random), buildKitchen(random)];
}
