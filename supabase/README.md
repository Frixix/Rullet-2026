# Base de datos de tiradas

Preparada y probada en una base local. Todavía no está en Supabase.

1. Crea un proyecto **nuevo** en Supabase. No uses el del colegio: guarda datos de estudiantes.
2. Aplica `migrations/20270101000000_tiradas.sql`.
3. Carga las tiradas con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` en el entorno:

```bash
git clone --depth 1 https://github.com/shunyaozheng7-boop/roulette-dashboard
node supabase/cargar.mjs auto-roulette roulette-dashboard/data/rounds --probar   # solo cuenta
node supabase/cargar.mjs auto-roulette roulette-dashboard/data/rounds
```

La llave secreta nunca va en el código ni en `docs/`, que es público. Los datos de Auto Roulette son de LiveCasinoData.com (CC BY 4.0): hay que mostrar ese crédito donde se usen.
