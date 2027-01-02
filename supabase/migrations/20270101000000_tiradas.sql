-- Base de tiradas de la ruleta.
-- Lectura pública solo de las fuentes que permiten publicar. Nadie escribe desde la app:
-- las cargas se hacen con supabase/cargar.mjs y una llave secreta.

create table public.fuentes (
  id smallint generated always as identity primary key,
  nombre text not null unique,
  url text not null,
  licencia text not null,
  atribucion text not null,
  publicable boolean not null default false -- false: no sale del proyecto
);

-- Una fila por ruleta física. Si cambian la rueda, se crea otra.
create table public.ruletas (
  id smallint generated always as identity primary key,
  fuente_id smallint not null references public.fuentes (id),
  clave text not null unique,
  nombre text not null,
  tipo text not null check (tipo in ('europea', 'americana')),
  modalidad text check (modalidad in ('en vivo', 'casino físico')), -- null si no se sabe
  la_partage boolean not null default false, -- devuelve la mitad a color si sale 0
  paga smallint check (paga between 1 and 35), -- pago de un número; null si no está comprobado
  zona_horaria text not null default 'UTC' -- la del día y la hora de sus tiradas
);
create index ruletas_fuente on public.ruletas (fuente_id);

-- numero: 0 a 36, y 37 es el doble cero. sesion: el día como AAAAMMDD, o el número de
-- sesión si no se sabe la fecha. orden: posición dentro de la sesión, desde 1.
create table public.tiradas (
  ruleta_id smallint not null references public.ruletas (id),
  numero smallint not null check (numero between 0 and 37),
  sesion integer not null,
  orden integer not null check (orden > 0),
  dia date,
  hora time(0),
  primary key (ruleta_id, sesion, orden) -- cargar dos veces lo mismo no duplica
);

-- Conteos que publica la fuente cuando no da cada tirada. dias: cuántos días cubre.
create table public.lecturas (
  ruleta_id smallint not null references public.ruletas (id),
  fecha date not null,
  dias smallint not null check (dias > 0),
  numero smallint not null check (numero between 0 and 37),
  veces integer not null check (veces >= 0),
  primary key (ruleta_id, fecha, dias, numero)
);

-- Orden real de los números en el cilindro
create table public.cilindros (
  tipo text not null check (tipo in ('europea', 'americana')),
  posicion smallint not null,
  numero smallint not null,
  primary key (tipo, posicion),
  unique (tipo, numero)
);

alter table public.lecturas enable row level security;
alter table public.cilindros enable row level security;
alter table public.fuentes enable row level security;
alter table public.ruletas enable row level security;
alter table public.tiradas enable row level security;

create policy "fuentes publicables" on public.fuentes for select to anon, authenticated using (publicable);
create policy "ruletas publicables" on public.ruletas for select to anon, authenticated
  using (exists (select 1 from public.fuentes f where f.id = fuente_id and f.publicable));
create policy "tiradas publicables" on public.tiradas for select to anon, authenticated
  using (ruleta_id in (select r.id from public.ruletas r join public.fuentes f on f.id = r.fuente_id where f.publicable));

create policy "lecturas publicables" on public.lecturas for select to anon, authenticated
  using (ruleta_id in (select r.id from public.ruletas r join public.fuentes f on f.id = r.fuente_id where f.publicable));
create policy "cilindros visibles" on public.cilindros for select to anon, authenticated using (true);

revoke all on public.fuentes, public.ruletas, public.tiradas, public.lecturas, public.cilindros from anon, authenticated;
grant select on public.fuentes, public.ruletas, public.tiradas, public.lecturas, public.cilindros to anon, authenticated;
grant select, insert, update, delete on public.fuentes, public.ruletas, public.tiradas, public.lecturas, public.cilindros to service_role;

-- Lo que necesita el detector: cuántas veces salió cada número
create function public.conteos(p_ruleta text, p_desde date default null, p_hasta date default null)
returns table (numero smallint, veces bigint)
language sql stable security invoker set search_path = ''
as $$
  select t.numero, count(*)
  from public.tiradas t
  where t.ruleta_id = (select r.id from public.ruletas r where r.clave = p_ruleta)
    and (p_desde is null or t.dia >= p_desde)
    and (p_hasta is null or t.dia <= p_hasta)
  group by t.numero order by t.numero;
$$;
revoke execute on function public.conteos(text, date, date) from public;
grant execute on function public.conteos(text, date, date) to anon, authenticated, service_role;

insert into public.cilindros (tipo, posicion, numero)
select 'europea', p - 1, n from unnest(array[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26]) with ordinality as t (n, p)
union all
select 'americana', p - 1, n from unnest(array[0,28,9,26,30,11,7,20,32,17,5,22,34,15,3,24,36,13,1,37,27,10,25,29,12,8,19,31,18,6,21,33,16,4,23,35,14,2]) with ordinality as t (n, p);

-- ── CLASIFICACIÓN ──
-- ventaja_normal: lo que deja un número en esa ruleta si está sana.
-- mejor_caso: lo que dejaría la mayor inclinación que los datos todavía permiten (99 %).
-- Un mejor_caso positivo NO es una ventaja hallada. Sin pago comprobado se supone 35 a 1,
-- que suele ser optimista. No cuenta los multiplicadores de ruletas como Lightning.
-- Solo mide inclinación; el veredicto completo lo da docs/veredicto.js.
create view public.clasificacion with (security_invoker = true) as
with ultima as (
  select distinct on (ruleta_id) ruleta_id, fecha, dias from public.lecturas order by ruleta_id, fecha desc, dias desc
), conteo as (
  select l.ruleta_id, l.numero, l.veces::bigint as veces from public.lecturas l join ultima using (ruleta_id, fecha, dias)
  where not exists (select 1 from public.tiradas t where t.ruleta_id = l.ruleta_id)
  union all
  select ruleta_id, numero, count(*) from public.tiradas group by ruleta_id, numero
), onda as (
  select r.id, sum(c.veces) as total, k.casillas,
    sqrt(sum(c.veces * cos(2 * pi() * ci.posicion / k.casillas)) ^ 2 + sum(c.veces * sin(2 * pi() * ci.posicion / k.casillas)) ^ 2) as fuerza
  from conteo c
  join public.ruletas r on r.id = c.ruleta_id
  join public.cilindros ci on ci.tipo = r.tipo and ci.numero = c.numero
  cross join lateral (select case r.tipo when 'europea' then 37 else 38 end as casillas) k
  group by r.id, k.casillas
), medida as (
  select *, 2 * fuerza / total as inclinacion, 2 * fuerza / total + 2.33 * sqrt(2.0 / total) as tope,
    2 * fuerza ^ 2 / total as chi, sin(9 * pi() / casillas) / (9 * sin(pi() / casillas)) as media
  from onda
)
select r.clave, r.nombre, r.modalidad, r.tipo, m.total as tiradas, r.paga, r.paga is not null as pago_comprobado, r.la_partage,
  round((100 * m.inclinacion)::numeric, 1) as inclinacion_pct,
  case when m.total < 1000 then 'faltan datos' when m.chi > 16.6 then 'inclinada'
    when m.chi > 12 then 'quizá' else 'no se detecta' end as estado,
  round((100 * ((coalesce(r.paga, 35) + 1.0) / m.casillas - 1))::numeric, 1) as ventaja_normal_pct,
  round((100 * ((coalesce(r.paga, 35) + 1.0) / m.casillas * (1 + m.tope * m.media) - 1))::numeric, 1) as mejor_caso_pct
from medida m join public.ruletas r on r.id = m.id
order by mejor_caso_pct desc;
revoke all on public.clasificacion from anon, authenticated;
grant select on public.clasificacion to anon, authenticated, service_role;
