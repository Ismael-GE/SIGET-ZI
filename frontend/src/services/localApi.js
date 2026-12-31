const STORAGE_KEY = "siget_local_data_v1";
const SESSION_KEY = "siget_local_session_v1";

const seed = () => ({
  activos: [
    { id_activo: 1, numero_inventario: "ZI-0001", id_tipo_activo: 1, tipo_activo: "Laptop", marca: "DELL", modelo: "Latitude 5420", numero_serie: "DEMO-LAT-001", id_estado_activo: 8, estado_activo: "Asignado", id_colaborador: 1, colaborador: "Colaborador de demostración", fecha_adquisicion: "2024-03-15", sistema_operativo: "Windows 11", procesador: "Intel Core i5", memoria_ram: "16 GB", almacenamiento: "512 GB SSD" },
    { id_activo: 2, numero_inventario: "ZI-0002", id_tipo_activo: 2, tipo_activo: "Monitor", marca: "DELL", modelo: "P2422H", numero_serie: "DEMO-MON-002", id_estado_activo: 7, estado_activo: "Disponible" },
    { id_activo: 3, numero_inventario: "ZI-0003", id_tipo_activo: 3, tipo_activo: "Impresora", marca: "HP", modelo: "LaserJet Pro", numero_serie: "DEMO-IMP-003", id_estado_activo: 9, estado_activo: "En mantenimiento" }
  ],
  categorias: [
    { id_tipo_activo: 1, categoria: "Laptop", habilitado: true },
    { id_tipo_activo: 2, categoria: "Monitor", habilitado: true },
    { id_tipo_activo: 3, categoria: "Impresora", habilitado: true },
    { id_tipo_activo: 4, categoria: "Desktop", habilitado: true },
    { id_tipo_activo: 5, categoria: "Access Point", habilitado: true },
    { id_tipo_activo: 6, categoria: "Celular", habilitado: true },
    { id_tipo_activo: 7, categoria: "Cámara", habilitado: true }
  ],
  estados: [
    { id_estado_activo: 7, estado: "Disponible", nombre: "Disponible" },
    { id_estado_activo: 8, estado: "Asignado", nombre: "Asignado" },
    { id_estado_activo: 9, estado: "En mantenimiento", nombre: "En mantenimiento" },
    { id_estado_activo: 10, estado: "En reparación", nombre: "En reparación" },
    { id_estado_activo: 11, estado: "En bodega", nombre: "En bodega" },
    { id_estado_activo: 12, estado: "En resguardo", nombre: "En resguardo" },
    { id_estado_activo: 13, estado: "Baja", nombre: "Baja" }
  ],
  colaboradores: [
    { id_colaborador: 1, nombre: "Colaborador", apellido_paterno: "Demostración", nombre_completo: "Colaborador Demostración", estado_colaborador: "Activo", id_departamento: 1, departamento: "TECNOLOGÍAS DE LA INFORMACIÓN" },
    { id_colaborador: 2, nombre: "Técnico", apellido_paterno: "Prueba", nombre_completo: "Técnico Prueba", estado_colaborador: "Activo", id_departamento: 1, departamento: "TECNOLOGÍAS DE LA INFORMACIÓN" }
  ],
  departamentos: [{ id_departamento: 1, departamento: "TECNOLOGÍAS DE LA INFORMACIÓN", nombre: "TECNOLOGÍAS DE LA INFORMACIÓN" }],
  tiposComponentes: ["Procesador","Memoria RAM","Disco duro","SSD","Tarjeta madre","Fuente de poder","Tarjeta de video","Tarjeta de red","Tarjeta inalámbrica","Ventilador","Batería","Pantalla","Teclado","Mouse"].map((nombre,i)=>({id_tipo_componente:i+1,nombre_tipo_componente:nombre,nombre})),
  proveedores: [], garantias: [], mantenimientos: [], gastos: [], incidencias: [], asignaciones: [], movimientos: [], componentes: [], instalaciones: [], licencias: [], configuracionesRed: [], usuarios: [], auditoria: [],
  roles: [{ id_rol: 1, nombre: "Administrador", descripcion: "Administrador local de demostración", habilitado: true, es_rol_tecnico: false }]
});

function readStore() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return { ...seed(), ...JSON.parse(saved) };
  } catch (error) { console.warn("No se pudo leer el almacenamiento local:", error); }
  const initial = seed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}
function writeStore(data) { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function json(data, status=200) { return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } }); }
function bodyOf(options) { try { return options.body ? JSON.parse(options.body) : {}; } catch { return {}; } }
function collectionFor(path) {
  if (path.includes("/activos")) return "activos";
  if (path.includes("/categorias")) return "categorias";
  if (path.includes("/colaboradores")) return "colaboradores";
  if (path.includes("/proveedores")) return "proveedores";
  if (path.includes("/garantias")) return "garantias";
  if (path.includes("/mantenimientos")) return "mantenimientos";
  if (path.includes("/gastos")) return "gastos";
  if (path.includes("/incidencias")) return "incidencias";
  if (path.includes("/asignaciones")) return "asignaciones";
  if (path.includes("/componentes")) return "componentes";
  if (path.includes("/instalaciones-software")) return "instalaciones";
  if (path.includes("/software")) return "licencias";
  if (path.includes("/red")) return "configuracionesRed";
  if (path.includes("/usuarios")) return "usuarios";
  if (path.includes("/auditoria")) return "auditoria";
  if (path.includes("/roles")) return "roles";
  if (path.includes("/tablas")) return "departamentos";
  return null;
}
export function localApiFetch(url, options={}) {
  const parsed = new URL(url, window.location.origin);
  const path = parsed.pathname.replace(/^.*\/api/, "") || "/";
  const method = (options.method || "GET").toUpperCase();
  const data = readStore();
  if (path === "/auth/login" && method === "POST") {
    const session = { id_usuario: 1, nombre_usuario: "admin.local", nombre: "Administrador local", roles: [{id_rol:1,nombre:"Administrador"}], permisos: [], modo_local: true };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return Promise.resolve(json({ token: "siget-local-session", usuario: session }));
  }
  if (path === "/auth/me") {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return Promise.resolve(session ? json({usuario:session}) : json({mensaje:"Sesión local no válida."},401));
  }
  if (path === "/auth/logout") { localStorage.removeItem(SESSION_KEY); return Promise.resolve(json({ok:true})); }
  if (path === "/health") return Promise.resolve(json({api:"activa",modo:"local",almacenamiento:"localStorage"}));
  if (path === "/activos/catalogos") return Promise.resolve(json({ estados:data.estados, tipos:data.categorias, categorias:data.categorias }));\n  if (path === "/tablas/departamentos") return Promise.resolve(json(data.departamentos));\n  if (path === "/tablas/tipos-componentes") return Promise.resolve(json(data.tiposComponentes));\n  if (path === "/asignaciones/kardex") return Promise.resolve(json({movimientos:data.movimientos}));\n  if (path === "/mantenimientos/tecnicos" || path === "/incidencias/tecnicos") return Promise.resolve(json(data.colaboradores));
  if (path === "/reportes/resumen") return Promise.resolve(json({ total_activos:data.activos.length, total_asignados:data.activos.filter(x=>Number(x.id_estado_activo)===8).length }));
  if (/^\/roles\/\d+\/permisos/.test(path)) return Promise.resolve(json([]));
  const collection = collectionFor(path);
  if (!collection) return Promise.resolve(json({ mensaje:"Ruta no disponible en el modo local de demostración.", modo_local:true },404));
  const list = data[collection] || [];
  const idMatch = path.match(/\/(\d+)(?:\/|$)/);
  const id = idMatch ? Number(idMatch[1]) : null;
  if (method === "GET") {
    if (collection === "activos") return Promise.resolve(json({activos:list}));
    if (collection === "categorias") return Promise.resolve(json(list));\n    if (collection === "asignaciones") return Promise.resolve(json({asignaciones:list}));\n    if (collection === "componentes") return Promise.resolve(json({componentes:list}));\n    if (collection === "asignaciones" && path.endsWith("/kardex")) return Promise.resolve(json({movimientos:data.movimientos}));
    if (collection === "roles") return Promise.resolve(json(list));
    if (id !== null) return Promise.resolve(json(list.find(x=>Number(x.id_activo ?? x.id ?? x.id_registro)===id) || {}));
    return Promise.resolve(json(list));
  }
  if (method === "POST") {
    const item = bodyOf(options);
    const nextId = Math.max(0,...list.map(x=>Number(x.id_activo ?? x.id ?? 0)))+1;
    const record = { ...item, id_activo:item.id_activo || nextId, id:item.id || nextId, fecha_registro:new Date().toISOString(), modo_local:true };
    data[collection] = [...list, record];
    writeStore(data);
    if (collection === "activos") return Promise.resolve(json({mensaje:"Activo registrado en almacenamiento local.",activo:record}));
    return Promise.resolve(json({mensaje:"Registro guardado localmente.",registro:record}));
  }
  if (method === "PUT" || method === "PATCH") {
    const item = bodyOf(options);
    const index = list.findIndex(x=>Number(x.id_activo ?? x.id)===id);
    if (index < 0) return Promise.resolve(json({mensaje:"No se encontró el registro local."},404));
    const updated = { ...list[index], ...item };
    data[collection] = list.map((x,i)=>i===index?updated:x);
    writeStore(data);
    return Promise.resolve(json({mensaje:"Registro actualizado localmente.",activo:updated,registro:updated}));
  }
  if (method === "DELETE") {
    data[collection] = list.filter(x=>Number(x.id_activo ?? x.id)!==id);
    writeStore(data);
    return Promise.resolve(json({mensaje:"Registro eliminado del conjunto de demostración."}));
  }
  return Promise.resolve(json({mensaje:"Método no disponible."},405));
}
