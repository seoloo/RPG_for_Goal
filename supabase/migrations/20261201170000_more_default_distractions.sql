-- More default distractions: Korean OTT, communities/SNS and popular PC games.
-- Web keys match packages/core/src/tracking/app-key.ts (browser title hints);
-- game keys are the lower-cased executable names the PC agent reports.
-- Adding a distraction tightens the rules, so it applies at once (same as
-- set_app_rule). A user's own rule for the same key still wins.

insert into public.default_app_rules (app_key, category) values
  -- OTT
  ('web:tving', 'distraction'),
  ('web:wavve', 'distraction'),
  ('web:coupangplay', 'distraction'),
  ('web:disneyplus', 'distraction'),
  ('web:watcha', 'distraction'),
  ('web:laftel', 'distraction'),
  -- Communities / SNS
  ('web:dcinside', 'distraction'),
  ('web:fmkorea', 'distraction'),
  ('web:facebook', 'distraction'),
  ('web:threads', 'distraction'),
  -- PC games and launchers
  ('win:valorant.exe', 'distraction'),
  ('win:valorant-win64-shipping.exe', 'distraction'),
  ('win:riotclientux.exe', 'distraction'),
  ('win:overwatch.exe', 'distraction'),
  ('win:maplestory.exe', 'distraction'),
  ('win:lostark.exe', 'distraction'),
  ('win:tslgame.exe', 'distraction'),
  ('win:epicgameslauncher.exe', 'distraction'),
  ('win:robloxplayerbeta.exe', 'distraction'),
  ('win:genshinimpact.exe', 'distraction')
on conflict (app_key) do update set category = excluded.category;
