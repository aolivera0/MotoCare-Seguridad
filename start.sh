#!/bin/bash
echo "🚀 Bienvenido a MotoCare"
echo "======================================"

# RNF-01: los secretos ya no vienen en el repositorio. Si no existen, se generan
# localmente con crypto.randomBytes (256 bits) y nunca se versionan.
if [ ! -f backend/.env ] || [ ! -f .env ]; then
  echo "🔐 0. Generando secretos locales (.env y backend/.env)..."
  (cd backend && npm run secrets:generate) || exit 1
fi

echo "📦 1. Levantando Base de Datos (Docker)..."
sudo docker compose up -d

echo "🗄️  1b. Aplicando migraciones de seguridad (idempotentes)..."
(cd backend && npm run db:migrate)

echo "🌐 2. Tu aplicación estará disponible en: http://localhost:5173"
echo "🔥 3. Iniciando Backend y Frontend..."
npm run dev
