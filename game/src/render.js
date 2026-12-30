import {
  BACK_X,
  CANVAS_H,
  CANVAS_W,
  CENTER_Y,
  ENDS_TOTAL,
  HACK_X,
  HOG_X,
  HOUSE_R,
  HOUSE_X,
  HOUSE_Y,
  RING_RADII,
  SHEET,
  STONE_R,
  STONES_PER_END,
} from "./state.js";
import { predictPath } from "./physics.js";

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const TEAM_COLORS = { red: "#d63a2f", yellow: "#f2b705" };
const HUD_RED = "#ff5a6e";
const HUD_YELLOW = "#ffd166";

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function panel(ctx, x, y, w, h, r) {
  roundedRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = "rgba(5, 14, 30, 0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(160, 210, 255, 0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawGlow(ctx, cx, cy, radius, color) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground(ctx) {
  const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  bg.addColorStop(0, "#040812");
  bg.addColorStop(0.45, "#08142b");
  bg.addColorStop(1, "#07121f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawGlow(ctx, 160, 70, 430, "rgba(64, 224, 208, 0.20)");
  drawGlow(ctx, 1080, 120, 470, "rgba(128, 96, 255, 0.22)");
  drawGlow(ctx, 640, 690, 480, "rgba(40, 200, 140, 0.16)");
}

function drawSheetBase(ctx) {
  ctx.save();
  roundedRectPath(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.clip();

  const ice = ctx.createLinearGradient(
    SHEET.x,
    SHEET.y,
    SHEET.x + SHEET.w,
    SHEET.y + SHEET.h,
  );
  ice.addColorStop(0, "#0f3350");
  ice.addColorStop(0.45, "#174c6d");
  ice.addColorStop(0.72, "#1a5a79");
  ice.addColorStop(1, "#0d2b44");
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);

  const aurora = ctx.createRadialGradient(
    SHEET.x + 240,
    SHEET.y + 140,
    20,
    SHEET.x + 240,
    SHEET.y + 140,
    560,
  );
  aurora.addColorStop(0, "rgba(80, 235, 210, 0.13)");
  aurora.addColorStop(0.55, "rgba(90, 150, 255, 0.06)");
  aurora.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aurora;
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);

  for (let i = 0; i < 6; i += 1) {
    const bx = SHEET.x + i * 240 - 90;
    ctx.beginPath();
    ctx.moveTo(bx, SHEET.y);
    ctx.lineTo(bx + 105, SHEET.y);
    ctx.lineTo(bx + 375, SHEET.y + SHEET.h);
    ctx.lineTo(bx + 270, SHEET.y + SHEET.h);
    ctx.closePath();
    ctx.fillStyle = `rgba(165, 238, 255, ${0.035 + (i % 2) * 0.018})`;
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 52; i += 1) {
    const sx = SHEET.x + ((i * 197.3) % SHEET.w);
    const sy = SHEET.y + ((i * 113.9) % SHEET.h);
    const len = 8 + ((i * 17) % 28);
    const ang = ((i * 29) % 180) * (Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(
      sx + Math.cos(ang) * len,
      sy + Math.sin(ang) * len * 0.35,
    );
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(190, 225, 255, 0.38)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.x, CENTER_Y);
  ctx.lineTo(SHEET.x + SHEET.w, CENTER_Y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(230, 100, 110, 0.58)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HOUSE_X, SHEET.y);
  ctx.lineTo(HOUSE_X, SHEET.y + SHEET.h);
  ctx.stroke();

  ctx.strokeStyle = "#e34b5f";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(HOG_X, SHEET.y);
  ctx.lineTo(HOG_X, SHEET.y + SHEET.h);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(BACK_X, SHEET.y);
  ctx.lineTo(BACK_X, SHEET.y + SHEET.h);
  ctx.stroke();

  const ringColors = ["#2f6fd6", "#eef7ff", "#d63a2f", "#f8fcff"];
  for (let i = 0; i < RING_RADII.length; i += 1) {
    const radius = RING_RADII[i];
    ctx.beginPath();
    ctx.arc(HOUSE_X, HOUSE_Y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i] || "#f8fcff";
    ctx.fill();
    ctx.strokeStyle = "rgba(8, 22, 42, 0.28)";
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(HOUSE_X, HOUSE_Y, HOUSE_R, 0.15, Math.PI * 0.85);
  ctx.stroke();

  ctx.fillStyle = "#16243a";
  ctx.strokeStyle = "rgba(190, 225, 255, 0.35)";
  ctx.lineWidth = 1;
  for (const sign of [-1, 1]) {
    roundedRectPath(
      ctx,
      HACK_X - 6,
      CENTER_Y + sign * 20 - 11,
      12,
      22,
      3,
    );
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(190, 225, 255, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HACK_X, CENTER_Y - 12);
  ctx.lineTo(HACK_X, CENTER_Y + 12);
  ctx.stroke();

  drawBrushTrail(ctx, state_brushTrailPlaceholder());
}

function state_brushTrailPlaceholder() {
  return [];
}

function drawBrushTrail(ctx, trail) {
  if (!trail || trail.length === 0) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < trail.length; i += 1) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    if (!p0 || !p1) continue;
    const raw =
      p1.alpha ?? p1.life ?? p1.ttl ?? i / trail.length;
    const fade = clamp(Number(raw) || 0, 0, 1);
    const alpha = 0.06 + fade * 0.34;
    ctx.strokeStyle = `rgba(170, 238, 255, ${alpha})`;
    ctx.lineWidth = 2.5 + fade * 2.5;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.35})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawIceMemory(ctx, lanes) {
  if (!Array.isArray(lanes) || lanes.length < 2) return;
  const now = performance.now() * 0.001;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  let hasSegments = false;
  ctx.beginPath();
  for (let i = 1; i < lanes.length; i += 1) {
    const p0 = lanes[i - 1];
    const p1 = lanes[i];
    if (!p0 || !p1) continue;
    const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    if (dist > 34) continue;
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    hasSegments = true;
  }
  if (!hasSegments) {
    ctx.restore();
    return;
  }

  ctx.strokeStyle = "rgba(110, 225, 255, 0.15)";
  ctx.lineWidth = 20;
  ctx.stroke();

  ctx.strokeStyle = "rgba(150, 240, 255, 0.24)";
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.strokeStyle = "rgba(230, 252, 255, 0.58)";
  ctx.lineWidth = 3.2;
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const stride = lanes.length > 500 ? 4 : 2;
  for (let i = 1; i < lanes.length; i += stride) {
    const p0 = lanes[i - 1];
    const p1 = lanes[i];
    if (!p0 || !p1) continue;
    if (Math.hypot(p1.x - p0.x, p1.y - p0.y) > 34) continue;
    const shimmer = 0.5 + 0.5 * Math.sin(now * 2.4 - i * 0.31);
    const alpha = 0.08 + shimmer * 0.34;
    ctx.strokeStyle = `rgba(245, 255, 255, ${alpha})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

function laneProximity(stone, lanes) {
  if (!Array.isArray(lanes) || lanes.length === 0) return 0;
  const nearRange = STONE_R + 22;
  const stride = lanes.length > 500 ? 4 : 2;
  let minDist = Infinity;
  for (let i = 0; i < lanes.length; i += stride) {
    const point = lanes[i];
    if (!point) continue;
    const dist = Math.hypot(stone.x - point.x, stone.y - point.y);
    if (dist < minDist) minDist = dist;
  }
  if (minDist >= nearRange) return 0;
  return clamp(1 - (minDist - STONE_R) / 22, 0, 1);
}

function drawLaneStoneGlow(ctx, stone, strength) {
  if (strength <= 0) return;
  const now = performance.now() * 0.001;
  const pulse = 0.5 + 0.5 * Math.sin(now * 7);
  const radius = STONE_R + 6 + pulse * 3;
  ctx.save();
  ctx.globalAlpha = 0.55 + strength * 0.45;
  ctx.strokeStyle = "rgba(180, 250, 255, 0.95)";
  ctx.lineWidth = 3;
  ctx.shadowColor = "rgba(150, 245, 255, 0.9)";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, radius + 4 + pulse * 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawStamina(ctx, stone) {
  if (!stone || stone.out) return;
  const stamina = clamp(stone.sweepStamina ?? 1, 0, 1);
  const team = stone.team === "yellow" ? "yellow" : "red";
  const fillColor = team === "yellow" ? HUD_YELLOW : HUD_RED;
  const barW = 22;
  const barH = 7;
  const gap = 4;
  const totalW = barW * 3 + gap * 2;
  const x = clamp(
    stone.x - totalW / 2,
    SHEET.x + 8,
    SHEET.x + SHEET.w - totalW - 8,
  );
  const y = clamp(stone.y - 40, SHEET.y + 24, SHEET.y + SHEET.h - 20);

  ctx.save();
  panel(ctx, x - 7, y - 17, totalW + 14, 31, 7);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 8px ${FONT}`;
  ctx.fillStyle = "rgba(210, 235, 255, 0.78)";
  ctx.fillText("SWEEP", x, y - 10);

  const filled = stamina * 3;
  for (let i = 0; i < 3; i += 1) {
    const bx = x + i * (barW + gap);
    const by = y + 2;
    ctx.fillStyle = "rgba(4, 14, 28, 0.72)";
    ctx.fillRect(bx, by, barW, barH);
    const portion = clamp(filled - i, 0, 1);
    if (portion > 0) {
      ctx.fillStyle = fillColor;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(bx, by, barW * portion, barH);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = "rgba(170, 220, 255, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, barW - 1, barH - 1);
  }
  ctx.restore();
}

function drawTrajectory(ctx, state, aim) {
  if (!aim || !aim.dragging) return;
  if (!Number.isFinite(aim.angle) || !Number.isFinite(aim.speed)) return;
  if (aim.speed <= 0) return;

  const active = state.activeStone;
  const startX = Number.isFinite(aim.x)
    ? aim.x
    : active && Number.isFinite(active.x)
      ? active.x
      : HACK_X;
  const startY = Number.isFinite(aim.y)
    ? aim.y
    : active && Number.isFinite(active.y)
      ? active.y
      : CENTER_Y;

  const path = predictPath(
    startX,
    startY,
    aim.angle,
    aim.speed,
    state.curl ?? 0,
  );
  if (path.length < 2) return;

  const stopIndex = Math.max(
    2,
    Math.floor((path.length - 1) * 0.55) + 1,
  );
  const shown = path.slice(0, stopIndex);

  ctx.save();
  ctx.lineCap = "round";
  ctx.setLineDash([8, 7]);
  for (let i = 1; i < shown.length; i += 1) {
    const p0 = shown[i - 1];
    const p1 = shown[i];
    const t = i / Math.max(1, shown.length - 1);
    const alpha = 0.8 * (1 - t * 0.55) + 0.12;
    ctx.strokeStyle = `rgba(150, 245, 255, ${alpha})`;
    ctx.lineWidth = 2.6 - t * 1.1;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const end = shown[shown.length - 1];
  ctx.fillStyle = "rgba(180, 250, 255, 0.9)";
  ctx.beginPath();
  ctx.arc(end.x, end.y, 3, 0, Math.PI * 2);
  ctx.fill();

  const label = "No-sweep line — the last metre is yours.";
  ctx.font = `700 12px ${FONT}`;
  const labelWidth = ctx.measureText(label).width;
  const labelX = clamp(
    end.x + 12,
    SHEET.x + 10,
    SHEET.x + SHEET.w - labelWidth - 26,
  );
  const labelY = clamp(
    end.y - 26,
    SHEET.y + 22,
    SHEET.y + SHEET.h - 22,
  );
  panel(ctx, labelX - 8, labelY - 11, labelWidth + 16, 22, 8);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(196, 250, 255, 0.96)";
  ctx.fillText(label, labelX, labelY);
  ctx.restore();
}

export function drawStone(ctx, stone) {
  if (!stone) return;
  const team = stone.team === "yellow" ? "yellow" : "red";
  const color = TEAM_COLORS[team];
  const angle = Number.isFinite(stone.angle) ? stone.angle : 0;

  ctx.save();

  if (stone.out) ctx.globalAlpha = 0.35;

  ctx.fillStyle = "rgba(0, 0, 0, 0.34)";
  ctx.beginPath();
  ctx.arc(stone.x + 3.5, stone.y + 4.5, STONE_R + 1.5, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(
    stone.x - STONE_R * 0.35,
    stone.y - STONE_R * 0.4,
    2,
    stone.x,
    stone.y,
    STONE_R,
  );
  body.addColorStop(0, team === "yellow" ? "#ffe27a" : "#ff7a6b");
  body.addColorStop(0.55, color);
  body.addColorStop(1, team === "yellow" ? "#b38600" : "#8f2018");

  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  ctx.strokeStyle = "rgba(18, 10, 8, 0.86)";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R - 4.5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(
    stone.x - STONE_R * 0.32,
    stone.y - STONE_R * 0.36,
    STONE_R * 0.28,
    Math.PI * 0.9,
    Math.PI * 1.7,
  );
  ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R * 0.56, -Math.PI * 0.82, Math.PI * 0.82);
  ctx.strokeStyle = "rgba(28, 18, 14, 0.75)";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R * 0.56, -Math.PI * 0.82, Math.PI * 0.82);
  ctx.strokeStyle = "rgba(255, 240, 215, 0.32)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawActiveHighlight(ctx, stone) {
  if (!stone) return;
  ctx.save();
  ctx.strokeStyle = "rgba(142, 247, 228, 0.95)";
  ctx.lineWidth = 2.6;
  ctx.shadowColor = "rgba(142, 247, 228, 0.8)";
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(142, 247, 228, 0.3)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_R + 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPowerMeter(ctx, aim) {
  if (!aim) return;
  const speed = Number.isFinite(aim.speed) ? aim.speed : 170;
  const t = clamp((speed - 170) / (640 - 170), 0, 1);
  const px = HACK_X - 50;
  const py = CENTER_Y - 93;
  const pw = 46;
  const ph = 186;

  ctx.save();
  panel(ctx, px, py, pw, ph, 10);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 9px ${FONT}`;
  ctx.fillStyle = "rgba(210, 232, 255, 0.8)";
  ctx.fillText("POWER", px + pw / 2, py + 14);

  const bx = px + 12;
  const by = py + 26;
  const bw = pw - 24;
  const bh = ph - 38;
  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.fillRect(bx, by, bw, bh);

  const grad = ctx.createLinearGradient(0, by + bh, 0, by);
  grad.addColorStop(0, "#4be3a0");
  grad.addColorStop(0.55, "#ffd166");
  grad.addColorStop(1, "#ff5a6e");
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by + bh * (1 - t), bw, bh * t);

  ctx.strokeStyle = "rgba(160, 210, 255, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, bh);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.beginPath();
  ctx.moveTo(bx, by + bh * 0.25);
  ctx.lineTo(bx + bw, by + bh * 0.25);
  ctx.moveTo(bx, by + bh * 0.5);
  ctx.lineTo(bx + bw, by + bh * 0.5);
  ctx.moveTo(bx, by + bh * 0.75);
  ctx.lineTo(bx + bw, by + bh * 0.75);
  ctx.stroke();

  ctx.restore();
}

function drawCurlIndicator(ctx, curl) {
  const value = Number.isFinite(curl) ? curl : 0;
  const dir = Math.sign(value);
  const x = SHEET.x + 24;
  const y = SHEET.y + SHEET.h - 28;

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = "rgba(142, 247, 228, 0.92)";
  ctx.fillText(value === 0 ? "CURL —" : "CURL", x, y);

  const ax = x + 64;
  const ay = y;
  const ex = ax + 44;
  const ey = ay + dir * 12;

  ctx.strokeStyle =
    dir === 0 ? "rgba(200, 230, 255, 0.42)" : "rgba(255, 209, 102, 0.95)";
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(ax + 22, ay, ex, ey);
  ctx.stroke();

  const headAngle = Math.atan2(ey - ay, ex - ax - 22);
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(
    ex - Math.cos(headAngle - 0.5) * 8,
    ey - Math.sin(headAngle - 0.5) * 8,
  );
  ctx.moveTo(ex, ey);
  ctx.lineTo(
    ex - Math.cos(headAngle + 0.5) * 8,
    ey - Math.sin(headAngle + 0.5) * 8,
  );
  ctx.stroke();

  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const x = SHEET.x + 16;
  const y = SHEET.y + 16;
  const w = 214;
  const h = 134;
  const scores = state.scores || { red: 0, yellow: 0 };
  const thrown = state.thrown || { red: 0, yellow: 0 };
  const leftRed = Math.max(0, STONES_PER_END - (thrown.red || 0));
  const leftYellow = Math.max(0, STONES_PER_END - (thrown.yellow || 0));
  const hammer = state.hammer === "red" ? "red" : "yellow";

  ctx.save();
  panel(ctx, x, y, w, h, 12);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = "#eef3ff";
  ctx.fillText(`End ${state.end ?? 1}/${ENDS_TOTAL}`, x + 12, y + 22);

  ctx.fillStyle = HUD_RED;
  ctx.fillText(`Red ${scores.red ?? 0}`, x + 12, y + 47);
  ctx.fillStyle = HUD_YELLOW;
  ctx.fillText(`Yellow ${scores.yellow ?? 0}`, x + 96, y + 47);

  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = hammer === "red" ? HUD_RED : HUD_YELLOW;
  ctx.fillText(`Hammer: ${hammer}`, x + 12, y + 73);

  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = "rgba(200, 222, 250, 0.68)";
  ctx.fillText("STONES LEFT", x + 12, y + 95);

  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = HUD_RED;
  ctx.fillText(`Red ${leftRed}`, x + 12, y + 116);
  ctx.fillStyle = HUD_YELLOW;
  ctx.fillText(`Yellow ${leftYellow}`, x + 90, y + 116);

  ctx.restore();
}

function drawSweepText(ctx, state) {
  if (!state.sweeping) return;
  const active = state.activeStone;
  const team =
    active && active.team === "yellow"
      ? "yellow"
      : active && active.team === "red"
        ? "red"
        : state.turn === "yellow"
          ? "yellow"
          : "red";
  const color = team === "yellow" ? HUD_YELLOW : HUD_RED;
  const glow =
    team === "yellow"
      ? "rgba(255, 209, 102, 0.85)"
      : "rgba(255, 90, 110, 0.85)";
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 42px ${FONT}`;
  ctx.fillStyle = color;
  ctx.shadowColor = glow;
  ctx.shadowBlur = 22;
  ctx.fillText("HURRY!", CANVAS_W / 2, SHEET.y + SHEET.h - 44);
  ctx.restore();
}

function drawWhoaText(ctx, state) {
  const timer = Number(state.whoaTimer) || 0;
  if (timer <= 0) return;
  const team = state.whoaTeam === "yellow" ? "yellow" : "red";
  const color = team === "yellow" ? HUD_YELLOW : HUD_RED;
  ctx.save();
  ctx.globalAlpha = clamp(timer / 0.45, 0, 1);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 36px ${FONT}`;
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(255, 255, 255, 0.55)";
  ctx.shadowBlur = 16;
  ctx.fillText("WHOA!", CANVAS_W / 2, SHEET.y + SHEET.h - 44);
  ctx.restore();
}

function drawBanner(ctx, state) {
  const phase = state.phase;
  if (phase !== "end-complete" && phase !== "match-complete") return;

  const w = 680;
  const h = 142;
  const x = (CANVAS_W - w) / 2;
  const y = (CANVAS_H - h) / 2 - 10;
  const scores = state.scores || { red: 0, yellow: 0 };
  const title =
    state.message ||
    (phase === "match-complete" ? "Match Complete" : "End Complete");

  ctx.save();
  panel(ctx, x, y, w, h, 16);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `800 28px ${FONT}`;
  ctx.fillStyle = "#8ef7e4";
  ctx.fillText(title, CANVAS_W / 2, y + 44, w - 44);

  ctx.font = `800 22px ${FONT}`;
  ctx.fillStyle = "#eef3ff";
  ctx.fillText(
    `Red ${scores.red ?? 0}  —  ${scores.yellow ?? 0} Yellow`,
    CANVAS_W / 2,
    y + 90,
  );

  i18nNoop();
  ctx.restore();
}

function i18nNoop() {}

function drawLegend(ctx) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 12px ${FONT}`;
  ctx.fillStyle = "rgba(205, 225, 250, 0.64)";
  ctx.fillText(
    "Drag: throw  ·  Q/E: curl  ·  Space: sweep  ·  P: pause  ·  M: mute  ·  R: restart  ·  N: next  ·  H: help",
    CANVAS_W / 2,
    693,
  );
  ctx.restore();
}

export function drawScene(ctx, state, aim) {
  if (!ctx || !state) return;
  ctx.save();

  drawBackground(ctx);

  ctx.save();
  roundedRectPath(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.clip();

  const ice = ctx.createLinearGradient(
    SHEET.x,
    SHEET.y,
    SHEET.x + SHEET.w,
    SHEET.y + SHEET.h,
  );
  ice.addColorStop(0, "#0f3350");
  ice.addColorStop(0.45, "#174c6d");
  ice.addColorStop(0.72, "#1a5a79");
  ice.addColorStop(1, "#0d2b44");
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);

  const aurora = ctx.createRadialGradient(
    SHEET.x + 240,
    SHEET.y + 140,
    20,
    SHEET.x + 240,
    SHEET.y + 140,
    560,
  );
  aurora.addColorStop(0, "rgba(80, 235, 210, 0.13)");
  aurora.addColorStop(0.55, "rgba(90, 150, 255, 0.06)");
  aurora.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aurora;
  ctx.fillRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h);

  for (let i = 0; i < 6; i += 1) {
    const bx = SHEET.x + i * 240 - 90;
    ctx.beginPath();
    ctx.moveTo(bx, SHEET.y);
    ctx.lineTo(bx + 105, SHEET.y);
    ctx.lineTo(bx + 375, SHEET.y + SHEET.h);
    ctx.lineTo(bx + 270, SHEET.y + SHEET.h);
    ctx.closePath();
    ctx.fillStyle = `rgba(165, 238, 255, ${0.035 + (i % 2) * 0.018})`;
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 52; i += 1) {
    const sx = SHEET.x + ((i * 197.3) % SHEET.w);
    const sy = SHEET.y + ((i * 113.9) % SHEET.h);
    const len = 8 + ((i * 17) % 28);
    const ang = ((i * 29) % 180) * (Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(
      sx + Math.cos(ang) * len,
      sy + Math.sin(ang) * len * 0.35,
    );
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(190, 225, 255, 0.38)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.x, CENTER_Y);
  ctx.lineTo(SHEET.x + SHEET.w, CENTER_Y);
  ctx.stroke();

  ctx.strokeStyle = "rgba(230, 100, 110, 0.58)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HOUSE_X, SHEET.y);
  ctx.lineTo(HOUSE_X, SHEET.y + SHEET.h);
  ctx.stroke();

  ctx.strokeStyle = "#e34b5f";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(HOG_X, SHEET.y);
  ctx.lineTo(HOG_X, SHEET.y + SHEET.h);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(BACK_X, SHEET.y);
  ctx.lineTo(BACK_X, SHEET.y + SHEET.h);
  ctx.stroke();

  const ringColors = ["#2f6fd6", "#eef7ff", "#d63a2f", "#f8fcff"];
  for (let i = 0; i < RING_RADII.length; i += 1) {
    const radius = RING_RADII[i];
    ctx.beginPath();
    ctx.arc(HOUSE_X, HOUSE_Y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ringColors[i] || "#f8fcff";
    ctx.fill();
    ctx.strokeStyle = "rgba(8, 22, 42, 0.28)";
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(HOUSE_X, HOUSE_Y, HOUSE_R, 0.15, Math.PI * 0.85);
  ctx.stroke();

  ctx.fillStyle = "#16243a";
  ctx.strokeStyle = "rgba(190, 225, 255, 0.35)";
  ctx.lineWidth = 1;
  for (const sign of [-1, 1]) {
    roundedRectPath(
      ctx,
      HACK_X - 6,
      CENTER_Y + sign * 20 - 11,
      12,
      22,
      3,
    );
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(190, 225, 255, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HACK_X, CENTER_Y - 12);
  ctx.lineTo(HACK_X, CENTER_Y + 12);
  ctx.stroke();

  for (let i = 0; i < 32; i += 1) {
    const sparkleX = SHEET.x + ((i * 271.7) % SHEET.w);
    const sparkleY = SHEET.y + ((i * 149.3) % SHEET.h);
    const radius = 1 + ((i * 7) % 3) * 0.55;
    const glow = 0.14 + ((i * 13) % 5) * 0.045;
    ctx.strokeStyle = `rgba(190, 245, 255, ${glow})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(sparkleX - radius * 2.2, sparkleY);
    ctx.lineTo(sparkleX + radius * 2.2, sparkleY);
    ctx.moveTo(sparkleX, sparkleY - radius * 2.2);
    ctx.lineTo(sparkleX, sparkleY + radius * 2.2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 255, 255, ${glow * 0.8})`;
    ctx.beginPath();
    ctx.arc(sparkleX, sparkleY, radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  drawIceMemory(ctx, state.lanes);
  drawBrushTrail(ctx, state.brushTrail);
  drawTrajectory(ctx, state, aim);

  ctx.restore();

  roundedRectPath(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 18);
  ctx.strokeStyle = "rgba(150, 225, 255, 0.38)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const stones = state.stones || [];
  for (const stone of stones) {
    drawStone(ctx, stone);
  }

  for (const stone of stones) {
    if (!stone || stone.out) continue;
    const speed = Math.hypot(stone.vx || 0, stone.vy || 0);
    if (speed < 6) continue;
    const strength = laneProximity(stone, state.lanes);
    if (strength > 0) drawLaneStoneGlow(ctx, stone, strength);
  }

  for (const stone of stones) {
    if (state.activeStone === stone) {
      drawActiveHighlight(ctx, stone);
      drawStamina(ctx, stone);
    }
  }

  drawPowerMeter(ctx, aim);
  drawCurlIndicator(ctx, state.curl ?? 0);
  drawScoreboard(ctx, state);
  drawSweepText(ctx, state);
  drawWhoaText(ctx, state);
  drawBanner(ctx, state);
  drawLegend(ctx);

  ctx.restore();
}

void drawSheetBase;
