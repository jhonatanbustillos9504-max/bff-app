let F;
const cuentasTodas = () => D.cuentas.filter((c) => c.codigo !== "por_cobrar").map((c) => [c.codigo, c.nombre]);
function abrir(tipo, ini = {}) {
  F = { tipo, id: ini.id, idem: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), v: { app: "uber", donde: "uber", ...ini } };
  if (tipo === "obligacion") { const f = D.fijos.find((x) => x.id === ini.id); F.v = f ? { ...f } : { frecuencia: "mensual", grupo: ini.grupo || "casa" }; }
  if (tipo === "turno") { const t = D.turnos.find((x) => x.fecha === D.turno); F.v = { inicio: t?.km_inicio ?? "", fin: t?.km_fin ?? "" }; }
  if (tipo === "carro" || tipo === "metas") F.v = { ...D.config };
  dibujar(); $("#velo").style.display = "flex"; $("#cajon").scrollTop = 0;
}
const cerrar = () => ($("#velo").style.display = "none");
const chips = (k, t, ops) => `<label>${t}</label><div class="chips">${ops.map(([v, n]) => `<button class="${String(F.v[k]) === String(v) ? "on" : ""}" onclick="F.v['${k}']='${v}';dibujar()">${esc(n)}</button>`).join("")}</div>`;
const campo = (k, t, tipo = "decimal") => `<label>${t}</label><input ${tipo === "date" ? 'type="date"' : tipo === "decimal" ? 'inputmode="decimal"' : ""} value="${esc(F.v[k])}" oninput="F.v['${k}']=this.value">`;
const marco = (titulo, h, guardar = true) => ($("#cajon").innerHTML = `<b style="font-size:17px">${esc(titulo)}</b>${h}<div class="g2" style="margin:16px 0 0"><button onclick="cerrar()">${guardar ? "Cancelar" : "Cerrar"}</button>${guardar ? '<button class="p" id="ok" onclick="guardar()">Guardar</button>' : ""}</div>`);
function dibujar() {
  const t = F.tipo;
  if (t === "detalle") {
    const m = D.movimientos.find((x) => x.id === F.id);
    return marco(m.concepto, `<div class="card" style="margin-top:12px">${filaMov(m).replace(/onclick="[^"]*"/, "")}</div>${titular() || m.autor === "pareja" ? `<button style="color:var(--r)" onclick="anular(${m.id})">Anular este movimiento</button>` : ""}`, false);
  }
  if (t === "avisos") return marco("Avisos", [...proximas().map((f) => `<div class="mov"><div class="medio"><b>${esc(f.nombre)}</b><div class="s">${f.texto}</div></div><b>${S(f.falta)}</b></div>`), ...D.pendientes.map((p) => `<div class="mov"><div class="medio"><b>Por cobrar · ${esc(p.concepto)}</b><div class="s">${fecha(p.turno)}</div></div><b class="n">${S(p.debe)}</b></div>`)].join("") || vacio("Todo al día ✓"), false);
  if (t === "historial") return marco("Historial pagado", movs("0", "9999", (m) => m.grupo).map(filaMov).join("") || vacio("Aún no hay pagos."), false);
  if (t === "mas") return marco("Otras acciones", `<div style="display:grid;gap:8px;margin-top:12px">${(titular() ? [["peaje", "Peaje o parqueo (caja chica)"], ["ingreso", "Ingreso"], ["transferencia", "Transferir / depósito Uber"], ["saldo_inicial", "Saldo inicial"]] : [["ingreso", "Ingreso"], ["transferencia", "Transferir"]]).map(([k, n]) => `<button onclick="abrir('${k}')">${n}</button>`).join("")}</div>`, false);
  let h = "";
  const T = { servicio: "Nuevo servicio", gasto: "Nuevo gasto", cobro: "Cobrar", peaje: "Peaje o parqueo (caja chica)", ingreso: "Ingreso", transferencia: "Transferir", entregar: "Entregar a Joselyn", saldo_inicial: "Saldo inicial", turno: "Kilometraje del turno", carro: "Datos del carro", metas: "Mis metas", obligacion: F.v.id ? "Editar obligación" : "Nueva obligación", pagar: "Pagar " + (D.fijos.find((x) => x.id === F.id)?.nombre || "") };
  if (t === "servicio") {
    const donde = F.v.app === "corporativo" ? [] : ["yape", "efectivo", "bbva", "bcp", "interbank", ...(F.v.app === "uber" ? ["uber"] : [])];
    if (!donde.includes(F.v.donde)) F.v.donde = donde.includes("uber") ? "uber" : "efectivo";
    h = chips("app", "¿De dónde?", Object.entries(APPS)) + campo("ganancia", "Tu ganancia (sin peaje ni parqueo)") + campo("peaje", "Peaje (vacío si no hubo)") + campo("parqueo", "Parqueo / aeropuerto (vacío si no hubo)") +
      (donde.length ? chips("donde", "¿Dónde quedó el pago?", cuentasTodas().filter(([c]) => donde.includes(c))) : '<p class="s" style="margin-top:10px">Queda por cobrar.</p>') +
      (F.v.app === "uber" && F.v.donde !== "uber" ? campo("recibido", "Total que te pagó el pasajero") : "");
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
  }
  marco(T[t], h, !(t === "metas" && !titular()));
}
const num = (x) => { const s = String(x ?? "").trim().replace(",", "."); return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Number(s) : NaN; };
const opc = (x) => (String(x ?? "").trim() === "" ? null : num(x));
async function guardar() {
  const v = F.v, t = F.tipo;
  let accion = "mover", d;
  if (t === "servicio") {
    const directo = v.app === "uber" && v.donde !== "uber";
    d = { app: v.app, ganancia: num(v.ganancia), peaje: v.peaje ? num(v.peaje) : 0, parqueo: v.parqueo ? num(v.parqueo) : 0, donde: v.app === "corporativo" ? "por_cobrar" : v.donde, recibido: directo ? num(v.recibido) : null };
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
    if (["gasto", "pagar", "transferencia", "entregar"].includes(t) && !v.origen) return aviso("Elige de qué cuenta sale", true);
    if (["ingreso", "transferencia", "saldo_inicial", "cobro"].includes(t) && !v.destino) return aviso("Elige a qué cuenta entra", true);
    if (t === "pagar") { accion = "pagar"; d = { fijo: F.id, monto, origen: v.origen }; }
    else d = { tipo: t === "entregar" ? "transferencia" : t, monto, categoria: t === "gasto" ? v.categoria || null : null,
      concepto: v.concepto?.trim() || { cobro: "Cobro", peaje: "Peaje", transferencia: "Transferencia", entregar: "Entrega a Joselyn", saldo_inicial: "Saldo inicial" }[t],
      origen: t === "peaje" ? "bbva" : ["gasto", "transferencia", "entregar"].includes(t) ? v.origen : null,
      destino: t === "entregar" ? "joselyn" : ["ingreso", "transferencia", "saldo_inicial", "cobro"].includes(t) ? v.destino : null, servicio: t === "cobro" ? Number(v.servicio) : null };
  }
  $("#ok").disabled = true;
  try { await llamar(accion, d, F.idem); cerrar(); aviso("Guardado ✓"); }
  catch (e) { $("#ok").disabled = false; aviso(e.message || "Sin conexión", true); }
}
function anular(id) {
  const hazlo = async (si) => { if (!si) return; try { await llamar("anular", { id }); cerrar(); aviso("Anulado ✓"); } catch (e) { aviso(e.message, true); } };
  tg?.showConfirm ? tg.showConfirm("¿Anular este movimiento?", hazlo) : hazlo(confirm("¿Anular este movimiento?"));
}
async function excel() {
  try { await llamar("excel"); aviso("Te lo envié al chat del bot ✓"); } catch (e) { aviso(e.message || "No se pudo crear", true); }
}
llamar("datos").catch((e) => ($("#vista").innerHTML = `<div class="card"><b>No se pudo abrir</b><p class="s">${esc(e.message)}</p></div>`));
