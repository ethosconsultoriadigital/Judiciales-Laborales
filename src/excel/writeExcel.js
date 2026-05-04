/**
 * Escritura del Excel - Hoja PORTAL
 *
 * Por cada expediente con publicación hoy se actualiza:
 *   Col I (idx 8)  → Estado Procesal nuevo (extraído del portal)
 *   Col J (idx 9)  → Fecha de estado procesal (fecha actual DD/MM/YYYY)
 *   Col K (idx 10) → Links/rutas de los PDFs (uno por línea si hay varios)
 */

const XLSX = require('xlsx');
const path = require('path');
const fs   = require('fs');
const logger = require('../utils/logger');

const COL_ESTADO_NUEVO = 8;   // I
const COL_FECHA_ESTADO = 9;   // J
const COL_LINKS_PDF    = 10;  // K

function setCelda(sheet, rowIndex, colIndex, valor) {
  const addr = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
  sheet[addr] = { t: 's', v: String(valor), w: String(valor) };

  const rango = XLSX.utils.decode_range(sheet['!ref'] || 'A1:A1');
  if (rowIndex > rango.e.r) rango.e.r = rowIndex;
  if (colIndex > rango.e.c) rango.e.c = colIndex;
  sheet['!ref'] = XLSX.utils.encode_range(rango);
}

function actualizarFila(sheet, rowIndex, estadoProcesal, fechaEstado, urlsPdf) {
  if (estadoProcesal) setCelda(sheet, rowIndex, COL_ESTADO_NUEVO, estadoProcesal);
  if (fechaEstado)    setCelda(sheet, rowIndex, COL_FECHA_ESTADO, fechaEstado);
  if (urlsPdf && urlsPdf.length > 0) {
    setCelda(sheet, rowIndex, COL_LINKS_PDF, urlsPdf.filter(Boolean).join('\n'));
  }
}

/**
 * Si un expediente tuvo varias publicaciones hoy (varias filas con fecha de hoy),
 * concatena todos los estados y links.
 */
function actualizarFilaConMultiplesResultados(sheet, rowIndex, resultados) {
  if (!resultados || resultados.length === 0) return;

  if (resultados.length === 1) {
    const r = resultados[0];
    actualizarFila(sheet, rowIndex, r.estadoProcesal, r.fechaEstado, r.urlsPdf || []);
    return;
  }

  const estados = resultados.map((r, i) => `[${i + 1}] ${r.estadoProcesal}`).join('\n---\n');
  const links   = resultados.flatMap(r => r.urlsPdf || []).filter(Boolean);
  const fecha   = resultados[0].fechaEstado;

  actualizarFila(sheet, rowIndex, estados, fecha, links);
}

function guardarExcel(workbook, rutaSalida) {
  const dir = path.dirname(rutaSalida);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  XLSX.writeFile(workbook, rutaSalida);
  logger.info(`  💾 Excel guardado: ${rutaSalida}`);
}

module.exports = { actualizarFila, actualizarFilaConMultiplesResultados, guardarExcel };
