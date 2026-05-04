# 1. Inicializar git en la carpeta del proyecto
cd C:\dev\JudicialesLaborales-App
git init

# 2. Agregar todos los archivos (el .gitignore ya excluye node_modules, dist, .env)
git add .

# 3. Primer commit
git commit -m "feat: primera versión de Judiciales Laborales App"

# 4. Crear el repo en GitHub (entra a github.com → New repository)
#    Nombre: JudicialesLaborales-App
#    Privado o público según prefieras
#    NO marques "Add README" ni "Add .gitignore" (ya los tenemos)

# 5. Conectar tu carpeta local con GitHub
git remote add origin https://github.com/TU_USUARIO/JudicialesLaborales-App.git

# 6. Subir
git branch -M main
git push -u origin main