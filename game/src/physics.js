import { BACK_X, LANE_RADIUS, SHEET, STONE_R } from "./state.js";

export const FRICTION = 52;

const RESTITUTION = 0.92;
const MIN_SPEED = 4;
const CURL_FACTOR = 0.012;
const SWEEP_FRICTION_SCALE = 0.55;
const SWEEP_CURL_SCALE = 0.4;
const POLISH_FRICTION_SCALE = 0.76;
const POLISH_CURL_SCALE = 0.82;

function onPolishedLane(state, x, y) {
  const lanes = state.lanes;
  if (!Array.isArray(lanes) || lanes.length === 0) return false;
  const r2 = LANE_RADIUS * LANE_RADIUS;
  for (let i = 0; i < lanes.length; i += 1) {
    const point = lanes[i];
    const dx = x - point.x;
    const dy = y - point.y;
    if (dx * dx + dy * dy <= r2) return true;
  }
  return false;
}

function isOut(x, y) {
  return y < SHEET.y || y > SHEET.y + SHEET.h || x > BACK_X + STONE_R;
}

function markOut(stone) {
  if (isOut(stone.x, stone.y)) {
    stone.out = true;
    stone.vx = 0;
    stone.vy = 0;
    return true;
  }
  return false;
}

function moveStone(stone, dt, frictionScale, curlScale) {
  let vx = stone.vx ?? 0;
  let vy = stone.vy ?? 0;
  let speed = Math.hypot(vx, vy);

  if (speed < MIN_SPEED) {
    stone.vx = 0;
    stone.vy = 0;
    return;
  }

  const friction = FRICTION * frictionScale;
  const curl = (stone.curl ?? 0) * curlScale;
  const lateral = speed * curl * CURL_FACTOR;

  let nextVx = vx + (-vy / speed) * lateral * dt;
  let nextVy = vy + (vx / speed) * lateral * dt;
  let nextSpeed = Math.hypot(nextVx, nextVy);

  if (nextSpeed < MIN_SPEED) {
    nextVx = 0;
    nextVy = 0;
  } else {
    const slowed = nextSpeed - friction * dt;
    if (slowed < MIN_SPEED) {
      nextVx = 0;
      nextVy = 0;
    } else {
      const scale = slowed / nextSpeed;
      nextVx *= scale;
      nextVy *= scale;
    }
  }

  stone.vx = nextVx;
  stone.vy = nextVy;
  stone.x += nextVx * dt;
  stone.y += nextVy * dt;
}

function resolveCollisions(stones, events) {
  for (let i = 0; i < stones.length; i += 1) {
    const a = stones[i];
    if (a.out) continue;

    for (let j = i + 1; j < stones.length; j += 1) {
      const b = stones[j];
      if (b.out) continue;

      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      const minDist = 2 * STONE_R;

      if (dist >= minDist) continue;

      let nx;
      let ny;
      if (dist === 0) {
        nx = 1;
        ny = 0;
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }

      const overlap = minDist - dist;
      a.x -= nx * overlap * 0.5;
      a.y -= ny * overlap * 0.5;
      b.x += nx * overlap * 0.5;
      b.y += ny * overlap * 0.5;

      const avx = a.vx ?? 0;
      const avy = a.vy ?? 0;
      const bvx = b.vx ?? 0;
      const bvy = b.vy ?? 0;
      const relVx = bvx - avx;
      const relVy = bvy - avy;
      const normalSpeed = relVx * nx + relVy * ny;

      events.push({ type: "collision", strength: Math.abs(normalSpeed) });

      if (normalSpeed < 0) {
        const impulse = ((1 + RESTITUTION) / 2) * normalSpeed;
        a.vx = avx + impulse * nx;
        a.vy = avy + impulse * ny;
        b.vx = bvx - impulse * nx;
        b.vy = bvy - impulse * ny;
      }

      markOut(a);
      markOut(b);
    }
  }
}

export function stepStones(state, dt) {
  const events = [];
  const stones = state.stones ?? [];

  for (const stone of stones) {
    if (stone.out) {
      stone.vx = 0;
      stone.vy = 0;
      continue;
    }

    const stamina = stone.sweepStamina ?? 1;
    const swept =
      state.sweeping === true &&
      state.activeStone === stone &&
      stamina > 0;
    const polished = onPolishedLane(state, stone.x, stone.y);

    let frictionScale = 1;
    let curlScale = 1;
    if (swept) {
      frictionScale *= SWEEP_FRICTION_SCALE;
      curlScale *= SWEEP_CURL_SCALE;
    }
    if (polished) {
      frictionScale *= POLISH_FRICTION_SCALE;
      curlScale *= POLISH_CURL_SCALE;
    }

    moveStone(stone, dt, frictionScale, curlScale);

    markOut(stone);
  }

  resolveCollisions(stones, events);

  const allStopped = stones.every((stone) => {
    if (stone.out) return true;
    return Math.hypot(stone.vx ?? 0, stone.vy ?? 0) < MIN_SPEED;
  });

  return { events, allStopped };
}

export function predictPath(x, y, angle, speed, curl) {
  const points = [{ x, y }];
  const dt = 0.08;
  const maxTime = 6;
  let px = x;
  let py = y;
  let vx = Math.cos(angle) * speed;
  let vy = Math.sin(angle) * speed;

  const steps = Math.round(maxTime / dt);
  for (let i = 0; i < steps; i += 1) {
    const currentSpeed = Math.hypot(vx, vy);
    if (currentSpeed < MIN_SPEED) break;

    const lateral = currentSpeed * (curl ?? 0) * CURL_FACTOR;
    let nextVx = vx + (-vy / currentSpeed) * lateral * dt;
    let nextVy = vy + (vx / currentSpeed) * lateral * dt;
    let nextSpeed = Math.hypot(nextVx, nextVy);

    if (nextSpeed < MIN_SPEED) {
      nextVx = 0;
      nextVy = 0;
    } else {
      const slowed = nextSpeed - FRICTION * dt;
      if (slowed < MIN_SPEED) {
        nextVx = 0;
        nextVy = 0;
      } else {
        const scale = slowed / nextSpeed;
        nextVx *= scale;
        nextVy *= scale;
      }
    }

    vx = nextVx;
    vy = nextVy;
    px += vx * dt;
    py += vy * dt;
    points.push({ x: px, y: py });

    if (isOut(px, py)) break;
    if (vx === 0 && vy === 0) break;
  }

  return points;
}

export function stoppingDistance(speed) {
  return (speed * speed) / (2 * FRICTION);
}
