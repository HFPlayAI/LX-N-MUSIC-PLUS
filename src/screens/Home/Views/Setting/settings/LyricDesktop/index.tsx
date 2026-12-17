import { memo } from 'react'
import { View } from 'react-native'

import Section from '../../components/Section'
import IsShowLyric from './IsShowLyric'
import IsLockLyric from './IsLockLyric'
import IsBareLyric from './IsBareLyric'
import TextSize from './TextSize'
import ViewWidth from './ViewWidth'
import ViewHeight from './ViewHeight'
import BackgroundOpacity from './BackgroundOpacity'
import TextPositionX from './TextPositionX'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import Color from './Color'

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()

  return (
    <Section title={t('setting_lyric_desktop')}>
      <View style={styles.tip}>
        <Text size={12} color={theme['c-font-label']}>{t('setting_lyric_desktop_tip')}</Text>
      </View>
      <IsShowLyric />
      <TextSize />
      <Color />
      <TextPositionX />
      <IsBareLyric />
      <IsLockLyric />
      <ViewWidth />
      <ViewHeight />
      <BackgroundOpacity />
    </Section>
  )
})

const styles = createStyle({
  tip: {
    paddingLeft: 25,
    paddingRight: 25,
    marginBottom: 14,
  },
})
