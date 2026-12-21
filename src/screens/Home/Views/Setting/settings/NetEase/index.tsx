import { memo, useState, useRef, useEffect, useCallback } from 'react'
import { View, Image, Modal } from 'react-native'

import Section from '../../components/Section'
import SubTitle from '../../components/SubTitle'
import Btn from '../../components/Button'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { useWyUserState } from '@/store/user/hook'
import {
  loginWithCookie,
  logout,
  refreshProfile,
  getSavedAccounts,
  switchAccount,
  removeAccount,
  createQrSession,
  pollQrStatus,
  stopQrSession,
  refreshNow,
  type QrLoginSession,
  type QrLoginStatus,
} from '@/store/user/service'
import { updateSetting } from '@/core/common'
import CheckBoxItem from '../../components/CheckBoxItem'
import Text from '@/components/common/Text'
import WebView from 'react-native-webview'
import CookieManager from '@react-native-cookies/cookies'
import QRCodeSvg from 'react-native-qrcode-svg'
import { BorderRadius, BorderWidths } from '@/theme'

const AVATAR_SIZE = 42

type WyWebLoginMode = 'mobile' | 'pc'

const WY_WEB_LOGIN_ENVS = {
  mobile: {
    url: 'https://y.music.163.com/m/login',
    userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  },
  pc: {
    url: 'https://music.163.com/#/login',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36 Edg/108.0.1462.54',
  },
} as const

const WY_COOKIE_URLS = ['https://music.163.com', 'https://www.music.163.com']

const getAllLoginCookies = async() => {
  const groups = await Promise.all(WY_COOKIE_URLS.map(async url => CookieManager.get(url, true)))
  const merged: Record<string, { name: string, value: string }> = {}
  for (const group of groups) {
    for (const cookie of Object.values(group)) {
      if (cookie?.name && cookie?.value && !merged[cookie.name]) {
        merged[cookie.name] = { name: cookie.name, value: cookie.value }
      }
    }
  }
  return merged
}

const LoginStatus = () => {
  const t = useI18n()
  const theme = useTheme()
  const { wy_profile } = useWyUserState()
  const [webMode, setWebMode] = useState<WyWebLoginMode | null>(null)
  const [qrVisible, setQrVisible] = useState(false)
  const closeWebLogin = useCallback(() => { setWebMode(null) }, [])

  // 扫码登录暂时隐藏（相关代码保留在 service.ts / git 历史，待修复白屏问题后恢复）

  const handleRefresh = async() => {
    try {
      await refreshProfile()
      toast(t('setting_netease_refresh_success'))
    } catch (err: any) {
      toast(`${t('setting_netease_login_failed')}: ${err?.message ?? err}`)
    }
  }

  const handleLogout = () => {
    logout()
    toast(t('setting_netease_logout'))
  }


  return (
    <View>
      <View style={styles.loginRow}>
        <View style={{ ...styles.badge, backgroundColor: wy_profile ? theme['c-primary-background-active'] : theme['c-button-background'] }}>
          <Text size={12} color={wy_profile ? theme['c-primary-font'] : theme['c-font-label']}>
            {wy_profile ? t('setting_netease_login_status_badge') : t('setting_netease_login_not_login')}
          </Text>
        </View>
        {
          wy_profile?.avatarUrl
            ? <Image source={{ uri: wy_profile.avatarUrl }} style={{ ...styles.avatar, borderRadius: AVATAR_SIZE / 2 }} />
            : <View style={{ ...styles.avatar, borderRadius: AVATAR_SIZE / 2, backgroundColor: theme['c-button-background'] }} />
        }
        <Text size={15} numberOfLines={1} style={styles.nickname}>{wy_profile?.nickname ?? ''}</Text>
      </View>
      <View style={styles.btnRow}>
        <Btn onPress={() => { setWebMode('mobile') }}>{t('setting_netease_weblogin')}</Btn>
        <Btn onPress={() => { setWebMode('pc') }}>{'PC网页登录（测试）'}</Btn>
        <Btn onPress={() => { setQrVisible(true) }}>{'扫码登录'}</Btn>
        <Btn onPress={handleRefresh} disabled={!wy_profile}>{t('setting_netease_refresh')}</Btn>
        <Btn onPress={handleLogout} disabled={!wy_profile}>{t('setting_netease_logout')}</Btn>
      </View>

      <WyWebLoginModal visible={webMode != null} mode={webMode ?? 'mobile'} onClose={closeWebLogin} />
      <WyQrLoginModal visible={qrVisible} onClose={() => { setQrVisible(false) }} />
    </View>
  )
}

/**
 * 网页登录：支持移动网页和 PC 桌面网页两种环境。
 * PC 模式使用与 PC 版一致的桌面登录页、Windows UA 和独立登录 Cookie 会话，
 * 登录成功后同时读取 music.163.com / www.music.163.com 的 Cookie。
 * didLoginRef 保证只回调一次，避免设置更新引发的重渲染导致重复登录/重复 toast。
 */
const WyWebLoginModal = ({ visible, mode, onClose }: {
  visible: boolean
  mode: WyWebLoginMode
  onClose: () => void
}) => {
  const t = useI18n()
  const theme = useTheme()
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const didLoginRef = useRef(false)
  const [sessionReady, setSessionReady] = useState(false)
  const loginEnv = WY_WEB_LOGIN_ENVS[mode]

  useEffect(() => {
    if (!visible) {
      if (pollRef.current) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
      setSessionReady(false)
      return
    }
    let cancelled = false
    didLoginRef.current = false
    setSessionReady(mode !== 'pc')
    void (async() => {
      if (mode === 'pc') {
        try {
          await CookieManager.clearAll(true)
          await CookieManager.flush()
        } catch (err) {
          console.warn('清理PC登录WebView Cookie失败', err)
        }
      }
      if (cancelled) return
      setSessionReady(true)
      pollRef.current = setInterval(() => {
        void (async() => {
          try {
            if (didLoginRef.current) return
            const cookies = await getAllLoginCookies()
            if (!cookies.MUSIC_U?.value) return
            didLoginRef.current = true
            const cookieStr = Object.values(cookies)
              .filter(c => c?.name && c?.value)
              .map(c => `${c.name}=${c.value}`)
              .join('; ')
            try {
              await loginWithCookie(cookieStr)
            } catch (err) {
              didLoginRef.current = false
              throw err
            }
            if (cancelled) return
            if (pollRef.current) {
              clearInterval(pollRef.current)
              pollRef.current = null
            }
            console.log(mode === 'pc' ? '[wy] PC网页登录已读取桌面端Cookie' : '[wy] 移动网页登录成功')
            toast(mode === 'pc' ? 'PC网页登录成功' : t('setting_netease_login_success'))
            onClose()
          } catch (err) {
            console.warn('读取WebView Cookie失败', err)
          }
        })()
      }, 1500)
    })()
    return () => {
      cancelled = true
      if (pollRef.current) {
        clearInterval(pollRef.current)
        pollRef.current = null
      }
    }
  }, [visible, mode, onClose, t])

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ ...styles.webContainer, backgroundColor: theme['c-main-background'] }}>
        <View style={{ ...styles.webHeader, borderBottomColor: theme['c-border-background'] }}>
          <Text size={15}>{mode === 'pc' ? 'PC网页登录（桌面环境）' : t('setting_netease_weblogin')}</Text>
          <Btn onPress={onClose}>{t('setting_netease_qr_close')}</Btn>
        </View>
        {
          mode === 'pc'
            ? (
              <Text size={11} color={theme['c-font-label']} style={styles.webTip}>
                {'使用 PC 桌面登录页与 Windows UA，页面可缩放操作'}
              </Text>
              )
            : null
        }
        {
          sessionReady
            ? (
              <WebView
                key={mode}
                source={{ uri: loginEnv.url }}
                style={styles.webView}
                javaScriptEnabled
                domStorageEnabled
                thirdPartyCookiesEnabled
                sharedCookiesEnabled
                startInLoadingState
                scalesPageToFit={mode === 'pc' ? true : undefined}
                setBuiltInZoomControls={mode === 'pc' ? true : undefined}
                setDisplayZoomControls={mode === 'pc' ? false : undefined}
                userAgent={loginEnv.userAgent}
                onError={() => {
                  toast('网页加载失败，建议改用「扫码登录」')
                }}
                onRenderProcessGone={() => {
                  toast('网页渲染异常，建议改用「扫码登录」')
                  onClose()
                }}
              />
              )
            : (
              <View style={styles.webLoading}>
                <Text size={13} color={theme['c-font-label']}>{'正在准备桌面登录环境...'}</Text>
              </View>
              )
        }
      </View>
    </Modal>
  )
}

/**
 * 原生扫码登录：不依赖 WebView 渲染登录页。
 * 使用网易云官方扫码流程：unikey 获取密钥 → 本地渲染二维码（codekey 格式）
 * → 轮询 client/login 接口（801 等待 / 802 已扫 / 803 确认并下发 Cookie）。
 * 适用于 WebView 内核过旧的车机等设备（如比亚迪 DiLink）。
 */
const QrStatusText: Record<QrLoginStatus, string> = {
  waiting: '请使用网易云APP扫描二维码',
  scanned: '已扫码，请在手机上确认',
  success: '登录成功',
  expired: '二维码已过期',
  error: '网络异常，重试中...',
}

const WyQrLoginModal = ({ visible, onClose }: {
  visible: boolean
  onClose: () => void
}) => {
  const t = useI18n()
  const theme = useTheme()
  const [session, setSession] = useState<QrLoginSession | null>(null)
  const [status, setStatus] = useState<QrLoginStatus>('waiting')
  const [expired, setExpired] = useState(false)
  const sessionRef = useRef<QrLoginSession | null>(null)

  const startSession = async() => {
    setExpired(false)
    setStatus('waiting')
    try {
      const s = await createQrSession()
      sessionRef.current = s
      setSession(s)
      // 登录成功后的处理
      void pollQrStatus(s, (st) => {
        setStatus(st)
        if (st === 'expired') setExpired(true)
      }, async(cookie) => {
        await loginWithCookie(cookie)
        toast('登录成功')
        onClose()
      })
    } catch (err: any) {
      toast(`获取二维码失败: ${err?.message ?? err}`)
    }
  }

  useEffect(() => {
    if (visible) {
      void startSession()
    } else {
      if (sessionRef.current) stopQrSession(sessionRef.current)
      sessionRef.current = null
      setSession(null)
      setStatus('waiting')
      setExpired(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  return (
    <Modal visible={visible} animationType="fade" transparent={false} onRequestClose={onClose}>
      <View style={{ ...styles.webContainer, backgroundColor: theme['c-main-background'] }}>
        <View style={{ ...styles.webHeader, borderBottomColor: theme['c-border-background'] }}>
          <Text size={15}>{'扫码登录'}</Text>
          <Btn onPress={onClose}>{t('setting_netease_qr_close')}</Btn>
        </View>
        <View style={styles.qrContent}>
          <View style={{ ...styles.qrBox, backgroundColor: '#fff' }}>
            {
              session?.qrurl
                ? <QRCodeSvg value={session.qrurl} size={190} color="#1a1a1a" backgroundColor="#ffffff" />
                : <Text size={13} color="#666">生成二维码中...</Text>
            }
          </View>
          <Text size={13} color={status === 'success' ? theme['c-primary-font'] : theme['c-font']} style={styles.qrStatus}>
            {QrStatusText[status] ?? ''}
          </Text>
          {
            expired
              ? <Btn onPress={() => { void startSession() }}>{'刷新二维码'}</Btn>
              : null
          }
          <Text size={12} color={theme['c-font-label']} style={styles.qrTip}>
            {'打开网易云音乐APP → 左上角扫一扫，扫描并确认登录'}
          </Text>
        </View>
      </View>
    </Modal>
  )
}

const Accounts = () => {
  const t = useI18n()
  const theme = useTheme()
  const { wy_profile } = useWyUserState()
  const [accounts, setAccounts] = useState(getSavedAccounts())

  // 订阅设置变化以刷新账号列表
  const currentCookie = useSettingValue('common.wy_cookie')
  useEffect(() => {
    setAccounts(getSavedAccounts())
  }, [currentCookie])

  if (!accounts.length) return null

  return (
    <View style={styles.accountsWrap}>
      <SubTitle title={t('setting_netease_accounts')}>{null}</SubTitle>
      {
        accounts.map((account) => {
          const isCurrent = wy_profile?.uid === account.uid
          return (
            <View key={account.uid ?? account.cookie} style={{ ...styles.accountItem, backgroundColor: theme['c-button-background'], borderRadius: BorderRadius.normal }}>
              {
                account.avatarUrl
                  ? <Image source={{ uri: account.avatarUrl }} style={{ ...styles.accountAvatar, borderRadius: 16 }} />
                  : <View style={{ ...styles.accountAvatar, borderRadius: 16, backgroundColor: theme['c-border-background'] }} />
              }
              <Text numberOfLines={1} style={styles.accountName}>{account.nickname ?? account.uid ?? 'account'}</Text>
              {
                isCurrent
                  ? (
                    <View style={{ ...styles.currentBadge, backgroundColor: theme['c-primary-background-active'], borderRadius: BorderRadius.normal }}>
                      <Text size={11} color={theme['c-primary-font']}>{t('setting_netease_account_current')}</Text>
                    </View>
                    )
                  : (
                      <Btn onPress={() => { void switchAccount(account) }}>{t('setting_netease_login_title')}</Btn>
                    )
              }
              {
                !isCurrent && (
                  <Btn onPress={() => { removeAccount(account.uid ?? ''); setAccounts(getSavedAccounts()) }}>
                    {t('setting_netease_account_remove')}
                  </Btn>
                )
              }
            </View>
          )
        })
      }
    </View>
  )
}

const AutoRefreshSection = () => {
  const theme = useTheme()
  const autoRefresh = useSettingValue('common.wy_auto_refresh')
  const cookieAt = useSettingValue('common.wy_cookie_at')
  const refreshCheckedAt = useSettingValue('common.wy_refresh_checked_at')
  const { wy_profile } = useWyUserState()
  const [busy, setBusy] = useState(false)

  const handleToggle = (value: boolean) => {
    updateSetting({ 'common.wy_auto_refresh': value })
  }
  const handleRefreshNow = async() => {
    setBusy(true)
    try {
      await refreshNow()
    } finally {
      setBusy(false)
    }
  }

  const lastText = cookieAt
    ? `上次登录/凭证更新：${new Date(cookieAt).toLocaleString()}`
    : '尚未记录登录时间'
  const lastCheckText = refreshCheckedAt
    ? `上次检查凭证：${new Date(refreshCheckedAt).toLocaleString()}`
    : ''

  return (
    <View>
      <CheckBoxItem
        check={autoRefresh}
        onChange={handleToggle}
        label={'定时检查登录状态（每 6 小时）'}
      />
      <Text size={12} color={theme['c-font-label']} style={styles.howto}>
        {'定时检查登录是否有效；若服务端下发新凭证会自动保存。网页/二维码登录 Cookie 可能无法通过刷新接口延长有效期，到期后仍需重新登录。'}
      </Text>
      <Text size={12} color={theme['c-font-label']} style={styles.howto}>{lastText}</Text>
      {lastCheckText ? <Text size={12} color={theme['c-font-label']} style={styles.howto}>{lastCheckText}</Text> : null}
      <Btn onPress={() => { void handleRefreshNow() }} disabled={!wy_profile || busy}>
        {busy ? '检查中...' : '刷新并检查凭证'}
      </Btn>
    </View>
  )
}

const ScrobbleToggle = () => {
  const t = useI18n()
  const theme = useTheme()
  const scrobble = useSettingValue('common.wy_scrobble')
  const handleUpdate = (value: boolean) => {
    updateSetting({ 'common.wy_scrobble': value })
  }
  return (
    <View>
      <CheckBoxItem check={scrobble} onChange={handleUpdate} label={t('setting_netease_scrobble_label')} />
      <Text size={12} color={theme['c-font-label']} style={styles.howto}>{t('setting_netease_scrobble_tip')}</Text>
    </View>
  )
}

export default memo(() => {
  const t = useI18n()

  return (
    <Section title={t('setting_netease')}>
      <SubTitle title={t('setting_netease_login_title')}>{null}</SubTitle>
      <LoginStatus />
      <Accounts />
      <AutoRefreshSection />
      <ScrobbleToggle />
    </Section>
  )
})

const styles = createStyle({
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 4,
    marginRight: 10,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    marginRight: 10,
  },
  nickname: {
    flex: 1,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  accountsWrap: {
    marginTop: 10,
  },
  accountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  accountAvatar: {
    width: 32,
    height: 32,
    marginRight: 10,
  },
  accountName: {
    flex: 1,
  },
  currentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 8,
  },
  howto: {
    marginTop: 6,
    lineHeight: 18,
  },
  webContainer: {
    flex: 1,
  },
  webHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderBottomWidth: BorderWidths.normal,
    marginTop: 20,
  },
  webView: {
    flex: 1,
  },
  webTip: {
    paddingHorizontal: 15,
    paddingVertical: 6,
  },
  webLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrContent: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 30,
    paddingHorizontal: 20,
  },
  qrBox: {
    width: 220,
    height: 220,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  qrStatus: {
    marginBottom: 12,
  },
  qrTip: {
    marginTop: 14,
    textAlign: 'center',
    lineHeight: 18,
  },
})
