import {
  AcDbArc,
  AcDbCircle,
  AcDbEntity,
  AcDbLine,
  AcGePoint3dLike
} from '@mlightcad/data-model'

/**
 * Analytic tangent-tangent-radius (TTR) circle solver.
 *
 * A circle of radius R tangent to a line has its center on one of the two
 * lines offset by ±R; tangent to a circle/arc its center lies on one of the
 * two concentric locus circles r+R (external) or |r-R| (internal).
 * Intersecting the locus pairs of the two targets enumerates every candidate
 * center. Degenerate infinite families (parallel lines exactly 2R apart,
 * concentric circles with matching locus radii) are constructed from the
 * first pick point instead, matching AutoCAD's pick-point disambiguation.
 */

const EPS = 1e-6
const PARALLEL_EPS = 1e-9
const TAU = Math.PI * 2

type Vec = { x: number; y: number }

interface TtrLine {
  kind: 'line'
  /** Point on the (infinite) line. */
  p: AcGePoint3dLike
  /** Unit direction. */
  d: Vec
  /** Unit normal (left of direction). */
  n: Vec
}

interface TtrRound {
  kind: 'circle' | 'arc'
  c: AcGePoint3dLike
  r: number
  /** Arc parameter range in OCS radians, CCW from start to end. */
  start: number
  end: number
  /** Extrusion sign: -1 mirrors OCS angles into WCS. */
  sign: number
}

export type AcApTtrTarget = TtrLine | TtrRound

/** One tangent circle candidate with its touch points on both targets. */
export interface AcApTtrSolution {
  center: AcGePoint3dLike
  radius: number
  tangent1: AcGePoint3dLike
  tangent2: AcGePoint3dLike
}

const sub = (a: Vec, b: Vec): Vec => ({
  x: a.x - b.x,
  y: a.y - b.y
})
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y
const cross = (a: Vec, b: Vec) => a.x * b.y - a.y * b.x
const len = (a: Vec) => Math.hypot(a.x, a.y)
const unit = (a: Vec): Vec => {
  const l = len(a)
  return l > EPS ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 }
}
const add = (a: Vec, b: Vec, s = 1): AcGePoint3dLike => ({
  x: a.x + b.x * s,
  y: a.y + b.y * s,
  z: 0
})
const dist = (a: Vec, b: Vec) => len(sub(a, b))

/** Normalizes an angle into [0, TAU). */
const normAngle = (a: number) => {
  let t = a % TAU
  if (t < 0) t += TAU
  return t
}

/** CCW sweep from `from` to `to` in [0, TAU). */
const ccwDelta = (from: number, to: number) => normAngle(to - from)

/**
 * Converts a database entity into a solver target, or undefined when the
 * entity type is not supported (only lines, circles and arcs are).
 */
export function acapTtrTargetFromEntity(
  entity: AcDbEntity | undefined
): AcApTtrTarget | undefined {
  if (entity instanceof AcDbLine) {
    const d = unit(sub(entity.endPoint, entity.startPoint))
    return {
      kind: 'line',
      p: { x: entity.startPoint.x, y: entity.startPoint.y, z: 0 },
      d,
      n: { x: -d.y, y: d.x }
    }
  }
  if (entity instanceof AcDbCircle || entity instanceof AcDbArc) {
    const sign = (entity.normal?.z ?? 1) < 0 ? -1 : 1
    return {
      kind: entity instanceof AcDbArc ? 'arc' : 'circle',
      c: { x: entity.center.x, y: entity.center.y, z: 0 },
      r: entity.radius,
      start: entity instanceof AcDbArc ? entity.startAngle : 0,
      end: entity instanceof AcDbArc ? entity.endAngle : TAU,
      sign
    }
  }
  return undefined
}

/** Foot of perpendicular from a point onto an infinite line. */
const projectOnLine = (line: TtrLine, q: AcGePoint3dLike): AcGePoint3dLike =>
  add(line.p, line.d, dot(sub(q, line.p), line.d))

/**
 * Touch point of a tangent circle centered at `o` with `radius` on a round
 * target. External tangency and internal tangency with the target inside
 * the solution circle touch on opposite sides of the target center.
 */
const touchOnRound = (
  round: TtrRound,
  o: AcGePoint3dLike,
  radius: number
): AcGePoint3dLike => {
  const d = dist(o, round.c)
  const internal =
    Math.abs(d - Math.abs(round.r - radius)) <
    Math.abs(d - (round.r + radius))
  const sign = internal && radius > round.r ? -1 : 1
  return add(round.c, unit(sub(o, round.c)), round.r * sign)
}

/** True when the touch point lies inside the arc's parameter range. */
const isOnArc = (target: AcApTtrTarget, touch: AcGePoint3dLike): boolean => {
  if (target.kind !== 'arc') return true
  const round = target
  const wcs = Math.atan2(touch.y - round.c.y, touch.x - round.c.x)
  // AcDbArc stores start/end in OCS; for -Z extrusion data-model mirrors
  // X (OCS X = -WCS X, OCS Y = WCS Y), same convention as AcApArcCmd.
  const ocs = normAngle(round.sign === -1 ? Math.PI - wcs : wcs)
  const sweep = ccwDelta(round.start, round.end)
  return ccwDelta(round.start, ocs) <= sweep + 1e-6
}

/** Offset lines / concentric locus circles carrying tangent-circle centers. */
const lociOf = (
  target: AcApTtrTarget,
  radius: number
): { lines: TtrLine[]; rounds: TtrRound[] } => {
  if (target.kind === 'line') {
    return {
      lines: [
        { ...target, p: add(target.p, target.n, radius) },
        { ...target, p: add(target.p, target.n, -radius) }
      ],
      rounds: []
    }
  }
  const rounds: TtrRound[] = [{ ...target, r: target.r + radius }]
  const inner = Math.abs(target.r - radius)
  // A zero-radius locus would coincide with the target circle itself.
  if (inner > EPS) rounds.push({ ...target, r: inner })
  return { lines: [], rounds }
}

const intersectLines = (a: TtrLine, b: TtrLine): AcGePoint3dLike[] => {
  const denom = cross(a.d, b.d)
  if (Math.abs(denom) < PARALLEL_EPS) return []
  const t = cross(sub(b.p, a.p), b.d) / denom
  return [add(a.p, a.d, t)]
}

const intersectLineRound = (
  line: TtrLine,
  round: TtrRound
): AcGePoint3dLike[] => {
  const f = sub(line.p, round.c)
  const b = 2 * dot(f, line.d)
  const c = dot(f, f) - round.r * round.r
  const disc = b * b - 4 * c
  if (disc < -EPS) return []
  const h = Math.sqrt(Math.max(0, disc))
  const points = [add(line.p, line.d, (-b + h) / 2)]
  if (h > EPS) points.push(add(line.p, line.d, (-b - h) / 2))
  return points
}

const intersectRounds = (a: TtrRound, b: TtrRound): AcGePoint3dLike[] => {
  const dv = sub(b.c, a.c)
  const d = len(dv)
  if (d < EPS || d > a.r + b.r + EPS || d < Math.abs(a.r - b.r) - EPS) {
    return []
  }
  const u = unit(dv)
  const x = (a.r * a.r - b.r * b.r + d * d) / (2 * d)
  const h2 = a.r * a.r - x * x
  if (h2 < -EPS) return []
  const h = Math.sqrt(Math.max(0, h2))
  const mid = add(a.c, u, x)
  const perp = { x: -u.y, y: u.x, z: 0 }
  const points = [add(mid, perp, h)]
  if (h > EPS) points.push(add(mid, perp, -h))
  return points
}

/**
 * Enumerates every circle of `radius` tangent to both targets.
 *
 * `pick1` is the cursor point used to pick the first target; it only
 * matters for the degenerate infinite families, where it anchors the
 * single constructed solution.
 */
export function acapSolveTtrCircle(
  target1: AcApTtrTarget,
  target2: AcApTtrTarget,
  radius: number,
  pick1?: AcGePoint3dLike
): AcApTtrSolution[] {
  if (!(radius > EPS)) return []
  const solutions: AcApTtrSolution[] = []
  const push = (center: AcGePoint3dLike) => {
    if (solutions.some(s => dist(s.center, center) < EPS)) return
    const tangent1 =
      target1.kind === 'line'
        ? projectOnLine(target1, center)
        : touchOnRound(target1, center, radius)
    const tangent2 =
      target2.kind === 'line'
        ? projectOnLine(target2, center)
        : touchOnRound(target2, center, radius)
    if (dist(center, tangent1) < EPS || dist(center, tangent2) < EPS) return
    if (!isOnArc(target1, tangent1) || !isOnArc(target2, tangent2)) return
    solutions.push({ center, radius, tangent1, tangent2 })
  }

  // Infinite family: parallel lines exactly 2R apart. The first pick point
  // becomes the touch point on line 1; the center sits towards line 2.
  if (target1.kind === 'line' && target2.kind === 'line') {
    if (Math.abs(cross(target1.d, target2.d)) < PARALLEL_EPS) {
      const gap = Math.abs(dot(sub(target2.p, target1.p), target1.n))
      if (Math.abs(gap - 2 * radius) < EPS) {
        const touch = projectOnLine(target1, pick1 ?? target1.p)
        const side = dot(sub(target2.p, touch), target1.n) >= 0 ? 1 : -1
        push(add(touch, target1.n, side * radius))
      }
      return solutions
    }
  }

  // Infinite family: concentric rounds with matching locus radii. The first
  // pick point anchors the direction; each matching locus pair yields one
  // constructed solution (two for coincident circles: outside and inside).
  if (target1.kind !== 'line' && target2.kind !== 'line') {
    if (dist(target1.c, target2.c) < EPS) {
      const loci1 = lociOf(target1, radius).rounds
      const loci2 = lociOf(target2, radius).rounds
      const dir = unit(sub(pick1 ?? add(target1.c, { x: 1, y: 0 }), target1.c))
      for (const a of loci1) {
        if (loci2.some(b => Math.abs(a.r - b.r) < EPS)) {
          push(add(target1.c, dir, a.r))
        }
      }
      if (solutions.length) return solutions
    }
  }

  const loci1 = lociOf(target1, radius)
  const loci2 = lociOf(target2, radius)
  for (const l1 of loci1.lines) {
    for (const l2 of loci2.lines) intersectLines(l1, l2).forEach(push)
    for (const r2 of loci2.rounds) intersectLineRound(l1, r2).forEach(push)
  }
  for (const r1 of loci1.rounds) {
    for (const l2 of loci2.lines) intersectLineRound(l2, r1).forEach(push)
    for (const r2 of loci2.rounds) intersectRounds(r1, r2).forEach(push)
  }
  return solutions
}

/**
 * Chooses the solution whose touch points lie closest to the pick points,
 * prioritizing the first target (AutoCAD pick-point disambiguation).
 */
export function acapPickTtrByPickPoints(
  solutions: AcApTtrSolution[],
  pick1?: AcGePoint3dLike,
  pick2?: AcGePoint3dLike
): AcApTtrSolution {
  const score = (s: AcApTtrSolution) => {
    const d1 = pick1 ? dist(s.tangent1, pick1) : 0
    const d2 = pick2 ? dist(s.tangent2, pick2) : 0
    return { d1, d2 }
  }
  return solutions.reduce((best, s) => {
    const a = score(best)
    const b = score(s)
    if (Math.abs(a.d1 - b.d1) > EPS) return b.d1 < a.d1 ? s : best
    return b.d2 < a.d2 ? s : best
  })
}

/** Chooses the solution whose center is nearest to the cursor. */
export function acapPickTtrByCursor(
  solutions: AcApTtrSolution[],
  cursor: AcGePoint3dLike
): AcApTtrSolution {
  return solutions.reduce((best, s) =>
    dist(s.center, cursor) < dist(best.center, cursor) ? s : best
  )
}

/** One tangent circle candidate touching three targets. */
export interface AcApTttSolution extends AcApTtrSolution {
  tangent3: AcGePoint3dLike
}

/** Linear equation a·o + b·R = d over the center (x,y) and radius R. */
interface TttRow {
  a: Vec
  b: number
  d: number
}

/** Solves a1·o = rhs.x, a2·o = rhs.y; undefined when singular. */
const solve2x2 = (a1: Vec, a2: Vec, rhs: Vec): Vec | undefined => {
  const det = cross(a1, a2)
  if (Math.abs(det) < PARALLEL_EPS * Math.max(1, len(a1) * len(a2))) {
    return undefined
  }
  return {
    x: (rhs.x * a2.y - a1.y * rhs.y) / det,
    y: (a1.x * rhs.y - rhs.x * a2.x) / det
  }
}

/** Real roots of a·t² + b·t + c = 0, degrading to linear when a ≈ 0. */
const solveQuadratic = (a: number, b: number, c: number): number[] => {
  if (Math.abs(a) < 1e-12) {
    return Math.abs(b) > EPS ? [-c / b] : []
  }
  const disc = b * b - 4 * a * c
  const tol = EPS * Math.max(1, b * b, Math.abs(4 * a * c))
  if (disc < -tol) return []
  const h = Math.sqrt(Math.max(0, disc))
  const roots = [(-b + h) / (2 * a)]
  if (h > EPS) roots.push((-b - h) / (2 * a))
  return roots
}

/**
 * Enumerates every circle tangent to all three targets (Apollonius problem
 * extended with lines). Each target contributes a signed tangency branch:
 * lines give the linear equation n·o − s·R = n·p, rounds give the quadratic
 * |o−c|² = (r + e·R)². Differences of two round equations are linear, so
 * every sign combination reduces to either a 3×3 linear system (three
 * lines) or two linear rows plus one quadratic. Singular systems describe
 * parallel / concentric configurations: fixed-R cases intersect a center
 * line with a locus circle, dependent infinite families are anchored at
 * the first pick point, matching AutoCAD's pick-point disambiguation.
 *
 * @param target1 - First tangent target.
 * @param target2 - Second tangent target.
 * @param target3 - Third tangent target.
 * @param pick1 - Cursor point used to pick the first target; anchors the
 *   degenerate infinite families.
 * @returns All tangent circle candidates with their three touch points.
 */
export function acapSolveTttCircle(
  target1: AcApTtrTarget,
  target2: AcApTtrTarget,
  target3: AcApTtrTarget,
  pick1?: AcGePoint3dLike
): AcApTttSolution[] {
  const targets = [target1, target2, target3]
  const solutions: AcApTttSolution[] = []

  const push = (
    center: AcGePoint3dLike,
    radius: number,
    signs: number[]
  ) => {
    if (!(radius > EPS)) return
    if (solutions.some(s => dist(s.center, center) < EPS)) return
    const tol = EPS * Math.max(1, radius)
    const touches: AcGePoint3dLike[] = []
    for (let i = 0; i < 3; i++) {
      const t = targets[i]
      if (t.kind === 'line') {
        if (
          Math.abs(dot(t.n, sub(center, t.p)) - signs[i] * radius) > tol
        ) {
          return
        }
        touches.push(projectOnLine(t, center))
      } else {
        const locus = Math.abs(t.r + signs[i] * radius)
        if (Math.abs(dist(center, t.c) - locus) > tol) return
        const touch = touchOnRound(t, center, radius)
        if (!isOnArc(t, touch)) return
        touches.push(touch)
      }
    }
    solutions.push({
      center,
      radius,
      tangent1: touches[0],
      tangent2: touches[1],
      tangent3: touches[2]
    })
  }

  for (let mask = 0; mask < 8; mask++) {
    const signs = targets.map((_, i) => (((mask >> i) & 1) === 0 ? 1 : -1))
    const rows: TttRow[] = []
    const rounds: number[] = []
    targets.forEach((t, i) => {
      if (t.kind === 'line') {
        rows.push({ a: t.n, b: -signs[i], d: dot(t.n, t.p) })
      } else {
        rounds.push(i)
      }
    })

    if (rounds.length === 0) {
      // Three lines: 3×3 linear system in (x, y, R) via Cramer's rule.
      const [r1, r2, r3] = rows
      const det =
        r1.a.x * (r2.a.y * r3.b - r2.b * r3.a.y) -
        r1.a.y * (r2.a.x * r3.b - r2.b * r3.a.x) +
        r1.b * (r2.a.x * r3.a.y - r2.a.y * r3.a.x)
      if (Math.abs(det) < PARALLEL_EPS) continue
      const x =
        (r1.d * (r2.a.y * r3.b - r2.b * r3.a.y) -
          r1.a.y * (r2.d * r3.b - r2.b * r3.d) +
          r1.b * (r2.d * r3.a.y - r2.a.y * r3.d)) /
        det
      const y =
        (r1.a.x * (r2.d * r3.b - r2.b * r3.d) -
          r1.d * (r2.a.x * r3.b - r2.b * r3.a.x) +
          r1.b * (r2.a.x * r3.d - r2.d * r3.a.x)) /
        det
      const radius =
        (r1.a.x * (r2.a.y * r3.d - r2.d * r3.a.y) -
          r1.a.y * (r2.a.x * r3.d - r2.d * r3.a.x) +
          r1.d * (r2.a.x * r3.a.y - r2.a.y * r3.a.x)) /
        det
      push({ x, y, z: 0 }, radius, signs)
      continue
    }

    // At least one round: round-equation differences are linear rows, so
    // together with the line rows there are exactly two linear rows left.
    const i0 = rounds[0]
    const round0 = targets[i0] as TtrRound
    const e0 = signs[i0]
    for (let k = 1; k < rounds.length; k++) {
      const tj = targets[rounds[k]] as TtrRound
      const ej = signs[rounds[k]]
      rows.push({
        a: { x: 2 * (tj.c.x - round0.c.x), y: 2 * (tj.c.y - round0.c.y) },
        b: 2 * (ej * tj.r - e0 * round0.r),
        d:
          tj.c.x * tj.c.x +
          tj.c.y * tj.c.y -
          round0.c.x * round0.c.x -
          round0.c.y * round0.c.y -
          tj.r * tj.r +
          round0.r * round0.r
      })
    }
    const [r1, r2] = rows
    const det = cross(r1.a, r2.a)
    if (Math.abs(det) > PARALLEL_EPS * Math.max(1, len(r1.a) * len(r2.a))) {
      // Center is affine in R: o = u + v·R; substitute into the remaining
      // quadratic round equation.
      const u = solve2x2(r1.a, r2.a, { x: r1.d, y: r2.d })
      const v = solve2x2(r1.a, r2.a, { x: -r1.b, y: -r2.b })
      if (!u || !v) continue
      const w = sub(u, round0.c)
      const qa = dot(v, v) - 1
      const qb = 2 * (dot(w, v) - e0 * round0.r)
      const qc = dot(w, w) - round0.r * round0.r
      for (const radius of solveQuadratic(qa, qb, qc)) {
        push(add(u, v, radius), radius, signs)
      }
      continue
    }

    // Singular center minor. A pure-R row (concentric rounds or parallel
    // lines with opposed signs) fixes the radius outright.
    const locusRadius = (radius: number) => Math.abs(round0.r + e0 * radius)
    const pushOnCenterLine = (row: TttRow, radius: number) => {
      const rad = locusRadius(radius)
      if (!(rad > EPS) || len(row.a) < EPS) return
      const n = unit(row.a)
      const k = (row.d - row.b * radius) / len(row.a)
      const line: TtrLine = {
        kind: 'line',
        p: { x: n.x * k, y: n.y * k, z: 0 },
        d: { x: -n.y, y: n.x },
        n
      }
      const locus: TtrRound = {
        kind: 'circle',
        c: round0.c,
        r: rad,
        start: 0,
        end: TAU,
        sign: 1
      }
      for (const center of intersectLineRound(line, locus)) {
        push(center, radius, signs)
      }
    }
    const pure1 = len(r1.a) < EPS
    const pure2 = len(r2.a) < EPS
    if (pure1 && pure2) {
      // Concentric rounds: both rows only constrain R; the center stays
      // free on a locus circle, anchored by the first pick direction.
      const row = Math.abs(r1.b) > EPS ? r1 : r2
      if (Math.abs(row.b) < EPS) continue
      const radius = row.d / row.b
      const tol = EPS * Math.max(1, Math.abs(r1.d), Math.abs(r2.d))
      if (
        Math.abs(r1.b * radius - r1.d) > tol ||
        Math.abs(r2.b * radius - r2.d) > tol
      ) {
        continue
      }
      const rad = locusRadius(radius)
      if (!(rad > EPS)) continue
      const dir = unit(sub(pick1 ?? add(round0.c, { x: 1, y: 0 }), round0.c))
      push(add(round0.c, dir, rad), radius, signs)
      continue
    }
    if (pure1 || pure2) {
      const pure = pure1 ? r1 : r2
      const other = pure1 ? r2 : r1
      if (Math.abs(pure.b) < EPS) continue
      pushOnCenterLine(other, pure.d / pure.b)
      continue
    }
    // Parallel center coefficients: eliminate the center to fix R, or the
    // rows are dependent and describe an infinite family.
    const k =
      Math.abs(r1.a.x) > Math.abs(r1.a.y) ? r2.a.x / r1.a.x : r2.a.y / r1.a.y
    const db = r2.b - k * r1.b
    const dd = r2.d - k * r1.d
    if (Math.abs(db) > EPS) {
      pushOnCenterLine(r1, dd / db)
      continue
    }
    if (Math.abs(dd) > EPS * Math.max(1, Math.abs(r1.d), Math.abs(r2.d))) {
      continue
    }
    // Dependent rows (coincident lines / special collinear layouts): anchor
    // the touch point on the first line target at the first pick point.
    const li = targets.findIndex(t => t.kind === 'line')
    if (li < 0) continue
    const line = targets[li] as TtrLine
    const touch = projectOnLine(line, pick1 ?? line.p)
    const w = sub(touch, round0.c)
    const denom = 2 * (signs[li] * dot(w, line.n) - e0 * round0.r)
    if (Math.abs(denom) < EPS) continue
    const radius = (round0.r * round0.r - dot(w, w)) / denom
    push(add(touch, line.n, signs[li] * radius), radius, signs)
  }
  return solutions
}

/**
 * Chooses the solution whose touch points lie closest to the pick points,
 * prioritizing the first target, then the second, then the third.
 */
export function acapPickTttByPickPoints(
  solutions: AcApTttSolution[],
  pick1?: AcGePoint3dLike,
  pick2?: AcGePoint3dLike,
  pick3?: AcGePoint3dLike
): AcApTttSolution {
  const score = (s: AcApTttSolution) => [
    pick1 ? dist(s.tangent1, pick1) : 0,
    pick2 ? dist(s.tangent2, pick2) : 0,
    pick3 ? dist(s.tangent3, pick3) : 0
  ]
  return solutions.reduce((best, s) => {
    const a = score(best)
    const b = score(s)
    for (let i = 0; i < 3; i++) {
      if (Math.abs(a[i] - b[i]) > EPS) return b[i] < a[i] ? s : best
    }
    return best
  })
}