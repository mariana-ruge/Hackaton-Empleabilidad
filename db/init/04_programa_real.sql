-- Generado por db/generator/programa_real.mjs a partir de datos/powerbi/cuidadores-confianza-2026.json.
-- No editar a mano. Idempotente: se puede volver a correr sobre una base ya sembrada.
--
-- Población SINTÉTICA calibrada con los totales públicos del tablero de Power BI del programa:
--   5773 servidores, 57 entidades, 18289 registros de asistencia en 90 días
--   (116 sesiones) y, por entidad, sus servidores listos para certificarse.
-- Las personas, quién asistió a qué sesión y los vinculados por entidad son inventados.
BEGIN;
SELECT setseed(0.2026);

-- Cifras publicadas por el tablero (fuente de verdad para validar la población generada).
CREATE TABLE IF NOT EXISTS programa_entidad (
  entidad_id  INT PRIMARY KEY REFERENCES entidad(id),
  listos      INT NOT NULL,   -- servidores listos para certificarse (publicado)
  vinculados  INT NOT NULL    -- servidores asignados a la entidad (estimado: el tablero no lo publica)
);
CREATE TABLE IF NOT EXISTS programa_asistencia_dia (
  fecha      DATE PRIMARY KEY,
  registros  INT NOT NULL,    -- registros de asistencia del día (publicado)
  sesiones   INT NOT NULL     -- sesiones distintas ese día
);
CREATE TABLE IF NOT EXISTS programa_resumen (
  clave  TEXT PRIMARY KEY,
  valor  INT NOT NULL
);

-- 1. Entidades reales.
INSERT INTO entidad (id, nombre, tipo) VALUES
(1, 'Secretaría Distrital de Movilidad - SDM', 'secretaria'),
(2, 'Secretaría Distrital de Hacienda - SDH', 'secretaria'),
(3, 'Secretaría Distrital de Integración Social - SDIS', 'secretaria'),
(4, 'Agencia Distrital para la Educación Superior, la Ciencia y la Tecnología - ATENEA', 'entidad'),
(5, 'Caja de Vivienda Popular - CVP', 'entidad'),
(6, 'Canal Capital', 'empresa'),
(7, 'Capital Salud EPS-S', 'salud'),
(8, 'Concejo de Bogotá D.C.', 'entidad'),
(9, 'Departamento Administrativo de la Defensoría del Espacio Público - DADEP', 'departamento_administrativo'),
(10, 'Departamento Administrativo del Servicio Civil Distrital - DASCD', 'departamento_administrativo'),
(11, 'Empresa de Acueducto y Alcantarillado de Bogotá ESP', 'empresa'),
(12, 'Empresa de Renovación y Desarrollo Urbano de Bogotá - Renobo', 'empresa'),
(13, 'Empresa de Telecomunicaciones de Bogotá S.A. - ETB - ESP', 'empresa'),
(14, 'Empresa de Transporte del Tercer Milenio Transmilenio S.A.', 'empresa'),
(15, 'Fondo de Prestaciones Económicas, Cesantías y Pensiones - FONCEP', 'entidad'),
(16, 'Fundación Gilberto Alzate Avendaño - FUGA', 'entidad'),
(17, 'Instituto de Desarrollo Urbano - IDU', 'instituto'),
(18, 'Instituto Distrital de Gestión de Riesgos y Cambio Climático - IDIGER', 'instituto'),
(19, 'Instituto Distrital de la Participación y Acción Comunal - IDPAC', 'instituto'),
(20, 'Instituto Distrital de las Artes - IDARTES', 'instituto'),
(21, 'Instituto Distrital de Patrimonio Cultural - IDPC', 'instituto'),
(22, 'Instituto Distrital de Protección y Bienestar Animal - IDPYBA', 'instituto'),
(23, 'Instituto Distrital de Recreación y Deporte - IDRD', 'instituto'),
(24, 'Instituto Distrital de Turismo - IDT', 'instituto'),
(25, 'Instituto Distrital para la Protección de la Niñez y la Juventud - IDIPRON', 'instituto'),
(26, 'Instituto para la Economía Social - IPES', 'instituto'),
(27, 'Instituto para la Investigación Educativa y Desarrollo Pedagógico - IDEP', 'instituto'),
(28, 'Jardín Botánico de Bogotá José Celestino Mutis - JBB', 'entidad'),
(29, 'Lotería de Bogotá', 'empresa'),
(30, 'Metro de Bogotá SA', 'empresa'),
(31, 'Operadora Distrital de Transporte SAS', 'entidad'),
(32, 'Orquesta Filarmónica de Bogotá - OFB', 'entidad'),
(33, 'Otra (privada/nacional)', 'entidad'),
(34, 'Personería de Bogotá', 'entidad'),
(35, 'Secretaría de Cultura, Recreación y Deporte - SCRD', 'secretaria'),
(36, 'Secretaría de Educación del Distrito - SED', 'secretaria'),
(37, 'Secretaría Distrital de Ambiente - SDA', 'secretaria'),
(38, 'Secretaría Distrital de Desarrollo Económico - SDDE', 'secretaria'),
(39, 'Secretaría Distrital de Gobierno - SDG', 'secretaria'),
(40, 'Secretaría Distrital de la Mujer', 'secretaria'),
(41, 'Secretaría Distrital de Planeación - SDP', 'secretaria'),
(42, 'Secretaría Distrital de Salud - SDS', 'secretaria'),
(43, 'Secretaría Distrital de Seguridad, Convivencia y Justicia - SDSCJ', 'secretaria'),
(44, 'Secretaría Distrital del Hábitat', 'secretaria'),
(45, 'Secretaría General Alcaldía Mayor de Bogotá', 'secretaria'),
(46, 'Secretaría Jurídica Distrital - SJD', 'secretaria'),
(47, 'Subred Integrada de Servicios de Salud Centro Oriente E.S.E.', 'salud'),
(48, 'Subred Integrada de Servicios de Salud Norte E.S.E.', 'salud'),
(49, 'Subred Integrada de Servicios de Salud Sur E.S.E.', 'salud'),
(50, 'Subred Integrada de Servicios de Salud Sur Occidente E.S.E.', 'salud'),
(51, 'Terminal de Transportes S.A.', 'empresa'),
(52, 'Unidad Administrativa Especial Cuerpo Oficial Bomberos Bogotá - UAECOBB', 'entidad'),
(53, 'Unidad Administrativa Especial de Catastro Distrital - UAECD', 'entidad'),
(54, 'Unidad Administrativa Especial de Rehabilitación y Mantenimiento Vial - UAERMV', 'entidad'),
(55, 'Unidad Administrativa Especial de Servicios Públicos - UAESP', 'entidad'),
(56, 'Universidad Distrital Francisco José de Caldas - UDFJC', 'entidad'),
(57, 'Veeduría Distrital', 'entidad')
ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, tipo = EXCLUDED.tipo;
SELECT setval(pg_get_serial_sequence('entidad', 'id'), (SELECT max(id) FROM entidad));

-- 2. Cifras publicadas.
DELETE FROM programa_entidad;
INSERT INTO programa_entidad (entidad_id, listos, vinculados) VALUES
(1, 43, 80),
(2, 95, 766),
(3, 78, 190),
(4, 62, 106),
(5, 26, 63),
(6, 6, 9),
(7, 6, 12),
(8, 1, 5),
(9, 6, 32),
(10, 5, 18),
(11, 16, 29),
(12, 3, 6),
(13, 1, 5),
(14, 57, 127),
(15, 14, 48),
(16, 26, 84),
(17, 23, 53),
(18, 10, 28),
(19, 5, 9),
(20, 24, 62),
(21, 5, 14),
(22, 20, 44),
(23, 50, 129),
(24, 23, 44),
(25, 13, 20),
(26, 27, 54),
(27, 4, 15),
(28, 3, 25),
(29, 2, 5),
(30, 11, 103),
(31, 1, 9),
(32, 3, 21),
(33, 11, 56),
(34, 2, 5),
(35, 7, 33),
(36, 58, 96),
(37, 25, 41),
(38, 65, 133),
(39, 194, 486),
(40, 26, 53),
(41, 60, 502),
(42, 94, 246),
(43, 25, 119),
(44, 23, 54),
(45, 176, 864),
(46, 11, 35),
(47, 119, 241),
(48, 39, 195),
(49, 5, 8),
(50, 25, 209),
(51, 4, 7),
(52, 19, 35),
(53, 5, 19),
(54, 24, 68),
(55, 12, 22),
(56, 6, 16),
(57, 4, 15);
DELETE FROM programa_asistencia_dia;
INSERT INTO programa_asistencia_dia (fecha, registros, sesiones) VALUES
('2026-03-04', 893, 2),
('2026-03-11', 356, 2),
('2026-03-12', 23, 1),
('2026-03-18', 436, 2),
('2026-03-20', 391, 2),
('2026-03-24', 231, 1),
('2026-03-25', 513, 2),
('2026-03-27', 29, 1),
('2026-04-08', 507, 2),
('2026-04-10', 35, 1),
('2026-04-13', 26, 1),
('2026-04-15', 321, 2),
('2026-04-21', 66, 1),
('2026-04-22', 650, 2),
('2026-04-23', 98, 1),
('2026-04-24', 158, 1),
('2026-04-27', 53, 1),
('2026-04-28', 42, 1),
('2026-04-30', 20, 1),
('2026-05-06', 621, 2),
('2026-05-07', 31, 1),
('2026-05-08', 78, 1),
('2026-05-13', 506, 2),
('2026-05-20', 373, 2),
('2026-05-21', 196, 1),
('2026-05-22', 12, 1),
('2026-05-25', 80, 1),
('2026-05-27', 355, 2),
('2026-05-28', 17, 1),
('2026-05-29', 89, 1),
('2026-06-03', 351, 2),
('2026-06-10', 484, 2),
('2026-06-12', 220, 1),
('2026-06-17', 428, 2),
('2026-06-22', 120, 1),
('2026-06-23', 22, 1),
('2026-06-24', 500, 2),
('2026-06-25', 64, 1),
('2026-06-26', 26, 1),
('2026-07-01', 318, 2),
('2026-07-03', 34, 1),
('2026-07-08', 271, 1),
('2026-07-14', 76, 1),
('2026-07-15', 341, 2),
('2026-07-16', 49, 1),
('2026-07-17', 24, 1),
('2026-07-22', 537, 2),
('2026-07-27', 158, 1),
('2026-07-29', 265, 1),
('2026-07-31', 85, 1),
('2026-08-01', 18, 1),
('2026-08-05', 222, 1),
('2026-08-12', 392, 2),
('2026-08-14', 29, 1),
('2026-08-18', 51, 1),
('2026-08-19', 362, 2),
('2026-08-25', 87, 1),
('2026-08-26', 396, 2),
('2026-08-27', 40, 1),
('2026-09-02', 559, 2),
('2026-09-09', 275, 1),
('2026-09-14', 163, 1),
('2026-09-15', 55, 1),
('2026-09-16', 577, 2),
('2026-09-18', 22, 1),
('2026-09-22', 15, 1),
('2026-09-23', 541, 2),
('2026-09-28', 27, 1),
('2026-09-30', 158, 1),
('2026-10-01', 11, 1),
('2026-10-07', 416, 2),
('2026-10-08', 53, 1),
('2026-10-14', 288, 1),
('2026-10-16', 20, 1),
('2026-10-19', 32, 1),
('2026-10-20', 238, 1),
('2026-10-21', 150, 1),
('2026-10-23', 126, 1),
('2026-10-26', 29, 1),
('2026-10-28', 285, 1),
('2026-10-29', 52, 1),
('2026-10-30', 109, 1),
('2026-11-05', 120, 1),
('2026-11-06', 26, 1),
('2026-11-09', 27, 1),
('2026-11-11', 308, 1),
('2026-11-17', 118, 1),
('2026-11-24', 61, 1),
('2026-11-25', 235, 1),
('2026-11-27', 17, 1);
DELETE FROM programa_resumen;
INSERT INTO programa_resumen (clave, valor) VALUES
('servidores_entrenados', 5773),
('sesiones_diferentes', 116),
('listos_para_certificarse', 1621);

-- 3. Se rehace la capa del programa en 2026: asistencia y certificaciones de ese año (también las de
--    la semilla). Las de años anteriores se conservan: el indicador de recurrencia las usa.
CREATE TEMP TABLE tmp_generados ON COMMIT DROP AS
  SELECT id FROM cuidador WHERE alias LIKE 'Servidor PBI %';
DELETE FROM evento WHERE (tipo IN ('sesion_programa', 'certificacion') AND extract(year FROM fecha) = 2026)
                    OR cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM certificacion WHERE anio = 2026 OR cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM practica WHERE cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM pulso WHERE cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM recordacion_respuesta WHERE cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM asignacion WHERE cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM cuidador WHERE id IN (SELECT id FROM tmp_generados);

-- 4. Servidores sintéticos hasta completar los vinculados de cada entidad.
INSERT INTO cuidador (entidad_id, alias, cargo, canal, rol, consentimiento, consentimiento_fecha, fecha_alta)
SELECT x.entidad_id,
       'Servidor PBI ' || lpad((row_number() OVER (ORDER BY x.entidad_id, x.g))::text, 5, '0'),
       (ARRAY['Auxiliar administrativo','Técnico operativo','Profesional universitario','Orientador de servicio'])[1 + floor(random() * 4)::int],
       (ARRAY['telefonico','presencial','chat'])[1 + floor(random() * 3)::int],
       'cuidador', TRUE, '2026-02-20'::timestamptz, '2026-02-20'::date
FROM (
  SELECT pe.entidad_id, g
  FROM programa_entidad pe
  CROSS JOIN LATERAL generate_series(1, GREATEST(0, pe.vinculados -
    (SELECT count(*) FROM cuidador c WHERE c.entidad_id = pe.entidad_id AND c.rol = 'cuidador'))::int) g
) x;

-- 5. Quién queda certificado: en cada entidad, exactamente sus "listos" (al azar).
CREATE TEMP TABLE tmp_persona ON COMMIT DROP AS
SELECT c.id, c.entidad_id,
       -- quien ya se certificó en años anteriores tiene prioridad (es más probable que repita)
       row_number() OVER (PARTITION BY c.entidad_id
                          ORDER BY EXISTS (SELECT 1 FROM certificacion ce WHERE ce.cuidador_id = c.id) DESC, random()) <= pe.listos AS certificado,
       random() AS orden
FROM cuidador c JOIN programa_entidad pe ON pe.entidad_id = c.entidad_id
WHERE c.rol = 'cuidador';

-- Sesiones por persona: sin certificar 1 o 2; certificados se reparten el resto (mínimo 3).
ALTER TABLE tmp_persona ADD COLUMN k INT;
UPDATE tmp_persona SET k = 1 + (random() < 0.55)::int WHERE NOT certificado;
WITH t AS (
  SELECT (SELECT sum(registros) FROM programa_asistencia_dia) - (SELECT sum(k) FROM tmp_persona WHERE NOT certificado) AS resto,
         (SELECT count(*) FROM tmp_persona WHERE certificado) AS n
), r AS (
  SELECT id, row_number() OVER (ORDER BY orden) AS i FROM tmp_persona WHERE certificado
)
UPDATE tmp_persona p SET k = (t.resto / t.n) + CASE WHEN r.i <= t.resto % t.n THEN 1 ELSE 0 END
FROM r, t WHERE r.id = p.id;
DO $$ BEGIN
  IF (SELECT min(k) FROM tmp_persona WHERE certificado) < 3 THEN
    RAISE EXCEPTION 'No alcanzan los registros para que cada certificado tenga 3 sesiones';
  END IF;
END $$;

-- 6. Cupos de asistencia: uno por registro publicado, barajados y asignados a las personas.
CREATE TEMP TABLE tmp_cupo ON COMMIT DROP AS
SELECT row_number() OVER (ORDER BY random()) AS n, x.fecha, x.tarde,
       dense_rank() OVER (ORDER BY x.fecha, x.tarde) AS sesion
FROM (
  SELECT d.fecha, (d.sesiones = 2 AND g > d.registros / 2) AS tarde
  FROM programa_asistencia_dia d
  CROSS JOIN LATERAL generate_series(1, d.registros) g
) x;

INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT p.id, 'sesion_programa',
       u.fecha + CASE WHEN u.tarde THEN time '14:00' ELSE time '09:00' END,
       jsonb_build_object('sesion', 'S' || lpad(u.sesion::text, 3, '0'), 'curso_id', cu.id, 'curso', cu.nombre,
                          'origen', 'powerbi', 'sintetico', true)
FROM (SELECT id, sum(k) OVER (ORDER BY orden) - k AS desde, sum(k) OVER (ORDER BY orden) AS hasta FROM tmp_persona) p
JOIN tmp_cupo u ON u.n > p.desde AND u.n <= p.hasta
JOIN curso cu ON cu.id = 1 + ((u.sesion - 1) % (SELECT count(*) FROM curso));

-- 7. Certificación: quien tiene 3 o más sesiones en el año, con la fecha de su última sesión
--    (la misma regla que aplica la carga de asistencia por CSV).
INSERT INTO certificacion (cuidador_id, anio, fecha)
SELECT cuidador_id, extract(year FROM fecha)::int, max(fecha)
FROM evento WHERE tipo = 'sesion_programa' AND extract(year FROM fecha) = 2026
GROUP BY cuidador_id, extract(year FROM fecha)
HAVING count(*) >= 3
ON CONFLICT (cuidador_id, anio) DO NOTHING;
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT cuidador_id, 'certificacion', fecha, '{"descripcion": "Certificado como Cuidador de la Confianza", "sintetico": true}'
FROM certificacion WHERE anio = 2026;

-- 8. Diagnóstico inicial para los servidores sintéticos (como en 03_cuida_semilla.sql).
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT c.id, 'diagnostico', '2026-02-20'::timestamptz + (random() * interval '20 days'),
       jsonb_build_object('tecnicas', round(40 + random() * 35), 'socioemocionales', round(38 + random() * 35),
                          'estrategicas', round(35 + random() * 35), 'sintetico', true)
FROM cuidador c
WHERE c.alias LIKE 'Servidor PBI %' AND random() < 0.85;

-- 9. Verificación: la base debe reproducir las cifras publicadas.
DO $$ BEGIN
  IF (SELECT count(*) FROM cuidador WHERE rol = 'cuidador') <> (SELECT valor FROM programa_resumen WHERE clave = 'servidores_entrenados') THEN
    RAISE EXCEPTION 'El total de servidores no coincide con el tablero';
  END IF;
  IF EXISTS (SELECT 1 FROM programa_asistencia_dia d
             WHERE d.registros <> (SELECT count(*) FROM evento e WHERE e.tipo = 'sesion_programa' AND e.fecha::date = d.fecha)) THEN
    RAISE EXCEPTION 'La asistencia por día no coincide con el tablero';
  END IF;
  IF EXISTS (SELECT 1 FROM programa_entidad pe
             WHERE pe.listos <> (SELECT count(*) FROM certificacion ce JOIN cuidador c ON c.id = ce.cuidador_id
                                 WHERE c.entidad_id = pe.entidad_id AND ce.anio = 2026)) THEN
    RAISE EXCEPTION 'Los listos por entidad no coinciden con el tablero';
  END IF;
  IF (SELECT count(DISTINCT datos->>'sesion') FROM evento WHERE tipo = 'sesion_programa' AND extract(year FROM fecha) = 2026) <> (SELECT valor FROM programa_resumen WHERE clave = 'sesiones_diferentes') THEN
    RAISE EXCEPTION 'Las sesiones distintas no coinciden con el tablero';
  END IF;
END $$;

COMMIT;
