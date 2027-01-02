-- 27 mesas de Pragmatic Play, tirada por tirada (octubre de 2026), leídas desde GitHub.
-- Ese repositorio no declara licencia: los datos entran como PRIVADOS y no se copian aquí.
-- Corre antes carga_auto_roulette.sql, que activa la extensión http.
insert into public.fuentes (nombre, url, licencia, atribucion, publicable)
values ('Muestra Pragmatic', 'https://github.com/fikretabi034-art/verilerr', 'Sin licencia declarada', 'Uso privado', false)
on conflict (nombre) do nothing;

with mesas (id, nombre) as (values
  ('yqpz3ichst2xg439', 'Roulette Macao'),
  ('fl9knouu0yjez2wi', 'Speed Roulette 1'),
  ('megaroulette3k01', 'Mega Roulette 3000 (muestra)'),
  ('t4jzencinod6iqwi', 'Ruleta rusa (idioma)'),
  ('megaroulettbba91', 'Fortune Roulette (muestra)'),
  ('megar0ul3tt3trk1', 'Mega Roulette turca'),
  ('r20speedrtwo201s', 'Speed Roulette 2'),
  ('381rwkr381korean', 'Ruleta coreana'),
  ('chroma229rwltr22', 'Roulette 3'),
  ('mrbras531mrbr532', 'Mega Roulette brasileña'),
  ('geogamingh2rw545', 'VIP Roulette'),
  ('lucky6roulettea3', 'Lucky 6 Roulette (muestra)'),
  ('rwbrzportrwa16rg', 'Ruleta brasileña'),
  ('cosproulttf8s6sr', 'Speed Roulette Latina'),
  ('g03y1t9vvuhrfytl', 'Roulette 1'),
  ('roulerw234rwl292', 'Roulette Latina'),
  ('1hl65ce1lxuqdrkr', 'Mega Roulette (muestra)'),
  ('romania233rwl291', 'Ruleta rumana'),
  ('s2x6b4jdeqza2ge2', 'Ruleta alemana'),
  ('5kvxlw4c1qm3xcyn', 'Roulette 2 Extra Time'),
  ('ar25vipautorw251', 'VIP Auto Roulette'),
  ('5bzl2835s5ruvweg', 'Auto Roulette de Pragmatic'),
  ('25irclas25imrcrw', 'Immersive Roulette Deluxe'),
  ('frenchroulette01', 'Francesa con La Partage'),
  ('1hl323e1lxuqdrkr', 'Auto Mega Roulette (muestra)'),
  ('crystalroul00001', 'Crystal Roulette'),
  ('p8l1j84prrmxzyic', 'Ruleta turca')
), nuevas as (
  insert into public.ruletas (fuente_id, clave, nombre, tipo, modalidad, la_partage)
  select f.id, 'pragmatic-' || m.id, m.nombre, 'europea', 'en vivo', m.id = 'frenchroulette01'
  from mesas m join public.fuentes f on f.nombre = 'Muestra Pragmatic'
  on conflict (clave) do update set nombre = excluded.nombre returning id, clave
), crudo as (
  select n.id, extensions.http_get('https://raw.githubusercontent.com/fikretabi034-art/verilerr/d7d1410199d01768c639ec5f94e992c82522082e/table_long_archive_'
    || replace(n.clave, 'pragmatic-', 'pragmatic_') || '.json') as r from nuevas n
)
insert into public.tiradas (ruleta_id, numero, sesion, orden)
-- El archivo va de la más nueva a la más vieja: se le da la vuelta
select c.id, v.n::smallint, 20261005, jsonb_array_length((c.r).content::jsonb -> 'results_newest_first') - v.p + 1
from crudo c cross join lateral jsonb_array_elements_text((c.r).content::jsonb -> 'results_newest_first') with ordinality as v (n, p)
where (c.r).status = 200 and v.n::int between 0 and 36
on conflict do nothing;
