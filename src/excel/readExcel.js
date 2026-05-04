/**
 * Lectura del Excel - Hoja PORTAL
 *
 * Estructura:
 *   Fila 1: vacía
 *   Fila 2: "PORTAL" (título)
 *   Fila 3: Encabezados
 *   Fila 4+: datos (pueden haber filas vacías intercaladas — se ignoran)
 */

const XLSX = require('xlsx');
const logger = require('../utils/logger');

const PRIMERA_FILA_DATOS = 3; // índice 0-based → fila 4 de Excel

function limpiar(val) {
  if (val == null) return '';
  return String(val).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function filaValida(fila) {
  if (!fila || !Array.isArray(fila)) return false;
  const exp = limpiar(fila[1]); // col B = EXPEDIENTE
  return exp.length > 0;
}

function leerExcelCompleto(rutaArchivo, nombreHoja = 'PORTAL') {
  logger.info(`Leyendo Excel: ${rutaArchivo} (hoja: ${nombreHoja})`);

  const workbook = XLSX.readFile(rutaArchivo, { cellStyles: true });

  const sheet = workbook.Sheets[nombreHoja];
  if (!sheet) {
    const hojas = workbook.SheetNames.join(', ');
    throw new Error(`Hoja "${nombreHoja}" no encontrada. Disponibles: ${hojas}`);
  }

  const data = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    blankrows: true,   // incluir filas vacías para mantener índices correctos
    defval: null,
  });

  logger.info(`Total filas leídas: ${data.length}`);
  return { workbook, sheetName: nombreHoja, data };
}

function construirListaExpedientes(data) {
  const expedientes = [];

  for (let i = PRIMERA_FILA_DATOS; i < data.length; i++) {
    const fila = data[i];
    if (!filaValida(fila)) continue;

    expedientes.push({
      rowIndex:   i,
      filaExcel:  i + 1,
      expediente: limpiar(fila[1]),
      autoridad:  limpiar(fila[2]),
      competencia:limpiar(fila[3]),
      ciudad:     limpiar(fila[4]),
      actor:      limpiar(fila[5]),
      demandado:  limpiar(fila[6]),
      estadoActual: limpiar(fila[7]),
    });
  }

  logger.info(`Expedientes válidos encontrados: ${expedientes.length}`);
  return expedientes;
}

async function leerExpedientesPortal(rutaArchivo, nombreHoja = 'PORTAL') {
  const { workbook, sheetName, data } = leerExcelCompleto(rutaArchivo, nombreHoja);
  const expedientes = construirListaExpedientes(data);
  return { expedientes, workbook, sheetName, data };
}

module.exports = { leerExpedientesPortal, leerExcelCompleto, construirListaExpedientes };
