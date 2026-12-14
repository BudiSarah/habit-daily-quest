INSERT INTO public.limited_banners (
  name,
  rate_up_item_id,
  start_date,
  end_date,
  is_active
)
SELECT
  'Launch Matrix Banner',
  'ssr_matrix',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP + INTERVAL '30 days',
  TRUE
WHERE NOT EXISTS (
  SELECT 1
  FROM public.limited_banners
  WHERE name = 'Launch Matrix Banner'
);