/**
 * Editable reconstruction of the ASCII koi simulation served publicly by
 * https://www.daoho.dev/ (captured in work/exact-reference/0z_ajvj1fydu_.js).
 * This is reconstructed browser code, not the author's original development source.
 * The simulation and rendering equations are retained for visual fidelity. Symbols
 * have been renamed and compressed expression chains expanded for maintenance.
 * Third-party analytics has been removed. No original compiled bundle is loaded.
 *
 * Integration: new PondController(canvas, onStats); setTheme(light); destroy().
 * Mark content with data-koi-avoid for dimming/avoidance; data-koi-ignore disables
 * feeding on controls or other interactive page regions.
 */

let TAU = 2 * Math.PI;
let clamp = (e, t, i) => (e < t ? t : e > i ? i : e);
let randomBetween = (e, t) => e + Math.random() * (t - e);
function smoothstep(edge0, edge1, value) {
  let factor = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return factor * factor * (3 - 2 * factor);
}
function angleDelta(from, to) {
  let delta = (to - from) % TAU;
  if (delta > Math.PI) {
    delta -= TAU;
  }
  if (delta < -Math.PI) {
    delta += TAU;
  }
  return delta;
}
function hashNoise(x, y, seed) {
  let hash =
    Math.imul(0 | x, 0x165667b1) ^
    Math.imul(0 | y, 0x27d4eb2f) ^
    Math.imul(0 | seed, 0x55fdc781);
  hash = Math.imul(hash ^ (hash >>> 13), 0x4bf19f61);
  return ((hash ^= hash >>> 16) >>> 0) / 0x100000000;
}
let KOI_VARIETIES = [
  ["kohaku", 3],
  ["sanke", 2],
  ["tancho", 1],
];
let VARIETY_TOTAL_WEIGHT = KOI_VARIETIES.reduce((e, [, t]) => e + t, 0);
let avoidanceVector = {
  x: 0,
  y: 0,
};
/** Fixed-step simulation of koi, pellets, ripples, schooling and pointer reactions. */
class PondWorld {
  width = 0;
  height = 0;
  time = 0;
  koi = [];
  pellets = [];
  bites = [];
  lastFeed = -1 / 0;
  ripples = [];
  pointer = {
    x: 0,
    y: 0,
    speed: 0,
    active: false,
  };
  avoid = [];
  resize(width, height) {
    let firstResize = 0 === this.width;
    this.width = width;
    this.height = height;
    if (firstResize) {
      this.seed();
    }
  }
  /** Create weighted koi varieties and initialize 20-node articulated spines. */ seed() {
    let { width: width, height: height } = this;
    let baseLength = clamp(0.5 * Math.min(width, height), 170, 420);
    let adultCount = clamp(Math.round((width * height) / 24e4), 3, 6);
    let juvenileCount = 2 * (width >= 1024);
    this.koi = [];
    for (let s = 0; s < adultCount + juvenileCount; s++) {
      let r = s >= adultCount;
      let o =
        baseLength * (r ? randomBetween(0.32, 0.45) : randomBetween(0.6, 1));
      let n = r ? 0.72 : 1;
      let l = randomBetween(0, TAU);
      let h = randomBetween(0.1 * width, 0.9 * width);
      let d = randomBetween(0.1 * height, 0.9 * height);
      let c = new Float32Array(40);
      let p = o / 19;
      for (let e = 0; e < 20; e++) {
        c[2 * e] = h - Math.cos(l) * p * e;
        c[2 * e + 1] = d - Math.sin(l) * p * e;
      }
      this.koi.push({
        id: s + 1,
        variety: (function () {
          let e = Math.random() * VARIETY_TOTAL_WEIGHT;
          for (let [t, i] of KOI_VARIETIES) if ((e -= i) <= 0) return t;
          return "kohaku";
        })(),
        length: o,
        nodes: c,
        heading: l,
        speed: 20,
        phase: randomBetween(0, TAU),
        turn: 0,
        wander: 0,
        curiosity: randomBetween(0.35, 1),
        depth: randomBetween(0.5, n),
        depthTarget: randomBetween(0.5, n),
        depthMax: n,
        nextDive: randomBetween(6, 18),
        nextSurface: randomBetween(3, 14),
        nextWake: randomBetween(0, 2),
        beat: 0,
        rush: 0,
        food: null,
        burstUntil: 0,
        nextBurst: randomBetween(0, 3),
        finPhase: randomBetween(0, TAU),
        startle: 0,
        fleeX: 0,
        fleeY: 0,
        gulp: 0,
      });
    }
  }
  feed(x, y) {
    this.lastFeed = this.time;
    this.ripples.push({
      x: x,
      y: y,
      born: this.time,
      strength: 0.35,
    });
    let pelletCount = Math.min(
      5 + Math.floor(3 * Math.random()),
      24 - this.pellets.length,
    );
    for (let a = 0; a < pelletCount; a++) {
      let i = randomBetween(0, TAU);
      let a = 34 * Math.sqrt(Math.random());
      let r = randomBetween(2, 6);
      this.pellets.push({
        x: x + Math.cos(i) * a * 1.3,
        y: y + Math.sin(i) * a,
        born: this.time,
        landAt: randomBetween(0.15, 0.45),
        landed: false,
        vx: Math.cos(i) * r,
        vy: Math.sin(i) * r,
      });
    }
  }
  step(dt) {
    this.time += dt;
    this.pointer.speed *= Math.exp(-(8 * dt));
    for (let t of this.koi) this.stepKoi(t, dt);
    let now = this.time;
    this.pellets = this.pellets.filter((e) => now - e.born < 14);
    for (let i of this.pellets) {
      if (!i.landed) {
        if (now - i.born < i.landAt) continue;
        i.landed = true;
        this.ripples.push({
          x: i.x,
          y: i.y,
          born: now,
          strength: 0.1,
        });
        for (let e of this.koi) {
          if (650 > Math.hypot(e.nodes[0] - i.x, e.nodes[1] - i.y)) {
            e.rush = 1;
          }
        }
        continue;
      }
      let a = Math.exp(-(0.2 * dt));
      i.vx *= a;
      i.vy *= a;
      i.x += i.vx * dt;
      i.y += i.vy * dt;
    }
    this.ripples = this.ripples.filter((e) => now - e.born < rippleLifetime(e));
    this.bites = this.bites.filter((e) => now - e.born < 0.45);
  }
  /** Combine wander, food, pointer curiosity, flock separation, content avoidance and edge steering before updating the articulated body. */ stepKoi(
    fish,
    dt,
  ) {
    let { width: width, height: height, pointer: pointer, time: now } = this;
    let length = fish.length;
    let nodes = fish.nodes;
    let headX = nodes[0];
    let headY = nodes[1];
    let steerX = Math.cos(fish.heading);
    let steerY = Math.sin(fish.heading);
    fish.wander = clamp(
      fish.wander + (Math.random() - 0.5) * dt * 2.4,
      -0.9,
      0.9,
    );
    steerX += 0.6 * Math.cos(fish.heading + fish.wander);
    steerY += 0.6 * Math.sin(fish.heading + fish.wander);
    let food = this.pickFood(
      fish,
      headX,
      headY,
      Math.max(1.6 * length + 220, 650 * (fish.rush > 0)),
    );
    let pointerDistance = Math.hypot(pointer.x - headX, pointer.y - headY);
    let recentlyFed = now - this.lastFeed < 2;
    if (
      !food &&
      !recentlyFed &&
      pointer.active &&
      pointer.speed > 1100 &&
      pointerDistance < 0.9 * length
    ) {
      fish.startle = 1;
      fish.fleeX = pointer.x;
      fish.fleeY = pointer.y;
    }
    fish.startle = Math.max(0, fish.startle - 0.6 * dt);
    let fleeing = fish.startle > 0.3 && !food;
    let feeding = false;
    let followingPointer = false;
    let foodProximity = 0;
    if (fleeing) {
      let t = headX - fish.fleeX;
      let i = headY - fish.fleeY;
      let a = Math.hypot(t, i) || 1;
      steerX += (t / a) * 4 * fish.startle;
      steerY += (i / a) * 4 * fish.startle;
    } else if (food) {
      let e = food.x - headX;
      let t = food.y - headY;
      let i = Math.hypot(e, t) || 1;
      steerX += (e / i) * 3;
      steerY += (t / i) * 3;
      feeding = true;
      foodProximity = clamp(1 - i / (1.2 * length), 0, 1);
    } else if (pointer.active) {
      let t = pointer.x - headX;
      let i = pointer.y - headY;
      let a = Math.hypot(t, i) || 1;
      if (a < 300) {
        let r = fish.curiosity * (1 - a / 300) * 2.2;
        let s = clamp(a / (0.6 * length), 0, 1);
        steerX += ((t / a) * s - (i / a) * (1 - s)) * r;
        steerY += ((i / a) * s + (t / a) * (1 - s)) * r;
        followingPointer = true;
      }
    }
    for (let t of this.koi) {
      if (t === fish) continue;
      let i = t.nodes[0];
      let a = t.nodes[1];
      if (!(
        Math.abs(i - headX) > 2 * length || Math.abs(a - headY) > 2 * length
      )) {
        for (let e = 0; e < 20; e += 3) {
          let i = headX - t.nodes[2 * e];
          let a = headY - t.nodes[2 * e + 1];
          let r = Math.hypot(i, a);
          let s = (length + t.length) * (food ? 0.12 : 0.28);
          if (r < s && r > 0.001) {
            let e = (1 - r / s) * 2.4;
            steerX += (i / r) * e;
            steerY += (a / r) * e;
          }
        }
        if (!feeding && Math.hypot(i - headX, a - headY) < 1.6 * length) {
          steerX += 0.18 * Math.cos(t.heading);
          steerY += 0.18 * Math.sin(t.heading);
        }
      }
    }
    !(function (e, t, i, a, r) {
      r.x = 0;
      r.y = 0;
      for (let s of e) {
        let e = t - clamp(t, s.left, s.right);
        let o = i - clamp(i, s.top, s.bottom);
        let n = Math.hypot(e, o);
        if (n > a) continue;
        if (n < 0.001) {
          let a = [s.left - t, t - s.right, s.top - i, i - s.bottom];
          let r = a.indexOf(Math.max(...a));
          e = 0 === r ? -1 : +(1 === r);
          o = 2 === r ? -1 : +(3 === r);
          n = 0;
        }
        let l = Math.hypot(e, o) || 1;
        r.x += (e / l) * (1 - n / a);
        r.y += (o / l) * (1 - n / a);
      }
    })(this.avoid, headX, headY, 0.4 * length, avoidanceVector);
    steerX += avoidanceVector.x * (feeding || followingPointer ? 0.5 : 1.8);
    steerY += avoidanceVector.y * (feeding || followingPointer ? 0.5 : 1.8);
    let edgeDistance = Math.max(-headX, headX - width, -headY, headY - height);
    if (edgeDistance > -(0.25 * length)) {
      let e =
        3.5 * clamp((edgeDistance + 0.25 * length) / (0.5 * length), 0, 1);
      let t = width / 2 - headX;
      let r = height / 2 - headY;
      let s = Math.hypot(t, r) || 1;
      steerX += (t / s) * e;
      steerY += (r / s) * e;
    }
    let targetHeading = Math.atan2(steerY, steerX);
    let maxTurn =
      (1 + 0.6 * fish.rush) *
      Math.min(
        fleeing
          ? 3
          : feeding
            ? 1.9 + foodProximity
            : followingPointer
              ? 1.2
              : 0.7,
        (fish.speed / length) * 4,
      ) *
      dt;
    let turn = clamp(
      angleDelta(fish.heading, targetHeading),
      -maxTurn,
      maxTurn,
    );
    fish.heading += turn;
    fish.turn += (turn / dt - fish.turn) * Math.min(1, 3 * dt);
    if (now > fish.nextBurst && now > fish.burstUntil) {
      fish.burstUntil = now + randomBetween(0.7, 1.6);
      fish.nextBurst = fish.burstUntil + randomBetween(1.2, 4);
    }
    let activeBeat = fleeing || feeding || now < fish.burstUntil;
    fish.beat += (!!activeBeat - fish.beat) * Math.min(1, 3 * dt);
    if (fish.beat > 0.6 && fish.depth > 0.65 && now > fish.nextWake) {
      this.ripples.push({
        x: nodes[34],
        y: nodes[35],
        born: now,
        strength: 0.25 + 0.2 * fish.depth,
      });
      fish.nextWake = now + randomBetween(0.8, 1.6) / fish.beat;
    }
    fish.rush = Math.max(0, fish.rush - 0.7 * dt);
    let cruiseSpeed = 12 + 0.05 * length;
    let targetSpeed =
      (1 + 0.8 * fish.rush) *
      (fleeing
        ? 3.2 * cruiseSpeed
        : feeding
          ? cruiseSpeed * (1.9 + foodProximity)
          : activeBeat
            ? cruiseSpeed * (followingPointer ? 1.6 : 1.35)
            : 0.45 * cruiseSpeed);
    fish.speed +=
      (targetSpeed - fish.speed) *
      Math.min(1, dt * (activeBeat ? 1.6 + 3 * fish.rush : 0.35));
    fish.phase += dt * (0.6 + fish.beat * (2.2 + fish.speed / 11));
    fish.finPhase += 2.4 * dt;
    fish.gulp +=
      ((feeding && foodProximity > 0.55 ? 1 : 0) - fish.gulp) *
      Math.min(1, 6 * dt);
    if (now > fish.nextDive) {
      fish.depthTarget = randomBetween(0.5, fish.depthMax);
      fish.nextDive = now + randomBetween(8, 20);
    }
    fish.depth +=
      ((feeding ? 1 : fish.depthTarget) - fish.depth) *
      Math.min(1, dt * (feeding ? 0.8 : 0.15));
    nodes[0] += Math.cos(fish.heading) * fish.speed * dt;
    nodes[1] += Math.sin(fish.heading) * fish.speed * dt;
    let nodeSpacing = length / 19;
    let previousAngle = fish.heading + Math.PI;
    for (let e = 1; e < 20; e++) {
      let t = nodes[(e - 1) * 2];
      let i = nodes[(e - 1) * 2 + 1];
      let a = Math.atan2(nodes[2 * e + 1] - i, nodes[2 * e] - t);
      a = previousAngle + clamp(angleDelta(previousAngle, a), -0.16, 0.16);
      nodes[2 * e] = t + Math.cos(a) * nodeSpacing;
      nodes[2 * e + 1] = i + Math.sin(a) * nodeSpacing;
      previousAngle = a;
    }
    let biteRadius = 0.08 * length + 6;
    let previousPelletCount = this.pellets.length;
    this.pellets = this.pellets.filter(
      (e) =>
        !e.landed ||
        (e.x - nodes[0]) ** 2 + (e.y - nodes[1]) ** 2 > biteRadius * biteRadius,
    );
    if (this.pellets.length < previousPelletCount) {
      this.ripples.push({
        x: nodes[0],
        y: nodes[1],
        born: now,
        strength: 0.6,
      });
      this.bites.push({
        x: nodes[0],
        y: nodes[1],
        born: now,
      });
      fish.nextSurface = now + randomBetween(6, 16);
    } else {
      if (now > fish.nextSurface) {
        this.ripples.push({
          x: nodes[0],
          y: nodes[1],
          born: now,
          strength: 0.3,
        });
        fish.nextSurface = now + randomBetween(8, 20);
      }
    }
  }
  pickFood(fish, x, y, searchRadius) {
    if (fish.food && !this.pellets.includes(fish.food)) {
      fish.food = null;
    }
    let nearest = this.nearestPellet(x, y, searchRadius);
    if (!fish.food) return (fish.food = nearest);
    let targetDistance = Math.hypot(fish.food.x - x, fish.food.y - y);
    if (targetDistance > 1.3 * searchRadius) {
      fish.food = nearest;
    } else {
      if (
        nearest &&
        Math.hypot(nearest.x - x, nearest.y - y) < 0.5 * targetDistance
      ) {
        fish.food = nearest;
      }
    }
    return fish.food;
  }
  nearestPellet(x, y, radius) {
    let nearest = null;
    let closestDistanceSquared = radius * radius;
    for (let i of this.pellets) {
      if (!i.landed) continue;
      let s = (i.x - x) ** 2 + (i.y - y) ** 2;
      if (s < closestDistanceSquared) {
        closestDistanceSquared = s;
        nearest = i;
      }
    }
    return nearest;
  }
}
function rippleLifetime(ripple) {
  return 2.2 + 1.6 * ripple.strength;
}
function bodyHalfWidth(bodyPosition) {
  return bodyPosition < 0.12
    ? 0.11 * Math.pow(Math.sin(((bodyPosition / 0.12) * Math.PI) / 2), 0.55)
    : bodyPosition < 0.3
      ? 0.11 + 0.025 * smoothstep(0.12, 0.3, bodyPosition)
      : 0.033 + 0.102 * (1 - smoothstep(0.3, 0.74, bodyPosition));
}
function hitFin(
  bodyPosition,
  crossPosition,
  finPosition,
  angle,
  radiusX,
  radiusY,
  hit,
) {
  let attachment = 0.85 * bodyHalfWidth(finPosition);
  let cosine = Math.cos(angle);
  let sine = Math.sin(angle);
  let localX = bodyPosition - finPosition;
  let localY = crossPosition - attachment;
  return (
    !(
      ((localX * cosine + localY * sine - radiusX) / radiusX) ** 2 +
        ((-localX * sine + localY * cosine) / radiusY) ** 2 >
      1
    ) &&
    (() => {
      hit.flag = 2;
      hit.du = localX;
      hit.da = localY;
      return true;
    })()
  );
}
let DARK_PALETTE = {
  bg: [26, 25, 33],
  white: [236, 228, 218],
  red: [232, 96, 56],
  black: [92, 90, 108],
  fin: [214, 206, 198],
  eye: [20, 20, 26],
  water: [255, 247, 240],
  shadow: [0, 0, 0],
  shadowAlpha: 0.55,
  pellet: [236, 170, 92],
  alpha: 0.8,
  depthFloor: 0.4,
  tile: [0.68, 0.98],
  hi: [
    [112, 22, 24],
    [168, 34, 28],
    [214, 58, 30],
    [240, 96, 34],
    [250, 138, 52],
    [255, 178, 96],
  ],
  ink: 0.42,
};
let LIGHT_PALETTE = {
  bg: [245, 244, 241],
  white: [112, 108, 104],
  red: [204, 62, 28],
  black: [36, 33, 40],
  fin: [138, 132, 126],
  eye: [24, 22, 26],
  water: [38, 37, 35],
  shadow: [60, 58, 56],
  shadowAlpha: 0.2,
  pellet: [176, 108, 40],
  alpha: 0.9,
  depthFloor: 0.55,
  tile: [0.78, 0.55],
  hi: [
    [138, 24, 22],
    [184, 38, 24],
    [222, 62, 28],
    [238, 100, 38],
    [244, 140, 66],
    [248, 176, 116],
  ],
  ink: 0.45,
};
let BODY_GLYPHS = "t%SX8@#";
let SUBCELL_SAMPLES = [0.25, 0.25, 0.75, 0.25, 0.25, 0.75, 0.75, 0.75];
function directionGlyph(x, y) {
  let length = Math.hypot(x, y) || 1;
  return Math.abs(y) < 0.38 * length
    ? "-"
    : Math.abs(x) < 0.38 * length
      ? "|"
      : x * y > 0
        ? "\\"
        : "/";
}
function valueNoise(x, y, seed) {
  let cellX = Math.floor(x);
  let cellY = Math.floor(y);
  let blendX = smoothstep(0, 1, x - cellX);
  let blendY = smoothstep(0, 1, y - cellY);
  let topLeft = hashNoise(cellX, cellY, seed);
  let topRight = hashNoise(cellX + 1, cellY, seed);
  let bottomLeft = hashNoise(cellX, cellY + 1, seed);
  return (
    topLeft +
    (topRight - topLeft) * blendX +
    (bottomLeft - topLeft) * blendY +
    (topLeft - topRight - bottomLeft + hashNoise(cellX + 1, cellY + 1, seed)) *
      blendX *
      blendY
  );
}
function insideMarking(marking, bodyPosition, crossPosition, distortion) {
  return (
    ((bodyPosition - marking.s) / marking.rs) ** 2 +
      ((crossPosition - marking.v) / marking.rv) ** 2 <
    1 + distortion
  );
}
let packColor = (e) => (e[0] << 16) | (e[1] << 8) | e[2];
let mixColors = (e, t, i) => [
  (e[0] + (t[0] - e[0]) * i) | 0,
  (e[1] + (t[1] - e[1]) * i) | 0,
  (e[2] + (t[2] - e[2]) * i) | 0,
];
let multiplyColor = (e, t) => [
  0 | Math.min(255, e[0] * t),
  0 | Math.min(255, e[1] * t),
  0 | Math.min(255, e[2] * t),
];
/** Canvas 2D ASCII rasterizer with markings, depth, shadows and water wakes. */
class AsciiPondRenderer {
  ctx;
  dpr = 1;
  cw = 8;
  ch = 12;
  cols = 0;
  rows = 0;
  palette = DARK_PALETTE;
  styles = new Map();
  markingCache = new Map();
  fontFamily = "ui-monospace, SFMono-Regular, Menlo, monospace";
  energy = new Float32Array(0);
  energyTmp = new Float32Array(0);
  cellGlyph = new Uint16Array(0);
  cellColor = new Uint32Array(0);
  cellAlpha = new Float32Array(0);
  cellTile = new Uint32Array(0);
  cellTileAlpha = new Float32Array(0);
  cellDim = new Float32Array(0);
  cellShadow = new Uint8Array(0);
  spine = new Float32Array(40);
  arc = new Float32Array(20);
  arcTotal = 1;
  flareLeft = 1;
  flareRight = 1;
  hit = {
    flag: 0,
    across: 1,
    du: 1,
    da: 0,
  };
  hitS = 0;
  hitV = 0;
  hitDist = 0;
  hitTx = 1;
  hitTy = 0;
  hitSeg = 0;
  /** function Object() { [native code] } */ constructor(canvas) {
    let context = canvas.getContext("2d");
    if (!context) throw Error("2D canvas unavailable");
    this.ctx = context;
  }
  setTheme(light) {
    this.palette = light ? LIGHT_PALETTE : DARK_PALETTE;
  }
  resize(width, height, dpr) {
    this.dpr = dpr;
    this.cw = clamp(Math.round(width / 125), 8, 12);
    this.ch = this.cw + 2;
    this.cols = Math.ceil(width / this.cw);
    this.rows = Math.ceil(height / this.ch);
    this.ctx.canvas.width = Math.round(width * dpr);
    this.ctx.canvas.height = Math.round(height * dpr);
    let cellCount = this.cols * this.rows;
    this.energy = new Float32Array(cellCount);
    this.energyTmp = new Float32Array(cellCount);
    this.cellGlyph = new Uint16Array(cellCount);
    this.cellColor = new Uint32Array(cellCount);
    this.cellAlpha = new Float32Array(cellCount);
    this.cellTile = new Uint32Array(cellCount);
    this.cellTileAlpha = new Float32Array(cellCount);
    this.cellDim = new Float32Array(cellCount).fill(1);
    this.cellShadow = new Uint8Array(cellCount);
  }
  setDimBoxes(boxes) {
    let {
      cols: cols,
      rows: rows,
      cw: cellWidth,
      ch: cellHeight,
      cellDim: dim,
    } = this;
    dim.fill(1);
    let fadeDistance = 4 * cellWidth;
    for (let n of boxes) {
      let e = Math.max(0, Math.floor((n.left - fadeDistance) / cellWidth));
      let l = Math.min(
        cols - 1,
        Math.floor((n.right + fadeDistance) / cellWidth),
      );
      let h = Math.max(0, Math.floor((n.top - fadeDistance) / cellHeight));
      let d = Math.min(
        rows - 1,
        Math.floor((n.bottom + fadeDistance) / cellHeight),
      );
      for (let i = h; i <= d; i++)
        for (let h = e; h <= l; h++) {
          let e = h * cellWidth + cellWidth / 2;
          let l = i * cellHeight + cellHeight / 2;
          let d = Math.hypot(
            Math.max(n.left - e, 0, e - n.right),
            Math.max(n.top - l, 0, l - n.bottom),
          );
          let c = i * cols + h;
          dim[c] = Math.min(
            dim[c],
            0.15 + 0.85 * smoothstep(0, fadeDistance, d),
          );
        }
    }
  }
  render(world, dt) {
    let { ctx: context, dpr: dpr, cols: cols } = this;
    if (0 !== cols) {
      this.cellGlyph.fill(0);
      this.cellTileAlpha.fill(0);
      this.cellShadow.fill(0);
      for (let t of [...world.koi].sort((e, t) => e.depth - t.depth))
        this.rasterizeKoi(t, world.time);
      this.depositWake(world);
      this.diffuse(dt);
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, context.canvas.width, context.canvas.height);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.font = `600 ${Math.round(0.72 * this.ch)}px ${this.fontFamily}`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      this.drawShadows();
      this.drawWake();
      this.drawRipples(world);
      this.drawPellets(world);
      this.drawCells();
      this.drawBites(world);
      context.globalAlpha = 1;
    }
  }
  style(packedColor) {
    let cssColor = this.styles.get(packedColor);
    if (!cssColor) {
      cssColor = `rgb(${packedColor >>> 16},${(packedColor >>> 8) & 255},${255 & packedColor})`;
      this.styles.set(packedColor, cssColor);
    }
    return cssColor;
  }
  glyphAt(index, glyph, color, alpha) {
    let { ctx: context, cw: cellWidth, ch: cellHeight, cols: cols } = this;
    context.globalAlpha = alpha;
    context.fillStyle = this.style(packColor(color));
    context.fillText(
      glyph,
      (index % cols) * cellWidth + cellWidth / 2,
      ((index / cols) | 0) * cellHeight + cellHeight / 2,
    );
  }
  cellIndex(x, y) {
    let col = Math.floor(x / this.cw);
    let row = Math.floor(y / this.ch);
    return col < 0 || row < 0 || col >= this.cols || row >= this.rows
      ? -1
      : row * this.cols + col;
  }
  /** Find the nearest body-spine segment, then classify body, eye, fin or mouth coverage. */ sample(
    x,
    y,
    length,
    firstSegment = 0,
    lastSegment = 18,
  ) {
    let { spine: spine, arc: arc } = this;
    let closestDistanceSquared = 1 / 0;
    let bodyPosition = 0;
    let side = 1;
    let tailOvershoot = 0;
    let headOvershoot = 0;
    let perpendicularDistance = 0;
    for (let i = firstSegment; i <= lastSegment; i++) {
      let a = spine[2 * i];
      let r = spine[2 * i + 1];
      let f = spine[(i + 1) * 2] - a;
      let u = spine[(i + 1) * 2 + 1] - r;
      let m = f * f + u * u || 1;
      let g = ((x - a) * f + (y - r) * u) / m;
      let xLocal = clamp(g, 0, 1);
      let yLocal = (x - a - f * xLocal) ** 2 + (y - r - u * xLocal) ** 2;
      if (yLocal < closestDistanceSquared) {
        let s = Math.sqrt(m);
        closestDistanceSquared = yLocal;
        bodyPosition = (arc[i] + xLocal * s) / this.arcTotal;
        side = f * (y - r) - u * (x - a) >= 0 ? 1 : -1;
        tailOvershoot = 18 === i ? Math.max(0, g - 1) * s : 0;
        headOvershoot = 0 === i ? Math.max(0, -g) * s : 0;
        perpendicularDistance = Math.abs(f * (y - r) - u * (x - a)) / s;
        this.hitTx = f / s;
        this.hitTy = u / s;
        this.hitSeg = i;
      }
    }
    let distance = Math.sqrt(closestDistanceSquared);
    this.hitDist = distance;
    this.hitS = bodyPosition;
    this.hitV = distance * side;
    return (function (e, t, i, a, r, s = 0, o = 0) {
      r.flag = 0;
      r.across = 1;
      r.du = 1;
      r.da = 0;
      if (s > 0)
        return (
          !!(s < 0.05 && 0.016 > Math.abs(o - (0.045 + 0.7 * s))) &&
          (() => {
            r.flag = 5;
            return true;
          })()
        );
      let n = bodyHalfWidth(e);
      if (e <= 0.74 && t <= n) {
        let i = t / n;
        r.across = i;
        if (e > 0.055 && e < 0.1 && i > 0.5 && i < 0.85) {
          r.flag = 3;
        } else {
          if (e > 0.28 && e < 0.6 && i < 0.14) {
            r.flag = 4;
          } else {
            r.flag = 1;
          }
        }
        return true;
      }
      if (e > 0.68 && i <= 0) {
        let i = (0.03 + 0.15 * Math.pow(smoothstep(0.7, 1, e), 0.8)) * a;
        if (t <= i && e <= 0.86 + (t / i) * 0.14) {
          r.flag = 2;
          r.da = (t / i) * 0.8;
          return true;
        }
      }
      return (
        hitFin(e, t, 0.19, 0.85 + 0.5 * (a - 1), 0.066 * a, 0.04, r) ||
        hitFin(e, t, 0.47, 0.75, 0.036, 0.018, r)
      );
    })(
      bodyPosition,
      distance / length,
      tailOvershoot / length,
      side > 0 ? this.flareLeft : this.flareRight,
      this.hit,
      headOvershoot / length,
      perpendicularDistance / length,
    );
  }
  skin(fish, bodyPosition, crossPosition, across) {
    let palette = this.palette;
    let normalizedCross = crossPosition / fish.length;
    if (across > 0.9 || bodyPosition > 0.74) return palette.white;
    let distortion =
      (valueNoise(
        14 * bodyPosition + fish.id,
        30 * normalizedCross,
        fish.id + 3,
      ) -
        0.5) *
      0.6;
    let markings = this.markings(fish);
    for (let e of markings.black)
      if (insideMarking(e, bodyPosition, normalizedCross, distortion))
        return palette.black;
    for (let e of markings.red)
      if (insideMarking(e, bodyPosition, normalizedCross, distortion))
        return palette.red;
    return palette.white;
  }
  markings(fish) {
    let markings = this.markingCache.get(fish.id);
    if (!markings) {
      markings = (function (e) {
        let t = (t) => hashNoise(e.id, t, 41);
        if ("tancho" === e.variety)
          return {
            red: [
              {
                s: 0.11,
                v: 0,
                rs: 0.05,
                rv: 0.055,
              },
            ],
            black: [],
          };
        let i = [];
        if (0.75 > t(0)) {
          i.push({
            s: 0.1,
            v: (t(1) - 0.5) * 0.03,
            rs: 0.055 + 0.03 * t(2),
            rv: 0.11,
          });
        }
        let a = 2 + Math.floor(2 * t(3));
        for (let e = 0; e < a; e++) {
          let r = 0.42 / a;
          i.push({
            s: 0.25 + r * (e + 0.5) + (t(10 + e) - 0.5) * r * 0.3,
            v: (t(20 + e) - 0.5) * 0.05,
            rs: r * (0.32 + 0.12 * t(30 + e)),
            rv: 0.09 + 0.05 * t(40 + e),
          });
        }
        let r = [];
        if ("sanke" === e.variety) {
          let e = 4 + Math.floor(3 * t(50));
          for (let i = 0; i < e; i++)
            r.push({
              s: 0.24 + 0.44 * t(60 + i),
              v: (t(70 + i) - 0.5) * 0.16,
              rs: 0.022,
              rv: 0.026,
            });
        }
        return {
          red: i,
          black: r,
        };
      })(fish);
      this.markingCache.set(fish.id, markings);
    }
    return markings;
  }
  /** Rasterize a fish into ASCII cells, including subcell antialiasing and deterministic color markings. */ rasterizeKoi(
    fish,
    now,
  ) {
    let {
      spine: spine,
      arc: arc,
      cw: cellWidth,
      ch: cellHeight,
      cols: cols,
      rows: rows,
      cellGlyph: glyphs,
      cellColor: colors,
      cellAlpha: alphas,
      cellTile: tiles,
      cellTileAlpha: tileAlphas,
      palette: palette,
    } = this;
    let length = fish.length;
    let nodes = fish.nodes;
    let swimAmplitude = 0.2 + 1.1 * fish.beat;
    for (let t = 0; t < 20; t++) {
      let a = t / 19;
      let r = Math.max(0, t - 1);
      let s = Math.min(19, t + 1);
      let o = nodes[2 * r] - nodes[2 * s];
      let n = nodes[2 * r + 1] - nodes[2 * s + 1];
      let l = Math.hypot(o, n) || 1;
      o /= l;
      n /= l;
      let h =
        0.04 *
        length *
        (0.05 + 0.95 * Math.pow(a, 2.2)) *
        swimAmplitude *
        Math.sin(fish.phase - 4.6 * a);
      spine[2 * t] = nodes[2 * t] - n * h;
      spine[2 * t + 1] = nodes[2 * t + 1] + o * h;
    }
    arc[0] = 0;
    for (let e = 1; e < 20; e++)
      arc[e] =
        arc[e - 1] +
        Math.hypot(
          spine[2 * e] - spine[(e - 1) * 2],
          spine[2 * e + 1] - spine[(e - 1) * 2 + 1],
        );
    this.arcTotal = arc[19] || 1;
    let finBase = 1 - 0.25 * fish.beat;
    let finOscillation = 0.18 * (1 - fish.beat) * Math.sin(fish.finPhase);
    let turnFlare = clamp(0.6 * fish.turn, -0.35, 0.35);
    this.flareLeft = finBase + finOscillation - turnFlare;
    this.flareRight = finBase - finOscillation + turnFlare;
    let minX = 1 / 0;
    let minY = 1 / 0;
    let maxX = -1 / 0;
    let maxY = -1 / 0;
    for (let e = 0; e < 20; e++) {
      minX = Math.min(minX, spine[2 * e]);
      maxX = Math.max(maxX, spine[2 * e]);
      minY = Math.min(minY, spine[2 * e + 1]);
      maxY = Math.max(maxY, spine[2 * e + 1]);
    }
    let padding = 0.26 * length;
    let firstCol = Math.max(0, Math.floor((minX - padding) / cellWidth));
    let lastCol = Math.min(cols - 1, Math.floor((maxX + padding) / cellWidth));
    let firstRow = Math.max(0, Math.floor((minY - padding) / cellHeight));
    let lastRow = Math.min(rows - 1, Math.floor((maxY + padding) / cellHeight));
    if (firstCol > lastCol || firstRow > lastRow) return;
    let cellDiagonal = Math.hypot(cellWidth, cellHeight);
    let shadowOffsetX =
      Math.round((0.07 * length * fish.depth) / cellWidth) + 1;
    let shadowOffsetY =
      Math.round((0.05 * length * fish.depth) / cellHeight) + 1;
    let depthAlpha =
      palette.alpha *
      (palette.depthFloor + (1 - palette.depthFloor) * fish.depth);
    let [tileLow, tileHigh] = palette.tile;
    let hit = this.hit;
    for (let i = firstRow; i <= lastRow; i++)
      for (let a = firstCol; a <= lastCol; a++) {
        let m = a * cellWidth;
        let g = i * cellHeight;
        let x = this.sample(m + cellWidth / 2, g + cellHeight / 2, length);
        if (
          !x &&
          this.hitDist >
            length * (this.hitS > 0.4 && this.hitS < 0.62 ? 0.15 : 0.25) +
              cellDiagonal
        ) {
          a += Math.max(
            0,
            Math.floor(
              (this.hitDist - 0.25 * length - cellDiagonal) / cellWidth,
            ),
          );
          continue;
        }
        let y = Math.max(0, this.hitSeg - 2);
        let M = Math.min(18, this.hitSeg + 2);
        let { flag: w, across: b } = hit;
        let k = this.hitS;
        let j = this.hitV;
        let S = this.hitTx;
        let T = this.hitTy;
        let C = +!!x;
        let P = 0;
        let N = 0;
        let K =
          x &&
          2 !== w &&
          5 !== w &&
          k > 0.04 &&
          k < 0.72 &&
          bodyHalfWidth(k) * length - this.hitDist > 0.35 * cellDiagonal;
        if (K) {
          C = 5;
        }
        for (let e = 0; !K && e < SUBCELL_SAMPLES.length; e += 2) {
          if (
            this.sample(
              m + SUBCELL_SAMPLES[e] * cellWidth,
              g + SUBCELL_SAMPLES[e + 1] * cellHeight,
              length,
              y,
              M,
            )
          ) {
            P += (SUBCELL_SAMPLES[e] - 0.5) * cellWidth;
            N += (SUBCELL_SAMPLES[e + 1] - 0.5) * cellHeight;
            if (0 === C) {
              ({ flag: w, across: b } = hit);
              k = this.hitS;
              j = this.hitV;
              S = this.hitTx;
              T = this.hitTy;
            }
            C++;
          }
        }
        if (0 === C) continue;
        this.hitTx = S;
        this.hitTy = T;
        let X = C / 5;
        let V = j >= 0 ? 1 : -1;
        let Y = i * cols + a;
        let J =
          (0xffffffff *
            hashNoise(
              Math.round(90 * k),
              Math.round(j / (0.8 * cellWidth)),
              fish.id,
            )) >>>
          0;
        let H = x && X >= 0.6;
        let Q = " ";
        let Z = palette.fin;
        let ee = depthAlpha;
        let et = null;
        let ei = 0;
        if (5 === w) {
          Q = directionGlyph(-S - V * T * 0.7, -T + V * S * 0.7);
          Z = multiplyColor(
            mixColors(palette.bg, palette.fin, 0.9),
            palette.ink + 0.3,
          );
        } else if (3 === w && H) {
          et = mixColors(palette.bg, palette.eye, 0.85);
          ei = depthAlpha;
          Q = "o";
          Z = mixColors(palette.bg, palette.white, 0.9);
        } else if (2 === w) {
          et = mixColors(palette.bg, palette.fin, 0.55);
          ei = 0.45 * depthAlpha * X;
          if (J % 2 == 0) {
            Q = ".";
            ee *= 0.6 * X;
          }
        } else {
          let s = this.skin(fish, k, j, b);
          let l = V * (0.6 * T - 0.8 * S) * b;
          let h = clamp(0.22 + 0.5 * Math.sqrt(1 - b * b) + 0.18 * l, 0, 1);
          if (s === palette.red) {
            let i = (hashNoise(fish.id, 5, 17) - 0.5) * 0.3;
            let a =
              (valueNoise(9 * k + fish.id, (j / length) * 18, fish.id + 21) -
                0.5) *
              0.25;
            let r =
              Math.max(0, Math.sin(11 * k - 1.8 * now + fish.id) - 0.7) / 0.3;
            et = (function (e, t) {
              let i = clamp(t, 0, 1) * (e.length - 1);
              let a = Math.min(e.length - 2, Math.floor(i));
              return mixColors(e[a], e[a + 1], i - a);
            })(palette.hi, 0.15 + 0.8 * h + i + a + 0.35 * r);
          } else
            et = mixColors(palette.bg, s, tileLow + (tileHigh - tileLow) * h);
          if (5 === C) {
            let r = a + shadowOffsetX;
            let l = i + shadowOffsetY;
            if (r < cols && l < rows) {
              this.cellShadow[l * cols + r] = 1;
            }
            ei = depthAlpha;
            if (k < 0.035 && b < 0.6 && fish.gulp > 0.5) {
              Q = "o";
              Z = palette.eye;
            } else {
              Q =
                BODY_GLYPHS[
                  clamp(
                    Math.round((1 - h) * 4) + ((J >>> 4) % 3),
                    0,
                    BODY_GLYPHS.length - 1,
                  )
                ];
              Z = multiplyColor(et, palette.ink);
              if (s === palette.white) {
                ee *= 0.6;
              }
              let e = Math.floor(1.4 * now + (J % 997) / 97);
              if (0.03 > hashNoise(J, e, 7)) {
                et = mixColors(et, palette.bg, 0.45);
              }
            }
          } else {
            ei = depthAlpha * X * 0.55;
            if (Math.hypot(P, N) > 0.2 * cellWidth && J % 3 == 0) {
              Q = ".";
              Z = multiplyColor(et, palette.ink);
            }
          }
        }
        if (" " !== Q || 0 !== ei) {
          tiles[Y] = et ? packColor(et) : 0;
          tileAlphas[Y] = ei;
          glyphs[Y] = Q.charCodeAt(0);
          colors[Y] = packColor(Z);
          alphas[Y] = ee;
        }
      }
  }
  drawCells() {
    let {
      ctx: context,
      cw: cellWidth,
      ch: cellHeight,
      cols: cols,
      cellGlyph: glyphs,
      cellColor: colors,
      cellAlpha: alphas,
      cellTile: tiles,
      cellTileAlpha: tileAlphas,
      cellDim: dim,
    } = this;
    for (let d = 0; d < glyphs.length; d++) {
      let c = glyphs[d];
      if (!c) continue;
      let p = (d % cols) * cellWidth;
      let f = ((d / cols) | 0) * cellHeight;
      if (tileAlphas[d] > 0) {
        context.globalAlpha = tileAlphas[d] * dim[d];
        context.fillStyle = this.style(tiles[d]);
        context.fillRect(p + 1, f + 1, cellWidth - 1, cellHeight - 1);
      }
      if (32 !== c) {
        context.globalAlpha = alphas[d] * dim[d];
        context.fillStyle = this.style(colors[d]);
        context.fillText(
          String.fromCharCode(c),
          p + cellWidth / 2,
          f + cellHeight / 2 + 1,
        );
      }
    }
  }
  depositWake(world) {
    let { energy: energy } = this;
    for (let i of world.koi)
      for (let e = 16; e < 20; e++) {
        let a = this.cellIndex(i.nodes[2 * e], i.nodes[2 * e + 1]);
        if (a >= 0) {
          energy[a] = Math.min(1.5, energy[a] + 0.035 + 0.0012 * i.speed);
        }
      }
    if (world.pointer.active) {
      let i = this.cellIndex(world.pointer.x, world.pointer.y);
      if (i >= 0) {
        energy[i] = Math.min(1.5, energy[i] + 0.12);
      }
    }
  }
  diffuse(dt) {
    let {
      cols: cols,
      rows: rows,
      energy: energy,
      energyTmp: nextEnergy,
    } = this;
    let decay = Math.exp(-(1.1 * dt));
    for (let e = 0; e < rows; e++)
      for (let o = 0; o < cols; o++) {
        let n = e * cols + o;
        let l = o > 0 ? energy[n - 1] : energy[n];
        let h = o < cols - 1 ? energy[n + 1] : energy[n];
        let d = e > 0 ? energy[n - cols] : energy[n];
        let c = e < rows - 1 ? energy[n + cols] : energy[n];
        nextEnergy[n] = (4 * energy[n] + l + h + d + c) * 0.125 * decay;
      }
    this.energy = nextEnergy;
    this.energyTmp = energy;
  }
  drawShadows() {
    let {
      cellShadow: shadows,
      cellGlyph: glyphs,
      cellDim: dim,
      palette: palette,
    } = this;
    for (let r = 0; r < shadows.length; r++) {
      if (shadows[r] && !glyphs[r]) {
        this.glyphAt(r, ":", palette.shadow, palette.shadowAlpha * dim[r]);
      }
    }
  }
  drawWake() {
    let {
      energy: energy,
      cellGlyph: glyphs,
      cellShadow: shadows,
      palette: palette,
    } = this;
    for (let r = 0; r < energy.length; r++) {
      let s = energy[r];
      if (!(s < 0.22 || glyphs[r] || shadows[r])) {
        this.glyphAt(
          r,
          s > 0.5 ? "-" : ".",
          palette.water,
          0.35 * Math.min(1, (s - 0.22) * 1.4),
        );
      }
    }
  }
  drawRipples(world) {
    let {
      cw: cellWidth,
      ch: cellHeight,
      cols: cols,
      rows: rows,
      cellGlyph: glyphs,
      palette: palette,
    } = this;
    for (let n of world.ripples) {
      let l = world.time - n.born;
      let h = Math.pow(1 - l / rippleLifetime(n), 1.5) * n.strength;
      for (let e = 0; e < 2; e++) {
        let d = 52 * Math.max(0, l - 0.45 * e) * (0.7 + 0.5 * n.strength);
        if (d < 2) continue;
        let c = 0.6 * cellWidth;
        let p = Math.max(0, Math.floor((n.x - d - cellWidth) / cellWidth));
        let f = Math.min(
          cols - 1,
          Math.floor((n.x + d + cellWidth) / cellWidth),
        );
        let u = Math.max(0, Math.floor((n.y - d - cellHeight) / cellHeight));
        let m = Math.min(
          rows - 1,
          Math.floor((n.y + d + cellHeight) / cellHeight),
        );
        let g = h * (0 === e ? 0.55 : 0.3);
        for (let r = u; r <= m; r++)
          for (let l = p; l <= f; l++) {
            let h = r * cols + l;
            if (glyphs[h]) continue;
            let p = l * cellWidth + cellWidth / 2 - n.x;
            let f = r * cellHeight + cellHeight / 2 - n.y;
            if (Math.abs(Math.hypot(p, f) - d) > c) continue;
            let u = 1 === e ? "." : directionGlyph(-f, p);
            this.glyphAt(h, u, palette.water, g);
          }
      }
    }
  }
  drawBites(world) {
    let { palette: palette } = this;
    for (let i of world.bites) {
      let a = this.cellIndex(i.x, i.y);
      if (a < 0) continue;
      let r = (world.time - i.born) / 0.45;
      let s = r < 0.35 ? "*" : r < 0.7 ? "+" : ".";
      this.glyphAt(
        a,
        s,
        palette.pellet,
        Math.min(1, 1.6 * palette.alpha) * (1 - r * r),
      );
    }
  }
  drawPellets(world) {
    let { cellGlyph: glyphs, palette: palette, ch: cellHeight } = this;
    for (let r of world.pellets) {
      let s = world.time - r.born;
      if (!r.landed) {
        let e = s / r.landAt;
        let o = this.cellIndex(r.x, r.y - (1 - e) * cellHeight * 1.5);
        if (o < 0 || glyphs[o]) continue;
        this.glyphAt(
          o,
          e < 0.5 ? "'" : ".",
          palette.pellet,
          palette.alpha * (0.5 + 0.4 * e),
        );
        continue;
      }
      let o = this.cellIndex(r.x, r.y);
      if (o < 0 || glyphs[o]) continue;
      let n = smoothstep(9, 14, s);
      let l = 0.8 + 0.2 * Math.sin(3 * s + r.x);
      this.glyphAt(
        o,
        n > 0.55 ? "." : "o",
        palette.pellet,
        palette.alpha * l * (1 - 0.85 * n),
      );
    }
  }
}
let FIXED_TIMESTEP = 1 / 60;
/** Owns browser observers, animation and event listeners; destroy() releases them all. */
class PondController {
  canvas;
  onStats;
  world;
  renderer;
  raf;
  last;
  acc;
  frames;
  lastPointerTime;
  reported;
  visible;
  disposed;
  reducedMotion;
  resizeObserver;
  intersectionObserver;
  /** function Object() { [native code] } */ constructor(canvas, onStats) {
    this.canvas = canvas;
    this.onStats = onStats;
    this.world = new PondWorld();
    this.raf = 0;
    this.last = 0;
    this.acc = 0;
    this.frames = 0;
    this.lastPointerTime = 0;
    this.reported = {
      koi: -1,
      pellets: -1,
    };
    this.visible = true;
    this.disposed = false;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.intersectionObserver = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.schedule();
    });
    this.schedule = () => {
      cancelAnimationFrame(this.raf);
      if (!this.disposed && this.visible) {
        if (this.reducedMotion.matches) return void this.drawStill();
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.frame);
      }
    };
    this.frame = (e) => {
      let t = Math.min(0.1, (e - this.last) / 1e3);
      this.last = e;
      this.acc += t;
      let i = 0;
      for (; this.acc >= FIXED_TIMESTEP && i < 4;) {
        this.world.step(FIXED_TIMESTEP);
        this.acc -= FIXED_TIMESTEP;
        i++;
      }
      if (4 === i) {
        this.acc = 0;
      }
      if (++this.frames % 30 == 0) {
        this.measureContent();
      }
      this.renderer.render(this.world, t);
      this.report();
      this.raf = requestAnimationFrame(this.frame);
    };
    this.onPointerMove = (e) => {
      let { x: t, y: i, inside: a } = this.toLocal(e);
      let r = this.world.pointer;
      let s = Math.max(1, e.timeStamp - this.lastPointerTime) / 1e3;
      let o = Math.hypot(t - r.x, i - r.y) / s;
      r.speed += (Math.min(o, 5e3) - r.speed) * 0.5;
      this.lastPointerTime = e.timeStamp;
      r.x = t;
      r.y = i;
      r.active = a && "touch" !== e.pointerType;
    };
    this.onClick = (e) => {
      if (
        this.reducedMotion.matches ||
        e
          .composedPath()
          .some(
            (e) =>
              e instanceof Element &&
              e.matches(
                "a, button, input, textarea, select, label, [role='button'], [data-koi-ignore]",
              ),
          ) ||
        window.getSelection()?.toString()
      )
        return;
      let { x: t, y: i, inside: a } = this.toLocal(e);
      if (a) {
        this.world.feed(t, i);
        this.report();
      }
    };
    this.onPointerLeave = () => {
      this.world.pointer.active = false;
      this.world.pointer.speed = 0;
    };
    this.renderer = new AsciiPondRenderer(canvas);
    this.resizeObserver.observe(canvas);
    this.intersectionObserver.observe(canvas);
    this.reducedMotion.addEventListener("change", this.schedule);
    window.addEventListener("pointermove", this.onPointerMove, {
      passive: true,
    });
    window.addEventListener("click", this.onClick);
    document.documentElement.addEventListener(
      "pointerleave",
      this.onPointerLeave,
    );
    window.addEventListener("blur", this.onPointerLeave);
    this.resize();
    this.schedule();
  }
  destroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.intersectionObserver.disconnect();
    this.reducedMotion.removeEventListener("change", this.schedule);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("click", this.onClick);
    document.documentElement.removeEventListener(
      "pointerleave",
      this.onPointerLeave,
    );
    window.removeEventListener("blur", this.onPointerLeave);
  }
  setTheme(light) {
    this.renderer.setTheme(light);
    if (this.reducedMotion.matches) {
      this.drawStill();
    }
  }
  resize() {
    let bounds = this.canvas.getBoundingClientRect();
    if (!(bounds.width < 1 || bounds.height < 1)) {
      this.renderer.resize(
        bounds.width,
        bounds.height,
        Math.min(window.devicePixelRatio || 1, 2),
      );
      this.world.resize(bounds.width, bounds.height);
      this.measureContent();
      this.report();
      if (this.reducedMotion.matches) {
        this.drawStill();
      }
    }
  }
  report() {
    let koi = this.world.koi.length;
    let pellets = this.world.pellets.length;
    if (koi !== this.reported.koi || pellets !== this.reported.pellets) {
      this.reported = {
        koi: koi,
        pellets: pellets,
      };
      this.onStats(this.reported);
    }
  }
  schedule;
  /** Dim and gently avoid page elements marked data-koi-avoid. */ measureContent() {
    let canvasBounds = this.canvas.getBoundingClientRect();
    let boxes = (function (e) {
      let t = [];
      for (let i of [...e].sort((e, t) => e.top - t.top)) {
        let e = t.find(
          (e) =>
            i.top - e.bottom < 160 &&
            i.left - e.right < 160 &&
            e.left - i.right < 160,
        );
        if (!e) {
          t.push({
            ...i,
          });
          continue;
        }
        e.left = Math.min(e.left, i.left);
        e.right = Math.max(e.right, i.right);
        e.bottom = Math.max(e.bottom, i.bottom);
      }
      return t;
    })(
      Array.from(document.querySelectorAll("[data-koi-avoid]"), (e) =>
        e.getBoundingClientRect(),
      )
        .filter((e) => e.width > 0 && e.height > 0)
        .map((t) => ({
          left: t.left - canvasBounds.left,
          top: t.top - canvasBounds.top,
          right: t.right - canvasBounds.left,
          bottom: t.bottom - canvasBounds.top,
        })),
    );
    this.renderer.setDimBoxes(boxes);
    this.world.avoid = boxes;
  }
  frame;
  /** Settle the initial pose and draw once for prefers-reduced-motion. */ drawStill() {
    if (this.world.time < 4)
      for (let e = 0; e < 240; e++) this.world.step(FIXED_TIMESTEP);
    this.measureContent();
    this.renderer.render(this.world, FIXED_TIMESTEP);
    this.report();
  }
  toLocal(event) {
    let bounds = this.canvas.getBoundingClientRect();
    let x = event.clientX - bounds.left;
    let y = event.clientY - bounds.top;
    return {
      x: x,
      y: y,
      inside: x >= 0 && y >= 0 && x <= bounds.width && y <= bounds.height,
    };
  }
  onPointerMove;
  onClick;
  onPointerLeave;
}
export { PondWorld, AsciiPondRenderer, PondController };
