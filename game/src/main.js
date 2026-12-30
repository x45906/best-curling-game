import {
  createMatch,
  resetEnd,
  scoreEnd,
  HACK_X,
  CENTER_Y,
  HOUSE_X,
  HOUSE_Y,
  HOUSE_R,
  STONE_R,
  HOG_X,
  STONES_PER_END,
  ENDS_TOTAL,
  SWEEP_STAMINA_SECONDS,
  MAX_LANE_POINTS,
} from "./state.js";
import { stepStones, stoppingDistance } from "./physics.js";
import { chooseAiShot } from "./ai.js";
import { createSoundEngine } from "./audio.js";
import { drawScene } from "./render.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  endLabel: document.getElementById("endLabel"),
  scoreLabel: document.getElementById("scoreLabel"),
  hammerLabel: document.getElementById("hammerLabel"),
  stonesLabel: document.getElementById("stonesLabel"),
  messageLabel: document.getElementById("messageLabel"),
  playBtn: document.getElementById("playBtn"),
  pauseBtn: document.getElementById("pauseBtn"),
  restartBtn: document.getElementById("restartBtn"),
  helpBtn: document.getElementById("helpBtn"),
  nextBtn: document.getElementById("nextBtn"),
  startBtn: document.getElementById("startBtn"),
  helpOverlay: document.getElementById("helpOverlay"),
  startOverlay: document.getElementById("startOverlay"),
};

const helpCloseBtn = document.getElementById("helpCloseBtn");
const sound = createSoundEngine();

let state = createMatch();
let aim = { dragging: false, angle: 0, speed: 300 };
let started = false;
let aiTimer = null;
let mouseDown = false;
let spaceDown = false;

const demoParam = new URLSearchParams(window.location.search).get("demo");
const demoValue = Number(demoParam);
let demoMode =
  Number.isInteger(demoValue) && demoValue >= 1 && demoValue <= 4
    ? demoValue
    : 0;

const CURL_VALUES = [-1, 0, 1];

function capitalize(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

function updateHud() {
  const scores = state.scores || { red: 0, yellow: 0 };
  const thrown = state.thrown || { red: 0, yellow: 0 };
  ui.endLabel.textContent = `${state.end} / ${ENDS_TOTAL}`;
  ui.scoreLabel.textContent = `Red ${scores.red} — ${scores.yellow} Yellow`;
  ui.hammerLabel.textContent = capitalize(state.hammer);
  ui.stonesLabel.textContent =
    `Red ${thrown.red} / ${STONES_PER_END} · Yellow ${thrown.yellow} / ${STONES_PER_END}`;
  ui.messageLabel.textContent = state.message || "";
  ui.pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  ui.nextBtn.disabled = state.phase !== "end-complete";
}

function cancelAi() {
  if (aiTimer !== null) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
}

function setSweeping(want, options = {}) {
  const next = Boolean(want);
  if (next === state.sweeping) return;
  const active = state.activeStone;
  if (next) {
    state.sweeping = true;
    sound.sweepStart();
    return;
  }
  state.sweeping = false;
  sound.sweepStop();
  if (
    options.whoa !== false &&
    active &&
    !active.out &&
    state.phase === "sliding"
  ) {
    state.whoaTimer = 0.62;
    state.whoaTeam = active.team === "yellow" ? "yellow" : "red";
  }
}

function updateSweeping() {
  if (demoMode) return;
  const active = state.activeStone;
  if (!active || active.team !== "red") return;
  const stamina = active.sweepStamina ?? 1;
  const canSweep =
    started &&
    !state.paused &&
    state.phase === "sliding" &&
    !active.out &&
    stamina > 0.001;
  const want = Boolean(canSweep && (mouseDown || spaceDown));
  if (want !== state.sweeping) setSweeping(want);
}

function aiShouldSweep(stone) {
  const speed = Math.hypot(stone.vx || 0, stone.vy || 0);
  if (speed < 20) return false;
  const travel = stoppingDistance(speed);
  const ux = (stone.vx || 0) / speed;
  const uy = (stone.vy || 0) / speed;
  const stopX = stone.x + ux * travel;
  const stopY = stone.y + uy * travel;
  const stopDist = Math.hypot(stopX - HOUSE_X, stopY - HOUSE_Y);
  return (
    stone.x > 470 &&
    stopX < HOUSE_X &&
    stopDist > HOUSE_R * 0.55
  );
}

function updateAiSweeping() {
  if (demoMode) return;
  const active = state.activeStone;
  if (!active || active.team !== "yellow") return;
  if (state.phase !== "sliding" || state.paused || active.out) {
    if (state.sweeping) setSweeping(false, { whoa: false });
    return;
  }
  const stamina = active.sweepStamina ?? 1;
  const want = stamina > 0.001 && aiShouldSweep(active);
  if (want !== state.sweeping) {
    setSweeping(want, { whoa: !want });
  }
}

function drainSweepStamina(dt) {
  const active = state.activeStone;
  if (!active || !state.sweeping) return;
  const current = active.sweepStamina ?? 1;
  const next = Math.max(0, current - dt / SWEEP_STAMINA_SECONDS);
  active.sweepStamina = next;
  if (next <= 0) {
    setSweeping(false, { whoa: false });
    state.message = "Sweep stamina spent — the stone is on its own.";
    updateHud();
  }
}

function throwStone(team, angle, speed, curl) {
  const stone = {
    team,
    x: HACK_X,
    y: CENTER_Y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    curl,
    angle,
    out: false,
    touched: false,
    sweepStamina: 1,
  };
  state.stones.push(stone);
  state.activeStone = stone;
  state.thrown[team] = (state.thrown[team] || 0) + 1;
  state.phase = "sliding";
  state.turn = team;
  state.curl = curl;
  state.sweeping = false;
  state.whoaTimer = 0;
  state.brushTrail = [];
  state.message =
    team === "red"
      ? "Red stone in motion — read the line and sweep!"
      : "Yellow stone in motion.";
  sound.throwWhoosh();
  updateHud();
}

function fireAi() {
  aiTimer = null;
  if (demoMode) return;
  if (state.phase !== "aiming" || state.turn !== "yellow") return;
  if (state.paused) return;
  const shot = chooseAiShot(state);
  throwStone("yellow", shot.angle, shot.speed, shot.curl);
}

function scheduleAiThrow(delay) {
  cancelAi();
  aiTimer = window.setTimeout(fireAi, delay);
}

function finishEnd(prefix = null) {
  const result = scoreEnd(state);
  state.lastEndResult = result;
  let summary;
  if (result.team && result.points > 0) {
    state.scores[result.team] =
      (state.scores[result.team] || 0) + result.points;
    state.hammer = result.team === "red" ? "yellow" : "red";
  }

  if (state.end >= ENDS_TOTAL) {
    state.phase = "match-complete";
    const red = state.scores.red || 0;
    const yellow = state.scores.yellow || 0;
    if (red > yellow) state.winner = "red";
    else if (yellow > red) state.winner = "yellow";
    else state.winner = null;
    if (state.winner) {
      summary =
        `${capitalize(state.winner)} wins ${Math.max(red, yellow)}–${Math.min(red, yellow)}!`;
    } else {
      summary = `Match tied ${red}–${yellow}!`;
    }
  } else {
    state.phase = "end-complete";
    if (result.team && result.points > 0) {
      summary = `${capitalize(result.team)} scores ${result.points}`;
    } else {
      summary = "Blank end — no score";
    }
  }

  state.message = prefix ? `${prefix} ${summary}` : summary;
  state.activeStone = null;
  state.sweeping = false;
  state.whoaTimer = 0;
  state.brushTrail = [];
  sound.sweepStop();
  sound.scoreChime();
  updateHud();
}

function handleAllStopped() {
  const active = state.activeStone;
  let specialMessage = null;
  if (active && !active.out) {
    if (active.x < HOG_X && !active.touched) {
      specialMessage = "Hogged — dead stone.";
    } else {
      const dist = Math.hypot(active.x - HOUSE_X, active.y - HOUSE_Y);
      if (dist > HOUSE_R - STONE_R && dist <= HOUSE_R + STONE_R) {
        specialMessage = "Bit the house — 1 cm is alive!";
      }
    }
  }

  state.stones = state.stones.filter((stone) => {
    if (stone.out) return false;
    if (stone === active && stone.x < HOG_X && !stone.touched) {
      return false;
    }
    return true;
  });

  state.activeStone = null;
  state.sweeping = false;
  state.whoaTimer = 0;
  state.brushTrail = [];
  sound.sweepStop();

  if (
    (state.thrown.red || 0) >= STONES_PER_END &&
    (state.thrown.yellow || 0) >= STONES_PER_END
  ) {
    finishEnd(specialMessage);
    return;
  }

  state.turn = state.turn === "red" ? "yellow" : "red";
  state.phase = "aiming";
  state.curl = 0;
  const turnMessage =
    state.turn === "red"
      ? "Red to throw — drag from the hack to aim."
      : "Yellow to throw — AI is lining up a shot.";
  state.message = specialMessage || turnMessage;
  updateHud();

  if (!demoMode && state.turn === "yellow") {
    scheduleAiThrow(900);
  }
}

function markTouchedContacts() {
  const stones = state.stones || [];
  for (let i = 0; i < stones.length; i += 1) {
    for (let j = i + 1; j < stones.length; j += 1) {
      const a = stones[i];
      const b = stones[j];
      if (a.out || b.out) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (Math.hypot(dx, dy) <= STONE_R * 2 + 1.2) {
        a.touched = true;
        b.touched = true;
      }
    }
  }
}

function pushLanePoint(x, y) {
  if (!Array.isArray(state.lanes)) state.lanes = [];
  const last = state.lanes[state.lanes.length - 1];
  if (last && Math.hypot(last.x - x, last.y - y) < 9) return;
  state.lanes.push({ x, y });
  if (state.lanes.length > MAX_LANE_POINTS) {
    state.lanes.splice(0, state.lanes.length - MAX_LANE_POINTS);
  }
}

function updateBrushTrail(dt) {
  if (!Array.isArray(state.brushTrail)) state.brushTrail = [];
  for (const point of state.brushTrail) {
    if (typeof point.life === "number") point.life -= dt * 1.5;
    if (typeof point.alpha === "number") point.alpha -= dt * 1.5;
    if (typeof point.ttl === "number") point.ttl -= dt * 1.5;
  }
  state.brushTrail = state.brushTrail.filter((point) => {
    const remaining = point.life ?? point.alpha ?? point.ttl ?? 1;
    return remaining > 0;
  });

  const active = state.activeStone;
  if (!state.sweeping || !active || active.out) return;
  const speed = Math.hypot(active.vx || 0, active.vy || 0) || 1;
  const ahead = 22;
  state.brushTrail.push({
    x: active.x + (active.vx / speed) * ahead + (Math.random() * 8 - 4),
    y: active.y + (active.vy / speed) * ahead + (Math.random() * 8 - 4),
    life: 0.9,
  });
  if (state.brushTrail.length > 160) {
    state.brushTrail.splice(0, state.brushTrail.length - 160);
  }
  pushLanePoint(
    active.x + (active.vx / speed) * 14,
    active.y + (active.vy / speed) * 14,
  );
}

function updatePhysics(dt) {
  updateAiSweeping();
  drainSweepStamina(dt);
  const { events, allStopped } = stepStones(state, dt);

  if (events.length > 0) {
    for (const event of events) {
      sound.collision(event.strength);
    }
    markTouchedContacts();
  }

  const active = state.activeStone;
  if (active && !active.out) {
    active.angle =
      (active.angle || 0) + (active.curl || 0) * dt * 2.5;
  }

  updateBrushTrail(dt);

  if (allStopped) {
    handleAllStopped();
  }
}

function nextEnd() {
  if (state.phase !== "end-complete") return;
  cancelAi();
  state.end += 1;
  state.activeStone = null;
  state.lastEndResult = null;
  resetEnd(state);
  updateHud();
  if (!demoMode && state.turn === "yellow") {
    scheduleAiThrow(900);
  }
}

function cycleCurl(direction) {
  const current = CURL_VALUES.indexOf(state.curl);
  const index = current === -1 ? 1 : current;
  state.curl = CURL_VALUES[(index + direction + CURL_VALUES.length) % CURL_VALUES.length];
  updateHud();
}

function togglePause() {
  if (demoMode) return;
  state.paused = !state.paused;
  if (state.paused) {
    cancelAi();
    aim.dragging = false;
    mouseDown = false;
    spaceDown = false;
    if (state.sweeping) {
      setSweeping(false, { whoa: false });
    }
  } else if (
    state.phase === "aiming" &&
    state.turn === "yellow" &&
    !aiTimer
  ) {
    scheduleAiThrow(300);
  }
  updateHud();
}

function toggleHelp() {
  ui.helpOverlay.hidden = !ui.helpOverlay.hidden;
}

function restartMatch() {
  cancelAi();
  sound.sweepStop();
  state = createMatch();
  aim = { dragging: false, angle: 0, speed: 300 };
  mouseDown = false;
  spaceDown = false;

  if (demoMode) {
    started = true;
    applyDemo(demoMode);
  } else {
    ui.startOverlay.hidden = started;
    updateHud();
  }
}

function startPlay() {
  sound.unlock();
  started = true;
  ui.startOverlay.hidden = true;
  if (!demoMode) {
    if (state.paused) state.paused = false;
    if (
      state.phase === "aiming" &&
      state.turn === "yellow" &&
      !aiTimer
    ) {
      scheduleAiThrow(900);
    }
    updateHud();
  }
}

function updateAimFromPoint(point) {
  const dx = point.x - HACK_X;
  const dy = point.y - CENTER_Y;
  const dist = Math.hypot(dx, dy);
  if (dist > 4) aim.angle = Math.atan2(dy, dx);
  const t = clamp((dist - 20) / 360, 0, 1);
  aim.speed = 170 + t * (640 - 170);
}

function addStone(team, x, y, extra = {}) {
  const stone = {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    curl: 0,
    angle: 0.5,
    out: false,
    touched: false,
    sweepStamina: 1,
    ...extra,
  };
  state.stones.push(stone);
  return stone;
}

function addDemoLane(x0, y0, x1, y1, bend = 0) {
  if (!Array.isArray(state.lanes)) state.lanes = [];
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend;
    state.lanes.push({ x, y });
  }
}

function applyDemo(id) {
  state = createMatch();
  aim = { dragging: false, angle: 0, speed: 300 };
  ui.startOverlay.hidden = true;
  ui.helpOverlay.hidden = true;
  started = true;

  if (id === 1) {
    state.end = 2;
    state.scores = { red: 1, yellow: 0 };
    state.hammer = "yellow";
    state.turn = "red";
    state.phase = "aiming";
    state.thrown = { red: 2, yellow: 2 };
    state.message = "Read the no-sweep line — sweep to save the shot.";
    state.curl = 1;
    addStone("red", HOUSE_X - HOUSE_R * 0.18, HOUSE_Y + HOUSE_R * 0.1, {
      angle: 0.7,
    });
    addStone(
      "yellow",
      HOUSE_X + HOUSE_R * 0.24,
      HOUSE_Y - HOUSE_R * 0.15,
      { angle: -0.4 },
    );
    addStone(
      "red",
      HOUSE_X - HOUSE_R * 0.72,
      HOUSE_Y - HOUSE_R * 0.34,
      { angle: 1.2 },
    );
    addStone(
      "yellow",
      HOUSE_X - HOUSE_R * 0.5,
      HOUSE_Y + HOUSE_R * 0.56,
      { angle: 2.0 },
    );
    aim.dragging = true;
    aim.angle =
      Math.atan2(HOUSE_Y - CENTER_Y, HOUSE_X - HACK_X) + 0.02;
    aim.speed = 430;
  } else if (id === 2) {
    state.end = 2;
    state.scores = { red: 0, yellow: 1 };
    state.hammer = "yellow";
    state.turn = "red";
    state.phase = "sliding";
    state.thrown = { red: 3, yellow: 2 };
    state.message = "HURRY! Red stone sliding — sweep!";
    state.curl = 1;
    const active = addStone("red", 620, CENTER_Y + 8, {
      vx: 238,
      vy: -10,
      curl: 1,
      angle: 0.4,
      sweepStamina: 0.62,
    });
    state.activeStone = active;
    state.sweeping = true;
    state.whoaTimer = 0;
    state.brushTrail = [];
    addDemoLane(446, CENTER_Y + 15, 604, CENTER_Y + 9, 4);
    for (let i = 0; i < 28; i += 1) {
      const t = i / 27;
      state.brushTrail.push({
        x: 620 - 150 * (1 - t),
        y: CENTER_Y + 8 - 8 * (1 - t) + Math.sin(i * 0.8) * 5,
        life: 0.25 + t * 0.65,
      });
    }
    addStone(
      "yellow",
      HOUSE_X - HOUSE_R * 0.1,
      HOUSE_Y - HOUSE_R * 0.06,
      { angle: 0.2 },
    );
    addStone(
      "red",
      HOUSE_X - HOUSE_R * 0.34,
      HOUSE_Y + HOUSE_R * 0.22,
      { angle: 1.1 },
    );
    addStone(
      "yellow",
      HOUSE_X + HOUSE_R * 0.42,
      HOUSE_Y - HOUSE_R * 0.3,
      { angle: -0.6 },
    );
    aim.dragging = false;
    aim.speed = 300;
    aim.angle = 0;
  } else if (id === 3) {
    state.end = 3;
    state.scores = { red: 1, yellow: 2 };
    state.hammer = "red";
    state.turn = "yellow";
    state.phase = "aiming";
    state.thrown = { red: 4, yellow: 4 };
    state.message = "Crowded house — Yellow to throw.";
    state.curl = 0;
    const r = HOUSE_R;
    addStone("red", HOUSE_X - r * 0.43, HOUSE_Y - r * 0.3, {
      angle: 0.2,
    });
    addStone("red", HOUSE_X + r * 0.16, HOUSE_Y - r * 0.48, {
      angle: 1.3,
    });
    addStone("red", HOUSE_X + r * 0.57, HOUSE_Y + r * 0.11, {
      angle: 0.7,
    });
    addStone("red", HOUSE_X - r * 0.23, HOUSE_Y + r * 0.5, {
      angle: -0.5,
    });
    addStone("yellow", HOUSE_X - r * 0.125, HOUSE_Y - r * 0.09, {
      angle: 2.2,
    });
    addStone("yellow", HOUSE_X + r * 0.27, HOUSE_Y + r * 0.39, {
      angle: -1.0,
    });
    addStone("yellow", HOUSE_X - r * 0.7, HOUSE_Y + r * 0.16, {
      angle: 0.4,
    });
    addStone("yellow", HOUSE_X + r * 0.71, HOUSE_Y - r * 0.46, {
      angle: 1.8,
    });
    addDemoLane(672, CENTER_Y - 34, 986, HOUSE_Y - 20, 18);
    addDemoLane(742, CENTER_Y + 48, 1002, HOUSE_Y + 32, -12);
    aim.dragging = false;
    aim.angle = 0;
    aim.speed = 320;
  } else if (id === 4) {
    state.end = 3;
    state.scores = { red: 2, yellow: 1 };
    state.hammer = "yellow";
    state.turn = "yellow";
    state.phase = "end-complete";
    state.thrown = { red: 8, yellow: 8 };
    state.message = "Red scores 2";
    state.lastEndResult = { team: "red", points: 2 };
    addStone("red", HOUSE_X - 8, HOUSE_Y + 4, { angle: 0.5 });
    addStone("red", HOUSE_X + 22, HOUSE_Y - 12, { angle: 1.0 });
    addStone("yellow", HOUSE_X - 42, HOUSE_Y - 32, {
      angle: -0.3,
    });
    addStone("yellow", HOUSE_X + 58, HOUSE_Y + 42, {
      angle: 2.1,
    });
    addDemoLane(650, CENTER_Y - 12, 1000, HOUSE_Y + 8, 14);
    addDemoLane(730, CENTER_Y + 26, 1044, HOUSE_Y - 8, -10);
    aim.dragging = false;
    aim.angle = 0;
    aim.speed = 300;
  }

  updateHud();
}

canvas.addEventListener("mousedown", (event) => {
  sound.unlock();
  if (demoMode || !started) return;
  const point = canvasPoint(event);
  mouseDown = true;
  if (
    state.phase === "aiming" &&
    state.turn === "red" &&
    !state.paused &&
    Math.hypot(point.x - HACK_X, point.y - CENTER_Y) <= 72
  ) {
    aim.dragging = true;
    updateAimFromPoint(point);
    updateHud();
  }
  updateSweeping();
});

window.addEventListener("mousemove", (event) => {
  if (!aim.dragging || demoMode) return;
  updateAimFromPoint(canvasPoint(event));
});

window.addEventListener("mouseup", () => {
  const wasDragging = aim.dragging;
  mouseDown = false;
  if (wasDragging) {
    aim.dragging = false;
    if (
      !demoMode &&
      started &&
      state.phase === "aiming" &&
      state.turn === "red" &&
      !state.paused
    ) {
      sound.unlock();
      throwStone("red", aim.angle, aim.speed, state.curl);
    }
    updateHud();
  }
  updateSweeping();
});

canvas.addEventListener(
  "wheel",
  (event) => {
    if (demoMode) return;
    event.preventDefault();
    sound.unlock();
    cycleCurl(event.deltaY > 0 ? 1 : -1);
  },
  { passive: false },
);

window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    if (!event.repeat) {
      sound.unlock();
      spaceDown = true;
      updateSweeping();
    }
    return;
  }
  if (event.repeat) return;
  sound.unlock();
  const key = event.key.toLowerCase();

  if (key === "q") cycleCurl(-1);
  else if (key === "e") cycleCurl(1);
  else if (key === "p") togglePause();
  else if (key === "m") {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
    updateHud();
  } else if (key === "r") restartMatch();
  else if (key === "n") nextEnd();
  else if (key === "h") toggleHelp();
});

window.addEventListener("keyup", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    spaceDown = false;
    updateSweeping();
  }
});

window.addEventListener("blur", () => {
  mouseDown = false;
  spaceDown = false;
  if (aim.dragging) aim.dragging = false;
  updateSweeping();
});

ui.playBtn.addEventListener("click", startPlay);
ui.startBtn.addEventListener("click", startPlay);
ui.pauseBtn.addEventListener("click", togglePause);
ui.restartBtn.addEventListener("click", restartMatch);
ui.helpBtn.addEventListener("click", toggleHelp);
ui.nextBtn.addEventListener("click", nextEnd);
if (helpCloseBtn) {
  helpCloseBtn.addEventListener("click", () => {
    ui.helpOverlay.hidden = true;
  });
}

if (demoMode) {
  started = true;
  applyDemo(demoMode);
} else {
  ui.startOverlay.hidden = false;
  updateHud();
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.033);
  lastTime = now;

  if (!demoMode && started && !state.paused) {
    if (state.whoaTimer > 0) {
      state.whoaTimer = Math.max(0, state.whoaTimer - dt);
    }
    updateSweeping();
    if (state.phase === "sliding") {
      updatePhysics(dt);
    }
  }

  drawScene(ctx, state, aim);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
