-- Usuarios del ingreso simulado (header x-demo-user). Antes estaban fijos en el código (auth.ts);
-- ahora son una columna de cuidador. Idempotente: el backend lo corre en cada arranque.
-- En producción el ingreso es con la cuenta institucional (Entra ID) y esta columna queda vacía.
ALTER TABLE cuidador ADD COLUMN IF NOT EXISTS usuario_demo TEXT UNIQUE;

UPDATE cuidador c SET usuario_demo = v.usuario
FROM (VALUES (1, 'demo-servidor'), (201, 'demo-lider'), (202, 'demo-direccion')) AS v(id, usuario)
WHERE c.id = v.id
  AND c.usuario_demo IS NULL
  AND NOT EXISTS (SELECT 1 FROM cuidador x WHERE x.usuario_demo = v.usuario);

-- El líder demo pertenece a la SDM (antes "Entidad A" sintética).
UPDATE cuidador SET alias = 'Líder demo · SDM' WHERE usuario_demo = 'demo-lider' AND alias = 'Líder demo · Entidad A';
