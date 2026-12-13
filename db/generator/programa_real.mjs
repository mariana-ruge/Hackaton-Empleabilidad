// Genera db/init/04_programa_real.sql a partir de datos/powerbi/cuidadores-confianza-2026.json.
//
// El tablero de Power BI solo publica totales (no personas). Este script crea una población
// SINTÉTICA calibrada con esos totales para que todas las consultas de la app (ranking,
// tablero, certificados por mes, indicadores) corran sobre la base:
//   - las 57 entidades reales (las 3 sintéticas de la semilla pasan a ser SDM, SDH y SDIS);
//   - 5.773 servidores en total, repartidos entre entidades;
//   - en cada entidad, exactamente sus "listos para certificarse" quedan certificados;
//   - 18.289 registros de asistencia con el mismo conteo por día que el tablero, en 116 sesiones.
// Lo inventado: qué persona asistió a qué sesión y cuántos vinculados tiene cada entidad
// (el tablero no lo publica; se reparte con una tasa de certificación variable por entidad).
//
// Uso: node db/generator/programa_real.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pbi = JSON.parse(readFileSync(join(raiz, 'datos/powerbi/cuidadores-confianza-2026.json'), 'utf8'));

const TOTAL_SERVIDORES = pbi.resumen.servidoresEntrenados; // 5773
const TOTAL_SESIONES = pbi.resumen.sesionesDiferentes; // 116
const dias = pbi.registrosPorDia.filas; // [fecha, registros]
const listos = pbi.listosParaCertificarsePorEntidad.filas; // [entidad, listos]

// Las 3 entidades de la semilla (con sus servidores, prácticas y usuarios demo) toman el nombre real.
const SEMILLA = [
  { id: 1, nombre: 'Secretaría Distrital de Movilidad - SDM', existentes: 80 },
  { id: 2, nombre: 'Secretaría Distrital de Hacienda - SDH', existentes: 70 },
  { id: 3, nombre: 'Secretaría Distrital de Integración Social - SDIS', existentes: 50 },
];

/** Hash estable de un texto en [0, 1). */
function hash01(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0;
  return h / 2 ** 32;
}

const tipoDe = (n) =>
  /^Secretar[ií]a/.test(n) ? 'secretaria'
  : /^Subred|Hospital|Salud|EPS/i.test(n) ? 'salud'
  : /^Instituto|^IDI|^IDP|^IDR|^Instituto/i.test(n) ? 'instituto'
  : /^Empresa|^Canal|^Terminal|^Transmilenio|^Lotería|^Metro/i.test(n) ? 'empresa'
  : /^Alcald[ií]a Local/i.test(n) ? 'alcaldia_local'
  : /^Departamento Administrativo/i.test(n) ? 'departamento_administrativo'
  : 'entidad';

// --- Entidades con id estable: primero las 3 de la semilla, luego el resto por nombre. ---
const porNombre = new Map(listos.map(([n, l]) => [n, l]));
for (const s of SEMILLA) if (!porNombre.has(s.nombre)) throw new Error(`No está en el JSON: ${s.nombre}`);
const resto = listos.map(([n]) => n).filter((n) => !SEMILLA.some((s) => s.nombre === n)).sort((a, b) => a.localeCompare(b, 'es'));
const entidades = [
  ...SEMILLA.map((s) => ({ id: s.id, nombre: s.nombre, listos: porNombre.get(s.nombre), minimo: s.existentes })),
  ...resto.map((n, i) => ({ id: 4 + i, nombre: n, listos: porNombre.get(n), minimo: 0 })),
];

// --- Vinculados por entidad: tasa de certificación variable (8 % a 50 %), escalada al total real. ---
for (const e of entidades) {
  const tasa = 0.08 + 0.42 * hash01(e.nombre);
  e.bruto = e.listos / tasa;
  e.minimo = Math.max(e.minimo, e.listos, 5); // al menos los listos y k-anonimidad (5)
}
let libres = entidades;
let objetivo = TOTAL_SERVIDORES;
for (;;) {
  // Repartir lo que queda entre las que no están en su mínimo; repetir si alguna queda por debajo.
  const fijas = entidades.filter((e) => !libres.includes(e));
  objetivo = TOTAL_SERVIDORES - fijas.reduce((s, e) => s + e.vinculados, 0);
  const suma = libres.reduce((s, e) => s + e.bruto, 0);
  for (const e of libres) e.vinculados = (e.bruto / suma) * objetivo;
  const bajo = libres.filter((e) => e.vinculados < e.minimo);
  if (!bajo.length) break;
  for (const e of bajo) e.vinculados = e.minimo;
  libres = libres.filter((e) => !bajo.includes(e));
}
// Redondeo por mayor residuo para que la suma sea exacta.
for (const e of entidades) e.v = Math.floor(e.vinculados);
let faltan = TOTAL_SERVIDORES - entidades.reduce((s, e) => s + e.v, 0);
for (const e of [...entidades].sort((a, b) => (b.vinculados % 1) - (a.vinculados % 1))) {
  if (faltan <= 0) break;
  e.v++;
  faltan--;
}
if (entidades.reduce((s, e) => s + e.v, 0) !== TOTAL_SERVIDORES) throw new Error('Los vinculados no suman el total.');

// --- Sesiones: un día con muchos registros puede tener 2 sesiones, hasta llegar a 116. ---
const dobles = new Set(
  [...dias].sort((a, b) => b[1] - a[1]).slice(0, TOTAL_SESIONES - dias.length).map(([f]) => f),
);
const totalRegistros = dias.reduce((s, [, r]) => s + r, 0);
const ANIO = Number(dias[0][0].slice(0, 4));
if (dias.some(([f]) => Number(f.slice(0, 4)) !== ANIO)) throw new Error('El tablero abarca más de un año.');

const sql = (t) => `'${String(t).replace(/'/g, "''")}'`;
const lineas = [];
const p = (s = '') => lineas.push(s);

p('-- Generado por db/generator/programa_real.mjs a partir de datos/powerbi/cuidadores-confianza-2026.json.');
p('-- No editar a mano. Idempotente: se puede volver a correr sobre una base ya sembrada.');
p('--');
p('-- Población SINTÉTICA calibrada con los totales públicos del tablero de Power BI del programa:');
p(`--   ${TOTAL_SERVIDORES} servidores, ${entidades.length} entidades, ${totalRegistros} registros de asistencia en ${dias.length} días`);
p(`--   (${TOTAL_SESIONES} sesiones) y, por entidad, sus servidores listos para certificarse.`);
p('-- Las personas, quién asistió a qué sesión y los vinculados por entidad son inventados.');
p('BEGIN;');
p('SELECT setseed(0.2026);');
p();
p('-- Cifras publicadas por el tablero (fuente de verdad para validar la población generada).');
p('CREATE TABLE IF NOT EXISTS programa_entidad (');
p('  entidad_id  INT PRIMARY KEY REFERENCES entidad(id),');
p('  listos      INT NOT NULL,   -- servidores listos para certificarse (publicado)');
p('  vinculados  INT NOT NULL    -- servidores asignados a la entidad (estimado: el tablero no lo publica)');
p(');');
p('CREATE TABLE IF NOT EXISTS programa_asistencia_dia (');
p('  fecha      DATE PRIMARY KEY,');
p('  registros  INT NOT NULL,    -- registros de asistencia del día (publicado)');
p('  sesiones   INT NOT NULL     -- sesiones distintas ese día');
p(');');
p('CREATE TABLE IF NOT EXISTS programa_resumen (');
p('  clave  TEXT PRIMARY KEY,');
p('  valor  INT NOT NULL');
p(');');
p();
p('-- 1. Entidades reales.');
p('INSERT INTO entidad (id, nombre, tipo) VALUES');
p(entidades.map((e) => `(${e.id}, ${sql(e.nombre)}, ${sql(tipoDe(e.nombre))})`).join(',\n'));
p('ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, tipo = EXCLUDED.tipo;');
p(`SELECT setval(pg_get_serial_sequence('entidad', 'id'), (SELECT max(id) FROM entidad));`);
p();
p('-- 2. Cifras publicadas.');
p('DELETE FROM programa_entidad;');
p('INSERT INTO programa_entidad (entidad_id, listos, vinculados) VALUES');
p(entidades.map((e) => `(${e.id}, ${e.listos}, ${e.v})`).join(',\n') + ';');
p('DELETE FROM programa_asistencia_dia;');
p('INSERT INTO programa_asistencia_dia (fecha, registros, sesiones) VALUES');
p(dias.map(([f, r]) => `('${f}', ${r}, ${dobles.has(f) ? 2 : 1})`).join(',\n') + ';');
p('DELETE FROM programa_resumen;');
p('INSERT INTO programa_resumen (clave, valor) VALUES');
p(`('servidores_entrenados', ${pbi.resumen.servidoresEntrenados}),`);
p(`('sesiones_diferentes', ${pbi.resumen.sesionesDiferentes}),`);
p(`('listos_para_certificarse', ${pbi.resumen.servidoresListosParaCertificarse});`);
p();
p(`-- 3. Se rehace la capa del programa en ${ANIO}: asistencia y certificaciones de ese año (también las de
--    la semilla). Las de años anteriores se conservan: el indicador de recurrencia las usa.
CREATE TEMP TABLE tmp_generados ON COMMIT DROP AS
  SELECT id FROM cuidador WHERE alias LIKE 'Servidor PBI %';
DELETE FROM evento WHERE (tipo IN ('sesion_programa', 'certificacion') AND extract(year FROM fecha) = ${ANIO})
                    OR cuidador_id IN (SELECT id FROM tmp_generados);
DELETE FROM certificacion WHERE anio = ${ANIO} OR cuidador_id IN (SELECT id FROM tmp_generados);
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
FROM evento WHERE tipo = 'sesion_programa' AND extract(year FROM fecha) = ${ANIO}
GROUP BY cuidador_id, extract(year FROM fecha)
HAVING count(*) >= 3
ON CONFLICT (cuidador_id, anio) DO NOTHING;
INSERT INTO evento (cuidador_id, tipo, fecha, datos)
SELECT cuidador_id, 'certificacion', fecha, '{"descripcion": "Certificado como Cuidador de la Confianza", "sintetico": true}'
FROM certificacion WHERE anio = ${ANIO};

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
                                 WHERE c.entidad_id = pe.entidad_id AND ce.anio = ${ANIO})) THEN
    RAISE EXCEPTION 'Los listos por entidad no coinciden con el tablero';
  END IF;
  IF (SELECT count(DISTINCT datos->>'sesion') FROM evento WHERE tipo = 'sesion_programa' AND extract(year FROM fecha) = ${ANIO}) <> (SELECT valor FROM programa_resumen WHERE clave = 'sesiones_diferentes') THEN
    RAISE EXCEPTION 'Las sesiones distintas no coinciden con el tablero';
  END IF;
END $$;

COMMIT;`);

const destino = join(raiz, 'db/init/04_programa_real.sql');
writeFileSync(destino, lineas.join('\n') + '\n');
console.log(`Escrito ${destino}`);
console.log(`Entidades ${entidades.length} · vinculados ${entidades.reduce((s, e) => s + e.v, 0)} · listos ${entidades.reduce((s, e) => s + e.listos, 0)} · registros ${totalRegistros} · sesiones ${dias.length + dobles.size}`);
console.log(entidades.slice(0, 8).map((e) => `${e.nombre.slice(0, 40)}: ${e.listos}/${e.v} = ${((e.listos / e.v) * 100).toFixed(1)}%`).join('\n'));
