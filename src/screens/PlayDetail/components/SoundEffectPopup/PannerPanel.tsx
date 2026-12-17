import { View } from 'react-native'

import CheckBox from '@/components/common/CheckBox'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'

import ValueSlider from './ValueSlider'

export default () => {
  const enabled = useSettingValue('player.soundEffect.panner.enable')
  const speed = useSettingValue('player.soundEffect.panner.speed')
  const soundR = useSettingValue('player.soundEffect.panner.soundR')

  return (
    <View>
      <View style={styles.enableRow}>
        <CheckBox
          check={enabled}
          label="启用"
          onChange={value => { updateSetting({ 'player.soundEffect.panner.enable': value }) }}
        />
      </View>
      <ValueSlider
        label="环绕速度"
        value={speed}
        min={1}
        max={50}
        disabled={!enabled}
        format={value => String(value)}
        onChange={value => { updateSetting({ 'player.soundEffect.panner.speed': Math.round(value) }) }}
      />
      <ValueSlider
        label="声音距离"
        value={soundR}
        min={1}
        max={30}
        disabled={!enabled}
        format={value => (value / 10).toFixed(1)}
        onChange={value => { updateSetting({ 'player.soundEffect.panner.soundR': Math.round(value) }) }}
      />
    </View>
  )
}

const styles = createStyle({
  enableRow: {
    marginBottom: 4,
  },
})
