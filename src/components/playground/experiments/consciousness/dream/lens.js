import { query } from './net'
import { EXTENT } from './engine'

const PATH_STEPS = 16

/**
 * For each noise seed e (world units):
 *   land   where one mean jump puts it: e - u(e, 0, 1)
 *   mean   the trajectory the mean flow predicts, every point in ONE
 *          evaluation from e:  z_s = e - (1 - s) u(e, s, 1)
 *   curve  the trajectory traced the old way, 16 small instant steps
 *          z <- z - dt u(z, t, t)
 */
export const seedPaths = (params, seeds) => {
  const k = seeds.length
  const nq = k * (PATH_STEPS + 1)
  const q = new Float32Array(nq * 4)
  const u = new Float32Array(nq * 2)
  seeds.forEach((e, i) => {
    for (let j = 0; j <= PATH_STEPS; j++) {
      const s = 1 - j / PATH_STEPS
      const o = (i * (PATH_STEPS + 1) + j) * 4
      q[o] = e.x; q[o + 1] = e.y; q[o + 2] = s; q[o + 3] = 1
    }
  })
  query(params, q, nq, u)
  const out = seeds.map((e, i) => {
    const mean = []
    for (let j = 0; j <= PATH_STEPS; j++) {
      const s = 1 - j / PATH_STEPS
      const o = i * (PATH_STEPS + 1) + j
      mean.push({ x: e.x - (1 - s) * u[o * 2], y: e.y - (1 - s) * u[o * 2 + 1] })
    }
    return { e, mean, land: mean[PATH_STEPS], curve: [{ x: e.x, y: e.y }] }
  })
  // instant steps run in lockstep for all seeds
  const qi = new Float32Array(k * 4)
  const ui = new Float32Array(k * 2)
  const z = seeds.map(e => ({ x: e.x, y: e.y }))
  for (let j = 0; j < PATH_STEPS; j++) {
    const t = 1 - j / PATH_STEPS
    z.forEach((p, i) => { qi[i * 4] = p.x; qi[i * 4 + 1] = p.y; qi[i * 4 + 2] = t; qi[i * 4 + 3] = t })
    query(params, qi, k, ui)
    z.forEach((p, i) => {
      p.x -= ui[i * 2] / PATH_STEPS
      p.y -= ui[i * 2 + 1] / PATH_STEPS
      out[i].curve.push({ x: p.x, y: p.y })
    })
  }
  return out
}

/** Displacement (t - r) u(z, r, t) on a grid: where a point at z would jump to by time r. */
export const field = (params, r, t, n = 13) => {
  const q = new Float32Array(n * n * 4)
  const u = new Float32Array(n * n * 2)
  const span = EXTENT * 0.86
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 4
      q[o] = (i / (n - 1) * 2 - 1) * span
      q[o + 1] = (j / (n - 1) * 2 - 1) * span
      q[o + 2] = r
      q[o + 3] = t
    }
  }
  query(params, q, n * n, u)
  const h = t - r
  const arrows = []
  for (let k = 0; k < n * n; k++) {
    // on the diagonal the jump is zero: show the instant velocity over a short dt
    const scale = h > 0.02 ? h : 0.12
    arrows.push({ x: q[k * 4], y: q[k * 4 + 1], dx: -scale * u[k * 2], dy: -scale * u[k * 2 + 1], instant: h <= 0.02 })
  }
  return arrows
}
