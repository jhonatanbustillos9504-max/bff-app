// ---------- REPORTES (solo titular) ----------
let rep = "semana", diasSem = 6, fijosAparte = false;
const jueves = (f) => mas(f, -((dia(f).getUTCDay() + 3) % 7));
const carroDia = () => suma(CARRO_DIA, (x) => x[1]);
const esEntrega = (m) => m.tipo === "transferencia" && (m.lineas || []).some((l) => HOGAR.includes(l.c) && Number(l.m) > 0) && !(m.lineas || []).some((l) => HOGAR.includes(l.c) && Number(l.m) < 0);
// solo lo que salió de TUS cuentas: lo que Joselyn gasta del fondo ya está contado en la entrega
const deMiPlata = (m) => -suma((m.lineas || []).filter((l) => PROPIAS.includes(l.c) && Number(l.m) < 0), (l) => l.m);
// Una sola cuenta para semana y mes, así los dos reportes no pueden contradecirse.
// Ingresos y gastos van por turno; las entregas a la casa, por la fecha en que se hicieron.
function resumenDe(desde, hasta) {
  const sv = movs(desde, hasta, (m) => ["servicio", "incentivo"].includes(m.tipo));
  const g = { carro: 0, deudas: 0, otros: 0 };
  movs(desde, hasta, esGasto).forEach((m) => { const c = categoria(m); g[c === "carro" ? "carro" : c === "deuda" ? "deudas" : "otros"] += deMiPlata(m); });
  const casa = suma(D.movimientos.filter((m) => esEntrega(m) && diaLima(m.creado) >= desde && diaLima(m.creado) <= hasta), (m) => m.salida);
  const ing = suma(sv, (m) => m.ganancia);
  return { ing, ...g, casa, dias: new Set(sv.filter((m) => m.tipo === "servicio").map((m) => m.turno)).size, n: sv.filter((m) => m.tipo === "servicio").length, queda: ing - g.carro - g.deudas - g.otros - casa };
}
const lineaR = (n, v, c = "") => filaM(n, (v < 0 ? "− " : "") + S(Math.abs(v)), c);
// lo generado incluye lo que todavía no cobras: se dice junto al resultado para no confundirlo con plata en mano
const sinCobrar = (desde, hasta) => suma(D.pendientes.filter((p) => { const m = D.movimientos.find((x) => x.id === p.id); return m && m.turno >= desde && m.turno <= hasta; }), (p) => p.debe);
const notaCobro = (desde, hasta) => { const x = sinCobrar(desde, hasta); return x > 0 ? `<div class="s n" style="margin-top:6px">Incluye ${S(x)} que aún no te pagan.</div>` : ""; };
const restaR = (n, v) => filaM(n, v ? "− " + S(v) : S(0), "s");
const totalR = (n, v) => `<div class="fila" style="border-top:1px solid var(--b);margin-top:10px;padding-top:10px"><b>${n}</b><b class="n18 ${v < 0 ? "r" : "v"}">${S(v)}</b></div>`;
const cuadroR = (r) => lineaR("Generado en servicios", r.ing) + restaR("Carro", r.carro) + restaR("Entregado a la casa", r.casa) + restaR("Deudas pagadas por ti", r.deudas) + restaR("Otros gastos tuyos", r.otros);

function repSemana() {
  const actual = jueves(D.turno);
  const una = (ini) => {
    const fin = mas(ini, 6), r = resumenDe(ini, fin), meta = META * diasSem, enCurso = ini === actual;
    const w = D.semana_casa?.inicio === ini ? D.semana_casa : null;
    const casaMeta = w ? Math.max(0, Number(w.meta) + Number(w.arrastre)) : Number(D.config.meta_semanal || 1000);
    return `<div class="card ${enCurso ? "oro" : ""}"><div class="fila"><b class="tit">${corta(ini)} – ${corta(fin)}</b><span class="s">${enCurso ? "en curso" : "cerrada"}</span></div>
      <div class="fila" style="margin-top:10px"><span>Meta ${S(meta)} (${diasSem} días)</span><b class="${r.ing >= meta ? "v" : "n"}">${r.ing >= meta ? "Cumplida ✓" : "faltan " + S(meta - r.ing)}</b></div>${via(Math.min(100, pct(r.ing, meta)))}
      <div class="s">${r.dias} ${r.dias === 1 ? "día trabajado" : "días trabajados"} · ${r.n} ${r.n === 1 ? "servicio" : "servicios"}</div>
      ${cuadroR(r)}${totalR("Te queda", r.queda)}${notaCobro(ini, fin)}
      ${w ? `<div class="s" style="margin-top:8px">Casa: ${S(w.entregado)} de ${S(casaMeta)}${Number(w.falta) > 0 ? " · faltan " + S(w.falta) : " ✓"}${Number(w.arrastre) > 0 ? " (incluye " + S(w.arrastre) + " atrasado)" : ""}</div>` : ""}</div>`;
  };
  const antes = [1, 2, 3].map((i) => mas(actual, -7 * i)).filter((ini) => movs(ini, mas(ini, 6)).length);
  return [actual, ...antes].map(una).join("");
}

function proyeccion() {
  const hoy = D.turno, desde = D.config.casa_desde || "2026-12-31", arranque = hoy > desde ? hoy : desde;
  const porCobrar = suma(D.pendientes, (p) => p.debe) + Math.max(0, saldo("uber"));
  const fijos = D.fijos.filter((f) => f.frecuencia === "mensual" && f.dia && Number(f.monto) > 0);
  let queda = disponible();
  return { porCobrar, inicial: queda, semanas: [0, 1, 2, 3, 4].map((i) => {
    const ini = mas(jueves(arranque), 7 * i), fin = mas(ini, 6), enCurso = i === 0 && hoy >= ini && hoy > desde;
    let dias = diasSem, hecho = 0, casa = Number(D.config.meta_semanal || 1000);
    if (enCurso) {
      const r = resumenDe(ini, fin);
      const trabajadoHoy = movs(hoy, hoy, (m) => m.tipo === "servicio").length > 0;
      dias = Math.max(0, Math.min(diasSem - r.dias, Math.round((dia(fin) - dia(hoy)) / 864e5) + (trabajadoHoy ? 0 : 1)));
      hecho = r.ing; casa = D.semana_casa?.inicio === ini ? Number(D.semana_casa.falta) : Math.max(0, casa - r.casa);
    }
    // en la semana en curso, lo ya generado no se vuelve a sumar: ya está en tus cuentas o por cobrar
    const entra = enCurso ? Math.max(0, Math.min(META * dias, META * diasSem - hecho)) : META * dias;
    const cobros = i === 0 ? porCobrar : 0, carro = carroDia() * dias;
    let pagos = 0;
    if (fijosAparte) for (let k = 0; k < 7; k++) { const d = mas(ini, k); if (d < hoy) continue; const [a, m, dd] = d.split("-").map(Number), largo = new Date(Date.UTC(a, m, 0)).getUTCDate(); pagos += suma(fijos.filter((f) => Math.min(f.dia, largo) === dd), (f) => f.monto); }
    queda += entra + cobros - carro - casa - pagos;
    return { ini, fin, dias, entra, cobros, carro, casa, pagos, queda };
  }) };
}
function repFlujo() {
  const p = proyeccion(), mala = p.semanas.find((s) => s.queda < 0);
  const chips = `<div class="filtros">${[6, 5].map((d) => `<button class="${d === diasSem ? "on" : ""}" onclick="diasSem=${d};pintar()">${d} días</button>`).join("")}<button class="${fijosAparte ? "on" : ""}" onclick="fijosAparte=!fijosAparte;pintar()">Sumar pagos fijos</button></div>`;
  return chips + `<div class="card ${mala ? "rojo" : "oro"}"><div class="s">Próximas 5 semanas</div><div class="n28 ${mala ? "r" : "v"}">${mala ? "No alcanza desde el " + corta(mala.ini) : "Alcanza ✓"}</div>
    <div style="margin-top:8px">${linea(p.semanas.map((s) => s.queda), 320, 80, mala ? "var(--r)" : "var(--v)")}</div>${lineaR("Partes con (disponible hoy)", p.inicial)}
    <div class="s x" style="margin-top:6px">Supone S/ ${META} por día, ${S(carroDia())} de carro por día y que cobras todo. ${fijosAparte ? "Sumando tus pagos fijos aparte." : "La cuota y el préstamo van dentro de lo de la casa."}</div></div>` +
    p.semanas.map((s) => `<div class="card"><div class="fila"><b>${corta(s.ini)} – ${corta(s.fin)}</b><b class="n18 ${s.queda < 0 ? "r" : "v"}">${S(s.queda)}</b></div>
      ${filaM(`Entra (${s.dias} días)`, S(s.entra))}${s.cobros ? filaM("Cobros pendientes", S(s.cobros)) : ""}${restaR("Carro", s.carro)}${restaR("Casa", s.casa)}${s.pagos ? restaR("Pagos fijos", s.pagos) : ""}</div>`).join("");
}

function repMes() {
  const ini = inicioMes(), finAnt = mas(ini, -1), iniAnt = finAnt.slice(0, 8) + "01";
  const r = resumenDe(ini, "9999"), a = resumenDe(iniAnt, finAnt), hayAnt = a.ing || a.casa || a.carro;
  return `<div class="card alto ${r.queda < 0 ? "rojo" : "oro"}"><div class="s">Resultado de ${fecha(D.hoy, { month: "long" })}</div><div class="n34 ${r.queda < 0 ? "r" : "v"}">${S(r.queda)}</div><div class="s">${r.queda < 0 ? "Salió más de lo que generaste" : "Te quedó después de todo"}</div>
    ${cuadroR(r)}${totalR("Resultado", r.queda)}${notaCobro(ini, "9999")}</div>
  <div class="card"><b class="tit">Contra ${fecha(iniAnt, { month: "long" })}</b>${hayAnt ? [["Generado", r.ing, a.ing], ["Carro", r.carro, a.carro], ["Casa", r.casa, a.casa], ["Resultado", r.queda, a.queda]].map(([n, x, y]) => filaM(n, `${S(y)} → ${S(x)}`)).join("") : vacio("Aparece cuando tengas dos meses anotados.")}</div>`;
}

function repCobrar() {
  const lista = D.pendientes.filter((p) => Number(p.debe) > 0).map((p) => { const m = D.movimientos.find((x) => x.id === p.id), f = m?.turno || D.turno; return { id: p.id, debe: Number(p.debe), f, d: Math.max(0, Math.round((dia(D.hoy) - dia(f)) / 864e5)), n: m?.concepto || APPS[m?.app] || "Servicio" }; }).sort((a, b) => b.d - a.d);
  const uber = Math.max(0, saldo("uber")), total = suma(lista, (x) => x.debe);
  const tramos = [["0 a 7 días", 0, 7, "v"], ["8 a 15 días", 8, 15, "n"], ["Más de 15", 16, 1e9, "r"]];
  return `<div class="card alto oro"><div class="s">Te deben</div><div class="n34 n">${S(total)}</div><div class="g3" style="margin-top:10px">${tramos.map(([n, a, b, c]) => `<div><div class="s">${n}</div><b class="n15 ${c}">${S(suma(lista.filter((x) => x.d >= a && x.d <= b), (x) => x.debe))}</b></div>`).join("")}</div>
    ${uber ? filaM("Además, en Uber por depositar", S(uber), "s") : ""}</div>` +
    (lista.length ? `<div class="card">${lista.map((x) => `<div class="fila" style="margin-top:9px" onclick="abrir('detalle',{id:${x.id}})"><span><b>${esc(x.n)}</b><div class="s">${fecha(x.f)} · hace ${x.d} ${x.d === 1 ? "día" : "días"}</div></span><b class="${x.d > 15 ? "r" : "n"}">${S(x.debe)}</b></div>`).join("")}<button style="margin-top:12px" onclick="abrir('cobro')">✓ Anotar cobro</button></div>` : `<div class="card">${vacio("Nadie te debe. Los servicios por cobrar aparecerán aquí.")}</div>`);
}

function repRinde() {
  const sv = movs(mas(D.turno, -55), "9999", (m) => m.tipo === "servicio");
  const fechas = [...new Set(sv.map((m) => m.turno))];
  const dias = [4, 5, 6, 0, 1, 2, 3].map((n) => { const fs = fechas.filter((f) => dia(f).getUTCDay() === n); return { n: ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][n], k: fs.length, prom: fs.length ? suma(sv.filter((m) => fs.includes(m.turno)), (m) => m.ganancia) / fs.length : 0 }; });
  const con = dias.filter((d) => d.k), max = Math.max(1, ...dias.map((d) => d.prom));
  const bajo = [...con].sort((a, b) => a.prom - b.prom)[0], alto = [...con].sort((a, b) => b.prom - a.prom)[0];
  const listo = fechas.length >= 10 && con.length >= 5;
  return `<div class="card alto oro"><div class="s">Tus días (últimas 8 semanas)</div><div class="n28">${listo ? "Rinde más: " + alto.n : "Juntando datos"}</div><div class="s">${listo ? "El más flojo: " + bajo.n + " · buen día para descansar" : `Llevas ${fechas.length} de 10 días necesarios para recomendar`}</div>
    ${dias.map((d) => `<div style="display:flex;gap:8px;align-items:center;margin-top:9px"><span class="s" style="width:70px">${d.n}</span><div style="flex:1">${via(pct(d.prom, max), d.prom >= META ? "var(--v)" : "var(--a)")}</div><b style="width:80px" class="der">${d.k ? S(Math.round(d.prom)) : "—"}</b></div>`).join("")}</div>
  <div class="card"><b class="tit">Tus apps</b>${Object.entries(APPS).map(([k, n]) => { const l = sv.filter((m) => m.app === k), t = suma(l, (m) => m.ganancia); return `<div class="fila" style="margin-top:10px"><span><b>${n}</b><div class="s">${l.length} ${l.length === 1 ? "servicio" : "servicios"}${l.length ? " · " + S(Math.round((t / l.length) * 100) / 100) + " cada uno" : ""}</div></span><b>${S(t)}</b></div>`; }).join("")}</div>`;
}

function repDeudas() {
  const l = obligaciones().filter((f) => ["carro", "prestamo", "colegio"].includes(f.grupo));
  if (!l.length) return `<div class="card"><b class="tit">Avance de deudas</b>${vacio("Aún no anotaste el carro, el préstamo ni el colegio.")}<button onclick="abrir('obligacion')">+ Agregar una deuda</button></div>`;
  const total = suma(l, (f) => f.deuda_total || 0), sin = l.filter((f) => f.deuda_total === null || f.deuda_total === undefined).map((f) => f.nombre);
  return `<div class="card alto oro"><div class="s">Deuda conocida</div><div class="n34 m">${S(total)}</div>${sin.length ? `<div class="s x">Sin incluir: ${esc(sin.join(", "))}</div>` : ""}</div>` + l.map((f) => {
    const tot = Number(f.cuotas_total || 0), pag = Number(f.cuotas_pagadas || 0), faltan = Math.max(0, tot - pag);
    const [a, m] = D.hoy.split("-").map(Number), fin = iso(new Date(Date.UTC(a, m - 1 + Math.max(0, faltan - 1), 1)));
    return `<div class="card"><div class="fila"><b class="tit">${esc(f.nombre)}</b><b class="n18">${S(f.monto)}</b></div>${tot ? `${via(pct(pag, tot))}<div class="fila s"><span>${pag} de ${tot} cuotas</span><span>${faltan ? "termina aprox. " + fecha(fin, { month: "short", year: "numeric" }) : "Pagada ✓"}</span></div>` : `<div class="s" style="margin-top:6px">Sin cuotas fijadas</div>`}
      <div class="s" style="text-align:right;margin-top:8px" onclick="abrir('obligacion',{id:${f.id}})">Editar ›</div></div>`;
  }).join("");
}

function infReportes() {
  const l = [["semana", "Semana", repSemana], ["flujo", "Flujo", repFlujo], ["mes", "Mes", repMes], ["cobrar", "Por cobrar", repCobrar], ["rinde", "Días y apps", repRinde], ["deudas", "Deudas", repDeudas]];
  return `<div class="g3" style="margin-bottom:10px">${l.map(([k, n]) => `<button class="${k === rep ? "p" : ""}" onclick="rep='${k}';pintar()">${n}</button>`).join("")}</div>` + l.find((x) => x[0] === rep)[2]();
}

// ---------- rentabilidad del carro ----------
const DIAS_ANIO = 312; // 6 días por semana
// si falta un dato se usa un estimado y la pantalla lo dice
function datosCarro() {
  const c = D.config, num = (k, def) => (Number(c[k]) > 0 ? Number(c[k]) : def);
  const conKm = D.turnos.filter((t) => t.km_fin != null && t.km_fin > t.km_inicio).slice(-30);
  const kmDia = conKm.length >= 5 ? Math.round(suma(conKm, (t) => t.km_fin - t.km_inicio) / conKm.length) : num("carro_km_dia", 140);
  const compra = num("carro_compra", 60000), valor = num("carro_valor", 45000), soat = num("carro_soat", 150);
  // inscrito en abril de 2024: paga impuesto vehicular (1 % de la compra) en 2025, 2026 y 2027
  const impuesto = Number(D.hoy.slice(0, 4)) <= 2027 ? Math.round(compra) / 100 : 0;
  const anios = Math.max(1, (dia(D.hoy) - dia("2024-04-26")) / 864e5 / 365);
  const depre = Math.max(0, compra - valor) / anios;
  return { kmDia, medido: conKm.length >= 5, compra, valor, soat, impuesto, depre, estimado: !(Number(c.carro_compra) > 0 && Number(c.carro_valor) > 0) };
}
// costo de un día según cuántos km se hagan: el combustible sube con los km, lo demás no
function costoDia(km, d = datosCarro()) {
  const combustible = ((CARRO_DIA[0][1] + CARRO_DIA[2][1]) * km) / d.kmDia;
  const efectivo = combustible + CARRO_DIA[1][1] + CARRO_DIA[3][1];
  const fijos = (d.soat + d.impuesto) / DIAS_ANIO, depre = d.depre / DIAS_ANIO;
  return { combustible, efectivo, fijos, depre, total: efectivo + fijos + depre };
}
function tarjetaRentabilidad() {
  const d = datosCarro(), c = costoDia(d.kmDia, d), real = META - c.total, x = (v) => "S/ " + (v / d.kmDia).toFixed(2), c2 = (v) => Math.round(v * 100) / 100;
  const fila = (n, v, cl = "", signo = "") => `<div style="display:flex;gap:8px;margin-top:7px"><span class="${cl}" style="flex:1">${n}</span><span class="${cl} der" style="width:80px">${signo}${S(c2(v))}</span><span class="s der" style="width:58px">${x(v)}</span></div>`;
  const total = (n, v) => `<div style="display:flex;gap:8px;border-top:1px solid var(--b);margin-top:9px;padding-top:9px"><b style="flex:1">${n}</b><b class="${v < 0 ? "r" : "v"} der" style="width:80px">${S(c2(v))}</b><b class="der" style="width:58px">${x(v)}</b></div>`;
  return `<div class="card alto oro"><div class="s">Ganancia real por día cumpliendo la meta</div><div class="n34 ${real < 0 ? "r" : "v"}">${S(Math.round(real))}</div>
    <div class="s">${pct(real, META)}% de lo que generas · ${d.kmDia} km al día${d.medido ? " (medido)" : " (estimado)"}</div>
    ${fila("Ingresos", META)}${fila("Combustible", c.combustible, "s", "− ")}${fila("Lavado y mantenimiento", c.efectivo - c.combustible, "s", "− ")}
    ${total("En tu bolsillo", META - c.efectivo)}${fila("SOAT e impuesto vehicular", c.fijos, "s", "− ")}${fila("Depreciación", c.depre, "s", "− ")}${total("Ganancia real", real)}</div>
  <div class="card"><b class="tit">Según los km del día</b><div class="s">Con S/ ${META} generados</div>${[80, d.kmDia, 200].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map((km) => { const k = costoDia(km, d), g = META - k.total; return `<div class="fila" style="margin-top:10px"><span><b>${km} km</b><div class="s">cuesta S/ ${(k.total / km).toFixed(2)} por km</div></span><b class="${g < 0 ? "r" : "v"}">${S(Math.round(g))}</b></div>`; }).join("")}
    <div class="s" style="margin-top:10px">Una carrera que pague menos de <b>${x(c.total)} por km</b> (contando el retorno vacío) no cubre el carro.</div></div>
  <div class="card"><div class="fila"><b class="tit">Valor del carro</b><b class="a x" onclick="abrir('carro2')">Editar</b></div>${filaM("Compra", S(d.compra))}${filaM("Vale hoy", S(d.valor))}${filaM("Pierde por año", S(Math.round(d.depre)), "s")}${filaM("Impuesto vehicular al año", S(d.impuesto), "s")}${filaM("SOAT al año", S(d.soat), "s")}
    ${d.estimado ? `<div class="s n" style="margin-top:8px">Compra y valor de hoy son estimados. Toca «Editar» y pon los tuyos.</div>` : ""}
    <div class="s x" style="margin-top:6px">El impuesto vehicular termina en 2027. La cuota del préstamo es deuda y no se cuenta aquí.</div></div>`;
}
// lo único del carro que ve la pareja
function carroPareja() {
  const km = kmActual(), au = Number(D.config.aceite_ultimo || 0), ap = Number(D.config.aceite_proximo || 0);
  return `<div class="card alto"><div class="s">Kilometraje actual</div><div class="n34">${km ? N(km) + " km" : "Sin registrar"}</div></div>
  <div class="card"><div class="fila"><b class="tit">Cambio de aceite</b><b class="n">${ap && km ? "faltan " + N(Math.max(0, ap - km)) + " km" : "Sin registrar"}</b></div>${via(ap > au ? pct(km - au, ap - au) : 0, "var(--n)")}<div class="fila s"><span>${au ? N(au) : ""}</span><span>${ap ? N(ap) + " km" : ""}</span></div></div>`;
}
const kmActual = () => Math.max(Number(D.config.carro_km || 0), ...D.turnos.map((t) => Number(t.km_fin ?? t.km_inicio ?? 0)));
// los km por día cambian mucho: se estudian con lo anotado en cada turno, sin fijar un número
function tarjetaKmDia() {
  const l = D.turnos.filter((t) => t.km_fin != null && t.km_fin > t.km_inicio).slice(-30).map((t) => ({ f: t.fecha, km: t.km_fin - t.km_inicio }));
  const km = l.map((x) => x.km), max = Math.max(1, ...km);
  const prom = (a) => (a.length ? Math.round(suma(a, (x) => x.km) / a.length) : 0), finde = (x) => [0, 6].includes(dia(x.f).getUTCDay());
  // fin de semana = sábado y domingo; cada grupo con su ganancia real a ese kilometraje
  const grupos = [["Entre semana", l.filter((x) => !finde(x))], ["Fin de semana", l.filter(finde)]].map(([n, a]) => {
    const k = prom(a); return `<div class="fila" style="margin-top:10px"><span><b>${n}</b><div class="s">${a.length ? N(k) + " km en promedio · " + a.length + (a.length === 1 ? " día" : " días") : "aún sin días medidos"}</div></span><b class="v">${a.length ? S(Math.round(META - costoDia(k).total)) : "—"}</b></div>`; }).join("");
  const porDia = [4, 5, 6, 0, 1, 2, 3].map((n) => [["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][n], l.filter((x) => dia(x.f).getUTCDay() === n)]);
  return `<div class="card"><div class="fila"><b class="tit">Km por día · en estudio</b><span class="s">${l.length} ${l.length === 1 ? "día medido" : "días medidos"}</span></div>
    ${l.length ? `<div class="g3 centro" style="margin-top:10px">${[["Mínimo", Math.min(...km)], ["Promedio", Math.round(suma(km, (x) => x) / km.length)], ["Máximo", Math.max(...km)]].map(([n, v]) => `<div><div class="s">${n}</div><b class="n18">${N(v)}</b></div>`).join("")}</div>
    <div style="border-top:1px solid var(--b);margin-top:12px"><div class="s" style="margin-top:8px">Ganancia real con la meta de S/ ${META}</div>${grupos}</div>
    <div style="border-top:1px solid var(--b);margin-top:12px;padding-top:4px">${porDia.map(([n, a]) => `<div style="display:flex;gap:8px;align-items:center;margin-top:8px"><span class="s" style="width:70px">${n}</span><div style="flex:1">${via(pct(prom(a), max), "var(--a)")}</div><b class="der" style="width:56px">${a.length ? N(prom(a)) : "—"}</b></div>`).join("")}</div>` : ""}
    <div class="s" style="margin-top:10px">${l.length >= 5 ? "Los cálculos ya usan tu promedio medido." : `Anota el km al abrir y al cerrar turno. Desde 5 días medidos se usa tu promedio; por ahora es un supuesto de ${datosCarro().kmDia} km.`}</div></div>`;
}
