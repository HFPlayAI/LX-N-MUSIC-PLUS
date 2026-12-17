import { View } from 'react-native'

import { updateSetting } from '@/core/common'
import { convolutions } from '@/core/player/soundEffect'
import { useSettingValue } from '@/store/setting/hook'

import PresetGrid from './PresetGrid'

const OPTIONS = [
  { id: '', label: '关闭' },
  ...convolutions.map(item => ({ id: item.source, label: item.label })),
]

export default () => {
  const fileName = useSettingValue('player.soundEffect.convolution.fileName')

  const select = (source: string) => {
    const target = convolutions.find(item => item.source === source)
    updateSetting(target
      ? {
          'player.soundEffect.convolution.fileName': source,
          'player.soundEffect.convolution.mainGain': Math.round(target.mainGain * 10),
          'player.soundEffect.convolution.sendGain': Math.round(target.sendGain * 10),
        }
      : { 'player.soundEffect.convolution.fileName': '' })
  }

  return (
    <View>
      <PresetGrid options={OPTIONS} activeId={fileName} onSelect={select} />
    </View>
  )
}
