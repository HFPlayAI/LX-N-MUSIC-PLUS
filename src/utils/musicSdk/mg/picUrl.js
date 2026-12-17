const PIC_HOST = 'https://d.musicapp.migu.cn'

export const getCoverUrl = (url) => {
  if (!url) return null
  const value = String(url).trim()
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value.replace(/^http:/i, 'https:')
  if (value.startsWith('//')) return `https:${value}`
  return `${PIC_HOST}${value.startsWith('/') ? '' : '/'}${value}`
}
