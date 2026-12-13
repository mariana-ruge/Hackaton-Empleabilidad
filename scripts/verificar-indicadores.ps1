# Recalcula los indicadores con pandas y los compara con las consultas SQL del tablero.
# Uso: .\scripts\verificar-indicadores.ps1 [-Puerto 5432]
param([int]$Puerto = 5432)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
docker run --rm -v "${raiz}/db:/db:ro" python:3.12-slim sh -c `
  "pip install -q pandas psycopg2-binary && python /db/verify/verificar.py --dsn postgresql://practica:practica_dev@host.docker.internal:${Puerto}/practica_confianza"
