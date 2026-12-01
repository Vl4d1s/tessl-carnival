import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  HAND,
  NECK_REACH,
  RINGS_PER_ROUND,
  bottleAt,
  createState,
  step,
  sway,
  throwRing,
} from './game';

describe('ring toss', () => {
  it('starts with a full set of rings, no score and a grid of bottles', () => {
    const state = createState();
    expect(state.rings).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.phase).toBe('playing');
    expect(state.bottles).toHaveLength(15);
  });

  it('scores more for bottles further back', () => {
    const state = createState();
    const byRow = [...new Set(state.bottles.map((b) => b.y))].sort((a, b) => a - b);
    const points = byRow.map((y) => state.bottles.find((b) => b.y === y)!.points);
    expect(points).toEqual([30, 20, 10]);
  });

  it('uses one ring per throw', () => {
    const state = createState();
    expect(throwRing(state, 400, 200)).toBe(true);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    throwRing(state, 400, 200);
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot throw once the rings run out', () => {
    const state = createState();
    state.rings = 0;
    expect(throwRing(state, 400, 200)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('sways the throw away from the aim with the shaky hand', () => {
    const state = createState();
    state.time = 0.7;
    throwRing(state, 400, 200);
    const offset = sway(0.7);
    expect(state.ring!.toX).toBeCloseTo(400 + offset.x);
    expect(state.ring!.toY).toBeCloseTo(200 + offset.y);
  });

  it('never lands a ring behind the player', () => {
    const state = createState();
    throwRing(state, 400, HAND.y + 100);
    expect(state.ring!.toY).toBeLessThanOrEqual(HAND.y);
  });

  it('scores a ring that lands on a bottle neck once it lands', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwRing(state, bottle.x, bottle.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(bottle.points);
    expect(state.landed).toEqual([{ x: bottle.x, y: bottle.y, bottle }]);
    expect(state.ring).toBeNull();
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    throwRing(state, 10, 450);
    step(state, FLIGHT_TIME);
    expect(state.score).toBe(0);
    expect(state.landed[0].bottle).toBeNull();
  });

  it('rings a neck within reach and misses one just out of reach', () => {
    const { bottles } = createState();
    const bottle = bottles[7];
    expect(bottleAt(bottles, bottle.x + NECK_REACH - 1, bottle.y)).toBe(bottle);
    expect(bottleAt(bottles, bottle.x + NECK_REACH + 1, bottle.y)).toBeNull();
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState();
    state.rings = 1;
    throwRing(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME);
    expect(state.phase).toBe('over');
  });
});
