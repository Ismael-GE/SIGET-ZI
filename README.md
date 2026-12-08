# SIGET-ZI — paquete de preparación para pruebas

Este paquete conserva la implementación existente y prepara el backend para SQL Server 2022 conforme al Diccionario de Datos entregado. No ejecuta migraciones, no crea tablas y no modifica la base de datos durante el arranque.

## Requisitos

- Windows 10/11.
- Node.js 22.12 o superior y npm.
- Acceso de red al servidor SQL Server 2022.
- Una cuenta SQL con permisos sobre la base SIGET-ZI para las operaciones que se probarán.
- La base de datos SIGET-ZI existente y con sus catálogos/roles inicializados.

## Preparación inicial

1. Extrae el ZIP en una carpeta local.
2. Ejecuta `INICIAR-SIGET-ZI.bat`.
3. En la primera ejecución se genera `backend/.env` y se abre para editarlo.
4. Completa únicamente los datos de conexión reales: `DB_SERVER`, `DB_PORT`, `DB_DATABASE`, `DB_USER` y `DB_PASSWORD`. Conserva los secretos `JWT_SECRET` y `DATA_ENCRYPTION_KEY` generados automáticamente.
5. Guarda el archivo y vuelve a ejecutar `INICIAR-SIGET-ZI.bat`.
6. El script instala dependencias desde los archivos lock y abre dos ventanas: backend y frontend.
7. Abre `http://localhost:5173` e inicia sesión con una cuenta existente.
8. Comprueba la conexión en `http://localhost:3000/api/health`.

El backend carga `backend/.env`; ejecuta los comandos desde la carpeta `backend` o utiliza el archivo BAT.

## Comandos manuales

Backend:

```bash
cd backend
npm ci
npm run setup:env
npm start
```

Frontend, en otra terminal:

```bash
cd frontend
npm ci
npm run dev
```

Compilación frontend:

```bash
cd frontend
npm run build
```

Comprobación de sintaxis backend:

```bash
cd backend
npm run check
```

## Crear una cuenta administradora (solo si no existe)

No se crea una cuenta ficticia ni se presupone el ID de un colaborador. Si la base no tiene una cuenta administradora, completa en `backend/.env`:

- `ADMIN_INITIAL_PASSWORD`: contraseña inicial de al menos 10 caracteres.
- `ADMIN_COLLABORATOR_ID`: ID de un colaborador real y activo de `SIS_COLABORADOR`.
- `ADMIN_ROLE_ID`: ID real del rol `Administrador` habilitado de `SIS_ROL`.
- Opcional: `ADMIN_USERNAME` (por defecto `admin`).

Después ejecuta:

```bash
cd backend
npm run setup:admin
```

El script inserta una cuenta y su asignación de rol en las tablas existentes; no crea ni altera el esquema. No lo ejecutes si la cuenta ya existe.

## Configuración de permisos

Las rutas privadas requieren un token firmado y validan el permiso correspondiente en SQL Server. Los permisos se consultan desde `SIS_PERMISO` y `SIS_ROL_PERMISO`, mediante las asignaciones activas de `SIS_USUARIO_ROL`. El rol `Administrador` tiene acceso administrativo. El diccionario no especifica filas iniciales: la base de la empresa debe contener el rol administrador y el catálogo de permisos que se usarán para los técnicos; no se inventan ni insertan permisos iniciales en este paquete.

El Diccionario de Datos no define una relación directa usuario-permiso: los permisos se asignan a roles. Para permisos distintos por técnico, la estructura actual permite crear un rol específico por técnico y asignárselo; no permite guardar permisos individuales directamente sobre una cuenta sin ampliar el modelo, lo cual no se realiza en este paquete. El administrador debe seleccionar únicamente colaboradores que pertenezcan al equipo técnico al crear cuentas, ya que el diccionario no incluye una marca de tipo de colaborador.

## Estado de los 20 módulos según el Diccionario de Datos

| Módulo | Fuente real | Estado de preparación |
|---|---|---|
| Inventario / Activos | `SIS_ACTIVO`, catálogos | Rutas SQL existentes; registro/actualización usan el usuario autenticado. |
| Componentes | `SIS_COMPONENTE_ACTIVO`, `CAT_TIPO_COMPONENTE` | Rutas existentes. |
| Categorías | `CAT_TIPO_ACTIVO` | Rutas existentes. |
| Asignaciones | `SIS_ASIGNACION_ACTIVO` | Rutas existentes; estados y tipos de evento se resuelven desde catálogos, no por IDs fijos. |
| Software y licencias | No hay catálogo independiente | No se simula. La tabla de instalaciones contiene `tipo_licencia` y clave protegida; usar Instalaciones de software. |
| Instalaciones de software | `SIS_INSTALACION_SOFTWARE` | CRUD preparado; `clave_protegida` se cifra con AES-256-GCM. |
| Kardex | `SIS_EVENTO_ACTIVO`, `CAT_TIPO_EVENTO` | Consulta real preparada; movimientos creados por asignación/devolución/reasignación. |
| Auditoría | `SIS_REGISTRO_ACTIVIDAD` | Consulta real y registro automático de operaciones de escritura por API. |
| Mantenimiento | `SIS_MANTENIMIENTO` | Rutas existentes; técnico interno enlaza con colaborador como indica el diccionario. |
| Gastos | `SIS_GASTO_MANTENIMIENTO` | Consulta/registro ajustados a las columnas reales; importe calculado desde cantidad, costo, descuento e impuesto. |
| Incidencias | `SIS_INCIDENTE` | Corregido nombre de tabla; registro usa el usuario autenticado. |
| Proveedores | `SIS_PROVEEDOR` | Rutas existentes. |
| Garantías | `SIS_GARANTIA_ACTIVO` | Rutas existentes. |
| Configuración de red | `SIS_CONFIGURACION_RED` | CRUD preparado. |
| Colaboradores | `SIS_COLABORADOR`, `CAT_DEPARTAMENTO` | Consulta/registro/actualización preparados; desactivar conserva registros relacionados. |
| Ubicaciones | `CAT_UBICACION`, `CAT_SEDE` | Consulta/registro/actualización/deshabilitación de ubicación física preparados. Direcciones/departamentos/sedes se consultan como catálogos. |
| Reportes | Consultas derivadas | Resumen y activos por estado consultan SQL real. |
| Configuración | No hay tabla de parámetros generales | Se muestra estado de API/SQL; configuración de conexión por `.env`. No se persisten parámetros ficticios. |
| Usuarios | `SIS_USUARIO`, `SIS_USUARIO_ROL`, `SIS_COLABORADOR` | Consulta/creación/actualización de cuenta y rol preparadas; contraseñas con bcrypt. |
| Roles | `SIS_ROL`, `SIS_PERMISO`, `SIS_ROL_PERMISO` | Rutas existentes y validación de permisos en backend. |

## Endpoints principales

- `GET /api/health` — API y conectividad de SQL Server.
- `POST /api/auth/login` — inicio de sesión; devuelve token de sesión.
- `GET /api/activos` — inventario.
- `GET /api/asignaciones/kardex` — eventos para Kardex.
- `GET/POST/PUT/DELETE /api/instalaciones-software` — instalaciones.
- `GET/POST/PUT/DELETE /api/red` — configuración de red.
- `GET/POST/PUT /api/colaboradores` — colaboradores.
- `GET/POST/PUT/PATCH /api/ubicaciones` — ubicaciones.
- `GET/POST/PUT /api/usuarios` — cuentas.
- `GET /api/auditoria` — registros de actividad.
- `GET /api/reportes/resumen` y `/api/reportes/activos-por-estado` — reportes.

Las rutas protegidas requieren `Authorization: Bearer <token>` y permiso vigente en base de datos.

## Limitaciones verificadas / pendientes de validar en la empresa

1. No se tuvo acceso a la instancia ni a la red SQL Server de la empresa; no es posible afirmar que la conexión real se haya probado.
2. El Diccionario no contiene tablas independientes para catálogo de software/licencias ni para parámetros generales del sistema.
3. El modelo de seguridad es usuario→rol→permiso. No existe tabla usuario→permiso individual; la alternativa sin cambiar esquema es asignar un rol exclusivo a cada técnico.
4. La disponibilidad de los valores de catálogo debe comprobarse en la base real: `CAT_ESTADO_ACTIVO` debe incluir los estados usados por operaciones (por ejemplo, `Asignado`, `Disponible`, `En mantenimiento`) y `CAT_TIPO_EVENTO` debe contener tipos para asignación, reasignación y devolución/recepción. El backend los busca por nombre y no presupone IDs.
5. Los registros existentes deben contener las relaciones FK indicadas en el diccionario. Los errores de FK o de valores de catálogo solo se pueden confirmar contra la base real.
6. La clave `DATA_ENCRYPTION_KEY` debe conservarse y respaldarse de forma segura; cambiarla impide descifrar claves guardadas previamente.
7. La compilación de producción no se pudo completar en el entorno de preparación: el `node_modules` incluido en el RAR no tenía el binding nativo de Rolldown para Linux y la instalación limpia no pudo descargar paquetes desde npm. En el equipo Windows con acceso al registro npm, `npm ci` y `npm run build` deben ejecutarse antes de las pruebas.

## Seguridad y alcance

- No se incluyen credenciales reales.
- No se incluyen registros ficticios.
- No se ejecutaron INSERT, UPDATE ni DELETE sobre la base de datos de la empresa.
- No se incluyen `node_modules`, `.env` real ni la carpeta `.git` en el ZIP.
