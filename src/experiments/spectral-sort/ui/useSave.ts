import { useGameSave } from '../../shared/platform/storage.ts'
import { type SpectralSave, saveStore } from '../platform/save.ts'

export const useSave = (): SpectralSave => useGameSave(saveStore)[0]
