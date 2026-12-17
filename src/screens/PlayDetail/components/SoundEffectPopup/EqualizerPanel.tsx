import { useEffect, useRef, useState } from 'react'
import { TextInput, TouchableOpacity, View } from 'react-native'

import ButtonPrimary from '@/components/common/ButtonPrimary'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import {
  freqs,
  freqsPreset,
  getEqualizerPresets,
  saveEqualizerPresets,
  type EqualizerPreset,
  type FreqKey,
} from '@/core/player/soundEffect'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

import ValueSlider from './ValueSlider'

const Band = ({ freq }: { freq: typeof freqs[number] }) => {
  const key: FreqKey = `player.soundEffect.biquadFilter.hz${freq}`
  const value = useSettingValue(key)
  return (
    <ValueSlider
      label={freq < 1000 ? `${freq}Hz` : `${freq / 1000}kHz`}
      value={value}
      min={-15}
      max={15}
      format={current => `${current > 0 ? '+' : ''}${current}dB`}
      onChange={next => { updateSetting({ [key]: Math.round(next) }) }}
    />
  )
}

export default () => {
  const theme = useTheme()
  const [presets, setPresets] = useState<EqualizerPreset[]>([])
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const savingRef = useRef(false)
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

  useEffect(() => {
    void getEqualizerPresets().then(setPresets).catch(() => {})
  }, [])

  const setPreset = (preset: Pick<EqualizerPreset, `hz${typeof freqs[number]}`>) => {
    updateSetting(Object.fromEntries(
      freqs.map(freq => [`player.soundEffect.biquadFilter.hz${freq}`, preset[`hz${freq}`]]),
    ) as Partial<LX.AppSetting>)
  }

  const currentPreset = (presetName: string): EqualizerPreset => ({
    id: Date.now().toString(),
    name: presetName,
    hz31,
    hz62,
    hz125,
    hz250,
    hz500,
    hz1000,
    hz2000,
    hz4000,
    hz8000,
    hz16000,
  })

  const savePreset = async() => {
    if (!savingRef.current) return
    savingRef.current = false
    const preset = currentPreset(name.trim().slice(0, 20))
    if (!preset.name) {
      setName('')
      setSaving(false)
      return
    }
    const next = [...presets, preset]
    setPresets(next)
    setName('')
    setSaving(false)
    await saveEqualizerPresets(next)
  }

  const removePreset = async(preset: EqualizerPreset) => {
    const next = presets.filter(item => item.id !== preset.id)
    setPresets(next)
    await saveEqualizerPresets(next)
  }

  return (
    <View>
      <View style={styles.bands}>
        {freqs.map(freq => <Band key={freq} freq={freq} />)}
      </View>
      <View style={styles.presets}>
        {freqsPreset.map(preset => (
          <TouchableOpacity
            key={preset.name}
            activeOpacity={0.7}
            onPress={() => { setPreset(preset) }}
            style={{ ...styles.preset, backgroundColor: theme['c-button-background'] }}
          >
            <Text size={12} color={theme['c-button-font']}>{preset.label}</Text>
          </TouchableOpacity>
        ))}
        {presets.map(preset => (
          <TouchableOpacity
            key={preset.id}
            activeOpacity={0.7}
            onPress={() => { setPreset(preset) }}
            onLongPress={() => { void removePreset(preset) }}
            style={{ ...styles.preset, backgroundColor: theme['c-primary-background-active'] }}
          >
            <Text size={12} color={theme['c-primary-font']}>{preset.name}</Text>
          </TouchableOpacity>
        ))}
        {saving
          ? (
            <TextInput
              autoFocus
              value={name}
              onChangeText={setName}
              onSubmitEditing={() => { void savePreset() }}
              onBlur={() => { void savePreset() }}
              placeholder="预设名称"
              style={{ ...styles.input, color: theme['c-font'] }}
            />
            )
          : (
            <TouchableOpacity
              onPress={() => {
                savingRef.current = true
                setSaving(true)
              }}
              style={styles.add}
            >
              <Text size={12}>＋ 保存当前为预设</Text>
            </TouchableOpacity>
            )}
      </View>
      <ButtonPrimary
        onPress={() => {
          updateSetting(Object.fromEntries(
            freqs.map(freq => [`player.soundEffect.biquadFilter.hz${freq}`, 0]),
          ) as Partial<LX.AppSetting>)
        }}
      >
        重置均衡器
      </ButtonPrimary>
    </View>
  )
}

const styles = createStyle({
  bands: {
    marginBottom: 8,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 8,
  },
  preset: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    marginRight: 8,
    marginBottom: 8,
  },
  add: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 8,
  },
  input: {
    minWidth: 100,
    height: 30,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.4)',
    borderRadius: 6,
    marginBottom: 8,
  },
})
