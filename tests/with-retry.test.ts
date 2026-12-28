import { expect, it } from 'bun:test'
import { withRetry } from '../src/experiments/shared/utils/withRetry.ts'

const failing = (times: number) => {
  let calls = 0
  const load = () => {
    calls += 1
    return calls <= times ? Promise.reject(new Error('503')) : Promise.resolve(calls)
  }
  return { load, calls: () => calls }
}

it('loads a file that the server refused twice', async () => {
  expect(await withRetry(failing(2).load, [1, 1, 1])).toBe(3)
})

it('gives up after the last wait', async () => {
  const file = failing(9)
  await expect(withRetry(file.load, [1, 1])).rejects.toThrow('503')
  expect(file.calls()).toBe(3)
})
