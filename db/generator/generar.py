#!/usr/bin/env python3
"""
Genera datos sintéticos para Práctica Confianza.

  ~200 cuidadores, 3 entidades, ~3 meses de uso de la app y un año de sesiones del programa.

Salidas (en --out, por defecto db/seed):
  seed.sql           INSERTs con fechas relativas a now() (la demo siempre tiene datos recientes)
  csv/<tabla>.csv    las mismas filas con fecha absoluta (para db/verify)
  ejemplos/*.csv     archivos de ejemplo para POST /api/import/csv

Uso:
  python db/generator/generar.py
  docker run --rm -v "%cd%/db:/db" python:3.12-slim python /db/generator/generar.py --out /db/seed

Solo usa la librería estándar. Es determinista (semilla fija).
"""
import argparse
import csv
import json
import os
import random
from datetime import datetime, timedelta, timezone

SEMILLA = 42
DIAS_APP = 100          # ventana de uso de la app
DIAS_PROGRAMA = 320     # ventana de sesiones del programa en el año
EJES = ["hacer", "contener", "solucionar", "reaccionar"]

# id, nombre, tipo, número de cuidadores, perfil por eje (media 0-4)
ENTIDADES = [
    (1, "Entidad A · Movilidad (sintética)", "secretaria", 80,
     {"hacer": 3.0, "contener": 1.9, "solucionar": 2.6, "reaccionar": 2.4}),
    (2, "Entidad B · Hacienda (sintética)", "secretaria", 70,
     {"hacer": 2.8, "contener": 2.7, "solucionar": 1.9, "reaccionar": 2.3}),
    (3, "Entidad C · Integración Social (sintética)", "secretaria", 50,
     {"hacer": 2.6, "contener": 3.0, "solucionar": 2.4, "reaccionar": 2.0}),
]
CURSOS = [
    (1, "Lenguaje claro", "solucionar"),
    (2, "Gestión de emociones en la atención", "contener"),
    (3, "Protocolo de atención telefónica", "hacer"),
    (4, "Atención con enfoque diferencial", "contener"),
    (5, "Ruta de trámites y remisiones", "solucionar"),
    (6, "Manejo de situaciones difíciles", "reaccionar"),
    (7, "Modelo de servicio 2.0", "hacer"),
    (8, "Atención por canales digitales", "reaccionar"),
]
CASOS = {
    "telefonico": ["tel-docs-faltantes-01", "tel-remision-entidad-02"],
    "presencial": ["pres-discapacidad-01"],
    "chat": ["chat-info-incompleta-01", "chat-contencion-cambio-02"],
}
CARGOS = ["Auxiliar administrativo", "Técnico operativo", "Profesional universitario", "Orientador de servicio"]
NIVELES = [(0, "Aprendiz"), (150, "Constante"), (500, "Referente")]


def nivel_de(xp):
    nombre = NIVELES[0][1]
    for umbral, n in NIVELES:
        if xp >= umbral:
            nombre = n
    return nombre


def acotar(v, lo, hi):
    return max(lo, min(hi, v))


class Generador:
    def __init__(self, ahora):
        self.r = random.Random(SEMILLA)
        self.ahora = ahora
        self.filas = {t: [] for t in [
            "entidad", "curso", "cuidador", "evento", "practica", "pulso",
            "certificacion", "recordacion_respuesta"]}

    # minutos atrás -> (expresión SQL, fecha absoluta)
    def cuando(self, minutos):
        return (f"now() - interval '{int(minutos)} minutes'",
                (self.ahora - timedelta(minutes=int(minutos))).isoformat(timespec="seconds"))

    def min_en_dia(self, dias_atras):
        # hora laboral aleatoria dentro de ese día
        return dias_atras * 1440 - self.r.randint(8 * 60, 17 * 60) + 1440 - 24 * 60 + self.r.randint(0, 30)

    def evento(self, cid, tipo, minutos, datos):
        self.filas["evento"].append({"cuidador_id": cid, "tipo": tipo, "fecha": self.cuando(minutos),
                                     "datos": datos})

    def generar(self):
        r = self.r
        for eid, nombre, tipo, _, _ in ENTIDADES:
            self.filas["entidad"].append({"id": eid, "nombre": nombre, "tipo": tipo})
        for cid, nombre, eje in CURSOS:
            self.filas["curso"].append({"id": cid, "nombre": nombre, "eje": eje})

        cid = 0
        for eid, _, _, cantidad, perfil in ENTIDADES:
            for _ in range(cantidad):
                cid += 1
                self.cuidador(cid, eid, perfil, demo=(cid == 1))

        # usuarios de demostración con otros roles
        especiales = [(201, 1, "Líder demo · Entidad A", "lider_entidad"),
                      (202, 1, "Dirección de Calidad demo", "direccion_calidad")]
        for uid, eid, alias, rol in especiales:
            self.filas["cuidador"].append({
                "id": uid, "entidad_id": eid, "alias": alias, "cargo": "Profesional especializado",
                "canal": "presencial", "rol": rol, "consentimiento": True, "fecha_alta": "2025-01-15"})

    def cuidador(self, cid, eid, perfil, demo=False):
        r = self.r
        canal = "telefonico" if demo else r.choices(["telefonico", "presencial", "chat"], [0.4, 0.35, 0.25])[0]
        consentimiento = True if demo else r.random() < 0.92
        alias = "Cuidador demo" if demo else f"Cuidador {cid:04d}"
        self.filas["cuidador"].append({
            "id": cid, "entidad_id": eid, "alias": alias, "cargo": r.choice(CARGOS), "canal": canal,
            "rol": "cuidador", "consentimiento": consentimiento,
            "fecha_alta": f"202{r.choice([4, 5, 6])}-{r.randint(1, 12):02d}-{r.randint(1, 28):02d}"})

        # --- Sesiones del programa (independientes de la app) ---
        n_ses = 2 if demo else r.choices([0, 1, 2, 3], [0.2, 0.3, 0.25, 0.25])[0]
        if demo:
            dias_ses = [95, 20]
        else:
            dias_ses = sorted(r.sample(range(5, DIAS_PROGRAMA), n_ses), reverse=True)
        cursos_tomados = []
        for i, d in enumerate(dias_ses):
            curso = CURSOS[1] if demo and i == 0 else r.choice(CURSOS)
            cursos_tomados.append((curso, d))
            m = self.min_en_dia(d)
            self.evento(cid, "sesion_programa", m, {"curso_id": curso[0], "curso": curso[1], "numero": i + 1})
            antes = acotar(round(r.gauss(3.1, 0.8)), 1, 5)
            despues = acotar(round(r.gauss(3.9 + (0.2 if eid == 3 else 0), 0.7)), 1, 5)
            self.filas["pulso"].append({"cuidador_id": cid, "valor": antes, "momento": "antes", "fecha": self.cuando(m + 5)})
            self.filas["pulso"].append({"cuidador_id": cid, "valor": despues, "momento": "despues", "fecha": self.cuando(m - 120)})
            self.evento(cid, "prueba", m - 110, {"curso_id": curso[0], "curso": curso[1],
                                                 "puntaje": acotar(round(r.gauss(76, 12)), 20, 100)})

        # --- Certificaciones ---
        cert_min = None
        if n_ses == 3:
            cert_min = self.min_en_dia(dias_ses[-1]) - 130
            self.filas["certificacion"].append({"cuidador_id": cid, "fecha": self.cuando(cert_min)})
            self.evento(cid, "certificacion", cert_min, {"descripcion": "Certificado como Cuidador de la Confianza"})
            if r.random() < 0.35:
                m = (400 + r.randint(0, 250)) * 1440
                self.filas["certificacion"].append({"cuidador_id": cid, "fecha": self.cuando(m)})
                self.evento(cid, "certificacion", m, {"descripcion": "Certificación del año anterior"})
        elif r.random() < 0.12:
            m = (400 + r.randint(0, 250)) * 1440
            self.filas["certificacion"].append({"cuidador_id": cid, "fecha": self.cuando(m)})
            self.evento(cid, "certificacion", m, {"descripcion": "Certificación del año anterior"})

        # --- Recordación a 90 días (una respuesta por pregunta) ---
        respondidas = set()
        for curso, d in cursos_tomados:
            pregunta = f"rec-q{(curso[0] % 4) + 1}"
            if pregunta in respondidas:
                continue
            if d >= 90 and not demo and r.random() < 0.6:
                dia_resp = d - 90 - r.randint(0, 5)
                if dia_resp < 1:
                    continue
                m = self.min_en_dia(dia_resp)
                respondidas.add(pregunta)
                correcta = r.random() < (0.72 if eid != 2 else 0.6)
                self.filas["recordacion_respuesta"].append({
                    "cuidador_id": cid, "pregunta_id": pregunta, "correcta": correcta, "fecha": self.cuando(m)})
                self.evento(cid, "recordacion", m, {"curso": curso[1], "correcta": correcta})

        if not consentimiento:
            return

        # --- Uso de la app (últimos DIAS_APP días) ---
        p_activo = 0.9 if demo else r.choices([0.15, 0.5, 0.85], [0.3, 0.4, 0.3])[0]
        habilidad = 0.0 if demo else r.gauss(0, 0.45)
        xp_total = 0
        practicas_previas = []
        for mes in range(4):  # bloques de ~25 días
            if r.random() > p_activo:
                continue
            for _ in range(r.randint(1, 4)):
                d = r.randint(mes * 25 + 1, mes * 25 + 25)
                self.evento(cid, "acceso", self.min_en_dia(d) + 30, {})
            n_pr = r.choices([0, 1, 2, 3, 4], [0.15, 0.3, 0.25, 0.2, 0.1])[0]
            if demo:
                n_pr = 2
            for _ in range(n_pr):
                d = r.randint(mes * 25 + 1, mes * 25 + 25)
                m = self.min_en_dia(d)
                caso = r.choice(CASOS[canal])
                progreso = (DIAS_APP - d) / DIAS_APP * 0.6  # mejora con el tiempo
                punt = {}
                for eje in EJES:
                    base = perfil[eje] + habilidad + progreso
                    if demo and eje == "contener":
                        base -= 0.6
                    punt[eje] = int(acotar(round(r.gauss(base, 0.7)), 0, 4))
                ventana = practicas_previas[-5:]
                xp_ejes = {}
                for eje in EJES:
                    prom = sum(p[eje] for p in ventana) / len(ventana) if ventana else punt[eje]
                    xp_ejes[eje] = round(2.5 + 5 * max(0, punt[eje] - prom))
                xp = sum(xp_ejes.values())
                practicas_previas.append(punt)
                nivel_antes = nivel_de(xp_total)
                xp_total += xp
                self.filas["practica"].append({"cuidador_id": cid, "caso_id": caso, **punt, "xp": xp,
                                               "xp_ejes": xp_ejes, "fecha": self.cuando(m)})
                self.evento(cid, "practica", m, {"caso_id": caso, "puntajes": punt, "xp": xp})
                if r.random() < 0.5:
                    self.filas["pulso"].append({"cuidador_id": cid, "valor": acotar(round(r.gauss(3.3, 0.8)), 1, 5),
                                                "momento": "antes", "fecha": self.cuando(m + 1)})
                    self.filas["pulso"].append({"cuidador_id": cid, "valor": acotar(round(r.gauss(3.9, 0.7)), 1, 5),
                                                "momento": "despues", "fecha": self.cuando(m - 4)})
                if nivel_de(xp_total) != nivel_antes:
                    self.evento(cid, "nivel", m - 4, {"nivel": nivel_de(xp_total), "xp": xp_total})
            if r.random() < 0.4:
                d = r.randint(mes * 25 + 1, mes * 25 + 25)
                self.evento(cid, "consulta", self.min_en_dia(d), {"tema": r.choice(
                    ["lenguaje claro", "remisión a otra entidad", "documentos de un trámite"])})


# ---------------------------------------------------------------- salida

def sql_valor(v):
    if v is None:
        return "NULL"
    if isinstance(v, tuple):          # (expresión SQL, fecha absoluta)
        return v[0]
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, dict):
        return "'" + json.dumps(v, ensure_ascii=False).replace("'", "''") + "'::jsonb"
    return "'" + str(v).replace("'", "''") + "'"


def csv_valor(v):
    if isinstance(v, tuple):
        return v[1]
    if isinstance(v, dict):
        return json.dumps(v, ensure_ascii=False)
    return v


def escribir(gen, out):
    os.makedirs(os.path.join(out, "csv"), exist_ok=True)
    os.makedirs(os.path.join(out, "ejemplos"), exist_ok=True)
    lineas = ["-- Generado por db/generator/generar.py (datos sintéticos). No editar a mano.",
              "BEGIN;"]
    for tabla, filas in gen.filas.items():
        if not filas:
            continue
        if tabla == "certificacion":
            # el año se calcula a partir de la fecha relativa
            for f in filas:
                lineas.append(
                    "INSERT INTO certificacion (cuidador_id, anio, fecha) VALUES "
                    f"({f['cuidador_id']}, EXTRACT(YEAR FROM {f['fecha'][0]})::int, {f['fecha'][0]}) "
                    "ON CONFLICT DO NOTHING;")
        else:
            cols = list(filas[0].keys())
            for i in range(0, len(filas), 200):
                bloque = filas[i:i + 200]
                valores = ",\n".join("(" + ", ".join(sql_valor(f[c]) for c in cols) + ")" for f in bloque)
                lineas.append(f"INSERT INTO {tabla} ({', '.join(cols)}) VALUES\n{valores};")
        with open(os.path.join(out, "csv", f"{tabla}.csv"), "w", newline="", encoding="utf-8") as fh:
            cols = list(filas[0].keys())
            if tabla == "certificacion":
                cols = ["cuidador_id", "anio", "fecha"]
            w = csv.DictWriter(fh, fieldnames=cols)
            w.writeheader()
            for f in filas:
                fila = {c: csv_valor(f.get(c)) for c in cols if c != "anio"}
                if tabla == "certificacion":
                    fila["anio"] = int(f["fecha"][1][:4])
                w.writerow(fila)
    for tabla in ["entidad", "curso", "cuidador"]:
        lineas.append(f"SELECT setval(pg_get_serial_sequence('{tabla}', 'id'), (SELECT MAX(id) FROM {tabla}));")
    lineas.append("COMMIT;")
    with open(os.path.join(out, "seed.sql"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lineas) + "\n")

    # Ejemplos para la carga por CSV
    hoy = gen.ahora.date()
    with open(os.path.join(out, "ejemplos", "asistencia.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["cuidador_id", "fecha", "curso_id"])
        for cid in range(2, 12):
            w.writerow([cid, (hoy - timedelta(days=2)).isoformat(), 5])
    with open(os.path.join(out, "ejemplos", "pruebas.csv"), "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["cuidador_id", "fecha", "curso_id", "puntaje"])
        for cid in range(2, 12):
            w.writerow([cid, (hoy - timedelta(days=2)).isoformat(), 5, 60 + cid * 3])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "seed"))
    args = ap.parse_args()
    gen = Generador(datetime.now(timezone.utc).replace(microsecond=0))
    gen.generar()
    escribir(gen, args.out)
    resumen = ", ".join(f"{t}={len(f)}" for t, f in gen.filas.items())
    print(f"Listo en {os.path.abspath(args.out)}: {resumen}")


if __name__ == "__main__":
    main()
