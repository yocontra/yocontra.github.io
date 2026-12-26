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
    const cheer = el.querySelector<HTMLElement>('.sp-cheer')
    const cover = el.querySelector<HTMLElement>('.sp-cover')
    let frame = 0
    const draw = () => {
      frame = requestAnimationFrame(draw)
      if (cover) {
        cover.style.opacity = String(director.fade)
      }
      drawWords(words, el.clientWidth, el.clientHeight)
      drawHosts(hosts)
      drawCheer(cheer)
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
      <div className="sp-slot">
        {Array.from({ length: HOSTS }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of places
          <span key={i} className="sp-host" hidden={true}>
            <b>The Host</b>
            {Array.from({ length: LIGHTS }, (__, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: a fixed set of lights
              <i key={k} />
            ))}
          </span>
        ))}
        <span className="sp-cheer" />
      </div>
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
function freeLine(taken: readonly Taken[], word: Taken): number {
  const { x, half, size } = word
  let { y } = word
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
      el.style.color = word.color
    }
    const t = word.age / word.life
    const size = unit * word.size
    const pop = 1 + Math.max(0, 0.16 - word.age) * 3
    camera.project(word.x, word.y, word.z)
    const half = el.offsetWidth / 2 + 8
    const x = Math.max(half, Math.min(w - half, camera.sx))
    const from = Math.max(84, camera.sy - ease(t) * 30)
    const y = freeLine(taken, { x, half, y: from, size })
    taken.push({ x, half, y, size })
    el.style.fontSize = `${size}px`
    el.style.opacity = String(Math.min(1, (1 - t) * 3) * Math.min(1, word.age * 12))
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%) scale(${pop})`
  })
}

/** One line for each host, with a light for each hit that is left. */
function drawHosts(places: readonly HTMLElement[]): void {
  const { sim } = director
  places.forEach((el, i) => {
    const line = sim.lines[i]
    const ghost = line && line.boss >= 0 ? line.ghosts[line.boss] : null
    el.hidden = !(ghost && ghost.d >= 0 && director.playing)
    if (!ghost || el.hidden) {
      return
    }
    ;[...el.querySelectorAll('i')].forEach((light, k) => {
      light.hidden = k >= sim.level.boss
      light.dataset.on = String(k < ghost.health)
    })
  })
}

/** A long message also needs the place of the bar of the Host. */
const size = (text: string) => (text.length > 13 ? 'long' : 'short')

function drawCheer(el: HTMLElement | null): void {
  if (!el) {
    return
  }
  const cheer = director.playing ? director.feedback?.cheer : null
  const root = el.closest<HTMLElement>('.spectral')
  if (root) {
    root.dataset.cheer = cheer ? size(cheer.text) : 'none'
  }
  if (!cheer) {
    el.style.opacity = '0'
    return
  }
  if (el.textContent !== cheer.text) {
    el.textContent = cheer.text
    el.style.color = cheer.color
  }
  const { age, life } = cheer
  el.style.opacity = String(Math.min(1, age * 14) * Math.min(1, (life - age) * 4))
  el.style.transform = `scale(${1 + Math.max(0, 0.16 - age) * 2.4})`
}
