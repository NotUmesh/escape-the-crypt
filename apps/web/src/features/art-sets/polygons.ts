type Point = readonly [number, number];
type Edge = readonly [Point, Point];

function edges(points: readonly Point[]): Edge[] {
  const first = points[0];
  return first === undefined ? [] : points.map((point, i) => [point, points[i + 1] ?? first]);
}

function turn([a, b]: Edge, c: Point): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onEdge(edge: Edge, point: Point): boolean {
  const [a, b] = edge;
  return turn(edge, point) === 0 && ([0, 1] as const).every((i) =>
    point[i] >= Math.min(a[i], b[i]) && point[i] <= Math.max(a[i], b[i]));
}

function crosses(a: Edge, b: Edge): boolean {
  return (turn(a, b[0]) * turn(a, b[1]) < 0 && turn(b, a[0]) * turn(b, a[1]) < 0) ||
    b.some((point) => onEdge(a, point)) || a.some((point) => onEdge(b, point));
}

function contains([x, y]: Point, border: readonly Edge[]): boolean {
  let inside = false;
  for (const [[ax, ay], [bx, by]] of border) {
    if ((ay > y) !== (by > y) && x < ax + ((bx - ax) * (y - ay)) / (by - ay)) inside = !inside;
  }
  return inside;
}

/** Boundary contact counts: the ghost lane must stay clear of interactive areas. */
export function polygonsOverlap(a: readonly Point[], b: readonly Point[]): boolean {
  const aEdges = edges(a);
  const bEdges = edges(b);
  return aEdges.some((edge) => bEdges.some((other) => crosses(edge, other))) ||
    a.some((point) => contains(point, bEdges)) || b.some((point) => contains(point, aEdges));
}
