/**
 * Birds that come down to rest on the Journal's page. They are the last few of the flock that
 * is always there: the shader draws them, and this only says how far each has left the flock
 * for its place on the edge. Nothing depends on it, and nothing waits for it.
 */
import { still } from './motion';
import { flockNear, PERCHES } from './shaders';

/** For the shader, four numbers for each bird. See uPerch and uPose there. */
export interface Resting { perch: Float32Array; pose: Float32Array }

/** Seconds, chosen at random between the two. */
const FIRST = [7, 22];
const QUIET = [28, 75];
const STAY = [18, 60];
/** Now and then nothing comes. */
const CHANCE = 0.75;
/** How near the pointer may come, in pixels. */
const SHY = 46;
/** Pixels of sky needed above the edge, and room between two birds. */
const SKY = 44;
const APART = 54;

const between = ([a, b]: number[]) => a + Math.random() * (b - a);
/** How high the way down and the way up swing over the edge. */
const SWING = [0.7, 1.4];
/** A phone has no room for this, and no pointer to come near with. */
const roomy = matchMedia('(min-width: 900px) and (min-height: 561px)');

interface Bird { state: 'flock' | 'coming' | 'resting' | 'leaving'; /** Where it stands, on the screen. */ x: number; top: number; k: number; speed: number; pull: number; pose: number; facing: number; look: number; until: number; stir: number; lift: number }

export const createBirds = () => {
  const birds: Bird[] = Array.from({ length: PERCHES }, () => ({ state: 'flock', x: 0, top: 0, k: 0, speed: 0, pull: 1, pose: 0, facing: 1, look: 1, until: 0, stir: 0, lift: SWING[0] }));
  const resting: Resting = { perch: new Float32Array(PERCHES * 4), pose: new Float32Array(PERCHES * 4) };
  let ledge: DOMRect | undefined;
  let next = Infinity, clock = 0;

  const leave = (bird: Bird, pull: number) => {
    if (bird.state === 'flock' || bird.state === 'leaving') return;
    bird.state = 'leaving';
    bird.pull = pull;
    next = Math.max(next === Infinity ? 0 : next, clock + between(QUIET));
  };

  document.addEventListener('ledge', (event) => {
    const before = ledge;
    ledge = (event as CustomEvent<DOMRect | undefined>).detail;
    if (ledge && (still.matches || !roomy.matches || ledge.top < SKY)) ledge = undefined;
    if (!ledge) { birds.forEach((bird, i) => { bird.until = Math.min(bird.until, clock + i * 0.12); leave(bird, 1.5); }); next = Infinity; return; }
    // The page moved from under them
    if (before && (Math.abs(before.left - ledge.left) > 1 || Math.abs(before.top - ledge.top) > 1 || Math.abs(before.width - ledge.width) > 1)) for (const bird of birds) leave(bird, 1.5);
    next = clock + between(FIRST);
  });
  const near = (event: PointerEvent) => {
    const startled = birds.find((bird) => bird.state !== 'flock' && bird.k > 0.8 && Math.hypot(event.clientX - bird.x, event.clientY - (bird.top - 6)) < SHY);
    if (!startled) return;
    leave(startled, 1.6);
    // Its neighbour goes too, a moment later
    for (const other of birds) if (other.state === 'resting' && Math.abs(other.x - startled.x) < APART * 2.5) other.until = Math.min(other.until, clock + 0.25);
  };
  document.addEventListener('pointermove', near, { passive: true });
  document.addEventListener('pointerdown', near, { passive: true });

  /** Calls one bird, if one is near enough to come without hurrying. */
  const call = (edge: DOMRect) => {
    const i = birds.findIndex((bird) => bird.state === 'flock' && bird.k === 0);
    if (i < 0) return false;
    const x = edge.left + edge.width * (0.08 + Math.random() * 0.84);
    if (birds.some((bird) => bird.state !== 'flock' && Math.abs(bird.x - x) < APART)) return false;
    const from = flockNear(7 - PERCHES + i, clock, innerWidth, innerHeight);
    const away = Math.abs(from.x - (x - innerWidth / 2) / innerHeight);
    if (away < 0.18 || away > 0.75 || Math.abs(from.x) > innerWidth / innerHeight / 2) return false;
    const facing = Math.sign((x - innerWidth / 2) / innerHeight - from.x);
    Object.assign(birds[i], { state: 'coming', x, top: edge.top, pull: 0.95 + Math.random() * 0.25, facing, look: 1, speed: 0 });
    return true;
  };

  /** One frame on. */
  const step = (now: number, dt: number) => {
    clock = now;
    if (ledge && now > next) {
      if (Math.random() > CHANCE) next = now + between(QUIET);
      // Sometimes a second follows soon after. When none is near, ask again shortly
      else next = now + (call(ledge) ? (Math.random() < 0.35 ? 2.5 + Math.random() * 5 : between(QUIET)) : 0.8);
    }
    birds.forEach((bird, i) => {
      if (bird.state !== 'flock') {
        if (still.matches) { bird.state = 'flock'; bird.k = bird.pose = bird.speed = 0; }
        const goal = bird.state === 'leaving' ? 0 : 1;
        // Drawn in ever more surely over the last stretch, so it lands instead of hovering
        const pull = goal && bird.k > 0.93 ? bird.pull * 2.6 : bird.pull;
        bird.speed += (pull * pull * (goal - bird.k) - 2 * pull * bird.speed) * dt;
        bird.k += bird.speed * dt;
        if (bird.state === 'coming' && bird.k > 0.9975) { Object.assign(bird, { state: 'resting', k: 1, speed: 0, until: now + between(STAY), stir: now + 3 + Math.random() * 6 }); }
        if (bird.state === 'resting') {
          bird.k = 1; bird.speed = 0;
          if (now > bird.until) leave(bird, 1.15);
          // A look the other way, now and then a turn. Mostly it is still
          else if (now > bird.stir) { if (Math.random() < 0.25) bird.facing *= -1; else bird.look *= -1; bird.stir = now + 4 + Math.random() * 11; }
        }
        if (bird.state === 'leaving' && bird.k < 0.004) Object.assign(bird, { state: 'flock', k: 0, speed: 0 });
      }
      bird.lift += (SWING[bird.state === 'leaving' ? 1 : 0] - bird.lift) * Math.min(dt * 5, 1);
      // Wings fold in a third of a second and open faster
      const folded = bird.state === 'resting' || (bird.state === 'coming' && bird.k > 0.994) ? 1 : 0;
      bird.pose += Math.sign(folded - bird.pose) * Math.min(Math.abs(folded - bird.pose), dt / (folded ? 0.32 : 0.12));
      const x = (bird.x - innerWidth / 2) / innerHeight, y = 0.5 - bird.top / innerHeight;
      resting.perch.set([x, y, bird.k, Math.min(Math.max(bird.k + bird.speed * 0.06, 0), 1)], i * 4);
      resting.pose.set([bird.pose, bird.facing, bird.look, bird.lift], i * 4);
    });
    if (import.meta.env.DEV) (window as unknown as { birds: unknown }).birds = { birds, call: () => ledge && call(ledge), at: () => clock };
    return resting;
  };
  return { step };
};
