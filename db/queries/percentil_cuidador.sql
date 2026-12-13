-- Percentil anónimo de un cuidador dentro de su entidad (últimos 90 días).
-- Parámetros: $1 cuidador_id
WITH yo AS (SELECT entidad_id FROM cuidador WHERE id = $1::int),
promedios AS (
  SELECT p.cuidador_id,
         AVG(p.hacer + p.contener + p.solucionar + p.reaccionar) AS prom
  FROM practica p
  JOIN cuidador c ON c.id = p.cuidador_id
  JOIN yo ON yo.entidad_id = c.entidad_id
  WHERE p.fecha >= now() - interval '90 days'
  GROUP BY p.cuidador_id
),
rangos AS (
  SELECT cuidador_id, PERCENT_RANK() OVER (ORDER BY prom) AS pr FROM promedios
)
SELECT (SELECT COUNT(*) FROM promedios)::int AS n,
       ROUND((SELECT pr FROM rangos WHERE cuidador_id = $1::int)::numeric * 100)::int AS percentil;
