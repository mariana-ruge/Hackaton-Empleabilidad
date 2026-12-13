-- Indicador 3 · Recordación a 3 meses
-- encuestados que identifican bien al menos un aprendizaje / total que responde × 100.
-- Parámetros: $1 desde, $2 hasta, $3 entidad_id
WITH por_persona AS (
  SELECT r.cuidador_id, c.entidad_id, BOOL_OR(r.correcta) AS recuerda
  FROM recordacion_respuesta r
  JOIN cuidador c ON c.id = r.cuidador_id
  WHERE r.fecha >= $1::timestamptz AND r.fecha < $2::timestamptz
    AND ($3::int IS NULL OR c.entidad_id = $3::int)
  GROUP BY r.cuidador_id, c.entidad_id
)
SELECT entidad_id,
       COUNT(*)::int AS n,
       COUNT(*) FILTER (WHERE recuerda)::int AS recuerdan,
       ROUND(100.0 * COUNT(*) FILTER (WHERE recuerda) / NULLIF(COUNT(*), 0), 1)::float AS valor
FROM por_persona
GROUP BY entidad_id
ORDER BY entidad_id;
