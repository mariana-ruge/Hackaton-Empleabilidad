-- Avance de cada entidad hacia el umbral de certificación:
-- % de sus cuidadores certificados en el año de $1.
-- Parámetros: $1 desde, $2 hasta, $3 entidad_id
SELECT c.entidad_id,
       COUNT(*)::int AS n,
       COUNT(ce.id)::int AS certificados,
       ROUND(100.0 * COUNT(ce.id) / NULLIF(COUNT(*), 0), 1)::float AS valor
FROM cuidador c
LEFT JOIN certificacion ce
       ON ce.cuidador_id = c.id
      AND ce.anio = EXTRACT(YEAR FROM $1::timestamptz)::int
      AND ce.fecha < $2::timestamptz
WHERE c.rol = 'cuidador'
  AND ($3::int IS NULL OR c.entidad_id = $3::int)
GROUP BY c.entidad_id
ORDER BY c.entidad_id;
