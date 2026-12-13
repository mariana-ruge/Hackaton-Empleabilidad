-- Ranking de entidades por puntaje promedio de práctica (0-16) en el periodo.
-- Solo entidades con 5 o más cuidadores que practicaron. Parámetros: $1 desde, $2 hasta
SELECT en.id AS entidad_id,
       en.nombre,
       COUNT(DISTINCT p.cuidador_id)::int AS n,
       ROUND(AVG(p.hacer + p.contener + p.solucionar + p.reaccionar)::numeric, 2)::float AS puntaje,
       RANK() OVER (ORDER BY AVG(p.hacer + p.contener + p.solucionar + p.reaccionar) DESC)::int AS puesto
FROM entidad en
JOIN cuidador c ON c.entidad_id = en.id
JOIN practica p ON p.cuidador_id = c.id
WHERE p.fecha >= $1::timestamptz AND p.fecha < $2::timestamptz
GROUP BY en.id, en.nombre
HAVING COUNT(DISTINCT p.cuidador_id) >= 5
ORDER BY puesto;
