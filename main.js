/**
 * Judiciales Laborales - Proceso principal Electron
 * Gestiona ventana, IPC, ejecución del bot y guardado del Excel.
 */

const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs   = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { leerExpedientesPortal }           = require('./src/excel/readExcel');
const { actualizarFilaConMultiplesResultados, guardarExcel } = require('./src/excel/writeExcel');
const { procesarExpediente, volverAVistaGlobal } = require('./src/bot/scraper');
const { loginYNavegar }                   = require('./src/bot/login');
const logger                              = require('./src/utils/logger');

// ─── Estado global ────────────────────────────────────────────────────────────
let mainWindow      = null;
let estadoEjecucion = null; // { workbook, sheetName, expedientes, rutaOriginal }
let rutaSalida      = null;
let cancelar        = false;

// ─── Crear ventana ─────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 860,
    height: 720,
    minWidth: 700,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'default',
    title: 'Judiciales Laborales',
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'ui', 'index.html'));
  mainWindow.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ─── Helper: enviar log al renderer ───────────────────────────────────────────
function sendLog(level, message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('log', { level, message, ts: new Date().toISOString() });
  }
}

function sendProgreso(current, total, expediente) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('progreso', { current, total, expediente });
  }
}

// ─── IPC: Abrir diálogo y cargar Excel ────────────────────────────────────────
ipcMain.handle('abrir-dialogo-excel', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Seleccionar Excel de expedientes',
    properties: ['openFile'],
    filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }],
  });
  if (result.canceled || !result.filePaths.length) return null;
  return result.filePaths[0];
});

ipcMain.handle('cargar-excel', async (event, rutaArchivo) => {
  if (!rutaArchivo || !fs.existsSync(rutaArchivo)) {
    return { ok: false, error: 'Archivo no encontrado' };
  }
  try {
    const { expedientes, workbook, sheetName, data } =
      await leerExpedientesPortal(rutaArchivo, 'PORTAL');

    estadoEjecucion = { workbook, sheetName, data, expedientes, rutaOriginal: rutaArchivo };
    rutaSalida      = null;
    cancelar        = false;

    return {
      ok: true,
      total: expedientes.length,
      nombre: path.basename(rutaArchivo),
      expedientes: expedientes.map(e => ({
        no: e.rowIndex - 2,
        expediente: e.expediente,
        autoridad: e.autoridad,
        ciudad: e.ciudad,
      })),
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// ─── IPC: Ejecutar consulta ────────────────────────────────────────────────────
ipcMain.handle('ejecutar-consulta', async () => {
  const user     = process.env.PJF_USUARIO?.trim();
  const password = process.env.PJF_PASSWORD?.trim();

  if (!user || !password) {
    return { ok: false, error: 'Faltan credenciales PJF_USUARIO / PJF_PASSWORD en .env' };
  }
  if (!estadoEjecucion) {
    return { ok: false, error: 'Primero carga un archivo Excel' };
  }

  const { workbook, sheetName, expedientes } = estadoEjecucion;
  const sheet = workbook.Sheets[sheetName];
  cancelar = false;

  // Ruta de salida junto al archivo original
  const dir  = path.dirname(estadoEjecucion.rutaOriginal);
  const base = path.basename(estadoEjecucion.rutaOriginal, path.extname(estadoEjecucion.rutaOriginal));
  const fecha = new Date().toISOString().slice(0,10).replace(/-/g,'');
  rutaSalida = path.join(dir, `${base}_ACTUALIZADO_${fecha}.xlsx`);

  sendLog('info', `Iniciando consulta de ${expedientes.length} expedientes...`);
  sendLog('info', `Usuario PJF: ${user}`);

  let browser = null;
  let page    = null;

  try {
    const { chromium } = require('playwright');
    sendLog('info', 'Iniciando navegador...');

    browser = await chromium.launch({ headless: false, slowMo: 150 });
    const context = await browser.newContext({
      acceptDownloads: true,
      viewport: { width: 1280, height: 900 },
    });
    page = await context.newPage();

    // Login y navegación a Vista Global
    sendLog('info', 'Haciendo login en Portal PJF...');
    await loginYNavegar(page, { user, password });
    sendLog('info', '✓ Login exitoso — en Vista Global');

    let procesados  = 0;
    let actualizados = 0;
    let errores     = 0;

    for (let i = 0; i < expedientes.length; i++) {
      if (cancelar) {
        sendLog('warn', 'Proceso cancelado por el usuario');
        break;
      }

      const exp = expedientes[i];
      sendProgreso(i + 1, expedientes.length, exp.expediente);
      sendLog('info', `[${i + 1}/${expedientes.length}] ${exp.expediente} | ${exp.autoridad} | ${exp.ciudad}`);

      const { ok, resultados, error } = await procesarExpediente(context, page, exp);
      procesados++;

      if (!ok) {
        sendLog('error', `  ✗ Error: ${error}`);
        errores++;
        continue;
      }

      if (resultados && resultados.length > 0) {
        actualizarFilaConMultiplesResultados(sheet, exp.rowIndex, resultados);
        actualizados++;
        sendLog('info', `  ✓ ${resultados.length} publicación(es) encontradas — Excel actualizado`);
        // Guardar inmediatamente tras cada actualización
        guardarExcel(workbook, rutaSalida);
        // Notificar al renderer que hay nueva actualización
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('fila-actualizada', {
            expediente: exp.expediente,
            publicaciones: resultados.length,
          });
        }
      } else {
        sendLog('info', `  — Sin publicaciones hoy`);
      }

      await page.waitForTimeout(600);
    }

    // Guardar Excel final
    guardarExcel(workbook, rutaSalida);
    sendLog('info', `\n✓ Proceso completado`);
    sendLog('info', `  Procesados:    ${procesados}`);
    sendLog('info', `  Actualizados:  ${actualizados}`);
    sendLog('info', `  Con errores:   ${errores}`);
    sendLog('info', `  Excel guardado: ${path.basename(rutaSalida)}`);

    return { ok: true, procesados, actualizados, errores, rutaSalida };

  } catch (err) {
    sendLog('error', `Error fatal: ${err.message}`);
    return { ok: false, error: err.message };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
});

// ─── IPC: Cancelar ────────────────────────────────────────────────────────────
ipcMain.handle('cancelar', () => {
  cancelar = true;
  sendLog('warn', 'Cancelando al terminar el expediente actual...');
  return { ok: true };
});

// ─── IPC: Descargar / abrir resultado ─────────────────────────────────────────
ipcMain.handle('guardar-como', async () => {
  if (!rutaSalida || !fs.existsSync(rutaSalida)) {
    return { ok: false, error: 'No hay archivo generado todavía' };
  }
  const destino = await dialog.showSaveDialog(mainWindow, {
    title: 'Guardar Excel actualizado',
    defaultPath: path.basename(rutaSalida),
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  });
  if (destino.canceled || !destino.filePath) return { ok: false };
  fs.copyFileSync(rutaSalida, destino.filePath);
  return { ok: true, ruta: destino.filePath };
});

ipcMain.handle('abrir-en-carpeta', () => {
  if (rutaSalida && fs.existsSync(rutaSalida)) {
    shell.showItemInFolder(rutaSalida);
  }
});

ipcMain.handle('obtener-version', () => {
  return app.getVersion();
});
