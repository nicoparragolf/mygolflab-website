#!/usr/bin/env python3
"""
CoachYard · Crea las suscripciones de coaches en App Store Connect.

Idempotente: se puede correr varias veces. Lo que ya existe no se duplica.

Crea:
  1. Grupo de suscripciones "CoachYard" (con nombre visible en español e inglés).
  2. 6 suscripciones mensuales (ver PLANES abajo).
  3. Nombre y descripción de cada una (es-MX y en-US).
  4. Disponibilidad en todos los países.
  5. Precio base en Chile (CLP) + precios equivalentes que sugiere Apple en el resto.
  6. Oferta introductoria: 2 semanas gratis en todos los países.

La captura para la revisión de cada suscripción se sube aparte, al enviar la 1.3.
Llaves: las mismas ASC_* de los otros flujos.
Sin template literals / sin f-strings raros: código simple a propósito.
"""
import json
import os
import time

import jwt
import requests

API = "https://api.appstoreconnect.apple.com"
BUNDLE_ID = "golf.mygolflab.coachhub"
KEY_ID = os.environ["ASC_KEY_ID"]
ISSUER = os.environ["ASC_ISSUER_ID"]
P8 = os.environ["ASC_KEY_P8"]
SOLO_REVISAR = os.environ.get("SOLO_REVISAR", "false").lower() == "true"

GRUPO = "CoachYard"
GRUPO_NOMBRES = {"es-MX": "CoachYard para coaches", "en-US": "CoachYard for coaches"}

# product_id, nombre interno, precio CLP, nivel (1 = el más completo), textos
PLANES = [
    ("cy_proplus_mensual", "Pro+ mensual", 26990, 1,
     {"es-MX": ("CoachYard Pro+", "Hasta 40 alumnos activos y todas las herramientas."),
      "en-US": ("CoachYard Pro+", "Up to 40 active students and every tool.")}),
    ("cy_proplus_fundador", "Pro+ Fundador mensual", 16190, 1,
     {"es-MX": ("CoachYard Pro+ Fundador", "Pro+ con precio de Coach Fundador."),
      "en-US": ("CoachYard Pro+ Founder", "Pro+ at the Founding Coach price.")}),
    ("cy_pro_mensual", "Pro mensual", 17990, 2,
     {"es-MX": ("CoachYard Pro", "Más alumnos activos y todas las herramientas."),
      "en-US": ("CoachYard Pro", "More active students and every tool.")}),
    ("cy_pro_fundador", "Pro Fundador mensual", 10790, 2,
     {"es-MX": ("CoachYard Pro Fundador", "Pro con precio de Coach Fundador."),
      "en-US": ("CoachYard Pro Founder", "Pro at the Founding Coach price.")}),
    ("cy_starter_mensual", "Starter mensual", 8990, 3,
     {"es-MX": ("CoachYard Starter", "Para partir: pocos alumnos, todas las herramientas."),
      "en-US": ("CoachYard Starter", "To get started: a few students, every tool.")}),
    ("cy_starter_fundador", "Starter Fundador mensual", 5390, 3,
     {"es-MX": ("CoachYard Starter Fundador", "Starter con precio de Coach Fundador."),
      "en-US": ("CoachYard Starter Founder", "Starter at the Founding Coach price.")}),
]

NOTA_REVISION = ("Monthly subscription for golf coaches. It unlocks creating lessons, videos, swing "
                 "analyses and adding students in CoachYard. Includes a 2-week free trial. "
                 "Founder variants are the same plan at a launch price for early coaches.")


# ── API ──────────────────────────────────────────────────────────────────────
_tok = {"v": None, "t": 0}


def token():
    now = int(time.time())
    if _tok["v"] and now - _tok["t"] < 900:
        return _tok["v"]
    _tok["v"] = jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1100, "aud": "appstoreconnect-v1"},
                           P8, algorithm="ES256", headers={"kid": KEY_ID, "typ": "JWT"})
    _tok["t"] = now
    return _tok["v"]


def call(method, path, body=None, ok=(200, 201, 204), fatal=True):
    url = path if path.startswith("http") else API + (path if path.startswith("/v") else "/v1" + path)
    for intento in range(6):
        r = requests.request(method, url, timeout=90,
                             headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"},
                             data=json.dumps(body) if body is not None else None)
        if r.status_code == 429 or r.status_code >= 500:
            espera = 20 * (intento + 1)
            print("   ⏳ Apple pidió esperar (" + str(r.status_code) + "), reintento en " + str(espera) + " s")
            time.sleep(espera)
            continue
        break
    if r.status_code not in ok:
        if fatal:
            print("❌ " + method + " " + path + " → " + str(r.status_code) + "\n" + r.text[:2500])
            raise SystemExit(1)
        return {"_error": r.status_code, "_text": r.text}
    return r.json() if r.text else {}


def todos(path):
    """GET paginado: junta todas las páginas."""
    out, url = [], path
    while url:
        r = call("GET", url)
        out.extend(r.get("data", []))
        url = (r.get("links") or {}).get("next")
    return out


def rel(tipo, oid):
    return {"data": {"type": tipo, "id": oid}}


# ── Pasos ────────────────────────────────────────────────────────────────────
def app_id():
    apps = call("GET", "/apps?filter[bundleId]=" + BUNDLE_ID)["data"]
    if not apps:
        print("❌ No existe una app con bundle ID " + BUNDLE_ID)
        raise SystemExit(1)
    return apps[0]["id"]


def grupo(aid):
    grupos = todos("/apps/" + aid + "/subscriptionGroups?limit=50")
    g = next((x for x in grupos if x["attributes"]["referenceName"] == GRUPO), None)
    if g:
        print("1. ✅ Grupo '" + GRUPO + "' ya existe")
    else:
        if SOLO_REVISAR:
            print("1. ➖ Falta crear el grupo '" + GRUPO + "'")
            return None
        g = call("POST", "/subscriptionGroups", {"data": {
            "type": "subscriptionGroups", "attributes": {"referenceName": GRUPO},
            "relationships": {"app": rel("apps", aid)}}})["data"]
        print("1. ✅ Grupo '" + GRUPO + "' creado")
    locs = todos("/subscriptionGroups/" + g["id"] + "/subscriptionGroupLocalizations")
    hechas = set(l["attributes"]["locale"] for l in locs)
    for loc, nombre in GRUPO_NOMBRES.items():
        if loc in hechas or SOLO_REVISAR:
            continue
        call("POST", "/subscriptionGroupLocalizations", {"data": {
            "type": "subscriptionGroupLocalizations",
            "attributes": {"locale": loc, "name": nombre, "customAppName": "CoachYard"},
            "relationships": {"subscriptionGroup": rel("subscriptionGroups", g["id"])}}}, fatal=False)
        print("   ✅ Nombre del grupo en " + loc)
    return g["id"]


def suscripcion(gid, plan):
    pid, nombre, _, nivel, _ = plan
    subs = todos("/subscriptionGroups/" + gid + "/subscriptions?limit=50")
    s = next((x for x in subs if x["attributes"]["productId"] == pid), None)
    if s:
        print("2. ✅ " + pid + " ya existe (" + str(s["attributes"].get("state")) + ")")
        return s["id"]
    if SOLO_REVISAR:
        print("2. ➖ Falta crear " + pid)
        return None
    s = call("POST", "/subscriptions", {"data": {
        "type": "subscriptions",
        "attributes": {"name": nombre, "productId": pid, "subscriptionPeriod": "ONE_MONTH",
                       "familySharable": False, "groupLevel": nivel, "reviewNote": NOTA_REVISION},
        "relationships": {"group": rel("subscriptionGroups", gid)}}})["data"]
    print("2. ✅ " + pid + " creada")
    return s["id"]


def textos(sid, plan):
    locs = todos("/subscriptions/" + sid + "/subscriptionLocalizations")
    hechas = set(l["attributes"]["locale"] for l in locs)
    for loc, (nom, desc) in plan[4].items():
        if loc in hechas:
            continue
        call("POST", "/subscriptionLocalizations", {"data": {
            "type": "subscriptionLocalizations",
            "attributes": {"locale": loc, "name": nom, "description": desc},
            "relationships": {"subscription": rel("subscriptions", sid)}}})
    print("3. ✅ Textos es-MX / en-US")


def territorios():
    return [t["id"] for t in todos("/territories?limit=200")]


def disponibilidad(sid, terrs):
    r = call("GET", "/subscriptions/" + sid + "/subscriptionAvailability", fatal=False)
    if r.get("data"):
        print("4. ✅ Disponibilidad ya definida")
        return
    call("POST", "/subscriptionAvailabilities", {"data": {
        "type": "subscriptionAvailabilities",
        "attributes": {"availableInNewTerritories": True},
        "relationships": {"subscription": rel("subscriptions", sid),
                          "availableTerritories": {"data": [{"type": "territories", "id": t} for t in terrs]}}}})
    print("4. ✅ Disponible en " + str(len(terrs)) + " países")


def precios(sid, clp):
    ya = todos("/subscriptions/" + sid + "/prices?include=territory&limit=200")
    con_precio = set()
    for p in ya:
        t = ((p.get("relationships") or {}).get("territory") or {}).get("data") or {}
        if t.get("id"):
            con_precio.add(t["id"])
    # Punto de precio en Chile más cercano al precio pedido
    pts = todos("/subscriptions/" + sid + "/pricePoints?filter[territory]=CHL&limit=200")
    if not pts:
        print("5. ⚠️  Apple no devolvió precios para Chile (¿acuerdo de apps de pago aún procesando?)")
        return
    base = min(pts, key=lambda x: abs(float(x["attributes"]["customerPrice"]) - clp))
    real = float(base["attributes"]["customerPrice"])
    if "CHL" not in con_precio:
        call("POST", "/subscriptionPrices", {"data": {
            "type": "subscriptionPrices",
            "attributes": {"preserveCurrentPrice": False},
            "relationships": {"subscription": rel("subscriptions", sid),
                              "subscriptionPricePoint": rel("subscriptionPricePoints", base["id"]),
                              "territory": rel("territories", "CHL")}}})
    aviso = "" if abs(real - clp) < 1 else " (pediste $" + str(clp) + ", el más cercano de Apple es $" + str(int(real)) + ")"
    print("5. ✅ Chile: $" + str(int(real)) + " CLP" + aviso)
    # Equivalentes en el resto de los países
    eq = todos("/subscriptionPricePoints/" + base["id"] + "/equalizations?include=territory&limit=200")
    n = 0
    for p in eq:
        t = ((p.get("relationships") or {}).get("territory") or {}).get("data") or {}
        tid = t.get("id")
        if not tid or tid in con_precio or tid == "CHL":
            continue
        r = call("POST", "/subscriptionPrices", {"data": {
            "type": "subscriptionPrices",
            "attributes": {"preserveCurrentPrice": False},
            "relationships": {"subscription": rel("subscriptions", sid),
                              "subscriptionPricePoint": rel("subscriptionPricePoints", p["id"]),
                              "territory": rel("territories", tid)}}}, fatal=False)
        if "_error" not in r:
            n += 1
    print("   ✅ Precios equivalentes en " + str(n) + " países más")


def prueba_gratis(sid, terrs):
    ya = todos("/subscriptions/" + sid + "/introductoryOffers?include=territory&limit=200")
    con = set()
    for o in ya:
        t = ((o.get("relationships") or {}).get("territory") or {}).get("data") or {}
        if t.get("id"):
            con.add(t["id"])
    n = 0
    for tid in terrs:
        if tid in con:
            continue
        r = call("POST", "/subscriptionIntroductoryOffers", {"data": {
            "type": "subscriptionIntroductoryOffers",
            "attributes": {"duration": "TWO_WEEKS", "offerMode": "FREE_TRIAL", "numberOfPeriods": 1},
            "relationships": {"subscription": rel("subscriptions", sid),
                              "territory": rel("territories", tid)}}}, fatal=False)
        if "_error" not in r:
            n += 1
    print("6. ✅ 2 semanas gratis (" + str(len(con) + n) + " países)")


def main():
    aid = app_id()
    print("App CoachYard (" + aid + ")" + (" · solo revisión" if SOLO_REVISAR else ""))
    gid = grupo(aid)
    if not gid:
        return
    terrs = territorios()
    for plan in PLANES:
        print("")
        sid = suscripcion(gid, plan)
        if not sid or SOLO_REVISAR:
            continue
        textos(sid, plan)
        disponibilidad(sid, terrs)
        precios(sid, plan[2])
        prueba_gratis(sid, terrs)
    print("\n🎉 Listo. Revisa en App Store Connect → CoachYard → Suscripciones.")
    print("   Falta (se hace al enviar la 1.3): la captura de revisión de cada suscripción.")


if __name__ == "__main__":
    main()
