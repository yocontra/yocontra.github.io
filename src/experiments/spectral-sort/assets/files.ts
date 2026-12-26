// Addresses of the sounds and textures. Vite fills these tables.
export const SOUNDS = import.meta.glob<string>('./audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const TEXTURES = import.meta.glob<string>('./textures/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
