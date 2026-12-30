import type { Access, Condition, FieldAccess, PayloadRequest, Where } from 'payload'

export type StaffRole = 'admin' | 'author'

type UserLike = {
  id?: string | number
  role?: unknown
}

export function getUserRole(user: unknown): StaffRole | null {
  const role = (user as UserLike | null | undefined)?.role
  return role === 'admin' || role === 'author' ? role : null
}

export function getUserId(user: unknown): string | number | null {
  const id = (user as UserLike | null | undefined)?.id
  if (typeof id === 'string' || typeof id === 'number') return id
  return null
}

export const isAdminUser = (user: unknown): boolean => getUserRole(user) === 'admin'
export const isStaffUser = (user: unknown): boolean => getUserRole(user) !== null

/** Public access (published-only constraints are applied by the owning collection). */
export const anyone: Access = () => true

/** Deny everyone (used for server-only collections/fields). */
export const noone: Access = () => false

export const adminOnly: Access = ({ req }) => isAdminUser(req.user)

export const adminFieldOnly: FieldAccess = ({ req }) => isAdminUser(req.user)

/** A user may edit their own profile fields; admins may edit any user's. */
export const selfOrAdminField: FieldAccess = ({ req, id }) => {
  if (isAdminUser(req.user)) return true
  const userId = getUserId(req.user)
  return userId !== null && id !== undefined && String(userId) === String(id)
}

/**
 * Field visibility condition for admin-only article controls. Hides the field
 * from authors in the admin UI (server access rules remain the real boundary).
 */
export const adminOnlyCondition: Condition = (_data, _siblingData, { user }) =>
  isAdminUser(user)

export const staffOnly: Access = ({ req }) => isStaffUser(req.user)

/** Admin, or the staff member operating on their own user record. */
export const adminOrSelf: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const id = getUserId(req.user)
  if (id === null) return false
  return { id: { equals: id } }
}

/**
 * Admin navigation visibility helper: hide admin-only collections/globals from
 * authors (`admin.hidden`). Never relied on for security — access control is
 * enforced by the `access` rules on every operation.
 */
export const hiddenFromAuthors = ({ user }: { user: unknown }): boolean =>
  !isAdminUser(user)

/**
 * Public read for redirects is restricted to the server-only resolver context
 * (docs/04 section 10.1): the resolver passes `context.redirectResolver` plus
 * the single `redirectFrom` path being looked up, and this function narrows
 * every query to exactly that `from` row. REST/GraphQL requests cannot set
 * Local API context, so the collection stays admin-only over HTTP.
 */
export const redirectsRead: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const context = (req.context ?? {}) as {
    redirectResolver?: unknown
    redirectFrom?: unknown
  }
  if (
    context.redirectResolver === true &&
    typeof context.redirectFrom === 'string' &&
    context.redirectFrom.length > 0
  ) {
    return { from: { equals: context.redirectFrom } }
  }
  return false
}

export const redirectsManage: Access = ({ req }) => isAdminUser(req.user)

/**
 * Users: admin all; staff self only; anonymous none.
 *
 * Server-side public author helpers set `publicAuthorLookup` in the Local API
 * context and narrow the query to staff ids. REST/GraphQL requests cannot set
 * that context, so `/api/users` stays denied for guests. Never use this to read
 * private account fields; `lib/authors.ts` projects public profile fields only.
 */
export const usersRead: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const id = getUserId(req.user)
  if (id !== null) return { id: { equals: id } } satisfies Where
  const context = (req.context ?? {}) as {
    publicAuthorLookup?: unknown
    publicAuthorIds?: unknown
  }
  if (context.publicAuthorLookup === true) {
    const staffRole: Where = { role: { in: ['admin', 'author'] } }
    const ids = Array.isArray(context.publicAuthorIds)
      ? context.publicAuthorIds.filter(
          (value): value is string | number =>
            typeof value === 'string' || typeof value === 'number',
        )
      : []
    if (ids.length > 0) {
      const byIds: Where = { and: [staffRole, { id: { in: ids } }] }
      return byIds
    }
    return staffRole
  }
  return false
}

export const usersUpdate: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const id = getUserId(req.user)
  if (id === null) return false
  return { id: { equals: id } }
}

/** Field-level guard: role may only be updated by an admin. */
export const roleFieldUpdate: FieldAccess = ({ req }) => isAdminUser(req.user)

/**
 * Articles read access (docs/05 section 2):
 * - admin: all documents (drafts and published);
 * - author: own documents only (own drafts and own published);
 * - anonymous/public: published only.
 * Never trust client parameters; these constraints apply to list, find and
 * bulk operations.
 */
export const articlesRead: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const role = getUserRole(req.user)
  const id = getUserId(req.user)
  if (role === 'author' && id !== null) {
    const ownOnly: Where = { author: { equals: id } }
    return ownOnly
  }
  // Public REST clients get the same published + not-future constraint as the
  // public routes. Admin has already returned true; authors only see their own.
  const publicPublished: Where = {
    and: [
      { _status: { equals: 'published' } },
      { publishedAt: { less_than_equal: new Date().toISOString() } },
    ],
  }
  return publicPublished
}

/**
 * Whether the admin lets authors publish their own articles (site settings).
 * Read fresh every time so turning it off applies at once, and closed when the
 * setting cannot be read.
 */
export async function authorsCanPublish(req: Pick<PayloadRequest, 'payload'>): Promise<boolean> {
  try {
    const settings = await req.payload.findGlobal({
      slug: 'site-settings',
      depth: 0,
      overrideAccess: true,
    })
    return (settings as { authorsCanPublish?: unknown }).authorsCanPublish === true
  } catch {
    return false
  }
}

/**
 * Articles update access. Admins may update anything; authors may only target
 * their own documents, and may only ask to publish when the admin allows it.
 * The beforeOperation publishing guard is the second layer.
 */
export const articlesUpdate: Access = async ({ req, data }) => {
  if (isAdminUser(req.user)) return true
  const role = getUserRole(req.user)
  const id = getUserId(req.user)
  if (role !== 'author' || id === null) return false
  if (
    data &&
    typeof data === 'object' &&
    (data as { _status?: unknown })._status === 'published' &&
    !(await authorsCanPublish(req))
  ) {
    return false
  }
  return { author: { equals: id } }
}
