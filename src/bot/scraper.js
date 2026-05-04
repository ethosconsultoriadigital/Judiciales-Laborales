/**
 * Scraper Tribunales Laborales - Portal PJF
 * Selectores basados en Playwright codegen real.
 *
 * Flujo por expediente:
 *  1. Vista Global → filtrar DataTables por número de expediente
 *     - No existe → volver Vista Global → siguiente
 *     - Existe → click .btn columna 7 (Ver Expediente Electrónico)
 *       → carga en la MISMA PÁGINA (no nueva pestaña)
 *  2. Tabla del expediente (puede tener varias páginas numeradas)
 *     - Ir a la ÚLTIMA página
 *     - Leer filas de ABAJO HACIA ARRIBA
 *     - Mientras fecha == hoy → guardar fila
 *     - En cuanto fecha != hoy → parar
 *  3. Sin fechas de hoy → volver Vista Global → siguiente
 *  4. Con fechas de hoy → por cada fila:
 *     - Leer estado procesal
 *     - Click en .btn de "Documento Acuerdo" → descarga PDF
 *  5. Volver Vista Global:
 *     getByRole('button', 'Consulta de Expediente Electr') → getByRole('link', 'Vista Global')
 */

const path = require('path');
const fs   = require('fs');
const logger = require('../utils/logger');
const { esFechaHoy, getFechaActualParaExcel } = require('../utils/dateUtils');
const {
  TIMEOUT_SELECTOR,
  TIMEOUT_NAVEGACION,
  DIR_OUTPUT_PDFS,
} = require('../config/constants');

// ═════════════════════════════════════════════════════════════════════════════
// VOLVER A VISTA GLOBAL  (selectores exactos del codegen)
// ═════════════════════════════════════════════════════════════════════════════

async function volverAVistaGlobal(page) {
  logger.info(`  [NAV] Volviendo a Vista Global...`);
  try {
    await page.getByRole('button', { name: 'Consulta de Expediente Electr' }).click();
    await page.waitForTimeout(600);
    await page.getByRole('link', { name: 'Vista Global' }).click();
    await page.waitForLoadState('networkidle', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});
    await page.waitForTimeout(800);
    logger.info(`    ✓ Vista Global lista`);
  } catch (err) {
    logger.warn(`    ⚠ Error volviendo a Vista Global: ${err.message}`);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// PASO 1 — Filtrar Vista Global (DataTables search)
// ═════════════════════════════════════════════════════════════════════════════

async function filtrarVistaGlobal(page, numeroExpediente) {
  logger.info(`  [PASO 1] Filtrando: "${numeroExpediente}"`);

  // DataTables genera input con type="search" o dentro de .dataTables_filter
  const sels = [
    '.dataTables_filter input',
    'input[type="search"]',
    'input[aria-controls]',
  ];

  let input = null;
  for (const sel of sels) {
    const el = page.locator(sel).first();
    if (await el.isVisible({ timeout: 2000 }).catch(() => false)) {
      input = el; break;
    }
  }

  if (!input) {
    // Debug completo
    const inputs = await page.locator('input:visible').all();
    logger.warn(`    ⚠ Sin input de búsqueda. Inputs visibles (${inputs.length}):`);
    for (const i of inputs) {
      logger.warn(`      id="${await i.getAttribute('id').catch(()=>'')}" `
        + `type="${await i.getAttribute('type').catch(()=>'')}" `
        + `placeholder="${await i.getAttribute('placeholder').catch(()=>'')}" `
        + `class="${await i.getAttribute('class').catch(()=>'')}" `);
    }
    throw new Error('No se encontró el input de búsqueda en Vista Global');
  }

  await input.clear();
  await input.fill(numeroExpediente);
  await page.waitForTimeout(1500); // DataTables filtra client-side

  const filas = await page.locator('table tbody tr').all();
  if (filas.length === 0) { logger.info(`    → No encontrado (0 filas)`); return false; }
  if (await filas[0].locator('td[colspan]').count() > 0) { logger.info(`    → No encontrado (sin resultados)`); return false; }

  const txt = await filas[0].locator('td').allTextContents();
  logger.info(`    → ${filas.length} fila(s). Primera: [${txt.slice(0,3).join(' | ')}]`);
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PASO 2 — Click "Ver Expediente Electrónico"  (.btn en columna 7, misma página)
// ═════════════════════════════════════════════════════════════════════════════

async function abrirExpedienteElectronico(page) {
  logger.info(`  [PASO 2] Click en "Ver Expediente Electrónico"...`);

  // Del codegen: tr:nth-child(N) > td:nth-child(7) > .btn
  // Pero el número de fila varía — siempre es la primera fila del resultado filtrado.
  // Usamos la primera fila visible de la tabla.
  const btnVer = page.locator('table tbody tr:first-child td .btn').first();

  if (!await btnVer.isVisible({ timeout: 3000 }).catch(() => false)) {
    // Debug
    const btns = await page.locator('table tbody tr:first-child .btn').all();
    logger.warn(`    ⚠ No se encontró .btn. Botones en primera fila: ${btns.length}`);
    for (const b of btns) {
      logger.warn(`      texto="${(await b.textContent().catch(()=>''))?.trim()}" `
        + `class="${await b.getAttribute('class').catch(()=>'')}" `
        + `href="${await b.getAttribute('href').catch(()=>'')}" `);
    }
    return false;
  }

  const urlAntes = page.url();
  await btnVer.click();
  await page.waitForLoadState('domcontentloaded', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});
  await page.waitForTimeout(1200);
  logger.info(`    URL antes: ${urlAntes}`);
  logger.info(`    URL después: ${page.url()}`);
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PASO 3 — Leer columnas de la tabla del expediente
// ═════════════════════════════════════════════════════════════════════════════

async function leerColumnas(page) {
  await page.waitForSelector('table', { state: 'visible', timeout: TIMEOUT_SELECTOR }).catch(() => {});

  let headers = [];
  try {
    headers = (await page.locator('table thead th, table thead td').allTextContents()).map(h => h.trim());
  } catch { /* nada */ }
  logger.info(`    Headers: [${headers.join(' | ')}]`);

  // "Fecha de publicación"
  let colFecha = headers.findIndex(h => h.toLowerCase().includes('fecha') && h.toLowerCase().includes('public'));
  if (colFecha < 0) colFecha = headers.findIndex(h => h.toLowerCase().includes('fecha'));

  // "Documento Acuerdo"
  let colDocumento = headers.findIndex(h => h.toLowerCase().includes('documento') && h.toLowerCase().includes('acuerdo'));
  if (colDocumento < 0) colDocumento = headers.findIndex(h => h.toLowerCase().includes('acuerdo'));
  if (colDocumento < 0) colDocumento = headers.findIndex(h => h.toLowerCase().includes('documento'));

  // "Estado procesal" o descripción
  let colEstado = headers.findIndex(h => h.toLowerCase().includes('estado') && h.toLowerCase().includes('procesal'));
  if (colEstado < 0) colEstado = headers.findIndex(h =>
    h.toLowerCase().includes('estado') || h.toLowerCase().includes('síntesis') || h.toLowerCase().includes('descripci'));

  logger.info(`    Cols → fecha:${colFecha} | documento:${colDocumento} | estado:${colEstado}`);
  if (colFecha     < 0) logger.warn(`    ⚠ No se encontró columna "Fecha de publicación"`);
  if (colDocumento < 0) logger.warn(`    ⚠ No se encontró columna "Documento Acuerdo"`);

  return { colFecha, colDocumento, colEstado };
}

// ═════════════════════════════════════════════════════════════════════════════
// PAGINACIÓN — ir a última página y recorrer de atrás hacia adelante
// ═════════════════════════════════════════════════════════════════════════════

/**
 * Del codegen: page.getByRole('link', { name: '8' })
 * DataTables muestra los números de página como links.
 * Para ir a la última: buscar el número más alto visible, o el botón Last.
 */
async function irAUltimaPagina(page) {
  // Intentar botón Last primero
  const last = page.locator('.dataTables_paginate .last, a.paginate_button.last').first();
  if (await last.isVisible({ timeout: 1500 }).catch(() => false)) {
    const cls = await last.getAttribute('class').catch(() => '');
    if (!cls.includes('disabled')) {
      await last.click();
      await page.waitForTimeout(800);
      logger.info(`    → Click "Last" → última página`);
      return;
    }
  }
  // Buscar el número de página más alto visible en la paginación
  const pagLinks = await page.locator('.dataTables_paginate a.paginate_button, .dataTables_paginate a').all();
  let maxPag = 1;
  let maxEl  = null;
  for (const el of pagLinks) {
    const txt = (await el.textContent().catch(() => '')).trim();
    const n   = parseInt(txt, 10);
    if (!isNaN(n) && n > maxPag) { maxPag = n; maxEl = el; }
  }
  if (maxEl) {
    await maxEl.click();
    await page.waitForTimeout(800);
    logger.info(`    → Click página ${maxPag}`);
  } else {
    logger.info(`    → Sin paginación, solo hay una página`);
  }
}

async function irAPaginaAnterior(page) {
  const prev = page.locator('.dataTables_paginate .previous, a.paginate_button.previous').first();
  if (!await prev.isVisible({ timeout: 1000 }).catch(() => false)) return false;
  const cls = await prev.getAttribute('class').catch(() => '');
  if (cls.includes('disabled')) return false;
  await prev.click();
  await page.waitForTimeout(800);
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PASO 4 — Buscar filas de HOY desde la última página hacia atrás
// ═════════════════════════════════════════════════════════════════════════════

async function buscarFilasDeHoyDesdeUltima(page, colFecha) {
  logger.info(`  [PASO 4] Buscando fechas de hoy (desde última página)...`);
  await irAUltimaPagina(page);

  const resultado = []; // { indiceFila }  — solo necesitamos el índice en la página actual
  // Nota: como extraemos los datos inmediatamente después (misma sesión de paginación),
  // guardamos también el número de página para poder navegar de vuelta si hace falta.
  let numPag = await obtenerPaginaActual(page);

  while (true) {
    const filas = await page.locator('table tbody tr').all();
    if (filas.length === 0) break;
    if (await filas[0].locator('td[colspan]').count() > 0) break;

    logger.info(`    Página ${numPag}: ${filas.length} fila(s) — revisando de abajo a arriba`);

    let hayDeHoyEnEstaPag = false;

    for (let i = filas.length - 1; i >= 0; i--) {
      const celdas = await filas[i].locator('td').allTextContents();

      let textoFecha = '';
      if (colFecha >= 0 && colFecha < celdas.length) {
        textoFecha = celdas[colFecha].trim();
      } else {
        textoFecha = celdas.find(c => /\d{1,2}[\/-]\d{1,2}[\/-]\d{4}/.test(c.trim())) || '';
      }

      if (textoFecha && esFechaHoy(textoFecha)) {
        logger.info(`    ✓ HOY pág ${numPag}, fila ${i+1}: "${textoFecha}"`);
        resultado.push({ pagina: numPag, indiceFila: i });
        hayDeHoyEnEstaPag = true;
      } else if (textoFecha) {
        // Fecha distinta a hoy → ya no hay más publicaciones de hoy
        logger.info(`    Fecha "${textoFecha}" ≠ hoy → deteniendo`);
        return resultado;
      }
      // celda vacía → continuar
    }

    // Toda la página era de hoy → ir a la anterior
    if (hayDeHoyEnEstaPag) {
      const hayAnterior = await irAPaginaAnterior(page);
      if (!hayAnterior) break;
      numPag--;
    } else {
      break;
    }
  }

  logger.info(`    Total filas HOY: ${resultado.length}`);
  return resultado;
}

async function obtenerPaginaActual(page) {
  try {
    const txt = await page.locator('.dataTables_paginate .paginate_button.current').first().textContent();
    const n = parseInt(txt.trim(), 10);
    if (!isNaN(n)) return n;
  } catch { /* */ }
  return 1;
}

// ═════════════════════════════════════════════════════════════════════════════
// PASO 5 — Extraer estado procesal y descargar PDFs de una fila
// Del codegen: el PDF se abre con .btn y se descarga con waitForEvent('download')
// ═════════════════════════════════════════════════════════════════════════════

async function extraerDatosDeFila(page, indiceFila, colDocumento, colEstado, numExpediente, indicePdf) {
  const fila   = page.locator('table tbody tr').nth(indiceFila);
  const celdas = await fila.locator('td').allTextContents();

  // ── Estado procesal ──────────────────────────────────────────────────────
  let estadoProcesal = colEstado >= 0 && colEstado < celdas.length ? celdas[colEstado].trim() : '';
  if (!estadoProcesal) estadoProcesal = celdas.filter(c => c.trim()).join(' | ');

  // ── Descargar PDF(s) desde la columna "Documento Acuerdo" ────────────────
  // Del codegen: td:nth-child(6) > .btn  (o la columna que sea)
  // Cada click en .btn dispara una descarga
  const rutasPdf = [];
  const urlsPdf  = [];

  const celdaDoc = colDocumento >= 0 ? fila.locator('td').nth(colDocumento) : fila;
  const botonesDoc = await celdaDoc.locator('.btn').all();

  logger.info(`    Fila ${indiceFila+1}: ${botonesDoc.length} botón(es) de documento`);

  for (let b = 0; b < botonesDoc.length; b++) {
    try {
      const nombreArchivo = generarNombreArchivo(numExpediente, indicePdf, b);
      const ruta = await descargarConBoton(page, botonesDoc[b], nombreArchivo);
      if (ruta) rutasPdf.push(ruta);
      // Guardar la URL del iframe como referencia
      // (después del click el iframe puede tener la URL del PDF)
    } catch (err) {
      logger.warn(`    ⚠ Error en botón ${b+1}: ${err.message}`);
    }
  }

  // Si no hay .btn, buscar links normales como fallback
  if (botonesDoc.length === 0) {
    const links = await celdaDoc.locator('a').all();
    logger.warn(`    ⚠ Sin botones .btn en columna documento. Links: ${links.length}`);
    for (const l of links) {
      const href = await l.getAttribute('href').catch(() => '');
      if (href) {
        const url = href.startsWith('http') ? href : new URL(href, page.url()).href;
        urlsPdf.push(url);
        logger.info(`    → Link PDF: ${url}`);
      }
    }
  }

  return { estadoProcesal, rutasPdf, urlsPdf };
}

/**
 * Hace click en un botón y captura la descarga resultante.
 * Del codegen: page.waitForEvent('download') + click
 */
async function descargarConBoton(page, boton, nombreArchivo) {
  const dir = DIR_OUTPUT_PDFS || './output/pdfs';
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const rutaDestino = path.join(dir, nombreArchivo);

  try {
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20000 }),
      boton.click(),
    ]);
    await download.saveAs(rutaDestino);
    logger.info(`    → Descargado: ${rutaDestino}`);
    return rutaDestino;
  } catch (err) {
    // Si no descarga directamente, puede que abra un iframe con el PDF
    // En ese caso capturamos la URL del iframe
    logger.warn(`    ⚠ No fue descarga directa: ${err.message}`);
    try {
      // Intentar obtener URL del iframe que se haya abierto
      await page.waitForTimeout(1500);
      const frames = page.frames();
      for (const frame of frames) {
        const url = frame.url();
        if (url && url !== 'about:blank' && (url.includes('pdf') || url.includes('Documento') || url.includes('documento'))) {
          logger.info(`    → URL iframe PDF: ${url}`);
          // Descargar via fetch
          return await descargarViaFetch(page, url, rutaDestino);
        }
      }
    } catch { /* */ }
    return null;
  }
}

async function descargarViaFetch(page, url, rutaDestino) {
  try {
    const buffer = await page.evaluate(async (u) => {
      const resp = await fetch(u, { credentials: 'include' });
      const buf  = await resp.arrayBuffer();
      return Array.from(new Uint8Array(buf));
    }, url);
    fs.writeFileSync(rutaDestino, Buffer.from(buffer));
    logger.info(`    → Guardado via fetch: ${rutaDestino}`);
    return rutaDestino;
  } catch (err) {
    logger.warn(`    ⚠ Error fetch: ${err.message}`);
    return null;
  }
}

function generarNombreArchivo(numExpediente, indiceFila, indiceBoton) {
  const exp   = String(numExpediente || 'exp').replace(/[\/\\:*?"<>|]/g, '_').replace(/\s+/g,'_').substring(0, 50);
  const fecha = getFechaActualParaExcel().replace(/\//g, '-');
  return `${exp}_${fecha}_f${indiceFila+1}_b${indiceBoton+1}.pdf`;
}

// ═════════════════════════════════════════════════════════════════════════════
// NAVEGAR A PÁGINA ESPECÍFICA (para extraer datos en página distinta a actual)
// ═════════════════════════════════════════════════════════════════════════════

async function irAPagina(page, objetivo) {
  // Intentar click directo en el número de página (como en el codegen: getByRole('link', { name: '8' }))
  const linkPag = page.getByRole('link', { name: String(objetivo), exact: true });
  if (await linkPag.isVisible({ timeout: 1000 }).catch(() => false)) {
    await linkPag.click();
    await page.waitForTimeout(700);
    return;
  }
  // Fallback: ir a primera y avanzar
  const first = page.locator('.dataTables_paginate .first, a.paginate_button.first').first();
  if (await first.isVisible({ timeout: 1000 }).catch(() => false)) {
    await first.click(); await page.waitForTimeout(700);
  }
  for (let p = 2; p <= objetivo; p++) {
    const next = page.locator('.dataTables_paginate .next, a.paginate_button.next').first();
    if (await next.isVisible({ timeout: 1000 }).catch(() => false)) {
      await next.click(); await page.waitForTimeout(700);
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// ORQUESTADOR PRINCIPAL
// ═════════════════════════════════════════════════════════════════════════════

async function procesarExpediente(context, pageVistaGlobal, expediente) {
  const { expediente: numExp, rowIndex } = expediente;
  logger.info(`\n${'─'.repeat(60)}`);
  logger.info(`Expediente: ${numExp}  |  ${expediente.autoridad||''}  |  ${expediente.ciudad||''}`);

  try {
    // PASO 1 — Filtrar
    if (!await filtrarVistaGlobal(pageVistaGlobal, numExp)) {
      await volverAVistaGlobal(pageVistaGlobal);
      return { ok: true, resultados: [] };
    }

    // PASO 2 — Abrir expediente (misma página)
    if (!await abrirExpedienteElectronico(pageVistaGlobal)) {
      await volverAVistaGlobal(pageVistaGlobal);
      return { ok: true, resultados: [] };
    }

    // PASO 3 — Columnas
    const { colFecha, colDocumento, colEstado } = await leerColumnas(pageVistaGlobal);

    // PASO 4 — Buscar filas de hoy
    const filasHoy = await buscarFilasDeHoyDesdeUltima(pageVistaGlobal, colFecha);

    if (filasHoy.length === 0) {
      logger.info(`  → Sin publicaciones HOY. Volviendo a Vista Global.`);
      await volverAVistaGlobal(pageVistaGlobal);
      return { ok: true, resultados: [] };
    }

    logger.info(`  → ${filasHoy.length} publicación(es) de hoy`);

    // PASO 5 — Extraer datos navigando a cada página donde hay filas
    const resultados = [];
    let paginaActual = await obtenerPaginaActual(pageVistaGlobal);

    for (let f = 0; f < filasHoy.length; f++) {
      const { pagina, indiceFila } = filasHoy[f];

      if (pagina !== paginaActual) {
        await irAPagina(pageVistaGlobal, pagina);
        paginaActual = pagina;
      }

      const { estadoProcesal, rutasPdf, urlsPdf } = await extraerDatosDeFila(
        pageVistaGlobal, indiceFila, colDocumento, colEstado, numExp, f
      );

      resultados.push({
        rowIndex,
        estadoProcesal: estadoProcesal || `Publicación ${getFechaActualParaExcel()}`,
        fechaEstado: getFechaActualParaExcel(),
        urlsPdf,
        rutasPdf,
      });
      logger.info(`  → [${f+1}] "${estadoProcesal.substring(0,70)}" | PDFs: ${rutasPdf.length}`);
    }

    await volverAVistaGlobal(pageVistaGlobal);
    return { ok: true, resultados };

  } catch (err) {
    logger.error(`  ✗ Error: ${err.message}`);
    await volverAVistaGlobal(pageVistaGlobal).catch(() => {});
    return { ok: false, resultados: [], error: err.message };
  }
}

module.exports = { procesarExpediente, volverAVistaGlobal };
