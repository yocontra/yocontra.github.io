import { DataTexture, Loader, type Texture, TextureLoader } from 'three'
import { withRetry } from '../../../shared/utils/withRetry.ts'

/** Loads a sky picture. If the server keeps refusing it, the estate gets a plain night sky, not an error. */
export class SkyTextureLoader extends Loader<Texture> {
  override load(url: string, onLoad: (texture: Texture) => void): void {
    const plain = new DataTexture(new Uint8Array([20, 30, 58, 255]), 1, 1)
    plain.needsUpdate = true
    const pictures = new TextureLoader(this.manager)
    void withRetry<Texture>(() => pictures.loadAsync(url))
      .catch(() => plain)
      .then((texture) => onLoad(texture))
  }
}
