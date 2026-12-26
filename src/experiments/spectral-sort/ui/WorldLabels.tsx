import { useEffect, useRef } from 'react'
import { director } from '../platform/director.ts'

const WORDS = 4
const HOSTS = 2
const LIGHTS = 12

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3

/** Words and lights that belong to a place in the room. They move each frame, so React does not draw them again. */
export function WorldLabels() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (!el) {
      return
    }
    const words = [...el.querySelectorAll<HTMLElement>('.sp-word')]
    const hosts = [...el.querySelectorAll<HTMLElement>('.sp-host')]
    const cover = el.querySelector<HTMLElement>('.sp-cover')
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      if (cover) {
        cover.style.opacity = String(director.fade)
      }
      drawWords(words, el.clientWidth, el.clientHeight)
      drawHosts(hosts)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div ref={box} className="sp-labels" aria-hidden="true">
      {Array.from({ length: WORDS }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of places
        <span key={i} className="sp-word" />
      ))}
      {Array.from({ length: HOSTS }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of places
        <span key={i} className="sp-host">
          {Array.from({ length: LIGHTS }, (__, k) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of lights
            <i key={k} />
          ))}
        </span>
      ))}
      <div className="sp-cover" />
    </div>
  )
}

interface Taken {
  readonly x: number
  readonly half: number
  readonly y: number
  readonly size: number
}

/** Moves a word down until it covers no other word. */
function freeLine(
  taken: readonly Taken[],
  x: number,
  half: number,
  from: number,
  size: number,
): number {
  let y = from
  for (let i = 0; i < taken.length; i++) {
    const t = taken[i]
    if (t && Math.abs(x - t.x) < half + t.half && y > t.y - t.size && y - size < t.y) {
      y = t.y + size + 1 // the extra pixel makes sure that each move ends the overlap
      i = -1
    }
  }
  return y
}

function drawWords(places: readonly HTMLElement[], w: number, h: number): void {
  const list = director.playing ? (director.feedback?.words ?? []) : []
  const camera = director.stage?.scene.camera
  const taken: Taken[] = []
  const unit = Math.max(20, Math.min(34, Math.min(w, h) / 17))
  places.forEach((el, i) => {
    const word = list[i]
    if (!(word && camera)) {
      el.style.opacity = '0'
      return
    }
    if (el.textContent !== word.text) {
      el.textContent = word.text
      el.dataset.look = word.text.startsWith('+') ? 'score' : 'word'
      el.style.color = `#${(word.color & 0xff_ff_ff).toString(16).padStart(6, '0')}`
    }
    const t = word.age / word.life
    const size = unit * word.size
    const pop = 1 + Math.max(0, 0.16 - word.age) * 3
    camera.project(word.x, word.y, word.z)
    const half = el.offsetWidth / 2 + 8
    const x = Math.max(half, Math.min(w - half, camera.sx))
    const y = freeLine(taken, x, half, Math.max(84, camera.sy - ease(t) * 30), size)
    taken.push({ x, half, y, size })
    el.style.fontSize = `${size}px`
    el.style.opacity = String(Math.min(1, (1 - t) * 3) * Math.min(1, word.age * 12))
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${pop})`
  })
}

/** One light above the hat of the host for each hit that is left. */
function drawHosts(places: readonly HTMLElement[]): void {
  const { sim } = director
  const camera = director.stage?.scene.camera
  places.forEach((el, i) => {
    const line = sim.lines[i]
    const ghost = line && line.boss >= 0 ? line.ghosts[line.boss] : null
    if (!(line && ghost && camera && director.playing) || ghost.d < 0) {
      el.style.opacity = '0'
      return
    }
    line.track.at(ghost.d)
    camera.project(line.track.x, line.track.y + 2.6, line.track.z)
    el.style.opacity = line.track.hidden ? '0' : '1'
    el.style.transform = `translate(${camera.sx}px, ${Math.max(20, camera.sy - 25)}px) translate(-50%, -50%)`
    ;[...el.children].forEach((light, k) => {
      const e = light as HTMLElement
      e.hidden = k >= sim.level.boss
      e.dataset.on = String(k < ghost.health)
    })
  })
}
