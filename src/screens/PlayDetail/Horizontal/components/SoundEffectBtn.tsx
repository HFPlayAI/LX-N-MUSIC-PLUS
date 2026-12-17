import { useRef } from 'react'

import Btn from './Btn'
import SoundEffectPopup, { type SoundEffectPopupType } from '../../components/SoundEffectPopup'

export default () => {
  const popupRef = useRef<SoundEffectPopupType>(null)
  return (
    <>
      <Btn icon="slider" onPress={() => { popupRef.current?.show() }} />
      <SoundEffectPopup ref={popupRef} position="bottom" />
    </>
  )
}
