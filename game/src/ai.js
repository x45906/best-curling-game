import {
  CENTER_Y,
  HACK_X,
  HOUSE_R,
  HOUSE_X,
  HOUSE_Y,
  STONES_PER_END,
  closestStone,
  stoneDistanceToButton,
} from "./state.js";
import { FRICTION } from "./physics.js";

const ANGLE_ERROR = 0.006;

function jitterAngle(angle) {
  return angle + (Math.random() * 2 - 1) * ANGLE_ERROR;
}

function curlTowardCenter(y) {
  const sign = Math.sign(CENTER_Y - y);
  if (sign !== 0) return sign;
  return Math.random() < 0.5 ? -1 : 1;
}

export function chooseAiShot(state) {
  const redStone = closestStone(state, "red");
  const redDist = redStone ? stoneDistanceToButton(redStone) : Infinity;
  const aiHasStones =
    (state.thrown?.yellow ?? 0) < STONES_PER_END;

  if (redStone && redDist < HOUSE_R && aiHasStones) {
    const angle = Math.atan2(
      redStone.y - CENTER_Y,
      redStone.x - HACK_X,
    );
    return {
      angle: jitterAngle(angle),
      speed: 500 + Math.random() * 24,
      curl: curlTowardCenter(redStone.y),
      kind: "takeout",
    };
  }

  const stonesInPlay = (state.stones ?? []).filter((s) => !s.out).length;

  if (stonesInPlay < 3 && Math.random() < 0.4) {
    const targetX = HOUSE_X - HOUSE_R - 70;
    const targetY = CENTER_Y + (Math.random() * 2 - 1) * 30;
    const dist = Math.hypot(targetX - HACK_X, targetY - CENTER_Y);
    const angle = Math.atan2(targetY - CENTER_Y, targetX - HACK_X);
    return {
      angle: jitterAngle(angle),
      speed: Math.sqrt(2 * FRICTION * dist) * 1.02,
      curl: curlTowardCenter(targetY),
      kind: "guard",
    };
  }

  const offsetAngle = Math.random() * Math.PI * 2;
  const offsetRadius = Math.random() * 34;
  const targetX = HOUSE_X + Math.cos(offsetAngle) * offsetRadius;
  const targetY = HOUSE_Y + Math.sin(offsetAngle) * offsetRadius;
  const dist = Math.hypot(targetX - HACK_X, targetY - CENTER_Y);
  const angle = Math.atan2(targetY - CENTER_Y, targetX - HACK_X);

  return {
    angle: jitterAngle(angle),
    speed: Math.sqrt(2 * FRICTION * dist) * 1.03,
    curl: curlTowardCenter(targetY),
    kind: "draw",
  };
}
