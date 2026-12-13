-- Promedio por eje de las prácticas de cada entidad en el periodo.
-- Parámetros: $1 desde, $2 hasta, $3 entidad_id
SELECT c.entidad_id,
       COUNT(DISTINCT p.cuidador_id)::int     AS n,
       COUNT(*)::int                          AS practicas,
       ROUND(AVG(p.hacer)::numeric, 2)::float      AS hacer,
       ROUND(AVG(p.contener)::numeric, 2)::float   AS contener,
       ROUND(AVG(p.solucionar)::numeric, 2)::float AS solucionar,
       ROUND(AVG(p.reaccionar)::numeric, 2)::float AS reaccionar
FROM practica p
JOIN cuidador c ON c.id = p.cuidador_id
WHERE p.fecha >= $1::timestamptz AND p.fecha < $2::timestamptz
  AND ($3::int IS NULL OR c.entidad_id = $3::int)
GROUP BY c.entidad_id
ORDER BY c.entidad_id;
