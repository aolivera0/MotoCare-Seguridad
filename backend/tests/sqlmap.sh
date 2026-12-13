#!/usr/bin/env bash
# V-12 · Prueba de inyección SQL con sqlmap contra un backend en ejecución.
# Uso, desde backend/:
#   1. En otra terminal: npm run test:seguridad   (deja la BD motocare_test lista)
#                        npm run start:pruebas    (backend en el puerto 5055 contra motocare_test)
#   2. tests/sqlmap.sh <carpeta-de-salida>        (por ejemplo ../evidencias/despues/sqlmap)
# Variables: API (por defecto http://localhost:5055/api). Solo para uso local, contra tu propio servidor.
set -euo pipefail
SALIDA="${1:?Indica la carpeta de salida}"
API="${API:-http://localhost:5055/api}"
mkdir -p "$SALIDA"

TOKEN=$(curl -s "$API/auth/login" -H 'Content-Type: application/json' \
  -d '{"correo":"maria@motocare.com","password":"admin123"}' | sed -E 's/.*"token":"([^"]+)".*/\1/')

# --answers: no saltarse parámetros donde detecta conversión de tipos (en --batch los salta por defecto).
OPCIONES=(--batch --flush-session --level 1 --risk 1 --answers="skip those kind=N" --output-dir "$SALIDA/sesiones")

echo "== 1. Login (cuerpo JSON) ==" | tee "$SALIDA/1-login.txt"
sqlmap -u "$API/auth/login" --data '{"correo":"maria@motocare.com","password":"x"}' \
  -H 'Content-Type: application/json' --ignore-code=400,401 "${OPCIONES[@]}" 2>&1 | tee -a "$SALIDA/1-login.txt" || true

echo "== 2. GET /pedidos/:id (autenticado) ==" | tee "$SALIDA/2-pedido.txt"
sqlmap -u "$API/pedidos/1*" -H "Authorization: Bearer $TOKEN" "${OPCIONES[@]}" 2>&1 | tee -a "$SALIDA/2-pedido.txt" || true

echo "== 3. GET /productos/:id/resenas ==" | tee "$SALIDA/3-resenas.txt"
sqlmap -u "$API/productos/1*/resenas" "${OPCIONES[@]}" 2>&1 | tee -a "$SALIDA/3-resenas.txt" || true

# La evidencia se publica: se reemplaza la ruta local absoluta por una relativa.
sed -i "s|$(cd "$SALIDA" && pwd)|$SALIDA|g" "$SALIDA"/*.txt

grep -hE "all tested parameters do not appear to be injectable|is vulnerable|injectable" "$SALIDA"/*.txt | sort | uniq -c
