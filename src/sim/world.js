// The ground as a height above every x (`drawn`: what the ground looks like, when logs are drawn separately). Runners run towards +x. Metres and kilograms.
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const LOG = { first: 5, every: 3.4, tall: 0.11, wide: 0.2 };

export const WORLDS = {
  stadion: { name: 'Stadion', about: 'Równa bieżnia', gravity: 9.8, grip: 1, flat: true, height: () => 0 },
  wydmy: { name: 'Wydmy', about: 'Coraz wyższe garby piasku', gravity: 9.8, grip: 0.75, height: x => smooth((x - 2) / 25) * (0.3 * Math.sin(x * 0.8) + 0.12 * Math.sin(x * 1.7 + 1)) },
  schody: { name: 'Schody', about: 'Stopień za stopniem w górę', gravity: 9.8, grip: 1, height: x => { const s = Math.max(0, x - 3) / 1.3, n = Math.floor(s); return 0.09 * (n + smooth((s - n) * 1.3 / 0.08)); } },
  klody: { drawn: () => 0, name: 'Kłody', about: 'Kłoda co kilka kroków', gravity: 9.8, grip: 1, height: x => { if (x < LOG.first - 1) return 0; const d = (x - LOG.first) - LOG.every * Math.round((x - LOG.first) / LOG.every), u = 1 - (d / LOG.wide) ** 2; return u > 0 ? LOG.tall * Math.sqrt(u) : 0; } },
  lod: { name: 'Lód', about: 'Prawie nie ma się czego złapać', gravity: 9.8, grip: 0.16, flat: true, height: () => 0 },
  ksiezyc: { name: 'Księżyc', about: 'Sześć razy słabsza grawitacja', gravity: 9.8 / 6, grip: 0.9, flat: true, height: () => 0 },
};
