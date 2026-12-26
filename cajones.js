let F;
const cuentasTodas = () => D.cuentas.filter((c) => c.codigo !== "por_cobrar").map((c) => [c.codigo, c.nombre]);
const llave = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
function abrir(tipo, ini = {}) {
  F = { tipo, id: ini.id, idem: llave(), v: { app: "uber", donde: "uber", clase: "peaje", ...ini } };
  if (tipo === "obligacion") { const f = D.fijos.find((x) => x.id === ini.id); F.v = f ? { ...f } : { frecuencia: "mensual", grupo: ini.grupo || "casa" }; }
  if (tipo === "turno") { const t = D.turnos.find((x) => x.fecha === D.turno); F.v = { inicio: t?.km_inicio ?? "", fin: t?.km_fin ?? "" }; }
  if (tipo === "carro" || tipo === "metas") F.v = { ...D.config };
  dibujar(); $("#velo").style.display = "flex"; $("#cajon").scrollTop = 0;
}
const cerrar = () => ($("#velo").style.display = "none");
const chips = (k, t, ops) => `<label>${t}</label><div class="chips">${ops.map(([v, n]) => `<button class="${String(F.v[k]) === String(v) ? "on" : ""}" onclick="F.v['${k}']='${v}';dibujar()">${esc(n)}</button>`).join("")}</div>`;
const campo = (k, t, tipo = "decimal") => `<label>${t}</label><input ${tipo === "date" ? 'type="date"' : tipo === "decimal" ? 'inputmode="decimal"' : ""} value="${esc(F.v[k])}" oninput="F.v['${k}']=this.value">`;
// peajes anotados sueltos: se elige por número, nunca se adivina por el monto. Al elegir se completa el importe
const elegirPeaje = (k, t) => {
  const otro = k === "peaje" ? "parqueo" : "peaje";
  const l = (D.sueltos || []).filter((p) => String(p.id) !== String(F.v[otro + "_id"]));
  if (!l.length) return "";
  const op = (id, n, monto) => `<button class="${String(F.v[k + "_id"]) === String(id) ? "on" : ""}" onclick="F.v['${k}_id']='${id}';${monto === null ? "" : `F.v['${k}']='${monto}';`}dibujar()">${esc(n)}</button>`;
  return `<label>${t} <span class="s">(solo si hubo)</span></label><div class="chips">${l.map((p) => op(p.id, `${p.clase} ${p.ref} · ${fecha(p.turno)} · ${S(p.monto)}`, Number(p.monto))).join("")}${op(0, "Es nuevo", null)}</div>`;
};
// peajes de Uber que faltan: se marcan a mano los que vinieron en el depósito
const marcarUber = (lista) => {
  if (!lista.length) return "";
  const sel = F.v.peajes || [], total = suma(lista.filter((p) => sel.includes(p.id)), (p) => p.monto);
  return `<label>¿Qué peajes vinieron en este depósito? <span class="s">marcados ${sel.length} · ${S(total)}</span></label><div class="chips">${lista.map((p) =>
    `<button class="${sel.includes(p.id) ? "on" : ""}" onclick="F.v.peajes=(F.v.peajes||[]).includes(${p.id})?F.v.peajes.filter((x)=>x!==${p.id}):[...(F.v.peajes||[]),${p.id}];dibujar()">${p.ref.replace(/-0+/, "-")} · ${fecha(p.turno)} · ${S(p.monto)}</button>`).join("")}</div>`;
};
async function guardarPeajesDeposito(mov) {
  try { await llamar("deposito_peajes", { mov, peajes: F.v.peajes || [] }); cerrar(); aviso("Peajes marcados ✓"); } catch (e) { aviso(e.message || "No se pudo", true); }
}
const marco = (titulo, h, guardar = true, texto = "Guardar") => ($("#cajon").innerHTML = `<b style="font-size:17px">${esc(titulo)}</b>${h}<div class="g2" style="margin:16px 0 0"><button onclick="cerrar()">${guardar ? "Cancelar" : "Cerrar"}</button>${guardar ? `<button class="p" id="ok" onclick="guardar()">${texto}</button>` : ""}</div>`);
function dibujar() {
  const t = F.tipo;
  if (F.vista) return dibujarVista();
  if (CORRIGE.includes(t)) return dibujarCorreccion();
  if (t === "detalle") {
    cargarDetalle();
    const m = D.movimientos.find((x) => x.id === F.id);
    const cambios = titular() && m.tipo === "servicio" ? (m.peaje?.items || []).filter((i) => i.anotado).flatMap((i) => (D.sueltos || []).filter((p) => Number(p.monto) === Number(i.monto) && p.clase === i.clase)
      .map((p) => `<button onclick="cambiarPeaje(${m.id},${i.id},${p.id})">Cambiar por ${esc(p.ref)} · ${fecha(p.turno)} · ${S(p.monto)}</button>`)).join("") : "";
    let dep = "";
    if (titular() && m.tipo === "transferencia" && (m.lineas || []).some((l) => l.c === "uber" && l.m < 0)) {
      const ya = D.depositos?.[m.id] || [], faltan = (D.peajes_uber || []).filter((p) => p.turno <= m.turno);
      dep = (ya.length ? `<p class="s">Peajes devueltos en este depósito: ${ya.map((p) => `${fecha(p.turno)} ${S(p.monto)}`).join(" · ")}</p>` : "") +
        (faltan.length ? marcarUber(faltan) + `<button class="p" style="margin:10px 0" onclick="guardarPeajesDeposito(${m.id})">Marcar como devueltos</button>` : "");
    }
    return marco(m.concepto || m.tipo.replace("_", " "), `${dep}<div class="card" style="margin-top:12px">${filaMov(m).replace(/onclick="[^"]*"/, "")}</div>${cambios ? `<p class="s">¿El peaje de este viaje era otro?</p><div style="display:grid;gap:8px">${cambios}</div>` : ""}${extraDetalle(m)}${titular() || m.autor === "pareja" ? `<button style="color:var(--r)" onclick="anular(${m.id})">Anular este movimiento</button>` : ""}`, false);
  }
  if (t === "avisos") return marco("Avisos", [...proximas().map((f) => `<div class="mov"><div class="medio"><b>${esc(f.nombre)}</b><div class="s">${f.texto}</div></div><b>${S(f.falta)}</b></div>`), ...D.pendientes.map((p) => `<div class="mov"><div class="medio"><b>Por cobrar · ${esc(p.concepto)}</b><div class="s">${fecha(p.turno)}</div></div><b class="n">${S(p.debe)}</b></div>`)].join("") || vacio("Todo al día ✓"), false);
  if (t === "historial") return marco("Historial pagado", movs("0", "9999", (m) => m.grupo).map(filaMov).join("") || vacio("Aún no hay pagos."), false);
  if (t === "mas") return marco("Otras acciones", `<div style="display:grid;gap:8px;margin-top:12px">${(titular() ? [["incentivo", "Promoción / bono"], ["peaje", "Peaje o parqueo (caja chica)"], ["ingreso", "Ingreso"], ["transferencia", "Transferir / depósito Uber"], ["saldo_inicial", "Saldo inicial"]] : [["ingreso", "Ingreso"], ["transferencia", "Transferir"]]).map(([k, n]) => `<button onclick="abrir('${k}')">${n}</button>`).join("")}</div>`, false);
  if (t === "excel") return marco("Descargar en Excel", `<div style="display:grid;gap:8px;margin-top:12px">${[["mes", "Este mes"], ["anterior", "Mes anterior"], ["anio", "Este año"], ["todo", "Todo"]].map(([k, n]) => `<button onclick="excel('${k}')">${n}</button>`).join("")}</div>`, false);
  let h = "";
  const T = { servicio: "Nuevo servicio", gasto: "Nuevo gasto", cobro: "Cobrar", peaje: "Peaje o parqueo (caja chica)", ingreso: "Ingreso", transferencia: "Transferir", entregar: "Entregar a Joselyn", saldo_inicial: "Saldo inicial", incentivo: "Promoción / bono", turno: "Kilometraje del turno", carro: "Datos del carro", metas: "Mis metas", obligacion: F.v.id ? "Editar obligación" : "Nueva obligación", pagar: "Pagar " + (D.fijos.find((x) => x.id === F.id)?.nombre || "") };
  if (t === "servicio") {
    const donde = F.v.app === "corporativo" ? [] : ["yape", "efectivo", "bbva", "bcp", "interbank", ...(F.v.app === "uber" ? ["uber"] : [])];
    if (!donde.includes(F.v.donde)) F.v.donde = donde.includes("uber") ? "uber" : "efectivo";
    h = chips("app", "¿De dónde?", Object.entries(APPS)) + campo("ganancia", "Tu ganancia (sin peaje ni parqueo)") + campo("peaje", "Peaje (vacío si no hubo)") + elegirPeaje("peaje", "¿Qué peaje es?") + campo("parqueo", "Parqueo / aeropuerto (vacío si no hubo)") + elegirPeaje("parqueo", "¿Qué parqueo es?") +
      (donde.length ? chips("donde", "¿Dónde quedó el pago?", cuentasTodas().filter(([c]) => donde.includes(c))) : '<p class="s" style="margin-top:10px">Queda por cobrar.</p>') +
      (F.v.app === "uber" && F.v.donde !== "uber" ? campo("recibido", "Total que te pagó el pasajero") : "");
  } else if (t === "incentivo") {
    const donde = ["yape", "efectivo", "bbva", "bcp", "interbank", ...(F.v.app === "uber" ? ["uber"] : [])];
    if (!donde.includes(F.v.donde)) F.v.donde = donde.includes("uber") ? "uber" : "efectivo";
    h = chips("app", "¿De qué app?", Object.entries(APPS)) + campo("monto", "Monto del bono") + chips("donde", "¿Dónde quedó?", cuentasTodas().filter(([c]) => donde.includes(c))) +
      '<p class="s" style="margin-top:10px">Es un ingreso extra: no cuenta para la meta de S/ 200. Si ya lo pusiste dentro de la ganancia de un viaje, no lo anotes aquí.</p>';
  } else if (t === "cobro") {
    h = D.pendientes.length ? chips("servicio", "¿Cuál te pagaron?", D.pendientes.map((p) => [p.id, `${fecha(p.turno)} · ${S(p.debe)}`])) + campo("monto", "Cuánto (vacío = todo)") + chips("destino", "¿A qué cuenta?", cuentasTodas().filter(([c]) => c !== "uber")) : vacio("No tienes nada por cobrar.");
    if (!D.pendientes.length) return marco(T[t], h, false);
  } else if (t === "turno") h = campo("inicio", "Km al empezar") + campo("fin", "Km al terminar (vacío si sigue abierto)");
  else if (t === "carro") h = campo("aceite_ultimo", "Km del último cambio de aceite") + campo("aceite_proximo", "Km del próximo cambio") + campo("soat", "Vence el SOAT", "date") + campo("revision", "Vence la revisión técnica", "date");
  else if (t === "metas") h = titular() ? campo("meta_ahorro", "Meta de ahorro (S/)") + campo("meta_semanal", "Meta semanal para Joselyn (S/)") : vacio("Solo el titular cambia las metas.");
  else if (t === "obligacion") {
    h = campo("nombre", "Nombre", "texto") + campo("monto", "Monto de cada pago") + chips("frecuencia", "Frecuencia", [["diario", "Diario"], ["mensual", "Mensual"], ["unico", "Una vez"]]) + campo("dia", "Día del mes en que vence") +
      chips("grupo", "Tipo", (titular() ? [["carro", "Carro"], ["prestamo", "Préstamo"], ["suscripcion", "Suscripción"]] : []).concat([["casa", "Casa"], ["colegio", "Colegio"]])) +
      (titular() ? campo("cuotas_total", "Cuotas en total (opcional)") + campo("cuotas_pagadas", "Cuotas ya pagadas (opcional)") + campo("capital", "Capital que falta (opcional)") : "");
  } else {
    if (t === "gasto" || t === "ingreso") h += campo("concepto", "¿Qué fue?", "texto");
    h += campo("monto", "Monto");
    if (t === "gasto") h += chips("categoria", "Categoría", [["carro", "Carro"], ["hogar", "Hogar"], ["personal", "Personal"], ["hormiga", "Hormiga"], ["intereses", "Intereses"]]);
    if (["gasto", "pagar", "transferencia", "entregar"].includes(t)) h += chips("origen", t === "transferencia" || t === "entregar" ? "Sale de" : "Pagado con", cuentasTodas().filter(([c]) => t !== "entregar" || PROPIAS.includes(c)));
    if (["ingreso", "transferencia", "saldo_inicial"].includes(t)) h += chips("destino", "Entra a", cuentasTodas());
    if (t === "transferencia" && F.v.origen === "uber") h += marcarUber(D.peajes_uber || []);
  }
  if (t === "peaje") h = chips("clase", "¿Qué pagaste?", [["peaje", "Peaje"], ["parqueo", "Parqueo / aeropuerto"]]) + h;
  marco(T[t], h, !(t === "metas" && !titular()), t === "servicio" ? "Revisar" : "Guardar");
}
const num = (x) => { const s = String(x ?? "").trim().replace(",", "."); return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Number(s) : NaN; };
const opc = (x) => (String(x ?? "").trim() === "" ? null : num(x));
async function guardar() {
  const v = F.v, t = F.tipo;
  if (CORRIGE.includes(t)) return guardarCorreccion();
  let accion = "mover", d;
  if (t === "servicio") {
    const directo = v.app === "uber" && v.donde !== "uber";
    d = { app: v.app, ganancia: num(v.ganancia), peaje: v.peaje ? num(v.peaje) : 0, parqueo: v.parqueo ? num(v.parqueo) : 0, donde: v.app === "corporativo" ? "por_cobrar" : v.donde, recibido: directo ? num(v.recibido) : null };
    for (const k of ["peaje", "parqueo"]) d[k + "_id"] = d[k] > 0 && v[k + "_id"] !== undefined ? Number(v[k + "_id"]) : null;
    if (!(d.ganancia > 0) || Number.isNaN(d.peaje) || Number.isNaN(d.parqueo) || (directo && !(d.recibido > 0))) return aviso("Revisa los montos", true);
    accion = "servicio";
  } else if (t === "turno") {
    d = { inicio: num(v.inicio), fin: opc(v.fin) }; accion = "km";
    if (!(d.inicio >= 0) || Number.isNaN(d.fin) || (d.fin !== null && d.fin < d.inicio)) return aviso("Revisa los kilómetros", true);
  } else if (t === "carro" || t === "metas") {
    accion = "ajustes";
    d = (t === "carro" ? ["aceite_ultimo", "aceite_proximo", "soat", "revision"] : ["meta_ahorro", "meta_semanal"]).filter((k) => v[k]).map((k) => [k, String(v[k]).trim()]);
  } else if (t === "obligacion") {
    accion = "obligacion";
    d = { id: v.id ?? null, nombre: v.nombre, monto: num(v.monto), frecuencia: v.frecuencia, dia: opc(v.dia), grupo: v.grupo, total: opc(v.cuotas_total), pagadas: opc(v.cuotas_pagadas), capital: opc(v.capital) };
    if (!v.nombre?.trim() || !(d.monto > 0) || [d.dia, d.total, d.pagadas, d.capital].some(Number.isNaN) || (d.dia !== null && (d.dia < 1 || d.dia > 31))) return aviso("Revisa los datos", true);
  } else {
    const p = D.pendientes.find((x) => String(x.id) === String(v.servicio));
    const monto = t === "cobro" && !v.monto ? Number(p?.debe) : num(v.monto);
    if (t === "cobro" && !p) return aviso("Elige cuál te pagaron", true);
    if (!(monto > 0)) return aviso("Revisa el monto", true);
    if (["gasto", "ingreso"].includes(t) && !v.concepto?.trim()) return aviso("Escribe qué fue", true);
    if (t === "gasto" && !v.categoria) return aviso("Elige la categoría", true);
    if (["gasto", "pagar", "transferencia", "entregar"].includes(t) && !v.origen) return aviso("Elige de qué cuenta sale", true);
    if (["ingreso", "transferencia", "saldo_inicial", "cobro"].includes(t) && !v.destino) return aviso("Elige a qué cuenta entra", true);
    if (t === "pagar") { accion = "pagar"; d = { fijo: F.id, monto, origen: v.origen }; }
    else if (t === "incentivo") d = { tipo: t, monto, concepto: "Bono " + APPS[v.app], origen: null, destino: v.donde };
    else d = { tipo: t === "entregar" ? "transferencia" : t, monto, categoria: t === "gasto" ? v.categoria || null : null,
      concepto: v.concepto?.trim() || { cobro: "Cobro", peaje: "Peaje", transferencia: "Transferencia", entregar: "Entrega a Joselyn", saldo_inicial: "Saldo inicial" }[t],
      clase: t === "peaje" ? v.clase : undefined, origen: t === "peaje" ? "bbva" : ["gasto", "transferencia", "entregar"].includes(t) ? v.origen : null,
      destino: t === "entregar" ? "joselyn" : ["ingreso", "transferencia", "saldo_inicial", "cobro"].includes(t) ? v.destino : null, servicio: t === "cobro" ? Number(v.servicio) : null };
    if (d.tipo === "transferencia" && d.origen === "uber") d.peajes = v.peajes || [];
  }
  // saldo negativo: se avisa, no se bloquea
  if (accion !== "servicio" && ["gasto", "pagar"].includes(t) && saldo(d.origen) - d.monto < 0 &&
      !confirm(`${D.cuentas.find((c) => c.codigo === d.origen)?.nombre} quedará en ${S(saldo(d.origen) - d.monto)}. ¿Guardar igual?`)) return;
  // el servicio siempre muestra su efecto antes de guardar; el peaje suelto, solo si hay algo que advertir
  if (accion === "servicio" || (accion === "mover" && d.tipo === "peaje")) return revisar(accion, d, accion === "servicio");
  await enviar(accion, d);
}
async function enviar(accion, d) {
  const f = F;
  if ($("#ok")) $("#ok").disabled = true;
  try { await llamar(accion, d, f.idem); cerrar(); aviso("Guardado ✓"); }
  catch (e) { if ($("#ok")) $("#ok").disabled = false; aviso(e.message || "Sin conexión", true); }
}
async function cambiarPeaje(servicio, actual, nuevo) {
  try { await llamar("peaje_cambiar", { servicio, actual, nuevo, motivo: "corregido desde la app" }); cerrar(); aviso("Peaje corregido ✓"); } catch (e) { aviso(e.message || "No se pudo", true); }
}
function anular(id) {
  const d = F.det;
  // servicio con gastos pagados dentro: primero hay que decir si se pagaron
  if (d?.tipo === "servicio" && d.gastos.some((g) => g.directo)) { F.tipo = "anular_servicio"; F.q = {}; return dibujar(); }
  const hazlo = async (si) => { if (!si) return; try { await llamar("anular", { id }); cerrar(); aviso("Anulado ✓"); } catch (e) { aviso(e.message, true); } };
  enTelegram() && tg.showConfirm ? tg.showConfirm("¿Anular este movimiento?", hazlo) : hazlo(confirm("¿Anular este movimiento?"));
}
async function excel(periodo) {
  if (!periodo) return abrir("excel");
  try { await llamar("excel", { periodo }); cerrar(); aviso("Te lo envié al chat del bot ✓"); } catch (e) { aviso(e.message || "No se pudo crear", true); }
}
D = recordado();
if (D) { pintar(); estado("Actualizando…"); pintarPendiente(); }
llamar("datos").then(pintarPendiente).catch((e) => {
  if (D) return estado("Sin conexión: ves lo último guardado");
  $("#vista").innerHTML = `<div class="card"><b>No se pudo abrir</b><p class="s">${esc(e.message)}</p></div>`;
});

// Se actualiza sola: cada 5 segundos con la app en pantalla y al volver a ella. No interrumpe un formulario abierto.
let consultando = false;
async function refrescar() {
  const ocupado = () => consultando || document.hidden || !D || $("#acceso") || $("#velo").style.display === "flex" || $("#velo").style.display === "block" || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName);
  if (ocupado() || (!enTelegram() && !equipo())) return;
  consultando = true;
  const antes = pedidos;
  try {
    const quien = enTelegram() ? { initData: tg.initData } : { equipo: equipo() };
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...quien, accion: "datos" }) });
    const j = await r.json();
    consultando = false;
    if (antes !== pedidos || ocupado()) return;
    if (r.status === 401 && j.desconectado) { guardarEquipo(""); borrarTodo(); await llamar("datos"); }
    else if (r.ok && j.movimientos) { if (JSON.stringify(j) !== JSON.stringify(D)) { D = j; pintar(); recordar(); } estado(); }
  } catch {} finally { consultando = false; }
}
setInterval(refrescar, 5000);
document.addEventListener("visibilitychange", refrescar);
