# 1. PowerShell como Administrador
cd C:\dev\JudicialesLaborales-App

# 2. Reemplazar con el zip nuevo (ya sin el problema del icon)
# Extraer el zip que acabo de generar

# 3. Instalar dependencias
npm install
npx playwright install chromium

# 4. Compilar
npm run build:win