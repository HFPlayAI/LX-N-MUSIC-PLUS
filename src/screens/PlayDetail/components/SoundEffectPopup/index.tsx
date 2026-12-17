import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'

import Popup, { type PopupType, type PopupProps } from '@/components/common/Popup'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { useHorizontalMode } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'

import ConvolutionPanel from './ConvolutionPanel'
import EqualizerPanel from './EqualizerPanel'
import PannerPanel from './PannerPanel'
import PitchPanel from './PitchPanel'

export interface SoundEffectPopupType {
  show: () => void
}

export default forwardRef<SoundEffectPopupType, Omit<PopupProps, 'children'>>((props, ref) => {
  const [visible, setVisible] = useState(false)
  const popupRef = useRef<PopupType>(null)
  const twoColumns = useHorizontalMode()
  const theme = useTheme()

  useImperativeHandle(ref, () => ({
    show() {
      if (visible) popupRef.current?.setVisible(true)
      else {
        setVisible(true)
        requestAnimationFrame(() => {
          popupRef.current?.setVisible(true)
        })
      }
    },
  }))

  return visible
    ? (
        <Popup ref={popupRef} title="音效设置" position="bottom" {...props}>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View onStartShouldSetResponder={() => true} style={twoColumns ? styles.columns : styles.single}>
              <View style={twoColumns ? { ...styles.leftColumn, borderRightColor: theme['c-border-background'] } : styles.section}>
                <Text size={13} style={styles.title}>环境混响音效</Text>
                <ConvolutionPanel />
                <View style={styles.divider} />
                <Text size={13} style={styles.title}>音调升降调节</Text>
                <PitchPanel />
                <View style={styles.divider} />
                <Text size={13} style={styles.title}>3D 立体环绕（需使用耳机）</Text>
                <PannerPanel />
              </View>
              <View style={twoColumns ? styles.rightColumn : styles.section}>
                <Text size={13} style={styles.title}>均衡器</Text>
                <EqualizerPanel />
              </View>
            </View>
          </ScrollView>
        </Popup>
      )
    : null
})

const styles = createStyle({
  scrollContent: {
    padding: 16,
  },
  columns: {
    flexDirection: 'row',
    gap: 24,
  },
  single: {
    flexDirection: 'column',
  },
  leftColumn: {
    width: '46%',
    paddingRight: 22,
    borderRightWidth: 1,
  },
  rightColumn: {
    flex: 1,
  },
  section: {
    marginBottom: 20,
  },
  title: {
    marginBottom: 10,
  },
  divider: {
    height: 1,
    marginVertical: 14,
    backgroundColor: 'rgba(128,128,128,0.2)',
  },
})
