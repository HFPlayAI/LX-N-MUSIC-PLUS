import { applySoundEffects, SOUND_EFFECT_KEYS } from '@/core/player/soundEffect'
import { isInitialized } from '@/plugins/player'

export default () => {
  const apply = () => {
    if (!isInitialized()) return
    void applySoundEffects().catch(() => {})
  }
  apply()
  global.app_event.on('play', () => {
    apply()
  })
  global.state_event.on('configUpdated', keys => {
    if (keys.some(key => SOUND_EFFECT_KEYS.includes(key))) apply()
  })
}
