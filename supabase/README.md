# Base de datos de tiradas

Preparada y probada en una base local. Todavía no está en Supabase.

1. Crea un proyecto **nuevo** en Supabase. No uses el del colegio: guarda datos de estudiantes.
2. En el editor SQL, corre en orden:
   - `migrations/20270101000000_tiradas.sql`: tablas, permisos y clasificación.
   - `datos.sql`: las 16 ruletas del radar y las 1.749 tiradas de 2021 (privadas).
   - `carga_auto_roulette.sql`: trae 479.731 tiradas desde GitHub. Al final trae cómo llamarla por tramos.
   - `carga_pragmatic.sql`: 36.974 tiradas de 27 mesas de Pragmatic, privadas porque su fuente no declara licencia.
3. Revisa el resultado: `select * from clasificacion;`

Para sumar tiradas nuevas desde un computador, con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en el entorno:

```bash
node supabase/cargar.mjs auto-roulette <carpeta con AAAA-MM-DD.json>
```

La llave secreta nunca va en el código ni en `docs/`, que es público. Los datos de Auto Roulette son de LiveCasinoData.com (CC BY 4.0): hay que mostrar ese crédito donde se usen.
