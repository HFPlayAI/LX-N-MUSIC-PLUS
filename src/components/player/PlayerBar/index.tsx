import { memo, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useHorizontalMode, useKeyboard } from '@/utils/hooks'

import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import CommentStatBtn from './components/CommentStatBtn'
import PlayModeBtn from '@/screens/PlayDetail/Horizontal/MoreBtn/PlayModeBtn'
import MusicAddBtn from '@/screens/PlayDetail/Horizontal/MoreBtn/MusicAddBtn'
import { createStyle } from '@/utils/tools'
// import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useBgPic } from '@/store/common/hook'


export default memo(({ isHome = false, disableNavigate = false }: { isHome?: boolean, disableNavigate?: boolean }) => {
  // const { onLayout, ...layout } = useLayout()
  const { keyboardShown } = useKeyboard()
  const theme = useTheme()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')
  const playBarStyle = useSettingValue('player.playBarStyle')
  const dynamicBg = useSettingValue('theme.dynamicBg')
  const bgPic = useBgPic()
  const isHorizontalMode = useHorizontalMode()
  const showMediumBar = isHorizontalMode && playBarStyle == 'medium'
  const showDynamicBg = dynamicBg && !!bgPic

  const playerComponent = useMemo(() => (
    <View style={{ ...styles.container, backgroundColor: showDynamicBg || theme.id == 'highlight_glass' ? 'transparent' : theme['c-content-background'], borderTopColor: theme['c-border-background'] }}>
      <Pic isHome={isHome} disableNavigate={disableNavigate} />
      <View style={styles.center}>
        <Title isHome={isHome} disableNavigate={disableNavigate} />
        <PlayInfo isHome={isHome} />
      </View>
      {
        showMediumBar
          ? (
              <View style={styles.extraBtns}>
                <CommentStatBtn isHome={isHome} />
                <PlayModeBtn marginBottom={0} />
                <MusicAddBtn marginBottom={0} />
              </View>
            )
          : null
      }
      <View style={styles.right}>
        <ControlBtn />
      </View>
    </View>
  ), [theme, isHome, disableNavigate, showMediumBar, showDynamicBg])

  // console.log('render pb')

  return autoHidePlayBar && keyboardShown ? null : playerComponent
})


const styles = createStyle({
  container: {
    width: '100%',
    borderTopWidth: StyleSheet.hairlineWidth,
    // height: 100,
    // paddingTop: progressContentPadding,
    // marginTop: -progressContentPadding,
    // backgroundColor: 'rgba(0, 0, 0, .1)',
    // borderTopWidth: BorderWidths.normal2,
    paddingVertical: 5,
    paddingLeft: 5,
    // backgroundColor: AppColors.primary,
    // backgroundColor: 'red',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  left: {
    // borderRadius: 3,
    flexGrow: 0,
    flexShrink: 0,
  },
  center: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 5,
    height: '100%',
    // justifyContent: 'space-evenly',
    // height: 48,
    // backgroundColor: 'rgba(0, 0, 0, .1)',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    paddingLeft: 5,
    paddingRight: 5,
  },
  extraBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    paddingLeft: 4,
  },
  // row: {
  //   flexDirection: 'row',
  //   flexGrow: 0,
  //   flexShrink: 0,
  // },
})
