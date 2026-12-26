// The page declares the fonts. A second declaration here would load them again and change the text once more.
const FACES: readonly string[] = [
  '900 40px Cinzel',
  '400 16px "Crimson Pro"',
  'italic 400 16px "Crimson Pro"',
]
const PATIENCE: number = 3000 // a slow font must not keep the player out

/** Resolves when the menu can show its final letters. */
export async function fontsReady(): Promise<void> {
  const faces = Promise.allSettled(FACES.map((face) => document.fonts.load(face)))
  const late = new Promise((resolve) => {
    globalThis.setTimeout(resolve, PATIENCE)
  })
  await Promise.race([faces, late])
}
