-- Datos sintéticos de CUIDA (diagnóstico, retos diarios, cápsulas y asignaciones).
-- Deterministas (setseed) y con fechas relativas a now(). Idempotente: se puede volver a correr.
SELECT setseed(0.42);

DELETE FROM evento WHERE tipo IN ('diagnostico', 'reto', 'capsula') AND datos ? 'sintetico';

-- Diagnóstico inicial: cerca de la fecha de alta (o hace 4 meses), sesgado por la debilidad de cada entidad.
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT c.id, 'diagnostico',
       GREATEST(c.fecha_alta::timestamptz, now() - interval '120 days') + (random() * interval '5 days'),
       jsonb_build_object(
         'tecnicas',         round(40 + random() * 35 - CASE WHEN c.entidad_id = 2 THEN 8 ELSE 0 END),
         'socioemocionales', round(38 + random() * 35 - CASE WHEN c.entidad_id = 1 THEN 8 ELSE 0 END),
         'estrategicas',     round(35 + random() * 35 - CASE WHEN c.entidad_id = 3 THEN 8 ELSE 0 END),
         'sintetico', true)
FROM cuidador c
WHERE c.rol = 'cuidador' AND random() < 0.85;

-- Retos diarios: entre 0 y 14 por persona en los últimos 60 días, ~78 % correctos.
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT c.id, 'reto', now() - (random() * interval '60 days'),
       jsonb_build_object(
         'reto_id', (ARRAY['reto-sorda','reto-saludo','reto-remision','reto-apelativos','reto-emocion',
                           'reto-cierre','reto-jerga','reto-dato-nuevo','reto-riesgo','reto-docs'])[1 + floor(random() * 10)::int],
         'correcta', random() < 0.78,
         'sintetico', true)
FROM cuidador c
CROSS JOIN LATERAL generate_series(1, floor(random() * 15)::int) g
WHERE c.rol = 'cuidador';

-- Cápsulas completadas: cada cápsula con probabilidad 45 %.
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT c.id, 'capsula', now() - (random() * interval '80 days'),
       jsonb_build_object('capsula_id', cap, 'sintetico', true)
FROM cuidador c
CROSS JOIN unnest(ARRAY['cap-3-segundos','cap-terminos-pqrs','cap-lenguaje-claro',
                        'cap-derivacion','cap-contencion','cap-serenidad']) cap
WHERE c.rol = 'cuidador' AND random() < 0.45;

-- El cuidador demo (id 1): diagnóstico fijo para que la demo sea reproducible.
DELETE FROM evento WHERE cuidador_id = 1 AND tipo = 'diagnostico';
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
VALUES (1, 'diagnostico', now() - interval '100 days',
        '{"tecnicas": 60, "socioemocionales": 52, "estrategicas": 50, "sintetico": true}');

-- Algunas asignaciones del líder demo (id 201) a cuidadores de su entidad.
INSERT INTO asignacion (cuidador_id, asignado_por, tipo, ref_id, titulo, fecha)
SELECT c.id, 201,
       CASE WHEN random() < 0.5 THEN 'caso' ELSE 'capsula' END,
       'pendiente', '', now() - (random() * interval '20 days')
FROM cuidador c
WHERE c.entidad_id = 1 AND c.rol = 'cuidador' AND random() < 0.3
  AND NOT EXISTS (SELECT 1 FROM asignacion);
UPDATE asignacion SET
  ref_id = CASE tipo WHEN 'caso' THEN 'chat-contencion-cambio-02' ELSE 'cap-contencion' END,
  titulo = CASE tipo WHEN 'caso' THEN 'Cambio repentino de ánimo en chat por requisito inesperado'
                     ELSE 'Nombrar la emoción antes de explicar' END
WHERE ref_id = 'pendiente';
