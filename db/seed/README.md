# Datos sintéticos

Todo lo de esta carpeta se genera con `db/generator/generar.py` (semilla 42). **No hay datos reales.**

- `seed.sql`: lo carga Postgres al crear el contenedor (`db/init/02_semilla.sql`). Las fechas son relativas a `now()`, así que la demo siempre tiene datos del mes anterior.
- `csv/`: las mismas tablas en CSV, para revisarlas o usarlas en otra herramienta.
- `ejemplos/asistencia.csv` y `ejemplos/pruebas.csv`: archivos de ejemplo para `POST /import/csv`.

Contenido: 3 entidades (A débil en *contener*, B en *solucionar*, C en *reaccionar*), 200 cuidadores, un líder (id 201) y la Dirección de Calidad (id 202). El cuidador demo es el id 1.

Para regenerar (sin Python instalado):

```powershell
docker run --rm -v "${PWD}/db:/db" python:3.12-slim python /db/generator/generar.py --out /db/seed
```

Luego recrea la base: `docker compose down -v; docker compose up --build`.
