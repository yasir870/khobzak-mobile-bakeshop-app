
-- Seed the 4 demo bakeries into the bakeries table so the admin can manage them.
INSERT INTO public.bakeries (name, phone, address, logo_url, approved)
SELECT * FROM (VALUES
  ('مخبز خبزك الذهبي', NULL, NULL, 'https://lakvfrohnlinfcqfwkqq.supabase.co/storage/v1/object/public/photos//A_logo_on_a_grid-patterned_beige_background_featur.png', true),
  ('مخبز السنابل', NULL, NULL, 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&q=80', true),
  ('مخبز الفرات', NULL, NULL, 'https://images.unsplash.com/photo-1555507036-ab1f4038024a?w=400&q=80', true),
  ('مخبز بغداد', NULL, NULL, 'https://images.unsplash.com/photo-1517433367423-c7e5b0f35086?w=400&q=80', true)
) AS v(name, phone, address, logo_url, approved)
WHERE NOT EXISTS (SELECT 1 FROM public.bakeries b WHERE b.name = v.name);
