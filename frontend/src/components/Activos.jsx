import { useState } from "react";
import {
  registrarActivo,
  actualizarActivo
} from "../services/activosService";
import { registrarProveedor } from "../services/proveedoresService";
import "./Activos.css";

const marcasDisponibles = [
  "3COM", "AASTRA", "ACER", "ADATA", "ALHUA", "ALIENWARE",
  "AMAZON", "APPLE", "ARUBA", "ASTRON", "ASUS", "AUDIOCODES",
  "BENQ", "BROTHER", "CDP", "CISCO", "CITIZEN", "CREALITY",
  "D-LINK", "DARKTRACE", "DELL", "DYMO", "EATON", "ECI",
  "ECOM", "ECOSYS", "EPCOM", "EPSON", "FANVIL", "FIBERHOME",
  "FORTINET", "GENIUS", "HIKVISION", "HP", "HUAWEI",
  "INDUSTRONIC", "KYOCERA", "LENOVO", "LG", "LINKSYS",
  "LOGITECH", "MERIVA", "MICROSOFT", "MITEL", "NEC",
  "NEXSTAR", "OKI", "ONKYO", "PHILIPS", "PLANTRONICS",
  "POLYCOM", "RADIOSHACK", "RAISECOM", "SAMSUNG", "SCHMID",
  "SEAGATE", "SHURE", "SICAR", "SMARTBITT", "SOLA BASIC",
  "SONY", "STAR", "STEREN", "SUN", "SUPRAPAD", "SYMBOL",
  "TENDA", "TOSHIBA", "TP-LINK", "TRIPP-LITE", "UNIFI",
  "VAPEL", "VIVO", "VIZIO", "WACOM", "WAVLINK", "YEALINK",
  "ZEBRA", "ZHONE", "ZKT ECO", "ZKTECO"
];

const formularioInicial = {
  numero_inventario: "",
  id_tipo_activo: "",
  tipo_equipo: "",
  id_estado_activo: "",
  id_proveedor_adquisicion: "",
  numero_serie: "",
  marca: "",
  marca_personalizada: "",
  modelo: "",

  // Computadoras y tablets
  sistema_operativo: "",
  procesador: "",
  memoria_ram: "",
  almacenamiento: "",
  direccion_ip: "",
  direccion_mac: "",

  // Monitores
  tamano_pantalla: "",
  resolucion: "",

  // Lectores de código de barras
  tipo_lectura_codigo: "",
  tipo_conexion: "",

  // Impresoras
  consumible: "",
  tipo_impresion: "",
  color: "",

  // Dispositivos móviles
  imei: "",
  numero_telefonico: "",
  conectividad_movil: "",

  // Equipos de red
  tipo_dispositivo_red: "",
  numero_puertos: "",
  velocidad_puertos: "",
  tipo_conexion_red: "",
  estandar_wifi: "",
  firmware: "",

  // Software y licenciamiento
  tipo_software: "",
  nombre_software: "",
  fabricante_software: "",
  version_software: "",
  tipo_licencia: "",
  clave_licencia: "",
  cantidad_licencias: "",
  licencias_asignadas: "",
  fecha_activacion: "",
  fecha_vencimiento: "",
  estado_licencia: "",

  // Adquisición
  fecha_adquisicion: "",
  costo_adquisicion: "",
  moneda: "MXN",
  numero_factura: "",

  // Baja
  fecha_baja: "",
  motivo_baja: "",
  observaciones: "",

  // Ubicación
  id_sede: "",
  id_departamento: "",
  id_ubicacion: "",
};
// Datos iniciales del proveedor.
const proveedorInicial = {
  razon_social: "",
  rfc: "",
  contacto: "",
  telefono: "",
  correo: "",
  direccion: "",
};
function Activos({
  equipos = [],
  setEquipos,
  categorias = [],
  estadosActivos = [],
  asignacionesSoftware = [],
  direccionesInventario = [],
  departamentosInventario = [],
  sedesInventario = [],
  ubicacionesInventario = [],
  usuario,
  proveedores = [],
  setProveedores,
}) {
  const [formulario, setFormulario] = useState(formularioInicial);
  const [formularioProveedor, setFormularioProveedor] =
  useState(proveedorInicial);
  console.log(
    "ID del usuario que registra activos:",
    usuario?.id_usuario
  );
  const [mostrarModalProveedor, setMostrarModalProveedor] = useState(false);

  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");
  const [activoEditando, setActivoEditando] = useState(null);
  const [activoDetalle, setActivoDetalle] = useState(null);
  const [busqueda, setBusqueda] = useState("");

  const [busquedaTipoActivo, setBusquedaTipoActivo] = useState("");
  const [mostrarListaTipos, setMostrarListaTipos] = useState(false);

  const [busquedaDepartamento, setBusquedaDepartamento] = useState("");
  const [mostrarListaDepartamentos, setMostrarListaDepartamentos] =
    useState(false);

  const [busquedaUbicacion, setBusquedaUbicacion] = useState("");
  const [mostrarListaUbicaciones, setMostrarListaUbicaciones] =
    useState(false);

  
  // Generar número consecutivo de inventario.
  const generarNumeroInventario = () => {
    const numerosExistentes = equipos.map((activo) => {
      const coincidencia =
        activo.numero_inventario?.match(/^ZI-(\d+)$/i);

      return coincidencia ? Number(coincidencia[1]) : 0;
    });

    const numeroMayor = Math.max(0, ...numerosExistentes);
    const siguiente = numeroMayor + 1;

    return `ZI-${String(siguiente).padStart(4, "0")}`;
  };


  // Mostrar avisos.
  const mostrarMensaje = (texto, tipo = "error") => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setMostrarAviso(true);
  };
  // Registrar proveedor desde el formulario de activos.
const guardarProveedorDesdeActivo = async (e) => {
  e.preventDefault();

  if (!formularioProveedor.razon_social.trim()) {
    mostrarMensaje("Debes indicar la razón social del proveedor.");
    return;
  }

  try {
    const datosProveedor = {
      razon_social: formularioProveedor.razon_social.trim(),
      rfc: formularioProveedor.rfc.trim() || null,
      contacto: formularioProveedor.contacto.trim() || null,
      telefono: formularioProveedor.telefono.trim() || null,
      correo: formularioProveedor.correo.trim() || null,
      direccion: formularioProveedor.direccion.trim() || null,
    };

    const respuesta = await registrarProveedor(datosProveedor);

    if (!respuesta.id_proveedor) {
      throw new Error("No se recibió el ID del proveedor registrado.");
    }

    const nuevoProveedor = {
      ...datosProveedor,
      id_proveedor: respuesta.id_proveedor,
      estado_proveedor: "Activo",
    };

    setProveedores((anteriores) => [
      ...anteriores,
      nuevoProveedor,
    ]);

    setFormulario((anterior) => ({
      ...anterior,
      id_proveedor_adquisicion: String(respuesta.id_proveedor),
    }));

    setFormularioProveedor(proveedorInicial);
    setMostrarModalProveedor(false);

    mostrarMensaje(
      "Proveedor registrado y seleccionado correctamente.",
      "exito"
    );

  } catch (error) {
    mostrarMensaje(
      error.message || "No fue posible registrar el proveedor."
    );
  }
};

  // Abrir formulario.
  const abrirFormulario = () => {
  const generado = generarNumeroInventario();

  setFormulario({
    ...formularioInicial,
    numero_inventario: generado,
  });

  setMostrarModal(true);
  };

  // Cerrar formulario.
  const cerrarFormulario = () => {
    setMostrarModal(false);
    setFormulario({ ...formularioInicial });
    setFormularioProveedor({ ...proveedorInicial });

    setBusquedaTipoActivo("");
    setMostrarListaTipos(false);

    setBusquedaDepartamento("");
    setMostrarListaDepartamentos(false);

    setBusquedaUbicacion("");
    setMostrarListaUbicaciones(false);

    setActivoEditando(null);
  };


  // Capturar cambios del formulario.
  const manejarCambio = (e) => {
    const { name, value } = e.target;

    if (name === "id_tipo_activo") {
      setFormulario((anterior) => ({
        ...anterior,
        id_tipo_activo: value,
        tipo_equipo: "",
        sistema_operativo: "",
        procesador: "",
        memoria_ram: "",
        almacenamiento: "",
        direccion_ip: "",
        direccion_mac: "",
        tamano_pantalla: "",
        resolucion: "",
        tipo_lectura_codigo: "",
        tipo_conexion: "",
        consumible: "",
        tipo_impresion: "",
        color: "",
        imei: "",
        numero_telefonico: "",
        conectividad_movil: "",
        tipo_dispositivo_red: "",
        numero_puertos: "",
        velocidad_puertos: "",
        tipo_conexion_red: "",
        estandar_wifi: "",
        firmware: "",
        tipo_software: "",
        nombre_software: "",
        fabricante_software: "",
        version_software: "",
        tipo_licencia: "",
        clave_licencia: "",
        cantidad_licencias: "",
        licencias_asignadas: "",
        fecha_activacion: "",
        fecha_vencimiento: "",
        estado_licencia: "",
      }));

      return;
    }

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };


  // Obtener el nombre de una categoría.
  const obtenerNombreCategoria = (activo) => {
    const categoria = categorias.find(
      (item) =>
        String(item.id_tipo_activo) ===
        String(activo.id_tipo_activo)
    );

    return categoria?.categoria || activo.tipo_activo || "Sin categoría";
  };

  // Identificar la categoría seleccionada.
  const categoriaSeleccionada = categorias.find(
    (categoria) =>
      String(categoria.id_tipo_activo) ===
      String(formulario.id_tipo_activo)
  );

  const nombreCategoriaSeleccionada =
    categoriaSeleccionada?.categoria?.toLowerCase() || "";

  const nombreCategoriaNormalizado = nombreCategoriaSeleccionada
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const esComputadora =
    nombreCategoriaNormalizado.includes("computadora") ||
    nombreCategoriaNormalizado.includes("computo");

  const esTablet = nombreCategoriaNormalizado.includes("tablet");

  const esImpresora =
    nombreCategoriaNormalizado.includes("impresora");

  const esMonitor =
    nombreCategoriaNormalizado.includes("monitor");

  const esLectorCodigo =
    nombreCategoriaNormalizado.includes("lector") ||
    nombreCategoriaNormalizado.includes("codigo de barras");

  const esDispositivoMovil =
    nombreCategoriaNormalizado.includes("movil") ||
    nombreCategoriaNormalizado.includes("celular") ||
    nombreCategoriaNormalizado.includes("smartphone");

  const esEquipoRed =
    nombreCategoriaNormalizado.includes("red") ||
    nombreCategoriaNormalizado.includes("network");

  const esSoftware =
    nombreCategoriaNormalizado.includes("software") ||
    nombreCategoriaNormalizado.includes("licencia");

  // Guardar activo.
  const guardarActivo = async (e) => {
    e.preventDefault();

    const marcaFinal =
      formulario.marca === "OTRA"
        ? formulario.marca_personalizada.trim()
        : formulario.marca.trim();

    // Validar campos obligatorios.
    if (
      !formulario.id_tipo_activo ||
      !formulario.id_estado_activo ||
      !marcaFinal ||
      !formulario.modelo.trim()
    ) {
      mostrarMensaje(
        "Completa los campos obligatorios: tipo de activo, estado, marca y modelo."
      );
      return;
    }

    // Validar tipo de equipo.
    if ((esComputadora || esTablet) && !formulario.tipo_equipo) {
      mostrarMensaje("Selecciona el tipo de equipo.");
      return;
    }

    // Validar número de inventario duplicado.
    const inventarioDuplicado = equipos.some(
      (activo) =>
        activo.numero_inventario?.toLowerCase() ===
          formulario.numero_inventario.trim().toLowerCase() &&
        activo.id_activo !== activoEditando
    );

    if (inventarioDuplicado) {
      mostrarMensaje("Ese número de inventario ya está registrado.");
      return;
    }

    // Validar número de serie duplicado.
    if (formulario.numero_serie.trim()) {
      const serieDuplicada = equipos.some(
        (activo) =>
          activo.numero_serie &&
          activo.numero_serie.trim().toLowerCase() ===
            formulario.numero_serie.trim().toLowerCase() &&
          activo.id_activo !== activoEditando
      );

      if (serieDuplicada) {
        mostrarMensaje("Ese número de serie ya está registrado.");
        return;
      }
    }

    // Validar cantidades de licencias.
    const cantidadLicencias = Number(formulario.cantidad_licencias);
    const licenciasAsignadas = Number(formulario.licencias_asignadas);

    if (
      formulario.cantidad_licencias !== "" &&
      (!Number.isInteger(cantidadLicencias) ||
        cantidadLicencias < 0)
    ) {
      mostrarMensaje(
        "La cantidad de licencias debe ser un número entero válido."
      );
      return;
    }

    if (
      formulario.licencias_asignadas !== "" &&
      (!Number.isInteger(licenciasAsignadas) ||
        licenciasAsignadas < 0)
    ) {
      mostrarMensaje(
        "Las licencias asignadas deben ser un número entero válido."
      );
      return;
    }

    if (
      formulario.cantidad_licencias !== "" &&
      formulario.licencias_asignadas !== "" &&
      licenciasAsignadas > cantidadLicencias
    ) {
      mostrarMensaje(
        "Las licencias asignadas no pueden superar la cantidad disponible."
      );
      return;
    }

    // Buscar categoría seleccionada.
    const categoriaActual = categorias.find(
      (categoria) =>
        String(categoria.id_tipo_activo) ===
        String(formulario.id_tipo_activo)
    );

    if (!categoriaActual || !categoriaActual.habilitado) {
      mostrarMensaje("Selecciona una categoría habilitada.");
      return;
    }

    // Buscar estado seleccionado.
    const estadoActual = estadosActivos.find(
      (estado) =>
        String(estado.id_estado_activo) ===
        String(formulario.id_estado_activo)
    );

    if (!estadoActual || !estadoActual.habilitado) {
      mostrarMensaje("Selecciona un estado habilitado.");
      return;
    }

    // Preparar información del activo.
    const datosActivo = {
      ...formulario,
      id_tipo_activo: Number(formulario.id_tipo_activo),
      id_estado_activo: Number(formulario.id_estado_activo),
      id_proveedor_adquisicion:
        formulario.id_proveedor_adquisicion === ""
          ? ""
          : Number(formulario.id_proveedor_adquisicion),
      numero_inventario: formulario.numero_inventario.trim(),
      numero_serie: formulario.numero_serie.trim(),
      marca: marcaFinal,
      marca_personalizada: "",
      modelo: formulario.modelo.trim(),
      costo_adquisicion:
        formulario.costo_adquisicion === ""
          ? ""
          : Number(formulario.costo_adquisicion),
      tipo_activo: categoriaActual.categoria,
      estado_activo: estadoActual.nombre,
    };


    // Actualizar un activo existente en SQL Server.
    if (activoEditando !== null) {
      try {
        const respuesta = await actualizarActivo(activoEditando, {
          id_tipo_activo: datosActivo.id_tipo_activo,
          id_estado_activo: datosActivo.id_estado_activo,

          id_proveedor_adquisicion:
            datosActivo.id_proveedor_adquisicion === ""
              ? null
              : datosActivo.id_proveedor_adquisicion,

          numero_inventario: datosActivo.numero_inventario,
          numero_serie: datosActivo.numero_serie || null,
          marca: datosActivo.marca,
          modelo: datosActivo.modelo,
          fecha_adquisicion: datosActivo.fecha_adquisicion || null,

          costo_adquisicion:
            datosActivo.costo_adquisicion === ""
              ? null
              : datosActivo.costo_adquisicion,

          moneda: datosActivo.moneda || "MXN",
          numero_factura: datosActivo.numero_factura || null,
          fecha_baja: datosActivo.fecha_baja || null,
          motivo_baja: datosActivo.motivo_baja || null,
          observaciones: datosActivo.observaciones || null,
        });

        setEquipos((anteriores) =>
          anteriores.map((activo) =>
            String(activo.id_activo) === String(activoEditando)
              ? {
                  ...activo,
                  ...datosActivo,
                  proveedor:
                    proveedores.find(
                      (p) =>
                        String(p.id_proveedor) ===
                        String(datosActivo.id_proveedor_adquisicion)
                    )?.razon_social || null,
                }
              : activo
          )
        );

        setMostrarModal(false);
        setFormulario({ ...formularioInicial });
        setActivoEditando(null);

        mostrarMensaje(
          respuesta.mensaje || "Activo actualizado correctamente.",
          "exito"
        );

      } catch (error) {
        mostrarMensaje(
          error.message || "No fue posible actualizar el activo."
        );
      }

      return;
    }


    // Verificar usuario que registra.
    if (!usuario?.id_usuario) {
      mostrarMensaje(
        "No se identificó al usuario que registra el activo."
      );
      return;
    }


    // Registrar activo utilizando el proveedor seleccionado.
    try {
      const respuesta = await registrarActivo({
  id_tipo_activo: datosActivo.id_tipo_activo,
  id_estado_activo: datosActivo.id_estado_activo,

  id_proveedor_adquisicion:
    datosActivo.id_proveedor_adquisicion === ""
      ? null
      : datosActivo.id_proveedor_adquisicion,

  id_usuario_registro: usuario.id_usuario,
  numero_inventario: datosActivo.numero_inventario,
  numero_serie: datosActivo.numero_serie || null,
  marca: datosActivo.marca,
  modelo: datosActivo.modelo,

  fecha_adquisicion: datosActivo.fecha_adquisicion || null,
  costo_adquisicion:
    datosActivo.costo_adquisicion === ""
      ? null
      : datosActivo.costo_adquisicion,

  moneda: datosActivo.moneda || "MXN",
  numero_factura: datosActivo.numero_factura || null,
  fecha_baja: datosActivo.fecha_baja || null,
  motivo_baja: datosActivo.motivo_baja || null,
  observaciones: datosActivo.observaciones || null,
});

     setEquipos((anteriores) => [
  {
    ...datosActivo,
    id_activo: respuesta.id_activo,
    proveedor:
      proveedores.find(
        (p) =>
          String(p.id_proveedor) ===
          String(datosActivo.id_proveedor_adquisicion)
      )?.razon_social || null,
  },
  ...anteriores,
]);

      setMostrarModal(false);
      setFormulario({ ...formularioInicial });

      mostrarMensaje(
        respuesta.mensaje || "Activo registrado correctamente.",
        "exito"
      );
    } catch (error) {
      mostrarMensaje(
        error.message || "No fue posible registrar el activo."
      );
    }
  };

  // Editar activo.
  const editarActivo = (activo) => {
    const marcaRegistrada = activo.marca || "";
    const marcaExiste = marcasDisponibles.includes(marcaRegistrada);

    setFormulario({
      ...formularioInicial,
      ...activo,
      marca: marcaExiste ? marcaRegistrada : "OTRA",
      marca_personalizada: marcaExiste ? "" : marcaRegistrada,
      id_tipo_activo: String(activo.id_tipo_activo ?? ""),
      id_estado_activo: String(activo.id_estado_activo ?? ""),
      id_proveedor_adquisicion: String(
        activo.id_proveedor_adquisicion ?? ""
      ),
      id_sede: String(activo.id_sede ?? ""),
      id_departamento: String(activo.id_departamento ?? ""),
      id_ubicacion: String(activo.id_ubicacion ?? ""),
      costo_adquisicion:
        activo.costo_adquisicion === ""
          ? ""
          : String(activo.costo_adquisicion),
    });

    setBusquedaTipoActivo(obtenerNombreCategoria(activo));
    setMostrarListaTipos(false);
    setBusquedaDepartamento("");
    setMostrarListaDepartamentos(false);
    setBusquedaUbicacion("");
    setMostrarListaUbicaciones(false);

    setActivoEditando(activo.id_activo);
    setMostrarModal(true);
  };

// Dar de baja un activo sin eliminarlo de SQL Server.
const eliminarActivo = async (id_activo) => {
  const activo = equipos.find(
    (item) => String(item.id_activo) === String(id_activo)
  );

  if (!activo) {
    mostrarMensaje("No se encontró el activo.");
    return;
  }

  if (Number(activo.id_estado_activo) === 13) {
    mostrarMensaje("Este activo ya se encuentra dado de baja.");
    return;
  }

  const motivo = window.prompt(
    "Escribe el motivo por el que se dará de baja este activo:"
  );

  if (motivo === null) return;

  if (!motivo.trim()) {
    mostrarMensaje("Debes indicar el motivo de la baja.");
    return;
  }

  const confirmar = window.confirm(
    `¿Confirmas la baja del activo ${activo.numero_inventario}?`
  );

  if (!confirmar) return;

  const hoy = new Date();
  const fechaBaja = [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, "0"),
    String(hoy.getDate()).padStart(2, "0"),
  ].join("-");

  try {
    const respuesta = await actualizarActivo(id_activo, {
      id_tipo_activo: activo.id_tipo_activo,
      id_estado_activo: 13,
      id_proveedor_adquisicion:
        activo.id_proveedor_adquisicion || null,
      numero_inventario: activo.numero_inventario,
      numero_serie: activo.numero_serie || null,
      marca: activo.marca || null,
      modelo: activo.modelo || null,
      fecha_adquisicion: activo.fecha_adquisicion
        ? String(activo.fecha_adquisicion).slice(0, 10)
        : null,
      costo_adquisicion: activo.costo_adquisicion ?? null,
      moneda: activo.moneda || "MXN",
      numero_factura: activo.numero_factura || null,
      fecha_baja: fechaBaja,
      motivo_baja: motivo.trim(),
      observaciones: activo.observaciones || null,
    });

    setEquipos((anteriores) =>
      anteriores.map((item) =>
        String(item.id_activo) === String(id_activo)
          ? {
              ...item,
              id_estado_activo: 13,
              estado_activo: "Baja",
              fecha_baja: fechaBaja,
              motivo_baja: motivo.trim(),
            }
          : item
      )
    );

    setActivoDetalle(null);

    mostrarMensaje(
      respuesta.mensaje || "Activo dado de baja correctamente.",
      "exito"
    );

  } catch (error) {
    mostrarMensaje(
      error.message || "No fue posible dar de baja el activo."
    );
  }
};

  // Buscar activos.
  const activosFiltrados = equipos.filter((activo) => {
    const texto = busqueda.toLowerCase();

    return (
      (activo.numero_inventario || "").toLowerCase().includes(texto) ||
      (activo.numero_serie || "").toLowerCase().includes(texto) ||
      (activo.marca || "").toLowerCase().includes(texto) ||
      (activo.modelo || "").toLowerCase().includes(texto) ||
      (activo.tipo_equipo || "").toLowerCase().includes(texto)
    );
  });

  return (
    <div className="activos-container">
      {/* ENCABEZADO */}
      <div className="activos-header">
        <div>
          <h1>Inventario de activos</h1>
          <p>Administra y consulta los activos tecnológicos.</p>
        </div>

        <button
          type="button"
          className="btn-registrar"
          onClick={abrirFormulario}
        >
          + Registrar activo
        </button>
      </div>

      {/* BUSCADOR */}
      <div className="activos-filtros">
        <input
          type="text"
          placeholder="Buscar por inventario, serie, marca, modelo o tipo..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      {/* TABLA */}
      <div className="activos-tabla-contenedor">
        <table className="activos-tabla">
          <thead>
            <tr>
              <th>Número de inventario</th>
              <th>Tipo</th>
              <th>Marca</th>
              <th>Modelo</th>
              <th>Número de serie</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>

          <tbody>
            {activosFiltrados.length > 0 ? (
              activosFiltrados.map((activo) => (
                <tr key={activo.id_activo}>
                  <td>{activo.numero_inventario}</td>
                  <td>
                    {obtenerNombreCategoria(activo)}
                    {activo.tipo_equipo && ` · ${activo.tipo_equipo}`}
                  </td>
                  <td>{activo.marca}</td>
                  <td>{activo.modelo}</td>
                  <td>{activo.numero_serie || "—"}</td>
                  <td>{activo.estado_activo}</td>

                  <td className="acciones-activo">
                    <button
                      type="button"
                      onClick={() => setActivoDetalle(activo)}
                    >
                      Ver
                    </button>

                    <button
                      type="button"
                      onClick={() => editarActivo(activo)}
                    >
                      Editar
                    </button>

                    <button
                      type="button"
                      onClick={() => eliminarActivo(activo.id_activo)}
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="7" className="tabla-vacia">
                  {busqueda
                    ? "No se encontraron activos."
                    : "Todavía no hay activos registrados."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* FORMULARIO */}
      {mostrarModal && (
        <div className="modal-fondo">
          <div className="modal-activo">
            <div className="modal-encabezado">
              <h2>
                {activoEditando !== null
                  ? "Editar activo"
                  : "Registrar nuevo activo"}
              </h2>

              <button
                type="button"
                className="btn-cerrar-modal"
                onClick={cerrarFormulario}
              >
                X
              </button>
            </div>

            <form onSubmit={guardarActivo}>
              {/* INFORMACIÓN GENERAL */}
              <div className="formulario-seccion">
                <h3>Información general</h3>

                <div className="formulario-grid">
                  {/* TIPO DE ACTIVO */}
                  <div className="campo-formulario selector-tipo-activo">
                    <label>Tipo de activo *</label>

                    <input
                      type="text"
                      placeholder="Escribe para buscar un tipo..."
                      value={busquedaTipoActivo}
                      autoComplete="off"
                      required
                      onFocus={() => setMostrarListaTipos(true)}
                      onChange={(e) => {
                        const texto = e.target.value;

                        setBusquedaTipoActivo(texto);
                        setMostrarListaTipos(true);

                        manejarCambio({
                          target: {
                            name: "id_tipo_activo",
                            value: "",
                          },
                        });
                      }}
                    />

                    {mostrarListaTipos && (
                      <div className="lista-tipos-activo">
                        {categorias
                          .filter(
                            (categoria) =>
                              categoria.habilitado &&
                              categoria.categoria
                                .toLowerCase()
                                .includes(
                                  busquedaTipoActivo.toLowerCase()
                                )
                          )
                          .map((categoria) => (
                            <button
                              type="button"
                              key={categoria.id_tipo_activo}
                              onClick={() => {
                                setBusquedaTipoActivo(
                                  categoria.categoria
                                );

                                setMostrarListaTipos(false);

                                manejarCambio({
                                  target: {
                                    name: "id_tipo_activo",
                                    value: String(
                                      categoria.id_tipo_activo
                                    ),
                                  },
                                });
                              }}
                            >
                              {categoria.categoria}
                            </button>
                          ))}

                        {categorias.filter(
                          (categoria) =>
                            categoria.habilitado &&
                            categoria.categoria
                              .toLowerCase()
                              .includes(
                                busquedaTipoActivo.toLowerCase()
                              )
                        ).length === 0 && (
                          <p>No se encontraron tipos de activo.</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* TIPO DE EQUIPO */}
                  {(esComputadora || esTablet) && (
                    <div className="campo-formulario">
                      <label>Tipo de equipo *</label>

                      <select
                        name="tipo_equipo"
                        value={formulario.tipo_equipo}
                        onChange={manejarCambio}
                        required
                      >
                        <option value="">Selecciona un tipo</option>

                        {esComputadora && (
                          <>
                            <option value="Escritorio">
                              Computadora de escritorio
                            </option>
                            <option value="Laptop">Laptop</option>
                            <option value="MacBook">MacBook</option>
                            <option value="iMac">iMac</option>
                            <option value="Mac mini">Mac mini</option>
                          </>
                        )}

                        {esTablet && (
                          <>
                            <option value="iPad">iPad</option>
                            <option value="Tablet Android">
                              Tablet Android
                            </option>
                            <option value="Otra tablet">
                              Otra tablet
                            </option>
                          </>
                        )}
                      </select>
                    </div>
                  )}

                  {/* ESTADO */}
                  <div className="campo-formulario">
                    <label>Estado del activo *</label>

                    <select
                      name="id_estado_activo"
                      value={formulario.id_estado_activo}
                      onChange={manejarCambio}
                      required
                    >
                      <option value="">Selecciona un estado</option>

                      {estadosActivos
                        .filter((estado) => estado.habilitado)
                        .map((estado) => (
                          <option
                            key={estado.id_estado_activo}
                            value={estado.id_estado_activo}
                          >
                            {estado.nombre}
                          </option>
                        ))}
                    </select>
                  </div>
                        {/* PROVEEDOR DE ADQUISICIÓN */}
<div className="campo-formulario">
  <label>Proveedor de adquisición</label>

  <select
    name="id_proveedor_adquisicion"
    value={formulario.id_proveedor_adquisicion}
    onChange={manejarCambio}
  >
    <option value="">Sin proveedor / Selecciona</option>

    {proveedores
      .filter(
        (proveedor) =>
          String(proveedor.estado_proveedor).toLowerCase() === "activo"
      )
      .map((proveedor) => (
        <option
          key={proveedor.id_proveedor}
          value={proveedor.id_proveedor}
        >
          {proveedor.razon_social}
        </option>
      ))}
  </select>

  <button
    type="button"
    className="btn-guardar"
    onClick={() => {
      setFormularioProveedor(proveedorInicial);
      setMostrarModalProveedor(true);
    }}
  >
    + Registrar nuevo proveedor
  </button>
</div>

                  {/* NÚMERO DE SERIE */}
                  <div className="campo-formulario">
                    <label>Número de serie</label>

                    <input
                      type="text"
                      name="numero_serie"
                      value={formulario.numero_serie}
                      onChange={manejarCambio}
                      placeholder="Número de serie"
                    />
                  </div>

                  {/* MARCA */}
                  <div className="campo-formulario">
                    <label>Marca *</label>

                    <select
                      name="marca"
                      value={formulario.marca}
                      onChange={manejarCambio}
                      required
                    >
                      <option value="">Selecciona una marca</option>

                      {marcasDisponibles.map((marca) => (
                        <option key={marca} value={marca}>
                          {marca}
                        </option>
                      ))}

                      <option value="OTRA">Otra marca</option>
                    </select>
                  </div>

                  {/* MARCA PERSONALIZADA */}
                  {formulario.marca === "OTRA" && (
                    <div className="campo-formulario">
                      <label>Escribe la marca *</label>

                      <input
                        type="text"
                        name="marca_personalizada"
                        value={formulario.marca_personalizada}
                        onChange={manejarCambio}
                        placeholder="Escribe el nombre de la marca"
                        maxLength={100}
                        required
                      />
                    </div>
                  )}

                  {/* MODELO */}
                  <div className="campo-formulario">
                    <label>Modelo *</label>

                    <input
                      type="text"
                      name="modelo"
                      value={formulario.modelo}
                      onChange={manejarCambio}
                      placeholder="Modelo del activo"
                      maxLength={100}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* UBICACIÓN DEL ACTIVO */}
              <div className="formulario-seccion">
                <h3>Ubicación del activo</h3>

                <div className="formulario-grid">
                  {/* SEDE */}
                  <div className="campo-formulario">
                    <label>Sede</label>

                    <select
                      name="id_sede"
                      value={formulario.id_sede}
                      onChange={(e) => {
                        const nuevaSede = e.target.value;

                        setFormulario((prev) => ({
                          ...prev,
                          id_sede: nuevaSede,
                          id_ubicacion: "",
                        }));

                        setBusquedaUbicacion("");
                        setMostrarListaUbicaciones(false);
                      }}
                    >
                      <option value="">Selecciona una sede</option>

                      {sedesInventario.map((sede) => (
                        <option
                          key={sede.id_sede}
                          value={sede.id_sede}
                        >
                          {sede.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* DEPARTAMENTO */}
                  <div className="campo-formulario selector-tipo-activo">
                    <label>Departamento</label>

                    <input
                      type="text"
                      placeholder="Escribe para buscar un departamento..."
                      value={
                        busquedaDepartamento ||
                        departamentosInventario.find(
                          (departamento) =>
                            String(departamento.id_departamento) ===
                            String(formulario.id_departamento)
                        )?.nombre ||
                        ""
                      }
                      autoComplete="off"
                      onFocus={() =>
                        setMostrarListaDepartamentos(true)
                      }
                      onChange={(e) => {
                        setBusquedaDepartamento(e.target.value);
                        setMostrarListaDepartamentos(true);

                        setFormulario((prev) => ({
                          ...prev,
                          id_departamento: "",
                        }));
                      }}
                    />

                    {mostrarListaDepartamentos && (
                      <div className="lista-tipos-activo">
                        {departamentosInventario
                          .filter((departamento) =>
                            departamento.nombre
                              .toLowerCase()
                              .includes(
                                busquedaDepartamento.toLowerCase()
                              )
                          )
                          .map((departamento) => (
                            <button
                              type="button"
                              key={departamento.id_departamento}
                              onClick={() => {
                                setFormulario((prev) => ({
                                  ...prev,
                                  id_departamento: String(
                                    departamento.id_departamento
                                  ),
                                }));

                                setBusquedaDepartamento(
                                  departamento.nombre
                                );

                                setMostrarListaDepartamentos(false);
                              }}
                            >
                              {departamento.nombre}
                            </button>
                          ))}

                        {departamentosInventario.filter(
                          (departamento) =>
                            departamento.nombre
                              .toLowerCase()
                              .includes(
                                busquedaDepartamento.toLowerCase()
                              )
                        ).length === 0 && (
                          <p>No se encontraron departamentos.</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* UBICACIÓN ESPECÍFICA */}
                  <div className="campo-formulario selector-tipo-activo">
                    <label>Ubicación específica</label>

                    <input
                      type="text"
                      placeholder={
                        formulario.id_sede
                          ? "Escribe para buscar una ubicación..."
                          : "Primero selecciona una sede"
                      }
                      value={
                        busquedaUbicacion ||
                        ubicacionesInventario.find(
                          (ubicacion) =>
                            String(ubicacion.id_ubicacion) ===
                            String(formulario.id_ubicacion)
                        )?.nombre ||
                        ""
                      }
                      autoComplete="off"
                      disabled={!formulario.id_sede}
                      onFocus={() =>
                        setMostrarListaUbicaciones(true)
                      }
                      onChange={(e) => {
                        setBusquedaUbicacion(e.target.value);
                        setMostrarListaUbicaciones(true);

                        setFormulario((prev) => ({
                          ...prev,
                          id_ubicacion: "",
                        }));
                      }}
                    />

                    {mostrarListaUbicaciones &&
                      formulario.id_sede && (
                        <div className="lista-tipos-activo">
                          {ubicacionesInventario
                            .filter(
                              (ubicacion) =>
                                String(ubicacion.id_sede) ===
                                  String(formulario.id_sede) &&
                                ubicacion.nombre
                                  .toLowerCase()
                                  .includes(
                                    busquedaUbicacion.toLowerCase()
                                  )
                            )
                            .map((ubicacion) => (
                              <button
                                type="button"
                                key={ubicacion.id_ubicacion}
                                onClick={() => {
                                  setFormulario((prev) => ({
                                    ...prev,
                                    id_ubicacion: String(
                                      ubicacion.id_ubicacion
                                    ),
                                  }));

                                  setBusquedaUbicacion(
                                    ubicacion.nombre
                                  );

                                  setMostrarListaUbicaciones(false);
                                }}
                              >
                                {ubicacion.nombre}
                              </button>
                            ))}

                          {ubicacionesInventario.filter(
                            (ubicacion) =>
                              String(ubicacion.id_sede) ===
                                String(formulario.id_sede) &&
                              ubicacion.nombre
                                .toLowerCase()
                                .includes(
                                  busquedaUbicacion.toLowerCase()
                                )
                          ).length === 0 && (
                            <p>No se encontraron ubicaciones.</p>
                          )}
                        </div>
                      )}
                  </div>
                </div>
              </div>

              {/* COMPUTADORAS Y TABLETS */}
              {(esComputadora || esTablet) && (
                <div className="formulario-seccion">
                  <h3>
                    {esTablet
                      ? "Características técnicas de la tablet"
                      : "Características técnicas de la computadora"}
                  </h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Sistema operativo</label>
                      <input
                        type="text"
                        name="sistema_operativo"
                        value={formulario.sistema_operativo}
                        onChange={manejarCambio}
                        placeholder="Ej. Windows 11, macOS, iPadOS"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Procesador</label>
                      <input
                        type="text"
                        name="procesador"
                        value={formulario.procesador}
                        onChange={manejarCambio}
                        placeholder="Ej. Intel Core i5 o Apple M3"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Memoria RAM</label>
                      <input
                        type="text"
                        name="memoria_ram"
                        value={formulario.memoria_ram}
                        onChange={manejarCambio}
                        placeholder="Ej. 16 GB"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Almacenamiento</label>
                      <input
                        type="text"
                        name="almacenamiento"
                        value={formulario.almacenamiento}
                        onChange={manejarCambio}
                        placeholder="Ej. SSD 512 GB"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Dirección IP</label>
                      <input
                        type="text"
                        name="direccion_ip"
                        value={formulario.direccion_ip}
                        onChange={manejarCambio}
                        placeholder="Ej. 192.168.1.100"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Dirección MAC</label>
                      <input
                        type="text"
                        name="direccion_mac"
                        value={formulario.direccion_mac}
                        onChange={manejarCambio}
                        placeholder="Dirección MAC del equipo"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* IMPRESORAS */}
              {esImpresora && (
                <div className="formulario-seccion">
                  <h3>Características de la impresora</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Dirección IP</label>
                      <input
                        type="text"
                        name="direccion_ip"
                        value={formulario.direccion_ip}
                        onChange={manejarCambio}
                        placeholder="Ej. 192.168.1.100"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Consumible</label>
                      <input
                        type="text"
                        name="consumible"
                        value={formulario.consumible}
                        onChange={manejarCambio}
                        placeholder="Ej. Tóner HP 58A"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Tipo de impresión</label>
                      <select
                        name="tipo_impresion"
                        value={formulario.tipo_impresion}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Láser">Láser</option>
                        <option value="Inyección de tinta">
                          Inyección de tinta
                        </option>
                        <option value="Térmica">Térmica</option>
                        <option value="Matriz de puntos">
                          Matriz de puntos
                        </option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Color de impresión</label>
                      <select
                        name="color"
                        value={formulario.color}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Color">Color</option>
                        <option value="Blanco y negro">
                          Blanco y negro
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* MONITORES */}
              {esMonitor && (
                <div className="formulario-seccion">
                  <h3>Características del monitor</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Tamaño de pantalla</label>
                      <input
                        type="text"
                        name="tamano_pantalla"
                        value={formulario.tamano_pantalla}
                        onChange={manejarCambio}
                        placeholder="Ej. 24 pulgadas"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Resolución</label>
                      <input
                        type="text"
                        name="resolucion"
                        value={formulario.resolucion}
                        onChange={manejarCambio}
                        placeholder="Ej. 1920 x 1080"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* LECTORES DE CÓDIGO DE BARRAS */}
              {esLectorCodigo && (
                <div className="formulario-seccion">
                  <h3>Características del lector de código de barras</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Tipo de lectura</label>
                      <select
                        name="tipo_lectura_codigo"
                        value={formulario.tipo_lectura_codigo}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="1D">Código de barras 1D</option>
                        <option value="2D">Código 2D / QR</option>
                        <option value="1D y 2D">Código 1D y 2D</option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Tipo de conexión</label>
                      <select
                        name="tipo_conexion"
                        value={formulario.tipo_conexion}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Bluetooth">Bluetooth</option>
                        <option value="USB">USB</option>
                        <option value="Receptor inalámbrico 2.4 GHz">
                          Receptor inalámbrico 2.4 GHz
                        </option>
                        <option value="Cable USB y Bluetooth">
                          Cable USB y Bluetooth
                        </option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* DISPOSITIVOS MÓVILES */}
              {esDispositivoMovil && (
                <div className="formulario-seccion">
                  <h3>Características del dispositivo móvil</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Sistema operativo</label>
                      <input
                        type="text"
                        name="sistema_operativo"
                        value={formulario.sistema_operativo}
                        onChange={manejarCambio}
                        placeholder="Ej. Android 15 o iOS 18"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Memoria RAM</label>
                      <input
                        type="text"
                        name="memoria_ram"
                        value={formulario.memoria_ram}
                        onChange={manejarCambio}
                        placeholder="Ej. 8 GB"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Almacenamiento</label>
                      <input
                        type="text"
                        name="almacenamiento"
                        value={formulario.almacenamiento}
                        onChange={manejarCambio}
                        placeholder="Ej. 128 GB"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>IMEI</label>
                      <input
                        type="text"
                        name="imei"
                        value={formulario.imei}
                        onChange={manejarCambio}
                        placeholder="Número IMEI del dispositivo"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Número telefónico</label>
                      <input
                        type="tel"
                        name="numero_telefonico"
                        value={formulario.numero_telefonico}
                        onChange={manejarCambio}
                        placeholder="Número de la línea asignada"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Conectividad móvil</label>
                      <select
                        name="conectividad_movil"
                        value={formulario.conectividad_movil}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Wi-Fi">Wi-Fi</option>
                        <option value="4G">4G</option>
                        <option value="5G">5G</option>
                        <option value="Wi-Fi y 4G">Wi-Fi y 4G</option>
                        <option value="Wi-Fi y 5G">Wi-Fi y 5G</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* EQUIPOS DE RED */}
              {esEquipoRed && (
                <div className="formulario-seccion">
                  <h3>Características técnicas del equipo de red</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Tipo de dispositivo</label>
                      <select
                        name="tipo_dispositivo_red"
                        value={formulario.tipo_dispositivo_red}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Switch">Switch</option>
                        <option value="Router">Router</option>
                        <option value="Access Point">Access Point</option>
                        <option value="Firewall">Firewall</option>
                        <option value="Convertidor de medios">
                          Convertidor de medios
                        </option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Dirección IP</label>
                      <input
                        type="text"
                        name="direccion_ip"
                        value={formulario.direccion_ip}
                        onChange={manejarCambio}
                        placeholder="Ej. 192.168.1.10"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Dirección MAC</label>
                      <input
                        type="text"
                        name="direccion_mac"
                        value={formulario.direccion_mac}
                        onChange={manejarCambio}
                        placeholder="Ej. 00:1A:2B:3C:4D:5E"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Número de puertos</label>
                      <input
                        type="number"
                        name="numero_puertos"
                        value={formulario.numero_puertos}
                        onChange={manejarCambio}
                        min="0"
                        placeholder="Ej. 24"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Velocidad de puertos</label>
                      <input
                        type="text"
                        name="velocidad_puertos"
                        value={formulario.velocidad_puertos}
                        onChange={manejarCambio}
                        placeholder="Ej. 1 Gbps"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Tipo de conexión</label>
                      <select
                        name="tipo_conexion_red"
                        value={formulario.tipo_conexion_red}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Ethernet">Ethernet</option>
                        <option value="Fibra óptica">Fibra óptica</option>
                        <option value="Inalámbrica">Inalámbrica</option>
                        <option value="Ethernet y fibra óptica">
                          Ethernet y fibra óptica
                        </option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Estándar Wi-Fi</label>
                      <select
                        name="estandar_wifi"
                        value={formulario.estandar_wifi}
                        onChange={manejarCambio}
                      >
                        <option value="">No aplica / Selecciona</option>
                        <option value="Wi-Fi 4">Wi-Fi 4</option>
                        <option value="Wi-Fi 5">Wi-Fi 5</option>
                        <option value="Wi-Fi 6">Wi-Fi 6</option>
                        <option value="Wi-Fi 6E">Wi-Fi 6E</option>
                        <option value="Wi-Fi 7">Wi-Fi 7</option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Firmware</label>
                      <input
                        type="text"
                        name="firmware"
                        value={formulario.firmware}
                        onChange={manejarCambio}
                        placeholder="Ej. Versión 2.1.0"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* SOFTWARE Y LICENCIAMIENTO */}
              {esSoftware && (
                <div className="formulario-seccion">
                  <h3>Información de software y licenciamiento</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label>Tipo de software</label>
                      <select
                        name="tipo_software"
                        value={formulario.tipo_software}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Sistema operativo">
                          Sistema operativo
                        </option>
                        <option value="Ofimática">Ofimática</option>
                        <option value="Antivirus">Antivirus</option>
                        <option value="Aplicación empresarial">
                          Aplicación empresarial
                        </option>
                        <option value="Diseño y edición">
                          Diseño y edición
                        </option>
                        <option value="Otro">Otro</option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Nombre del software</label>
                      <input
                        type="text"
                        name="nombre_software"
                        value={formulario.nombre_software}
                        onChange={manejarCambio}
                        placeholder="Ej. Microsoft Office 2021"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Fabricante</label>
                      <input
                        type="text"
                        name="fabricante_software"
                        value={formulario.fabricante_software}
                        onChange={manejarCambio}
                        placeholder="Ej. Microsoft"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Versión</label>
                      <input
                        type="text"
                        name="version_software"
                        value={formulario.version_software}
                        onChange={manejarCambio}
                        placeholder="Ej. Office 2021"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Tipo de licencia</label>
                      <select
                        name="tipo_licencia"
                        value={formulario.tipo_licencia}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Perpetua">Perpetua</option>
                        <option value="Suscripción">Suscripción</option>
                        <option value="OEM">OEM</option>
                        <option value="Por volumen">Por volumen</option>
                        <option value="Gratuita">Gratuita</option>
                        <option value="Prueba">Prueba</option>
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Clave de licencia</label>
                      <input
                        type="text"
                        name="clave_licencia"
                        value={formulario.clave_licencia}
                        onChange={manejarCambio}
                        placeholder="Clave o identificador de licencia"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Cantidad de licencias</label>
                      <input
                        type="number"
                        name="cantidad_licencias"
                        value={formulario.cantidad_licencias}
                        onChange={manejarCambio}
                        min="0"
                        step="1"
                        placeholder="Ej. 25"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Licencias asignadas</label>
                      <input
                        type="number"
                        name="licencias_asignadas"
                        value={formulario.licencias_asignadas}
                        onChange={manejarCambio}
                        min="0"
                        step="1"
                        placeholder="Ej. 18"
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Fecha de activación</label>
                      <input
                        type="date"
                        name="fecha_activacion"
                        value={formulario.fecha_activacion}
                        onChange={manejarCambio}
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Fecha de vencimiento</label>
                      <input
                        type="date"
                        name="fecha_vencimiento"
                        value={formulario.fecha_vencimiento}
                        onChange={manejarCambio}
                      />
                    </div>

                    <div className="campo-formulario">
                      <label>Estado de la licencia</label>
                      <select
                        name="estado_licencia"
                        value={formulario.estado_licencia}
                        onChange={manejarCambio}
                      >
                        <option value="">Selecciona una opción</option>
                        <option value="Activa">Activa</option>
                        <option value="Por vencer">Por vencer</option>
                        <option value="Vencida">Vencida</option>
                        <option value="Suspendida">Suspendida</option>
                        <option value="Sin activar">Sin activar</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* INFORMACIÓN DE ADQUISICIÓN */}
              <div className="formulario-seccion">
                <h3>Información de adquisición</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label>Fecha de adquisición</label>
                    <input
                      type="date"
                      name="fecha_adquisicion"
                      value={formulario.fecha_adquisicion}
                      onChange={manejarCambio}
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Costo de adquisición</label>
                    <input
                      type="number"
                      name="costo_adquisicion"
                      value={formulario.costo_adquisicion}
                      onChange={manejarCambio}
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Moneda</label>
                    <select
                      name="moneda"
                      value={formulario.moneda}
                      onChange={manejarCambio}
                    >
                      <option value="MXN">MXN</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>

                  <div className="campo-formulario">
                    <label>Número de factura</label>
                    <input
                      type="text"
                      name="numero_factura"
                      value={formulario.numero_factura}
                      onChange={manejarCambio}
                    />
                  </div>
                </div>
              </div>

              {/* INFORMACIÓN DE BAJA */}
              <div className="formulario-seccion">
                <h3>Información de baja</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label>Fecha de baja</label>
                    <input
                      type="date"
                      name="fecha_baja"
                      value={formulario.fecha_baja}
                      onChange={manejarCambio}
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Motivo de baja</label>
                    <input
                      type="text"
                      name="motivo_baja"
                      value={formulario.motivo_baja}
                      onChange={manejarCambio}
                    />
                  </div>

                  <div className="campo-formulario campo-completo">
                    <label>Observaciones</label>
                    <textarea
                      name="observaciones"
                      value={formulario.observaciones}
                      onChange={manejarCambio}
                      rows="3"
                      placeholder="Información adicional del activo..."
                    />
                  </div>
                </div>
              </div>

              {/* BOTONES */}
              <div className="modal-acciones">
                <button
                  type="button"
                  className="btn-cancelar"
                  onClick={cerrarFormulario}
                >
                  Cancelar
                </button>

                <button type="submit" className="btn-guardar">
                  {activoEditando !== null
                    ? "Guardar cambios"
                    : "Guardar activo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA REGISTRAR PROVEEDOR */}
      {mostrarModalProveedor && (
        <div
          className="modal-fondo"
          onClick={() => setMostrarModalProveedor(false)}
        >
          <div
            className="modal-activo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-encabezado">
              <h2>Registrar proveedor</h2>

              <button
                type="button"
                className="btn-cerrar-modal"
                onClick={() => setMostrarModalProveedor(false)}
              >
                X
              </button>
            </div>

            <form onSubmit={guardarProveedorDesdeActivo}>
              <div className="formulario-seccion">
                <h3>Información del proveedor</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label>Razón social *</label>
                    <input
                      type="text"
                      value={formularioProveedor.razon_social}
                      onChange={(e) =>
                        setFormularioProveedor((anterior) => ({
                          ...anterior,
                          razon_social: e.target.value,
                        }))
                      }
                      maxLength="200"
                      required
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>RFC</label>
                    <input
                      type="text"
                      value={formularioProveedor.rfc}
                      onChange={(e) =>
                        setFormularioProveedor((anterior) => ({
                          ...anterior,
                          rfc: e.target.value,
                        }))
                      }
                      maxLength="13"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Contacto</label>
                    <input
                      type="text"
                      value={formularioProveedor.contacto}
                      onChange={(e) =>
                        setFormularioProveedor((anterior) => ({
                          ...anterior,
                          contacto: e.target.value,
                        }))
                      }
                      maxLength="150"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Teléfono</label>
                    <input
                      type="text"
                      value={formularioProveedor.telefono}
                      onChange={(e) =>
                        setFormularioProveedor((anterior) => ({
                          ...anterior,
                          telefono: e.target.value,
                        }))
                      }
                      maxLength="30"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Correo electrónico</label>
                    <input
                      type="email"
                      value={formularioProveedor.correo}
                      onChange={(e) =>
                        setFormularioProveedor((anterior) => ({
                          ...anterior,
                          correo: e.target.value,
                        }))
                      }
                      maxLength="254"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Dirección</label>
                    <input
                      type="text"
                      value={formularioProveedor.direccion}
                      onChange={(e) =>
                        setFormularioProveedor((anterior) => ({
                          ...anterior,
                          direccion: e.target.value,
                        }))
                      }
                      maxLength="300"
                    />
                  </div>
                </div>
              </div>

              <div className="modal-acciones">
                <button
                  type="button"
                  className="btn-cancelar"
                  onClick={() => setMostrarModalProveedor(false)}
                >
                  Cancelar
                </button>

                <button type="submit" className="btn-guardar">
                  Guardar proveedor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETALLE DEL ACTIVO */}
      {activoDetalle && (
        <div
          className="modal-fondo"
          onClick={() => setActivoDetalle(null)}
        >
          <div
            className="modal-activo"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-encabezado">
              <h2>Detalle del activo</h2>

              <button
                type="button"
                className="btn-cerrar-modal"
                onClick={() => setActivoDetalle(null)}
              >
                X
              </button>
            </div>

            {/* INFORMACIÓN GENERAL */}
            <div className="formulario-seccion">
              <h3>Información general</h3>

              <p>
                <strong>Inventario:</strong>{" "}
                {activoDetalle.numero_inventario}
              </p>

              <p>
                <strong>Tipo:</strong>{" "}
                {obtenerNombreCategoria(activoDetalle)}
              </p>

              {activoDetalle.tipo_equipo && (
                <p>
                  <strong>Tipo de equipo:</strong>{" "}
                  {activoDetalle.tipo_equipo}
                </p>
              )}

              <p>
                <strong>Estado:</strong>{" "}
                {activoDetalle.estado_activo}
              </p>

              <p>
                <strong>Marca:</strong> {activoDetalle.marca}
              </p>

              <p>
                <strong>Modelo:</strong> {activoDetalle.modelo}
              </p>

              <p>
                <strong>Serie:</strong>{" "}
                {activoDetalle.numero_serie || "—"}
              </p>

              <p>
                <strong>ID del proveedor:</strong>{" "}
                {activoDetalle.id_proveedor_adquisicion || "—"}
              </p>
            </div>

            {/* UBICACIÓN */}
            <div className="formulario-seccion">
              <h3>Ubicación del activo</h3>

              <p>
                <strong>Sede:</strong>{" "}
                {sedesInventario.find(
                  (sede) =>
                    String(sede.id_sede) ===
                    String(activoDetalle.id_sede)
                )?.nombre || "—"}
              </p>

              <p>
                <strong>Departamento:</strong>{" "}
                {departamentosInventario.find(
                  (departamento) =>
                    String(departamento.id_departamento) ===
                    String(activoDetalle.id_departamento)
                )?.nombre || "—"}
              </p>

              <p>
                <strong>Ubicación:</strong>{" "}
                {ubicacionesInventario.find(
                  (ubicacion) =>
                    String(ubicacion.id_ubicacion) ===
                    String(activoDetalle.id_ubicacion)
                )?.nombre || "—"}
              </p>
            </div>

            {/* CARACTERÍSTICAS TÉCNICAS */}
            <div className="formulario-seccion">
              <h3>Características técnicas</h3>

              {[
                ["Sistema operativo", "sistema_operativo"],
                ["Procesador", "procesador"],
                ["Memoria RAM", "memoria_ram"],
                ["Almacenamiento", "almacenamiento"],
                ["Dirección IP", "direccion_ip"],
                ["Dirección MAC", "direccion_mac"],
                ["Tamaño de pantalla", "tamano_pantalla"],
                ["Resolución", "resolucion"],
                ["Tipo de lectura", "tipo_lectura_codigo"],
                ["Tipo de conexión", "tipo_conexion"],
                ["Consumible", "consumible"],
                ["Tipo de impresión", "tipo_impresion"],
                ["Color", "color"],
                ["IMEI", "imei"],
                ["Número telefónico", "numero_telefonico"],
                ["Conectividad móvil", "conectividad_movil"],
                ["Tipo de dispositivo de red", "tipo_dispositivo_red"],
                ["Número de puertos", "numero_puertos"],
                ["Velocidad de puertos", "velocidad_puertos"],
                ["Tipo de conexión de red", "tipo_conexion_red"],
                ["Estándar Wi-Fi", "estandar_wifi"],
                ["Firmware", "firmware"],
              ].map(([etiqueta, campo]) =>
                activoDetalle[campo] !== "" &&
                activoDetalle[campo] != null ? (
                  <p key={campo}>
                    <strong>{etiqueta}:</strong>{" "}
                    {activoDetalle[campo]}
                  </p>
                ) : null
              )}
            </div>

            {/* SOFTWARE Y LICENCIAMIENTO */}
            <div className="formulario-seccion">
              <h3>Software y licenciamiento</h3>

              {[
                ["Tipo de software", "tipo_software"],
                ["Nombre del software", "nombre_software"],
                ["Fabricante", "fabricante_software"],
                ["Versión", "version_software"],
                ["Tipo de licencia", "tipo_licencia"],
                ["Clave de licencia", "clave_licencia"],
                ["Cantidad de licencias", "cantidad_licencias"],
                ["Licencias asignadas", "licencias_asignadas"],
                ["Fecha de activación", "fecha_activacion"],
                ["Fecha de vencimiento", "fecha_vencimiento"],
                ["Estado de la licencia", "estado_licencia"],
              ].map(([etiqueta, campo]) =>
                activoDetalle[campo] !== "" &&
                activoDetalle[campo] != null ? (
                  <p key={campo}>
                    <strong>{etiqueta}:</strong>{" "}
                    {activoDetalle[campo]}
                  </p>
                ) : null
              )}
            </div>

            {/* SOFTWARE INSTALADO Y ASIGNADO */}
            <div className="formulario-seccion">
              <h3>Software instalado y asignado</h3>

              {(() => {
                const softwareDelEquipo = asignacionesSoftware.filter(
                  (asignacion) =>
                    asignacion.destino === "Equipo" &&
                    String(asignacion.equipoId) ===
                      String(activoDetalle.id_activo) &&
                    asignacion.estado === "Asignada"
                );

                if (softwareDelEquipo.length === 0) {
                  return (
                    <p>
                      Este equipo no tiene software ni licencias asignadas.
                    </p>
                  );
                }

                return softwareDelEquipo.map((asignacion) => (
                  <div key={asignacion.id}>
                    <p>
                      <strong>Software:</strong>{" "}
                      {asignacion.software}
                    </p>

                    <p>
                      <strong>Versión:</strong>{" "}
                      {asignacion.version}
                    </p>

                    <p>
                      <strong>Fecha de asignación:</strong>{" "}
                      {asignacion.fecha || "—"}
                    </p>

                    <p>
                      <strong>Estado:</strong>{" "}
                      {asignacion.estado}
                    </p>

                    <p>
                      <strong>Observaciones:</strong>{" "}
                      {asignacion.observaciones || "—"}
                    </p>

                    <hr />
                  </div>
                ));
              })()}
            </div>

            {/* ADQUISICIÓN */}
            <div className="formulario-seccion">
              <h3>Información de adquisición</h3>

              <p>
                <strong>Fecha de adquisición:</strong>{" "}
                {activoDetalle.fecha_adquisicion || "—"}
              </p>

              <p>
                <strong>Costo:</strong>{" "}
                {activoDetalle.costo_adquisicion !== ""
                  ? activoDetalle.costo_adquisicion
                  : "—"}{" "}
                {activoDetalle.moneda}
              </p>

              <p>
                <strong>Factura:</strong>{" "}
                {activoDetalle.numero_factura || "—"}
              </p>
            </div>
            {/* BAJA Y OBSERVACIONES */}
            <div className="formulario-seccion">
              <h3>Información de baja</h3>

              <p>
                <strong>Fecha de baja:</strong>{" "}
                {activoDetalle.fecha_baja || "—"}
              </p>

              <p>
                <strong>Motivo de baja:</strong>{" "}
                {activoDetalle.motivo_baja || "—"}
              </p>

              <p>
                <strong>Observaciones:</strong>{" "}
                {activoDetalle.observaciones || "—"}
              </p>
            </div>

            <div className="modal-acciones">
              <button
                type="button"
                className="btn-cancelar"
                onClick={() => setActivoDetalle(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AVISOS */}
      {mostrarAviso && (
        <div className="aviso-fondo">
          <div
            className={`aviso-ventana ${tipoMensaje}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="titulo-aviso"
          >
            <div className="aviso-icono">
              {tipoMensaje === "exito" ? "✓" : "!"}
            </div>

            <h2 id="titulo-aviso">
              {tipoMensaje === "exito"
                ? "Operación exitosa"
                : "No se pudo completar la operación"}
            </h2>

            <p>{mensaje}</p>

            <button
              type="button"
              onClick={() => setMostrarAviso(false)}
              autoFocus
            >
              Aceptar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Activos;
