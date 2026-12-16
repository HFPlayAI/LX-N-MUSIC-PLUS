const SKIP_DEDUP_WINDOW = 150

const lastSkipTime = {
  next: 0,
  prev: 0,
}

export const allowSkipAction = (action: 'next' | 'prev') => {
  const now = Date.now()
  if (now - lastSkipTime[action] < SKIP_DEDUP_WINDOW) return false
  lastSkipTime[action] = now
  return true
}
