// ---------- INICIO ----------
const paraPagar = () => Math.max(0, disponible()) + Math.max(0, delHogar());
function tarjetaObligaciones() {
  const p = proximas(), total = suma(p, (x) => x.falta), otras = obligaciones().filter((f) => f.falta > 0 && !p.includes(f) && f.frecuencia !== "unico");
  return `<div class="card alto" onclick="ir('pagos')"><div class="fila"><span class="tit">${ico("cal")} Obligaciones próximas</span><b class="n18">${S(total)}</b></div>
  ${(p.length ? p : otras).slice(0, 4).map((f) => `<div class="fila" style="margin-top:11px"><span style="flex:1"><span class="punto" style="background:var(--${f.color});margin-right:8px"></span><b>${esc(f.nombre)}</b></span><span class="chip c-${f.color === "r" ? "rojo" : f.color === "n" ? "nar" : "azul"}">${f.texto}</span><b style="min-width:72px" class="der">${S(f.falta)}</b></div>`).join("") || vacio("Nada pendiente ✓")}
  ${titular() && p.length ? `<div class="fila" style="border-top:1px solid var(--b);margin-top:12px;padding-top:11px"><span class="s">Para cubrirlos (con el fondo)</span><b class="n15 ${total > paraPagar() ? "r" : "v"}">${total > paraPagar() ? "Faltan " + S(total - paraPagar()) : "Alcanza ✓"}</b></div>` : ""}</div>`;
}
// semana de la casa: días trabajados que quedan (jue–mié, con un día de descanso)
function casaHoy() {
  const w = D.semana_casa; if (!w) return null;
  const quedan = ((3 - dia(D.hoy).getUTCDay() + 7) % 7) + 1, dias = Math.max(1, quedan - 1);
  const hoy = Number(w.dias.find((d) => d.f === D.hoy)?.m || 0);
  const falta = Math.max(0, Number(w.meta) + Number(w.arrastre) - (Number(w.entregado) - hoy));
  return { falta, dias, monto: Math.ceil(falta / dias) };
}
function tarjetaSemana() {
  const gastado = suma(movs(inicioMes(), "9999", (m) => esGasto(m) && (m.lineas || []).some((l) => HOGAR.includes(l.c))), (m) => m.salida);
  const w = D.semana_casa, total = w ? Math.max(0, Number(w.meta) + Number(w.arrastre)) : 0;
  return `<div class="card alto lila"><div class="fila"><span class="tit"><span class="punto" style="background:var(--m);width:14px;height:14px"></span>${titular() ? "Joselyn · casa" : "La casa"}</span><span class="s">jue – mié</span></div>
    ${!w ? "" : `${Number(w.arrastre) > 0 ? `<div class="fila" style="margin-top:8px"><span class="n">Quedó pendiente de antes</span><b class="n">${S(w.arrastre)}</b></div>` : Number(w.arrastre) < 0 ? `<div class="fila" style="margin-top:8px"><span class="v">Adelanto a favor</span><b class="v">${S(-w.arrastre)}</b></div>` : ""}
    ${w.dias.filter((d) => Number(d.m) > 0).map((d) => `<div class="fila" style="margin-top:8px"><span>${fecha(d.f, { weekday: "long", day: "numeric" })}</span><b class="v">${S(d.m)}</b></div>`).join("")}
    ${via(total ? Math.min(100, pct(w.entregado, total)) : 100, "var(--m)")}
    <div class="fila"><b>Llevas ${S(w.entregado)} de ${S(total)}</b><b class="${w.falta > 0 ? "n" : "v"}">${w.falta > 0 ? "Faltan " + S(w.falta) : "Completo ✓"}</b></div>`}
    <div class="g3" style="border-top:1px solid var(--b);margin-top:12px;padding-top:10px"><div><div class="s">En el fondo</div><b class="n15 m">${S(delHogar())}</b></div><div><div class="s">Gastado (mes)</div><b class="n15 r">${S(gastado)}</b></div><div><div class="s">En SIP</div><b class="n15">${S(saldo("sip"))}</b></div></div>
    <div class="g3" style="margin-top:10px"><button class="lil" onclick="abrir('entregar')">+ Entregar</button><button onclick="abrir('gasto',{origen:'joselyn',categoria:'hogar'})">− Gasto</button><button onclick="filtro='Casa';periodo='Todo';ir('movimientos')">Detalle</button></div></div>`;
}
const filaM = (n, v, c = "") => `<div class="fila" style="margin-top:7px"><span class="${c}">${n}</span><span class="${c}">${v}</span></div>`;
function tarjetaReal() {
  const t = D.turno, ing = ingresosCarro(t, t), casa = casaHoy()?.monto || 0;
  const gastos = {};
  movs(t, t, (m) => esGasto(m) && categoria(m) === "carro" && !MANT.test(m.concepto)).forEach((m) => (gastos[m.concepto || "Carro"] = (gastos[m.concepto || "Carro"] || 0) + Number(m.salida)));
  const reserva = ing > 0 ? RESERVA : 0, real = ing - suma(Object.values(gastos), (x) => x) - reserva, dif = real - casa;
  return `<div class="card"><div class="s">Ganancia real · ${fecha(t)}</div><div class="n34 ${real < 0 ? "r" : "v"}">${S(real)}</div>
    ${filaM("Ingresos", S(ing))}${Object.entries(gastos).map(([n, v]) => filaM(esc(n), "− " + S(v), "s")).join("")}${reserva ? filaM("Reserva de mantenimiento", "− " + S(reserva), "s") : ""}
    ${ing && casa ? `<div class="fila" style="border-top:1px solid var(--b);margin-top:9px;padding-top:9px"><b class="${dif >= 0 ? "v" : "n"}">${dif >= 0 ? "Cubre lo de casa de hoy" : "Para la casa de hoy faltan"}</b><b class="${dif >= 0 ? "v" : "n"}">${dif >= 0 ? "+ " : ""}${S(Math.abs(dif))}</b></div>` : ""}</div>`;
}
const tarjetaOrden = () => `<div class="card"><b class="tit">Si no alcanza, se paga en este orden</b>${["Comida, agua e internet", "Cuota del carro", "Colegio", "Préstamos y tarjeta"].map((n, i) => filaM(`${i + 1}. ${n}`, "")).join("")}${titular() ? '<div class="s" style="margin-top:7px">El GLP sale antes que todo: sin él no hay ingresos.</div>' : ""}</div>`;

// ---------- SALUD (solo titular) ----------
function tarjetaSeguro() {
  const casa = Number(D.semana_casa?.falta || 0), glp = CARRO_DIA[0][1], libre = disponible() - casa - glp;
  return `<div class="card alto"><div class="s">Dinero seguro para gastar</div><div class="n34 ${libre > 0 ? "v" : "r"}">${S(Math.max(0, libre))}</div>
    ${filaM("Tienes disponible", S(disponible()))}${filaM("Falta de la casa esta semana", "− " + S(casa), "s")}${filaM("GLP de hoy", "− " + S(glp), "s")}
    ${libre < 0 ? `<div class="s r" style="margin-top:7px">Te faltan ${S(-libre)} para cubrir eso.</div>` : ""}</div>`;
}
function tarjetaAlertas(vencido, prox) {
  const w = D.semana_casa, casa = casaHoy(), al = [];
  D.cuentas.filter((c) => c.dueno === "titular" && Number(c.saldo) < 0).forEach((c) => al.push(["r", `${esc(c.nombre)} en negativo: ${S(c.saldo)}`, "Revisa si falta anotar un ingreso o una transferencia."]));
  if (w?.falta > 0) al.push([Number(w.arrastre) > 0 ? "r" : "n", `Faltan ${S(w.falta)} de la casa`, `Haz ${S(casa.monto)} por día para la casa (${casa.dias} día${casa.dias > 1 ? "s" : ""}).`]);
  if (vencido > 0) al.push(["r", `Pagos vencidos: ${S(vencido)}`, "Acuerda con Joselyn cuál se paga primero."]);
  if (prox > paraPagar()) al.push(["n", `En 7 días faltan ${S(prox - paraPagar())}`, "Pide fecha o cuotas antes del vencimiento."]);
  return `<div class="card"><b class="tit">Alertas</b>${al.map(([c, t, a]) => `<div style="margin-top:11px"><div><span class="punto" style="background:var(--${c});margin-right:8px"></span><b>${t}</b></div><div class="s" style="margin-top:3px">${a}</div></div>`).join("") || vacio("Sin alertas ✓")}</div>`;
}
function tarjetaPlan() {
  const acordada = (g) => D.fijos.some((f) => f.grupo === g && Number(f.cuotas_total) > 0);
  const pasos = [["Cumplir la semana de la casa", D.semana_casa && D.semana_casa.falta <= 0 && Number(D.semana_casa.entregado) > 0],
    ["Acordar las cuotas del carro y el colegio", acordada("carro") && acordada("colegio")],
    ["Guardar una semana de reserva", saldo("ahorro_comun") >= Number(D.config.meta_semanal || 1000)]];
  return `<div class="card"><b class="tit">Plan de 3 pasos</b>${pasos.map(([t, ok], i) => `<div class="fila" style="margin-top:11px"><span>${i + 1}. ${t}</span><b class="${ok ? "v" : "s"}">${ok ? "Listo ✓" : "Pendiente"}</b></div>`).join("")}</div>`;
}
function salud() {
  const hay = D.movimientos.length > 0, obl = obligaciones(), w = D.semana_casa;
  const vencido = suma(obl.filter((f) => f.color === "r"), (f) => Number(f.vencido) || f.falta);
  const prox = suma(proximas(), (x) => x.falta), disp = paraPagar();
  const ahorro = saldo("ahorro_comun"), semanas = ahorro / Number(D.config.meta_semanal || 1000);
  const gris = ["--s", "Sin datos"];
  const ind = [
    ["Casa de la semana", !hay || !w ? gris : Number(w.arrastre) > 0 && w.falta > 0 ? ["--r", "Atrasada " + S(w.falta)] : w.falta > 0 ? ["--n", "Faltan " + S(w.falta)] : ["--v", "Completa"]],
    ["Deudas vencidas", !obl.length ? gris : vencido > 0 ? ["--r", S(vencido)] : ["--v", "Ninguna"]],
    ["Pagos de 7 días", !hay || !obl.length ? gris : disp >= prox ? ["--v", "Cubiertos"] : [disp >= prox / 2 ? "--n" : "--r", "Faltan " + S(prox - disp)]],
    ["Ahorro de emergencia", !hay ? gris : [semanas >= 4 ? "--v" : semanas >= 1 ? "--n" : "--r", `${Math.round(semanas * 10) / 10} semanas de casa`]]];
  const colores = ind.map((x) => x[1][0]);
  const [estado, color] = colores.every((c) => c === "--s") ? ["Aún sin datos", "--s"] : colores.includes("--r") ? ["En riesgo", "--r"] : colores.includes("--n") ? ["Ajustada", "--n"] : ["Sana", "--v"];
  const deudas = obl.filter((f) => ["carro", "colegio", "prestamo"].includes(f.grupo));
  const pagado = (desde, hasta) => suma(movs(desde, hasta, (m) => ["carro", "colegio", "prestamo"].includes(m.grupo)), (m) => m.salida);
  const ant = mas(inicioMes(), -1);
  return `<div class="card alto"><div style="display:flex;gap:14px;align-items:center"><span style="width:52px;height:52px;border-radius:50%;background:var(${color});flex:none"></span><div><div class="s">Salud financiera</div><div class="n28">${estado}</div></div></div>
    ${ind.map(([n, [c, t]]) => `<div class="fila" style="margin-top:12px"><span><span class="punto" style="background:var(${c});margin-right:8px"></span>${n}</span><b>${t}</b></div>`).join("")}</div>
  ${tarjetaAlertas(vencido, prox)}${tarjetaPlan()}
  <div class="card"><b class="tit">Plan de deudas</b>${deudas.map((f) => `<div style="margin-top:11px"><div class="fila"><b>${esc(f.nombre)}</b><b>${S(f.monto)}</b></div><div class="fila s"><span>Deuda total: ${Number(f.deuda_total) > 0 ? S(f.deuda_total) : "por anotar"}</span><span>${f.cuotas_total ? `cuota ${Number(f.cuotas_pagadas || 0)} de ${f.cuotas_total}` : "sin cuotas fijadas"}</span></div>${f.cuotas_total ? via(pct(f.cuotas_pagadas || 0, f.cuotas_total)) : ""}</div>`).join("") || vacio("Aún no hay deudas anotadas")}
    <button style="margin-top:12px" onclick="ir('pagos')">Ver pagos</button></div>
  <div class="card"><div class="fila"><b class="tit">Metas y colchón</b><b class="a x" onclick="abrir('metas')">Editar</b></div>${filaM("Guardado", S(ahorro))}${Number(D.config.meta_ahorro) > 0 ? filaM("Meta", S(D.config.meta_ahorro)) + via(Math.min(100, pct(ahorro, D.config.meta_ahorro))) : filaM("Meta", "sin fijar", "s")}</div>
  <div class="card"><b class="tit">Pagado a deudas y colegio</b>${filaM("Este mes", S(pagado(inicioMes(), "9999")))}${filaM("Mes anterior", S(pagado(ant.slice(0, 8) + "01", ant)), "s")}</div>
  ${tarjetaSeguro()}`;
}
function semanaTurnos() {
  const dias = [-4, -3, -2, -1, 0, 1, 2].map((i) => mas(D.turno, i));
  const datos = dias.map((f) => ({ f, i: ingresosCarro(f, f), c: costoCarro(f, f) })), max = Math.max(1, ...datos.map((x) => x.i));
  return `<div class="card"><div class="fila"><b class="tit">Semana · por turno</b><span class="s"><span class="punto" style="background:var(--v)"></span> utilidad &nbsp;<span class="punto" style="background:#56658b"></span> costos</span></div>
  <div class="barras" style="height:130px">${datos.map((x) => `<div>${x.i ? `<b>${N(x.i)}</b><span class="col ${x.f === D.turno ? "sel" : ""}" style="height:${(x.i / max) * 82 + 4}px"><i style="height:${pct(x.i - x.c, x.i)}%"></i></span>` : `<span style="padding-bottom:14px">${x.f > D.turno ? "—" : "Libre"}</span>`}<span class="${x.f === D.turno ? "o" : ""}">${fecha(x.f, { weekday: "narrow" }).toUpperCase()} ${+x.f.slice(8)}</span></div>`).join("")}</div></div>`;
}
function inicio() {
  if (!titular()) return tarjetaConsumos() + tarjetaSemana() + tarjetaObligaciones();
  const t = D.turno, ing = ingresosCarro(t, t), km = kmTrabajo(t, t), reg = D.turnos.find((x) => x.fecha === t);
  const sv = movs(t, t, (m) => m.tipo === "servicio");
  const bruto = suma(sv, (m) => Number(m.ganancia) + Number(m.peaje?.monto || 0));
  const porCob = suma(sv, porCobrarDe);
  const cob = Math.max(0, bruto - porCob), meta = META;
  const rojos = D.cuentas.filter((c) => Number(c.saldo) < 0).map((c) => `${c.nombre} ${S(c.saldo)}`);
  if (D.caja < 0) rojos.push(`Caja chica ${S(D.caja)}`);
  const abierto = reg?.km_inicio != null && !reg.cerrado;
  // Inicio por importancia: cuánto tengo, qué me falta hoy, la casa, lo que vence y luego el detalle
  const dinero = `<div class="g2">${[["informes", "bille", "v", "Disponible", disponible(), disponible() < 0 ? "r" : "v"], ["metas", "candado", "o", "Ahorro", saldo("ahorro_comun"), "o"]].map(([d, i, c, n, m, cm]) =>
    `<div class="card" style="padding:11px 13px" onclick="${d === "metas" ? "abrir('metas')" : "ir('informes','Dinero')"}"><span class="tit"><span class="${c}">${ico(i, 16)}</span><span class="s">${n}</span></span><div class="n28 ${cm}" style="margin:2px 0 0">${S(m)}</div></div>`).join("")}</div>`;
  const casa = casaHoy(), carro = suma(CARRO_DIA, (x) => x[1]), hoyN = (casa?.monto || 0) + carro;
  const avance = (nombre, total, color) => `<div class="fila" style="margin-top:12px"><span>${nombre} <b>${S(total)}</b></span><b class="${D.meta >= total ? "v" : "n"}">${D.meta >= total ? "¡Cumplido!" : "faltan " + S(total - D.meta)}</b></div>${via(Math.min(100, pct(D.meta, total)), color)}`;
  const turno = `<div class="card alto oro"><div class="fila"><span class="tit">${ico("carro", 22)} Turno ${fecha(t)}</span><span class="s">${reg?.cerrado ? "cerrado" : abierto ? "en curso" : "sin abrir"}</span></div>
    <div style="margin-top:8px"><span class="n34">${S(D.meta)}</span> <span class="s">llevas en servicios</span></div>
    ${avance("Meta", meta, "var(--o)")}${avance("Hoy necesitas", hoyN, "var(--v)")}
    <div class="s" style="margin-top:4px">Casa ${S(casa?.monto || 0)}${casa?.falta ? ` (${S(casa.falta)} en ${casa.dias} día${casa.dias > 1 ? "s" : ""})` : ""} · Carro ${S(carro)}</div>
    <button class="${abierto || reg?.cerrado ? "" : "p"}" style="margin-top:12px" onclick="abrir('turno')">${abierto ? "Cerrar turno" : reg?.cerrado ? "Corregir kilometraje" : "Abrir turno"}</button>
    <div class="fila s" style="margin-top:9px"><span>${km ? `${N(km)} km · S/ ${(ing / km).toFixed(2)}/km` : "Falta el kilometraje"}</span><span>Caja libre ${S(D.caja)} de 30</span></div></div>`;
  const pagos = obligaciones().length ? tarjetaObligaciones() : `<div class="card"><div class="fila"><b class="tit">${ico("cal")} Pagos fijos</b></div><div class="s" style="margin:8px 0">Aún no registraste carro, colegio, internet ni préstamos.</div><button onclick="abrir('obligacion')">+ Agregar un pago</button></div>`;
  const hayReal = ing > 0 || movs(t, t, (m) => esGasto(m) && categoria(m) === "carro").length;
  const haySemana = [-4, -3, -2, -1, 0].some((i) => ingresosCarro(mas(t, i), mas(t, i)) > 0);
  return `${dinero}${tarjetasPendientes(false)}${rojos.length ? `<div class="card rojo"><b class="r">● Saldo en negativo</b><div class="s">${rojos.map(esc).join(" · ")}</div></div>` : ""}${turno}
  ${tarjetaSemana()}${tarjetaJoselyn()}${pagos}
  ${hayReal ? tarjetaReal() : ""}
  ${bruto > 0 ? `<div class="card alto"><div class="fila"><b class="tit">Cobranza del turno</b><b class="v x">${pct(cob, bruto)}% cobrado</b></div>${via(pct(cob, bruto))}
    <div class="fila" style="margin-top:8px"><span><span class="punto" style="background:var(--v)"></span> Cobrado ${S(cob)}</span><b class="n">○ Por cobrar ${S(porCob)}</b><span class="s">${saldo("uber") > 0 ? "Uber: " + fecha(depositoUber()) + " ›" : ""}</span></div></div>` : ""}
  ${haySemana ? semanaTurnos() : ""}${estadoCorreo()}`;
}

// ---------- MOVIMIENTOS ----------
const esCasa = (m) => (m.lineas || []).some((l) => [...HOGAR, "ahorro_comun"].includes(l.c)) || ["casa", "colegio"].includes(m.grupo) || m.autor === "pareja" || (!titular() && m.categoria === "hogar");
function filaMov(m) {
  const l = m.lineas || [], cuentas = l.map((x) => x.n).join(" → "), codigo = (p) => `${p}-${String(m.id).padStart(6, "0")}`, cuando = `${fecha(m.turno)} · ${hora(m.creado)}`;
  let nombre = m.concepto || m.tipo.replace("_", " "), det = `${cuando}${cuentas ? " · " + cuentas : ""}`, monto = S(-m.salida), color = "r", estado = "registrado", cEst = "s", icono = esc(nombre[0].toUpperCase()), cIco = "r";
  if (m.tipo === "servicio") {
    const pend = porCobrarDe(m), enUber = pend > 0.05 && l.some((x) => x.c === "uber" && x.m > 0), debe = enUber ? 0 : pend;
    det = `${codigo("SER")} · ${m.peaje ? "incluye " + [["peaje", "peaje"], ["parqueo", "parqueo"]].filter(([k]) => Number(m.peaje[k])).map(([k, n]) => `${n} ${S(m.peaje[k])}`).join(" · ") : cuando}`; monto = S(Number(m.ganancia) + Number(m.peaje?.monto || 0)); icono = ico("carro", 22);
    [color, estado, cEst] = debe > 0 ? ["n", "por cobrar", "n"] : enUber ? ["n", "por depositar " + fecha(depositoUber()), "n"] : ["v", "cobrado", "s"]; cIco = color;
  } else if (m.tipo === "peaje") {
    det = `${codigo("PEA")} · caja chica`; icono = "P"; [estado, cEst] = m.peaje?.vuelto ? ["devuelto a la caja", "s"] : ["por volver", "n"];
  } else if (m.tipo === "transferencia") {
    const entrega = l.some((x) => HOGAR.includes(x.c) && x.m > 0);
    nombre = entrega ? "Entrega a Joselyn" : "Transferencia"; monto = S(m.salida || suma(l.filter((x) => x.m > 0), (x) => x.m)); color = entrega ? "m" : "a"; estado = "transferencia interna"; icono = "⇄"; cIco = color;
  } else if (["cobro", "ingreso", "incentivo", "saldo_inicial"].includes(m.tipo)) {
    monto = S(suma(l.filter((x) => x.m > 0), (x) => x.m)); color = "v"; cIco = "v"; estado = m.tipo === "cobro" ? "cobrado" : "registrado";
  }
  return `<div class="mov" onclick="abrir('detalle',{id:${m.id}})"><span class="ico ${cIco}">${icono}</span><div class="medio"><b>${esc(nombre)}</b><div class="s">${esc(det)}</div></div><div class="der"><b class="n15 ${color}">${monto}</b><div class="x ${cEst}">${estado}</div></div></div>`;
}
function listaMovs() {
  const desde = periodo === "Turno actual" ? D.turno : periodo === "Semana" ? lunes() : "0";
  const pasa = { Todos: () => true, Servicios: (m) => ["servicio", "incentivo"].includes(m.tipo), Gastos: (m) => ["gasto", "peaje"].includes(m.tipo), Cobros: (m) => m.tipo === "cobro", Casa: esCasa }[filtro];
  const q = buscar.toLowerCase();
  const lista = movs(desde, "9999", (m) => pasa(m) && (!q || `${m.concepto} ${APPS[m.app] || ""} ${fecha(m.turno)} ${(m.lineas || []).map((l) => l.n).join(" ")} ${porCobrarDe(m) ? "por cobrar" : ""}`.toLowerCase().includes(q)));
  const bloque = (t, s, l) => (l.length ? `<div class="fila" style="margin:4px 4px 8px"><b class="tit">${t}</b><span class="s">${s}</span></div><div class="card" style="padding:4px 14px">${l.map(filaMov).join("")}</div>` : "");
  const carro = lista.filter((m) => !esCasa(m)), casa = lista.filter(esCasa);
  return (bloque(periodo === "Turno actual" ? `Turno ${fecha(D.turno)} · en curso` : "Tus movimientos", "", carro) + bloque("Casa", periodo === "Turno actual" ? fecha(D.turno) : "", casa)) || `<div class="card">${vacio("No hay movimientos aquí.")}</div>`;
}
function movimientos() {
  const desde = periodo === "Turno actual" ? D.turno : periodo === "Semana" ? lunes() : "0";
  const sv = movs(desde, "9999", (m) => m.tipo === "servicio"), gen = ingresosCarro(desde, "9999"), cos = costoCarro(desde, "9999");
  const debe = suma(D.pendientes, (p) => p.debe), por = suma(sv, porCobrarDe), cob = Math.max(0, suma(sv, (m) => Number(m.ganancia) + Number(m.peaje?.monto || 0)) - por);
  return `${titular() ? `<div class="card fila" onclick="abrir('saldos')"><div><b>Mis saldos</b><div class="s">Toca para poner lo que tienes hoy</div></div><b class="n18 ${disponible() < 0 ? "r" : "v"}">${S(disponible())} ›</b></div>` : ""}
  ${debe > 0 ? `<div class="card fila" style="background:#2b2320;border-color:#7a5a2e" onclick="abrir('cobro')"><b class="n">● Te deben ${S(debe)}</b><b class="n x">Ver ›</b></div>` : ""}
  <div class="filtros">${["Todos", "Servicios", "Gastos", "Cobros", "Casa"].map((f) => `<button class="${f === filtro ? "on" : ""}" onclick="filtro='${f}';pintar()">${f}</button>`).join("")}<button onclick="abrir('mas')">Más ▾</button></div>
  <input placeholder="Buscar: fecha, cuenta, app o estado" value="${esc(buscar)}" oninput="buscar=this.value;$('#lista').innerHTML=listaMovs()" style="border-radius:20px;margin-bottom:10px;font-size:13px">
  <div id="lista">${listaMovs()}</div>
  ${titular() ? `<div class="card alto"><div style="display:flex;gap:18px;align-items:center">${dona([[cob, "var(--v)"], [por, "var(--n)"]], 104, 11, `<span class="n18">${N(gen)}</span><small>generado</small>`)}
    <div style="flex:1;display:grid;grid-template-columns:1fr 1fr;gap:14px"><div><div class="s">Cobrado</div><b class="n18 v">${S(cob)}</b></div><div><div class="s">Por cobrar</div><b class="n18 n">${S(por)}</b></div><div><div class="s">Costos</div><b class="n18 r">${S(cos)}</b></div><div><div class="s">Utilidad</div><b class="n18 ${gen < cos ? "r" : "v"}">${S(gen - cos)}</b></div></div></div><div class="s x" style="margin-top:6px">Generado sin contar peaje devuelto</div></div>` : ""}`;
}
// ---------- PAGOS ----------
function pagos() {
  const obl = obligaciones(), p = proximas(), total = suma(p, (x) => x.falta), disp = titular() ? paraPagar() : delHogar();
  const primero = inicioMes(), largo = new Date(Date.UTC(+D.hoy.slice(0, 4), +D.hoy.slice(5, 7), 0)).getUTCDate();
  const semana = Array.from({ length: largo }, (_, i) => mas(primero, i)), huecos = "<div></div>".repeat((dia(primero).getUTCDay() + 6) % 7);
  const orden = (f) => ["casa", "carro", "colegio", "prestamo", "suscripcion"].indexOf(f.grupo);
  const marca = (f) => { const o = obl.find((x) => x.vence === f && x.falta > 0 && x.frecuencia !== "diario"); return f === D.hoy ? "border:2px solid var(--o);font-weight:800" : o ? `background:var(--${o.dias < 0 ? "r" : "n"});color:#111;font-weight:800` : ""; };
  const capital = obl.filter((f) => Number(f.capital) > 0);
  const tarjeta = (f) => `<div class="card ${f.color === "r" ? "rojo" : ""}"><div class="fila"><span class="tit"><span class="punto" style="background:var(--${f.color})"></span>${esc(f.nombre)}</span><b class="n18">${S(f.falta || f.monto)}</b></div>
    <div class="fila" style="margin-top:5px"><span class="s">${f.cuotas_total ? `Cuota ${Number(f.cuotas_pagadas || 0) + 1} de ${f.cuotas_total}` : { diario: "Cada día", mensual: "Mensual", unico: "Deuda pendiente" }[f.frecuencia]}${f.vence && f.frecuencia !== "diario" ? " · vence " + fecha(f.vence) : ""}</span><span class="chip c-${f.color === "r" ? "rojo" : f.color === "n" ? "nar" : f.color === "v" ? "v" : "azul"}">${Number(f.vencido) > 0 ? "Vencido " + S(f.vencido) : f.pagado > 0 && f.falta > 0 ? "Parcial" : f.texto}</span></div>
    ${via(f.cuotas_total ? pct(f.cuotas_pagadas, f.cuotas_total) : pct(f.pagado, f.monto))}<div class="s x">${f.cuotas_total ? `${f.cuotas_pagadas || 0} de ${f.cuotas_total} cuotas pagadas` : f.pagado > 0 ? `${S(f.pagado)} de ${S(f.monto)} abonado` : "Sin abonos"}</div>
    ${f.falta > 0 ? `<div class="g2" style="margin:9px 0 0"><button class="p" onclick="abrir('pagar',{id:${f.id},monto:${f.falta}})">Pagar todo</button><button onclick="abrir('pagar',{id:${f.id}})">Pago parcial</button></div>` : ""}
    ${titular() || ["casa", "colegio", "carro", "prestamo"].includes(f.grupo) ? `<div class="s" style="text-align:right;margin-top:8px" onclick="abrir('obligacion',{id:${f.id}})">Editar ›</div>` : ""}</div>`;
  const sinDato = obl.filter((f) => f.deuda_total === null).map((f) => f.nombre);
  const resumen = `<div class="card"><div class="g3">${[["Deuda total conocida", suma(obl, (f) => f.deuda_total || 0), "m"], ["Cuotas pendientes", suma(obl, (f) => f.pendiente_periodo || 0), "n"], ["Obligaciones vencidas", suma(obl, (f) => f.vencido || 0), "r"]]
    .map(([n, x, c]) => `<div><div class="s">${n}</div><b class="n15 ${c}">${S(x)}</b></div>`).join("")}</div>${sinDato.length ? `<div class="s x" style="margin-top:8px">La deuda total no incluye: ${esc(sinDato.join(", "))}. Anota en «Editar» las cuotas o el capital que falta.</div>` : ""}</div>`;
  if (!obl.length) return `<div class="card"><b class="tit">Pagos fijos</b><div class="s" style="margin:8px 0">Aún no registraste carro, colegio, internet ni préstamos.</div><button onclick="abrir('obligacion')">+ Agregar un pago</button></div>` + (titular() ? tarjetaSemana() : "") + `<button onclick="abrir('historial')">Historial pagado</button>`;
  return `<div class="card alto oro fila"><div><div class="s">Vencido + próximos 7 días</div><div class="n34">${S(total)}</div><div class="${disp < 0 ? "r" : "v"} x" style="margin-top:6px"><b>Disponible ${S(disp)}</b></div><div class="n15 ${total > disp ? "r" : "v"}" style="margin-top:4px">${total > disp ? "Faltan " + S(total - disp) : "Alcanza ✓"}</div></div>
    <div class="centro">${dona([[Math.min(disp, total), "var(--v)", total || 1]], 84, 10, `<span class="n15">${total ? pct(disp, total) : 100}%</span><small>cubierto</small>`)}<div class="s x">no está reservado</div></div></div>
  ${obl.sort((a, b) => (a.falta <= 0) - (b.falta <= 0) || orden(a) - orden(b) || (a.dias ?? 99) - (b.dias ?? 99)).map(tarjeta).join("")}
  <div class="g2"><button onclick="abrir('obligacion')">+ Obligación</button><button onclick="abrir('historial')">Historial pagado</button></div>
  ${titular() ? tarjetaSemana() : ""}
  ${tarjetaOrden()}
  <div class="card"><div class="fila"><b class="tit">Calendario</b><span class="s">${fecha(D.hoy, { month: "long" })}</span></div><div class="cal">${["L", "M", "M", "J", "V", "S", "D"].map((d) => `<div class="s">${d}</div>`).join("")}${huecos}${semana.map((f) => `<div><span style="${marca(f)}">${+f.slice(8)}</span></div>`).join("")}</div></div>
  ${resumen}
  ${titular() ? `<div class="card"><b class="tit">Capital pendiente</b>${capital.length ? `<div style="display:flex;gap:18px;align-items:center;margin-top:10px">${dona(capital.map((f, i) => [Number(f.capital), i ? "var(--a)" : "var(--m)"]), 76, 9, "")}<div><div class="n28 m">${S(suma(capital, (f) => f.capital))}</div>${capital.map((f, i) => `<div class="x"><span class="punto" style="background:var(--${i ? "a" : "m"})"></span> ${esc(f.nombre)} ${S(f.capital)}</div>`).join("")}</div></div>` : vacio("Toca «Editar» en la cuota o el préstamo y anota cuánto capital falta.")}</div>` : ""}`;
}
// ---------- INFORMES ----------
function informes() {
  const tabs = titular() ? ["Reportes", "Resumen", "Gastos", "Dinero", "Carro"] : ["Resumen", "Gastos", "Carro"];
  if (!tabs.includes(sub)) sub = "Resumen";
  return `<div class="pest" style="grid-template-columns:repeat(${tabs.length},1fr)">${tabs.map((t) => `<button class="${t === sub ? "on" : ""}" onclick="ir('informes','${t}')">${t}</button>`).join("")}</div>` + { Reportes: infReportes, Resumen: infResumen, Gastos: infGastos, Dinero: infDinero, Carro: infCarro }[sub]() + (titular() && (sub === "Resumen" || (sub === "Reportes" && rep === "semana")) ? tarjetasPendientes(true) : "");
}
function infResumen() {
  if (!titular()) return tarjetaSemana() + tarjetaObligaciones() + `<button onclick="excel()">Descargar en Excel</button>`;
  const desde = mas(D.turno, -6), dias = Array.from({ length: 7 }, (_, i) => mas(desde, i));
  const ut = dias.map((f) => ingresosCarro(f, f) - costoCarro(f, f)), total = suma(ut, (x) => x);
  const antes = ingresosCarro(mas(desde, -7), mas(desde, -1)) - costoCarro(mas(desde, -7), mas(desde, -1));
  const ing = ingresosCarro(desde, D.turno), glp = suma(movs(desde, D.turno, (m) => esGasto(m) && /glp|gasolina/i.test(m.concepto)), (m) => m.salida), km = kmTrabajo(desde, D.turno);
  // solo el carro: servicios y cobros que entraron, menos gastos del carro y peajes. Nada de casa ni cuotas
  const flu = suma(movs(desde, "9999", (m) => ["servicio", "cobro", "peaje"].includes(m.tipo) || (esGasto(m) && categoria(m) === "carro")), (m) => suma((m.lineas || []).filter((l) => PROPIAS.includes(l.c)), (l) => l.m));
  const vals = dias.map((f) => suma(movs(f, f, (m) => m.tipo === "servicio"), (m) => m.ganancia)), max = Math.max(META, ...vals);
  const apps = Object.entries(APPS).map(([k, n], i) => [n, suma(movs(desde, D.turno, (m) => m.app === k || (m.tipo === "incentivo" && m.concepto === "Bono " + n)), (m) => m.ganancia), ["var(--a)", "var(--v)", "var(--o)"][i]]);
  const tApps = suma(apps, (a) => a[1]);
  const sv = movs(desde, D.turno, (m) => m.tipo === "servicio"), bruto = suma(sv, (m) => Number(m.ganancia) + Number(m.peaje?.monto || 0)), por = suma(sv, porCobrarDe);
  const meta = D.semana_casa ? Math.max(1, Number(D.semana_casa.meta) + Number(D.semana_casa.arrastre)) : 1000, sem = D.semana_casa ? Number(D.semana_casa.entregado) : entregas(lunes()), venc = obligaciones().find((f) => f.color === "r");
  return `${venc ? `<div class="card fila rojo" style="background:#2a1c2c"><div><b><span class="r">●</span> ${esc(venc.nombre)} vencida</b><div class="s">Vencido ${S(venc.vencido)}</div></div><button style="width:auto;padding:8px 18px;background:var(--r);border:0;color:#2a0b0b" onclick="ir('pagos')">Ver</button></div>` : ""}
  <div class="card" style="background:linear-gradient(#17524a,#14213f)"><div class="fila"><div><div style="color:#bfe9da">Utilidad del carro</div><div class="n34">${S(total)}</div>${antes > 0 ? `<span class="chip c-v">${total >= antes ? "↑" : "↓"} ${Math.abs(Math.round((total / antes - 1) * 100))}% vs semana anterior</span>` : `<span class="s">Últimos 7 turnos</span>`}</div><div style="width:120px">${linea(ut, 120, 60, "var(--v)")}</div></div>
    <div class="g3 centro" style="margin-top:12px"><div><b class="n15">${S(ing)}</b><div class="s">ingresos</div></div><div><b class="n15">${S(glp)}</b><div class="s">GLP</div></div><div><b class="n15">${km ? "S/ " + (ing / km).toFixed(2) : "—"}</b><div class="s">por km</div></div></div></div>
  <div class="card"><div class="fila"><b class="tit">Servicios vs meta diaria</b><span class="o x">meta S/ ${META}</span></div><div style="position:relative"><div style="position:absolute;left:0;right:0;bottom:${18 + (META / max) * 95}px;border-top:1px dashed var(--o)"></div><div class="barras" style="height:140px">${dias.map((f, i) => `<div>${vals[i] ? `<b>${N(vals[i])}</b><span class="col" style="height:${(vals[i] / max) * 95}px;background:var(--${vals[i] >= META ? "v" : "a"})"></span>` : "<span>libre</span>"}<span>${fecha(f, { weekday: "narrow" }).toUpperCase()}</span></div>`).join("")}</div></div></div>
  <div class="card fila"><div><b>Flujo del carro cobrado</b><div class="s">Cobrado menos costos del carro · 7 turnos</div></div><b class="n18 ${flu < 0 ? "r" : "a"}">${S(flu)}</b></div>
  <div class="card"><b class="tit">De dónde viene</b><div style="display:flex;gap:18px;align-items:center;margin-top:10px">${dona(apps.map((a) => [a[1], a[2]]), 94, 11, `<span class="n15">${N(tApps)}</span>`)}<div style="flex:1">${apps.map((a) => `<div class="fila" style="margin:5px 0"><span><span class="punto" style="background:${a[2]}"></span> ${a[0]}</span><b>${S(a[1])} <span class="s">${pct(a[1], tApps)}%</span></b></div>`).join("")}</div></div></div>
  <div class="g2"><div class="card centro"><b>Cobrado</b><div style="display:flex;justify-content:center;margin:8px 0">${dona([[bruto - por, "var(--v)", bruto || 1]], 80, 9, `<span class="n15">${pct(bruto - por, bruto)}%</span>`)}</div><div class="s">faltan ${S(por)}</div></div>
    <div class="card centro"><b>Joselyn</b><div style="display:flex;justify-content:center;margin:8px 0">${dona([[Math.min(sem, meta), "var(--m)", meta]], 80, 9, `<span class="n15">${pct(sem, meta)}%</span>`)}</div><div class="s">${S(sem)} de ${N(meta)}</div></div></div>
  <button onclick="excel()">Descargar en Excel</button>`;
}
const CATS = [["carro", "Carro", "var(--a)"], ["hogar", "Hogar", "var(--v)"], ["intereses", "Intereses", "var(--r)"], ["personal", "Personal", "var(--o)"]];
function infGastos() {
  const [a, m, dd] = D.hoy.split("-").map(Number);
  const iniPrev = iso(new Date(Date.UTC(a, m - 2, 1))), finPrev = iso(new Date(Date.UTC(a, m - 2, Math.min(dd, new Date(Date.UTC(a, m - 1, 0)).getUTCDate()))));
  const por = (desde, hasta, c) => suma(movs(desde, hasta, (x) => esGasto(x) && (categoria(x) === c || (c === "personal" && categoria(x) === "hormiga"))), (x) => x.salida);
  const act = CATS.map((c) => por(inicioMes(), "9999", c[0])), ant = CATS.map((c) => por(iniPrev, finPrev, c[0])), total = suma(act, (x) => x), tAnt = suma(ant, (x) => x), max = Math.max(1, ...act, ...ant);
  const horm = movs(inicioMes(), "9999", (x) => esGasto(x) && categoria(x) === "hormiga"), th = suma(horm, (x) => x.salida);
  const sem = [[1, 7], [8, 14], [15, 31]].map(([i, f]) => suma(horm.filter((x) => +x.turno.slice(8) >= i && +x.turno.slice(8) <= f), (x) => x.salida));
  const subs = obligaciones().filter((f) => f.grupo === "suscripcion"), amort = suma(movs(inicioMes(), "9999", (x) => esGasto(x) && categoria(x) === "deuda"), (x) => x.salida);
  const mes = (f) => fecha(f, { month: "short" });
  return `<div class="card"><div class="fila"><b class="tit">¿En qué se fue?</b>${tAnt > 0 ? `<span class="chip c-oro" style="background:var(--n)">${total >= tAnt ? "↑" : "↓"} ${Math.abs(Math.round((total / tAnt - 1) * 100))}% vs ${mes(iniPrev)}</span>` : ""}</div>
    <div style="display:flex;justify-content:center;margin:12px 0">${dona(CATS.map((c, i) => [act[i], c[2]]), 156, 20, `<span class="n18">${S(total)}</span><small>consumo</small>`)}</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr)">${CATS.map((c, i) => `<div><span class="punto" style="background:${c[2]}"></span> <span class="x">${c[1]}</span><div style="padding-left:14px"><b>${pct(act[i], total)}%</b></div></div>`).join("")}</div></div>
  <div class="card"><b class="tit">Gastos hormiga</b><div class="fila" style="align-items:flex-end"><div><div class="n28 n">${S(th)}</div><div class="s">${horm.length} ${horm.length === 1 ? "compra" : "compras"}<br>≈ ${S(Math.round((th / dd) * 365))} al año</div><div class="a x" style="margin-top:10px" onclick="filtro='Gastos';periodo='Todo';ir('movimientos')"><b>Ver compras ›</b></div></div>
    <div class="barras" style="width:180px;height:110px">${["1–7", "8–14", "15+"].map((l, i) => `<div><b>${N(sem[i])}</b><span class="col" style="width:30px;height:${(sem[i] / Math.max(1, ...sem)) * 65 + 3}px;background:var(--n)"></span><span>${l}</span></div>`).join("")}</div></div></div>
  <div class="card"><div class="fila"><b class="tit">${mes(D.hoy)} vs ${mes(iniPrev)} · del 1 al ${dd}</b><span class="s"><span class="punto" style="background:var(--a)"></span> actual <span class="punto" style="background:#47557c"></span> anterior</span></div>
    <div class="barras" style="height:150px">${CATS.map((c, i) => `<div><b>${N(act[i])}</b><span style="display:flex;gap:3px;align-items:flex-end"><span class="col" style="height:${(act[i] / max) * 90 + 3}px;background:var(--a)"></span><span class="col" style="height:${(ant[i] / max) * 90 + 3}px;background:#47557c"></span></span><span>${c[1]}</span><span class="${act[i] > ant[i] ? "r" : "v"}">${ant[i] > 0 ? (act[i] >= ant[i] ? "↑ " : "↓ ") + Math.abs(Math.round((act[i] / ant[i] - 1) * 100)) + "%" : "—"}</span></div>`).join("")}</div></div>
  <div class="card"><div class="fila"><b class="tit">Próximos cobros</b><span class="s">${S(suma(subs, (f) => f.monto))} al mes</span></div>${subs.length ? `<div class="g3" style="margin-top:10px">${subs.map((f, i) => `<div class="tarj" style="background:#1d2947"><span class="ico" style="background:var(--${["r", "v", "a"][i % 3]});color:#111;width:26px;height:26px">${esc(f.nombre[0])}</span><div style="margin-top:6px"><b>${esc(f.nombre)}</b></div><div class="s">${f.vence ? corta(f.vence) : ""}</div><div class="der"><b>${S(f.monto)}</b></div></div>`).join("")}</div>` : vacio("Aún no hay suscripciones.")}
    ${titular() ? `<button style="margin-top:10px" onclick="abrir('obligacion',{grupo:'suscripcion'})">+ Suscripción</button>` : ""}</div>
  <div class="card fila"><span class="s">Capital y cuotas pagadas este mes (aparte)</span><b class="n15 m">${S(amort)}</b></div>`;
}
function infDinero() {
  const pers = disponible(), fondo = delHogar(), aho = saldo("ahorro_comun"), total = pers + fondo + aho;
  const colores = { bbva: "#1d4e9e", yape: "#6b2d8f", interbank: "#14714c", efectivo: "#47546f", bcp: "#9a4a12" };
  const propio = flujo === "Personal" ? PROPIAS : [...PROPIAS, ...HOGAR, "ahorro_comun"];
  const efecto = (f) => suma(movs(inicioMes(), "9999", f), (m) => suma((m.lineas || []).filter((l) => propio.includes(l.c)), (l) => l.m));
  const hoy = suma(propio, saldo), pag = efecto((m) => ["gasto", "peaje"].includes(m.tipo)), tra = efecto((m) => m.tipo === "transferencia"), entro = efecto((m) => !["gasto", "peaje", "transferencia", "saldo_inicial"].includes(m.tipo));
  const ini = hoy - pag - tra - entro;
  let acum = ini;
  const pasos = [["Inicio", ini, "var(--a)", 0, ini], ...[["Entró", entro, "var(--v)"], ["Pagos", pag, "var(--r)"], ["Traspasos y depósitos", tra, "var(--m)"]].map(([n, v, c]) => { const a = acum; acum += v; return [n, v, c, Math.min(a, acum), Math.max(a, acum)]; }), ["Hoy", hoy, "var(--a)", 0, hoy]];
  const max = Math.max(1, ...pasos.map((p) => p[4]));
  const meta = Number(D.config.meta_ahorro || 0), ms = Number(D.config.meta_semanal || 1000);
  const anillo = (n, v, m, c) => `<div class="centro"><div style="display:flex;justify-content:center">${dona([[Math.min(v, m), c, m || 1]], 72, 9, `<span class="n15">${m ? pct(v, m) + "%" : "—"}</span>`)}</div><b>${n}</b><div class="s">${S(v)}${m ? " / " + N(m) : ""}</div></div>`;
  return `<div class="card alto oro"><div class="s">Total administrado</div><div class="n34">${S(total)}</div><div class="via" style="gap:3px">${[[pers, "var(--v)"], [fondo, "var(--m)"], [aho, "var(--o)"]].map(([v, c]) => `<i style="width:${pct(v, total)}%;background:${c}"></i>`).join("")}</div>
    <div class="g3" style="margin-top:8px">${[["Personal", pers, "v"], ["Fondo Joselyn", fondo, "m"], ["Ahorro", aho, "o"]].map(([n, v, c]) => `<div><span class="punto" style="background:var(--${c})"></span> <span class="x">${n}</span><div class="n15 ${c}">${S(v)}</div></div>`).join("")}</div></div>
  <b class="tit" style="margin:0 4px 8px">Tu disponible personal · ${S(pers)}</b>
  <div class="g2">${PROPIAS.map((c) => `<div class="tarj" style="background:${colores[c]}"><div class="fila"><b>${D.cuentas.find((x) => x.codigo === c).nombre}</b>${ico("bille", 18)}</div><div class="n28">${S(saldo(c))}</div>${c === "bbva" ? `<div class="x">incluye caja chica ${S(D.caja)}</div>` : ""}</div>`).join("")}</div>
  <div class="card"><div class="fila"><b class="tit">Mis metas</b><b class="a x" onclick="abrir('metas')">+ Meta</b></div><div class="g3" style="margin-top:10px">${anillo("Ahorro", aho, meta, "var(--o)")}${anillo("Joselyn", entregas(lunes()), ms, "var(--m)")}${anillo("Turno", D.meta, 200, "var(--v)")}</div></div>
  <div class="card"><div class="fila"><b class="tit">Flujo del mes</b><span class="filtros" style="margin:0">${["Personal", "Consolidado"].map((f) => `<button class="${f === flujo ? "on" : ""}" style="${f === flujo ? "background:var(--v);border-color:var(--v)" : ""}" onclick="flujo='${f}';pintar()">${f}</button>`).join("")}</span></div>
    <div style="display:flex;gap:10px;margin-top:14px">${pasos.map(([n, v, c, a, b]) => `<div class="centro" style="flex:1"><div style="height:140px;position:relative"><b class="x" style="position:absolute;left:0;right:0;bottom:${(Math.max(0, b) / max) * 118 + 3}px">${n !== "Inicio" && n !== "Hoy" && v > 0 ? "+" : ""}${N(v)}</b><span style="position:absolute;left:8%;right:8%;bottom:${(Math.max(0, a) / max) * 118}px;height:${(Math.max(0, b - Math.max(0, a)) / max) * 118 + 2}px;background:${c};border-radius:6px"></span></div><div class="s x" style="margin-top:6px">${n}</div></div>`).join("")}</div></div>`;
}
function infCarro() {
  if (!titular()) return carroPareja();
  const ini = inicioMes(), ing = ingresosCarro(ini, "9999"), cos = costoCarro(ini, "9999"), kt = kmTrabajo(ini, "9999"), kp = kmPersonal(ini, "9999"), km = kt + kp;
  const glp = suma(movs(ini, "9999", (m) => esGasto(m) && /glp|gasolina/i.test(m.concepto)), (m) => m.salida);
  const [a, m] = D.hoy.split("-").map(Number);
  const meses = [3, 2, 1, 0].map((i) => { const d = iso(new Date(Date.UTC(a, m - 1 - i, 1))), h = iso(new Date(Date.UTC(a, m - i, 0))); const k = kmTrabajo(d, h) + kmPersonal(d, h); return [fecha(d, { month: "short" }), k ? costoCarro(d, h) / k : null]; });
  const conDato = meses.filter((x) => x[1] !== null);
  const cuota = obligaciones().find((f) => f.grupo === "carro");
  const kmAct = kmActual();
  const au = Number(D.config.aceite_ultimo || 0), ap = Number(D.config.aceite_proximo || 0);
  const vence = (k) => (D.config[k] ? Math.round((dia(D.config[k]) - dia(D.hoy)) / 864e5) : null);
  const fila = (n, v, t, c, max) => `<div style="display:flex;align-items:center;gap:10px;margin-top:10px"><span class="s" style="width:56px">${n}</span><div style="flex:1">${via(pct(v, max), c)}</div><b style="color:${c};width:58px" class="der">${km ? "S/ " + (v / km).toFixed(2) : "—"}</b><span class="s x der" style="width:56px">${S(t)}</span></div>`;
  const porVencer = [["SOAT", "soat"], ["Revisión técnica", "revision"]].filter(([, k]) => vence(k) !== null && vence(k) < 15).map(([n, k]) => `<div class="card fila rojo" ${titular() ? `onclick="abrir('carro')"` : ""}><b class="r">● ${n}</b><b class="r">${vence(k) < 0 ? "Vencido" : "vence en " + vence(k) + " días"}</b></div>`).join("");
  return porVencer + tarjetaRentabilidad() + tarjetaKmDia() + `${titular() ? `<div class="card fila" style="background:linear-gradient(#1c3260,#14213f);justify-content:flex-start;gap:14px">${dona([[Math.min(D.meta, META), "var(--v)", META]], 46, 6, `<span class="x">${pct(D.meta, META)}%</span>`)}<div><b>Meta del turno ${fecha(D.turno)}</b><div class="s">${S(D.meta)} de S/ ${META}${D.meta < META ? " · faltan " + S(META - D.meta) : ""}</div></div></div>
  <div class="card"><div class="fila"><b class="tit">Rendimiento por km</b><span class="s">${N(km)} km este mes</span></div>${fila("Ingresos", ing, ing, "var(--a)", ing)}${fila("Costos", cos, cos, "var(--r)", ing)}${fila("Utilidad", ing - cos, ing - cos, "var(--v)", ing)}</div>` : ""}
  <div class="card"><div class="fila"><b class="tit">Costo por km</b><b class="n18 v">${conDato.length ? "S/ " + conDato.at(-1)[1].toFixed(2) : "—"}</b></div>${conDato.length > 1 ? linea(conDato.map((x) => x[1]), 320, 90, "var(--v)", true) + `<div class="fila s">${conDato.map((x) => `<span>${x[0]}</span>`).join("")}</div>` : vacio("El gráfico aparece con dos meses de kilometraje.")}</div>
  <div class="card"><div class="fila"><div><b>Por km de trabajo</b><div class="s">${S(cos)} ÷ ${N(kt)} km</div></div><b class="n18 v">${kt ? "S/ " + (cos / kt).toFixed(2) : "—"}</b></div>${cuota && titular() ? `<div class="fila" style="border-top:1px solid var(--b);margin-top:10px;padding-top:10px"><div><b>Cuota del carro (deuda, aparte)</b><div class="x r">${cuota.falta > 0 ? "Pendiente este mes" : "Pagada este mes"}</div></div><b class="n15 m">${S(cuota.monto)}</b></div>` : ""}</div>
  <div class="g2"><div class="card centro"><b>Kilómetros</b><div style="display:flex;justify-content:center;margin:10px 0">${dona([[kt, "var(--v)"], [kp, "var(--o)"]], 80, 9, `<span class="n15">${N(km)}</span><small>km</small>`)}</div><div class="x v">● trabajo ${N(kt)}</div><div class="x o">● personal ${N(kp)}</div></div>
    <div class="card centro"><b>Costo del mes</b><div style="display:flex;justify-content:center;margin:10px 0">${dona([[glp, "var(--a)"], [cos - glp, "var(--n)"]], 80, 9, `<span class="x">${S(cos)}</span>`)}</div>${titular() ? `<div class="x a">● GLP ${N(glp)}</div><div class="x n">● otros ${N(cos - glp)}</div>` : ""}</div></div>
  <div class="card" ${titular() ? `onclick="abrir('carro')"` : ""}><div class="fila"><b class="tit">Cambio de aceite</b><b class="n">${ap && kmAct ? "faltan " + N(Math.max(0, ap - kmAct)) + " km" : "Sin registrar"}</b></div>${via(ap > au ? pct(kmAct - au, ap - au) : 0, "var(--n)")}<div class="fila s"><span>${au ? N(au) : ""}</span><span>${ap ? N(ap) + " km" : ""}</span></div></div>
  <div class="g2">${[["SOAT", "soat"], ["Revisión técnica", "revision"]].map(([n, k]) => { const d = vence(k); return `<div class="card" style="margin:0" ${titular() ? `onclick="abrir('carro')"` : ""}><div class="s">${n}</div><b class="n15 ${d !== null && d < 15 ? "r" : "v"}">${d === null ? "Sin registrar" : d < 0 ? "Vencido" : "en " + d + " días"}</b></div>`; }).join("")}</div>`;
}

// ---------- marco ----------
function pintar() {
  const tabs = { inicio: ["home", "Inicio", inicio], movimientos: ["swap", "Movimientos", movimientos], pagos: ["cal", "Pagos", pagos], informes: ["chart", "Informes", informes], ...(titular() ? { salud: ["pulso", "Salud", salud] } : {}) };
  const cab = { inicio: `<div><h1>Bustillos Family Finance</h1><p>Panel financiero · ${fecha(D.hoy, { weekday: "short", day: "numeric", month: "short" })}</p></div><span onclick="abrir('avisos')" style="position:relative">${ico("campana", 24)}${proximas().length || D.pendientes.length ? '<span class="punto" style="background:var(--r);position:absolute;top:0;right:0"></span>' : ""}</span>`,
    movimientos: `<h1>Movimientos</h1><span onclick="periodo={'Turno actual':'Semana',Semana:'Todo',Todo:'Turno actual'}[periodo];pintar()">${periodo} ▾</span>`,
    pagos: `<h1>Pagos</h1><span>${fecha(D.hoy, { month: "short", year: "numeric" })}</span>`,
    informes: `<h1>Informes</h1><span>${sub === "Reportes" ? "" : sub === "Resumen" ? "últimos 7 turnos" : "1 – " + corta(D.hoy)}</span>` };
  if (titular()) cab.salud = `<h1>Salud</h1><span>${fecha(D.hoy, { month: "short", year: "numeric" })}</span>`;
  const conBarra = tab === "inicio" || tab === "movimientos";
  document.body.classList.toggle("con-acc", conBarra);
  $("#vista").innerHTML = `<header>${cab[tab]}</header>` + tabs[tab][2]();
  $("#acciones").innerHTML = !conBarra ? "" : (titular() ? [["servicio", "+ Servicio"], ["gasto", "− Gasto"], ["cobro", "✓ Cobro"]] : [["gasto", "− Gasto"], ["ingreso", "Ingreso"], ["transferencia", "Transferir"]])
    .map(([k, t], i) => `<button class="${i ? "" : "p"}" onclick="abrir('${k}')">${t}</button>`).join("");
  $("#nav").innerHTML = Object.entries(tabs).map(([k, v]) => `<button class="${k === tab ? "on" : ""}" onclick="ir('${k}')">${ico(v[0])}${v[1]}</button>`).join("");
}
