// The shape of the island. Knows nothing about graphics or drones: this file must not import anything.
export const N = 32; // the field is N×N, only cells inside the island can be used
export const C = (N - 1) / 2;

// distance to the shore: negative on the field, positive outside
export function edge(x, y) {
  const dx = x - C, dy = y - C, a = Math.atan2(dy, dx);
  return Math.hypot(dx, dy) - (13.6 + Math.sin(a * 3 + 1) * .9 + Math.sin(a * 5) * .6);
}
export const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N && edge(x, y) < 0;
