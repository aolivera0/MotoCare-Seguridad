#!/bin/bash
echo "🚀 Bienvenido a MotoCare"
echo "======================================"
echo "📦 1. Levantando Base de Datos (Docker)..."
sudo docker compose up -d

echo "🌐 2. Tu aplicación estará disponible en: http://localhost:5173"
echo "🔥 3. Iniciando Backend y Frontend..."
npm run dev
