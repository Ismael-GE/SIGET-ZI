
import { useEffect, useState } from "react";
import "./Home.css";

import Activos from "../components/Activos";
import Categorias from "../components/Categorias";
import ComponentesActivos from "../components/ComponentesActivos";
import Asignaciones from "../components/Asignaciones";
import Kardex from "../components/Kardex";
import Mantenimiento from "../components/Mantenimiento";
import Incidencias from "../components/Incidencias";
import SoftwareLicencias from "../components/AsignacionesSoft";
import Gastos from "../components/Gastos";
import Proveedores from "../components/Proveedores";
import Colaboradores from "../components/Colaboradores";
import Ubicaciones from "../components/Ubicaciones";
import Usuarios from "../components/Usuarios";
import Roles from "../components/Roles";
import Garantias from "../components/Garantias";
import ConfiguracionRed from "../components/ConfiguracionRed";
import InstalacionesSoftware from "../components/InstalacionesSoftware";
import Auditoria from "../components/Auditoria";
import Reportes from "../components/Reportes";

import {
  obtenerActivos,
  obtenerCatalogosActivos,
} from "../services/activosService";

import { obtenerProveedores } from "../services/proveedoresService";
import { obtenerGarantias } from "../services/garantiasService";
import { obtenerMantenimientos } from "../services/mantenimientosService";
import { obtenerGastos } from "../services/gastosService";
import { obtenerIncidencias } from "../services/incidenciasService";

import {
  obtenerAsignaciones,
  obtenerMovimientosKardex,
} from "../services/asignacionesService";

import { obtenerComponentes } from "../services/componenteService";

import {
  obtenerInstalaciones,
  obtenerLicenciasSoftware,
  obtenerConfiguracionesRed,
  obtenerUsuarios,
  obtenerAuditoria,
  obtenerResumenReportes,
  obtenerUbicacionesGestion,
} from "../services/administracionService";

import {
  obtenerRoles,
  obtenerPermisosPorRol,
} from "../services/rolesService";

import {
  obtenerDirecciones,
  obtenerDepartamentos,
  obtenerSedes,
  obtenerUbicaciones,
  obtenerTiposComponentes,
  obtenerColaboradores,
  obtenerCategorias,
} from "../services/catalogosService";

// ======================================================
// FUNCIONES DE NORMALIZACIÓN
// ======================================================

// Normalizar valores BIT de SQL Server (0/1) y booleanos.
const esValorActivo = (valor) =>
  valor === true ||
  valor === 1 ||
  valor === "1" ||
  String(valor).toLowerCase() === "true";

// Normalizar nombres y módulos.
const normalizarTexto = (texto) =>
  String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

function Home({ usuario, onLogout }) {
  const [vista, setVista] = useState("inicio");

  // Estados generales del sistema.
  const [equipos, setEquipos] = useState([]);
  const [estadosActivos, setEstadosActivos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [tiposComponentes, setTiposComponentes] = useState([]);

  // Catálogos de ubicación.
  const [direccionesInventario, setDireccionesInventario] = useState([]);
  const [departamentosInventario, setDepartamentosInventario] = useState([]);
  const [sedesInventario, setSedesInventario] = useState([]);
  const [ubicacionesInventario, setUbicacionesInventario] = useState([]);

  // Estados de los módulos.
  const [asignaciones, setAsignaciones] = useState([]);
  const [asignacionesSoftware, setAsignacionesSoftware] = useState([]);
  const [instalacionesSoftware, setInstalacionesSoftware] = useState([]);
  const [licenciasSoftware, setLicenciasSoftware] = useState([]);
  const [movimientosKardex, setMovimientosKardex] = useState([]);
  const [mantenimientos, setMantenimientos] = useState([]);
  const [gastosMantenimiento, setGastosMantenimiento] = useState([]);
  const [incidencias, setIncidencias] = useState([]);
  const [componentes, setComponentes] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [garantias, setGarantias] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [registrosAuditoria, setRegistrosAuditoria] = useState([]);
  const [roles, setRoles] = useState([]);
  const [configuracionesRed, setConfiguracionesRed] = useState([]);
  const [resumenReportes, setResumenReportes] = useState(null);

  // ======================================================
  // CARGAR INFORMACIÓN DESDE EL BACKEND
  // ======================================================

  useEffect(() => {
    const cargarDatos = async () => {
      const nombresConsultas = [
        "Activos",
        "Catálogos",
        "Direcciones",
        "Departamentos",
        "Sedes",
        "Ubicaciones",
        "Proveedores",
        "Garantías",
        "Mantenimientos",
        "Gastos",
        "Incidencias",
        "Tipos de componentes",
        "Colaboradores",
        "Roles",
        "Asignaciones",
        "Movimientos Kardex",
        "Componentes",
        "Categorías",
      ];

      const resultados = await Promise.allSettled([
        obtenerActivos(),
        obtenerCatalogosActivos(),
        obtenerDirecciones(),
        obtenerDepartamentos(),
        obtenerSedes(),
        obtenerUbicaciones(),
        obtenerProveedores(),
        obtenerGarantias(),
        obtenerMantenimientos(),
        obtenerGastos(),
        obtenerIncidencias(),
        obtenerTiposComponentes(),
        obtenerColaboradores(),
        obtenerRoles(),
        obtenerAsignaciones(),
        obtenerMovimientosKardex(),
        obtenerComponentes(),
        obtenerCategorias(),
      ]);

      resultados.forEach((resultado, indice) => {
        if (resultado.status === "rejected") {
          console.error(
            `Error al cargar ${nombresConsultas[indice]}:`,
            resultado.reason
          );
        }
      });

      const valor = (i, fallback = []) =>
        resultados[i]?.status === "fulfilled"
          ? resultados[i].value
          : fallback;

      const datosActivos = valor(0);
      const catalogos = valor(1, { estados: [], tipos: [] });
      const datosDirecciones = valor(2);
      const datosDepartamentos = valor(3);
      const datosSedes = valor(4);
      const datosUbicaciones = valor(5);
      const datosProveedores = valor(6);
      const datosGarantias = valor(7);
      const datosMantenimientos = valor(8);
      const datosGastos = valor(9);
      const datosIncidencias = valor(10);
      const datosTiposComponentes = valor(11);
      const datosColaboradores = valor(12);
      const datosRoles = valor(13);
      const datosAsignaciones = valor(14);
      const datosMovimientosKardex = valor(15);
      const datosComponentes = valor(16);
      const datosCategorias = valor(17);

      setEquipos(datosActivos);
      setAsignaciones(datosAsignaciones);
      setMovimientosKardex(datosMovimientosKardex);
      setCategorias(datosCategorias);
      setEstadosActivos(catalogos.estados || []);
      setDireccionesInventario(datosDirecciones);
      setDepartamentosInventario(datosDepartamentos);
      setSedesInventario(datosSedes);
      console.log("SEDES RECIBIDAS:", datosSedes);
      setUbicacionesInventario(datosUbicaciones);
      setProveedores(datosProveedores);
      setGarantias(datosGarantias);
      setMantenimientos(datosMantenimientos);
      setGastosMantenimiento(datosGastos);
      setIncidencias(datosIncidencias);
      setTiposComponentes(datosTiposComponentes);
      setColaboradores(datosColaboradores);
      setComponentes(datosComponentes);

      console.log(
        "Colaboradores recibidos del backend:",
        Array.isArray(datosColaboradores)
          ? datosColaboradores.length
          : "La respuesta no es un arreglo",
        datosColaboradores
      );

      // ======================================================
      // CARGAR PERMISOS DE CADA ROL
      // ======================================================

      const rolesResultados = await Promise.allSettled(
        datosRoles.map(async (rol) => {
          const permisosSQL = await obtenerPermisosPorRol(rol.id_rol);
          const permisosAgrupados = {};

          const equivalencias = {
            CATEGORIAS: "Categorías",
            AUDITORIA: "Auditoría",
            GARANTIAS: "Garantías",
            CONFIGURACION_DE_RED: "Configuración de red",
          };

          (Array.isArray(permisosSQL) ? permisosSQL : []).forEach(
            (permiso) => {
              if (!permiso.codigo || !permiso.nombre) return;

              const partes = permiso.codigo.split("_");
              const accion = partes.pop();
              const codigoModulo = partes.join("_");

              const modulo =
                equivalencias[codigoModulo] || permiso.modulo;

              if (!modulo || !accion) return;

              if (!permisosAgrupados[modulo]) {
                permisosAgrupados[modulo] = [];
              }

              const nombreAccion =
                accion.charAt(0) +
                accion.slice(1).toLowerCase();

              if (
                esValorActivo(permiso.autorizado) &&
                !permisosAgrupados[modulo].includes(nombreAccion)
              ) {
                permisosAgrupados[modulo].push(nombreAccion);
              }
            }
          );

          const nombreNormalizado = normalizarTexto(rol.nombre);

          return {
            id: rol.id_rol,
            nombre: rol.nombre,
            descripcion: rol.descripcion,
            habilitado: esValorActivo(rol.habilitado),
            es_rol_tecnico:
              nombreNormalizado !== "administrador" &&
              esValorActivo(rol.es_rol_tecnico),
            protegido: nombreNormalizado === "administrador",
            permisos: permisosAgrupados,
          };
        })
      );

      rolesResultados.forEach((resultado) => {
        if (resultado.status === "rejected") {
          console.error(
            "Error al cargar permisos de un rol:",
            resultado.reason
          );
        }
      });

      setRoles(
        rolesResultados
          .filter((resultado) => resultado.status === "fulfilled")
          .map((resultado) => resultado.value)
      );

      // ======================================================
      // CONSULTAS ADICIONALES
      // ======================================================

      const extras = await Promise.allSettled([
        obtenerInstalaciones(),
        obtenerLicenciasSoftware(),
        obtenerConfiguracionesRed(),
        obtenerUsuarios(),
        obtenerAuditoria(),
        obtenerResumenReportes(),
        obtenerUbicacionesGestion(),
      ]);

      const nombresExtras = [
        "Instalaciones de software",
        "Licencias de software",
        "Configuración de red",
        "Usuarios",
        "Auditoría",
        "Reportes",
        "Ubicaciones de gestión",
      ];

      extras.forEach((resultado, indice) => {
        if (resultado.status === "rejected") {
          console.error(
            `Error al cargar ${nombresExtras[indice]}:`,
            resultado.reason
          );
        }
      });

      const extra = (i, fallback = []) =>
        extras[i]?.status === "fulfilled"
          ? extras[i].value
          : fallback;

      setInstalacionesSoftware(extra(0));
      setLicenciasSoftware(extra(1));
      setConfiguracionesRed(extra(2));
      setUsuarios(extra(3));

      const datosAuditoria = extra(4);

      setRegistrosAuditoria(
        Array.isArray(datosAuditoria) ? datosAuditoria : []
      );

      setResumenReportes(extra(5, null));
      setUbicaciones(extra(6));
    };

    cargarDatos().catch((error) => {
      console.error("Error al cargar SIGET-ZI:", error);
    });
  }, []);

  // ======================================================
  // INDICADORES DEL INVENTARIO
  // ======================================================

  const totalEquipos = equipos.length;

  const totalGastos = gastosMantenimiento.reduce(
    (total, gasto) =>
      total + (Number(gasto.importe_total) || 0),
    0
  );

  const equiposAsignados = equipos.filter(
    (equipo) => equipo.estado_activo === "Asignado"
  ).length;

  const equiposMantenimiento = equipos.filter(
    (equipo) => equipo.estado_activo === "En mantenimiento"
  ).length;

  // Indicadores de mantenimiento.
  const mantenimientosActivos = mantenimientos.filter(
    (m) =>
      m.estadoMantenimiento === "Pendiente" ||
      m.estadoMantenimiento === "En proceso"
  ).length;

  const mantenimientosFinalizados = mantenimientos.filter(
    (m) => m.estadoMantenimiento === "Finalizado"
  ).length;

  const totalMantenimientos = mantenimientos.length;

  // Indicadores de incidencias.
  const incidenciasAbiertas = incidencias.filter(
    (incidencia) =>
      incidencia.estado_incidencia === "Abierta" ||
      incidencia.estado_incidencia === "En proceso"
  ).length;

  const totalAlertas = incidenciasAbiertas + mantenimientosActivos;

  const formatoImporte = new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // ======================================================
  // VALIDACIÓN DE PERMISOS EFECTIVOS
  // ======================================================

  const puedeConsultar = (modulo) => {
    const esAdministrador = usuario?.roles?.some(
      (rol) =>
        normalizarTexto(rol.nombre) === "administrador"
    );

    if (esAdministrador) return true;

    const moduloBuscado = normalizarTexto(modulo);

    return (
      usuario?.permisos?.some(
        (permiso) =>
          normalizarTexto(permiso.modulo) === moduloBuscado &&
          normalizarTexto(permiso.nombre) === "consultar" &&
          esValorActivo(permiso.autorizado)
      ) || false
    );
  };

  // ======================================================
  // NOMBRE DE CADA PANTALLA
  // ======================================================

  const nombresVistas = {
    inicio: "Panel principal",
    inventario: "Inventario de activos",
    componentes: "Componentes de activos",
    categorias: "Categorías",
    asignaciones: "Control de asignaciones",
    softwareLicencias: "Software y licencias",
    instalacionesSoftware: "Instalaciones de software",
    kardex: "Historial de movimientos",
    mantenimiento: "Control de mantenimiento",
    incidencias: "Control de incidencias",
    reportes: "Reportes",
    gastos: "Gestión de gastos",
    proveedores: "Proveedores",
    garantias: "Administración de garantías",
    colaboradores: "Colaboradores",
    ubicaciones: "Ubicaciones",
    usuarios: "Administración de usuarios",
    roles: "Administración de roles",
    configuracionRed: "Configuración de red",
    auditoria: "Auditoría",
  };

  return (
    <main className="home-page">
      {/* MENÚ LATERAL */}
      <aside className="home-sidebar">
        <div className="sidebar-brand">
          <div className="home-logo">Z</div>
          <h2>SIGET-ZI</h2>
        </div>

        <p className="menu-label">MENÚ PRINCIPAL</p>

        <nav className="sidebar-menu">
          <a
            href="#inicio"
            className={vista === "inicio" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("inicio");
            }}
          >
            <span></span> Inicio
          </a>

          <a
            href="#inventario"
            style={{ display: puedeConsultar("Inventario") ? "flex" : "none" }}
            className={vista === "inventario" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("inventario");
            }}
          >
            <span></span> Inventario
          </a>

          <a
            href="#componentes"
            style={{ display: puedeConsultar("Componentes") ? "flex" : "none" }}
            className={vista === "componentes" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("componentes");
            }}
          >
            <span></span> Componentes
          </a>

          <a
            href="#categorias"
            style={{ display: puedeConsultar("Categorías") ? "flex" : "none" }}
            className={vista === "categorias" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("categorias");
            }}
          >
            <span></span> Categorías
          </a>

          <a
            href="#asignaciones"
            style={{ display: puedeConsultar("Asignaciones") ? "flex" : "none" }}
            className={vista === "asignaciones" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("asignaciones");
            }}
          >
            <span></span> Asignaciones
          </a>

          <a
            href="#softwareLicencias"
            style={{ display: puedeConsultar("Software y licencias") ? "flex" : "none" }}
            className={vista === "softwareLicencias" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("softwareLicencias");
            }}
          >
            <span></span> Software y licencias
          </a>

          <a
            href="#instalacionesSoftware"
            style={{ display: puedeConsultar("Instalaciones de software") ? "flex" : "none" }}
            className={vista === "instalacionesSoftware" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("instalacionesSoftware");
            }}
          >
            <span></span> Instalaciones de software
          </a>

          <a
            href="#kardex"
            style={{ display: puedeConsultar("Kardex") ? "flex" : "none" }}
            className={vista === "kardex" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("kardex");
            }}
          >
            <span></span> Kardex
          </a>

          <a
            href="#auditoria"
            style={{ display: puedeConsultar("Auditoría") ? "flex" : "none" }}
            className={vista === "auditoria" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("auditoria");
            }}
          >
            <span></span> Auditoría
          </a>

          <a
            href="#mantenimiento"
            style={{ display: puedeConsultar("Mantenimiento") ? "flex" : "none" }}
            className={vista === "mantenimiento" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("mantenimiento");
            }}
          >
            <span></span> Mantenimiento
          </a>

          <a
            href="#gastos"
            style={{ display: puedeConsultar("Gastos") ? "flex" : "none" }}
            className={vista === "gastos" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("gastos");
            }}
          >
            <span></span> Gastos
          </a>

          <a
            href="#incidencias"
            style={{ display: puedeConsultar("Incidencias") ? "flex" : "none" }}
            className={vista === "incidencias" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("incidencias");
            }}
          >
            <span></span> Incidencias
          </a>

          <a
            href="#proveedores"
            style={{ display: puedeConsultar("Proveedores") ? "flex" : "none" }}
            className={vista === "proveedores" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("proveedores");
            }}
          >
            <span></span> Proveedores
          </a>

          <a
            href="#garantias"
            style={{ display: puedeConsultar("Garantías") ? "flex" : "none" }}
            className={vista === "garantias" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("garantias");
            }}
          >
            <span></span> Garantías
          </a>

          <a
            href="#configuracionRed"
            style={{ display: puedeConsultar("Configuración de red") ? "flex" : "none" }}
            className={vista === "configuracionRed" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("configuracionRed");
            }}
          >
            <span></span> Configuración de red
          </a>

          <a
            href="#colaboradores"
            style={{ display: puedeConsultar("Colaboradores") ? "flex" : "none" }}
            className={vista === "colaboradores" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("colaboradores");
            }}
          >
            <span></span> Colaboradores
          </a>

          <a
            href="#ubicaciones"
            style={{ display: puedeConsultar("Ubicaciones") ? "flex" : "none" }}
            className={vista === "ubicaciones" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("ubicaciones");
            }}
          >
            <span></span> Ubicaciones
          </a>

          <a
            href="#reportes"
            style={{ display: puedeConsultar("Reportes") ? "flex" : "none" }}
            className={vista === "reportes" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("reportes");
            }}
          >
            <span></span> Reportes
          </a>

          <a
            href="#usuarios"
            style={{ display: puedeConsultar("Usuarios") ? "flex" : "none" }}
            className={vista === "usuarios" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("usuarios");
            }}
          >
            <span></span> Usuarios
          </a>

          <a
            href="#roles"
            style={{ display: puedeConsultar("Roles") ? "flex" : "none" }}
            className={vista === "roles" ? "active" : ""}
            onClick={(e) => {
              e.preventDefault();
              setVista("roles");
            }}
          >
            <span></span> Administración de roles
          </a>
        </nav>

        <button className="logout-button" onClick={onLogout}>
          <span></span> Cerrar sesión
        </button>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <section className="home-content">
        <header className="home-header">
          <div>
            <p className="breadcrumb">
              SIGET-ZI / {nombresVistas[vista] || "Inicio"}
            </p>

            <h1>{nombresVistas[vista] || "Panel principal"}</h1>

            <p className="header-description">
              Sistema Integral de Gestión de Equipamiento Tecnológico
            </p>
          </div>

          <div className="home-user">
            <span className="user-avatar">
              {(usuario?.nombre_usuario || "").charAt(0).toUpperCase()}
            </span>

            <div>
              <strong>{usuario?.nombre_usuario}</strong>
              <small>Usuario del sistema</small>
            </div>
          </div>
        </header>

        {vista === "inventario" ? (
          <Activos
            equipos={equipos}
            setEquipos={setEquipos}
            categorias={categorias.filter(
              (categoria) =>
                categoria.habilitado === true ||
                categoria.habilitado === 1
            )}
            estadosActivos={estadosActivos}
            asignacionesSoftware={asignacionesSoftware}
            usuario={usuario}
            direccionesInventario={direccionesInventario}
            departamentosInventario={departamentosInventario}
            sedesInventario={sedesInventario}
            ubicacionesInventario={ubicacionesInventario}
            proveedores={proveedores}
            setProveedores={setProveedores}
          />
        ) : vista === "componentes" ? (
          <ComponentesActivos
            equipos={equipos}
            componentes={componentes}
            setComponentes={setComponentes}
            tiposComponentes={tiposComponentes}
          />
       ) : vista === "categorias" ? (
        <Categorias
        categorias={categorias}
        setCategorias={setCategorias}
        />
       ) : vista === "asignaciones" ? (
      <Asignaciones
      equipos={equipos}
      setEquipos={setEquipos}
      asignaciones={asignaciones}
      setAsignaciones={setAsignaciones}
      movimientosKardex={movimientosKardex}
      setMovimientosKardex={setMovimientosKardex}
      departamentosInventario={departamentosInventario}
      ubicacionesInventario={ubicacionesInventario}
      colaboradores={colaboradores}
      proveedores={proveedores}
      usuario={usuario}
     /> 
      ) : vista === "instalacionesSoftware" ? (
      <InstalacionesSoftware
      equipos={equipos}
      instalaciones={instalacionesSoftware}
      setInstalaciones={setInstalacionesSoftware}
      licencias={licenciasSoftware}
      setLicencias={setLicenciasSoftware}
      setMovimientosKardex={setMovimientosKardex}
      />
        ) : vista === "softwareLicencias" ? (
          <SoftwareLicencias
            equipos={equipos}
            instalaciones={instalacionesSoftware}
            proveedores={proveedores}
            licencias={licenciasSoftware}
            setLicencias={setLicenciasSoftware}
          />
        ) : vista === "kardex" ? (
          <Kardex
            equipos={equipos}
            asignaciones={asignaciones}
            movimientosKardex={movimientosKardex}
            mantenimientos={mantenimientos}
            incidencias={incidencias}
          />
        ) : vista === "auditoria" ? (
          <Auditoria registros={registrosAuditoria} />
        ) : vista === "mantenimiento" ? (
          <Mantenimiento
            equipos={equipos}
            mantenimientos={mantenimientos}
            incidencias={incidencias}
            setEquipos={setEquipos}
            setMantenimientos={setMantenimientos}
            setMovimientosKardex={setMovimientosKardex}
            gastosMantenimiento={gastosMantenimiento}
            setGastosMantenimiento={setGastosMantenimiento}
            colaboradores={colaboradores}
            usuario={usuario}
          />
        ) : vista === "gastos" ? (
          <Gastos
            mantenimientos={mantenimientos}
            proveedores={proveedores}
            gastosMantenimiento={gastosMantenimiento}
            setGastosMantenimiento={setGastosMantenimiento}
          />
        ) : vista === "incidencias" ? (
          <Incidencias
            equipos={equipos}
            mantenimientos={mantenimientos}
            incidencias={incidencias}
            setIncidencias={setIncidencias}
            usuario={usuario}
          />
        ) : vista === "proveedores" ? (
          <Proveedores
            proveedores={proveedores}
            setProveedores={setProveedores}
          />
        ) : vista === "garantias" ? (
          <Garantias
            equipos={equipos}
            proveedores={proveedores}
            garantias={garantias}
            setGarantias={setGarantias}
          />
        ) : vista === "configuracionRed" ? (
          <ConfiguracionRed
            equipos={equipos}
            configuraciones={configuracionesRed}
            setConfiguraciones={setConfiguracionesRed}
          />
        ) : vista === "colaboradores" ? (
          <Colaboradores
            colaboradores={colaboradores}
            setColaboradores={setColaboradores}
            departamentos={departamentosInventario}
          />
        ) : vista === "ubicaciones" ? (
          <Ubicaciones
            ubicaciones={ubicaciones}
            setUbicaciones={setUbicaciones}
            sedes={sedesInventario}
          />
        ) : vista === "usuarios" ? (
          <Usuarios
            usuarios={usuarios}
            setUsuarios={setUsuarios}
            roles={roles}
            setRoles={setRoles}
            colaboradores={colaboradores}
          />
        ) : vista === "roles" ? (
          <Roles
            roles={roles}
            setRoles={setRoles}
            usuarios={usuarios}
            setUsuarios={setUsuarios}
          />
        ) : vista === "reportes" ? (
          <Reportes />
        ) : (
          <>
            <div className="welcome-card">
              <span className="welcome-label">
                ZERMAT INTERNACIONAL · TECNOLOGÍAS DE LA INFORMACIÓN
              </span>

              <h2>
                ¡Bienvenido, {usuario?.nombre || usuario?.nombre_usuario}!
              </h2>

              <p>
                Administra y consulta la información de los equipos
                tecnológicos desde un solo lugar.
              </p>
            </div>

            <div className="section-heading">
              <div>
                <h2>Resumen del sistema</h2>
                <p>Indicadores generales del inventario tecnológico</p>
              </div>
            </div>

            <div className="home-cards">
              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">▣</span>
                  <span className="card-tag">Inventario</span>
                </div>
                <h3>{totalEquipos}</h3>
                <p>Total de equipos registrados</p>
              </article>

              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">♙</span>
                  <span className="card-tag">Asignaciones</span>
                </div>
                <h3>{equiposAsignados}</h3>
                <p>Equipos asignados a usuarios</p>
              </article>

              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">⚙</span>
                  <span className="card-tag">Mantenimiento activo</span>
                </div>
                <h3>{mantenimientosActivos}</h3>
                <p>Pendientes y en proceso</p>
              </article>

              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">✓</span>
                  <span className="card-tag">Finalizados</span>
                </div>
                <h3>{mantenimientosFinalizados}</h3>
                <p>Trabajos terminados</p>
              </article>

              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">▤</span>
                  <span className="card-tag">Total de mantenimientos</span>
                </div>
                <h3>{totalMantenimientos}</h3>
                <p>Registros históricos</p>
              </article>

              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">$</span>
                  <span className="card-tag">Gastos</span>
                </div>
                <h3>{formatoImporte.format(totalGastos)}</h3>
                <p>Gastos tecnológicos registrados</p>
              </article>

              <article className="summary-card">
                <div className="card-top">
                  <span className="card-icon">⚠</span>
                  <span className="card-tag">Incidencias</span>
                </div>
                <h3>{incidenciasAbiertas}</h3>
                <p>Incidencias pendientes de atención</p>
              </article>
            </div>

            <div className="dashboard-bottom">
              <section className="dashboard-panel">
                <h2>Actividad reciente</h2>
                <p className="panel-description">
                  Últimos movimientos registrados en el inventario.
                </p>

                {movimientosKardex.length > 0 ? (
                  <div className="activity-list">
                    {movimientosKardex.slice(-5).reverse().map(
                      (movimiento, index) => (
                        <div
                          className="activity-item"
                          key={movimiento.id_movimiento || index}
                        >
                          <span className="activity-icon">▤</span>
                          <div className="activity-info">
                            <strong>
                              {movimiento.tipo_movimiento ||
                                movimiento.tipoMovimiento ||
                                "Movimiento registrado"}
                            </strong>
                            <p>
                              {movimiento.descripcion ||
                                movimiento.motivo ||
                                "Sin descripción disponible"}
                            </p>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span>▤</span>
                    <p>Aún no hay movimientos registrados.</p>
                  </div>
                )}
              </section>

              <section className="dashboard-panel">
                <h2>Requiere atención</h2>
                <p className="panel-description">
                  Avisos relacionados con los equipos tecnológicos.
                </p>

                {totalAlertas > 0 ? (
                  <div className="attention-list">
                    {incidenciasAbiertas > 0 && (
                      <div className="activity-item">
                        <span className="activity-icon">⚠</span>
                        <div className="activity-info">
                          <strong>Incidencias pendientes</strong>
                          <p>
                            {incidenciasAbiertas} incidencia(s) abierta(s) o
                            en proceso.
                          </p>
                        </div>
                      </div>
                    )}

                    {equiposMantenimiento > 0 && (
                      <div className="activity-item">
                        <span className="activity-icon">⚙</span>
                        <div className="activity-info">
                          <strong>Equipos en mantenimiento</strong>
                          <p>
                            {equiposMantenimiento} equipo(s) en mantenimiento.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="empty-state">
                    <span>✓</span>
                    <p>No hay alertas registradas.</p>
                  </div>
                )}
              </section>
            </div>

            <footer className="home-footer">
              SIGET-ZI · Sistema de Gestión de Equipamiento Tecnológico
            </footer>
          </>
        )}
      </section>
    </main>
  );
}

export default Home;
