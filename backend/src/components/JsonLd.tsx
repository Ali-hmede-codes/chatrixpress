import { serializeJsonLd, type JsonLdGraph } from '@/lib/seo/schema'

/**
 * Renders exactly one `<script type="application/ld+json">` with the escaped
 * `@graph` produced by lib/seo/schema.ts. `dangerouslySetInnerHTML` is used
 * only here with the escaped serializer (docs/07 section 5).
 */
export function JsonLd({ graph }: { graph: JsonLdGraph }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }}
    />
  )
}
