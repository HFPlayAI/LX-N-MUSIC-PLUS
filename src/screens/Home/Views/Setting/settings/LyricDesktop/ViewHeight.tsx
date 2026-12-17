import { memo, useCallback, useState } from 'react'
import { View } from 'react-native'

import { updateSettingImmediate } from '@/core/common'
import { setDesktopLyricWindowSizeValue } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'

import Slider, { type SliderProps } from '../../components/Slider'
import SubTitle from '../../components/SubTitle'

export default memo(() => {
  const t = useI18n()
  const height = useSettingValue('desktopLyric.windowHeight')
  const width = useSettingValue('desktopLyric.windowWidth')
  const theme = useTheme()
  const [sliderSize, setSliderSize] = useState(height)
  const [isSliding, setSliding] = useState(false)

  const handleSlidingStart = useCallback<NonNullable<SliderProps['onSlidingStart']>>(() => {
    setSliding(true)
  }, [])
  const handleValueChange = useCallback<NonNullable<SliderProps['onValueChange']>>(value => {
    setSliderSize(value)
  }, [])
  const handleSlidingComplete = useCallback<NonNullable<SliderProps['onSlidingComplete']>>(value => {
    if (height == value) return
    void updateSettingImmediate({ 'desktopLyric.windowHeight': value })
    void setDesktopLyricWindowSizeValue(width, value).finally(() => {
      setSliding(false)
    })
  }, [height, width])

  return (
    <SubTitle title={t('setting_lyric_desktop_view_height')}>
      <View style={styles.content}>
        <Text style={{ color: theme['c-primary-font'] }}>{isSliding ? sliderSize : height}dp</Text>
        <Slider
          minimumValue={80}
          maximumValue={800}
          onSlidingComplete={handleSlidingComplete}
          onValueChange={handleValueChange}
          onSlidingStart={handleSlidingStart}
          step={10}
          value={height}
        />
      </View>
    </SubTitle>
  )
})

const styles = createStyle({
  content: {
    flexGrow: 0,
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
})
