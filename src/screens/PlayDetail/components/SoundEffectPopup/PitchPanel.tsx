import { View } from 'react-native'

import ButtonPrimary from '@/components/common/ButtonPrimary'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'

import ValueSlider from './ValueSlider'

export default () => {
  const pitch = useSettingValue('player.soundEffect.pitchShifter.playbackRate')
  return (
    <View style={styles.content}>
      <View style={styles.slider}>
        <ValueSlider
          label="音调倍率"
          value={Math.round(pitch * 100)}
          min={50}
          max={150}
          format={value => `${(value / 100).toFixed(2)}x`}
          onChange={value => {
            const rate = Number((value / 100).toFixed(2))
            updateSetting({ 'player.soundEffect.pitchShifter.playbackRate': rate })
          }}
        />
      </View>
      <ButtonPrimary onPress={() => { updateSetting({ 'player.soundEffect.pitchShifter.playbackRate': 1 }) }}>
        重置
      </ButtonPrimary>
    </View>
  )
}

const styles = createStyle({
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slider: {
    flex: 1,
    marginRight: 16,
  },
})
