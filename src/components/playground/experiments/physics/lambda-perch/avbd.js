// Augmented Vertex Block Descent for 2D rigid boxes.
// After Giles, Diaz and Yuksel, "Augmented Vertex Block Descent",
// ACM Transactions on Graphics 44(4), SIGGRAPH 2025.
//
// Every body takes its own small Newton step (a 3x3 solve) while its
// neighbours hold still. Hard constraints carry a Lagrange multiplier
// lambda and a penalty stiffness k that ramps up while the constraint is
// violated, so a feather can hold up an anvil without the solver needing
// an infinite spring. Bodies are visited one graph colour at a time:
// bodies of one colour share no constraint, so on a GPU they would all
// take their step at once.

import { collide, pointInBox } from './collide'

export const PARAMS = {
  dt: 1 / 60,
  gravity: -10,
  iterations: 12,
  beta: 1000000,
  gamma: 0.99,
  augmented: true,
  fixedPenalty: 20000
}
export const PENALTY_MIN = 1
export const PENALTY_MAX = 1e9
const STICK = 0.01
const SPIN_CAP = 50
const LOAD_FLOOR = 10

let nextId = 1

export class Body {
  constructor ({ x, y, a = 0, w, h, density = 1, friction = 0.5, kind = 'block', fixed = false }) {
    this.id = nextId++
    this.kind = kind
    this.size = [w, h]
    this.fixed = fixed
    this.density = density
    this.mass = fixed ? 0 : w * h * density
    this.moment = (this.mass * (w * w + h * h)) / 12
    this.pos = [x, y, a]
    this.vel = [0, 0, 0]
    this.prevVel = [0, 0, 0]
    this.inertial = [x, y, a]
    this.initial = [x, y, a]
    this.friction = friction
    this.radius = Math.hypot(w, h) / 2
    this.forces = []
    this.color = -1
    this.born = 0
  }
}

const rot = (r, a) => {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [r[0] * c - r[1] * s, r[0] * s + r[1] * c]
}
const unrot = (r, a) => rot(r, -a)

class Force {
  constructor (world, A, B, rows) {
    this.world = world
    this.A = A
    this.B = B
    this.alloc(rows)
    this.dead = false
    if (A) A.forces.push(this)
    if (B) B.forces.push(this)
    world.forces.push(this)
  }

  alloc (rows) {
    this.rows = rows
    this.J = new Float64Array(rows * 3)
    this.G = new Float64Array(rows * 3)
    this.C = new Float64Array(rows)
    this.fmin = new Float64Array(rows).fill(-Infinity)
    this.fmax = new Float64Array(rows).fill(Infinity)
    this.stiffness = new Float64Array(rows).fill(Infinity)
    this.fracture = new Float64Array(rows).fill(Infinity)
    this.penalty = new Float64Array(rows)
    this.lambda = new Float64Array(rows)
  }

  other (body) {
    return body === this.A ? this.B : this.A
  }

  detach () {
    if (this.dead) return
    this.dead = true
    for (const b of [this.A, this.B]) {
      if (!b) continue
      const i = b.forces.indexOf(this)
      if (i >= 0) b.forces.splice(i, 1)
    }
    const i = this.world.forces.indexOf(this)
    if (i >= 0) this.world.forces.splice(i, 1)
  }
}

/**
 * Pin, weld or drag. Rows 0 and 1 hold two anchors together; row 2 holds
 * the relative angle (scaled by a torque arm so it shares units with the
 * linear rows). Infinite stiffness makes a row hard: lambda carries it.
 */
export class Joint extends Force {
  constructor (world, A, B, rA, rB, { stiffness = [Infinity, Infinity, 0], fracture = Infinity, kind = 'pin' } = {}) {
    super(world, A, B, 3)
    this.kind = kind
    this.rA = rA.slice()
    this.rB = rB.slice()
    for (let i = 0; i < 3; i++) {
      this.stiffness[i] = stiffness[i]
      this.fracture[i] = fracture
      this.fmin[i] = -fracture
      this.fmax[i] = fracture
    }
    const sa = A ? A.size : [0, 0]
    const sb = B ? B.size : [0, 0]
    this.arm = (sa[0] + sb[0]) ** 2 + (sa[1] + sb[1]) ** 2
    this.rest = (A ? A.pos[2] : 0) - (B ? B.pos[2] : 0)
    this.C0 = [0, 0, 0]
    this.Cn = [0, 0, 0]
    this.strength = fracture
  }

  anchors () {
    const A = this.A
    const B = this.B
    const a = A ? rot(this.rA, A.pos[2]) : [0, 0]
    const b = B ? rot(this.rB, B.pos[2]) : [0, 0]
    return {
      ax: (A ? A.pos[0] : this.rA[0]) + (A ? a[0] : 0),
      ay: (A ? A.pos[1] : this.rA[1]) + (A ? a[1] : 0),
      bx: (B ? B.pos[0] : this.rB[0]) + (B ? b[0] : 0),
      by: (B ? B.pos[1] : this.rB[1]) + (B ? b[1] : 0),
      raw: a,
      rbw: b
    }
  }

  evaluate (out) {
    const p = this.anchors()
    out[0] = p.ax - p.bx
    out[1] = p.ay - p.by
    out[2] = ((this.A ? this.A.pos[2] : 0) - (this.B ? this.B.pos[2] : 0) - this.rest) * this.arm
    return p
  }

  initialize () {
    if (this.stiffness[0] === 0 && this.stiffness[1] === 0 && this.stiffness[2] === 0) return false
    this.evaluate(this.C0)
    return true
  }

  computeConstraint (alpha) {
    this.evaluate(this.Cn)
    for (let i = 0; i < 3; i++) {
      this.C[i] = Number.isFinite(this.stiffness[i]) ? this.Cn[i] : this.Cn[i] - this.C0[i] * alpha
    }
  }

  computeDerivatives (body) {
    const J = this.J
    const G = this.G
    J.fill(0)
    G.fill(0)
    if (body === this.A) {
      const r = rot(this.rA, body.pos[2])
      J[0] = 1; J[2] = -r[1]
      J[4] = 1; J[5] = r[0]
      J[8] = this.arm
      G[2] = Math.abs(r[0])
      G[5] = Math.abs(r[1])
    } else {
      const r = rot(this.rB, body.pos[2])
      J[0] = -1; J[2] = r[1]
      J[4] = -1; J[5] = -r[0]
      J[8] = -this.arm
      G[2] = Math.abs(r[0])
      G[5] = Math.abs(r[1])
    }
  }

  /** Magnitude of the linear force this joint carries, in newtons. */
  load () {
    return Math.hypot(this.lambda[0], this.lambda[1])
  }
}

/**
 * Up to two contacts between a pair of boxes. Each contact has a normal row
 * (it may only push: f <= 0) and a friction row boxed by mu |lambda_n|.
 */
export class Manifold extends Force {
  constructor (world, A, B) {
    super(world, A, B, 4)
    this.contacts = []
    this.friction = Math.sqrt(A.friction * B.friction)
    this.key = `${A.id}:${B.id}`
    this.fresh = true
  }

  initialize () {
    const A = this.A
    const B = this.B
    const raw = collide(A, B)
    if (!raw.length) return false
    const old = this.contacts
    const oldPen = Array.from(this.penalty)
    const oldLam = Array.from(this.lambda)
    const next = []
    const pen = []
    const lam = []
    for (const r of raw) {
      const c = {
        feature: r.feature,
        nx: r.nx,
        ny: r.ny,
        rA: unrot([r.xA.x - A.pos[0], r.xA.y - A.pos[1]], A.pos[2]),
        rB: unrot([r.xB.x - B.pos[0], r.xB.y - B.pos[1]], B.pos[2]),
        stick: false,
        isNew: true
      }
      const j = old.findIndex(o => o.feature === r.feature)
      if (j >= 0) {
        c.isNew = false
        c.stick = old[j].stick
        if (c.stick) {
          c.rA = old[j].rA
          c.rB = old[j].rB
        }
        pen.push(oldPen[j * 2], oldPen[j * 2 + 1])
        lam.push(oldLam[j * 2], oldLam[j * 2 + 1])
      } else {
        pen.push(0, 0)
        lam.push(0, 0)
      }
      next.push(c)
    }
    this.contacts = next
    this.alloc(next.length * 2)
    for (let i = 0; i < pen.length; i++) {
      this.penalty[i] = pen[i]
      this.lambda[i] = lam[i]
    }
    for (let i = 0; i < next.length; i++) {
      const c = next[i]
      this.fmin[i * 2] = -Infinity
      this.fmax[i * 2] = 0
      const ra = rot(c.rA, A.pos[2])
      const rb = rot(c.rB, B.pos[2])
      const nx = c.nx
      const ny = c.ny
      const tx = ny
      const ty = -nx
      const dx = B.pos[0] + rb[0] - A.pos[0] - ra[0]
      const dy = B.pos[1] + rb[1] - A.pos[1] - ra[1]
      c.C0n = nx * dx + ny * dy
      c.C0t = tx * dx + ty * dy
      c.JAn = [-nx, -ny, -(ra[0] * ny - ra[1] * nx)]
      c.JBn = [nx, ny, rb[0] * ny - rb[1] * nx]
      c.JAt = [-tx, -ty, -(ra[0] * ty - ra[1] * tx)]
      c.JBt = [tx, ty, rb[0] * ty - rb[1] * tx]
      c.px = A.pos[0] + ra[0]
      c.py = A.pos[1] + ra[1]
    }
    return true
  }

  computeConstraint (alpha) {
    const A = this.A
    const B = this.B
    const da = [A.pos[0] - A.initial[0], A.pos[1] - A.initial[1], A.pos[2] - A.initial[2]]
    const db = [B.pos[0] - B.initial[0], B.pos[1] - B.initial[1], B.pos[2] - B.initial[2]]
    if (A.fixed) da.fill(0)
    if (B.fixed) db.fill(0)
    for (let i = 0; i < this.contacts.length; i++) {
      const c = this.contacts[i]
      const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2]
      this.C[i * 2] = c.C0n * (1 - alpha) + dot(c.JAn, da) + dot(c.JBn, db)
      this.C[i * 2 + 1] = c.C0t * (1 - alpha) + dot(c.JAt, da) + dot(c.JBt, db)
      const bound = Math.abs(this.lambda[i * 2]) * this.friction
      this.fmin[i * 2 + 1] = -bound
      this.fmax[i * 2 + 1] = bound
    }
  }

  computeDerivatives (body) {
    const isA = body === this.A
    this.G.fill(0)
    for (let i = 0; i < this.contacts.length; i++) {
      const c = this.contacts[i]
      const n = isA ? c.JAn : c.JBn
      const t = isA ? c.JAt : c.JBt
      this.J[i * 6] = n[0]; this.J[i * 6 + 1] = n[1]; this.J[i * 6 + 2] = n[2]
      this.J[i * 6 + 3] = t[0]; this.J[i * 6 + 4] = t[1]; this.J[i * 6 + 5] = t[2]
    }
  }

  settle () {
    for (let i = 0; i < this.contacts.length; i++) {
      const c = this.contacts[i]
      const bound = Math.abs(this.lambda[i * 2]) * this.friction
      c.stick = Math.abs(this.lambda[i * 2 + 1]) < bound && Math.abs(c.C0t) < STICK
    }
  }
}

// 3x3 symmetric positive definite solve (LDL^T)
function solve3 (m, b) {
  const a11 = m[0]
  const a21 = m[3]
  const a22 = m[4]
  const a31 = m[6]
  const a32 = m[7]
  const a33 = m[8]
  const d1 = a11
  const l21 = a21 / d1
  const l31 = a31 / d1
  const d2 = a22 - l21 * l21 * d1
  const l32 = (a32 - l21 * l31 * d1) / d2
  const d3 = a33 - (l31 * l31 * d1 + l32 * l32 * d2)
  const y1 = b[0]
  const y2 = b[1] - l21 * y1
  const y3 = b[2] - l31 * y1 - l32 * y2
  const z1 = y1 / d1
  const z2 = y2 / d2
  const z3 = y3 / d3
  const x3 = z3
  const x2 = z2 - l32 * x3
  const x1 = z1 - l21 * x2 - l31 * x3
  return [x1, x2, x3]
}

export class World {
  constructor (params = {}) {
    this.params = { ...PARAMS, ...params }
    this.bodies = []
    this.forces = []
    this.manifolds = new Map()
    this.events = []
    this.time = 0
    this.steps = 0
    this.residual = []
    this.colors = 0
    this.inspectId = null
    this.inspect = null
    this.colorOrder = []
  }

  add (body) {
    body.born = this.time
    this.bodies.push(body)
    return body
  }

  remove (body) {
    for (const f of body.forces.slice()) this.dropForce(f)
    const i = this.bodies.indexOf(body)
    if (i >= 0) this.bodies.splice(i, 1)
  }

  dropForce (f) {
    f.detach()
    if (f instanceof Manifold) this.manifolds.delete(f.key)
  }

  joined (A, B) {
    return A.forces.some(f => f instanceof Joint && f.other(A) === B && !f.collide)
  }

  pick (x, y, pad = 0) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i]
      if (b.fixed) continue
      const local = pointInBox(b, x, y, pad)
      if (local) return { body: b, local: [local.x, local.y] }
    }
    return null
  }

  broadphase () {
    const bs = this.bodies
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const A = bs[i]
        const B = bs[j]
        if (A.fixed && B.fixed) continue
        const dx = A.pos[0] - B.pos[0]
        const dy = A.pos[1] - B.pos[1]
        const r = A.radius + B.radius
        if (dx * dx + dy * dy > r * r) continue
        const key = `${A.id}:${B.id}`
        if (this.manifolds.has(key)) continue
        if (this.joined(A, B)) continue
        this.manifolds.set(key, new Manifold(this, A, B))
      }
    }
  }

  colour () {
    const dyn = this.bodies.filter(b => !b.fixed)
    for (const b of dyn) b.color = -1
    // most-constrained first, greedy
    const order = dyn.slice().sort((a, b) => b.forces.length - a.forces.length)
    let count = 0
    for (const b of order) {
      const used = new Set()
      for (const f of b.forces) {
        const o = f.other(b)
        if (o && !o.fixed && o.color >= 0) used.add(o.color)
      }
      let c = 0
      while (used.has(c)) c++
      b.color = c
      count = Math.max(count, c + 1)
    }
    const groups = Array.from({ length: count }, () => [])
    for (const b of dyn) groups[b.color].push(b)
    this.colors = count
    this.colorOrder = groups
  }

  primal (b, alpha, record) {
    const p = this.params
    const dt2 = p.dt * p.dt
    const m = b.mass / dt2
    const I = b.moment / dt2
    const lhs = [m, 0, 0, 0, m, 0, 0, 0, I]
    const rhs = [m * (b.pos[0] - b.inertial[0]), m * (b.pos[1] - b.inertial[1]), I * (b.pos[2] - b.inertial[2])]
    const rows = record ? [] : null
    for (const f of b.forces) {
      f.computeConstraint(alpha)
      f.computeDerivatives(b)
      for (let i = 0; i < f.rows; i++) {
        const k = f.penalty[i]
        if (k === 0 && f.lambda[i] === 0) continue
        const hard = !Number.isFinite(f.stiffness[i])
        const lam = hard && p.augmented ? f.lambda[i] : 0
        const F = Math.min(Math.max(k * f.C[i] + lam, f.fmin[i]), f.fmax[i])
        const j0 = f.J[i * 3]
        const j1 = f.J[i * 3 + 1]
        const j2 = f.J[i * 3 + 2]
        rhs[0] += j0 * F
        rhs[1] += j1 * F
        rhs[2] += j2 * F
        const af = Math.abs(F)
        lhs[0] += j0 * j0 * k + f.G[i * 3] * af
        lhs[1] += j0 * j1 * k
        lhs[2] += j0 * j2 * k
        lhs[3] += j1 * j0 * k
        lhs[4] += j1 * j1 * k + f.G[i * 3 + 1] * af
        lhs[5] += j1 * j2 * k
        lhs[6] += j2 * j0 * k
        lhs[7] += j2 * j1 * k
        lhs[8] += j2 * j2 * k + f.G[i * 3 + 2] * af
        if (rows) rows.push({ kind: f instanceof Manifold ? (i % 2 ? 'friction' : 'contact') : f.kind, C: f.C[i], k, lambda: f.lambda[i], F, hard })
      }
    }
    const dx = solve3(lhs, rhs)
    b.pos[0] -= dx[0]
    b.pos[1] -= dx[1]
    b.pos[2] -= dx[2]
    if (rows) this.inspect = { id: b.id, kind: b.kind, mass: b.mass, lhs, rhs, dx, rows, color: b.color }
  }

  dual (alpha) {
    const p = this.params
    let residual = 0
    for (const f of this.forces.slice()) {
      f.computeConstraint(alpha)
      const isContact = f instanceof Manifold
      for (let i = 0; i < f.rows; i++) {
        const hard = !Number.isFinite(f.stiffness[i])
        const lam = hard && p.augmented ? f.lambda[i] : 0
        const next = Math.min(Math.max(f.penalty[i] * f.C[i] + lam, f.fmin[i]), f.fmax[i])
        f.lambda[i] = next
        if (Math.abs(next) >= f.fracture[i]) {
          const a = f.anchors ? f.anchors() : null
          this.events.push({ type: 'snap', x: a ? a.ax : 0, y: a ? a.ay : 0, load: Math.abs(next) })
          this.dropForce(f)
          break
        }
        if (p.augmented && next > f.fmin[i] && next < f.fmax[i]) {
          f.penalty[i] = Math.min(f.penalty[i] + p.beta * Math.abs(f.C[i]), PENALTY_MAX, f.stiffness[i])
        }
        if (isContact) {
          if (i % 2 === 0 && (next < 0 || f.C[i] < 0)) residual += Math.abs(f.C[i])
        } else if (hard && f.stiffness[i] !== 0) {
          residual += Math.abs(f.C[i])
        }
      }
    }
    return residual
  }

  step () {
    const p = this.params
    const dt = p.dt
    this.events.length = 0
    this.broadphase()

    for (const f of this.forces.slice()) {
      if (!f.initialize()) {
        this.dropForce(f)
        continue
      }
      for (let i = 0; i < f.rows; i++) {
        if (p.augmented) {
          // Warmstart: k decays by gamma. A row resting under steady load has
          // C = 0, so nothing ramps it back up; left alone, k would fade until
          // a heavily loaded stack loses its grip. Keep k at least 10 |lambda|
          // (the stiffness that carries the row's own force over 10 cm).
          f.penalty[i] = Math.min(Math.max(f.penalty[i] * p.gamma, PENALTY_MIN, Math.abs(f.lambda[i]) * LOAD_FLOOR), PENALTY_MAX)
        } else {
          f.penalty[i] = p.fixedPenalty
          f.lambda[i] = 0
        }
        f.penalty[i] = Math.min(f.penalty[i], f.stiffness[i])
      }
    }

    const g = p.gravity
    for (const b of this.bodies) {
      if (b.fixed) continue
      b.vel[2] = Math.max(-SPIN_CAP, Math.min(SPIN_CAP, b.vel[2]))
      b.inertial[0] = b.pos[0] + b.vel[0] * dt
      b.inertial[1] = b.pos[1] + b.vel[1] * dt + g * dt * dt
      b.inertial[2] = b.pos[2] + b.vel[2] * dt
      const accel = (b.vel[1] - b.prevVel[1]) / dt
      let w = Math.min(Math.max((accel * Math.sign(g)) / Math.abs(g), 0), 1)
      if (!Number.isFinite(w)) w = 0
      b.initial[0] = b.pos[0]
      b.initial[1] = b.pos[1]
      b.initial[2] = b.pos[2]
      b.pos[0] += b.vel[0] * dt
      b.pos[1] += b.vel[1] * dt + g * w * dt * dt
      b.pos[2] += b.vel[2] * dt
    }

    this.colour()
    const post = p.augmented
    const total = p.iterations + (post ? 1 : 0)
    const residual = []
    this.inspect = null
    for (let it = 0; it < total; it++) {
      const alpha = post ? (it < p.iterations ? 1 : 0) : 0
      const record = it === p.iterations - 1
      for (const group of this.colorOrder) {
        for (const b of group) this.primal(b, alpha, record && b.id === this.inspectId)
      }
      if (it < p.iterations) residual.push(this.dual(alpha))
      if (it === p.iterations - 1) {
        for (const b of this.bodies) {
          if (b.fixed) continue
          b.prevVel[0] = b.vel[0]
          b.prevVel[1] = b.vel[1]
          b.prevVel[2] = b.vel[2]
          b.vel[0] = (b.pos[0] - b.initial[0]) / dt
          b.vel[1] = (b.pos[1] - b.initial[1]) / dt
          b.vel[2] = (b.pos[2] - b.initial[2]) / dt
        }
      }
    }
    for (const f of this.forces) {
      if (f instanceof Manifold) {
        f.settle()
        if (f.fresh) {
          let push = 0
          for (let i = 0; i < f.contacts.length; i++) push = Math.max(push, -f.lambda[i * 2])
          const c = f.contacts[0]
          if (c && push > 0) this.events.push({ type: 'impact', x: c.px, y: c.py, load: push, mass: Math.min(f.A.mass || Infinity, f.B.mass || Infinity) })
          f.fresh = false
        }
      }
    }
    this.residual = residual
    this.time += dt
    this.steps++
  }
}
