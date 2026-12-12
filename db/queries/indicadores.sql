-- Consultas oficiales de los 4 indicadores + k-anonimidad (>= 5 personas) para Power BI
CREATE OR REPLACE VIEW vw_indicadores_entidad AS
WITH base AS (
  SELECT
    e.id AS entidad_id,
    e.nombre,
    COUNT(c.id) AS total_servidores,
    COUNT(c.id) FILTER (WHERE c.certificado_este_anio) AS certificados_anio,
    COUNT(c.id) FILTER (WHERE c.certificado_este_anio AND c.certificaciones_previas >= 1) AS recurrentes_anio
  FROM entidad e
  LEFT JOIN cuidador c ON c.entidad_id = e.id
  GROUP BY e.id, e.nombre
),
pulsos_agg AS (
  SELECT
    c.entidad_id,
    AVG(p.valor) FILTER (WHERE p.momento = 'antes') AS sat_antes,
    AVG(p.valor) FILTER (WHERE p.momento = 'despues') AS sat_despues
  FROM pulso p
  JOIN cuidador c ON c.id = p.cuidador_id
  GROUP BY c.entidad_id
),
rec_agg AS (
  SELECT
    c.entidad_id,
    COUNT(*) FILTER (WHERE r.acerto IS TRUE)::NUMERIC / NULLIF(COUNT(*) FILTER (WHERE r.acerto IS NOT NULL), 0) * 100 AS recordacion_3m_pct
  FROM recordacion_90d r
  JOIN cuidador c ON c.id = r.cuidador_id
  GROUP BY c.entidad_id
),
activos_agg AS (
  SELECT
    c.entidad_id,
    COUNT(DISTINCT pr.cuidador_id) AS activos_mes
  FROM practica pr
  JOIN cuidador c ON c.id = pr.cuidador_id
  WHERE pr.fecha >= NOW() - INTERVAL '30 days'
  GROUP BY c.entidad_id
)
SELECT
  b.entidad_id,
  b.nombre,
  b.total_servidores,
  ROUND(((pa.sat_despues - pa.sat_antes) / NULLIF(pa.sat_antes, 0)) * 100, 1) AS cambio_satisfaccion_servidores_pct,
  ROUND((b.recurrentes_anio::NUMERIC / NULLIF(b.certificados_anio, 0)) * 100, 1) AS cuidadores_recurrentes_pct,
  ROUND(ra.recordacion_3m_pct, 1) AS recordacion_3_meses_pct,
  ROUND((COALESCE(aa.activos_mes, 0)::NUMERIC / NULLIF(b.total_servidores, 0)) * 100, 1) AS uso_activo_pct
FROM base b
LEFT JOIN pulsos_agg pa ON pa.entidad_id = b.entidad_id
LEFT JOIN rec_agg ra ON ra.entidad_id = b.entidad_id
LEFT JOIN activos_agg aa ON aa.entidad_id = b.entidad_id
WHERE b.total_servidores >= 5;
