import { useCallback, useEffect, useRef, useState } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'
import MusicList from './MusicList'
import MyList from './MyList'
import { useTheme } from '@/store/theme/hook'
import DrawerLayoutFixed, { type DrawerLayoutFixedType } from '@/components/common/DrawerLayoutFixed'
import { COMPONENT_IDS } from '@/config/constant'
import { scaleSizeW } from '@/utils/pixelRatio'
import type { InitState as CommonState } from '@/store/common/state'
import PageBackground from '@/components/common/PageBackground'

const MAX_WIDTH = scaleSizeW(400)
const WIDTH_PERCENTAGE = 0.82

export default () => {
  const drawer = useRef<DrawerLayoutFixedType>(null)
  const containerRef = useRef<View>(null)
  const theme = useTheme()
  const [container, setContainer] = useState({ x: 0, y: 0, width: 0 })
  const drawerPosition = useSettingValue('common.drawerLayoutPosition')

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
      if (id == 'nav_love') drawer.current?.fixWidth()
    }
    const changeVisible = (visible: boolean) => {
      if (visible) {
        requestAnimationFrame(() => {
          drawer.current?.openDrawer()
        })
      } else {
        drawer.current?.closeDrawer()
      }
    }

    // setWidth(getWindowSise().width * 0.82)

    global.state_event.on('navActiveIdUpdated', handleFixDrawer)
    global.app_event.on('changeLoveListVisible', changeVisible)

    // 就放旋转屏幕后的宽度没有更新的问题
    // const changeEvent = onDimensionChange(({ window }) => {
    //   setWidth(window.width * 0.82)
    //   drawer.current?.setNativeProps({
    //     width: window.width,
    //   })
    // })

    return () => {
      global.state_event.off('navActiveIdUpdated', handleFixDrawer)
      global.app_event.off('changeLoveListVisible', changeVisible)
    // changeEvent.remove()
    }
  }, [])

  const drawerWidth = Math.min(Math.floor(container.width * WIDTH_PERCENTAGE), MAX_WIDTH)
  const offsetX = container.x + (drawerPosition == 'right' ? Math.max(0, container.width - drawerWidth) : 0)

  const navigationView = () => (
    <PageBackground offsetX={offsetX} offsetY={container.y}>
      <MyList />
    </PageBackground>
  )
  // console.log('render drawer content')

  return (
    <View ref={containerRef} style={{ flex: 1 }} onLayout={handleLayout}>
      <DrawerLayoutFixed
        ref={drawer}
        visibleNavNames={[COMPONENT_IDS.home]}
        // drawerWidth={width}
        widthPercentage={WIDTH_PERCENTAGE}
        widthPercentageMax={MAX_WIDTH}
        drawerPosition={drawerPosition}
        renderNavigationView={navigationView}
        drawerBackgroundColor={theme['c-content-background']}
        style={{ elevation: 1 }}
      >
        <MusicList />
      </DrawerLayoutFixed>
    </View>
  )
}
