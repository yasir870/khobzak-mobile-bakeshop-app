# خطة التطوير الشاملة

## 1) إصلاح خطأ "فشل في إنشاء رمز التأكيد"
- مراجعة منطق توليد رمز التسليم (`delivery_codes`) في `DriverApp.tsx` وسياسات RLS.
- التأكد من أن السائق المصادق عليه لديه صلاحية INSERT في `delivery_codes` لطلبه فقط.
- إصلاح السياسة أو الكود (الأرجح: تحديث السياسة لتسمح للسائق صاحب الطلب بإنشاء الرمز، أو تحويل التوليد إلى دالة `SECURITY DEFINER` باسم `generate_delivery_code(order_id)`).

## 2) قفل لوحة المشرف على بريد واحد
- جعل `yh572831@gmail.com` المشرف الوحيد:
  - إضافة دور `admin` له في `user_roles` عبر migration.
  - في `AdminDashboard.tsx`: التحقق من البريد + الدور معاً قبل عرض اللوحة.
  - إخفاء أي روابط/أزرار إدارية من واجهات الزبون والسائق والمخبز (مراجعة `CustomerDashboard`, `DriverApp`, `BakeryApp`).
- توسيع `admin-manage-users` ليدعم:
  - تجميد/إلغاء تجميد سائق (حقل `suspended boolean` على `drivers`).
  - تغيير كلمة مرور أي سائق (موجود جزئياً).
- إضافة قسم "إدارة صفحات التطبيق" داخل لوحة المشرف:
  - جدول `app_pages(slug, title, content_ar, updated_at)` مع صفحتي `about` و `privacy`.
  - تحرير من اللوحة، والصفحات العامة `/about` و `/privacy` تقرأ من الجدول.

## 3) صفحة إعدادات السائق
- إضافة `DriverSettingsPage.tsx` داخل `DriverApp`:
  - رفع/تغيير الصورة الشخصية إلى bucket `photos` (مسار `drivers/{id}/avatar`).
  - حقل `avatar_url` على `drivers`.
  - تعديل الاسم ورقم الهاتف.
  - تغيير كلمة المرور عبر `supabase.auth.updateUser({ password })`.

## 4) نظام تقييم المخابز
- جدول `bakery_reviews(id, bakery_id, customer_id, rating 1-5, comment, created_at)` + RLS:
  - الزبون يضيف/يعدّل/يحذف تقييمه فقط.
  - القراءة عامة للمصادقين.
- عرض القسم داخل صفحة المخبز (`BreadMenuList` أو ما يقابلها): متوسط النجوم، قائمة التعليقات، نموذج إضافة تقييم.

## 5) سير عمل الطلب (تحسينات على الموجود)
المنطق الأساسي مطبَّق سابقاً. التعديلات المطلوبة:
- عند قبول سائق آخر، يظهر نص الزر: **"تم قبوله من السائق {اسم السائق}"** بدلاً من النص الحالي العام.
  - تعديل `claim_order` ليُرجع `driver_name` أو إضافة `claimed_by_name` يُقرأ من `orders` join `drivers`.
  - تحديث `DriverApp.tsx` لاستخدام الاسم الحقيقي عند Realtime UPDATE.
- بدون أي toast على أحداث القبول من قبل سائق آخر (تأكيد إزالة أي toasts متبقية).
- تأكيد فتح خريطة التتبع التلقائي للزبون عند `in_transit` (موجود) ومحاكاة GPS عند عدم توفر موقع حقيقي.

## 6) Realtime
- تفعيل Realtime على الجداول الجديدة: `app_pages` (اختياري)، `bakery_reviews`، `drivers` (لتحديث الصورة/التجميد).

## القسم التقني (للمطورين)
**Migrations:**
- `drivers`: إضافة `avatar_url text`, `suspended boolean default false`.
- `delivery_codes`: مراجعة policies، أو دالة `generate_delivery_code(_order_id bigint)` `SECURITY DEFINER` تتحقق من `driver_id` المسند للطلب ثم تُدخل الرمز.
- `app_pages` + GRANT + RLS (قراءة عامة، كتابة admin فقط).
- `bakery_reviews` + GRANT + RLS.
- `INSERT INTO user_roles` للبريد المحدد (بعد قراءة `auth.users.id`).
- تعديل `claim_order` لإرجاع `{success, driver_name}` (JSON) أو استخدام join مباشر في الـ realtime payload.

**Frontend:**
- توسيع `AdminDashboard.tsx`: تبويبات (السائقون، المخابز، صفحات التطبيق)، أزرار تجميد/إلغاء تجميد.
- `DriverApp.tsx`: تبويب/زر "الإعدادات" + عرض اسم السائق في نص الزر المعطل.
- `BakeryDetailPage` (أو مكان عرض منتجات المخبز): قسم التقييمات.
- منع تسجيل دخول السائق المُجمَّد (فحص `suspended` بعد signIn، تسجيل خروج فوري مع رسالة).
- صفحات `About` و `Privacy` تجلب المحتوى من `app_pages`.

**ملاحظات:**
- البريد `yh572831@gmail.com` يجب أن يملك حساباً مسجلاً مسبقاً ليتم تعيين دور admin له. سأضع migration شرطية تستخرج id من `auth.users` إن وُجد.

هل أبدأ التنفيذ؟