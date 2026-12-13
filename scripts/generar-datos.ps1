# Regenera los datos sintéticos de db/seed con Docker (no requiere Python instalado).
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
docker run --rm -v "${raiz}/db:/db" python:3.12-slim python /db/generator/generar.py --out /db/seed
Write-Host 'Listo. Recrea la base con: docker compose down -v; docker compose up --build'
