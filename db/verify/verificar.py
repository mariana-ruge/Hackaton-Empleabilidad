"""Verificación independiente de los indicadores del tablero.

Recalcula los 4 indicadores oficiales (y el avance de certificación) con pandas,
leyendo las tablas crudas, y los compara con las consultas SQL de db/queries
(las mismas que usa el backend). Si algún valor difiere en más de 0.1, sale con código 1.

Uso:
  pip install pandas psycopg2-binary
  python db/verify/verificar.py --dsn postgresql://practica:practica_dev@localhost:5432/practica_confianza
"""

from __future__ import annotations

import argparse
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import psycopg2

CONSULTAS = Path(__file__).resolve().parents[1] / "queries"
TOLERANCIA = 0.1


def periodo_anterior(hoy: datetime) -> tuple[datetime, datetime]:
    """Mes calendario anterior completo, el que muestra el tablero por defecto en la demo."""
    fin = datetime(hoy.year, hoy.month, 1, tzinfo=timezone.utc)
    ini = datetime(fin.year - (fin.month == 1), 12 if fin.month == 1 else fin.month - 1, 1, tzinfo=timezone.utc)
    return ini, fin


def sql(conn, nombre: str, params: tuple) -> pd.DataFrame:
    texto = (CONSULTAS / f"{nombre}.sql").read_text(encoding="utf-8")
    texto = re.sub(r"--[^\n]*", "", texto).replace("%", "%%")
    # $1, $2, $3 -> %s (psycopg2); el orden de aparición puede repetirse, así que se expande.
    orden = [int(m) for m in re.findall(r"\$(\d)", texto)]
    texto = re.sub(r"\$\d", "%s", texto)
    with conn.cursor() as cur:
        cur.execute(texto, tuple(params[i - 1] for i in orden))
        cols = [c.name for c in cur.description]
        return pd.DataFrame(cur.fetchall(), columns=cols)


def tabla(conn, consulta: str) -> pd.DataFrame:
    with conn.cursor() as cur:
        cur.execute(consulta)
        return pd.DataFrame(cur.fetchall(), columns=[c.name for c in cur.description])


def pct(num: pd.Series, den: pd.Series) -> pd.Series:
    return (100.0 * num / den).round(1)


def calcular(conn, desde: datetime, hasta: datetime) -> dict[str, pd.Series]:
    cuid = tabla(conn, "SELECT id AS cuidador_id, entidad_id, rol, consentimiento FROM cuidador")
    pulso = tabla(conn, "SELECT cuidador_id, valor, momento, fecha FROM pulso").merge(cuid, on="cuidador_id")
    cert = tabla(conn, "SELECT cuidador_id, anio, fecha FROM certificacion").merge(cuid, on="cuidador_id")
    rec = tabla(conn, "SELECT cuidador_id, correcta, fecha FROM recordacion_respuesta").merge(cuid, on="cuidador_id")
    ev = tabla(conn, "SELECT cuidador_id, tipo, fecha FROM evento WHERE tipo IN ('acceso','practica','consulta')")
    anio = desde.year
    en_periodo = lambda df: df[(df.fecha >= desde) & (df.fecha < hasta)]  # noqa: E731

    # 1 · Satisfacción: (después − antes) / antes × 100
    p = en_periodo(pulso).groupby(["entidad_id", "momento"]).valor.mean().unstack()
    ind1 = ((p["despues"] - p["antes"]) / p["antes"] * 100).round(1)

    # 2 · Recurrentes: certificados este año que ya tenían una certificación anterior
    este = cert[cert.anio == anio][["cuidador_id", "entidad_id"]].drop_duplicates()
    previos = set(cert[cert.anio < anio].cuidador_id)
    este = este.assign(recurrente=este.cuidador_id.isin(previos))
    g = este.groupby("entidad_id").recurrente
    ind2 = pct(g.sum(), g.count())

    # 3 · Recordación: personas con al menos una respuesta correcta / personas que responden
    r = en_periodo(rec).groupby(["entidad_id", "cuidador_id"]).correcta.any().groupby("entidad_id")
    ind3 = pct(r.sum(), r.count())

    # 4 · Uso activo: con consentimiento y al menos un uso en el periodo
    con_acceso = cuid[(cuid.rol == "cuidador") & cuid.consentimiento]
    activos = set(en_periodo(ev).cuidador_id)
    g = con_acceso.assign(activo=con_acceso.cuidador_id.isin(activos)).groupby("entidad_id").activo
    ind4 = pct(g.sum(), g.count())

    # Avance de certificación
    todos = cuid[cuid.rol == "cuidador"]
    certificados = set(cert[(cert.anio == anio) & (cert.fecha < hasta)].cuidador_id)
    g = todos.assign(c=todos.cuidador_id.isin(certificados)).groupby("entidad_id").c
    avance = pct(g.sum(), g.count())

    return {
        "ind1_satisfaccion": ind1,
        "ind2_recurrentes": ind2,
        "ind3_recordacion": ind3,
        "ind4_uso_activo": ind4,
        "avance_certificacion": avance,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dsn", required=True)
    args = ap.parse_args()
    desde, hasta = periodo_anterior(datetime.now(timezone.utc))
    print(f"Periodo verificado: {desde:%Y-%m-%d} a {hasta:%Y-%m-%d}\n")

    fallas = 0
    with psycopg2.connect(args.dsn) as conn:
        esperado = calcular(conn, desde, hasta)
        for nombre, serie in esperado.items():
            res = sql(conn, nombre, (desde, hasta, None)).set_index("entidad_id")["valor"].astype(float)
            for ent in sorted(set(serie.index) | set(res.index)):
                a, b = serie.get(ent), res.get(ent)
                ok = a is not None and b is not None and abs(float(a) - float(b)) <= TOLERANCIA
                fallas += not ok
                print(f"{'OK ' if ok else 'ERR'} {nombre:22} entidad {ent}: pandas={a} sql={b}")
    print(f"\n{'Todo coincide.' if not fallas else f'{fallas} diferencias.'}")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
