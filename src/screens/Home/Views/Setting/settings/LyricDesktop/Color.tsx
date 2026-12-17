import { memo, useCallback, useEffect, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'

import { updateSettingImmediate } from '@/core/common'
import { setDesktopLyricTextColorValue } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'

import Slider from '../../components/Slider'
import SubTitle from '../../components/SubTitle'

const PRESETS = ['#FFFFFF', '#7FD4FF', '#282828', '#FF9EC4', '#FFD166']

interface Rgb {
  r: number
  g: number
  b: number
}

const parseColor = (value: string): Rgb => {
  const hex = value.trim()
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    return {
      r: Number.parseInt(hex.slice(1, 3), 16),
      g: Number.parseInt(hex.slice(3, 5), 16),
      b: Number.parseInt(hex.slice(5, 7), 16),
    }
  }
  if (/^#[0-9a-f]{3}$/i.test(hex)) {
    return {
      r: Number.parseInt(hex[1] + hex[1], 16),
      g: Number.parseInt(hex[2] + hex[2], 16),
      b: Number.parseInt(hex[3] + hex[3], 16),
    }
  }
  const match = hex.match(/^rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i)
  if (match) {
    return {
      r: Math.min(255, Number(match[1])),
      g: Math.min(255, Number(match[2])),
      b: Math.min(255, Number(match[3])),
    }
  }
  return { r: 255, g: 255, b: 255 }
}

const toHex = ({ r, g, b }: Rgb) => {
  const part = (value: number) => Math.round(value).toString(16).padStart(2, '0').toUpperCase()
  return `#${part(r)}${part(g)}${part(b)}`
}

const Channel = ({
  label,
  value,
  onValueChange,
  onSlidingComplete,
}: {
  label: string
  value: number
  onValueChange: (value: number) => void
  onSlidingComplete: (value: number) => void
}) => {
  return (
    <View style={styles.channel}>
      <Text style={styles.channelLabel}>{label}</Text>
      <Text style={styles.channelValue}>{Math.round(value)}</Text>
      <Slider
        minimumValue={0}
        maximumValue={255}
        onValueChange={onValueChange}
        onSlidingComplete={onSlidingComplete}
        step={1}
        value={value}
      />
    </View>
  )
}

export default memo(() => {
  const t = useI18n()
  const savedColor = useSettingValue('desktopLyric.style.color')
  const [rgb, setRgb] = useState(() => parseColor(savedColor))

  useEffect(() => {
    setRgb(parseColor(savedColor))
  }, [savedColor])

  const applyColor = useCallback((next: Rgb) => {
    const color = toHex(next)
    setRgb(next)
    void updateSettingImmediate({ 'desktopLyric.style.color': color })
    void setDesktopLyricTextColorValue(color)
  }, [])

  const updateChannel = (key: keyof Rgb, value: number) => {
    setRgb(current => ({ ...current, [key]: value }))
  }

  const currentColor = toHex(rgb)

  return (
    <SubTitle title={t('setting_lyric_desktop_theme')}>
      <View style={styles.presets}>
        <View style={{ ...styles.preview, backgroundColor: currentColor }} />
        {
          PRESETS.map(color => (
            <TouchableOpacity
              key={color}
              activeOpacity={0.5}
              onPress={() => { applyColor(parseColor(color)) }}
              style={{ ...styles.dotButton, borderColor: currentColor == color ? '#0069FF' : 'transparent' }}
            >
              <View style={{ ...styles.dot, backgroundColor: color }} />
            </TouchableOpacity>
          ))
        }
      </View>
      <Channel
        label="R"
        value={rgb.r}
        onValueChange={value => { updateChannel('r', value) }}
        onSlidingComplete={value => { applyColor({ ...rgb, r: value }) }}
      />
      <Channel
        label="G"
        value={rgb.g}
        onValueChange={value => { updateChannel('g', value) }}
        onSlidingComplete={value => { applyColor({ ...rgb, g: value }) }}
      />
      <Channel
        label="B"
        value={rgb.b}
        onValueChange={value => { updateChannel('b', value) }}
        onSlidingComplete={value => { applyColor({ ...rgb, b: value }) }}
      />
    </SubTitle>
  )
})

const styles = createStyle({
  presets: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  preview: {
    width: 26,
    height: 26,
    borderRadius: 13,
    marginRight: 12,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.45)',
  },
  dotButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  dot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  channel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  channelLabel: {
    width: 20,
  },
  channelValue: {
    width: 36,
    textAlign: 'right',
    marginRight: 8,
  },
})
