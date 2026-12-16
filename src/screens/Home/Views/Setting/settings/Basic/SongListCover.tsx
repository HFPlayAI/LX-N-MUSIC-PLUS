import { memo, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

type SongListCover = LX.AppSetting['list.isShowCoverHorizontal']

export default memo(() => {
  const t = useI18n()
  const isShowCover = useSettingValue('list.isShowCoverHorizontal')
  const list = useMemo(() => [
    { id: false as const, name: t('setting_basic_song_list_cover_off') },
    { id: true as const, name: t('setting_basic_song_list_cover_on') },
  ], [t])

  const setShowCover = (value: SongListCover) => {
    updateSetting({ 'list.isShowCoverHorizontal': value })
  }

  return (
    <SubTitle title={t('setting_basic_song_list_cover')}>
      <View style={styles.list}>
        {
          list.map(({ id, name }) => (
            <CheckBoxItem
              key={String(id)}
              marginRight={30}
              check={isShowCover == id}
              label={name}
              onChange={() => { setShowCover(id) }}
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
