-- Indicador 2 · Cuidadores recurrentes
-- certificados este año con al menos una certificación anterior / total certificados este año × 100.
-- "Este año" = año de $1. Parámetros: $1 desde, $2 hasta, $3 entidad_id
WITH anio AS (
  SELECT EXTRACT(YEAR FROM $1::timestamptz)::int AS a, $2::timestamptz AS _hasta
),
este AS (
  SELECT DISTINCT ce.cuidador_id, c.entidad_id
  FROM certificacion ce
  JOIN cuidador c ON c.id = ce.cuidador_id, anio
  WHERE ce.anio = anio.a
    AND ($3::int IS NULL OR c.entidad_id = $3::int)
)
SELECT e.entidad_id,
       COUNT(*)::int AS n,
       COUNT(*) FILTER (
         WHERE EXISTS (SELECT 1 FROM certificacion prev, anio
                       WHERE prev.cuidador_id = e.cuidador_id AND prev.anio < anio.a)
       )::int AS recurrentes,
       ROUND(100.0 * COUNT(*) FILTER (
         WHERE EXISTS (SELECT 1 FROM certificacion prev, anio
                       WHERE prev.cuidador_id = e.cuidador_id AND prev.anio < anio.a)
       ) / NULLIF(COUNT(*), 0), 1)::float AS valor
FROM este e
GROUP BY e.entidad_id
ORDER BY e.entidad_id;
