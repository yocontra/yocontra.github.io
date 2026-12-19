import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const out = join(root, 'lookdev')
const looks = ['macro', 'cinema', 'cabinet', 'photo']

mkdirSync(out, { recursive: true })
for (const [index, look] of looks.entries()) {
  for (const kind of ['scene', 'post']) {
    const template = readFileSync(join(here, 'shaders', `${kind}.tmpl.wgsl`), 'utf8')
    writeFileSync(
      join(out, `${kind}_${look}.wgsl`),
      template.replaceAll('__STYLE__', String(index)),
    )
  }
}
