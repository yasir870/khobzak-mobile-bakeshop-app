## الهدف
ضبط سير عمل الطلب بحيث:
1. الزبون ينشئ الطلب → يصل للمخبز فقط (Pending_Restaurant).
2. المخبز يقبل → يُبث الطلب لكل السائقين (Preparing).
3. أول سائق يقبل يفوز، والبقية يرون الزر معطّل بنص "تم قبوله من سائق آخر" ثم يختفي.
4. المخبز يضغط "جاهز للتوصيل" → الحالة In_Transit وتفتح خريطة التتبع تلقائياً لدى الزبون.
5. كل الواجهات الثلاث تتحدث لحظياً عبر Supabase Realtime بدون إعادة تحميل.

## التغييرات في قاعدة البيانات (migration)
- إضافة عمود `bakery_id BIGINT REFERENCES public.bakeries(id)` على جدول `orders`، مع فهرس.
- توحيد قيم `status` على: `pending_restaurant`, `preparing`, `in_transit`, `delivered`, `rejected`, `received`.
  - تحويل البيانات الحالية: `pending`→`pending_restaurant`، `on_the_way`→`in_transit`.
- تحديث/إضافة سياسات RLS على `orders`:
  - المخبز يرى/يحدّث طلبات `bakery_id` التي يملكها فقط.
  - السائق يرى الطلبات بحالة `preparing` غير المسندة + طلباته المسندة له.
  - الزبون يرى طلباته فقط.
- إضافة دالة `claim_order(order_id)` بـ SECURITY DEFINER تنفّذ:
  `UPDATE orders SET driver_id=:me WHERE id=:order_id AND driver_id IS NULL AND status='preparing'` وترجع true/false.
  هذا يضمن قاعدة "أول سائق فقط" ذرياً.
- التأكد من تفعيل Realtime على `orders` (`ALTER PUBLICATION supabase_realtime ADD TABLE public.orders`).

## التغييرات في الواجهات

### الزبون (`CheckoutPage`, `OrderTrackingModal`, `OrdersDialog`, `CustomerDashboard`)
- عند إنشاء الطلب: تمرير `bakery_id` (من المنتج/السلة) و `status='pending_restaurant'`.
- اشتراك Realtime على طلبات الزبون: عند تغيّر الحالة إلى `in_transit` فتح `OrderTrackingModal` تلقائياً.
- تحديث خرائط النصوص/الألوان للحالات الجديدة.

### المخبز (`BakeryApp`)
- استعلام الطلبات مفلتر بـ `bakery_id = bakery.id` فقط.
- اشتراك Realtime على `orders` بفلتر `bakery_id=eq.<id>`.
- زرّان لكل طلب:
  - "قبول الطلب" (يظهر عند `pending_restaurant`) → يحدّث الحالة إلى `preparing`.
  - "جاهز للتوصيل" (يظهر عند `preparing`) → يحدّث الحالة إلى `in_transit`.

### السائق (`DriverApp`)
- قائمة "الطلبات المتاحة" = `status='preparing' AND driver_id IS NULL`.
- اشتراك Realtime على `orders`:
  - INSERT/UPDATE حيث status أصبح `preparing` ولا سائق → إضافة للقائمة.
  - UPDATE حيث `driver_id` صار غير null → إن كان السائق الحالي: نقل للطلبات النشطة. إن كان غيره: تعطيل زر هذا الطلب فوراً ثم إزالته من القائمة. بدون أي Toast.
- زر "قبول الطلب" يستدعي RPC `claim_order`. إن أعاد false: تعطيل الزر مع نص "تم قبوله من سائق آخر" ثم إزالة الطلب بعد ثانية.

## التحقق
- بناء ناجح + تجربة يدوية لتدفق طلب واحد عبر الأدوار الثلاثة في علامتي تبويب.

## ملاحظات تقنية
- لن نلمس edge functions في هذه الخطوة.
- السلة الحالية مرتبطة بمخبز واحد (شاشة قائمة الخبز لمخبز واحد) لذلك `bakery_id` معروف عند الـ checkout.
- الـ Realtime channels تبقى خاصة (private) كما هو معتمد سابقاً.
