/* ============================================================================
   CacaoPro · Precio de la bolsa (automático + fecha visible + campo manual)

   Pega este archivo en el proyecto de Apps Script "CacaoPro", como un archivo
   nuevo, al lado del código que ya tienes. No reemplaza nada.

   Hace tres cosas:
     1) actualizarBolsa()         trae solo el cierre de ICE Nueva York y lo anota
     2) api_guardarPrecioManual() guarda el número que Sebastián escribe a mano
     3) preciosDelDia_(config)    arma los precios que muestra la app, con la
                                  fecha de ese cierre y de dónde salió

   PARA DEJARLO ANDANDO, una sola vez:
     a) ejecuta  prepararHojaBolsa()        (crea la hoja y anota el precio de hoy)
     b) ejecuta  instalarDisparadorBolsa()  (programa la consulta diaria)
   ========================================================================== */

var HOJA_BOLSA = 'Bolsa';

/* Cacao de ICE Nueva York en Yahoo Finance.
   OJO: "CC=F" es el contrato MÁS CERCANO, no uno fijo. Hoy el más cercano es
   justamente CCH7 (marzo 2027), así que coincide con lo que mira Sebastián.
   Cuando marzo venza, Yahoo salta solo al de mayo y el número va a dar un
   brinco de un día para otro. Eso es normal, no es un error: cuando pase,
   cambia también "contrato_bolsa" en Ajustes para que la app diga la verdad. */
var SIMBOLO_YAHOO = 'CC=F';

/* Yahoo no es una fuente oficial: es una puerta de atrás que nadie garantiza y
   que se puede caer sin aviso. Por eso NUNCA inventamos un precio: si falla,
   se queda el último que había, la app lo muestra con su fecha y, si esa fecha
   quedó vieja, lo pinta en rojo para que él lo corrija a mano. */


/* ---------------------------------------------------------------- la hoja */

function hojaBolsa_(){
  var ss = SpreadsheetApp.getActive();
  var h  = ss.getSheetByName(HOJA_BOLSA);
  if(!h){
    h = ss.insertSheet(HOJA_BOLSA);
    h.appendRow(['fecha_cierre','cierre_usd_t','origen','registrado_en','nota']);
    h.setFrozenRows(1);
  }
  return h;
}

function prepararHojaBolsa(){
  hojaBolsa_();
  var r = actualizarBolsa();
  Logger.log(r);
  return r;
}

/* Anota una fila. origen: 'automatico' o 'manual'. */
function anotarBolsa_(fechaISO, cierre, origen, nota){
  hojaBolsa_().appendRow([fechaISO, Number(cierre), origen, new Date(), nota || '']);
}

/* El cierre vigente = la fila más reciente. Si para la misma fecha hay una
   automática y una manual, gana la manual porque se escribió después. */
function bolsaVigente_(){
  var datos = hojaBolsa_().getDataRange().getValues();
  var mejor = null;
  for(var i=1;i<datos.length;i++){
    var f = String(datos[i][0]||'').trim();
    var c = Number(datos[i][1]);
    if(!f || !c) continue;
    if(!mejor || f > mejor.fecha || (f === mejor.fecha && i > mejor.fila)){
      mejor = { fecha:f, cierre:c, origen:String(datos[i][2]||'automatico'), fila:i };
    }
  }
  return mejor;   // null si la hoja está vacía
}


/* ------------------------------------------------- traer el cierre de ICE */

/* Devuelve {fecha:'2026-12-11', cierre:5151} o null si no se pudo. */
function traerCierreICE_(){
  var url = 'https://query1.finance.yahoo.com/v8/finance/chart/' +
            encodeURIComponent(SIMBOLO_YAHOO) + '?range=10d&interval=1d';
  var res = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  if(res.getResponseCode() !== 200) return null;

  var j = JSON.parse(res.getContentText());
  var r = j && j.chart && j.chart.result && j.chart.result[0];
  if(!r || !r.timestamp || !r.indicators) return null;

  var cierres = r.indicators.quote[0].close;
  /* del final hacia atrás, el último día que de verdad tiene cierre */
  for(var i = cierres.length - 1; i >= 0; i--){
    if(cierres[i] === null || cierres[i] === undefined) continue;
    var zona = (r.meta && r.meta.exchangeTimezoneName) || 'America/New_York';
    var d = new Date(r.timestamp[i] * 1000);
    return {
      fecha:  Utilities.formatDate(d, zona, 'yyyy-MM-dd'),
      cierre: Math.round(cierres[i] * 100) / 100
    };
  }
  return null;
}

/* Lo que corre el disparador cada tarde. No pisa lo que Sebastián puso a mano
   para ese mismo día: si él lo corrigió, su número manda. */
function actualizarBolsa(){
  var nuevo;
  try { nuevo = traerCierreICE_(); }
  catch(e){ return 'No se pudo consultar la bolsa: ' + e; }

  if(!nuevo) return 'La fuente no respondió con un cierre válido. Se deja el anterior.';

  var ahora = bolsaVigente_();
  if(ahora && ahora.fecha === nuevo.fecha && ahora.origen === 'manual'){
    return 'Para el ' + nuevo.fecha + ' ya hay un precio puesto a mano. No se toca.';
  }
  if(ahora && ahora.fecha === nuevo.fecha && ahora.cierre === nuevo.cierre){
    return 'Sin novedad: ya estaba el cierre del ' + nuevo.fecha + '.';
  }

  anotarBolsa_(nuevo.fecha, nuevo.cierre, 'automatico', SIMBOLO_YAHOO);
  return 'Guardado: ' + nuevo.cierre + ' del ' + nuevo.fecha;
}

/* Corre de lunes a sábado a las 17h de Guayaquil. El mercado de cacao cierra
   cerca del mediodía, así que a esa hora el dato del día ya existe. El sábado
   es por si el viernes falló la consulta. */
function instalarDisparadorBolsa(){
  ScriptApp.getProjectTriggers().forEach(function(t){
    if(t.getHandlerFunction() === 'actualizarBolsa') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('actualizarBolsa').timeBased().everyDays(1).atHour(17).create();
  return 'Disparador instalado: todos los días a las 17h.';
}


/* --------------------------------------------- lo que escribe él a mano */

/* La llama la app cuando Sebastián usa el campo manual.
   origen llega como 'manual', o como 'automatico' si tocó "Volver al automático". */
function api_guardarPrecioManual(cierre, fechaISO, origen){
  cierre = Number(cierre);
  if(!cierre || cierre <= 0) return { ok:false, error:'El cierre tiene que ser un número mayor que cero.' };
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(fechaISO||''))) return { ok:false, error:'Falta la fecha del cierre.' };

  anotarBolsa_(fechaISO, cierre, origen === 'automatico' ? 'automatico' : 'manual',
               origen === 'automatico' ? 'volvió al automático' : 'escrito por el usuario');
  return { ok:true };
}


/* ------------------------------------------- los precios que ve la app */

/* La misma cuenta que explicó Sebastián:
     bolsa − ganancia del exportador = neto
     neto ÷ quintales por tonelada   = lo que paga el exportador por quintal
     eso − su ganancia               = techo que él puede pagar por quintal seco
     ese techo ÷ baldes por quintal  = lo que paga por balde de baba           */
function calcularPrecios_(ice, ganExp, qt, ganQq, baldes){
  qt = Number(qt) || 22;
  baldes = Number(baldes) || 7;
  var neto = Number(ice) - Number(ganExp || 0);
  var ref  = neto / qt;
  var max  = ref - Number(ganQq || 0);
  return { neto_t:neto, ref_qq:ref, max_qq:max, balde:max / baldes };
}

/* Esto es lo que api_inicio debe devolver dentro de "precios".
   config = el objeto de Ajustes que ya arma tu código. */
function preciosDelDia_(config){
  config = config || {};
  var b = bolsaVigente_();
  if(!b) return null;   // la app muestra el aviso rojo de "no sé de qué día es"

  var r = calcularPrecios_(
    b.cierre,
    config.ganancia_exportador_usd_t,
    config.quintales_por_tonelada,
    config.ganancia_qq,
    config.baldes_por_quintal
  );
  var r2 = function(n){ return Math.round(n * 100) / 100; };

  return {
    ice_usd_t: b.cierre,
    fecha_bolsa: b.fecha,                 // <- la fecha que la app muestra debajo del precio
    origen: b.origen,                     // <- 'automatico' o 'manual'
    contrato: config.contrato_bolsa || '',
    ganancia_exportador_usd_t: Number(config.ganancia_exportador_usd_t) || 0,
    neto_usd_t: r2(r.neto_t),
    quintales_por_tonelada: Number(config.quintales_por_tonelada) || 22,
    precio_ref_qq: r2(r.ref_qq),
    ganancia_qq: Number(config.ganancia_qq) || 0,
    precio_max_pagar_qq: r2(r.max_qq),
    baldes_por_quintal: Number(config.baldes_por_quintal) || 7,
    precio_balde: r2(r.balde),
    margen_esperado_qq: Number(config.ganancia_qq) || 0,
    margen_esperado_pct: r.max_qq ? r2((Number(config.ganancia_qq) || 0) / r.max_qq * 100) : 0
  };
}

/* ----------------------------------------------------------------------
   CÓMO ENGANCHARLO con el código que ya tienes:

   Dentro de api_inicio(), donde hoy armas el objeto que devuelves, reemplaza
   la parte de precios por esto:

       var precios = preciosDelDia_(config);

   y asegúrate de que el objeto que devuelves lleve también, dentro de
   "mercado", la misma fecha:

       mercado.fecha_dato = precios ? precios.fecha_bolsa : '';

   Nada más. La app se encarga de pintar la fecha, de ponerla en rojo cuando
   está vieja y de ofrecer el campo manual.
   ---------------------------------------------------------------------- */
