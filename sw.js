// Guarda la app en el celular para abrir al instante. Se renueva por detrás: lo nuevo se ve en la siguiente apertura.
const C = "bff-v18";
const F = ["index.html", "estilo.css", "base.js", "acceso.js", "pantallas.js", "reportes.js", "editar.js", "pendientes.js", "cajones.js", "manifest.webmanifest", "icono.png", "icono512.png"];
// primero se baja todo y recién después se reemplaza, para no mezclar versiones
async function actualizar() {
  const r = await Promise.all(F.map((f) => fetch(f, { cache: "reload" })));
  if (r.some((x) => !x.ok)) return;
  const c = await caches.open(C);
  await Promise.all(F.map((f, i) => c.put(f, r[i])));
}
self.addEventListener("install", (e) => e.waitUntil(actualizar().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  // los datos (POST a Supabase) y lo de otros sitios no se guardan aquí
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const pagina = e.request.mode === "navigate";
  e.respondWith(caches.open(C).then((c) => c.match(pagina ? "index.html" : e.request, { ignoreSearch: true })).then((x) => x || fetch(e.request)));
  if (pagina) e.waitUntil(new Promise((r) => setTimeout(r, 5000)).then(actualizar).catch(() => {}));
});
