import { expect, it } from 'bun:test'
import { titleMusic } from '../src/experiments/moonbell-manor/platform/titleMusic.ts'

it('the home loop never plays over Begin, including when decoding finishes late', async () => {
  const starts: number[] = []
  const stops: number[] = []
  const decoded = Promise.withResolvers<AudioBuffer>()
  const ready = Promise.withResolvers<ArrayBuffer>()
  const ctx = {
    currentTime: 0,
    decodeAudioData(bytes: ArrayBuffer) {
      ready.resolve(bytes)
      return decoded.promise
    },
    createGain: () => ({
      connect: () => undefined,
      disconnect: () => undefined,
      gain: {
        cancelScheduledValues: () => undefined,
        linearRampToValueAtTime: () => undefined,
        setTargetAtTime: () => undefined,
        setValueAtTime: () => undefined,
      },
    }),
    createBufferSource: () => ({
      loop: false,
      connect: () => undefined,
      start(at: number) {
        expect(this.loop).toBe(true)
        starts.push(at)
      },
      stop(at: number) {
        stops.push(at)
      },
    }),
  }
  const title = titleMusic(ctx as unknown as AudioContext)
  title.set(0.34, false)
  title.set(0, true)
  const wav = new DataView(await ready.promise)
  const sampleRate = wav.getUint32(24, true)
  const frameBytes = wav.getUint16(32, true)
  expect(wav.getUint32(40, true) / frameBytes / sampleRate).toBe(90)
  decoded.resolve({} as AudioBuffer)
  await decoded.promise
  expect(starts).toEqual([])
  title.set(0.34, false)
  title.set(0.34, false)
  expect(starts).toEqual([0])
  ctx.currentTime = 1
  title.set(0, false)
  title.set(0.34, false)
  expect(starts).toEqual([0, 1.08])
  ctx.currentTime = 2
  title.set(0, true)
  expect(stops).toEqual([1.08, 2.16])
  expect(title.silent()).toBe(false)
  ctx.currentTime = 2.2
  expect(title.silent()).toBe(true)
  title.close()
})
