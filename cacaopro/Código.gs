/*************************************************************
 * CACAOPRO  ·  Gestión de acopio, mercado y clientes de cacao
 * Backend: Google Apps Script  ·  Base de datos: Google Sheets
 * Mercado de referencia: ICE Nueva York (CC=F, USD/tonelada)
 * Plaza: Ecuador  ·  Unidad comercial: quintal (45,36 kg)
 *************************************************************/

var APP = { nombre: 'CacaoPro', version: '1.0.0', plaza: 'Ecuador' };

var HOJAS = {
  CONFIG:       'Config',
  CONTACTOS:    'Contactos',
  COMPRAS:      'Compras',
  VENTAS:       'Ventas',
  RECORDATORIOS:'Recordatorios',
  PLANTILLAS:   'Plantillas',
  ANTICIPOS:    'Anticipos',
  PRECIOS:      'PreciosHist',
  NOTICIAS:     'Noticias',
  LOG:          'Log'
};

var COLUMNAS = {
  Config:        ['clave','valor','descripcion'],
  Contactos:     ['id','rol','nombre','telefono','sector','tipo_cacao','hectareas','notas','fecha_registro','dias_recontacto','estado'],
  Compras:       ['id','fecha','contacto_id','contacto_nombre','tipo','quintales','humedad','precio_qq','total','pagado','saldo','qq_seco_equiv','calidad','notas','baldes','precio_balde','unidades','unidad','precio_unidad','quintales_brutos','libras_descontadas','comprobante'],
  Ventas:        ['id','fecha','contacto_id','contacto_nombre','quintales','precio_qq','total','costo_qq','margen_total','margen_pct','notas'],
  Recordatorios: ['id','contacto_id','contacto_nombre','telefono','tipo','fecha_objetivo','mensaje','estado','creado','completado'],
  Plantillas:    ['id','nombre','categoria','texto'],
  Anticipos:     ['id','fecha','contacto_id','contacto_nombre','tipo','monto','notas'],
  PreciosHist:   ['fecha','ice_usd_t','var_pct','precio_ref_qq','precio_max_pagar_qq','senal','fuente'],
  Noticias:      ['fecha','titulo','fuente','url','impacto','score','idioma'],
  Log:           ['fecha','evento','detalle']
};

var CONFIG_DEFAULT = [
  ['contrato_bolsa',          'CCH7 · marzo 2027', 'Contrato que sigues en ICE Nueva York'],
  ['ganancia_exportador_usd_t', 300, 'Lo que se queda el exportador sobre la bolsa (USD por tonelada)'],
  ['quintales_por_tonelada',  22,    'Cuántos quintales entran en 1.000 kg'],
  ['ganancia_qq_baba',        35,    'Tu ganancia por quintal cuando compras en baba (USD)'],
  ['baldes_baba_qq',          7,     'Baldes de baba que hacen un quintal'],
  ['ganancia_qq_seco',        15,    'Tu ganancia por quintal cuando compras ya seco (USD)'],
  ['baldes_seco_qq',          4,     'Baldes de cacao seco que hacen un quintal'],
  ['precio_manual_valor',     '',    'Cierre de la bolsa puesto a mano (se usa si es más nuevo que el automático)'],
  ['precio_manual_fecha',     '',    'De qué día es el cierre puesto a mano (aaaa-mm-dd)'],
  ['lugar_tendal',            'Quevedo, Ecuador', 'Sector del que se lee el clima del tendal'],
  ['clima_lat',               '',    'Latitud del tendal (la app la completa sola desde el sector)'],
  ['clima_lon',               '',    'Longitud del tendal (la app la completa sola desde el sector)'],
  ['alerta_lluvia_mm',        '0.15','Lluvia que cuenta como mojar el grano (mm cada 15 min)'],
  ['alerta_lluvia_prob',      60,    'Probabilidad de lluvia que dispara el aviso de recoger (%)'],
  ['alerta_lluvia_horas',     3,     'Con cuántas horas de anticipación avisar'],
  ['humedad_base',            7,     'Humedad que suelen traer los sacos (%), solo para dejarla puesta'],
  ['codigo_pais_whatsapp',    '593', 'Código de país para los enlaces de WhatsApp (Ecuador = 593)'],
  ['dias_recontacto_default', 15,    'Días sin comprar antes de recordar el contacto a un agricultor'],
  ['dias_recontacto_comprador',10,   'Días sin vender antes de recordar el contacto a un comprador'],
  ['email_alertas',           '',    'Correo para el resumen diario (dejar vacío para no enviar)'],
  ['alerta_var_pct',          3,     'Variación diaria de la bolsa que dispara una alerta (%)'],
  ['nombre_negocio',          'Acopio de Cacao', 'Nombre que aparece en los mensajes de WhatsApp'],
  ['minutos_actualizar',      '30',  'Cada cuantos minutos vuelve a buscar el precio de la bolsa'],
  ['ruc',                     '',    'RUC del negocio, para el comprobante que recibe el agricultor'],
  ['serie_comprobante',       '001-001','Serie del comprobante: establecimiento y punto de emision'],
  ['nombre_responsable',      'Sebastián',       'Quien firma los mensajes de WhatsApp'],
  ['carpeta_guias',           '',    'Enlace a la carpeta con los videos de la guía']
];

var PLANTILLAS_DEFAULT = [
  ['Precio del día','precio','Buen día {nombre}, le saluda {responsable} de {negocio}. El precio de hoy {fecha} es de ${precio_qq} el quintal de cacao seco y ${precio_balde} el balde de baba. Si tiene grano listo, avíseme y paso a recogerlo.'],
  ['Gracias por la venta','fidelidad','{nombre}, gracias por su confianza. Ya quedó registrada su entrega de {quintales} quintales por ${total}. Su cacao salió con buena calidad. Cualquier cosa me escribe, estamos para servirle.'],
  ['Recordatorio de cosecha','recontacto','Hola {nombre}, ¿cómo va la mazorca? Según mi registro ya le toca cosecha. El precio está en ${precio_qq} el quintal. Dígame qué día paso.'],
  ['Mercado al alza','oportunidad','{nombre}, buena noticia: la bolsa subió y hoy puedo pagarle ${precio_qq} el quintal. Es un precio mejor que la semana pasada. Si quiere aprovechar, avíseme hoy.'],
  ['Recuerdo de saldo','cobro','Hola {nombre}, le recuerdo que queda un saldo pendiente de ${saldo} de su última entrega. Coordinemos el pago cuando guste.'],
  ['Oferta a comprador','venta','Buen día {nombre}. Tengo disponible {quintales} quintales de cacao seco, humedad bajo 7%, a ${precio_qq} el quintal. ¿Le interesa el lote?'],
  ['Anticipo disponible','fidelidad','{nombre}, como cliente frecuente le puedo adelantar parte del pago antes de la cosecha para que cubra jornales o insumos. Si le sirve, conversemos.']
];

/* ============================== ARRANQUE ============================== */

/* Sello de la forma de la base de datos. Se cambia cuando una actualizacion
   necesita columnas, ajustes o plantillas nuevas: la app se pone al dia sola la
   primera vez que alguien la abre, sin tener que ejecutar instalar() a mano. */
var VERSION_DATOS = '2026-12-17-comprobante';

function doGet() {
  try { migrar_(); } catch (e) { log_('migracion', 'no se pudo poner al dia: ' + e); }
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('CacaoPro')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(archivo) {
  return HtmlService.createHtmlOutputFromFile(archivo).getContent();
}

/**
 * EJECUTA ESTO UNA SOLA VEZ.
 * Crea la hoja de cálculo con todas las pestañas, la configuración y los
 * disparadores de monitoreo. Devuelve el enlace de la base de datos.
 */
function instalar() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SS_ID');
  var ss;
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('CacaoPro · Base de datos');
    props.setProperty('SS_ID', ss.getId());
  }

  migrar_(ss, true);

  crearDisparadores_();
  log_('instalacion', 'Base de datos lista: ' + ss.getUrl());

  var msg = 'LISTO. Base de datos creada:\n' + ss.getUrl();
  Logger.log(msg);
  return msg;
}

/**
 * Pone la base de datos al dia: pestanas, encabezados, columnas nuevas, ajustes
 * nuevos y plantillas. Es seguro ejecutarla mil veces: no pisa ningun valor que
 * Sebastian ya haya puesto, solo agrega lo que falte.
 */
function migrar_(ss, forzar) {
  var props = PropertiesService.getScriptProperties();
  if (!forzar && props.getProperty('VERSION_DATOS') === VERSION_DATOS) return;
  ss = ss || getSS_();

  Object.keys(COLUMNAS).forEach(function (nombre) {
    var hoja = ss.getSheetByName(nombre);
    if (!hoja) hoja = ss.insertSheet(nombre);
    var cab = COLUMNAS[nombre];
    if (hoja.getMaxColumns() < cab.length) hoja.insertColumnsAfter(hoja.getMaxColumns(), cab.length - hoja.getMaxColumns());
    hoja.getRange(1, 1, 1, cab.length).setValues([cab])
        .setFontWeight('bold').setBackground('#3b2412').setFontColor('#f6e7d3');
    hoja.setFrozenRows(1);
  });

  var hoja1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Hoja1');
  if (hoja1 && ss.getSheets().length > 1) ss.deleteSheet(hoja1);

  // Configuración inicial
  var cfg = ss.getSheetByName(HOJAS.CONFIG);
  if (cfg.getLastRow() < 2) {
    cfg.getRange(2, 1, CONFIG_DEFAULT.length, 3).setValues(CONFIG_DEFAULT);
  } else {
    // Ya hay configuración: agrega sólo las claves nuevas, sin pisar los valores del usuario.
    var tiene = {};
    cfg.getRange(2, 1, cfg.getLastRow() - 1, 1).getValues().forEach(function (f) { tiene[String(f[0]).trim()] = true; });
    var nuevas = CONFIG_DEFAULT.filter(function (c) { return !tiene[c[0]]; });
    if (nuevas.length) {
      cfg.getRange(cfg.getLastRow() + 1, 1, nuevas.length, 3).setValues(nuevas);
      log_('migracion', 'Ajustes nuevos agregados: ' + nuevas.map(function (c) { return c[0]; }).join(', '));
    }
  }

  // Plantillas de WhatsApp
  var pl = ss.getSheetByName(HOJAS.PLANTILLAS);
  if (pl.getLastRow() < 2) {
    var filas = PLANTILLAS_DEFAULT.map(function (p, i) { return [i + 1, p[0], p[1], p[2]]; });
    pl.getRange(2, 1, filas.length, 4).setValues(filas);
  }

  // Las plantillas viejas hablaban del quintal en baba; ahora se paga por balde.
  if (pl.getLastRow() > 1) {
    var rango = pl.getRange(2, 4, pl.getLastRow() - 1, 1);
    var textos = rango.getValues();
    var tocados = 0;
    for (var t = 0; t < textos.length; t++) {
      var antes = String(textos[t][0]);
      var despues = antes.replace(/\{precio_baba\}/g, '{precio_balde}')
                         .replace(/\$\{precio_balde\} el quintal en baba/g, '${precio_balde} el balde de baba');
      if (despues !== antes) { textos[t][0] = despues; tocados++; }
    }
    if (tocados) { rango.setValues(textos); log_('migracion', tocados + ' plantillas actualizadas a {precio_balde}'); }
  }

  props.setProperty('VERSION_DATOS', VERSION_DATOS);
  log_('migracion', 'base de datos al dia: ' + VERSION_DATOS);
}

function crearDisparadores_() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'monitoreoDiario') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('monitoreoDiario').timeBased().atHour(17).everyDays(1).create();
}

/* ============================= UTILIDADES ============================= */

function getSS_() {
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  if (!id) throw new Error('Falta instalar la app. Ejecuta la función instalar() una vez.');
  return SpreadsheetApp.openById(id);
}

function hoja_(nombre) {
  var h = getSS_().getSheetByName(nombre);
  if (!h) throw new Error('No existe la pestaña ' + nombre);
  return h;
}

function leer_(nombre) {
  var h = hoja_(nombre);
  var ultima = h.getLastRow();
  if (ultima < 2) return [];
  var cab = COLUMNAS[nombre];
  var datos = h.getRange(2, 1, ultima - 1, cab.length).getValues();
  return datos.map(function (fila, i) {
    var o = { _fila: i + 2 };
    cab.forEach(function (c, j) { o[c] = normalizar_(fila[j]); });
    return o;
  }).filter(function (o) {
    return cab.some(function (c) { return o[c] !== '' && o[c] !== null && o[c] !== undefined; });
  });
}

function normalizar_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return v;
}

function agregar_(nombre, obj) {
  var cab = COLUMNAS[nombre];
  var fila = cab.map(function (c) { return obj[c] !== undefined && obj[c] !== null ? obj[c] : ''; });
  hoja_(nombre).appendRow(fila);
  return obj;
}

function actualizarFila_(nombre, numeroFila, obj) {
  var cab = COLUMNAS[nombre];
  var h = hoja_(nombre);
  var actual = h.getRange(numeroFila, 1, 1, cab.length).getValues()[0];
  var fila = cab.map(function (c, j) { return obj[c] !== undefined ? obj[c] : actual[j]; });
  h.getRange(numeroFila, 1, 1, cab.length).setValues([fila]);
  return obj;
}

function siguienteId_(nombre) {
  var filas = leer_(nombre);
  var max = 0;
  filas.forEach(function (f) { var n = parseInt(f.id, 10); if (!isNaN(n) && n > max) max = n; });
  return max + 1;
}

/* Pedir número y escribir la fila son dos pasos. Si entran dos guardados a la
   vez —el teléfono y el aviso diario, o un doble toque que pasó el filtro—
   los dos leen el mismo máximo y salen dos filas con el mismo id. El candado
   los pone en fila; si no lo consigue en diez segundos, avisa en vez de
   escribir encima. */
function conCandado_(fn) {
  var candado = LockService.getScriptLock();
  if (!candado.tryLock(10000)) {
    throw new Error('La aplicación está guardando otra cosa. Espera un momento y vuelve a intentar.');
  }
  try { return fn(); } finally { candado.releaseLock(); }
}

function hoyISO_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function dias_(desdeISO, hastaISO) {
  if (!desdeISO) return null;
  var a = new Date(desdeISO + 'T12:00:00');
  var b = hastaISO ? new Date(hastaISO + 'T12:00:00') : new Date();
  return Math.round((b - a) / 86400000);
}

function num_(v, def) {
  var n = parseFloat(v);
  return isNaN(n) ? (def === undefined ? 0 : def) : n;
}

function r2_(n) { return Math.round(n * 100) / 100; }

function log_(evento, detalle) {
  try { agregar_(HOJAS.LOG, { fecha: new Date(), evento: evento, detalle: String(detalle).slice(0, 400) }); } catch (e) {}
}

function config_() {
  var c = {};
  leer_(HOJAS.CONFIG).forEach(function (f) { c[String(f.clave)] = f.valor; });
  CONFIG_DEFAULT.forEach(function (d) { if (c[d[0]] === undefined || c[d[0]] === '') c[d[0]] = d[1]; });
  return c;
}

/* ====================== MERCADO: PRECIOS DE BOLSA ====================== */

/**
 * Serie histórica diaria del cacao en ICE Nueva York (USD por tonelada).
 * Fuente principal: Yahoo Finance (CC=F). Respaldo: Stooq.
 */
/* Cada cuanto se vuelve a preguntar a la bolsa. El limite de abajo no es un
   capricho: el cacao de ICE Nueva York solo se negocia de 4:45 a 13:30 hora de
   Ecuador, y fuera de eso no hay nada nuevo que traer. Ademas el numero que
   usa Sebastian es la apertura, que queda fija a las 4:45 y ya no cambia en
   todo el dia: preguntar cada minuto no la movería. Lo que si se mueve es el
   ultimo negociado, que la app muestra aparte, como referencia.
   El maximo es el de CacheService: seis horas. */
function minutosActualizar_(cfg) {
  var m = num_((cfg || config_()).minutos_actualizar, 30);
  if (m < 15) m = 15;
  if (m > 360) m = 360;
  return Math.round(m);
}

function serieMercado_(forzar) {
  var cache = CacheService.getScriptCache();
  if (!forzar) {
    var guardado = cache.get('serie_cacao');
    if (guardado) { try { return JSON.parse(guardado); } catch (e) {} }
  }
  var serie = null;
  try { serie = fuenteYahoo_(); } catch (e) { log_('error_yahoo', e.message); }
  if (!serie || serie.length < 30) {
    try { serie = fuenteStooq_(); } catch (e2) { log_('error_stooq', e2.message); }
  }
  if (!serie || !serie.length) {
    var hist = leer_(HOJAS.PRECIOS).filter(function (p) { return p.ice_usd_t; });
    serie = hist.map(function (p) { return { fecha: p.fecha, cierre: num_(p.ice_usd_t) }; });
  }
  if (serie && serie.length) cache.put('serie_cacao', JSON.stringify(serie), minutosActualizar_() * 60);
  return serie || [];
}

function fuenteYahoo_() {
  var url = 'https://query1.finance.yahoo.com/v8/finance/chart/CC%3DF?range=1y&interval=1d';
  var res = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CacaoPro/1.0)' }
  });
  if (res.getResponseCode() !== 200) throw new Error('Yahoo HTTP ' + res.getResponseCode());
  var j = JSON.parse(res.getContentText());
  var r = j.chart.result[0];
  var t = r.timestamp || [];
  var c = r.indicators.quote[0].close || [];
  var a = r.indicators.quote[0].open || [];
  var out = [];
  for (var i = 0; i < t.length; i++) {
    if (c[i] == null) continue;
    out.push({
      fecha: Utilities.formatDate(new Date(t[i] * 1000), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
      cierre: Math.round(c[i] * 100) / 100,
      // La apertura es la que fija lo que Sebastian paga; ver precioBase_.
      apertura: a[i] == null ? null : Math.round(a[i] * 100) / 100
    });
  }
  return out;
}

function fuenteStooq_() {
  var url = 'https://stooq.com/q/d/l/?s=cc.f&i=d';
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Stooq HTTP ' + res.getResponseCode());
  var lineas = res.getContentText().split('\n');
  var out = [];
  for (var i = 1; i < lineas.length; i++) {
    var p = lineas[i].split(',');
    if (p.length < 5 || !p[0]) continue;
    var cierre = parseFloat(p[4]);
    if (isNaN(cierre)) continue;
    var ap = parseFloat(p[1]);              // Fecha,Apertura,Maximo,Minimo,Cierre,Volumen
    out.push({ fecha: p[0], cierre: cierre, apertura: isNaN(ap) ? null : ap });
  }
  return out.slice(-260);
}

/* ===================== ANALÍTICA Y PREDICCIÓN ===================== */

function sma_(arr, n) {
  if (arr.length < n) return null;
  var s = 0;
  for (var i = arr.length - n; i < arr.length; i++) s += arr[i];
  return s / n;
}

function rsi_(arr, n) {
  n = n || 14;
  if (arr.length < n + 1) return null;
  var g = 0, p = 0;
  for (var i = arr.length - n; i < arr.length; i++) {
    var d = arr[i] - arr[i - 1];
    if (d >= 0) g += d; else p -= d;
  }
  if (p === 0) return 100;
  var rs = (g / n) / (p / n);
  return Math.round(100 - 100 / (1 + rs));
}

function desvio_(arr) {
  if (arr.length < 2) return 0;
  var m = arr.reduce(function (a, b) { return a + b; }, 0) / arr.length;
  var v = arr.reduce(function (a, b) { return a + Math.pow(b - m, 2); }, 0) / (arr.length - 1);
  return Math.sqrt(v);
}

/** Regresión lineal + momentum, con banda de confianza por error residual. */
function prediccion_(cierres) {
  var n = Math.min(45, cierres.length);
  if (n < 10) return null;
  var y = cierres.slice(-n);
  var sx = 0, sy = 0, sxy = 0, sxx = 0;
  for (var i = 0; i < n; i++) { sx += i; sy += y[i]; sxy += i * y[i]; sxx += i * i; }
  var pend = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  var inter = (sy - pend * sx) / n;
  var resid = [];
  for (var k = 0; k < n; k++) resid.push(y[k] - (inter + pend * k));
  var sigma = desvio_(resid);
  var ultimo = y[n - 1];

  // Momentum de corto plazo (10 ruedas) mezclado con la tendencia lineal
  var mom = y.length > 10 ? (ultimo - y[y.length - 11]) / 10 : pend;
  var pendMix = pend * 0.6 + mom * 0.4;

  function proyectar(h) {
    var central = ultimo + pendMix * h;
    var banda = 1.96 * sigma * Math.sqrt(h / 5 + 1);
    return {
      horizonte: h,
      central: r2_(central),
      min: r2_(central - banda),
      max: r2_(central + banda),
      cambio_pct: r2_((central / ultimo - 1) * 100)
    };
  }
  return {
    pendiente_diaria: r2_(pendMix),
    error_tipico: r2_(sigma),
    d7: proyectar(5),
    d30: proyectar(21)
  };
}

/* El precio con el que Sebastian compra es el de la APERTURA del dia, no el
   ultimo negociado. Asi trabaja el: el exportador le cotiza en la manana con
   el valor con que abrio la bolsa, y ese queda fijo todo el dia aunque el
   mercado despues suba o baje. Si lo moviera el ultimo precio, dos agricultores
   que llegan el mismo dia recibirian precios distintos por el mismo cacao.

   El analisis (medias, tendencia, rango) sigue hecho con los cierres, que es
   lo correcto: un cierre resume la sesion entera, una apertura no.

   Si un dia la fuente no trae apertura, se usa el cierre de ese dia. */
function precioBase_(serie) {
  if (!serie || !serie.length) return 0;
  var u = serie[serie.length - 1];
  return num_(u.apertura) || num_(u.cierre);
}

function analizarMercado_(serie) {
  var cierres = serie.map(function (p) { return p.cierre; });
  var ult = cierres[cierres.length - 1];
  var ant = cierres.length > 1 ? cierres[cierres.length - 2] : ult;
  var s7 = sma_(cierres, 7), s20 = sma_(cierres, 20), s50 = sma_(cierres, 50);
  var ventana = cierres.slice(-60);
  var min60 = Math.min.apply(null, ventana), max60 = Math.max.apply(null, ventana);
  var posicion = max60 > min60 ? Math.round(((ult - min60) / (max60 - min60)) * 100) : 50;
  var vol = r2_((desvio_(cierres.slice(-20)) / ult) * 100);

  var tendencia = 'lateral';
  if (s7 && s20) {
    if (s7 > s20 * 1.01) tendencia = 'alcista';
    else if (s7 < s20 * 0.99) tendencia = 'bajista';
  }

  // Señal operativa para un acopiador: cuándo comprar agresivo y cuándo rotar inventario
  var senal, motivo;
  if (posicion <= 35 && tendencia !== 'bajista') {
    senal = 'COMPRAR FUERTE';
    motivo = 'La bolsa está en la parte baja de su rango de 60 días y la tendencia no es bajista. Es momento de asegurar volumen.';
  } else if (posicion >= 75 && tendencia === 'bajista') {
    senal = 'VENDER INVENTARIO';
    motivo = 'Precio alto pero perdiendo fuerza. Conviene sacar el grano que tienes en bodega y comprar solo lo seguro.';
  } else if (tendencia === 'alcista' && posicion < 75) {
    senal = 'COMPRAR';
    motivo = 'Tendencia al alza con espacio para seguir subiendo. Compra normal y guarda algo de inventario.';
  } else if (tendencia === 'bajista') {
    senal = 'COMPRAR CON CAUTELA';
    motivo = 'La tendencia es a la baja. Compra solo lo que puedas vender rápido y no acumules bodega.';
  } else {
    senal = 'MANTENER';
    motivo = 'Mercado lateral. Mantén tu ritmo normal de compra y cuida el margen.';
  }

  var ap = precioBase_(serie);
  return {
    ultimo: r2_(ult),
    apertura: r2_(ap),
    // cuanto se ha movido la bolsa desde que abrio: lo que Sebastian NO cobra hoy
    desde_apertura_pct: ap ? r2_((ult / ap - 1) * 100) : 0,
    anterior: r2_(ant),
    var_pct: r2_((ult / ant - 1) * 100),
    sma7: s7 ? r2_(s7) : null,
    sma20: s20 ? r2_(s20) : null,
    sma50: s50 ? r2_(s50) : null,
    min60: r2_(min60),
    max60: r2_(max60),
    posicion_rango: posicion,
    rsi: rsi_(cierres, 14),
    volatilidad_pct: vol,
    tendencia: tendencia,
    senal: senal,
    motivo: motivo,
    prediccion: prediccion_(cierres),
    fecha_dato: serie[serie.length - 1].fecha
  };
}

/* ================= MOTOR DE PRECIO AL PRODUCTOR ================= */

/**
 * La cadena de Sebastián, tal como él la explica:
 *   bolsa de Nueva York
 *   menos la ganancia del exportador (USD por tonelada)
 *   dividido para los quintales que entran en una tonelada  -> lo que te paga el exportador por quintal
 *   menos tu ganancia por quintal                           -> el techo que puedes pagar
 *   dividido para los baldes que ocupa un quintal           -> el precio por balde
 * Se calcula dos veces: la ganancia y los baldes no son los mismos en baba que en seco.
 */
function calcularPrecios_(iceUsdT, cfg, fechaBolsa, origen) {
  cfg = cfg || config_();
  var ice = num_(iceUsdT);
  var ganExp = num_(cfg.ganancia_exportador_usd_t, 300);
  var qt = num_(cfg.quintales_por_tonelada, 22) || 22;
  var neto = ice - ganExp;
  var ref = neto / qt;

  function lado(gan, baldes) {
    baldes = baldes || 1;
    var max = ref - num_(gan);
    return {
      ganancia_qq: r2_(num_(gan)),
      max_qq: r2_(max),
      baldes_qq: baldes,
      precio_balde: r2_(max / baldes)
    };
  }

  return {
    ice_usd_t: r2_(ice),
    contrato: String(cfg.contrato_bolsa || 'CC=F · ICE Nueva York'),
    fecha_bolsa: fechaBolsa || '',
    origen: origen || 'automatico',
    ganancia_exportador_usd_t: r2_(ganExp),
    neto_usd_t: r2_(neto),
    quintales_por_tonelada: qt,
    precio_ref_qq: r2_(ref),
    baba: lado(cfg.ganancia_qq_baba, num_(cfg.baldes_baba_qq, 7) || 7),
    seco: lado(cfg.ganancia_qq_seco, num_(cfg.baldes_seco_qq, 4) || 4)
  };
}

/**
 * Precios del día con el cierre puesto a mano ya aplicado, si lo hay.
 * Lo que Sebastián escribe manda mientras sea del mismo día o más nuevo que
 * lo que trae la bolsa sola.
 */
function preciosDelDia_(an, cfg) {
  cfg = cfg || config_();
  // la apertura manda; si por lo que sea no vino, el ultimo negociado
  var ice = num_(an && an.apertura) || num_(an && an.ultimo);
  var fecha = String((an && an.fecha_dato) || '');
  var origen = 'automatico';
  var manVal = num_(cfg.precio_manual_valor);
  var manFec = String(cfg.precio_manual_fecha || '').trim();
  if (manVal > 0 && manFec && manFec >= fecha) {
    ice = manVal;
    fecha = manFec;
    origen = 'manual';
  }
  return calcularPrecios_(ice, cfg, fecha, origen);
}

/**
 * Guarda (o quita) el cierre de la bolsa puesto a mano.
 * origen 'manual' lo guarda; cualquier otra cosa vuelve al automático.
 */
function api_guardarPrecioManual(cierre, fechaISO, origen) {
  var manual = String(origen || 'manual') === 'manual';
  api_guardarConfig({
    precio_manual_valor: manual ? num_(cierre) : '',
    precio_manual_fecha: manual ? String(fechaISO || hoyISO_()) : ''
  });
  var cfg = config_();
  log_('precio_manual', manual ? (num_(cierre) + ' del ' + fechaISO) : 'de vuelta al autom\u00e1tico');
  var serie = serieMercado_(false);
  var an = serie.length ? analizarMercado_(serie) : null;
  return { ok: true, config: cfg, precios: preciosDelDia_(an, cfg) };
}

/**
 * Libras que se descuentan de un lote por la humedad que trae el grano.
 * PENDIENTE DE CONFIRMAR CON SEBASTIAN: hoy se descuenta el porcentaje completo
 * (saco al 10% = 10 libras menos por quintal). Si el resta solo los puntos que
 * pasan de humedad_base, cambia la linea de abajo por:
 *   Math.max(0, num_(humedad) - num_(config_().humedad_base, 7))
 */
function librasPorHumedad_(quintales, humedad) {
  return r2_(num_(quintales) * 100 * (num_(humedad) / 100));
}

/* ======================== NOTICIAS Y SU IMPACTO ======================== */

var ALCISTA = ['déficit','deficit','sequía','sequia','drought','harmattan','enfermedad','escoba de bruja','swollen shoot','plaga','huelga','menor producción','menor produccion','cae la producción','caida de produccion','lower output','shortage','escasez','molienda récord','grindings rise','suben los precios','rally','contrabando','prohibición de exportación','export ban','lluvias escasas','el niño','el nino'];
var BAJISTA = ['superávit','superavit','surplus','mayor producción','mayor produccion','cosecha récord','cosecha record','buenas lluvias','aumento de oferta','mejor cosecha','demanda débil','demanda debil','weak demand','grindings fall','molienda cae','caen los precios','desplome','se desploma','baja el precio','oferta abundante','good rains','higher output','intervención','intervencion'];

function noticiasMercado_(forzar) {
  var cache = CacheService.getScriptCache();
  if (!forzar) {
    var g = cache.get('noticias_cacao');
    if (g) { try { return JSON.parse(g); } catch (e) {} }
  }
  var fuentes = [
    { url: 'https://news.google.com/rss/search?q=precio+del+cacao&hl=es-419&gl=EC&ceid=EC:es-419', idioma: 'es' },
    { url: 'https://news.google.com/rss/search?q=cacao+exportaci%C3%B3n+Ecuador&hl=es-419&gl=EC&ceid=EC:es-419', idioma: 'es' },
    { url: 'https://news.google.com/rss/search?q=cocoa+prices+OR+cocoa+crop+Ghana+OR+Ivory+Coast&hl=en-US&gl=US&ceid=US:en', idioma: 'en' }
  ];
  var vistos = {}, items = [];
  fuentes.forEach(function (f) {
    try {
      var res = UrlFetchApp.fetch(f.url, { muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) return;
      var doc = XmlService.parse(res.getContentText());
      var canal = doc.getRootElement().getChild('channel');
      canal.getChildren('item').slice(0, 15).forEach(function (it) {
        var titulo = it.getChildText('title') || '';
        if (!titulo || vistos[titulo]) return;
        vistos[titulo] = true;
        var pub = it.getChildText('pubDate') || '';
        var fecha = pub ? Utilities.formatDate(new Date(pub), Session.getScriptTimeZone(), 'yyyy-MM-dd') : hoyISO_();
        var fuente = titulo.indexOf(' - ') > -1 ? titulo.split(' - ').pop() : 'Google News';
        var ev = evaluarTitular_(titulo);
        items.push({
          fecha: fecha,
          titulo: titulo.replace(/ - [^-]+$/, ''),
          fuente: fuente,
          url: it.getChildText('link') || '',
          impacto: ev.impacto,
          score: ev.score,
          idioma: f.idioma
        });
      });
    } catch (e) { log_('error_noticias', e.message); }
  });
  items.sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
  items = items.slice(0, 30);
  if (items.length) cache.put('noticias_cacao', JSON.stringify(items), 3600);
  return items;
}

function evaluarTitular_(titulo) {
  var t = titulo.toLowerCase();
  var score = 0;
  ALCISTA.forEach(function (k) { if (t.indexOf(k) > -1) score += 1; });
  BAJISTA.forEach(function (k) { if (t.indexOf(k) > -1) score -= 1; });
  var impacto = score > 0 ? 'alcista' : (score < 0 ? 'bajista' : 'neutro');
  return { impacto: impacto, score: score };
}

function climaNoticias_(noticias) {
  var suma = 0, a = 0, b = 0;
  noticias.slice(0, 15).forEach(function (n) {
    suma += num_(n.score);
    if (n.impacto === 'alcista') a++;
    if (n.impacto === 'bajista') b++;
  });
  var texto = suma > 1 ? 'Las noticias apuntan a precios más altos' :
              (suma < -1 ? 'Las noticias apuntan a precios más bajos' : 'Noticias sin una dirección clara');
  return { score: suma, alcistas: a, bajistas: b, resumen: texto };
}

/* ===================== INVENTARIO Y RENTABILIDAD ===================== */

function inventario_() {
  var compras = leer_(HOJAS.COMPRAS);
  var ventas = leer_(HOJAS.VENTAS);
  var qqEntra = 0, costo = 0;
  compras.forEach(function (c) {
    var qq = num_(c.qq_seco_equiv) || num_(c.quintales);
    qqEntra += qq;
    costo += num_(c.total);
  });
  var qqSale = 0, ingreso = 0;
  ventas.forEach(function (v) { qqSale += num_(v.quintales); ingreso += num_(v.total); });

  var stock = r2_(qqEntra - qqSale);
  var costoProm = qqEntra > 0 ? costo / qqEntra : 0;
  var saldos = 0;
  compras.forEach(function (c) { saldos += num_(c.saldo); });
  // los pagos de saldo bajan la deuda (ver crm_)
  leer_(HOJAS.ANTICIPOS).forEach(function (a) {
    if (String(a.tipo).toLowerCase() === 'pago_saldo') saldos -= num_(a.monto);
  });
  if (saldos < 0) saldos = 0;

  return {
    qq_comprados: r2_(qqEntra),
    qq_vendidos: r2_(qqSale),
    stock_qq: stock,
    costo_promedio_qq: r2_(costoProm),
    valor_inventario: r2_(stock * costoProm),
    invertido: r2_(costo),
    ingresos: r2_(ingreso),
    por_pagar: r2_(saldos)
  };
}

function rentabilidad_(mes) {
  mes = mes || hoyISO_().slice(0, 7);
  var compras = leer_(HOJAS.COMPRAS).filter(function (c) { return String(c.fecha).slice(0, 7) === mes; });
  var ventas  = leer_(HOJAS.VENTAS).filter(function (v) { return String(v.fecha).slice(0, 7) === mes; });
  var compraTotal = 0, compraQq = 0, ventaTotal = 0, ventaQq = 0, margen = 0;
  compras.forEach(function (c) { compraTotal += num_(c.total); compraQq += num_(c.qq_seco_equiv) || num_(c.quintales); });
  ventas.forEach(function (v) { ventaTotal += num_(v.total); ventaQq += num_(v.quintales); margen += num_(v.margen_total); });
  return {
    mes: mes,
    compras_usd: r2_(compraTotal), compras_qq: r2_(compraQq),
    ventas_usd: r2_(ventaTotal), ventas_qq: r2_(ventaQq),
    utilidad: r2_(margen),
    margen_pct: ventaTotal > 0 ? r2_((margen / ventaTotal) * 100) : 0,
    precio_compra_prom: compraQq > 0 ? r2_(compraTotal / compraQq) : 0,
    precio_venta_prom: ventaQq > 0 ? r2_(ventaTotal / ventaQq) : 0,
    nro_compras: compras.length, nro_ventas: ventas.length
  };
}

/* =================== CRM: FIDELIDAD Y RIESGO DE FUGA =================== */

/**
 * Puntúa a cada contacto con una versión de RFM adaptada al acopio:
 * recencia de la última operación, frecuencia y volumen en quintales.
 */
function crm_() {
  var cfg = config_();
  var contactos = leer_(HOJAS.CONTACTOS).filter(function (c) { return c.estado !== 'inactivo'; });
  var compras = leer_(HOJAS.COMPRAS);
  var ventas = leer_(HOJAS.VENTAS);
  var anticipos = leer_(HOJAS.ANTICIPOS);
  var hoy = hoyISO_();

  var ops = {};
  function registrar(id, fecha, qq, usd, saldo) {
    if (!id) return;
    var k = String(id);
    if (!ops[k]) ops[k] = { fechas: [], qq: 0, usd: 0, saldo: 0 };
    ops[k].fechas.push(String(fecha));
    ops[k].qq += num_(qq);
    ops[k].usd += num_(usd);
    ops[k].saldo += num_(saldo);
  }
  compras.forEach(function (c) { registrar(c.contacto_id, c.fecha, num_(c.qq_seco_equiv) || num_(c.quintales), c.total, c.saldo); });
  ventas.forEach(function (v) { registrar(v.contacto_id, v.fecha, v.quintales, v.total, 0); });

  /* Anticipo y saldo son dos cosas distintas y se llevaban mezcladas:
     el anticipo es plata que Sebastián adelanta antes de la cosecha; el saldo
     es lo que quedó debiendo de una entrega que ya recibió. El saldo se
     escribía una vez en la fila de la compra y no bajaba nunca, así que la
     ficha del agricultor decía "Debe $200" para siempre y la agenda repetía
     el cobro todos los días. Un tipo nuevo, pago_saldo, lo descuenta. */
  var saldoAnticipos = {}, pagosSaldo = {};
  anticipos.forEach(function (a) {
    var k = String(a.contacto_id), t = String(a.tipo).toLowerCase();
    if (t === 'pago_saldo') {
      pagosSaldo[k] = (pagosSaldo[k] || 0) + num_(a.monto);
      return;
    }
    var signo = t === 'abono' ? -1 : 1;
    saldoAnticipos[k] = (saldoAnticipos[k] || 0) + signo * num_(a.monto);
  });

  var maxQq = 1;
  Object.keys(ops).forEach(function (k) { if (ops[k].qq > maxQq) maxQq = ops[k].qq; });

  var fichas = contactos.map(function (c) {
    var o = ops[String(c.id)] || { fechas: [], qq: 0, usd: 0, saldo: 0 };
    o.fechas.sort();
    var ultima = o.fechas.length ? o.fechas[o.fechas.length - 1] : '';
    var diasSin = ultima ? dias_(ultima, hoy) : null;

    // intervalo promedio entre operaciones
    var intervalos = [];
    for (var i = 1; i < o.fechas.length; i++) {
      var d = dias_(o.fechas[i - 1], o.fechas[i]);
      if (d > 0) intervalos.push(d);
    }
    var intervalo = intervalos.length
      ? Math.round(intervalos.reduce(function (a, b) { return a + b; }, 0) / intervalos.length)
      : num_(c.dias_recontacto, c.rol === 'comprador' ? num_(cfg.dias_recontacto_comprador, 10) : num_(cfg.dias_recontacto_default, 15));

    var pRec = diasSin === null ? 0 : Math.max(0, 40 - Math.min(40, (diasSin / Math.max(intervalo, 7)) * 20));
    var pFre = Math.min(30, o.fechas.length * 6);
    var pVol = Math.min(30, (o.qq / maxQq) * 30);
    var score = Math.round(pRec + pFre + pVol);

    var nivel = score >= 70 ? 'Oro' : (score >= 40 ? 'Plata' : 'Bronce');
    var riesgo = 'bajo';
    if (diasSin !== null && diasSin > intervalo * 2) riesgo = 'alto';
    else if (diasSin !== null && diasSin > intervalo * 1.3) riesgo = 'medio';
    if (diasSin === null) riesgo = 'nuevo';

    var proxima = ultima
      ? Utilities.formatDate(new Date(new Date(ultima + 'T12:00:00').getTime() + intervalo * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd')
      : hoy;

    return {
      id: c.id, rol: c.rol, nombre: c.nombre, telefono: c.telefono, sector: c.sector,
      tipo_cacao: c.tipo_cacao, hectareas: c.hectareas, notas: c.notas,
      operaciones: o.fechas.length, qq_total: r2_(o.qq), usd_total: r2_(o.usd),
      saldo_pendiente: r2_(Math.max(0, o.saldo - (pagosSaldo[String(c.id)] || 0))),
      saldo_entregas: r2_(o.saldo), saldo_pagado: r2_(pagosSaldo[String(c.id)] || 0),
      anticipo_pendiente: r2_(saldoAnticipos[String(c.id)] || 0),
      ultima_operacion: ultima, dias_sin_operar: diasSin, intervalo_dias: intervalo,
      score: score, nivel: nivel, puntos: Math.round(o.qq * 10), riesgo_fuga: riesgo,
      proxima_visita: proxima, vencido: ultima ? proxima <= hoy : true
    };
  });

  fichas.sort(function (a, b) { return b.score - a.score; });
  return fichas;
}

/** Lista de personas a contactar hoy, con el motivo. */
function agenda_() {
  var fichas = crm_();
  var hoy = hoyISO_();
  var items = [];

  leer_(HOJAS.RECORDATORIOS).forEach(function (r) {
    if (String(r.estado) === 'completado') return;
    if (String(r.fecha_objetivo) > hoy) return;
    items.push({
      origen: 'recordatorio', id: r.id, contacto_id: r.contacto_id, nombre: r.contacto_nombre,
      telefono: r.telefono, motivo: r.tipo || 'Recordatorio programado',
      detalle: r.mensaje, fecha: r.fecha_objetivo,
      atraso: dias_(String(r.fecha_objetivo), hoy), prioridad: 1
    });
  });

  fichas.forEach(function (f) {
    if (f.riesgo_fuga === 'alto') {
      items.push({
        origen: 'fuga', contacto_id: f.id, nombre: f.nombre, telefono: f.telefono,
        motivo: 'Riesgo de que lo gane otro intermediario',
        detalle: 'Lleva ' + f.dias_sin_operar + ' días sin operar y normalmente opera cada ' + f.intervalo_dias + ' días.',
        fecha: f.proxima_visita, atraso: f.dias_sin_operar - f.intervalo_dias, prioridad: 1
      });
    } else if (f.vencido && f.ultima_operacion) {
      items.push({
        origen: 'ciclo', contacto_id: f.id, nombre: f.nombre, telefono: f.telefono,
        motivo: 'Le toca cosecha según su ritmo',
        detalle: 'Última operación el ' + f.ultima_operacion + '. Suele operar cada ' + f.intervalo_dias + ' días.',
        fecha: f.proxima_visita, atraso: 0, prioridad: 2
      });
    }
    if (f.saldo_pendiente > 0.5) {
      items.push({
        origen: 'saldo', contacto_id: f.id, nombre: f.nombre, telefono: f.telefono,
        motivo: 'Saldo por pagar',
        detalle: 'Queda $' + f.saldo_pendiente + ' pendiente de su última entrega.',
        fecha: hoy, atraso: 0, prioridad: 1
      });
    }
  });

  items.sort(function (a, b) { return (a.prioridad - b.prioridad) || (b.atraso - a.atraso); });
  return items;
}

/* ======================= MENSAJES DE WHATSAPP ======================= */

function telefonoWhatsapp_(tel, cfg) {
  var t = String(tel || '').replace(/[^0-9]/g, '');
  if (!t) return '';
  var pais = String((cfg || config_()).codigo_pais_whatsapp || '593');
  if (t.indexOf(pais) === 0 && t.length > 9) return t;
  if (t.charAt(0) === '0') t = t.substring(1);
  return pais + t;
}

function rellenar_(texto, datos) {
  return String(texto).replace(/\{(\w+)\}/g, function (m, k) {
    return datos[k] !== undefined && datos[k] !== null && datos[k] !== '' ? datos[k] : m;
  });
}

/* ========================= MONITOREO DIARIO ========================= */

/** Se ejecuta solo cada día: guarda el precio, revisa noticias y avisa. */
function monitoreoDiario() {
  var cfg = config_();
  var serie = serieMercado_(true);
  if (!serie.length) { log_('monitoreo', 'sin datos de mercado'); return; }
  var an = analizarMercado_(serie);
  var pr = preciosDelDia_(an, cfg);

  var hist = leer_(HOJAS.PRECIOS);
  var yaEsta = hist.some(function (h) { return String(h.fecha) === String(an.fecha_dato); });
  if (!yaEsta) {
    agregar_(HOJAS.PRECIOS, {
      fecha: an.fecha_dato, ice_usd_t: an.ultimo, var_pct: an.var_pct,
      precio_ref_qq: pr.precio_ref_qq, precio_max_pagar_qq: pr.seco.max_qq,
      senal: an.senal, fuente: 'ICE NY (CC=F)'
    });
  }

  var noticias = noticiasMercado_(true);
  var hojaN = hoja_(HOJAS.NOTICIAS);
  var existentes = {};
  leer_(HOJAS.NOTICIAS).forEach(function (n) { existentes[n.titulo] = true; });
  noticias.filter(function (n) { return !existentes[n.titulo] && n.impacto !== 'neutro'; })
    .slice(0, 10).forEach(function (n) { agregar_(HOJAS.NOTICIAS, n); });

  var correo = String(cfg.email_alertas || '').trim();
  var umbral = num_(cfg.alerta_var_pct, 3);
  if (correo && (Math.abs(an.var_pct) >= umbral || an.senal.indexOf('FUERTE') > -1 || an.senal.indexOf('VENDER') > -1)) {
    var clima = climaNoticias_(noticias);
    var cuerpo = [
      'CacaoPro · resumen del ' + an.fecha_dato,
      '',
      'Bolsa ICE Nueva York: $' + an.ultimo + ' por tonelada (' + (an.var_pct >= 0 ? '+' : '') + an.var_pct + '%)',
      'Tendencia: ' + an.tendencia + ' · RSI ' + an.rsi + ' · posición en el rango de 60 días: ' + an.posicion_rango + '%',
      '',
      'SEÑAL: ' + an.senal,
      an.motivo,
      '',
      'El exportador te paga $' + pr.precio_ref_qq + ' el quintal.',
      'En baba pagas hasta $' + pr.baba.max_qq + ' el quintal, o $' + pr.baba.precio_balde +
        ' el balde (' + pr.baba.baldes_qq + ' baldes por quintal). Te quedan $' + pr.baba.ganancia_qq + '.',
      'En seco pagas hasta $' + pr.seco.max_qq + ' el quintal, o $' + pr.seco.precio_balde +
        ' el balde (' + pr.seco.baldes_qq + ' baldes por quintal). Te quedan $' + pr.seco.ganancia_qq + '.',
      '',
      'Noticias: ' + clima.resumen + ' (' + clima.alcistas + ' alcistas / ' + clima.bajistas + ' bajistas)'
    ].join('\n');
    MailApp.sendEmail(correo, 'CacaoPro · ' + an.senal + ' · $' + pr.seco.max_qq + '/qq seco', cuerpo);
  }
  log_('monitoreo', an.fecha_dato + ' ' + an.senal);
}

/* ============================ API CLIENTE ============================ */

function api_inicio() {
  var cfg = config_();
  var serie = serieMercado_(false);
  if (!serie.length) {
    return { error: 'No se pudo leer el precio de la bolsa. Revisa tu conexión e intenta de nuevo.' };
  }
  var an = analizarMercado_(serie);
  var pr = preciosDelDia_(an, cfg);
  var noticias = noticiasMercado_(false);
  return {
    ok: true,
    fecha: hoyISO_(),
    config: cfg,
    mercado: an,
    precios: pr,
    serie: serie.slice(-120),
    clima_noticias: climaNoticias_(noticias),
    noticias: noticias.slice(0, 12),
    inventario: inventario_(),
    reporte: rentabilidad_(),
    agenda: agenda_().slice(0, 12),
    plantillas: leer_(HOJAS.PLANTILLAS),
    comprobante: comprobanteSugerido_(),
    minutos_actualizar: minutosActualizar_(cfg)
  };
}

function api_noticias() {
  var n = noticiasMercado_(true);
  return { ok: true, noticias: n, clima: climaNoticias_(n) };
}

function api_crm() {
  return { ok: true, fichas: crm_(), agenda: agenda_(), config: config_() };
}

function api_guardarContacto(datos) {
  return conCandado_(function () {
    var esNuevo = !datos.id;
    if (esNuevo) {
      datos.id = siguienteId_(HOJAS.CONTACTOS);
      datos.fecha_registro = hoyISO_();
      datos.estado = datos.estado || 'activo';
      agregar_(HOJAS.CONTACTOS, datos);
    } else {
      var existe = leer_(HOJAS.CONTACTOS).filter(function (c) { return String(c.id) === String(datos.id); })[0];
      if (!existe) throw new Error('No encontré ese contacto.');
      actualizarFila_(HOJAS.CONTACTOS, existe._fila, datos);
    }
    return { ok: true, id: datos.id, fichas: crm_() };
    });
}

function api_guardarCompra(datos) {
  return conCandado_(function () {
    var cfg = config_();
    var tipo = datos.tipo === 'baba' ? 'baba' : 'seco';
    var unidad = datos.unidad === 'baldes' ? 'baldes' : 'qq';
    var unidades = num_(datos.unidades) || num_(datos.quintales);
    var precioUnidad = num_(datos.precio_unidad) || num_(datos.precio_qq);
    var qqBrutos = num_(datos.quintales_brutos) || num_(datos.quintales);
    var qq = num_(datos.quintales) || qqBrutos;            // quintales ya netos de humedad
    var humedad = num_(datos.humedad, num_(cfg.humedad_base, 7));
    var total = num_(datos.total) || r2_(unidades * precioUnidad);
    var precio = num_(datos.precio_qq) || (qq ? r2_(total / qq) : 0);
    var pagado = datos.pagado === '' || datos.pagado === undefined ? total : num_(datos.pagado);

    /* El número viene del talonario de imprenta, no de la app: el papel ya trae
       su numeración y la app lo sigue. Lo único que no se deja pasar es repetir
       uno ya usado, porque dos entregas con la misma factura es justo el error
       que después no se puede deshacer. Saltarse números sí se deja: una
       factura anulada es un salto legítimo, y solo se avisa. */
    var comprobante = normalizarComprobante_(datos.comprobante);
    if (comprobante) {
      var duena = compraDelComprobante_(comprobante);
      if (duena) {
        throw new Error('La factura ' + comprobante + ' ya está usada en la compra a ' +
          (duena.contacto_nombre || 'otro agricultor') + ' del ' + duena.fecha +
          '. Revisa el número en el talonario.');
      }
    }
  
    var fila = {
      id: siguienteId_(HOJAS.COMPRAS),
      fecha: datos.fecha || hoyISO_(),
      contacto_id: datos.contacto_id,
      contacto_nombre: datos.contacto_nombre,
      tipo: tipo,
      quintales: r2_(qq),
      humedad: humedad,
      precio_qq: r2_(precio),
      total: r2_(total),
      pagado: r2_(pagado),
      saldo: r2_(total - pagado),
      // Los 7 baldes de baba que hacen un quintal ya son el quintal que se vende,
      // así que no hay un segundo factor de conversión.
      qq_seco_equiv: r2_(qq),
      calidad: datos.calidad || '',
      notas: datos.notas || '',
      baldes: unidad === 'baldes' ? r2_(unidades) : '',
      precio_balde: unidad === 'baldes' ? r2_(precioUnidad) : '',
      unidades: r2_(unidades),
      unidad: unidad,
      precio_unidad: r2_(precioUnidad),
      quintales_brutos: r2_(qqBrutos),
      libras_descontadas: num_(datos.libras_descontadas) ||
                          librasPorHumedad_(qqBrutos, tipo === 'seco' ? humedad : 0),
      comprobante: comprobante
    };
    agregar_(HOJAS.COMPRAS, fila);
  
    // Recordatorio automático de recontacto según el ciclo del agricultor
    var dias = num_(datos.dias_recontacto, num_(cfg.dias_recontacto_default, 15));
    if (dias > 0 && datos.contacto_id) {
      var objetivo = Utilities.formatDate(new Date(Date.now() + dias * 86400000), Session.getScriptTimeZone(), 'yyyy-MM-dd');
      agregar_(HOJAS.RECORDATORIOS, {
        id: siguienteId_(HOJAS.RECORDATORIOS),
        contacto_id: datos.contacto_id, contacto_nombre: datos.contacto_nombre,
        telefono: datos.telefono || '', tipo: 'Siguiente cosecha',
        fecha_objetivo: objetivo,
        mensaje: 'Recontactar a ' + datos.contacto_nombre + ' (' + dias + ' días después de su entrega de ' + qq + ' qq).',
        estado: 'pendiente', creado: hoyISO_(), completado: ''
      });
    }
    return { ok: true, compra: fila, inventario: inventario_(), reporte: rentabilidad_(),
             comprobante: comprobanteSugerido_() };
    });
}

function api_guardarVenta(datos) {
  return conCandado_(function () {
    var inv = inventario_();
    var qq = num_(datos.quintales);
    var precio = num_(datos.precio_qq);
    /* No se bloquea —puede estar registrando en desorden— pero sí se avisa:
       un stock en negativo casi siempre es un cero de más al teclear. */
    var sobra = r2_(qq - num_(inv.stock_qq));
    var total = r2_(qq * precio);
    var costoQq = num_(datos.costo_qq, inv.costo_promedio_qq);
    var margen = r2_(total - qq * costoQq);
    var fila = {
      id: siguienteId_(HOJAS.VENTAS),
      fecha: datos.fecha || hoyISO_(),
      contacto_id: datos.contacto_id, contacto_nombre: datos.contacto_nombre,
      quintales: qq, precio_qq: precio, total: total,
      costo_qq: r2_(costoQq), margen_total: margen,
      margen_pct: total > 0 ? r2_((margen / total) * 100) : 0,
      notas: datos.notas || ''
    };
    agregar_(HOJAS.VENTAS, fila);
    return {
      ok: true, venta: fila, inventario: inventario_(), reporte: rentabilidad_(),
      aviso: sobra > 0.01
        ? 'Vendiste ' + r2_(sobra) + ' qq más de los que tenías en bodega. ' +
          'Revisa la cantidad o si te falta registrar una compra.'
        : ''
    };
    });
}

/* Las compras guardadas antes del cambio de modelo no traen unidad, unidades ni
   precio_unidad. Se completan al leerlas para que la lista de movimientos se vea igual. */
function completarCompra_(c) {
  if (!c.unidad) {
    if (num_(c.baldes) > 0) {
      c.unidad = 'baldes';
      c.unidades = num_(c.baldes);
      c.precio_unidad = num_(c.precio_balde) || r2_(num_(c.total) / num_(c.baldes));
    } else {
      c.unidad = 'qq';
      c.unidades = num_(c.quintales);
      c.precio_unidad = num_(c.precio_qq);
    }
  }
  if (!num_(c.quintales_brutos)) c.quintales_brutos = num_(c.quintales);
  return c;
}

function api_operaciones(limite) {
  limite = limite || 40;
  var c = leer_(HOJAS.COMPRAS).slice(-limite).reverse().map(completarCompra_);
  var v = leer_(HOJAS.VENTAS).slice(-limite).reverse();
  return { ok: true, compras: c, ventas: v, inventario: inventario_(), reporte: rentabilidad_() };
}

function api_recordatorios() {
  return { ok: true, recordatorios: leer_(HOJAS.RECORDATORIOS).reverse(), agenda: agenda_() };
}

function api_guardarRecordatorio(datos) {
  var fila = {
    id: siguienteId_(HOJAS.RECORDATORIOS),
    contacto_id: datos.contacto_id || '', contacto_nombre: datos.contacto_nombre || '',
    telefono: datos.telefono || '', tipo: datos.tipo || 'Seguimiento',
    fecha_objetivo: datos.fecha_objetivo, mensaje: datos.mensaje || '',
    estado: 'pendiente', creado: hoyISO_(), completado: ''
  };
  agregar_(HOJAS.RECORDATORIOS, fila);
  return { ok: true, recordatorio: fila, agenda: agenda_() };
}

function api_completarRecordatorio(id) {
  var r = leer_(HOJAS.RECORDATORIOS).filter(function (x) { return String(x.id) === String(id); })[0];
  if (!r) throw new Error('No encontré ese recordatorio.');
  actualizarFila_(HOJAS.RECORDATORIOS, r._fila, { estado: 'completado', completado: hoyISO_() });
  return { ok: true, agenda: agenda_() };
}

function api_guardarAnticipo(datos) {
  return conCandado_(function () {
    var fila = {
      id: siguienteId_(HOJAS.ANTICIPOS),
      fecha: datos.fecha || hoyISO_(),
      contacto_id: datos.contacto_id, contacto_nombre: datos.contacto_nombre,
      tipo: datos.tipo || 'anticipo', monto: num_(datos.monto), notas: datos.notas || ''
    };
    agregar_(HOJAS.ANTICIPOS, fila);
    return { ok: true, anticipo: fila, fichas: crm_() };
    });
}

function api_plantillas() {
  return { ok: true, plantillas: leer_(HOJAS.PLANTILLAS) };
}

function api_guardarPlantilla(datos) {
  if (datos.id) {
    var p = leer_(HOJAS.PLANTILLAS).filter(function (x) { return String(x.id) === String(datos.id); })[0];
    if (p) { actualizarFila_(HOJAS.PLANTILLAS, p._fila, datos); return { ok: true, plantillas: leer_(HOJAS.PLANTILLAS) }; }
  }
  datos.id = siguienteId_(HOJAS.PLANTILLAS);
  agregar_(HOJAS.PLANTILLAS, datos);
  return { ok: true, plantillas: leer_(HOJAS.PLANTILLAS) };
}

function api_guardarConfig(cambios) {
  var filas = leer_(HOJAS.CONFIG);
  var h = hoja_(HOJAS.CONFIG);

  // Si cambiaron el sector del tendal, las coordenadas guardadas ya no sirven:
  // se borran para que la proxima lectura del clima vuelva a ubicarlo.
  // Salvo que en la misma llamada vengan coordenadas: eso es el mapa, que ya
  // sabe el punto exacto y no hay nada que volver a buscar.
  if (cambios.hasOwnProperty('lugar_tendal') &&
      !cambios.hasOwnProperty('clima_lat') && !cambios.hasOwnProperty('clima_lon')) {
    var antes = String(config_().lugar_tendal || '').trim();
    if (String(cambios.lugar_tendal || '').trim() !== antes) {
      cambios.clima_lat = '';
      cambios.clima_lon = '';
      CacheService.getScriptCache().remove(CLAVE_CLIMA);
    }
  }

  Object.keys(cambios).forEach(function (k) {
    var f = filas.filter(function (x) { return String(x.clave) === k; })[0];
    if (f) h.getRange(f._fila, 2).setValue(cambios[k]);
    else h.appendRow([k, cambios[k], '']);
  });
  CacheService.getScriptCache().remove('serie_cacao');
  return { ok: true, config: config_() };
}

function api_reporte(mes) {
  var r = rentabilidad_(mes);
  var historico = {};
  leer_(HOJAS.COMPRAS).forEach(function (c) {
    var m = String(c.fecha).slice(0, 7);
    if (!historico[m]) historico[m] = { mes: m, compras: 0, ventas: 0, utilidad: 0, qq: 0 };
    historico[m].compras += num_(c.total);
    historico[m].qq += num_(c.qq_seco_equiv) || num_(c.quintales);
  });
  leer_(HOJAS.VENTAS).forEach(function (v) {
    var m = String(v.fecha).slice(0, 7);
    if (!historico[m]) historico[m] = { mes: m, compras: 0, ventas: 0, utilidad: 0, qq: 0 };
    historico[m].ventas += num_(v.total);
    historico[m].utilidad += num_(v.margen_total);
  });
  var lista = Object.keys(historico).sort().map(function (k) {
    var x = historico[k];
    return { mes: k, compras: r2_(x.compras), ventas: r2_(x.ventas), utilidad: r2_(x.utilidad), qq: r2_(x.qq) };
  });
  var fichas = crm_();
  return {
    ok: true, mes: r, historico: lista,
    top_agricultores: fichas.filter(function (f) { return f.rol !== 'comprador'; }).slice(0, 8),
    top_compradores: fichas.filter(function (f) { return f.rol === 'comprador'; }).slice(0, 5),
    inventario: inventario_(),
    precios_hist: leer_(HOJAS.PRECIOS).slice(-30)
  };
}

function api_urlBase() {
  var id = PropertiesService.getScriptProperties().getProperty('SS_ID');
  return { ok: true, url: id ? 'https://docs.google.com/spreadsheets/d/' + id : '' };
}

/* ============================== CLIMA DEL TENDAL ============================== */

/* Pronóstico de Open-Meteo: sin clave y sin cuenta. Se guarda media hora en caché
   para no pedirlo en cada carga de la app. */

var DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/** Busca la latitud y longitud del sector una sola vez y las deja en Ajustes. */
function coordenadasTendal_(cfg) {
  var lat = num_(cfg.clima_lat);
  var lon = num_(cfg.clima_lon);
  if (lat !== 0 && lon !== 0) return { lat: lat, lon: lon };

  var lugar = String(cfg.lugar_tendal || '').trim();
  if (lugar) {
    try {
      var url = 'https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=' +
                encodeURIComponent(lugar);
      var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
      if (res.getResponseCode() === 200) {
        var j = JSON.parse(res.getContentText());
        if (j.results && j.results.length) {
          var g = j.results[0];
          api_guardarConfig({ clima_lat: g.latitude, clima_lon: g.longitude });
          return { lat: g.latitude, lon: g.longitude };
        }
      }
    } catch (e) {
      log_('clima', 'no pude ubicar "' + lugar + '": ' + e);
    }
  }
  return { lat: -1.0225, lon: -79.4604 };  // Quevedo, por defecto
}

function api_clima() {
  var cfg = config_();
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(CLAVE_CLIMA);
  if (guardado) {
    try { return JSON.parse(guardado); } catch (e) {}
  }

  var c = coordenadasTendal_(cfg);
  var url = 'https://api.open-meteo.com/v1/forecast' +
    '?latitude=' + c.lat + '&longitude=' + c.lon +
    '&current=temperature_2m,relative_humidity_2m,wind_speed_10m,cloud_cover,precipitation,is_day' +
    '&minutely_15=precipitation,precipitation_probability' +
    '&hourly=relative_humidity_2m,precipitation_probability,precipitation' +
    '&daily=sunrise,sunset,daylight_duration,sunshine_duration,temperature_2m_max,' +
            'relative_humidity_2m_mean,precipitation_probability_max,precipitation_sum,wind_speed_10m_max' +
    '&timezone=auto&forecast_days=6&forecast_minutely_15=96';

  var j;
  try {
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) throw new Error('HTTP ' + res.getResponseCode());
    j = JSON.parse(res.getContentText());
  } catch (e) {
    log_('clima', 'no pude leer el pron\u00f3stico: ' + e);
    return { ok: false, error: 'No pude leer el clima ahora mismo.' };
  }

  var cur = j.current || {};
  var hh = j.hourly || {};
  var dd = j.daily || {};
  var tiempos = hh.time || [];

  // Desde qué hora del arreglo empieza "ahora"
  var ahora = new Date();
  var marca = Utilities.formatDate(ahora, j.timezone || Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:00");
  var desde = 0;
  for (var i = 0; i < tiempos.length; i++) {
    if (String(tiempos[i]).slice(0, 13) >= marca.slice(0, 13)) { desde = i; break; }
  }

  var horas = [];
  for (var k = desde; k < Math.min(desde + 12, tiempos.length); k++) {
    horas.push({
      hora: String(tiempos[k]).slice(11, 16),
      lluvia_prob: num_((hh.precipitation_probability || [])[k]),
      lluvia_mm: r2_(num_((hh.precipitation || [])[k]))
    });
  }

  var hoy = hoyISO_();
  var dias = (dd.time || []).map(function (f, idx) {
    var fecha = new Date(String(f) + 'T12:00:00');
    return {
      fecha: f,
      dia: f === hoy ? 'Hoy' : DIAS_SEMANA[fecha.getDay()],
      sale: String((dd.sunrise || [])[idx] || ''),
      pone: String((dd.sunset || [])[idx] || ''),
      horas_luz: r2_(num_((dd.daylight_duration || [])[idx]) / 3600),
      horas_sol: r2_(num_((dd.sunshine_duration || [])[idx]) / 3600),
      temp_max: r2_(num_((dd.temperature_2m_max || [])[idx])),
      humedad_media: Math.round(num_((dd.relative_humidity_2m_mean || [])[idx])),
      viento: r2_(num_((dd.wind_speed_10m_max || [])[idx])),
      lluvia_prob: num_((dd.precipitation_probability_max || [])[idx]),
      lluvia_mm: r2_(num_((dd.precipitation_sum || [])[idx]))
    };
  });

  var salida = {
    ok: true,
    lugar: String(cfg.lugar_tendal || ''),
    lat: c.lat,
    lon: c.lon,
    desfase: num_(j.utc_offset_seconds),
    ahora: {
      temp: r2_(num_(cur.temperature_2m)),
      humedad: Math.round(num_(cur.relative_humidity_2m)),
      viento: r2_(num_(cur.wind_speed_10m)),
      nubosidad: Math.round(num_(cur.cloud_cover)),
      lluvia_mm: r2_(num_(cur.precipitation)),
      es_dia: num_(cur.is_day) === 1,
      marca: String(cur.time || '')
    },
    sol: {
      sale: (dias[0] || {}).sale || '',
      pone: (dias[0] || {}).pone || ''
    },
    agua: aguaQueViene_(j.minutely_15 || {}, num_(cfg.alerta_lluvia_mm) || 0.15),
    horas: horas,
    dias: dias
  };
  cache.put(CLAVE_CLIMA, JSON.stringify(salida), 1800);
  return salida;
}

/* Lee el pronóstico de cuarto de hora y dice cuándo entra el agua y cuándo escampa.

   Esto reemplaza al "% de probabilidad de lluvia" como disparador. En la costa
   ecuatoriana, en invierno, esa probabilidad marca 100 todos los días durante
   meses: no distingue una llovizna de un aguacero y acostumbra a no hacerle caso.
   Los milímetros sí distinguen, y el paso de 15 minutos dice a qué hora. */
/* ---------- el talonario de imprenta ----------
   Las facturas vienen numeradas de la imprenta, así que el papel manda y la
   app lo sigue. Sebastián escribe el número una sola vez, el de la factura que
   está a punto de entregar, y de ahí en adelante la app propone el siguiente.

   Se acepta que escriba solo los dígitos del talonario («413») o el número
   completo («001-001-000000413»): adentro siempre se guarda completo, para que
   el día que cambie de establecimiento no se mezclen dos numeraciones. */
function normalizarComprobante_(v) {
  var t = String(v == null ? '' : v).trim();
  if (!t) return '';
  var cfg = config_();
  var serie = String(cfg.serie_comprobante || '001-001').trim();
  var partes = t.split('-');
  var cola = partes[partes.length - 1].replace(/[^0-9]/g, '');
  if (!cola) return '';
  if (partes.length >= 3) serie = partes.slice(0, partes.length - 1).join('-');
  return serie + '-' + ('000000000' + cola).slice(-9);
}

function compraDelComprobante_(numero) {
  if (!numero) return null;
  var hallada = null;
  leer_(HOJAS.COMPRAS).forEach(function (c) {
    if (String(c.comprobante || '').trim() === numero) hallada = c;
  });
  return hallada;
}

/* El siguiente según la app: el más alto que ya se usó en esta serie, más uno.
   Si todavía no hay ninguno, devuelve vacío y la app le pide que lo escriba
   mirando el talonario. Se cuenta solo la serie actual porque un talonario
   nuevo de otro establecimiento empieza su propia numeración. */
function comprobanteSugerido_() {
  var cfg = config_();
  var serie = String(cfg.serie_comprobante || '001-001').trim();
  var tope = 0;
  leer_(HOJAS.COMPRAS).forEach(function (c) {
    var t = String(c.comprobante || '').trim();
    if (!t) return;
    var i = t.lastIndexOf('-');
    if (i < 0 || t.slice(0, i) !== serie) return;
    var n = parseInt(t.slice(i + 1), 10);
    if (!isNaN(n) && n > tope) tope = n;
  });
  return tope ? { serie: serie, siguiente: serie + '-' + ('000000000' + (tope + 1)).slice(-9), ultimo: tope }
              : { serie: serie, siguiente: '', ultimo: 0 };
}

/* La versión va en la clave: al cambiar la forma de la respuesta, el
   guardado de la versión anterior deja de encontrarse solo, en vez de
   servirse media hora más a una app que ya espera otros campos. */
var CLAVE_CLIMA = 'clima_tendal_v2';

function aguaQueViene_(m, umbral) {
  var t = m.time || [], mm = m.precipitation || [], pb = m.precipitation_probability || [];
  var r = { lloviendo: false, entra: '', para: '', mm: 0, prob: 0, umbral: umbral };
  if (!t.length) return r;

  r.lloviendo = num_(mm[0]) >= umbral;
  var i = 0;
  if (r.lloviendo) {
    while (i < t.length && num_(mm[i]) >= umbral) i++;
    r.para = i < t.length ? String(t[i]) : '';
    for (var k = 0; k < i; k++) { r.mm += num_(mm[k]); r.prob = Math.max(r.prob, num_(pb[k])); }
  } else {
    while (i < t.length && num_(mm[i]) < umbral) i++;
    if (i < t.length) {
      r.entra = String(t[i]);
      var j2 = i;
      while (j2 < t.length && num_(mm[j2]) >= umbral) j2++;
      r.para = j2 < t.length ? String(t[j2]) : '';
      for (var n = i; n < j2; n++) { r.mm += num_(mm[n]); r.prob = Math.max(r.prob, num_(pb[n])); }
    }
  }
  r.mm = r2_(r.mm);
  return r;
}

/** Guarda el punto exacto que el usuario marcó en el mapa. */
function api_ubicarTendal(lat, lon, nombre) {
  var la = num_(lat), lo = num_(lon);
  if (!(la >= -90 && la <= 90) || !(lo >= -180 && lo <= 180) || (la === 0 && lo === 0)) {
    return { ok: false, error: 'Ese punto no es válido.' };
  }
  var cambios = { clima_lat: r4_(la), clima_lon: r4_(lo) };
  if (nombre !== undefined && nombre !== null && String(nombre).trim()) {
    cambios.lugar_tendal = String(nombre).trim();
  }
  api_guardarConfig(cambios);
  CacheService.getScriptCache().remove(CLAVE_CLIMA);
  return { ok: true, clima: api_clima() };
}

function r4_(v) { return Math.round(num_(v) * 10000) / 10000; }
