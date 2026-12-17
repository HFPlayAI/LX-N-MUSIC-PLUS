import { useEffect, useRef, useState } from 'react'
import { TextInput, TouchableOpacity, View } from 'react-native'

import ButtonPrimary from '@/components/common/ButtonPrimary'
import CheckBox from '@/components/common/CheckBox'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import {
  convolutions,
  getConvolutionPresets,
  saveConvolutionPresets,
  type ConvolutionPreset,
} from '@/core/player/soundEffect'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

import ValueSlider from './ValueSlider'

export default () => {
  const theme = useTheme()
  const fileName = useSettingValue('player.soundEffect.convolution.fileName')
  const mainGain = useSettingValue('player.soundEffect.convolution.mainGain')
  const sendGain = useSettingValue('player.soundEffect.convolution.sendGain')
  const [presets, setPresets] = useState<ConvolutionPreset[]>([])
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const savingRef = useRef(false)
  const disabled = !fileName

  useEffect(() => {
    void getConvolutionPresets().then(setPresets).catch(() => {})
  }, [])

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

  const savePreset = async() => {
    if (!savingRef.current) return
    savingRef.current = false
    const presetName = name.trim().slice(0, 20)
    if (!presetName || disabled) {
      setName('')
      setSaving(false)
      return
    }
    const next = [...presets, {
      id: Date.now().toString(),
      name: presetName,
      source: fileName,
      mainGain,
      sendGain,
    }]
    setPresets(next)
    setName('')
    setSaving(false)
    await saveConvolutionPresets(next)
  }

  const applyPreset = (preset: ConvolutionPreset) => {
    updateSetting({
      'player.soundEffect.convolution.fileName': preset.source,
      'player.soundEffect.convolution.mainGain': preset.mainGain,
      'player.soundEffect.convolution.sendGain': preset.sendGain,
    })
  }

  const removePreset = async(preset: ConvolutionPreset) => {
    const next = presets.filter(item => item.id !== preset.id)
    setPresets(next)
    await saveConvolutionPresets(next)
  }

  return (
    <View>
      <View style={styles.list}>
        <CheckBox marginRight={12} marginBottom={4} check={!fileName} label="关闭" onChange={() => { select('') }} />
        {convolutions.map(item => (
          <CheckBox
            key={item.name}
            marginRight={12}
            marginBottom={4}
            check={fileName === item.source}
            label={item.label}
            onChange={() => { select(item.source) }}
          />
        ))}
      </View>
      <View style={disabled ? styles.disabled : undefined}>
        <ValueSlider
          label="原始音频增益"
          value={mainGain}
          min={0}
          max={50}
          format={value => `${value * 10}%`}
          disabled={disabled}
          onChange={value => { updateSetting({ 'player.soundEffect.convolution.mainGain': Math.round(value) }) }}
        />
        <ValueSlider
          label="环境音效增益"
          value={sendGain}
          min={0}
          max={50}
          format={value => `${value * 10}%`}
          disabled={disabled}
          onChange={value => { updateSetting({ 'player.soundEffect.convolution.sendGain': Math.round(value) }) }}
        />
      </View>
      <ButtonPrimary
        disabled={disabled}
        onPress={() => {
          updateSetting({
            'player.soundEffect.convolution.mainGain': 10,
            'player.soundEffect.convolution.sendGain': 0,
          })
        }}
      >
        <Text size={12} color={theme['c-button-font']}>重置增益</Text>
      </ButtonPrimary>
      <View style={styles.presets}>
        {presets.map(preset => (
          <TouchableOpacity
            key={preset.id}
            activeOpacity={0.7}
            onPress={() => { applyPreset(preset) }}
            onLongPress={() => { void removePreset(preset) }}
            style={{ ...styles.preset, backgroundColor: theme['c-button-background'] }}
          >
            <Text size={12} color={theme['c-button-font']}>{preset.name}</Text>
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
              disabled={disabled}
              onPress={() => {
                savingRef.current = true
                setSaving(true)
              }}
              style={{ ...styles.add, opacity: disabled ? 0.35 : 1 }}
            >
              <Text size={12}>＋ 保存当前为预设</Text>
            </TouchableOpacity>
            )}
      </View>
    </View>
  )
}

const styles = createStyle({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  disabled: {
    opacity: 0.4,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 8,
  },
  preset: {
    paddingHorizontal: 10,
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
