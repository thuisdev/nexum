import { describe, expect, it } from 'vitest'

import { unreadCountAfterList } from './useNotifications'

const read = { readAt: '2026-01-01T00:00:00.000Z' }
const unread = { readAt: null }

describe('unreadCountAfterList', () => {
  it('trusts a short list', () => {
    expect(unreadCountAfterList(8, [unread, read])).toBe(1)
  })

  it('does not shrink the count when the page is full', () => {
    const page = Array.from({ length: 50 }, () => read)
    expect(unreadCountAfterList(8, page)).toBe(8)
  })

  it('raises the count when a full page shows more unread than the badge', () => {
    const page = Array.from({ length: 50 }, () => unread)
    expect(unreadCountAfterList(2, page)).toBe(50)
  })
})
