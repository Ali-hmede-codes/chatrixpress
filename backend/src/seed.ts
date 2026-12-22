/**
 * Development/test seed (docs/04 section 10, docs/14 section 2, docs/15 P1-08).
 *
 * - Refuses to run when NODE_ENV=production.
 * - Idempotent: re-running reuses existing rows (matched by email/slug/title/from)
 *   and updates them in place instead of duplicating content.
 * - Uses the Local API without `user`, so it is a trusted system operation
 *   (hooks still run: author snapshots, search sync, tag keys, nested breadcrumbs).
 *
 * Run: npm run seed   (tsx --env-file=.env src/seed.ts)
 */

import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'

import { slugifyArabic } from './lib/arabic'
import config from './payload.config'

if (process.env.NODE_ENV === 'production') {
  console.error('[seed] Refusing to run with NODE_ENV=production. Seed data is for dev/test only.')
  process.exit(1)
}

if (!process.env.DATABASE_URI) {
  try {
    process.loadEnvFile('.env')
  } catch {
    // .env is optional when variables are already exported by the shell.
  }
}

type AnyRecord = Record<string, any>

const DEV_PASSWORD = process.env.SEED_PASSWORD || 'ChatrixPress#2026'
const HOUR = 60 * 60 * 1000

function isoHoursFromNow(hours: number, base: Date): string {
  return new Date(base.getTime() + hours * HOUR).toISOString()
}

/* ------------------------------ Lexical helpers ------------------------------ */

type Paragraph = string

function textNode(text: string): AnyRecord {
  return { type: 'text', detail: 0, format: 0, mode: 'normal', style: '', text, version: 1 }
}

function paragraph(text: string): AnyRecord {
  return {
    type: 'paragraph',
    format: '',
    indent: 0,
    version: 1,
    direction: 'rtl',
    textFormat: 0,
    textStyle: '',
    children: [textNode(text)],
  }
}

function heading(text: string, tag: 'h2' | 'h3' = 'h2'): AnyRecord {
  return {
    type: 'heading',
    tag,
    format: '',
    indent: 0,
    version: 1,
    direction: 'rtl',
    children: [textNode(text)],
  }
}

function quote(text: string): AnyRecord {
  return {
    type: 'quote',
    format: '',
    indent: 0,
    version: 1,
    direction: 'rtl',
    children: [textNode(text)],
  }
}

function bulletList(items: string[]): AnyRecord {
  return {
    type: 'list',
    listType: 'bullet',
    tag: 'ul',
    format: '',
    indent: 0,
    version: 1,
    direction: 'rtl',
    start: 1,
    children: items.map((item, index) => ({
      type: 'listitem',
      value: index + 1,
      format: '',
      indent: 0,
      version: 1,
      direction: 'rtl',
      children: [textNode(item)],
    })),
  }
}

function lexicalDoc(body: Paragraph[], options: { subheadings?: string[] } = {}): AnyRecord {
  const subs = options.subheadings ?? []
  const children: AnyRecord[] = []
  body.forEach((text, index) => {
    if (subs[index] && index > 0) children.push(heading(subs[index]))
    children.push(paragraph(text))
  })
  if (subs[0]) children.unshift(heading(subs[0]))
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'rtl',
      children,
    },
  }
}

function richArticleContent(topic: string): AnyRecord {
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'rtl',
      children: [
        paragraph(
          `يشكّل ملف ${topic} واحدًا من أبرز الملفات التي تتابعها غرفة الأخبار هذا الأسبوع، وسط تطورات متسارعة تعيد ترتيب أولويات صناع القرار وتفتح نقاشًا واسعًا بين المهتمين.`,
        ),
        heading('أبرز ما نعرفه حتى الآن'),
        paragraph(
          `تشير المعطيات المتاحة إلى أن الملف ${topic} يمر بمرحلة انتقالية حاسمة، إذ تتقاطع فيه اعتبارات اقتصادية واجتماعية تتطلب مقاربة متوازنة تراعي مصالح جميع الأطراف.`,
        ),
        bulletList([
          'تسريع وتيرة الإجراءات التنفيذية خلال الأسابيع المقبلة.',
          'فتح قنوات تواصل مباشرة مع الفاعلين في القطاع.',
          'إخضاع النتائج للمتابعة والتقييم بشكل دوري وشفاف.',
        ]),
        quote('المؤشرات الأولية إيجابية، لكن الحكم النهائي يبقى رهنًا بتنفيذ الخطوات المعلنة على أرض الواقع.'),
        heading('ماذا بعد؟', 'h3'),
        paragraph(
          'من المنتظر أن تصدر تفاصيل إضافية خلال الأيام القادمة، فيما أكدت مصادر متابعة أن العمل جارٍ على وضع جدول زمني واضح للمراحل المقبلة، مع إتاحة المجال للأسئلة والاستفسارات.',
        ),
        paragraph(
          'ويبقى السؤال الأهم حول مدى قدرة الخطط المعلنة على تحقيق أثر ملموس وسريع، وهو ما ستكشفه التقارير الدورية المقبلة التي ستتابعها غرفة الأخبار أولًا بأول.',
        ),
      ],
    },
  }
}

/* ------------------------------ Image generation ------------------------------ */

async function makeCoverJpeg(index: number, base: Date): Promise<Buffer> {
  const palettes: Array<[string, string]> = [
    ['#1F4E5F', '#2E6F82'],
    ['#7A1F1F', '#B42318'],
    ['#1E3A5F', '#2F5D8A'],
    ['#3A2E5F', '#5B4B8A'],
    ['#1F5F45', '#2E8263'],
    ['#5F4A1F', '#8A6E2F'],
    ['#5F1F4A', '#8A2F6E'],
    ['#2F4F5F', '#4A7385'],
  ]
  const [from, to] = palettes[index % palettes.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${from}"/>
        <stop offset="100%" stop-color="${to}"/>
      </linearGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#g)"/>
    <circle cx="980" cy="140" r="190" fill="#ffffff" fill-opacity="0.08"/>
    <circle cx="180" cy="540" r="150" fill="#ffffff" fill-opacity="0.06"/>
    <rect x="0" y="470" width="1200" height="160" fill="#000000" fill-opacity="0.18"/>
  </svg>`
  return sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer()
}

/* ---------------------------------- Helpers ---------------------------------- */

async function upsertBySlug(
  payload: Payload,
  collection: 'categories' | 'pages' | 'articles' | 'tags',
  slug: string,
  data: AnyRecord,
  extra: { draft?: boolean } = {},
): Promise<AnyRecord> {
  const found = await payload.find({
    collection,
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  const existing = found.docs[0] as AnyRecord | undefined
  if (existing) {
    const updated = await payload.update({
      collection,
      id: existing.id,
      data: { ...data, slug },
      overrideAccess: true,
      depth: 0,
      ...(extra.draft ? { draft: true } : {}),
    } as never)
    return updated as unknown as AnyRecord
  }
  const created = await payload.create({
    collection,
    data: { ...data, slug },
    overrideAccess: true,
    depth: 0,
    ...(extra.draft ? { draft: true } : {}),
  } as never)
  return created as unknown as AnyRecord
}

async function findOne(
  payload: Payload,
  collection: 'users' | 'media' | 'categories' | 'tags' | 'articles' | 'pages' | 'forms' | 'redirects',
  where: AnyRecord,
): Promise<AnyRecord | null> {
  const found = await payload.find({
    collection,
    where,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  return (found.docs[0] as AnyRecord | undefined) ?? null
}

/* ----------------------------------- Seed ----------------------------------- */

const run = async (): Promise<void> => {
  const payload = await getPayload({ config })
  const now = new Date()
  payload.logger.info('[seed] starting dev seed')

  /* ------------------------------- 1. Users ------------------------------- */
  const ensureUser = async (
    name: string,
    email: string,
    role: 'admin' | 'author',
    profile?: { jobTitle?: string; bio?: string },
  ) => {
    const existing = await findOne(payload, 'users', { email: { equals: email } })
    if (existing) {
      // `role` has field-level admin-only update access and the role guard
      // strips it when no admin user is attached to the Local API call, so only
      // send it when it actually changes and act as the existing admin.
      const patch: AnyRecord = { name, ...(profile ?? {}) }
      if (existing.role !== role) {
        patch.role = role
      }
      return await payload.update({
        collection: 'users',
        id: existing.id,
        data: patch,
        user: existing.role === 'admin' ? existing : undefined,
        overrideAccess: true,
        depth: 0,
      })
    }
    return await payload.create({
      collection: 'users',
      data: { name, email, password: DEV_PASSWORD, role, ...(profile ?? {}) },
      overrideAccess: true,
      depth: 0,
    })
  }

  const admin = (await ensureUser('مدير التحرير', 'admin@chatrixpress.local', 'admin', {
    jobTitle: 'رئيس التحرير',
    bio: 'يشرف على تحرير الموقع ويختار الأخبار الرئيسية ويضبط أولويات النشر.',
  })) as AnyRecord
  const authorA = (await ensureUser('سارة الحربي', 'author.a@chatrixpress.local', 'author', {
    jobTitle: 'مراسلة سياسية',
    bio: 'صحافية متخصصة في الشأن السياسي المحلي والإقليمي، وتغطي ملفات البرلمان والحكومة.',
  })) as AnyRecord
  const authorB = (await ensureUser('خالد العتيبي', 'author.b@chatrixpress.local', 'author', {
    jobTitle: 'محرر اقتصادي',
    bio: 'يكتب عن الاقتصاد والأسواق والطاقة، ويتابع أثر السياسات النقدية على المنطقة.',
  })) as AnyRecord
  payload.logger.info('[seed] users ready (admin + 2 authors)')

  /* ------------------------------- 2. Media ------------------------------- */
  const mediaIds: Array<string | number> = []
  for (let i = 1; i <= 8; i += 1) {
    const filename = `seed-cover-${i}.jpg`
    const existing = await findOne(payload, 'media', { filename: { equals: filename } })
    if (existing) {
      mediaIds.push(existing.id)
      continue
    }
    const buffer = await makeCoverJpeg(i, now)
    const created = (await payload.create({
      collection: 'media',
      data: {
        alt: `صورة توضيحية ${i} لمقالات الموقع الإخباري`,
        caption: `صورة توضيحية رقم ${i}`,
        credit: 'ChatrixPress',
      },
      file: { data: buffer, mimetype: 'image/jpeg', name: filename, size: buffer.length },
      overrideAccess: true,
      depth: 0,
    })) as AnyRecord
    mediaIds.push(created.id)
  }
  payload.logger.info(`[seed] media ready (${mediaIds.length})`)

  /* ----------------------------- 3. Categories ----------------------------- */
  const ensureCategory = async (
    title: string,
    description: string,
    parentId?: string | number,
  ): Promise<AnyRecord> => {
    const slug = slugifyArabic(title)
    const data: AnyRecord = { title, slug, description }
    if (parentId !== undefined) data.parent = parentId
    return await upsertBySlug(payload, 'categories', slug, data)
  }

  const catAkhbar = await ensureCategory('أخبار', 'آخر الأخبار المحلية والإقليمية والدولية على مدار الساعة.')
  const catSiyasa = await ensureCategory('سياسة', 'تغطيات وتحليلات للشأن السياسي وقرارات صناع القرار.', catAkhbar.id)
  const catIqtisad = await ensureCategory('اقتصاد', 'أخبار الأسواق والاقتصاد الكلي والقطاعات الإنتاجية.')
  const catRiyada = await ensureCategory('رياضة', 'نتائج المباريات والبطولات وتحليلات الأداء الرياضي.')
  const catThaqafa = await ensureCategory('ثقافة', 'فنون وآداب وإصدارات جديدة ونقاشات فكرية.')
  const catTech = await ensureCategory('تكنولوجيا', 'تقنية وابتكار ورقمنة وتأثيرها في الحياة اليومية.')
  payload.logger.info('[seed] categories ready (nested: أخبار > سياسة)')

  /* -------------------------------- 4. Tags -------------------------------- */
  const ensureTag = async (
    title: string,
    description: string | undefined,
    aliases: string[],
  ): Promise<AnyRecord> => {
    const slug = slugifyArabic(title)
    const data: AnyRecord = { title, slug, aliases }
    if (description) data.description = description
    return await upsertBySlug(payload, 'tags', slug, data)
  }

  const tagEconomy = await ensureTag(
    'الاقتصاد',
    'كل ما يتعلق بالاقتصاد الوطني والأسواق والاستثمار والتضخم والسياسات المالية.',
    ['اقتصاد', 'الاقتصاد الوطني', 'اقتصاد كلي'],
  )
  const tagEnergy = await ensureTag(
    'الطاقة',
    'أخبار الطاقة المتجددة والنفط والغاز وأسعارها وتحولات قطاع الكهرباء.',
    ['طاقة', 'الطاقة المتجددة'],
  )
  const tagSport = await ensureTag('الرياضة', undefined, ['رياضة', 'مباريات'])
  const tagTech = await ensureTag(
    'التكنولوجيا',
    'تغطيات التقنية والذكاء الاصطناعي والتحول الرقمي وأمن المعلومات.',
    ['تقنية', 'تكنولوجيا', 'ذكاء اصطناعي'],
  )
  const tagHealth = await ensureTag('الصحة', 'أخبار الصحة العامة والطب والوقاية والتغذية.', ['صحة'])
  await ensureTag('الثقافة', undefined, ['ثقافة', 'فنون'])
  payload.logger.info('[seed] tags ready (indexable, thin, unused fixtures)')

  /* ------------------------------ 5. Articles ------------------------------ */
  type ArticleFixture = {
    key: string
    title: string
    excerpt: string
    category: AnyRecord
    tags: AnyRecord[]
    type: 'news' | 'analysis' | 'opinion' | 'interview'
    author: AnyRecord
    hoursAgo: number
    cover: number
    featured?: boolean
    breaking?: boolean
    trending?: boolean
    trendingHours?: number
  }

  const published: ArticleFixture[] = [
    {
      key: 'main',
      title: 'الحكومة تعلن حزمة إصلاحات اقتصادية وتوسّع الإنفاق الاستثماري',
      excerpt:
        'أعلنت الحكومة اليوم عن حزمة إصلاحات اقتصادية شاملة تتضمن توسيع الإنفاق الاستثماري ودعم القطاعات الإنتاجية، في خطوة تهدف إلى تحفيز النمو وتوفير فرص عمل جديدة خلال العام المقبل.',
      category: catSiyasa,
      tags: [tagEconomy],
      type: 'news',
      author: admin,
      hoursAgo: 1,
      cover: 1,
      featured: true,
      breaking: true,
    },
    {
      key: 'breaking-2',
      title: 'افتتاح القمة الإقليمية للطاقة بمشاركة وفود من عشرين دولة',
      excerpt:
        'انطلقت صباح اليوم أعمال القمة الإقليمية للطاقة بمشاركة وفود رسمية وخبراء من عشرين دولة، لمناقشة سبل تعزيز الاستثمار في مصادر الطاقة المتجددة وتنسيق السياسات المشتركة.',
      category: catAkhbar,
      tags: [tagEnergy, tagEconomy],
      type: 'news',
      author: authorA,
      hoursAgo: 2,
      cover: 2,
      breaking: true,
      trending: true,
      trendingHours: 36,
    },
    {
      key: 'analysis-1',
      title: 'تحليل: كيف تعيد السياسات النقدية تشكيل خريطة الاستثمار؟',
      excerpt:
        'تتجه الأنظار إلى قرارات السياسة النقدية المقبلة التي ستحدد تكلفة التمويل وتوجهات المستثمرين، في وقت تبحث فيه الأسواق عن إشارات واضحة حول مسار الفائدة خلال الأشهر القادمة.',
      category: catIqtisad,
      tags: [tagEconomy, tagEnergy],
      type: 'analysis',
      author: authorA,
      hoursAgo: 4,
      cover: 3,
      trending: true,
    },
    {
      key: 'opinion-1',
      title: 'رأي: الإعلام المحلي بين مسؤولية الخبر وسرعة الانتشار',
      excerpt:
        'في زمن تتنافس فيه المنصات على اللحظة الأولى، يبقى السؤال عن كيف يمكن للإعلام المحلي أن يحافظ على دقة الخبر وموثوقيته من دون أن يخسر جمهوره أو يتأخر عن الحدث.',
      category: catSiyasa,
      tags: [tagTech],
      type: 'opinion',
      author: authorB,
      hoursAgo: 6,
      cover: 4,
    },
    {
      key: 'interview-1',
      title: 'مقابلة: مخرج شاب يتحدث عن تجربته في توثيق الذاكرة المحلية',
      excerpt:
        'يرى المخرج الشاب أن السينما الوثائقية قادرة على حفظ الذاكرة المحلية من الاندثار، مشيرًا إلى أن أعماله المقبلة ستتناول حكايات مدن صغيرة وثقتها الكاميرا على مدى عقود.',
      category: catThaqafa,
      tags: [tagHealth],
      type: 'interview',
      author: authorB,
      hoursAgo: 8,
      cover: 5,
    },
    {
      key: 'sport-1',
      title: 'فريق الهلال يتأهل إلى نهائي كأس المنطقة بعد فوز مثير',
      excerpt:
        'حقق فريق الهلال تأهلًا مستحقًا إلى نهائي كأس المنطقة بعد فوز مثير في الوقت الإضافي، في مباراة شهدت أداءً هجوميًا مميزًا وحماسًا جماهيريًا كبيرًا في المدرجات.',
      category: catRiyada,
      tags: [tagSport],
      type: 'news',
      author: authorA,
      hoursAgo: 10,
      cover: 6,
    },
    {
      key: 'economy-1',
      title: 'ارتفاع مؤشرات البورصة مع تحسن توقعات أرباح الشركات الكبرى',
      excerpt:
        'سجلت مؤشرات البورصة ارتفاعًا ملحوظًا في ختام التعاملات مدفوعة بتحسن توقعات أرباح الشركات الكبرى وزيادة الإقبال على أسهم القطاع الصناعي والمالي.',
      category: catIqtisad,
      tags: [tagEconomy],
      type: 'news',
      author: authorB,
      hoursAgo: 12,
      cover: 7,
    },
    {
      key: 'tech-1',
      title: 'شركات التقنية تتسابق على إطلاق نماذج ذكاء اصطناعي أكثر كفاءة',
      excerpt:
        'تشهد الساحة التقنية منافسة متسارعة بين كبرى الشركات على تطوير نماذج ذكاء اصطناعي أكثر كفاءة وأقل استهلاكًا للطاقة، مع تركيز متزايد على التطبيقات العملية في التعليم والصحة.',
      category: catTech,
      tags: [tagTech],
      type: 'news',
      author: authorA,
      hoursAgo: 15,
      cover: 8,
    },
    {
      key: 'politics-2',
      title: 'جلسة برلمانية تناقش مشروع قانون تنظيم الإعلام الرقمي',
      excerpt:
        'ناقش البرلمان في جلسته اليوم مشروع قانون جديد لتنظيم الإعلام الرقمي، وسط مطالبات بتوسيع النقاش المجتمعي وضمان توازن الحرية والمسؤولية في الفضاء الإلكتروني.',
      category: catSiyasa,
      tags: [tagHealth],
      type: 'news',
      author: authorB,
      hoursAgo: 18,
      cover: 1,
    },
    {
      key: 'sport-2',
      title: 'منتخب الشباب يستعد للاستحقاقات القارية بمعسكر تدريبي مكثف',
      excerpt:
        'يواصل منتخب الشباب استعداداته المكثفة للاستحقاقات القارية المقبلة عبر معسكر تدريبي يتضمن مباريات ودية مع فرق محلية، في إطار خطة الجهاز الفني لرفع الجاهزية البدنية والتكتيكية.',
      category: catRiyada,
      tags: [tagSport],
      type: 'news',
      author: authorA,
      hoursAgo: 21,
      cover: 2,
    },
    {
      key: 'economy-2',
      title: 'مشاريع الطاقة الشمسية تدخل مرحلة التشغيل التجريبي',
      excerpt:
        'دخلت عدد من مشاريع الطاقة الشمسية الكبرى مرحلة التشغيل التجريبي، في خطوة من شأنها تعزيز حصة الطاقة المتجددة في مزيج الكهرباء وتقليص الاعتماد على الوقود التقليدي.',
      category: catIqtisad,
      tags: [tagEconomy],
      type: 'news',
      author: authorB,
      hoursAgo: 26,
      cover: 3,
    },
    {
      key: 'breaking-old',
      title: 'أمطار غزيرة تشهدها مناطق واسعة وتنبيهات للجهات المختصة',
      excerpt:
        'شهدت مناطق واسعة هطول أمطار غزيرة دفعت الجهات المختصة إلى إصدار تنبيهات وتحذيرات للمواطنين، مع رفع حالة الاستعداد في فرق الطوارئ والدفاع المدني لمواجهة أي طارئ.',
      category: catAkhbar,
      tags: [],
      type: 'news',
      author: admin,
      hoursAgo: 30,
      cover: 4,
      breaking: true, // older than the 24h window: must not appear as a breaking marker
    },
    {
      key: 'tech-2',
      title: 'إطلاق منصة وطنية لخدمات الحكومة الرقمية للمواطنين',
      excerpt:
        'أطلقت الجهات المختصة منصة وطنية موحدة للخدمات الحكومية الرقمية تتيح للمواطنين إنجاز معاملاتهم إلكترونيًا، ضمن خطة التحول الرقمي وتحسين جودة الخدمات العامة.',
      category: catTech,
      tags: [tagTech],
      type: 'news',
      author: authorA,
      hoursAgo: 34,
      cover: 5,
    },
    {
      key: 'sport-3',
      title: 'الدوري المحلي يشتعل في جولته الأخيرة قبل فترة التوقف',
      excerpt:
        'تتجه أنظار عشاق كرة القدم إلى الجولة الأخيرة قبل فترة التوقف، حيث تتصدر فرق الصدارة بفارق نقطي ضئيل يجعل المنافسة على اللقب مفتوحة على جميع الاحتمالات حتى الجولات المقبلة.',
      category: catRiyada,
      tags: [tagSport],
      type: 'news',
      author: authorB,
      hoursAgo: 38,
      cover: 6,
    },
    {
      key: 'culture-1',
      title: 'معرض الكتاب يستقبل زواره بعروض أدبية وفعاليات ثقافية متنوعة',
      excerpt:
        'استقبل معرض الكتاب زواره وسط حضور واسع من القراء والمثقفين، مع برنامج حافل بجلسات الحوار وعروض الكتب الجديدة والفعاليات الثقافية الموجهة للأطفال والشباب.',
      category: catThaqafa,
      tags: [],
      type: 'news',
      author: authorA,
      hoursAgo: 42,
      cover: 7,
    },
    {
      key: 'politics-3',
      title: 'مباحثات ثنائية لتعزيز التعاون التجاري والاستثماري',
      excerpt:
        'عقدت وفود رسمية مباحثات ثنائية ركزت على تعزيز التعاون التجاري والاستثماري وتبادل الخبرات في قطاعات النقل والطاقة والتحول الرقمي، مع الاتفاق على مواصلة اللقاءات.',
      category: catSiyasa,
      tags: [tagHealth],
      type: 'news',
      author: authorB,
      hoursAgo: 48,
      cover: 8,
    },
    {
      key: 'economy-3',
      title: 'توقعات إيجابية لنمو القطاع الصناعي خلال الربع المقبل',
      excerpt:
        'أظهرت تقارير اقتصادية حديثة توقعات إيجابية لنمو القطاع الصناعي خلال الربع المقبل، مدفوعة بارتفاع الطلب المحلي وتحسن القدرة التنافسية للصادرات وزيادة الاستثمارات الجديدة.',
      category: catIqtisad,
      tags: [tagEconomy],
      type: 'news',
      author: authorA,
      hoursAgo: 60,
      cover: 1,
      featured: true,
    },
    {
      key: 'general-old',
      title: 'حملة توعوية جديدة للحد من الهدر الغذائي في المدن الكبرى',
      excerpt:
        'أطلقت جهات مدنية حملة توعوية جديدة تهدف إلى الحد من الهدر الغذائي في المدن الكبرى، عبر برامج تدريبية وأنشطة ميدانية تستهدف الأسر والمطاعم والمؤسسات التعليمية.',
      category: catAkhbar,
      tags: [],
      type: 'news',
      author: authorB,
      hoursAgo: 72,
      cover: 2,
    },
  ]

  const savedArticles: Record<string, AnyRecord> = {}
  const ensureArticle = async (fixture: ArticleFixture): Promise<AnyRecord> => {
    const slug = slugifyArabic(fixture.title)
    const publishedAt = isoHoursFromNow(-fixture.hoursAgo, now)
    const data: AnyRecord = {
      title: fixture.title,
      slug,
      excerpt: fixture.excerpt,
      coverImage: mediaIds[fixture.cover - 1],
      coverCaption: `صورة توضيحية من أرشيف الموقع — ${fixture.title.slice(0, 40)}`,
      content: richArticleContent(fixture.title.split(' ').slice(0, 3).join(' ')),
      category: fixture.category.id,
      tags: fixture.tags.map((tag) => tag.id),
      articleType: fixture.type,
      author: fixture.author.id,
      publishedAt,
      featured: Boolean(fixture.featured),
      breaking: Boolean(fixture.breaking),
      trending: Boolean(fixture.trending),
      _status: 'published',
    }
    if (fixture.trending && fixture.trendingHours) {
      data.trendingUntil = isoHoursFromNow(fixture.trendingHours, now)
    }
    return await upsertBySlug(payload, 'articles', slug, data)
  }

  for (const fixture of published) {
    savedArticles[fixture.key] = await ensureArticle(fixture)
  }
  payload.logger.info(`[seed] published articles ready (${published.length})`)

  /* ------------------------------- 6. Drafts ------------------------------- */
  const draftFixtures: Array<{ slugSeed: string; data: AnyRecord }> = [
    {
      slugSeed: 'مسودة تقرير خاص عن التحول الرقمي في القطاع المصرفي',
      data: {
        title: 'مسودة: تقرير خاص عن التحول الرقمي في القطاع المصرفي',
        excerpt:
          'مسودة قيد الإعداد تستعرض أبرز ملامح التحول الرقمي في القطاع المصرفي وتأثيره في جودة الخدمات المقدمة للعملاء.',
        content: lexicalDoc([
          'تعمل البنوك على تسريع وتيرة التحول الرقمي عبر إطلاق تطبيقات وخدمات إلكترونية جديدة تستهدف تبسيط الإجراءات وتقليص زمن المعاملات.',
          'وتشير بيانات أولية إلى تزايد الاعتماد على الدفع الإلكتروني، فيما تواصل الجهات المختصة تطوير أطر تنظيمية تضمن أمن المعلومات وحماية البيانات.',
        ]),
        category: catTech.id,
        tags: [tagTech.id],
        articleType: 'analysis',
        author: authorA.id,
        coverImage: mediaIds[4],
      },
    },
    {
      slugSeed: 'مسودة قراءة فنية في نتائج الجولة الأخيرة من الدوري',
      data: {
        title: 'مسودة: قراءة فنية في نتائج الجولة الأخيرة من الدوري',
        content: lexicalDoc([
          'تناولت القراءة الفنية أبرز التحولات التكتيكية في الجولة الأخيرة من الدوري، وأثر التبديلات في مجريات المباريات الحاسمة.',
        ]),
        category: catRiyada.id,
        tags: [tagSport.id],
        articleType: 'news',
        author: authorB.id,
      },
    },
  ]

  for (const draft of draftFixtures) {
    const slug = slugifyArabic(draft.slugSeed)
    await upsertBySlug(
      payload,
      'articles',
      slug,
      { ...draft.data, slug, _status: 'draft' },
      { draft: true },
    )
  }
  payload.logger.info(`[seed] draft articles ready (${draftFixtures.length})`)

  /* --------------------------- 7. Scheduled article --------------------------- */
  const scheduledTitle = 'مقال مجدول: افتتاح مؤتمر الاستثمار السنوي غدًا'
  const scheduledSlug = slugifyArabic(scheduledTitle)
  const scheduled = await upsertBySlug(
    payload,
    'articles',
    scheduledSlug,
    {
      title: scheduledTitle,
      slug: scheduledSlug,
      excerpt:
        'ينطلق غدًا مؤتمر الاستثمار السنوي بمشاركة خبراء ومستثمرين من عدة دول لمناقشة فرص القطاعات الواعدة وسبل جذب التمويل.',
      content: richArticleContent('الاستثمار السنوي'),
      category: catIqtisad.id,
      tags: [tagEconomy.id],
      articleType: 'news',
      author: admin.id,
      coverImage: mediaIds[2],
      _status: 'draft',
    },
    { draft: true },
  )
  const pendingJobs = await payload.find({
    collection: 'payload-jobs',
    where: {
      and: [{ taskSlug: { equals: 'schedulePublish' } }, { completedAt: { exists: false } }],
    },
    limit: 50,
    depth: 0,
    overrideAccess: true,
    pagination: false,
  })
  const alreadyQueued = pendingJobs.docs.some(
    (job: AnyRecord) => String(job.input?.doc?.value) === String(scheduled.id),
  )
  if (!alreadyQueued) {
    await payload.jobs.queue({
      task: 'schedulePublish',
      input: {
        type: 'publish',
        doc: { relationTo: 'articles', value: scheduled.id },
        user: { relationTo: 'users', value: admin.id },
      },
      waitUntil: new Date(now.getTime() + 2 * HOUR),
    })
  }
  payload.logger.info('[seed] scheduled article + publish job ready')

  /* ------------------------------- 8. Forms ------------------------------- */
  const formTitle = 'نموذج التواصل'
  let form = await findOne(payload, 'forms', { title: { equals: formTitle } })
  const formFields: AnyRecord[] = [
    { blockType: 'text', name: 'name', label: 'الاسم الكامل', required: true, width: 100 },
    { blockType: 'email', name: 'email', label: 'البريد الإلكتروني', required: true, width: 100 },
    { blockType: 'text', name: 'subject', label: 'الموضوع', required: true, width: 100 },
    { blockType: 'textarea', name: 'message', label: 'نص الرسالة', required: true, width: 100 },
    {
      blockType: 'checkbox',
      name: 'consent',
      label: 'أوافق على معالجة بياناتي للرد على رسالتي',
      required: true,
      width: 100,
    },
  ]
  const formData = {
    title: formTitle,
    fields: formFields,
    submitButtonLabel: 'إرسال الرسالة',
    confirmationType: 'message',
    confirmationMessage: lexicalDoc([
      'شكرًا لتواصلك معنا. تم استلام رسالتك وسيعود إليك فريقنا في أقرب وقت ممكن.',
    ]),
  }
  if (form) {
    form = (await payload.update({
      collection: 'forms',
      id: form.id,
      data: formData as never,
      overrideAccess: true,
      depth: 0,
    })) as AnyRecord
  } else {
    form = (await payload.create({
      collection: 'forms',
      data: formData as never,
      overrideAccess: true,
      depth: 0,
    })) as AnyRecord
  }
  payload.logger.info('[seed] contact form ready')

  /* ------------------------------- 9. Pages ------------------------------- */
  const aboutPage = await upsertBySlug(payload, 'pages', 'about', {
    title: 'من نحن',
    slug: 'about',
    _status: 'published',
    layout: [
      {
        blockType: 'content',
        content: {
          root: {
            type: 'root',
            format: '',
            indent: 0,
            version: 1,
            direction: 'rtl',
            children: [
              heading('من نحن'),
              paragraph(
                'ChatrixPress منصة إخبارية عربية مستقلة تقدم تغطيات يومية ومحتوى تحليليًا موثوقًا للقارئ العربي، بالاعتماد على فريق تحريري يلتزم بأخلاقيات المهنة ودقة المعلومة.',
              ),
              paragraph(
                'نؤمن بأن الإعلام الجيد يقوم على التحقق من المصادر، والفصل الواضح بين الخبر والرأي، والاحترام الكامل للقارئ وحقه في معرفة ما يجري حوله بوضوح وموضوعية.',
              ),
              heading('رسالتنا', 'h3'),
              bulletList([
                'تقديم خبر دقيق وسريع دون تهويل أو مبالغة.',
                'إثراء المحتوى العربي بمقالات تحليلية ورأي مسؤول.',
                'احترام خصوصية القراء وعدم تتبعهم لأغراض تجارية.',
              ]),
            ],
          },
        },
      },
    ],
  })

  const contactPage = await upsertBySlug(payload, 'pages', 'contact', {
    title: 'اتصل بنا',
    slug: 'contact',
    _status: 'published',
    layout: [
      {
        blockType: 'content',
        content: lexicalDoc([
          'يسعدنا استقبال ملاحظاتكم ومقترحاتكم وأخباركم عبر النموذج أدناه. نحرص على قراءة جميع الرسائل والعمل على الرد في أقرب وقت ممكن.',
        ]),
      },
      {
        blockType: 'form',
        form: form.id,
      },
    ],
  })

  const privacyPage = await upsertBySlug(payload, 'pages', 'privacy-policy', {
    title: 'سياسة الخصوصية',
    slug: 'privacy-policy',
    _status: 'published',
    layout: [
      {
        blockType: 'content',
        content: {
          root: {
            type: 'root',
            format: '',
            indent: 0,
            version: 1,
            direction: 'rtl',
            children: [
              heading('سياسة الخصوصية'),
              paragraph(
                'نحترم خصوصية زوارنا. لا يستخدم الموقع أدوات تحليلات أو تتبعًا إعلانيًا، ولا يجمع بيانات شخصية إلا ما يقدمه الزائر طوعًا عبر نموذج التواصل.',
              ),
              heading('البيانات التي نجمعها', 'h3'),
              bulletList([
                'بيانات نموذج التواصل: الاسم والبريد الإلكتروني ونص الرسالة.',
                'لا نستخدم ملفات تعريف ارتباط تتبعية ولا نبيع أي بيانات لأطراف ثالثة.',
              ]),
              paragraph(
                'يمكنك طلب حذف رسالتك أو تصحيح بياناتك عبر التواصل معنا من خلال صفحة «اتصل بنا».',
              ),
            ],
          },
        },
      },
    ],
  })

  await upsertBySlug(
    payload,
    'pages',
    'draft-page',
    {
      title: 'صفحة تجريبية غير منشورة',
      slug: 'draft-page',
      _status: 'draft',
      layout: [
        {
          blockType: 'content',
          content: lexicalDoc(['هذه صفحة مسودة لا يجب أن تظهر للقراء إطلاقًا.']),
        },
      ],
    },
    { draft: true },
  )
  payload.logger.info('[seed] pages ready (about, contact, privacy-policy + draft)')

  /* -------------------------------- 10. Redirects -------------------------------- */
  const redirectRows: Array<{ from: string; to: string; type: '301' | '302' }> = [
    { from: '/old-about', to: '/about', type: '301' },
    { from: '/contact-us', to: '/contact', type: '302' },
  ]
  for (const row of redirectRows) {
    const existing = await findOne(payload, 'redirects', { from: { equals: row.from } })
    if (existing) {
      await payload.update({
        collection: 'redirects',
        id: existing.id,
        data: row,
        overrideAccess: true,
        depth: 0,
      })
    } else {
      await payload.create({
        collection: 'redirects',
        data: row as never,
        overrideAccess: true,
        depth: 0,
      })
    }
  }
  payload.logger.info('[seed] redirects ready')

  /* -------------------------------- 11. Globals -------------------------------- */
  await payload.updateGlobal({
    slug: 'site-settings',
    data: {
      siteName: 'ChatrixPress',
      siteDescription: 'منصة إخبارية عربية مستقلة: أخبار يومية، تحليلات، وآراء موثوقة على مدار الساعة.',
      logo: mediaIds[0],
      defaultOgImage: mediaIds[0],
      organizationName: 'ChatrixPress للأنباء',
      contactEmail: 'info@example.com',
    } as never,
    overrideAccess: true,
  })

  const rootNewsPath = `/category/${encodeURIComponent('أخبار')}`
  const economyPath = `/category/${encodeURIComponent('اقتصاد')}`
  const sportPath = `/category/${encodeURIComponent('رياضة')}`
  const techPath = `/category/${encodeURIComponent('تكنولوجيا')}`

  await payload.updateGlobal({
    slug: 'header',
    data: {
      logo: mediaIds[0],
      showCategories: true,
      categoriesPosition: 'after',
      showSearch: true,
      navItems: [
        { label: 'الرئيسية', url: '/', newTab: false },
        { label: 'رائج الآن', url: '/trending', newTab: false },
        { label: 'من نحن', url: '/about', newTab: false },
        { label: 'اتصل بنا', url: '/contact', newTab: false },
      ],
    } as never,
    overrideAccess: true,
  })

  await payload.updateGlobal({
    slug: 'footer',
    data: {
      columns: [
        {
          title: 'الأقسام',
          links: [
            { label: 'أخبار', url: rootNewsPath, newTab: false },
            { label: 'اقتصاد', url: economyPath, newTab: false },
            { label: 'رياضة', url: sportPath, newTab: false },
            { label: 'تكنولوجيا', url: techPath, newTab: false },
          ],
        },
        {
          title: 'الموقع',
          links: [
            { label: 'من نحن', url: '/about', newTab: false },
            { label: 'اتصل بنا', url: '/contact', newTab: false },
            { label: 'سياسة الخصوصية', url: '/privacy-policy', newTab: false },
            { label: 'رائج الآن', url: '/trending', newTab: false },
          ],
        },
      ],
      copyright: `© ${now.getUTCFullYear()} ChatrixPress. جميع الحقوق محفوظة.`,
      socialLinks: [
        { platform: 'x', url: 'https://x.com/chatrixpress' },
        { platform: 'facebook', url: 'https://www.facebook.com/chatrixpress' },
        { platform: 'telegram', url: 'https://t.me/chatrixpress' },
      ],
    } as never,
    overrideAccess: true,
  })

  const pins = [savedArticles['breaking-2'], savedArticles['analysis-1']]
    .filter(Boolean)
    .map((doc) => doc.id)

  await payload.updateGlobal({
    slug: 'homepage',
    data: {
      showBreaking: true,
      topLayout: 'leadListCards',
      showTrending: true,
      trendingStories: pins,
      sections: [
        { category: catAkhbar.id, limit: 4 },
        { category: catIqtisad.id, limit: 4 },
        { category: catRiyada.id, limit: 4 },
        { category: catTech.id, limit: 4 },
      ],
    } as never,
    overrideAccess: true,
  })

  await payload.updateGlobal({
    slug: 'design-settings',
    data: {
      preset: 'classic',
      fontPairing: 'sans',
      density: 'comfortable',
      headerStyle: 'standard',
      cardStyle: 'flat',
    } as never,
    overrideAccess: true,
  })

  await payload.updateGlobal({
    slug: 'feature-flags',
    data: {
      search: true,
      contactForm: true,
      tags: true,
      tagPages: true,
      breaking: true,
      trending: true,
      trendingPage: true,
      relatedArticles: true,
      shareButtons: true,
      readingTime: true,
    } as never,
    overrideAccess: true,
  })
  payload.logger.info('[seed] globals ready')

  /* --------------------------------- Summary --------------------------------- */
  const counts = {
    users: (await payload.count({ collection: 'users', overrideAccess: true })).totalDocs,
    media: (await payload.count({ collection: 'media', overrideAccess: true })).totalDocs,
    categories: (await payload.count({ collection: 'categories', overrideAccess: true })).totalDocs,
    tags: (await payload.count({ collection: 'tags', overrideAccess: true })).totalDocs,
    publishedArticles: (
      await payload.count({
        collection: 'articles',
        where: { _status: { equals: 'published' } },
        overrideAccess: true,
      })
    ).totalDocs,
    draftArticles: (
      await payload.count({
        collection: 'articles',
        where: { _status: { equals: 'draft' } },
        overrideAccess: true,
      })
    ).totalDocs,
    pages: (await payload.count({ collection: 'pages', overrideAccess: true })).totalDocs,
    forms: (await payload.count({ collection: 'forms', overrideAccess: true })).totalDocs,
    redirects: (await payload.count({ collection: 'redirects', overrideAccess: true })).totalDocs,
  }
  payload.logger.info(`[seed] complete: ${JSON.stringify(counts)}`)
  payload.logger.info(
    `[seed] dev accounts: admin@chatrixpress.local, author.a@chatrixpress.local, author.b@chatrixpress.local (password from SEED_PASSWORD or dev default; see README)`,
  )
  void aboutPage
  void contactPage
  void privacyPage
  process.exit(0)
}

run().catch((error) => {
  console.error('[seed] failed:', error)
  if (error && typeof error === 'object' && 'data' in error) {
    console.error('[seed] error data:', JSON.stringify((error as { data?: unknown }).data, null, 2))
  }
  process.exit(1)
})
