'use client'

import { FieldDescription, FieldError, FieldLabel, useConfig, useField } from '@payloadcms/ui'
import type { ClientField } from 'payload'
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import { parseHashtagInput } from '@/features/tags/lib/input'
import { MAX_ARTICLE_TAGS } from '@/features/tags/lib/key'

type TagSummary = { id: string | number; title: string; slug?: string }

type HashtagsFieldProps = {
  field: ClientField
  path: string
  readOnly?: boolean
}

function relationIdOf(entry: unknown): string | number | null {
  if (typeof entry === 'string' || typeof entry === 'number') return entry
  if (entry && typeof entry === 'object') {
    const record = entry as Record<string, unknown>
    if (typeof record.id === 'string' || typeof record.id === 'number') return record.id
    if (typeof record.value === 'string' || typeof record.value === 'number') return record.value
  }
  return null
}

function summaryOf(entry: unknown): TagSummary | null {
  if (!entry || typeof entry !== 'object') return null
  const record = entry as Record<string, unknown>
  const id = relationIdOf(record)
  const title = typeof record.title === 'string' ? record.title : ''
  if (id === null || !title) return null
  return { id, title, slug: typeof record.slug === 'string' ? record.slug : undefined }
}

/**
 * Simple hashtag input for articles: existing tags become chips, and typing a
 * new hashtag creates the managed tag through the authenticated endpoint. No
 * relationship drawer or multi-field tag form is needed.
 */
export function HashtagsField({ field, path, readOnly }: HashtagsFieldProps) {
  const { config } = useConfig()
  const apiRoute = `${(config?.routes?.api || '/api').replace(/\/+$/, '')}`
  const inputId = useId()
  const suggestionsId = `${inputId}-suggestions`
  const { value, setValue, showError, errorMessage, disabled } = useField<
    Array<string | number | Record<string, unknown>> | null
  >({ path })
  const [known, setKnown] = useState<Record<string, TagSummary>>({})
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [suggestions, setSuggestions] = useState<TagSummary[]>([])
  const [suggesting, setSuggesting] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const requestedRef = useRef<Set<string>>(new Set())

  const ids = useMemo(() => {
    const list = Array.isArray(value) ? value : []
    const out: Array<string | number> = []
    for (const entry of list) {
      const id = relationIdOf(entry)
      if (id !== null) out.push(id)
    }
    return out
  }, [value])

  const selected = useMemo(
    () => ids.map((id) => known[String(id)]).filter((tag): tag is TagSummary => Boolean(tag)),
    [ids, known],
  )
  const selectedIds = useMemo(() => new Set(ids.map(String)), [ids])

  useEffect(() => {
    const inline: Record<string, TagSummary> = {}
    for (const entry of Array.isArray(value) ? value : []) {
      const summary = summaryOf(entry)
      if (summary) inline[String(summary.id)] = summary
    }
    if (Object.keys(inline).length > 0) {
      setKnown((previous) => {
        let changed = false
        const next = { ...previous }
        for (const [id, tag] of Object.entries(inline)) {
          if (!next[id]) {
            next[id] = tag
            changed = true
          }
        }
        return changed ? next : previous
      })
    }

    const missing = ids.filter((id) => {
      const key = String(id)
      return !known[key] && !requestedRef.current.has(key)
    })
    if (missing.length === 0) return
    for (const id of missing) requestedRef.current.add(String(id))

    // Not cancelled on re-run: results are keyed by id, and `requestedRef` would
    // stop a second request, leaving saved tags invisible.
    const allowRetry = () => {
      for (const id of missing) requestedRef.current.delete(String(id))
    }
    void fetch(`${apiRoute}/hashtags?ids=${missing.map(encodeURIComponent).join(',')}`, {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) {
          allowRetry()
          return null
        }
        return (await response.json()) as { tags?: TagSummary[] }
      })
      .then((data) => {
        if (!data?.tags?.length) return
        setKnown((previous) => {
          const next = { ...previous }
          for (const tag of data.tags ?? []) {
            if (tag && (typeof tag.id === 'string' || typeof tag.id === 'number') && tag.title) {
              next[String(tag.id)] = tag
            }
          }
          return next
        })
      })
      .catch(() => {
        // The chips resolve again on the next change/save; save validation still checks ids.
        allowRetry()
      })
    // `known` is intentionally read as a snapshot; ids/value drive refetching.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, ids, apiRoute])

  useEffect(() => {
    const title = query.trim()
    if (!title) {
      setSuggestions([])
      setSuggesting(false)
      return
    }
    setSuggesting(true)
    setSuggestions([])
    let active = true
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void fetch(`${apiRoute}/hashtags?q=${encodeURIComponent(title)}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
        .then(async (response) => {
          if (!response.ok) return null
          return (await response.json()) as { tags?: TagSummary[] }
        })
        .then((data) => {
          if (!active) return
          const next = (data?.tags ?? []).filter(
            (tag): tag is TagSummary =>
              Boolean(tag) &&
              typeof tag.title === 'string' &&
              tag.title.length > 0 &&
              (typeof tag.id === 'string' || typeof tag.id === 'number'),
          )
          setSuggestions(next)
        })
        .catch(() => {
          if (active) setSuggestions([])
        })
        .finally(() => {
          if (active) setSuggesting(false)
        })
    }, 180)

    return () => {
      active = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [apiRoute, query])

  const addTags = useCallback(
    async (raw: string, clearInput: boolean) => {
      const titles = parseHashtagInput(raw)
      if (titles.length === 0) {
        if (clearInput) setQuery('')
        return
      }
      const remaining = MAX_ARTICLE_TAGS - ids.length
      if (remaining <= 0) {
        setError(`يمكن إضافة ${MAX_ARTICLE_TAGS} وسوم كحد أقصى للمقال الواحد.`)
        return
      }
      const limited = titles.slice(0, remaining)
      if (titles.length > remaining) {
        setError(`أُضيفت حتى الحد الأقصى (${MAX_ARTICLE_TAGS} وسوم).`)
      } else {
        setError('')
      }
      setBusy(true)
      try {
        const response = await fetch(`${apiRoute}/hashtags`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ values: limited }),
        })
        const data = (await response.json().catch(() => null)) as {
          tags?: TagSummary[]
          errors?: string[]
          error?: string
        } | null
        if (!response.ok && !data?.tags?.length) {
          throw new Error(data?.error || data?.errors?.join(' ') || 'تعذّر إضافة الوسوم.')
        }
        const tags = (data?.tags ?? []).filter(
          (tag): tag is TagSummary =>
            Boolean(tag) && typeof tag.title === 'string' && tag.title.length > 0 &&
            (typeof tag.id === 'string' || typeof tag.id === 'number'),
        )
        if (tags.length > 0) {
          setKnown((previous) => {
            const next = { ...previous }
            for (const tag of tags) {
              next[String(tag.id)] = tag
              requestedRef.current.add(String(tag.id))
            }
            return next
          })
          const existing = new Set(ids.map(String))
          const newIds = tags.map((tag) => tag.id).filter((id) => !existing.has(String(id)))
          if (newIds.length > 0) setValue([...ids, ...newIds])
        }
        if (data?.errors?.length) setError(data.errors.join(' '))
        if (clearInput) {
          setQuery('')
          setSuggestionsOpen(false)
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'تعذّر إضافة الوسوم.')
      } finally {
        setBusy(false)
      }
    },
    [apiRoute, ids, setValue],
  )

  const addExistingTag = useCallback(
    (tag: TagSummary) => {
      if (selectedIds.has(String(tag.id))) return
      if (ids.length >= MAX_ARTICLE_TAGS) {
        setError(`يمكن إضافة ${MAX_ARTICLE_TAGS} وسوم كحد أقصى للمقال الواحد.`)
        return
      }
      setKnown((previous) => ({ ...previous, [String(tag.id)]: tag }))
      requestedRef.current.add(String(tag.id))
      setValue([...ids, tag.id])
      setError('')
      setQuery('')
      setSuggestionsOpen(false)
    },
    [ids, selectedIds, setValue],
  )

  const removeTag = useCallback(
    (id: string | number) => {
      setValue(ids.filter((current) => String(current) !== String(id)))
    },
    [ids, setValue],
  )

  const isDisabled = Boolean(disabled || readOnly || busy)
  const fieldConfig = field as unknown as {
    label?: string
    required?: boolean
    admin?: { description?: string }
  }
  const description = fieldConfig.admin?.description
  const visibleError = error || (showError ? errorMessage || '' : '')

  return (
    <div className={`field-type hashtags-field${visibleError ? ' error' : ''}`} id={`field-${path}`}>
      <FieldLabel
        htmlFor={inputId}
        label={fieldConfig.label as never}
        path={path}
        required={Boolean(fieldConfig.required)}
      />
      <div className="hashtags-field__chips" aria-live="polite">
        {selected.length === 0 ? (
          <span className="hashtags-field__empty">
            {ids.length === 0 ? 'لم تُضف وسوم بعد.' : 'جارٍ تحميل الوسوم…'}
          </span>
        ) : (
          selected.map((tag) => (
            <span key={String(tag.id)} className="hashtags-field__chip" dir="auto">
              <span dir="auto" title={`#${tag.title}`}>
                #{tag.title}
              </span>
              {!readOnly ? (
                <button
                  type="button"
                  className="hashtags-field__remove"
                  onClick={() => removeTag(tag.id)}
                  aria-label={`إزالة الوسم ${tag.title}`}
                  disabled={isDisabled}
                >
                  ×
                </button>
              ) : null}
            </span>
          ))
        )}
      </div>
      {!readOnly ? (
        <div className="hashtags-field__composer">
          <div className="hashtags-field__row">
            <input
              id={inputId}
              type="text"
              dir="auto"
              value={query}
              placeholder="مثال: اقتصاد"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={Boolean(suggestionsOpen && query.trim())}
              aria-controls={suggestionsId}
              onChange={(event) => {
                const next = event.target.value
                setSuggestionsOpen(true)
                if (/[,،;؛\n\r]/u.test(next)) {
                  setError('')
                  const parts = next.split(/[,،;؛\n\r]+/u)
                  const tail = parts.pop() ?? ''
                  const head = parts.join('\n').trim()
                  setQuery(tail)
                  if (head) void addTags(head, false)
                } else {
                  setError('')
                  setQuery(next)
                }
              }}
              onFocus={() => setSuggestionsOpen(Boolean(query.trim()))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void addTags(query, true)
                }
              }}
              onBlur={() => setSuggestionsOpen(false)}
              disabled={isDisabled}
              autoComplete="off"
            />
            <button
              type="button"
              className="hashtags-field__add"
              onClick={() => void addTags(query, true)}
              disabled={isDisabled || !query.trim()}
            >
              {busy ? 'جارٍ الإضافة…' : 'إضافة'}
            </button>
          </div>
          {suggestionsOpen && query.trim() ? (
            <div
              id={suggestionsId}
              className="hashtags-field__suggestions"
              role="listbox"
              aria-label="الوسوم الموجودة"
            >
              {suggesting ? (
                <p className="hashtags-field__suggestions-empty">جارٍ البحث في الوسوم…</p>
              ) : suggestions.length > 0 ? (
                <>
                  <p className="hashtags-field__suggestions-title">اختر وسمًا موجودًا</p>
                  {suggestions.map((tag) => {
                    const added = selectedIds.has(String(tag.id))
                    return (
                      <button
                        key={String(tag.id)}
                        type="button"
                        role="option"
                        aria-selected={added}
                        className={`hashtags-field__suggestion${added ? ' is-added' : ''}`}
                        disabled={added || isDisabled}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => addExistingTag(tag)}
                      >
                        <span className="hashtags-field__suggestion-title" dir="auto">
                          #{tag.title}
                        </span>
                        <span className="hashtags-field__suggestion-state">
                          {added ? 'مضاف' : 'موجود'}
                        </span>
                      </button>
                    )
                  })}
                </>
              ) : (
                <p className="hashtags-field__suggestions-empty">
                  لا يوجد وسم مطابق — اضغط Enter أو «إضافة» لإنشاء وسم جديد.
                </p>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="hashtags-field__meta">
        <span dir="ltr">
          {ids.length} / {MAX_ARTICLE_TAGS}
        </span>
      </div>
      {visibleError ? (
        <FieldError message={visibleError} path={path} showError />
      ) : null}
      <FieldDescription description={description} path={path} />
    </div>
  )
}
