-- Indicador 1 · Cambio en satisfacción de los servidores
-- (satisfacción después − antes) / antes × 100, por entidad.
-- Parámetros: $1 desde, $2 hasta (exclusivo), $3 entidad_id (NULL = todas)
WITH base AS (
  SELECT c.entidad_id,
         AVG(p.valor) FILTER (WHERE p.momento = 'antes')   AS antes,
         AVG(p.valor) FILTER (WHERE p.momento = 'despues') AS despues,
         COUNT(DISTINCT p.cuidador_id)                     AS n
  FROM pulso p
  JOIN cuidador c ON c.id = p.cuidador_id
  WHERE p.fecha >= $1::timestamptz AND p.fecha < $2::timestamptz
    AND ($3::int IS NULL OR c.entidad_id = $3::int)
  GROUP BY c.entidad_id
)
SELECT entidad_id,
       n::int,
       ROUND(antes::numeric, 2)   AS antes,
       ROUND(despues::numeric, 2) AS despues,
       ROUND(((despues - antes) / NULLIF(antes, 0) * 100)::numeric, 1)::float AS valor
FROM base
ORDER BY entidad_id;
