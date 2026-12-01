import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 10;
export const FLIGHT_TIME = 0.5;
/** How far, in pixels, a ring can land from a bottle's neck and still ring it. */
export const NECK_REACH = 12;
/** How far, in pixels, the player's shaky hand sways the aim. */
export const SWAY = 24;
export const HAND = { x: WIDTH / 2, y: HEIGHT - 40 } as const;
const ROWS = [
  { y: 130, points: 30 },
  { y: 200, points: 20 },
  { y: 270, points: 10 },
];
const BOTTLES_PER_ROW = 5;
const BOTTLE_SPACING = 110;
const RING_RADIUS = 16;

export interface Bottle {
  /** Where the neck is: the point a ring has to land on. */
  x: number;
  y: number;
  points: number;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since the ring left the hand. */
  age: number;
}

export interface LandedRing {
  x: number;
  y: number;
  /** The bottle it ringed, or null for a miss. */
  bottle: Bottle | null;
}

export interface RingTossState {
  bottles: Bottle[];
  ring: Ring | null;
  landed: LandedRing[];
  rings: number;
  score: number;
  /** Seconds since the round started; drives the sway of the aim. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const left = WIDTH / 2 - ((BOTTLES_PER_ROW - 1) * BOTTLE_SPACING) / 2;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: BOTTLES_PER_ROW }, (_, i) => ({
      x: left + i * BOTTLE_SPACING,
      y: row.y,
      points: row.points,
    })),
  );
  return {
    bottles,
    ring: null,
    landed: [],
    rings: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the aim has swayed from where the player points, at `time` seconds. */
export function sway(time: number): { x: number; y: number } {
  return { x: SWAY * Math.sin(time * 2.3), y: SWAY * 0.6 * Math.sin(time * 3.1) };
}

/** The bottle whose neck is within reach of the landing point, if any. */
export function bottleAt(bottles: readonly Bottle[], x: number, y: number): Bottle | null {
  let nearest: Bottle | null = null;
  let nearestDistance = NECK_REACH;
  for (const bottle of bottles) {
    const distance = Math.hypot(bottle.x - x, bottle.y - y);
    if (distance <= nearestDistance) {
      nearest = bottle;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * Throws one ring towards the aim point, swayed by the player's shaky hand.
 * Returns false if nothing was thrown: the round is over, no rings are left,
 * or a ring is still in the air.
 */
export function throwRing(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.rings === 0 || state.ring) return false;
  const offset = sway(state.time);
  state.ring = {
    fromX: HAND.x,
    fromY: HAND.y,
    toX: aimX + offset.x,
    toY: Math.min(aimY + offset.y, HAND.y),
    age: 0,
  };
  state.rings -= 1;
  return true;
}

/** Where a ring in the air is now, rising in an arc on its way to land. */
export function ringPosition(ring: Ring): { x: number; y: number } {
  const t = Math.min(ring.age / FLIGHT_TIME, 1);
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * t,
    y: ring.fromY + (ring.toY - ring.fromY) * t - Math.sin(t * Math.PI) * 80,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  if (state.phase === 'over') return;
  state.time += dt;

  const ring = state.ring;
  if (ring) {
    ring.age += dt;
    if (ring.age >= FLIGHT_TIME) {
      const bottle = bottleAt(state.bottles, ring.toX, ring.toY);
      if (bottle) state.score += bottle.points;
      state.landed.push({ x: ring.toX, y: ring.toY, bottle });
      state.ring = null;
    }
  }

  if (state.rings === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = theme.colors.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, y, RING_RADIUS, RING_RADIUS * 0.45, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // A shelf under each row, and the points it is worth.
  for (const row of ROWS) {
    ctx.fillStyle = colors.wood;
    ctx.fillRect(40, row.y + 44, WIDTH - 80, 8);
    ctx.fillStyle = colors.muted;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'left';
    ctx.fillText(`${row.points}`, 16, row.y + 40);
  }

  for (const bottle of state.bottles) {
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 14, bottle.y + 14, 28, 30);
    ctx.fillRect(bottle.x - 5, bottle.y - 4, 10, 18);
    ctx.fillStyle = colors.surface;
    ctx.fillRect(bottle.x - 6, bottle.y - 6, 12, 5);
  }

  for (const landed of state.landed) {
    ctx.globalAlpha = landed.bottle ? 1 : 0.35;
    drawRing(ctx, landed.x, landed.y);
  }
  ctx.globalAlpha = 1;

  if (state.ring) {
    const { x, y } = ringPosition(state.ring);
    drawRing(ctx, x, y);
  }

  // Where the ring would land now, swaying with the player's hand.
  if (state.phase === 'playing' && !state.ring && state.rings > 0) {
    const offset = sway(state.time);
    ctx.strokeStyle = colors.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(aim.x + offset.x, Math.min(aim.y + offset.y, HAND.y), 6, 0, Math.PI * 2);
    ctx.stroke();
    drawRing(ctx, HAND.x, HAND.y);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.rings}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: ROWS[1].y };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        throwRing(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
