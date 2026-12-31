// Models of what stands on the island besides plants: mountains, the base, targets, air defences. r is a seeded random generator.
import { P, of, snow } from './parts.js';

const ROCK = ['#9b9189', '#8e857e', '#a69b91'], SNOWCAP = '#f4f3ee';
const LAMP = '#ffd98a';

// one peak and two lower ones at its side; wider than the tile, so neighbours join into a ridge
export function mountain(r, height, capped) {
  const color = of(r, ROCK), turn = r() * 6.28, R = .74;
  // the top of a cone, a little wider than the cone itself
  const top = (part, q, extra) => part('cone', 0, height * (1 - q / 2) + .02, 0, R * q * 1.08, height * q, R * q * 1.08, ...extra);
  return [
    P('cone', 0, height / 2, 0, R, height, R, color),
    ...[0, 1].map(i => {
      const a = turn + i * 2.4 + r(), h = height * (.4 + r() * .2);
      return P('cone', Math.cos(a) * .34, h / 2, Math.sin(a) * .34, .42, h, .42, of(r, ROCK), { r: r() * 3 });
    }),
    ...(capped ? [top(P, .36, [SNOWCAP])] : []),
    top(snow, .6, []),
  ];
}

// a landing pad with a ring on it and a lamp in the corner
export const pad = () => [
  P('rbox', 0, .04, 0, .94, .08, .94, '#76828d'),
  P('cyl', 0, .085, 0, .35, .02, .35, '#f2e9d2'),
  P('cyl', 0, .09, 0, .27, .022, .27, '#76828d'),
  P('box', 0, .1, 0, .22, .022, .06, '#f2e9d2'),
  ...[-1, 1].map(s => P('box', s * .11, .1, 0, .055, .022, .26, '#f2e9d2')),
  P('cyl', .39, .12, .39, .04, .1, .04, '#4e5962'),
  P('ball', .39, .19, .39, .045, .045, .045, '#e98b4a', { day: 1 }),
  P('ball', .39, .19, .39, .06, .06, .06, LAMP, { glow: 1, night: 1, noShadow: 1 }),
];

// a target: a striped beacon tower, seen from afar
export const beacon = () => [
  P('cyl', 0, .06, 0, .4, .12, .4, '#cdbfa6'),
  ...[0, 1, 2, 3].map(i => P('cyl', 0, .27 + i * .3, 0, .25 - i * .035, .3, .25 - i * .035, i % 2 ? '#fbf3e2' : '#3f8fb5')),
  P('cyl', 0, 1.34, 0, .2, .05, .2, '#4e5962'),
  P('cyl', 0, 1.45, 0, .1, .18, .1, '#ffe7a8', { day: 1 }),
  P('cyl', 0, 1.45, 0, .12, .18, .12, LAMP, { glow: 1, night: 1, noShadow: 1 }),
  P('cone', 0, 1.62, 0, .19, .18, .19, '#3f8fb5'),
];

// an air defence: a turret with two barrels behind a ring of sandbags
export const turret = r => [
  ...Array.from({ length: 9 }, (_, i) => {
    const a = i / 9 * 6.283;
    return P('ball', Math.cos(a) * .38, .08, Math.sin(a) * .38, .14, .1, .11, of(r, ['#c9b184', '#bda476', '#d3bd92']), { r: -a + 1.57 });
  }),
  P('cyl', 0, .16, 0, .24, .32, .24, '#5c5f4c'),
  P('rbox', 0, .42, 0, .4, .26, .42, '#6d7058'),
  ...[-1, 1].map(s => P('cyl', s * .11, .68, .3, .045, .72, .045, '#3f423a', { rx: .8 })),
  P('ball', 0, .6, -.08, .07, .07, .07, '#d8503f', { day: 1 }),
  P('ball', 0, .6, -.08, .08, .08, .08, '#ff6a52', { glow: 1, night: 1, noShadow: 1 }),
];
