/** One of the self-hosted icons in public/admin-icons, in the current text colour. */
export function AdminIcon({ name }: { name: string }) {
  const mask = `url("/admin-icons/${name}.svg") center / contain no-repeat`
  return <span className="cp-icon" aria-hidden="true" style={{ mask, WebkitMask: mask }} />
}
