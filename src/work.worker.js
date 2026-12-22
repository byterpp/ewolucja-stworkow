import { race } from './sim/walk.js';
import { bout } from './sim/fight.js';
import { WORLDS } from './sim/world.js';
import { shape } from './view/anatomy.js';

onmessage = ({ data: { job, i, race: runner, world, bout: pair, seed, shape: genome, look } }) => {
  if (runner) return postMessage({ job, i, out: race(runner, WORLDS[world]) });
  if (pair) return postMessage({ job, i, out: bout(...pair, seed) });
  const out = shape(genome, look);
  postMessage({ job, i, out }, Object.values(out).filter(ArrayBuffer.isView).map(a => a.buffer));
};
