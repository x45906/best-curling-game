export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const SHEET = { x: 70, y: 96, w: 1140, h: 568 };
export const HACK_X = 175;
export const CENTER_Y = 380;
export const HOUSE_X = 1045;
export const HOUSE_Y = 380;
export const HOUSE_R = 112;
export const RING_RADII = [112, 76, 40, 13];
export const STONE_R = 15;
export const HOG_X = 330;
export const BACK_X = 1185;
export const ENDS_TOTAL = 4;
export const STONES_PER_END = 8;
export const TEAMS = ["red", "yellow"];
export const SWEEP_STAMINA_SECONDS = 3.5;
export const LANE_RADIUS = 22;
export const MAX_LANE_POINTS = 720;

export function createMatch() {
  return {
    end: 1,
    scores: { red: 0, yellow: 0 },
    hammer: "yellow",
    stones: [],
    thrown: { red: 0, yellow: 0 },
    turn: "red",
    phase: "aiming",
    message: "Drag to throw.",
    paused: false,
    muted: false,
    curl: 0,
    sweeping: false,
    brushTrail: [],
    lanes: [],
    whoaTimer: 0,
    whoaTeam: "red",
    winner: null,
    lastEndResult: null,
  };
}

export function resetEnd(state) {
  state.stones = [];
  state.thrown = { red: 0, yellow: 0 };
  state.brushTrail = [];
  state.lanes = [];
  state.whoaTimer = 0;
  state.turn = state.hammer === "red" ? "yellow" : "red";
  state.phase = "aiming";
  state.curl = 0;
  state.sweeping = false;
  state.message = "Drag to throw.";
  return state;
}

export function stoneDistanceToButton(stone) {
  return Math.hypot(stone.x - HOUSE_X, stone.y - HOUSE_Y);
}

export function closestStone(state, team) {
  let best = null;
  let bestDist = Infinity;
  for (const stone of state.stones) {
    if (stone.team !== team) continue;
    const dist = stoneDistanceToButton(stone);
    if (dist < bestDist) {
      bestDist = dist;
      best = stone;
    }
  }
  return best;
}

export function scoreEnd(state) {
  const eligible = state.stones.filter(
    (stone) => stoneDistanceToButton(stone) <= HOUSE_R + STONE_R,
  );
  if (eligible.length === 0) return { team: null, points: 0 };

  let redBest = Infinity;
  let yellowBest = Infinity;
  for (const stone of eligible) {
    const dist = stoneDistanceToButton(stone);
    if (stone.team === "red" && dist < redBest) redBest = dist;
    if (stone.team === "yellow" && dist < yellowBest) yellowBest = dist;
  }

  if (redBest === Infinity && yellowBest === Infinity) {
    return { team: null, points: 0 };
  }

  let team;
  let opponentBest;
  if (redBest < yellowBest) {
    team = "red";
    opponentBest = yellowBest;
  } else if (yellowBest < redBest) {
    team = "yellow";
    opponentBest = redBest;
  } else {
    return { team: null, points: 0 };
  }

  let points = 0;
  for (const stone of eligible) {
    if (stone.team !== team) continue;
    if (stoneDistanceToButton(stone) < opponentBest) points += 1;
  }

  return points > 0 ? { team, points } : { team: null, points: 0 };
}
