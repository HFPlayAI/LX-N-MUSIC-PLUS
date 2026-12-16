import { memo, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

type PlayBarStyle = LX.AppSetting['player.playBarStyle']

export default memo(() => {
  const t = useI18n()
  const playBarStyle = useSettingValue('player.playBarStyle')
  const list = useMemo(() => [
    { id: 'simple' as const, name: t('setting_basic_play_bar_style_simple') },
    { id: 'medium' as const, name: t('setting_basic_play_bar_style_medium') },
  ], [t])

  const setPlayBarStyle = (style: PlayBarStyle) => {
    updateSetting({ 'player.playBarStyle': style })
  }

  return (
    <SubTitle title={t('setting_basic_play_bar_style')}>
      <View style={styles.list}>
        {
          list.map(({ id, name }) => (
            <CheckBoxItem
              key={id}
              marginRight={30}
              check={playBarStyle == id}
              label={name}
              onChange={() => { setPlayBarStyle(id) }}
            />
          ))
        }
      </View>
    </SubTitle>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
})
