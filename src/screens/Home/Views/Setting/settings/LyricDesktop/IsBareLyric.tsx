import { memo } from 'react'
import { View } from 'react-native'

import { updateSettingImmediate } from '@/core/common'
import { setDesktopLyricBare } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'

import CheckBoxItem from '../../components/CheckBoxItem'

export default memo(() => {
  const t = useI18n()
  const bare = useSettingValue('desktopLyric.bare')
  const update = (value: boolean) => {
    void updateSettingImmediate({ 'desktopLyric.bare': value })
    void setDesktopLyricBare(value)
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={bare} onChange={update} label={t('setting_lyric_desktop_bare')} />
    </View>
  )
})

const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
