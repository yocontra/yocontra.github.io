// Shared 40-bar recording with Exact. Keep one decoded loop per audio context.
// A late decode after Begin can never start a voice.
export function titleMusic(ctx: AudioContext) {
  const controller = new AbortController()
  const gain = ctx.createGain()
  gain.connect(ctx.destination)
  let buffer: AudioBuffer | undefined
  let loading = false
  let voice: AudioBufferSourceNode | undefined
  let volume = 0
  let silentAt = 0

  function start() {
    if (!buffer || voice || volume <= 0 || controller.signal.aborted) {
      return
    }
    voice = ctx.createBufferSource()
    voice.buffer = buffer
    voice.loop = true
    voice.connect(gain)
    const at = Math.max(ctx.currentTime, silentAt)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + 0.08)
    voice.start(at)
  }

  async function load() {
    loading = true
    try {
      const url = new URL('./manor-waltz.wav', import.meta.url)
      const response = await fetch(url, { signal: controller.signal })
      if (response.ok) {
        buffer = await ctx.decodeAudioData(await response.arrayBuffer())
        start()
      }
    } catch {
      // Sound is optional offline. A later gesture can retry.
    } finally {
      loading = false
    }
  }

  return {
    set(level: number, enteringShift: boolean) {
      volume = level
      const now = ctx.currentTime
      if (voice && volume <= 0) {
        silentAt = now + (enteringShift ? 0.16 : 0.08)
        gain.gain.cancelScheduledValues(now)
        gain.gain.setValueAtTime(gain.gain.value, now)
        gain.gain.linearRampToValueAtTime(0, silentAt)
        voice.stop(silentAt)
        voice = undefined
      } else if (voice) {
        gain.gain.setTargetAtTime(volume, Math.max(now, silentAt), 0.035)
      } else if (volume > 0) {
        if (buffer) {
          start()
        } else if (!loading) {
          void load()
        }
      }
    },
    silent: () => !voice && ctx.currentTime >= silentAt,
    close() {
      controller.abort()
      voice?.stop()
      gain.disconnect()
    },
  }
}
