# معمارية سوق أونلاين (MVP)

## المكونات
- **الواجهة (هذا المستودع):** React + TypeScript + Vite، RTL عربي، حالة محلية (localStorage) لمحاكاة التدفق.
- **الخلفية المستهدفة (Production):** NestJS/Django + PostgreSQL + PostGIS + Redis + WebSocket + Object Storage/CDN.

## الكيانات الأساسية
- `Users` (أدوار: customer/vendor/courier/admin)
- `Stores` (تابع لتاجر + فئة + موقع)
- `Categories` (هرمية)
- `Products` + `Product_Media`
- `Product_Likes` (فريد user+product)
- `Orders` + `Order_Items` + `Order_Status_History`
- `Couriers` + `Courier_Verifications` (KYC)
- `Locations` (PostGIS geography point)

## خوارزمية ترتيب الـ Feed
إشارات: الطلبات `O`، الإعجابات `L`، المشاهدات/التحويل `CR`، الحداثة `R`، جودة المتجر `SQ`.

- `score_orders = 0.55*norm(O) + 0.20*norm(L) + 0.10*norm(CR) + 0.10*R + 0.05*SQ`
- `score_likes  = 0.55*norm(L) + 0.20*norm(O) + 0.10*norm(CR) + 0.10*R + 0.05*SQ`
- `norm(x)=log(1+x)/log(1+p95(x))`, `recency=exp(-age_hours/72)`
- تنويع: حد أقصى 2 منتج من نفس المتجر ضمن نافذة 10 بطاقات.

## خوارزمية التوصيل (الأقرب → الأبعد)
1. السائق يحدّث موقعه (lat/lng).
2. جلب الطلبات `ready_for_pickup` بدون `courier_id` ضمن نصف القطر.
3. حساب المسافة `ST_Distance(courier.geog, pickup.geog)` (MVP: Haversine).
4. ترتيب تصاعدي بالمسافة ثم الأقدم.

### منع القبول المزدوج (Atomic)
```sql
UPDATE orders
SET courier_id=:courierId, status='courier_assigned'
WHERE id=:orderId AND courier_id IS NULL AND status='ready_for_pickup';
-- affected_rows = 0 => "الطلب لم يعد متاحاً"
```

## حالات الطلب
`pending → accepted_by_store → preparing → ready_for_pickup → courier_assigned → picked_up → on_the_way → delivered` (+ `cancelled`).

## أمان وتشغيل (Production)
- OTP + JWT + RBAC.
- تشفير/وصول مقيد لصور الهوية KYC + سجل تدقيق.
- Idempotency للعدادات والأحداث.
- Rate limiting على الإعجاب/تحديث الموقع.
- Source of truth للحالات: قاعدة البيانات.
