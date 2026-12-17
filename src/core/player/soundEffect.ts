import settingState from '@/store/setting/state'
import { getData, saveData } from '@/plugins/storage'
import {
  isInitialized,
  setAudioOffload,
  setConvolution,
  setEqualizer,
  setPanner,
  setPitch,
} from '@/plugins/player'

export const convolutions = [
  { name: 'telephone', label: '电话', mainGain: 0, sendGain: 3, source: 'filter-telephone.wav' },
  { name: 's2_r4_bd', label: '教堂', mainGain: 1.8, sendGain: 0.9, source: 's2_r4_bd.wav' },
  { name: 'bright_hall', label: '大厅', mainGain: 0.8, sendGain: 2.4, source: 'bright-hall.wav' },
  { name: 'cinema_diningroom', label: '电影院', mainGain: 0.6, sendGain: 2.3, source: 'cinema-diningroom.wav' },
  { name: 'dining_living_true_stereo', label: '餐厅', mainGain: 0.6, sendGain: 1.8, source: 'dining-living-true-stereo.wav' },
  { name: 'living_bedroom_leveled', label: '卫生间', mainGain: 0.6, sendGain: 2.1, source: 'living-bedroom-leveled.wav' },
  { name: 'spreader50_65ms', label: '室内', mainGain: 1, sendGain: 2.5, source: 'spreader50-65ms.wav' },
  { name: 's3_r1_bd', label: '立体声', mainGain: 1.8, sendGain: 0.8, source: 's3_r1_bd.wav' },
  { name: 'matrix_1', label: '矩阵混响（1）', mainGain: 1.5, sendGain: 0.9, source: 'matrix-reverb1.wav' },
  { name: 'matrix_2', label: '矩阵混响（2）', mainGain: 1.3, sendGain: 1, source: 'matrix-reverb2.wav' },
  { name: 'cardiod_35_10_spread', label: '心形扩散', mainGain: 1.8, sendGain: 0.6, source: 'cardiod-35-10-spread.wav' },
  { name: 'tim_omni_35_10_magnetic', label: '磁性立体声', mainGain: 1, sendGain: 0.2, source: 'tim-omni-35-10-magnetic.wav' },
  { name: 'feedback_spring', label: '反馈弹簧', mainGain: 1.8, sendGain: 0.8, source: 'feedback-spring.wav' },
] as const

export const freqs = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const
export type FreqKey = `player.soundEffect.biquadFilter.hz${typeof freqs[number]}`

export const freqsPreset = [
  { name: 'pop', label: '流行', hz31: 6, hz62: 5, hz125: -3, hz250: -2, hz500: 5, hz1000: 4, hz2000: -4, hz4000: -3, hz8000: 6, hz16000: 4 },
  { name: 'dance', label: '舞曲', hz31: 4, hz62: 3, hz125: -4, hz250: -6, hz500: 0, hz1000: 0, hz2000: 3, hz4000: 4, hz8000: 4, hz16000: 5 },
  { name: 'rock', label: '摇滚', hz31: 7, hz62: 6, hz125: 2, hz250: 1, hz500: -3, hz1000: -4, hz2000: 2, hz4000: 1, hz8000: 4, hz16000: 5 },
  { name: 'classical', label: '古典', hz31: 6, hz62: 7, hz125: 1, hz250: 2, hz500: -1, hz1000: 1, hz2000: -4, hz4000: -6, hz8000: -7, hz16000: -8 },
  { name: 'vocal', label: '人声', hz31: -5, hz62: -6, hz125: -4, hz250: -3, hz500: 3, hz1000: 4, hz2000: 5, hz4000: 4, hz8000: -3, hz16000: -3 },
  { name: 'slow', label: '慢歌', hz31: 5, hz62: 4, hz125: 2, hz250: 0, hz500: -2, hz1000: 0, hz2000: 3, hz4000: 6, hz8000: 7, hz16000: 8 },
  { name: 'electronic', label: '电子乐', hz31: 6, hz62: 5, hz125: 0, hz250: -5, hz500: -4, hz1000: 0, hz2000: 6, hz4000: 8, hz8000: 8, hz16000: 7 },
  { name: 'subwoofer', label: '重低音', hz31: 8, hz62: 7, hz125: 5, hz250: 4, hz500: 0, hz1000: 0, hz2000: 0, hz4000: 0, hz8000: 0, hz16000: 0 },
  { name: 'soft', label: '柔和', hz31: -5, hz62: -5, hz125: -4, hz250: -4, hz500: 3, hz1000: 2, hz2000: 4, hz4000: 4, hz8000: 0, hz16000: 0 },
] as const

export const SOUND_EFFECT_KEYS: Array<keyof LX.AppSetting> = [
  ...freqs.map(freq => `player.soundEffect.biquadFilter.hz${freq}` as const),
  'player.soundEffect.panner.enable',
  'player.soundEffect.panner.soundR',
  'player.soundEffect.panner.speed',
  'player.playbackRate',
  'player.soundEffect.pitchShifter.playbackRate',
  'player.soundEffect.convolution.fileName',
  'player.soundEffect.convolution.mainGain',
  'player.soundEffect.convolution.sendGain',
  'player.isEnableAudioOffload',
]

export interface ConvolutionPreset {
  id: string
  name: string
  source: string
  mainGain: number
  sendGain: number
}

export interface EqualizerPreset {
  id: string
  name: string
  hz31: number
  hz62: number
  hz125: number
  hz250: number
  hz500: number
  hz1000: number
  hz2000: number
  hz4000: number
  hz8000: number
  hz16000: number
}

const CONVOLUTION_PRESET_KEY = '@sound_effect_convolution_presets'
const EQUALIZER_PRESET_KEY = '@sound_effect_equalizer_presets'

export const getConvolutionPresets = async(): Promise<ConvolutionPreset[]> => {
  return (await getData<ConvolutionPreset[]>(CONVOLUTION_PRESET_KEY)) ?? []
}

export const saveConvolutionPresets = async(list: ConvolutionPreset[]) => {
  await saveData(CONVOLUTION_PRESET_KEY, list)
}

export const getEqualizerPresets = async(): Promise<EqualizerPreset[]> => {
  return (await getData<EqualizerPreset[]>(EQUALIZER_PRESET_KEY)) ?? []
}

export const saveEqualizerPresets = async(list: EqualizerPreset[]) => {
  await saveData(EQUALIZER_PRESET_KEY, list)
}

export const applySoundEffects = async(rate = settingState.setting['player.playbackRate']) => {
  const setting = settingState.setting
  const fileName = setting['player.soundEffect.convolution.fileName']
  await setConvolution(
    fileName,
    setting['player.soundEffect.convolution.mainGain'] / 10,
    setting['player.soundEffect.convolution.sendGain'] / 10,
  )
  const gains = freqs.map(freq => setting[`player.soundEffect.biquadFilter.hz${freq}`])
  await setEqualizer(gains)
  const panner = setting['player.soundEffect.panner.enable']
  await setPanner(
    panner,
    setting['player.soundEffect.panner.soundR'] / 10,
    setting['player.soundEffect.panner.speed'],
  )
  if (!isInitialized()) return

  const pitch = setting['player.soundEffect.pitchShifter.playbackRate']
  await setPitch(pitch)
  const unchanged = rate == 1 &&
    pitch == 1 &&
    !fileName &&
    !panner &&
    gains.every(gain => gain == 0)
  await setAudioOffload(setting['player.isEnableAudioOffload'] && unchanged)
}
