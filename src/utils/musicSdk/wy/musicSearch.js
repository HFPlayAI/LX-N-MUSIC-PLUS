// import { httpFetch } from '../../request'
// import { weapi } from './utils/crypto'
import { sizeFormate, formatPlayTime } from '../../index'
// import musicDetailApi from './musicDetail'
import { eapiRequest } from './utils/index'
import { appSetting } from './appSetting'

const requestSearch = (url, data, cookie) => eapiRequest(url, data, cookie).promise.then(({ body }) => body)

export default {
  limit: 30,
  total: 0,
  page: 0,
  allPage: 1,
  musicSearch(str, page, limit) {
    const cookie = appSetting['common.wy_cookie'] || ''
    return requestSearch('/api/search/song/list/page', {
      keyword: str,
      needCorrect: '1',
      channel: 'typing',
      offset: limit * (page - 1),
      scene: 'normal',
      total: page == 1,
      limit,
    }, cookie).catch(() => null).then(result => {
      if (result?.code === 200 && Array.isArray(result.data?.resources)) return result
      return requestSearch('/api/cloudsearch/pc', {
        s: str,
        type: 1,
        limit,
        total: page == 1,
        offset: limit * (page - 1),
      }, cookie)
    })
  },
  getSinger(singers) {
    let arr = []
    singers.forEach(singer => {
      arr.push(singer.name)
    })
    return arr.join('、')
  },
  handleResult(rawList) {
    // console.log(rawList)
    if (!rawList) return []
    return rawList.filter(Boolean).map(rawItem => {
      const item = rawItem.baseInfo?.simpleSongData || rawItem
      const album = item.al || {}
      const privilege = item.privilege || {}
      const types = []
      const _types = {}
      let size

      if (privilege.maxBrLevel == 'hires') {
        size = item.hr ? sizeFormate(item.hr.size) : null
        types.push({ type: 'flac24bit', size })
        _types.flac24bit = {
          size,
        }
      }
      switch (privilege.maxbr) {
        case 999000:
          size = item.sq ? sizeFormate(item.sq.size) : null
          types.push({ type: 'flac', size })
          _types.flac = {
            size,
          }
        case 320000:
          size = item.h ? sizeFormate(item.h.size) : null
          types.push({ type: '320k', size })
          _types['320k'] = {
            size,
          }
        case 192000:
        case 128000:
          size = item.l ? sizeFormate(item.l.size) : null
          types.push({ type: '128k', size })
          _types['128k'] = {
            size,
          }
      }

      types.reverse()

      return {
        singer: this.getSinger(item.ar),
        name: item.name,
        albumName: album.name,
        albumId: album.id,
        source: 'wy',
        interval: formatPlayTime((item.dt ?? 0) / 1000),
        songmid: item.id,
        img: album.picUrl,
        lrc: null,
        types,
        _types,
        typeUrl: {},
      }
    })
  },
  search(str, page = 1, limit, retryNum = 0) {
    if (++retryNum > 3) return Promise.reject(new Error('try max num'))
    if (limit == null) limit = this.limit
    return this.musicSearch(str, page, limit).then(result => {
      // console.log(result)
      if (!result || result.code !== 200) return this.search(str, page, limit, retryNum)
      const isNewResult = Array.isArray(result.data?.resources)
      const data = isNewResult ? result.data : result.result
      const rawList = isNewResult ? data.resources : data?.songs
      if (!Array.isArray(rawList)) return this.search(str, page, limit, retryNum)
      const list = this.handleResult(rawList)
      // console.log(list)

      this.total = (isNewResult ? data.totalCount : data.songCount) || 0
      this.page = page
      this.allPage = Math.ceil(this.total / this.limit)

      return {
        list,
        allPage: this.allPage,
        limit: this.limit,
        total: this.total,
        source: 'wy',
      }
      // return result.data
    })
  },
}
