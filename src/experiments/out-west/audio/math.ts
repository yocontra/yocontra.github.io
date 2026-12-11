export const taper = (x: number): number => x * x
export const db = (d: number): number => 10 ** (d / 20)
export const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
export function glide(p: AudioParam, target: number, now: number, seconds: number): void {
  if (!(Number.isFinite(target) && Number.isFinite(now) && Number.isFinite(seconds))) {
    return
  }
  const hold = (p as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam })
    .cancelAndHoldAtTime
  if (hold) {
    hold.call(p, now)
  } else {
    p.cancelScheduledValues(now)
    p.setValueAtTime(p.value, now)
  }
  p.setTargetAtTime(target, now, Math.max(0.01, seconds / 4))
}
const NOT_WORD = /[^\p{L}\p{N}]+/gu
export const lineKey = (text: string): string =>
  text.normalize('NFKD').toLowerCase().replaceAll(NOT_WORD, ' ').trim()
export function softClipCurve(): Float32Array<ArrayBuffer> {
  const n = 4097
  const knee = 0.8
  const room = 1 - knee
  const curve = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    const a = Math.abs(x)
    curve[i] = Math.sign(x) * (a <= knee ? a : knee + room * Math.tanh((a - knee) / room))
  }
  return curve
}
export function gainNode(ctx: AudioContext, value: number, to?: AudioNode): GainNode {
  const g = ctx.createGain()
  g.gain.value = value
  if (to) {
    g.connect(to)
  }
  return g
}
export function filterNode(
  ctx: AudioContext,
  type: BiquadFilterType,
  freq: number,
  q?: number,
): BiquadFilterNode {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  if (q !== undefined) {
    f.Q.value = q
  }
  return f
}
export function impulseBuffer(
  ctx: AudioContext,
  seconds: number,
  opts: { lpMix: number; pow: number; fadeIn: number },
): AudioBuffer {
  const { lpMix, pow, fadeIn } = opts
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c)
    let lp = 0
    for (let i = 0; i < len; i++) {
      lp = lp * lpMix + (Math.random() * 2 - 1) * (1 - lpMix)
      d[i] = lp * (1 - i / len) ** pow * (i < fadeIn ? i / fadeIn : 1)
    }
  }
  return buf
}
function compressor(
  ctx: AudioContext,
  o: { threshold: number; knee: number; ratio: number; attack: number; release: number },
): DynamicsCompressorNode {
  const c = ctx.createDynamicsCompressor()
  c.threshold.value = o.threshold
  c.knee.value = o.knee
  c.ratio.value = o.ratio
  c.attack.value = o.attack
  c.release.value = o.release
  return c
}
export function masterLimiterChain(
  ctx: AudioContext,
  glueThreshold: number,
  glueRatio: number,
  trimDb?: number,
): { master: GainNode; clip: WaveShaperNode } {
  const glue = compressor(ctx, {
    threshold: glueThreshold,
    knee: 10,
    ratio: glueRatio,
    attack: 0.005,
    release: 0.2,
  })
  const limiter = compressor(ctx, {
    threshold: -2,
    knee: 0,
    ratio: 20,
    attack: 0.001,
    release: 0.08,
  })
  const clip = ctx.createWaveShaper()
  clip.curve = softClipCurve()
  clip.oversample = '2x'
  const master = gainNode(ctx, db(-3))
  const next = trimDb === undefined ? limiter : gainNode(ctx, db(trimDb))
  master.connect(glue).connect(next)
  if (trimDb !== undefined) {
    next.connect(limiter)
  }
  limiter.connect(clip).connect(ctx.destination)
  return { master, clip }
}
