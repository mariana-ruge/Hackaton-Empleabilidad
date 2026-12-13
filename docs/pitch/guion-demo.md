# Guion de la demo (5 minutos)

Preparación: `docker compose up --build`, abrir `http://localhost:4200`. Funciona sin internet en modo demo.

1. **El problema (30 s).** Entre una sesión del programa y la siguiente no hay práctica ni seguimiento, y los 4 indicadores se calculan a mano.

2. **Cuidador (2 min).** Entrar como *Servidor / Cuidador*.
   - Inicio: el *caso del día* se elige por su eje más débil (dice por qué).
   - Practicar: responder bien al ciudadano. Mostrar el medidor de ánimo bajando y el aviso cuando se escribe un celular (se oculta).
   - Resultado: 4 ejes, cita de lo que dijo, una mejora, una frase alternativa, una microtarea y la fuente. La conversación ya se borró.
   - Trayectoria: nivel, racha, certificación (2/3), percentil en su entidad, meta colectiva y recomendación.

3. **Consultar (30 s).** Preguntar "¿cuál es el plazo para responder una petición?": responde con la fuente. Preguntar algo fuera del wiki: dice que no lo sabe.

4. **Dirección de Calidad (1 min 30 s).** Salir y entrar como *Dirección de Calidad*.
   - Tablero del mes anterior: 4 indicadores por entidad, avance de certificación vs umbral, eje más débil (A: contener, B: solucionar, C: reaccionar) y la sesión recomendada.
   - Ranking de entidades (un líder solo ve el nombre de la suya).
   - Administrar: "Probar" un caso (buena 16 vs mala 0) y cargar `db/seed/ejemplos/asistencia.csv`.

5. **Cierre (30 s).** Datos sintéticos, k-anonimidad ≥ 5, nada de texto de conversaciones guardado, cifras verificadas con un segundo cálculo independiente (pandas), lista para Teams y Azure.
