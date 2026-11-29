-- Six more collectibles for the collection screen (art: docs/ART_SPEC.md).
-- Per-rarity weights match the existing ones, so the chance of each rarity is
-- unchanged (common 68%, rare 27%, epic 4%, legendary 0.7%); only the number
-- of distinct items grows.
insert into public.collectible_defs (id, name, rarity, weight) values
  ('eraser_mimic',    '지우개 미믹',     'common',    50),
  ('coffee_sprite',   '커피 정령',       'common',    50),
  ('lamp_wisp',       '스탠드 도깨비불', 'rare',      20),
  ('bookworm_knight', '책벌레 기사',     'rare',      20),
  ('clock_titan',     '시계탑 거인',     'epic',       6),
  ('crown_pass',      '합격의 왕관',     'legendary',  1)
on conflict (id) do nothing;
