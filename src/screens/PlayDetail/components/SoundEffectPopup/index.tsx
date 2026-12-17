import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'

import Popup, { type PopupType, type PopupProps } from '@/components/common/Popup'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'

import ConvolutionPanel from './ConvolutionPanel'
import EqualizerPanel from './EqualizerPanel'
import PitchPanel from './PitchPanel'

export interface SoundEffectPopupType {
  show: () => void
}

export default forwardRef<SoundEffectPopupType, Omit<PopupProps, 'children'>>((props, ref) => {
  const [visible, setVisible] = useState(false)
  const popupRef = useRef<PopupType>(null)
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
            <View onStartShouldSetResponder={() => true}>
              <View style={styles.columns}>
                <View style={styles.section}>
                  <Text size={14} style={styles.title}>环境混响音效</Text>
                  <ConvolutionPanel />
                </View>
                <View style={styles.section}>
                  <Text size={14} style={styles.title}>均衡器</Text>
                  <EqualizerPanel />
                </View>
              </View>
              <View style={{ ...styles.divider, backgroundColor: theme['c-border-background'] }} />
              <View style={styles.pitchSection}>
                <Text size={14} style={styles.title}>音调升降调节</Text>
                <PitchPanel />
              </View>
            </View>
          </ScrollView>
        </Popup>
      )
    : null
})

const styles = createStyle({
  scrollContent: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: -8,
  },
  title: {
    marginBottom: 12,
    fontWeight: '600',
  },
  section: {
    flex: 1,
    minWidth: 0,
    marginHorizontal: 8,
  },
  divider: {
    height: 1,
    marginTop: 4,
    marginBottom: 16,
  },
  pitchSection: {
    paddingBottom: 4,
  },
})
