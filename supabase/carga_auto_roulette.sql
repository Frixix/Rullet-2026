-- Trae las tiradas de Auto Roulette directo desde GitHub, sin llaves ni archivos.
-- El enlace apunta a una versión fija: nadie puede cambiar los datos después.
create extension if not exists http with schema extensions;
create schema if not exists carga; -- fuera de la API pública

create or replace function carga.auto_roulette(p_desde date, p_hasta date) returns bigint
language plpgsql set search_path = '' as $$
declare
  base constant text := 'https://raw.githubusercontent.com/shunyaozheng7-boop/roulette-dashboard/e4feaf07c0cd303cc356d83736ec7ebf4a4ca516/data/';
  ruleta smallint := (select id from public.ruletas where clave = 'auto-roulette');
  d date; r record; n bigint; total bigint := 0;
begin
  for d in select (x ->> 'day')::date from jsonb_array_elements((extensions.http_get(base || 'days.json')).content::jsonb -> 'days') x
           where (x ->> 'day')::date between p_desde and p_hasta order by 1 loop
    select * into r from extensions.http_get(base || 'rounds/' || d || '.json');
    if r.status <> 200 then raise exception 'No se pudo leer %: HTTP %', d, r.status; end if;
    insert into public.tiradas (ruleta_id, numero, sesion, orden, dia, hora)
    select ruleta, (f.v ->> 1)::smallint, to_char(d, 'YYYYMMDD')::int, f.p, d, to_timestamp(lpad(f.v ->> 0, 6, '0'), 'HH24MISS')::time
    from jsonb_array_elements(r.content::jsonb -> 'rows') with ordinality as f (v, p)
    where (f.v ->> 2) = '0' and (f.v ->> 1)::int between 0 and 36
    on conflict do nothing;
    get diagnostics n = row_count;
    total := total + n;
  end loop;
  return total;
end $$;
revoke all on schema carga from public;
revoke all on function carga.auto_roulette(date, date) from public;

-- Un tramo por consulta, para no pasar el límite de tiempo:
-- select carga.auto_roulette('2025-12-01', '2026-01-31');
-- Al terminar: drop schema carga cascade; drop extension http;
