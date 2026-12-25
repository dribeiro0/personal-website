/**
 * One or two small fish, for the sea below what the birds are for the sky. Each crosses the
 * water in its own time, now and then turns back, and is often out of sight.
 */
import { FISH } from './deep-shaders';

interface Fish { x: number; y: number; level: number; way: number; facing: number; pace: number; speed: number; effort: number; stroke: number; tilt: number; think: number; turn: number; size: number; away: number; asked: boolean }

const between = (a: number, b: number) => a + Math.random() * (b - a);

export const createFish = () => {
  const spots = new Float32Array(FISH * 4), swims = new Float32Array(FISH * 4);
  // The first is in sight on arrival, the second comes along later
  const fish: Fish[] = [
    { size: 0.056, x: -0.66, y: 0.34, way: 1, away: 0 },
    { size: 0.040, x: 0.95, y: 0.47, way: -1, away: 5 },
  ].slice(0, FISH).map((one) => ({ ...one, level: one.y, facing: one.way, pace: 0.040, speed: 0.03, effort: 0.4, stroke: Math.random() * 6, tilt: 0, think: 2, turn: between(14, 30), asked: false }));

  /** One frame on. `halfway` is half the width of the screen, in screen heights. */
  const step = (dt: number, halfway: number) => {
    fish.forEach((one, i) => {
      if (one.away > 0) one.away -= dt;
      else {
        one.think -= dt; one.turn -= dt;
        // A few strokes, then a glide
        if (one.think < 0) { one.pace = Math.random() < 0.45 ? 0.014 : between(0.035, 0.070); one.level = Math.min(Math.max(one.level + between(-0.05, 0.05), 0.24), 0.54); one.think = between(1.6, 4.5); }
        // The document is in the way: mostly it turns before it gets there
        const edge = Math.abs(one.x) < 0.56 && Math.sign(one.x) === -one.way && halfway > 0.6;
        if (edge && !one.asked) { one.asked = true; if (Math.random() < 0.75) { one.way *= -1; one.turn = between(22, 60); } }
        if (!edge && Math.abs(one.x) > 0.62) one.asked = false;
        if (one.turn < 0) { if (Math.abs(one.x) < halfway * 0.9) one.way *= -1; one.turn = between(22, 60); }
        one.facing += Math.sign(one.way - one.facing) * Math.min(Math.abs(one.way - one.facing), dt * 1.5);
        const goal = one.pace * (0.6 + 0.4 * Math.abs(one.facing));
        one.speed += (goal - one.speed) * Math.min(dt * (goal > one.speed ? 1.8 : 0.7), 1);
        one.effort += ((goal > one.speed * 1.02 ? 1 : 0.22) - one.effort) * Math.min(dt * 2.2, 1);
        one.stroke -= dt * (2.4 + 7.5 * one.effort);
        const rise = (one.level - one.y) * 0.22;
        one.y += rise * dt;
        one.x += one.facing * one.speed * dt;
        // Nose toward where it is going. y grows downward
        one.tilt += (Math.atan2(rise, one.speed + 0.02) * 0.7 - one.tilt) * Math.min(dt * 1.6, 1);
        // Gone: later it, or another like it, comes in from one side
        if (Math.abs(one.x) > halfway + one.size && Math.sign(one.x) === one.way) {
          one.way = Math.random() < 0.5 ? 1 : -1;
          one.facing = one.way;
          one.x = -one.way * (halfway + one.size);
          one.y = one.level = between(0.26, 0.54);
          one.away = between(4, 20);
        }
      }
      spots.set([one.x, one.y, one.size, one.facing || 0.01], i * 4);
      swims.set([one.stroke, one.effort, one.tilt, i * 2.1], i * 4);
    });
  };
  return { spots, swims, step };
};
