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
  paga smallint check (paga between 1 and 35), -- pago de un número; null si no está comprobado
  zona_horaria text not null default 'UTC' -- la del día y la hora de sus tiradas
);
create index ruletas_fuente on public.ruletas (fuente_id);

-- numero: 0 a 36, y 37 es el doble cero. orden: posición dentro del día, desde 1.
create table public.tiradas (
  ruleta_id smallint not null references public.ruletas (id),
  numero smallint not null check (numero between 0 and 37),
  orden integer not null check (orden > 0),
  dia date not null,
  hora time(0),
  primary key (ruleta_id, dia, orden) -- cargar dos veces lo mismo no duplica
);

alter table public.fuentes enable row level security;
alter table public.ruletas enable row level security;
alter table public.tiradas enable row level security;

create policy "fuentes publicables" on public.fuentes for select to anon, authenticated using (publicable);
create policy "ruletas publicables" on public.ruletas for select to anon, authenticated
  using (exists (select 1 from public.fuentes f where f.id = fuente_id and f.publicable));
create policy "tiradas publicables" on public.tiradas for select to anon, authenticated
  using (ruleta_id in (select r.id from public.ruletas r join public.fuentes f on f.id = r.fuente_id where f.publicable));

revoke all on public.fuentes, public.ruletas, public.tiradas from anon, authenticated;
grant select on public.fuentes, public.ruletas, public.tiradas to anon, authenticated;
grant select, insert, update, delete on public.fuentes, public.ruletas, public.tiradas to service_role;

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

insert into public.fuentes (nombre, url, licencia, atribucion, publicable) values
  ('LiveCasinoData', 'https://livecasinodata.com/research-api', 'CC BY 4.0', 'Datos: LiveCasinoData.com (CC BY 4.0)', true),
  ('CasinoDrop', 'https://casinodrop.com/tracker/', 'CC BY 4.0', 'Datos: casinodrop.com (CC BY 4.0)', true),
  ('Mis tiradas', 'https://github.com/Frixix/Rullet-2026', 'Propia', 'Tiradas anotadas por el autor', false);

insert into public.ruletas (fuente_id, clave, nombre, tipo, modalidad, paga, zona_horaria)
select f.id, v.clave, v.nombre, v.tipo, v.modalidad, v.paga, v.zona
from (values
  ('LiveCasinoData', 'auto-roulette', 'Auto Roulette', 'europea', 'en vivo', 35, 'Etc/GMT-8'),
  ('CasinoDrop', 'lightning-roulette', 'Lightning Roulette', 'europea', 'en vivo', 29, 'UTC'),
  ('Mis tiradas', 'mis-tiradas-2021', 'Mis tiradas de 2021', 'americana', null, null, 'America/Bogota')
) as v (fuente, clave, nombre, tipo, modalidad, paga, zona)
join public.fuentes f on f.nombre = v.fuente;
