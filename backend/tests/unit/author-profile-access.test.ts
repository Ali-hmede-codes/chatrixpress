import { describe, expect, it } from 'vitest'

import {
  roleFieldUpdate,
  selfOrAdminField,
  usersRead,
  usersUpdate,
} from '../../src/access'

const reqFor = (user: unknown) => ({ req: { user } })

describe('author self-profile permissions', () => {
  it('lets a user edit profile fields only on their own record', () => {
    const author = { id: 2, role: 'author' }
    expect(selfOrAdminField({ ...reqFor(author), id: 2 } as never)).toBe(true)
    expect(selfOrAdminField({ ...reqFor(author), id: '2' } as never)).toBe(true)
    expect(selfOrAdminField({ ...reqFor(author), id: 1 } as never)).toBe(false)
    expect(selfOrAdminField({ ...reqFor(author) } as never)).toBe(false)
    expect(selfOrAdminField({ ...reqFor(null), id: 2 } as never)).toBe(false)
  })

  it('keeps role changes admin-only and limits user updates/reads to self for authors', () => {
    const author = { id: 2, role: 'author' }
    expect(roleFieldUpdate(reqFor(author) as never)).toBe(false)
    expect(roleFieldUpdate(reqFor({ id: 1, role: 'admin' }) as never)).toBe(true)
    expect(usersUpdate(reqFor(author) as never)).toEqual({ id: { equals: 2 } })
    expect(usersRead(reqFor(author) as never)).toEqual({ id: { equals: 2 } })
    expect(selfOrAdminField({ ...reqFor({ id: 1, role: 'admin' }), id: 99 } as never)).toBe(true)
  })
})
