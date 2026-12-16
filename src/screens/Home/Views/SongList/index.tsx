import { useCallback, useEffect, useRef, useState } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'
import Content from './Content'
import TagList from './TagList'
import { useTheme } from '@/store/theme/hook'
import DrawerLayoutFixed, { type DrawerLayoutFixedType } from '@/components/common/DrawerLayoutFixed'
import PageBackground from '@/components/common/PageBackground'
import { COMPONENT_IDS } from '@/config/constant'
import { scaleSizeW } from '@/utils/pixelRatio'
import type { InitState as CommonState } from '@/store/common/state'

const MAX_WIDTH = scaleSizeW(560)
const WIDTH_PERCENTAGE = 0.8

export default () => {
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const containerRef = useRef<View>(null)
  const theme = useTheme()
  const drawerPosition = useSettingValue('common.drawerLayoutPosition')
  const [container, setContainer] = useState({ x: 0, y: 0, width: 0 })

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width
    requestAnimationFrame(() => {
      containerRef.current?.measureInWindow((x, y) => {
        setContainer(prev => prev.x == x && prev.y == y && prev.width == width ? prev : { x, y, width })
      })
    })
  }, [])

  useEffect(() => {
    const handleFixDrawer = (id: CommonState['navActiveId']) => {
      if (id == 'nav_songlist') drawer.current?.fixWidth()
    }
    const handleShow = () => {
      requestAnimationFrame(() => {
        drawer.current?.openDrawer()
      })
    }
    const handleHide = () => {
      drawer.current?.closeDrawer()
    }

    global.state_event.on('navActiveIdUpdated', handleFixDrawer)
    global.app_event.on('showSonglistTagList', handleShow)
    global.app_event.on('hideSonglistTagList', handleHide)

    return () => {
      global.state_event.off('navActiveIdUpdated', handleFixDrawer)
      global.app_event.off('showSonglistTagList', handleShow)
      global.app_event.off('hideSonglistTagList', handleHide)
    }
  }, [])

  const drawerWidth = Math.min(Math.floor(container.width * WIDTH_PERCENTAGE), MAX_WIDTH)
  const offsetX = container.x + (drawerPosition == 'right' ? Math.max(0, container.width - drawerWidth) : 0)

  const navigationView = () => (
    <PageBackground offsetX={offsetX} offsetY={container.y}>
      <TagList />
    </PageBackground>
  )
  // console.log('render drawer content')

  return (
    <View ref={containerRef} style={{ flex: 1 }} onLayout={handleLayout}>
      <DrawerLayoutFixed
        ref={drawer}
        visibleNavNames={[COMPONENT_IDS.home]}
        widthPercentage={WIDTH_PERCENTAGE}
        widthPercentageMax={MAX_WIDTH}
        drawerPosition={drawerPosition}
        renderNavigationView={navigationView}
        drawerBackgroundColor={theme['c-content-background']}
        style={{ elevation: 1 }}
      >
        <Content />
      </DrawerLayoutFixed>
    </View>
  )
}
