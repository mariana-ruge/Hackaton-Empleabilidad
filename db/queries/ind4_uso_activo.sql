-- Indicador 4 · Uso activo
-- personas con acceso que usan la solución al menos una vez en el periodo / total con acceso × 100.
-- "Con acceso" = cuidador que aceptó el consentimiento. Parámetros: $1 desde, $2 hasta, $3 entidad_id
SELECT c.entidad_id,
       COUNT(*)::int AS n,
       COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM evento e
         WHERE e.cuidador_id = c.id
           AND e.tipo IN ('acceso', 'practica', 'consulta')
           AND e.fecha >= $1::timestamptz AND e.fecha < $2::timestamptz
       ))::int AS activos,
       ROUND(100.0 * COUNT(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM evento e
         WHERE e.cuidador_id = c.id
           AND e.tipo IN ('acceso', 'practica', 'consulta')
           AND e.fecha >= $1::timestamptz AND e.fecha < $2::timestamptz
       )) / NULLIF(COUNT(*), 0), 1)::float AS valor
FROM cuidador c
WHERE c.rol = 'cuidador' AND c.consentimiento
  AND ($3::int IS NULL OR c.entidad_id = $3::int)
GROUP BY c.entidad_id
ORDER BY c.entidad_id;
