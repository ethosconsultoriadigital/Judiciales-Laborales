# Judiciales Laborales — Aplicación de Escritorio

Aplicación de escritorio (Electron) para la consulta automática de expedientes judiciales laborales en el Portal del Poder Judicial Federal.

## ¿Qué hace?

1. El usuario carga el Excel con la hoja **PORTAL** (formato estándar de expedientes).
2. La app hace login en el Portal PJF con las credenciales configuradas.
3. Por cada expediente consulta el Portal, revisa si hay publicaciones con fecha de **hoy** y actualiza el Excel con:
   - **Estado procesal** (columna I)
   - **Fecha de estado procesal** (columna J)
   - **Links / PDFs descargados** (columna K)
4. Al terminar se puede guardar el Excel actualizado.

---

## Instalación (desarrollo)

```bash
npm install
npx playwright install chromium
npm start
```

## Compilar instalador

```bash
# Windows (.exe con instalador NSIS)
npm run build:win

# macOS (.dmg)
npm run build:mac

# Linux (.AppImage)
npm run build:linux
```

El instalador se genera en la carpeta `dist/`.

---

## Configuración de credenciales

Edita el archivo `.env` en la raíz del proyecto:

```
PJF_USUARIO=TU_USUARIO
PJF_PASSWORD=TU_CONTRASEÑA
```

---

## Formato del Excel

El Excel debe tener una hoja llamada **PORTAL** con esta estructura:

| Col | Nombre | Descripción |
|-----|--------|-------------|
| A | NO. | Número correlativo |
| B | EXPEDIENTE | Número de expediente |
| C | AUTORIDAD | Clave del tribunal (ej: 2TL) |
| D | COMPETENCIA | FEDERAL / LOCAL |
| E | CIUDAD | Ciudad del tribunal |
| F | ACTOR | Nombre del actor |
| G | DEMANDADO | Nombre del demandado |
| H | ESTADO PROCESAL | Estado anterior |
| I | ESTADO PROCESAL | **Se actualiza** con el nuevo estado |
| J | FECHA DE ESTADO | **Se crea/actualiza** con la fecha actual |
| K | URL PDF | **Se agrega** el link del documento |

- Fila 1: vacía
- Fila 2: título "PORTAL"
- Fila 3: encabezados
- Fila 4 en adelante: datos de expedientes

---

## Desinstalación

En Windows: Panel de Control → Programas → Judiciales Laborales → Desinstalar.
El desinstalador NSIS elimina todos los archivos de la aplicación.
