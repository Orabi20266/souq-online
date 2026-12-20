# سوق أونلاين (Souq Online)

منصة MVP عربية (RTL) لسوق متعدد المتاجر مع تجربة تصفح منتجات سريعة وتجربة توصيل جغرافي من الأقرب إلى الأبعد.

> نسخة واجهة أمامية تفاعلية (React + TypeScript + Vite) ببيانات تجريبية ومحاكاة كاملة للتدفقات. مصممة كأساس قابل للربط مع Backend (NestJS + PostgreSQL/PostGIS).

## أبرز ما يقدمه المشروع

- **Feed للمنتجات فقط** (Product-first): بطاقة منتج قابلة للشراء (صورة، سعر، متجر، إعجاب، حفظ، إضافة للسلة، زيارة المتجر) بدون محتوى اجتماعي عشوائي.
- **ترتيب ديناميكي**: الأكثر طلباً / الأكثر إعجاباً / الأقرب / الأحدث.
- **خوارزمية ترتيب** تعتمد تطبيع الإشارات (طلبات/إعجابات/مشاهدات/حداثة) + تنويع يمنع هيمنة متجر واحد.
- **لوحة تاجر**: إدارة المنتجات (إضافة/تعديل/حذف) وإدارة الطلبات وتغيير حالاتها.
- **توصيل جغرافي**: قائمة طلبات جاهزة للسائق مرتبة من الأقرب إلى الأبعد حسب مسافة Haversine من موقع السائق إلى نقطة الاستلام.
- **منع القبول المزدوج (Atomic claim)**: قبول الطلب لا ينجح إلا إذا كان `ready_for_pickup` وبدون `courier_id` (محاكاة منطق `UPDATE ... WHERE courier_id IS NULL`).
- **KYC للسائق**: إرسال بيانات الهوية ومراجعتها من لوحة المدير (اعتماد/رفض).
- **لوحة مدير**: مؤشرات GMV/الطلبات/المتاجر + مراجعة KYC + متابعة الطلبات.
- **عربي بالكامل + RTL + تصميم متجاوب (Mobile-first)**.
- **حفظ الحالة محلياً** عبر `localStorage` لتجربة التدفق end-to-end.

## الأدوار والتدفقات

| الدور | ما يمكنه فعله |
|---|---|
| المشتري | تصفح الـ Feed، فلترة/فرز، إعجاب/حفظ، سلة، إنشاء طلب (COD/محفظة)، تتبع الحالة |
| التاجر | إضافة/تعديل منتجات، استقبال الطلبات، قبول/تجهيز/جاهز للاستلام، متابعة الإحصائيات |
| السائق | رفع KYC، تفعيل التوفر، رؤية الطلبات الأقرب، قبول طلب ذري، تحديث (تم الاستلام/في الطريق/تم التسليم) |
| المدير | اعتماد/رفض KYC، متابعة المتاجر والطلبات والمؤشرات |

> للتجربة السريعة: بدّل "عرض التطبيق كـ" من أعلى الصفحة بين الأدوار.

## التقنيات

- React 18 + TypeScript
- Vite
- React Router
- Lucide Icons
- CSS (نظام تصميم مخصص، بدون مكتبة UI ثقيلة)

## التشغيل محلياً

```bash
npm install
npm run dev
```

ثم افتح: `http://localhost:5173`

### أوامر أخرى

```bash
npm run build     # بناء إنتاج (ينشئ dist/404.html تلقائياً)
npm run preview   # معاينة البناء
```

## النشر المجاني على Cloudflare Pages

المشروع جاهز للنشر على Cloudflare Pages بدون شراء دومين:

- **Build command:** `npm run build`
- **Build output:** `dist`
- **اسم المشروع المقترح:** `souq-online`
- الرابط بعد النشر: `https://souq-online.pages.dev` (أو الاسم الذي يختاره Cloudflare إذا كان محجزاً)

طريقتان للنشر:

1. **من لوحة Cloudflare (بدون توكن):** `Workers & Pages → Create → Pages → Connect to Git` واختر مستودع `Orabi20266/souq-online` ثم اضبط أمر البناء والمخرجات أعلاه.
2. **عبر GitHub Actions:** أضف الـ secrets التالية في المستودع:
   - `CLOUDFLARE_API_TOKEN` بصلاحيات `Account → Cloudflare Pages → Edit`
   - `CLOUDFLARE_ACCOUNT_ID`
   ثم يعمل `.github/workflows/deploy-cloudflare.yml` تلقائياً عند كل push إلى `main`.

ملفات مساندة: `wrangler.toml`، `public/_redirects` لتوجيه مسارات SPA، و`public/_headers` لتفعيل CSP وHeaders أمنية على Cloudflare.

> لوحة الإدارة تبقى محلية فقط (`localhost`) ولا تُعرض على الرابط العام; اختصار سطح المكتب هو الطريقة الوحيدة لفتحها.

## هيكل المشروع

```text
src/
  components/    # Layout, ProductCard, Toast
  data/          # seed data (stores/products/orders/couriers)
  lib/           # types, store (state), ranking, geo, format
  pages/         # Feed, Store, Cart, Orders, Vendor, Courier, Admin
  styles/        # app.css (design tokens + base)
public/
  favicon.svg
```

## منطق مهم (MVP)

- **ترتيب المنتجات:** `score_orders = 0.55*norm(orders) + 0.20*norm(likes) + 0.10*norm(CR) + 0.10*recency + 0.05*SQ` (ونفس الفكرة للأكثر إعجاباً). انظر `src/lib/ranking.ts`.
- **الترتيب الجغرافي للسائق:** حساب مسافة Haversine بين موقع السائق ونقطة الاستلام، ثم ترتيب تصاعدي (الأقرب فالأبعد). انظر `src/lib/geo.ts` و `src/pages/CourierPage.tsx`.
- **Atomic claim:** منع سباق قبول الطلب عبر شرط الحالة + عدم وجود سائق مُسند. انظر `claimOrder` في `src/lib/store.tsx`.
- **عداد الإعجاب:** زيادة/نقصان مرة واحدة حسب حالة الإعجاب الحالية للمستخدم.

## خارطة الطريق (للنسخة الإنتاجية)

- Backend: NestJS + PostgreSQL + PostGIS + Prisma
- Auth: OTP هاتف + JWT + RBAC
- Realtime: WebSocket لتتبع الطلب وعروض السائق
- رفع وسائط (صور/فيديو) إلى Object Storage + CDN
- دفع محافظ محلية + تسوية للتجار والسائقين
- إشعارات Push، خرائط حقيقية، ETA عبر Routing API
- اختبارات وحدة/E2E (ترتيب المسافة، منع القبول المزدوج، تدفق الطلب الكامل)

## الترخيص

MIT
