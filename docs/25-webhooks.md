# 25 - Webhooks: send breaking news, new articles and news briefs to other systems

**Status:** Implemented 26 Dec 2026 ([ADR-0033](adr/0033-outgoing-webhooks.md)). Normal headlines, images and videos added 28 Dec 2026 ([ADR-0035](adr/0035-normal-headlines-and-headline-media.md)). News brief added 31 Dec 2026 ([ADR-0038](adr/0038-automatic-news-brief.md)).
**Code:** `backend/src/features/webhooks/`, `backend/src/components/admin/WebhookPanel.tsx`.
**Related:** [`04-data-model.md`](04-data-model.md), [`05-permissions.md`](05-permissions.md), [`11-security.md`](11-security.md), [`12-configuration-and-env.md`](12-configuration-and-env.md).

## 1. What it does

When an editor adds a headline (**عاجل** or normal, with or without an image or video) or publishes an article, the site sends it to every URL you added, usually within about 5 seconds. It can also send each new **موجز الأخبار**. Your system receives a normal HTTPS `POST` with JSON and does what it wants with it, for example sending it on WhatsApp.

Any software that can receive a web request works: your own code, n8n, Make, Zapier, and so on. Nothing needs to be installed in it, and it never needs a login to the site.

## 2. Set it up

1. In the admin open **الإدارة → الربط الخارجي → إنشاء جديد**.
2. Write a name and the URL of your system, such as `https://example.com/b/webhook`, and save. That is all that is required.
3. Press **إرسال تجربة**. Your system receives a sample message and the page shows its answer.
4. Press **إظهار** to copy the signing key into your system (section 4).

Add one record per system; each has its own key, settings and log.

| Setting | Meaning |
| --- | --- |
| مفعّل | Turn off to stop sending without deleting. Waiting messages are cancelled. |
| إرسال الأخبار العاجلة | Send new headlines from the breaking news page, both **عاجل** and normal ones |
| إرسال المقالات الجديدة | Send newly published articles |
| إرسال موجز الأخبار | Send each new brief. It also needs **إرسال كل موجز جديد إلى الربط الخارجي** in the **موجز الأخبار** page, which is off by default |

The same page shows the last 20 messages with their result and an **إعادة الإرسال** button. The log keeps 30 days.

## 3. What your system receives

```http
POST /b/webhook HTTP/1.1
Content-Type: application/json; charset=utf-8
User-Agent: ChatrixPress-Webhooks/1.0
webhook-id: msg_0d1f6c1e-6a0e-4a53-9d0c-3f3f0d1a2b4c
webhook-timestamp: 1798286400
webhook-signature: v1,K5oZfzN95Z9UVu1EsfQmfVNQhnkZ2pj9o9NDN/H/pI4=
```

New article:

```json
{
  "id": "msg_0d1f6c1e-6a0e-4a53-9d0c-3f3f0d1a2b4c",
  "type": "article.published",
  "test": false,
  "createdAt": "2026-12-26T12:00:00.000Z",
  "site": { "name": "اسم الموقع", "url": "https://news.example/" },
  "text": "عنوان المقال\n\nملخص المقال\n\nhttps://news.example/42",
  "data": {
    "id": "42",
    "title": "عنوان المقال",
    "url": "https://news.example/42",
    "excerpt": "ملخص المقال",
    "imageUrl": "https://news.example/api/media/file/cover-1200x630.webp",
    "breaking": false,
    "category": { "id": "3", "title": "سياسة" },
    "tags": ["وسم"],
    "author": "اسم الكاتب",
    "publishedAt": "2026-12-26T12:00:00.000Z"
  }
}
```

Headline from the breaking news page, here with an image:

```json
{
  "id": "msg_7b1d0c52-3f0e-4c55-8a51-1f1f0b6f9a10",
  "type": "breaking_news.created",
  "test": false,
  "createdAt": "2026-12-28T12:00:00.000Z",
  "site": { "name": "اسم الموقع", "url": "https://news.example/" },
  "text": "عاجل: نص الخبر",
  "data": {
    "id": "6771f0c2a1b2c3d4e5f60718",
    "title": "نص الخبر",
    "url": null,
    "breaking": true,
    "mediaType": "image",
    "mediaUrl": "https://news.example/api/media/file/photo-1400x933.jpg",
    "mediaMimeType": "image/jpeg",
    "mediaSize": 214530,
    "publishedAt": "2026-12-28T12:00:00.000Z"
  }
}
```

News brief, one message with all its headlines:

```json
{
  "id": "msg_3c2f8e64-91ab-4d0e-b7a5-6f0f2d1c9e33",
  "type": "news_brief.created",
  "test": false,
  "createdAt": "2026-12-31T12:00:00.000Z",
  "site": { "name": "اسم الموقع", "url": "https://news.example/" },
  "text": "موجز الأخبار\n\n• نص الخبر الأول\nhttps://news.example/42\n\n• نص الخبر الثاني",
  "data": {
    "id": "7",
    "title": "موجز الأخبار",
    "url": "https://news.example/",
    "items": [
      {
        "id": "6771f0c2a1b2c3d4e5f60718",
        "title": "نص الخبر الأول",
        "url": "https://news.example/42",
        "publishedAt": "2026-12-31T11:40:00.000Z"
      },
      {
        "id": "6771ed10a1b2c3d4e5f60701",
        "title": "نص الخبر الثاني",
        "url": null,
        "publishedAt": "2026-12-31T10:05:00.000Z"
      }
    ],
    "publishedAt": "2026-12-31T12:00:00.000Z"
  }
}
```

A brief has 1 to 20 `items`, newest first. It has no `breaking` or `mediaUrl`, so the rule below sends it as text.

For headlines:

| Key in `data` | Meaning |
| --- | --- |
| `breaking` | `true` for **عاجل**, `false` for a normal headline. The type is `breaking_news.created` for both |
| `mediaType` | `"text"`, `"image"` or `"video"` |
| `mediaUrl` | Public link to the image or video file, or `null` when there is no file to download |
| `mediaMimeType` | Such as `image/jpeg` or `video/mp4`, or `null` |
| `mediaSize` | File size in bytes, or `null` when unknown |
| `url` | The link the editor added, or `null` |

The four cases:

| The editor added | `mediaType` | `mediaUrl` |
| --- | --- | --- |
| Text only | `text` | `null` |
| An image | `image` | Link to the image |
| A video file, or a direct `.mp4`, `.webm` or `.ogg` link | `video` | Link to the video |
| A YouTube or Vimeo link | `video` | `null`. The link is in `url` and already inside `text` |

- **`text` is a finished message.** For WhatsApp you can send it as it is. It starts with «عاجل:» only when the news is breaking, so do not add that word yourself.
- An article `url` is the short link. It redirects to the full address, so a receiver that checks links must follow redirects.
- `url`, `excerpt`, `imageUrl`, `category` and `author` can be `null`. A headline often has no link.
- `test` is `true` only for the test button. Do not forward those to readers.
- New keys may be added later, so ignore keys you do not know.

**Your answer:** reply with any `2xx` status within 10 seconds. Save the message first and send WhatsApp afterwards, so a slow WhatsApp call does not look like a failure.

### Handle text, images and videos

One rule covers every message: **if there is a `mediaUrl`, send that file with `text` as its caption. Otherwise send `text`.**

```js
const { text, data } = event
if (data.mediaUrl) {
  // data.mediaType is "image" or "video"
  await sendFile({ type: data.mediaType, link: data.mediaUrl, caption: text })
} else {
  await sendText(text)
}

// Only if you treat urgent news differently:
if (data.breaking) await notifyEveryone(text)
```

`sendFile`, `sendText` and `notifyEveryone` stand for your own functions. Articles and briefs have no `mediaUrl`, so they go out as text; use an article's `imageUrl` if you want the cover. `data.breaking` exists for headlines and articles, not for briefs. Headlines in a brief were usually sent one by one before; to avoid repeating them, turn off one of the two switches or skip a `type`.

- **Check the format and size before sending to WhatsApp.** Its Cloud API takes JPEG or PNG images up to 5 MB and MP4 videos up to 16 MB, while the site also accepts WebP and AVIF images, WebM and Ogg videos, and videos up to 200 MB. Use `mediaMimeType` and `mediaSize`: convert the file, or send `text` with the link in `mediaUrl`. Editors avoid this by uploading JPG and short MP4 files. Check the [current limits](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media) of the service you use.
- The file is public and needs no login. It stays available after the headline leaves the site, until an admin deletes it from the library.
- If you received headlines before 28 Dec 2026, your code keeps working. The new part is that normal headlines arrive too, with `breaking: false`. To forward only urgent news, stop when `type` is `breaking_news.created` and `data.breaking` is `false`.

### When a message is sent

| Action | Sent? |
| --- | --- |
| Headline added, **عاجل** or normal | Yes, with its image or video |
| Article published, directly or by a scheduled publish | Yes, once |
| Article published with a future date | Yes, when that date arrives |
| Published article or headline edited, including changing it to **عاجل** or adding a file | No. If it was not sent yet, the corrected version goes out |
| Article unpublished, then published again | No, it was already sent |
| Article dated more than 24 hours ago | No, so imports do not flood your readers |
| Article or headline removed before it was sent | No, it is cancelled |
| Published article later marked «عاجل» | No |
| New **موجز الأخبار**, automatic or by **تحديث الموجز الآن** | Yes, once, when both brief switches are on |
| Brief time with no new matching headline | No |
| Headline removed from a brief that was already sent | No |

A webhook only gets news saved after it was added.

### If your system is down

The site tries 7 times: at once, then after about 1, 2, 4, 8, 16 and 32 minutes. After that the message is marked **فشل** and can be sent again from the log.

**The same message can arrive twice**, for example if your system saved it but answered too late. Remember each `webhook-id` and ignore one you already handled.

## 4. Check the signature

Your URL is public, so anyone who learns it could send fake news to it. The signature proves the message came from the site. **Do not forward a message without checking it.**

The format is the open [Standard Webhooks](https://www.standardwebhooks.com) specification, which has ready libraries for many languages. The rule is:

1. Take the key, remove `whsec_`, and base64-decode the rest.
2. Compute HMAC-SHA256 over `{webhook-id}.{webhook-timestamp}.{raw body}` and base64-encode it.
3. Compare it with the part of `webhook-signature` after `v1,`.
4. Reject a `webhook-timestamp` more than 5 minutes away from now.

Use the **raw body** exactly as received. Parsing the JSON and writing it again changes the bytes and breaks the signature. Keep the key in an environment variable, never in code.

### Node.js

```js
import { createHmac, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'

const key = Buffer.from(process.env.WEBHOOK_SECRET.replace('whsec_', ''), 'base64')
const seen = new Set() // use your database in production

function isValid(headers, body) {
  const id = headers['webhook-id']
  const time = headers['webhook-timestamp']
  if (!(Math.abs(Date.now() / 1000 - Number(time)) < 300)) return false
  const expected = createHmac('sha256', key).update(`${id}.${time}.${body}`).digest('base64')
  const given = String(headers['webhook-signature']).replace('v1,', '')
  return given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected))
}

createServer(async (request, response) => {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const body = Buffer.concat(chunks).toString('utf8')
  if (!isValid(request.headers, body)) return response.writeHead(401).end()

  response.writeHead(200).end()
  const event = JSON.parse(body)
  if (event.test || seen.has(event.id)) return
  seen.add(event.id)
  // send this on WhatsApp: the file when there is one, with the text as caption
  console.log(event.text, event.data.mediaUrl ?? '(no file)')
}).listen(process.env.PORT || 4000)
```

### PHP

```php
<?php
$key  = base64_decode(str_replace('whsec_', '', getenv('WEBHOOK_SECRET')));
$body = file_get_contents('php://input');
$id   = $_SERVER['HTTP_WEBHOOK_ID'] ?? '';
$time = $_SERVER['HTTP_WEBHOOK_TIMESTAMP'] ?? '0';
$sent = str_replace('v1,', '', $_SERVER['HTTP_WEBHOOK_SIGNATURE'] ?? '');

$expected = base64_encode(hash_hmac('sha256', "$id.$time.$body", $key, true));
if (abs(time() - (int) $time) > 300 || !hash_equals($expected, $sent)) {
    http_response_code(401);
    exit;
}

$event = json_decode($body, true);
if (!$event['test']) {
    // 1. Skip $event['id'] if your database already has it.
    // 2. Save $event['text'] and $event['data']['mediaUrl'] ?? null, and let a
    //    background job send them on WhatsApp.
}
http_response_code(200);
```

### Python (Flask)

```python
import base64, hashlib, hmac, os, time
from flask import Flask, request

app = Flask(__name__)
KEY = base64.b64decode(os.environ["WEBHOOK_SECRET"].removeprefix("whsec_"))


def is_valid(headers, body: bytes) -> bool:
    message_id = headers.get("webhook-id", "")
    timestamp = headers.get("webhook-timestamp", "0")
    if not timestamp.isdigit() or abs(time.time() - int(timestamp)) > 300:
        return False
    signed = f"{message_id}.{timestamp}.".encode() + body
    expected = base64.b64encode(hmac.new(KEY, signed, hashlib.sha256).digest()).decode()
    return hmac.compare_digest(expected, headers.get("webhook-signature", "").removeprefix("v1,"))


@app.post("/b/webhook")
def webhook():
    if not is_valid(request.headers, request.get_data()):
        return "", 401
    event = request.get_json()
    if not event["test"]:
        # send this on WhatsApp: the file when there is one, with the text as caption
        print(event["text"], event["data"].get("mediaUrl"))
    return "", 200
```

### n8n, Make and Zapier

Create a **Webhook** trigger, copy its URL into the admin, and press **إرسال تجربة** so the tool learns the fields. Then connect `text` to the WhatsApp step and add a filter that stops when `test` is `true`. For images and videos, add a branch: when `data.mediaUrl` is not empty, use a WhatsApp media step with `data.mediaUrl` as the file and `text` as the caption. If the tool cannot check a signature, treat its long random URL as the secret: do not share it, and change it if it leaks.

## 5. Security

- **Only admins** can see, add, change or delete webhooks and the log. Authors and visitors get `403`, in the admin and in the API.
- **The key is hidden.** It is encrypted in the database with `PAYLOAD_SECRET`, never appears in API lists or records, and is shown only when an admin presses **إظهار**. **مفتاح جديد** replaces it immediately if it leaks. If `PAYLOAD_SECRET` changes, create new keys.
- **Only public news is sent.** The story is read again as an anonymous visitor right before sending, so drafts, hidden articles and account data cannot leave.
- **HTTPS only**, with a valid certificate. Redirects are not followed.
- **The site cannot be used to reach its own private network.** Local and private addresses are blocked, and checked again on the DNS answer actually used for the connection.
- The receiver's response text is never stored or shown, only its status.

### Receiver on the same server

If your WhatsApp system runs on the same VPS or a private network, its address is blocked by default. Set this in `.env` and restart the app:

```bash
WEBHOOK_ALLOW_PRIVATE_URLS=true
```

This also allows plain `http://`. From inside Docker, `localhost` is the app container itself, so use an address the container can reach. If your system has a public HTTPS domain, use that and leave the setting off.

## 6. Problems

| The page says | What to do |
| --- | --- |
| رد النظام بالرمز 401 أو 403 | Your system rejected it. Check the key and that you sign the raw body |
| رد النظام بالرمز 404 | The path in the URL is wrong |
| النظام حوّل الطلب | Use the final URL, often with or without `www` or a trailing `/` |
| لم يرد النظام خلال 10 ثوانٍ | Answer first, then do the slow work |
| الرابط يشير إلى عنوان داخلي | See "Receiver on the same server" |
| شهادة HTTPS غير صالحة | Renew or fix the certificate on your system |
| مفتاح التوقيع غير صالح | `PAYLOAD_SECRET` changed. Press **مفتاح جديد** |
| Text arrives but the image or video does not | Your system must send `data.mediaUrl` itself. Check that the link opens in a private browser window, and see the format and size limits in section 3 |
| A message stays «في الانتظار» | It is waiting for the next try or a future publish date. Otherwise check that the app is running |

## 7. How it works inside

1. `announceBreakingNews` and `announceArticle` write one `webhook-deliveries` row and one Payload job per webhook, inside the editor's own save transaction. A failed save sends nothing. The news brief does the same when it is built.
2. The `webhooks` queue runs every 5 seconds inside the app. Sending never slows down saving.
3. `deliverWebhook` reads the current story, signs it and sends it once. A failure throws, and Payload runs the job again later.
4. `pruneWebhookDeliveries` clears log rows older than 30 days, every night.

To add a new event type, extend `lib/events.ts`, the `event` options in `collections.ts`, and call `announce` from the right hook. Never rename or remove existing JSON keys: other people's systems depend on them.
