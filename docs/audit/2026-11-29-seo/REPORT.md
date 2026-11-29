# SEO của wordmet.com: hiện trạng và đề xuất (29/11/2026)

**Phạm vi:** web công khai `apps/web` (landing `/vi`, `/en`, `/privacy`, `/terms`, `/sources`) và `admin.wordmet.com`.
**Cách làm:** đọc code trên nhánh `dev` (working tree 29/11/2026, có thay đổi chưa commit nhưng không chạm file SEO được nêu dưới); GET công khai
tới `https://wordmet.com`, `www.wordmet.com`, `admin.wordmet.com`, `api.wordmet.com/v1/sources` bằng `curl` lúc 08:23 UTC 29/11/2026; PageSpeed
Insights (Lighthouse 13.6.0, mobile) qua trang pagespeed.web.dev lúc 15:25 GMT+7 (API PSI không key bị 429 hết quota ngày). Không đăng nhập,
không ghi gì vào production, không đọc `.env`.
**Đánh dấu:** "Đã kiểm" = có output trong phiên này. `ASSUMPTION` = chưa kiểm được.
**Hạn dùng:** số liệu đo đúng với bản `main` đang chạy ngày 29/11/2026; đổi code `apps/web/src/lib/metadata.ts`, `robots.ts`, `sitemap.ts`
hoặc `deploy-web.yml` thì đo lại.

## 1. Tóm tắt

Phần kỹ thuật cơ bản của landing đã tốt: Lighthouse mobile **SEO 100, Performance 99** (LCP 1,1 s, CLS 0, TBT 30 ms), canonical, hreflang,
OG/Twitter, JSON-LD, sitemap, robots đều đúng trên site thật. Điểm yếu là **site chỉ có 3 URL được index** (`/vi`, `/en`, `/privacy`) với khoảng
4.500 ký tự chữ mỗi trang landing, nên gần như không có gì để xếp hạng ngoài từ khóa thương hiệu và vài cụm chung chung. Đòn bẩy lớn nhất là
nội dung công khai (trang chủ đề, trình độ CEFR, từ). Ba lỗi kỹ thuật nhỏ: `admin.wordmet.com` không có `noindex`, `www.wordmet.com` trả 200
trùng nội dung, `/en/privacy` không có `<loc>` riêng trong sitemap.

## 2. Hiện trạng có bằng chứng

| Mục | Kết luận | Bằng chứng code | Site thật (đã kiểm) |
|---|---|---|---|
| Bật index | Theo biến build `NEXT_PUBLIC_INDEXABLE`; production đặt `'true'` | `apps/web/src/lib/site.ts:3`, `.github/workflows/deploy-web.yml:85` | `/vi`, `/en`: `<meta name="robots" content="index, follow">` |
| Title, description | Mỗi locale một bộ, từ `messages/*.json` → `Metadata` | `apps/web/src/app/[locale]/layout.tsx:23-28`, `apps/web/src/lib/metadata.ts:11-33` | VI: "Wordmet · Học từ vựng tiếng Anh, ghi nhớ và vận dụng"; EN: "Wordmet · Learn, remember and use English vocabulary" |
| Canonical | `/{locale}` cho landing; `/{locale}{path}` cho trang con | `metadata.ts:18`, `metadata.ts:57-62` | `https://wordmet.com/vi`, `/en`, `/vi/privacy`… đúng |
| hreflang | `vi`, `en`, `x-default` → `/` | `metadata.ts:19`, `apps/web/src/lib/landing-locale.ts:4` | Có trong `<link>` và cả header `Link:` của `/vi` |
| Open Graph / Twitter | Đủ title, description, url, locale, ảnh 1200×630 | `metadata.ts:21-29`, `metadata.ts:43-46`, `app/[locale]/opengraph-image.tsx` | `og:image` `/vi/opengraph-image/default` trả 200 `image/png` 34.566 byte |
| robots.txt | Indexable: `Allow: /`, `Disallow: /*/app` | `apps/web/src/app/robots.ts:5-11` | Đúng như code, có dòng `Sitemap:` |
| sitemap.xml | `/vi`, `/en`, `/vi/privacy` (kèm alternate) | `apps/web/src/app/sitemap.ts:12-31` | 3 `<url>`; `/vi/privacy` có `lastmod 2026-11-20`; **`/en/privacy` chỉ có ở dạng alternate, không có `<loc>` riêng** |
| JSON-LD | `WebSite`, `SoftwareApplication` (4 `Offer` VND, giá lúc build), `Organization` | `apps/web/src/site/seo/JsonLd.tsx:17-38`, gắn ở `app/[locale]/(site)/layout.tsx:27` | Giá 0 / 59.000 / 199.000 / 599.000 VND. Code tự ghi: không có rating nên không ra rich result (`JsonLd.tsx:15`) |
| `/app/*` | `noindex, nofollow` ở layout + `Disallow` ở robots | `app/[locale]/app/layout.app.tsx:9`, `robots.ts:8` | `/vi/app` 200, `noindex, nofollow`; **nhưng vẫn mang `canonical` → `/vi`** (thừa hưởng root layout) |
| `/privacy` | index, `force-dynamic` | `(pages)/privacy/page.tsx:12,21` | 200, `index, follow`, `Cache-Control: private, no-store` |
| `/terms`, `/sources` | `noindex` "tới launch", `force-dynamic` | `(pages)/terms/page.tsx:20`, `(pages)/sources/page.tsx:18` | 200, `noindex, nofollow` |
| Trang gói/giá | Không có trang công khai riêng; giá là một section của landing. `PlansPage` nằm trong `/app` (noindex) | `apps/web/src/features/learner/plans/PlansPage.tsx` | — |
| Tĩnh hay động | Landing prerender lúc build (giá, FAQ đọc lúc build, trình duyệt đọc lại sau) | `(pages)/page.tsx:7`, `next.config.ts` (`readLandingDataOnce`) | `/vi`: `x-nextjs-prerender: 1`, `s-maxage=31536000` |
| h1 | Landing 1 `h1` + 5 `h2`; legal, sources mỗi trang 1 `h1` | `site/landing/Hero.tsx:36`, `site/legal/LegalLayout.tsx:28`, `site/sources/SourcesPage.tsx:41` | VI h1 "Nhớ từ bền lâu vững vàng trong câu". Chữ h1/h2 lặp hai lần trong HTML (bản `sr-only` + bản từng chữ `aria-hidden`, `site/interactive/SplitWords.tsx:57-60`); vô hại, Lighthouse vẫn 100 |
| Ảnh, alt | Landing không có thẻ `<img>` (minh họa bằng HTML/CSS) | — | 0 `<img>` trên `/vi`, `/en` |
| `/` → locale | 307 theo cookie, quốc gia, Accept-Language; `Vary: Cookie, Accept-Language` | `apps/web/src/proxy.ts:23-35`, `i18n/routing.ts:5-10` | `/` → 307 `/vi`. `http://` → 301 https; `/vi/` → 308 `/vi`; path lạ → 404 |
| `www.wordmet.com` | Không thấy cấu hình redirect trong repo | — | **`www.wordmet.com/vi` trả 200** cùng nội dung; canonical vẫn trỏ `wordmet.com` nên Google có thể tự gộp, nhưng chưa có 301 |
| `admin.wordmet.com` | SPA Vite, không có `noindex` | — | **Không có `<meta robots>`, không có `X-Robots-Tag`; `/robots.txt` trả về chính `index.html`** (SPA fallback) |
| Search Console | Domain có TXT `google-site-verification=…` | — | Có bản ghi DNS. Property đã thêm và sitemap đã nộp hay chưa: `ASSUMPTION`, chưa xem được |
| Tốc độ (lab) | Lighthouse mobile, Slow 4G, Moto G Power | — | Performance 99, Accessibility 100, Best Practices 100, SEO 100; FCP 1,1 s, LCP 1,1 s, TBT 30 ms, CLS 0, Speed Index 3,2 s. Gợi ý: render-blocking ~570 ms, unused JS ~48 KiB |
| Tốc độ (field, CrUX) | — | — | Chưa xem (site mới, nhiều khả năng chưa đủ traffic để có dữ liệu) |
| Dữ liệu từ vựng công khai | Không có endpoint công khai cho nghĩa/từ: `AuthGuard` toàn cục, `senses` không `@Public` | `apps/api/src/identity/identity.module.ts:48`, `apps/api/src/content/learner/learner-content.controller.ts:26-37` | Chỉ `/v1/sources` là công khai (200) |

## 2b. Tìm thử trên Google và Bing (29/11/2026, trình duyệt không đăng nhập, IP Việt Nam)

| Truy vấn | Kết quả |
|---|---|
| Google `site:wordmet.com` | **Có 4 kết quả**: `/en`, `/vi/privacy`, `/vi` (snippet còn nội dung landing cũ "mitigate. verb…"), `/en/privacy`. Google hiện quảng cáo "Thử Google Search Console" → `ASSUMPTION`: property GSC chưa được dùng |
| Google `wordmet` | **Không có wordmet.com**: Google tự sửa thành "wordnet" ("Bao gồm kết quả cho wordnet"). Tên thương hiệu chưa đủ tín hiệu (site mới, không backlink) |
| Bing `site:wordmet.com` | **0 kết quả của wordmet.com** (chỉ trả trang không liên quan): Bing chưa index trang nào |

Kết luận: Google đã index nhưng không xếp hạng, kể cả cho tên riêng; Bing chưa biết site tồn tại. B1, B2, B3 dưới đây là phần sửa trực tiếp.

## 3. Đề xuất, xếp theo tác động trên công sức

### Nhóm A — sửa nhỏ, một PR (công sức: vài giờ)

| # | Việc | Tác động | Đã kiểm / ASSUMPTION |
|---|---|---|---|
| A1 | `admin.wordmet.com`: thêm `X-Robots-Tag: noindex` (file `_headers` của Workers static hoặc meta trong `index.html`) và `robots.txt` `Disallow: /` | Tránh trang đăng nhập admin lên Google, lộ bề mặt tấn công | Đã kiểm thiếu. Cách gắn header trên Workers static assets: `ASSUMPTION`, cần đọc docs Cloudflare |
| A2 | 301 `www.wordmet.com/*` → `https://wordmet.com/*` (Cloudflare Redirect Rule, không cần code) | Gộp tín hiệu về một host | Đã kiểm `www` trả 200. Việc trên dashboard Cloudflare là của chủ dự án |
| A3 | Sitemap: thêm `<loc>` riêng cho `/en/privacy` (và `/terms` nếu mở index) | Nhỏ | Đã kiểm thiếu |
| A4 | `/app/*`: bỏ `canonical` thừa hưởng (đặt `alternates: {}` như `authMetadata`) | Nhỏ, gỡ tín hiệu mâu thuẫn noindex + canonical | Đã kiểm |
| A5 | Quyết định mở index `/terms` (và `/sources`) — deploy-checklist ghi "tới launch", production đã live | Nhỏ; `/sources` là trang mỏng, giá trị SEO thấp | Đã kiểm đang `noindex` |

### Nhóm B — việc của chủ dự án, không cần code (công sức: 1 giờ, rồi theo dõi hằng tuần)

| # | Việc | Ghi chú |
|---|---|---|
| B1 | Google Search Console (domain property): nộp `sitemap.xml`, xem Coverage, xem truy vấn thật | DNS TXT đã có. Đây là nguồn dữ liệu từ khóa thật duy nhất, nên làm trước nhóm C để chọn chủ đề nội dung |
| B2 | Bing Webmaster Tools (nhập từ GSC) | Bing cũng cấp dữ liệu cho một số trợ lý AI. Cốc Cốc: `ASSUMPTION` thị phần nhỏ, chưa kiểm |
| B3 | Backlink cơ bản: hồ sơ trên Product Hunt, group Facebook học tiếng Anh, diễn đàn | Ngoài code; tác động `ASSUMPTION` |

### Nhóm C — nội dung công khai (đòn bẩy lớn nhất; công sức: lớn, cần design doc theo quy trình của repo)

Hiện chỉ có 3 URL index được. Người Việt tìm kiểu "từ vựng tiếng Anh chủ đề …", "từ vựng A2", "X nghĩa là gì" (`ASSUMPTION`: chưa có số
lượng tìm kiếm; lấy từ GSC hoặc Keyword Planner trước khi chốt). Wordmet đã có 9.806 nghĩa được publish kèm chủ đề, CEFR, IPA UK/US, audio,
câu ví dụ.

| # | Loại trang | Số trang | Tác động / rủi ro |
|---|---|---|---|
| C1 | Trang chủ đề `/vi/chu-de/<slug>` và trình độ `/vi/cefr/a1…c2`: danh sách từ, nghĩa ngắn, IPA, nút "Lưu vào Wordmet" | Vài chục (`ASSUMPTION`: số chủ đề chưa đếm) | Khớp nhu cầu tìm "từ vựng theo chủ đề", ít trang nên dễ làm kỹ, dễ kiểm chất lượng. Nên làm trước |
| C2 | Trang từng từ `/vi/tu/<lemma>`: nghĩa tiếng Việt, IPA, audio, câu ví dụ, dạng chia, từ cùng chủ đề | ~9.800 | Tiềm năng lớn nhất nhưng cạnh tranh trực tiếp với từ điển lớn (Cambridge, Laban, TFlat); rủi ro bị Google coi là nội dung mỏng/hàng loạt nếu mỗi trang không có giá trị riêng. Cần render ISR/on-demand trên Workers (`ASSUMPTION`: OpenNext cache ISR với R2, chưa kiểm) |
| C3 | Bài hướng dẫn (lặp lại ngắt quãng, cách học từ vựng, lộ trình theo CEFR) | Vài bài | Công sức viết đều đặn; hợp cho truy vấn thông tin |

Điều kiện chung cho C1, C2:
- **Cần endpoint công khai mới** ở API (đã kiểm: hiện mọi endpoint nghĩa/từ cần đăng nhập), có cache và giới hạn tần suất để không thành kênh
  cào dữ liệu.
- **Giấy phép dữ liệu:** `/v1/sources` công khai cho thấy Octanove, NGSL/NAWL và Wiktionary là **CC BY-SA 4.0**, CEFR-J cần trích dẫn. Đăng công
  khai phần lấy từ các nguồn này có thể kéo theo điều kiện ShareAlike cho phần đó. Đây là sự thật về giấy phép; mức độ áp dụng cho nghĩa do
  Wordmet tự viết là việc chủ dự án cân nhắc.
- Mỗi trang cần một `h1`, canonical, hreflang vi/en, vào sitemap (sitemap index nếu > 50.000 URL — không chạm ngưỡng).

### Nhóm D — tốc độ (tác động thấp, đã tốt)

Lab 99/100. Gợi ý của Lighthouse (render-blocking ~570 ms, unused JS ~48 KiB, legacy JS ~24 KiB) chỉ đáng làm khi có field data xấu. Không ưu tiên.

### Không khuyến nghị

- `FAQPage` JSON-LD để lấy rich result: `ASSUMPTION` (theo hiểu biết, chưa đọc lại docs trong phiên) Google đã giới hạn rich result FAQ cho site
  chính phủ/y tế từ 2023; kiểm docs trước khi làm.
- Đổi title/description khi chưa có dữ liệu truy vấn từ GSC.

## 4. Chưa kiểm

- Google đã index những URL nào, xếp hạng truy vấn nào: cần GSC (B1). Không thử `site:` vì công cụ tìm kiếm chặn bot.
- Property GSC đã được thêm và sitemap đã nộp chưa (chỉ thấy bản ghi DNS TXT).
- Lighthouse desktop, Lighthouse cho `/en`, `/vi/privacy`; field data CrUX (chưa mở mục "real users").
- Rich Results Test / Schema validator cho JSON-LD (Lighthouse chỉ nhắc "kiểm thủ công").
- Cách đặt header `noindex` cho `admin` trên Cloudflare Workers static assets.
- Số chủ đề, số từ theo CEFR trong DB production (không truy cập DB).
- Lượng tìm kiếm thật của các cụm từ khóa tiếng Việt.
- OpenNext/Cloudflare có hỗ trợ ISR cho hàng nghìn trang động hay không, và chi phí.

## 5. Quyết định cần chủ dự án

1. **Có làm nội dung công khai (nhóm C) không, và bắt đầu từ đâu.** Đề xuất: C1 (chủ đề + CEFR, vài chục trang) trước, đo bằng GSC 4–8 tuần
   rồi mới quyết C2 (9.800 trang từ). Trade-off: C1 ít rủi ro nội dung mỏng, nhưng lượng truy vấn nhỏ hơn C2; cả hai cần endpoint công khai
   mới và cân nhắc giấy phép CC BY-SA.
2. **Làm nhóm A ngay thành một PR nhỏ không**, gồm quyết định mở index `/terms`, `/sources` (A5).
3. **Chủ dự án làm B1 (GSC) trước** để có dữ liệu từ khóa thật cho quyết định 1.
