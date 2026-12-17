import { View } from 'react-native'

import { updateSetting } from '@/core/common'
import { freqs, freqsPreset } from '@/core/player/soundEffect'
import { useSettingValue } from '@/store/setting/hook'

import PresetGrid from './PresetGrid'

const OPTIONS = [
  { id: 'flat', label: '关闭' },
  ...freqsPreset.map(item => ({ id: item.name, label: item.label })),
]

export default () => {
  const hz31 = useSettingValue('player.soundEffect.biquadFilter.hz31')
  const hz62 = useSettingValue('player.soundEffect.biquadFilter.hz62')
  const hz125 = useSettingValue('player.soundEffect.biquadFilter.hz125')
  const hz250 = useSettingValue('player.soundEffect.biquadFilter.hz250')
  const hz500 = useSettingValue('player.soundEffect.biquadFilter.hz500')
  const hz1000 = useSettingValue('player.soundEffect.biquadFilter.hz1000')
  const hz2000 = useSettingValue('player.soundEffect.biquadFilter.hz2000')
  const hz4000 = useSettingValue('player.soundEffect.biquadFilter.hz4000')
  const hz8000 = useSettingValue('player.soundEffect.biquadFilter.hz8000')
  const hz16000 = useSettingValue('player.soundEffect.biquadFilter.hz16000')
  const values = [hz31, hz62, hz125, hz250, hz500, hz1000, hz2000, hz4000, hz8000, hz16000]
  const activePreset = freqsPreset.find(preset =>
    freqs.every(freq => preset[`hz${freq}`] === values[freqs.indexOf(freq)]),
  )

  const select = (id: string) => {
    const preset = freqsPreset.find(item => item.name === id)
    updateSetting(Object.fromEntries(
      freqs.map(freq => [`player.soundEffect.biquadFilter.hz${freq}`, preset ? preset[`hz${freq}`] : 0]),
    ) as Partial<LX.AppSetting>)
  }

  return (
    <View>
      <PresetGrid
        options={OPTIONS}
        activeId={activePreset?.name ?? 'flat'}
        onSelect={select}
      />
    </View>
  )
}
