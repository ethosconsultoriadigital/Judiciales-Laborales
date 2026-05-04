/**
 * Login en el portal PJF - Tribunales Laborales
 * Flujo exacto grabado con Playwright codegen:
 *   1. Ir a LoginLaboral
 *   2. Click "Ingresa al Portal"
 *   3. Click "Tribunales Laborales"
 *   4. Llenar usuario y contraseña
 *   5. Click "Ingresar"
 *   6. Click Submit (form2)
 *   7. Click "Consulta de Expediente Electrónico"
 *   8. Click "Vista Global"
 */

const logger = require('../utils/logger');
const { TIMEOUT_NAVEGACION } = require('../config/constants');

const URL_LOGIN = 'https://www.serviciosenlinea.pjf.gob.mx/juicioenlinea/Home/LoginLaboral';

async function loginYNavegar(page, { user, password }) {
  logger.info('Navegando al portal...');
  await page.goto(URL_LOGIN, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_NAVEGACION });

  // 1. Click "Ingresa al Portal"
  await page.getByRole('button', { name: 'Ingresa al Portal' }).click();
  await page.waitForLoadState('networkidle', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});

  // 2. Click "Tribunales Laborales"
  await page.getByRole('link', { name: 'Tribunales Laborales' }).click();
  await page.waitForLoadState('networkidle', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});

  // 3. Usuario — triple click para asegurar foco y limpieza
  const userBox = page.getByRole('textbox', { name: 'Usuario', exact: true });
  await userBox.click();
  await userBox.click();
  await userBox.click();
  await userBox.fill(user);

  // 4. Contraseña
  const passBox = page.getByRole('textbox', { name: 'Contraseña de Usuario' });
  await passBox.click();
  await passBox.click();
  await passBox.fill(password);

  // 5. Click "Ingresar"
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.waitForLoadState('networkidle', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});

  // 6. Submit (selección de rol)
  await page.locator('#form2').getByRole('button', { name: 'Submit' }).click();
  await page.waitForLoadState('networkidle', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});

  logger.info('Login completado. URL: ' + page.url());

  // 7. Abrir menú "Consulta de Expediente Electrónico"
  await page.getByRole('button', { name: 'Consulta de Expediente Electr' }).click();
  await page.waitForTimeout(600);

  // 8. Click "Vista Global"
  await page.getByRole('link', { name: 'Vista Global' }).click();
  await page.waitForLoadState('networkidle', { timeout: TIMEOUT_NAVEGACION }).catch(() => {});
  await page.waitForTimeout(800);

  logger.info('En Vista Global. URL: ' + page.url());
}

module.exports = { loginYNavegar };
