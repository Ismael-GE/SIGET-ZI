
import { useState } from "react";
import {
  obtenerActivos,
  registrarActivo,
  actualizarActivo,
  actualizarEstadoActivo,
} from "../services/activosService";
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
  "ZEBRA", "ZHONE", "ZKT ECO", "ZKTECO",
];

const ESTADO_DISPONIBLE_ID = 7;
const ESTADO_BAJA_ID = 13;

const formularioInicial = {
  numero_inventario: "",
  id_tipo_activo: "",
  tipo_equipo: "",
  numero_serie: "",
  marca: "",
  marca_personalizada: "",
  modelo: "",

  sistema_operativo: "",
  procesador: "",
  memoria_ram: "",
  almacenamiento: "",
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

  id_proveedor_adquisicion: "",
  fecha_adquisicion: "",
  costo_adquisicion: "",
  moneda: "MXN",
  numero_factura: "",
  observaciones: "",
};

function normalizarTexto(valor = "") {
  return String(valor)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function esClasificacionDeSoftware(categoria) {
  const nombre = normalizarTexto(categoria?.categoria);

  return /software|licencia/.test(nombre);
}

function Activos({
  equipos = [],
  setEquipos,
  categorias = [],
  estadosActivos = [],
  asignacionesSoftware = [],
  usuario,
  proveedores = [],
}) {
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");
  const [activoEditando, setActivoEditando] = useState(null);
  const [activoDetalle, setActivoDetalle] = useState(null);
  const [busqueda, setBusqueda] = useState("");

  /*
   * Se muestran únicamente las clasificaciones habilitadas.
   * Software y licencias se administran en su propio módulo.
   */
  const categoriasDisponibles = categorias.filter(
    (categoria) =>
      (categoria.habilitado === true ||
        Number(categoria.habilitado) === 1) &&
      !esClasificacionDeSoftware(categoria)
  );

  const mostrarMensaje = (texto, tipo = "error") => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setMostrarAviso(true);
  };

  const generarNumeroInventario = () => {
    const numerosExistentes = equipos.map((activo) => {
      const coincidencia = activo.numero_inventario?.match(/^ZI-(\d+)$/i);
      return coincidencia ? Number(coincidencia[1]) : 0;
    });

    return `ZI-${String(Math.max(0, ...numerosExistentes) + 1).padStart(4, "0")}`;
  };

  const abrirFormulario = () => {
    setFormulario({
      ...formularioInicial,
      numero_inventario: generarNumeroInventario(),
    });

    setActivoEditando(null);
    setMostrarModal(true);
  };

  const cerrarFormulario = () => {
    setMostrarModal(false);
    setFormulario({ ...formularioInicial });
    setActivoEditando(null);
  };

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setFormulario((anterior) => ({
      ...anterior,
      [name]: value,
    }));
  };

  const obtenerCategoriaPorId = (id) =>
    categorias.find(
      (categoria) =>
        String(categoria.id_tipo_activo) === String(id)
    );

  const obtenerNombreCategoria = (activo) => {
    const categoria = obtenerCategoriaPorId(activo.id_tipo_activo);

    return (
      categoria?.categoria ||
      activo.tipo_activo ||
      activo.categoria ||
      "Sin clasificación"
    );
  };

  const obtenerDatosTecnicos = () => ({
    tipo_equipo: formulario.tipo_equipo || null,
    sistema_operativo: formulario.sistema_operativo || null,
    procesador: formulario.procesador || null,
    memoria_ram: formulario.memoria_ram || null,
    almacenamiento: formulario.almacenamiento || null,
    tamano_pantalla: formulario.tamano_pantalla || null,
    resolucion: formulario.resolucion || null,
    tipo_lectura_codigo: formulario.tipo_lectura_codigo || null,
    tipo_conexion: formulario.tipo_conexion || null,
    consumible: formulario.consumible || null,
    tipo_impresion: formulario.tipo_impresion || null,
    color: formulario.color || null,
    imei: formulario.imei || null,
    numero_telefonico: formulario.numero_telefonico || null,
    conectividad_movil: formulario.conectividad_movil || null,
    tipo_dispositivo_red: formulario.tipo_dispositivo_red || null,
    numero_puertos:
      formulario.numero_puertos === ""
        ? null
        : Number(formulario.numero_puertos),
    velocidad_puertos: formulario.velocidad_puertos || null,
    tipo_conexion_red: formulario.tipo_conexion_red || null,
    estandar_wifi: formulario.estandar_wifi || null,
    firmware: formulario.firmware || null,
  });

  const guardarActivo = async (e) => {
    e.preventDefault();

    const marcaFinal =
      formulario.marca === "OTRA"
        ? formulario.marca_personalizada.trim()
        : formulario.marca.trim();

    if (!formulario.id_tipo_activo) {
      mostrarMensaje("Selecciona la clasificación del inventario.");
      return;
    }

    const clasificacion = obtenerCategoriaPorId(
      formulario.id_tipo_activo
    );

    if (!clasificacion) {
      mostrarMensaje(
        "La clasificación seleccionada no existe en el catálogo de tipos de activo."
      );
      return;
    }

    if (
      clasificacion.habilitado === false ||
      Number(clasificacion.habilitado) === 0
    ) {
      mostrarMensaje(
        "La clasificación seleccionada está deshabilitada. Selecciona una clasificación habilitada."
      );
      return;
    }

    if (esClasificacionDeSoftware(clasificacion)) {
      mostrarMensaje(
        "El software y las licencias deben registrarse desde el módulo Software y licencias."
      );
      return;
    }

    if (!marcaFinal || !formulario.modelo.trim()) {
      mostrarMensaje(
        "Completa los campos obligatorios: marca y modelo."
      );
      return;
    }

    if (
      formulario.marca === "OTRA" &&
      !formulario.marca_personalizada.trim()
    ) {
      mostrarMensaje("Escribe la marca del activo.");
      return;
    }

    const nombreCategoria = normalizarTexto(
      clasificacion.categoria
    );

    const esComputadora =
      /laptop|pc|imac|mac|servidor|computo|computadora/.test(
        nombreCategoria
      );

    const esTablet = /ipad|tableta/.test(nombreCategoria);

    if (
      (esComputadora || esTablet) &&
      !formulario.tipo_equipo.trim()
    ) {
      mostrarMensaje(
        "Selecciona o describe el subtipo de equipo para esta computadora o tableta."
      );
      return;
    }

    const inventarioDuplicado = equipos.some(
      (activo) =>
        activo.numero_inventario?.toLowerCase() ===
          formulario.numero_inventario.trim().toLowerCase() &&
        String(activo.id_activo) !== String(activoEditando)
    );

    if (inventarioDuplicado) {
      mostrarMensaje("Ese número de inventario ya está registrado.");
      return;
    }

    if (formulario.numero_serie.trim()) {
      const serieDuplicada = equipos.some(
        (activo) =>
          activo.numero_serie &&
          activo.numero_serie.trim().toLowerCase() ===
            formulario.numero_serie.trim().toLowerCase() &&
          String(activo.id_activo) !== String(activoEditando)
      );

      if (serieDuplicada) {
        mostrarMensaje("Ese número de serie ya está registrado.");
        return;
      }
    }

    if (
      formulario.costo_adquisicion !== "" &&
      (!Number.isFinite(Number(formulario.costo_adquisicion)) ||
        Number(formulario.costo_adquisicion) < 0)
    ) {
      mostrarMensaje("El costo de adquisición debe ser un número válido.");
      return;
    }

    const estadoDisponible = estadosActivos.find(
      (estado) =>
        Number(estado.id_estado_activo) === ESTADO_DISPONIBLE_ID
    );

    if (activoEditando === null && !estadoDisponible) {
      mostrarMensaje(
        "No se encontró el estado Disponible (ID 7) en el catálogo de estados."
      );
      return;
    }

    if (activoEditando === null && !usuario?.id_usuario) {
      mostrarMensaje(
        "No se identificó al usuario que registra el activo."
      );
      return;
    }

    const proveedorSeleccionado =
      formulario.id_proveedor_adquisicion === ""
        ? null
        : Number(formulario.id_proveedor_adquisicion);

    const datosBase = {
      id_tipo_activo: Number(formulario.id_tipo_activo),
      id_proveedor_adquisicion: proveedorSeleccionado,
      numero_inventario: formulario.numero_inventario.trim(),
      numero_serie: formulario.numero_serie.trim() || null,
      marca: marcaFinal,
      modelo: formulario.modelo.trim(),
      fecha_adquisicion: formulario.fecha_adquisicion || null,
      costo_adquisicion:
        formulario.costo_adquisicion === ""
          ? null
          : Number(formulario.costo_adquisicion),
      moneda: formulario.moneda || "MXN",
      numero_factura: formulario.numero_factura.trim() || null,
      observaciones: formulario.observaciones.trim() || null,
      tipo_activo: clasificacion.categoria,
      ...obtenerDatosTecnicos(),
    };

    try {
      if (activoEditando !== null) {
        const respuesta = await actualizarActivo(
          activoEditando,
          datosBase
        );

        setEquipos((anteriores) =>
          anteriores.map((activo) =>
            String(activo.id_activo) === String(activoEditando)
              ? {
                  ...activo,
                  ...datosBase,
                  id_estado_activo: activo.id_estado_activo,
                  estado_activo: activo.estado_activo,
                  proveedor:
                    proveedores.find(
                      (p) =>
                        String(p.id_proveedor) ===
                        String(proveedorSeleccionado)
                    )?.razon_social || null,
                }
              : activo
          )
        );

        cerrarFormulario();

        mostrarMensaje(
          respuesta.mensaje || "Activo actualizado correctamente.",
          "exito"
        );

        return;
      }

      const respuesta = await registrarActivo({
        ...datosBase,
        id_estado_activo: ESTADO_DISPONIBLE_ID,
        id_usuario_registro: usuario.id_usuario,
      });

      setEquipos((anteriores) => [
        {
          ...datosBase,
          id_activo: respuesta.id_activo,
          id_estado_activo: ESTADO_DISPONIBLE_ID,
          estado_activo: estadoDisponible.nombre || "Disponible",
          proveedor:
            proveedores.find(
              (p) =>
                String(p.id_proveedor) ===
                String(proveedorSeleccionado)
            )?.razon_social || null,
        },
        ...anteriores,
      ]);

      cerrarFormulario();

      mostrarMensaje(
        respuesta.mensaje || "Activo registrado correctamente.",
        "exito"
      );
    } catch (error) {
      mostrarMensaje(
        error.message ||
          (activoEditando !== null
            ? "No fue posible actualizar el activo."
            : "No fue posible registrar el activo.")
      );
    }
  };

  const editarActivo = (activo) => {
    const marcaRegistrada = activo.marca || "";
    const marcaExiste = marcasDisponibles.includes(marcaRegistrada);

    setFormulario({
      ...formularioInicial,
      ...activo,
      id_tipo_activo: String(activo.id_tipo_activo ?? ""),
      marca: marcaExiste ? marcaRegistrada : "OTRA",
      marca_personalizada: marcaExiste ? "" : marcaRegistrada,
      id_proveedor_adquisicion: String(
        activo.id_proveedor_adquisicion ?? ""
      ),
      costo_adquisicion:
        activo.costo_adquisicion == null
          ? ""
          : String(activo.costo_adquisicion),
      numero_inventario: activo.numero_inventario || "",
    });

    setActivoEditando(activo.id_activo);
    setMostrarModal(true);
  };

  const eliminarActivo = async (id_activo) => {
    const activo = equipos.find(
      (item) => String(item.id_activo) === String(id_activo)
    );

    if (!activo) {
      mostrarMensaje("No se encontró el activo.");
      return;
    }

    if (Number(activo.id_estado_activo) === ESTADO_BAJA_ID) {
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
      `¿Confirmas la baja lógica del activo ${activo.numero_inventario}?`
    );

    if (!confirmar) return;

    const hoy = new Date();
    const fechaBaja = [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, "0"),
      String(hoy.getDate()).padStart(2, "0"),
    ].join("-");

    try {
      const respuesta = await actualizarEstadoActivo(
        id_activo,
        "Baja",
        {
          fecha_baja: fechaBaja,
          motivo_baja: motivo.trim(),
        }
      );

      setEquipos(await obtenerActivos());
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

  const activosFiltrados = equipos.filter((activo) => {
    const texto = normalizarTexto(busqueda);

    return (
      normalizarTexto(activo.numero_inventario).includes(texto) ||
      normalizarTexto(activo.numero_serie).includes(texto) ||
      normalizarTexto(activo.marca).includes(texto) ||
      normalizarTexto(activo.modelo).includes(texto) ||
      normalizarTexto(activo.tipo_equipo).includes(texto) ||
      normalizarTexto(obtenerNombreCategoria(activo)).includes(texto)
    );
  });

  const proveedorDetalle = (activo) =>
    proveedores.find(
      (proveedor) =>
        String(proveedor.id_proveedor) ===
        String(activo.id_proveedor_adquisicion)
    )?.razon_social || "Sin proveedor";

  const softwareDelActivo = (activo) =>
    asignacionesSoftware.filter(
      (asignacion) =>
        asignacion.destino === "Equipo" &&
        String(asignacion.equipoId) === String(activo.id_activo) &&
        asignacion.estado === "Asignada"
    );

  const mostrarCampoDetalle = (activo, etiqueta, campo) => {
    if (activo[campo] === "" || activo[campo] == null) return null;

    return (
      <p key={campo}>
        <strong>{etiqueta}:</strong> {activo[campo]}
      </p>
    );
  };

  const categoriaFormulario =
    activoEditando !== null
      ? equipos.find(
          (activo) =>
            String(activo.id_activo) === String(activoEditando)
        )
      : null;

  /*
   * Si el activo que se edita tiene una clasificación histórica
   * deshabilitada, se conserva visible para no ocultar su valor actual.
   */
  const categoriaHistorica =
    formulario.id_tipo_activo &&
    !categoriasDisponibles.some(
      (categoria) =>
        String(categoria.id_tipo_activo) ===
        String(formulario.id_tipo_activo)
    )
      ? obtenerCategoriaPorId(formulario.id_tipo_activo)
      : null;

  const categoriasParaFormulario = categoriaHistorica
    ? [...categoriasDisponibles, categoriaHistorica]
    : categoriasDisponibles;

  return (
    <div className="activos-container">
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

      <div className="activos-filtros">
        <input
          type="text"
          placeholder="Buscar por inventario, serie, marca, modelo o clasificación..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>

      <div className="activos-tabla-contenedor">
        <table className="activos-tabla">
          <thead>
            <tr>
              <th>Número de inventario</th>
              <th>Clasificación</th>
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
                  <td>{obtenerNombreCategoria(activo)}</td>
                  <td>{activo.marca || "—"}</td>
                  <td>{activo.modelo || "—"}</td>
                  <td>{activo.numero_serie || "—"}</td>
                  <td>{activo.estado_activo || "—"}</td>

                  <td className="acciones-activo">
                    <button
                      type="button"
                      onClick={() => setActivoDetalle(activo)}
                    >
                      Ver
                    </button>

                    {Number(activo.id_estado_activo) !== ESTADO_BAJA_ID && (
                      <>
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
                          Dar de baja
                        </button>
                      </>
                    )}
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
              <div className="formulario-seccion">
                <h3>Información general</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label htmlFor="id_tipo_activo">
                      Clasificación del inventario *
                    </label>

                    <select
                      id="id_tipo_activo"
                      name="id_tipo_activo"
                      value={formulario.id_tipo_activo}
                      onChange={manejarCambio}
                      required
                    >
                      <option value="">
                        Selecciona una clasificación
                      </option>

                      {categoriasParaFormulario.map((categoria) => (
                        <option
                          key={categoria.id_tipo_activo}
                          value={categoria.id_tipo_activo}
                        >
                          {categoria.categoria}
                          {categoriaHistorica &&
                          String(categoria.id_tipo_activo) ===
                            String(categoriaHistorica.id_tipo_activo)
                            ? " (clasificación histórica)"
                            : ""}
                        </option>
                      ))}
                    </select>

                    <small>
                      Selecciona la clasificación correspondiente al activo.
                      El catálogo muestra las clasificaciones habilitadas.
                    </small>
                  </div>

                  <div className="campo-formulario">
                    <label>Estado del activo</label>

                    <input
                      type="text"
                      value={
                        activoEditando !== null
                          ? equipos.find(
                              (activo) =>
                                String(activo.id_activo) ===
                                String(activoEditando)
                            )?.estado_activo || "Estado actual"
                          : "Disponible"
                      }
                      readOnly
                      disabled
                    />

                    <small>
                      El estado se administra desde los procesos
                      correspondientes del sistema.
                    </small>
                  </div>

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
                            String(proveedor.estado_proveedor).toLowerCase() ===
                            "activo"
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
                  </div>

                  <div className="campo-formulario">
                    <label>Número de inventario</label>

                    <input
                      type="text"
                      value={formulario.numero_inventario}
                      readOnly
                      disabled
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Número de serie</label>

                    <input
                      type="text"
                      name="numero_serie"
                      value={formulario.numero_serie}
                      onChange={manejarCambio}
                      placeholder="Número de serie"
                      maxLength={200}
                    />
                  </div>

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

                  {formulario.marca === "OTRA" && (
                    <div className="campo-formulario">
                      <label>Escribe la marca *</label>

                      <input
                        type="text"
                        name="marca_personalizada"
                        value={formulario.marca_personalizada}
                        onChange={manejarCambio}
                        placeholder="Nombre de la marca"
                        maxLength={100}
                        required
                      />
                    </div>
                  )}

                  <div className="campo-formulario">
                    <label>Modelo *</label>

                    <input
                      type="text"
                      name="modelo"
                      value={formulario.modelo}
                      onChange={manejarCambio}
                      placeholder="Modelo del activo"
                      maxLength={200}
                      required
                    />
                  </div>

                  {activoEditando !== null && (
                    <div className="campo-formulario">
                      <label>Clasificación registrada anteriormente</label>

                      <input
                        type="text"
                        value={obtenerNombreCategoria(
                          categoriaFormulario || {}
                        )}
                        readOnly
                        disabled
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="formulario-seccion">
                <h3>Características técnicas</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label>Tipo o característica del equipo</label>

                    <input
                      name="tipo_equipo"
                      value={formulario.tipo_equipo}
                      onChange={manejarCambio}
                      placeholder="Describe el tipo o característica"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Sistema operativo</label>

                    <input
                      name="sistema_operativo"
                      value={formulario.sistema_operativo}
                      onChange={manejarCambio}
                      placeholder="Ej. Windows 11, macOS, Android"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Procesador</label>

                    <input
                      name="procesador"
                      value={formulario.procesador}
                      onChange={manejarCambio}
                      placeholder="Ej. Intel Core i5, AMD Ryzen"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Memoria RAM</label>

                    <input
                      name="memoria_ram"
                      value={formulario.memoria_ram}
                      onChange={manejarCambio}
                      placeholder="Ej. 8 GB, 16 GB"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Almacenamiento / capacidad</label>

                    <input
                      name="almacenamiento"
                      value={formulario.almacenamiento}
                      onChange={manejarCambio}
                      placeholder="Ej. SSD 512 GB, HDD 1 TB"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Tamaño de pantalla</label>

                    <input
                      name="tamano_pantalla"
                      value={formulario.tamano_pantalla}
                      onChange={manejarCambio}
                      placeholder="Ej. 24 pulgadas"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Resolución</label>

                    <input
                      name="resolucion"
                      value={formulario.resolucion}
                      onChange={manejarCambio}
                      placeholder="Ej. 1920 x 1080, Full HD, 4K"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Tipo de lectura de código</label>

                    <select
                      name="tipo_lectura_codigo"
                      value={formulario.tipo_lectura_codigo}
                      onChange={manejarCambio}
                    >
                      <option value="">Selecciona una opción</option>
                      <option value="1D">Código de barras 1D</option>
                      <option value="2D">Código 2D / QR</option>
                      <option value="1D y 2D">Código 1D y 2D</option>
                      <option value="No aplica">No aplica</option>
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
                      <option value="USB">USB</option>
                      <option value="USB-C">USB-C</option>
                      <option value="HDMI">HDMI</option>
                      <option value="DisplayPort">DisplayPort</option>
                      <option value="Bluetooth">Bluetooth</option>
                      <option value="Inalámbrica">Inalámbrica</option>
                      <option value="Ethernet">Ethernet</option>
                      <option value="SATA">SATA</option>
                      <option value="PCI Express">PCI Express</option>
                      <option value="No aplica">No aplica</option>
                    </select>
                  </div>

                  <div className="campo-formulario">
                    <label>Consumible</label>

                    <input
                      name="consumible"
                      value={formulario.consumible}
                      onChange={manejarCambio}
                      placeholder="Ej. Tóner, tinta, cinta"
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
                      <option value="Térmica directa">
                        Térmica directa
                      </option>
                      <option value="Transferencia térmica">
                        Transferencia térmica
                      </option>
                      <option value="No aplica">No aplica</option>
                    </select>
                  </div>

                  <div className="campo-formulario">
                    <label>Impresión a color</label>

                    <select
                      name="color"
                      value={formulario.color}
                      onChange={manejarCambio}
                    >
                      <option value="">Selecciona una opción</option>
                      <option value="Color">Color</option>
                      <option value="Blanco y negro">Blanco y negro</option>
                      <option value="Monocromática">Monocromática</option>
                    </select>
                  </div>

                  <div className="campo-formulario">
                    <label>IMEI</label>

                    <input
                      name="imei"
                      value={formulario.imei}
                      onChange={manejarCambio}
                      placeholder="Número IMEI"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Número telefónico</label>

                    <input
                      name="numero_telefonico"
                      value={formulario.numero_telefonico}
                      onChange={manejarCambio}
                      placeholder="Número de línea"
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

                  <div className="campo-formulario">
                    <label>Tipo de dispositivo de red</label>

                    <input
                      name="tipo_dispositivo_red"
                      value={formulario.tipo_dispositivo_red}
                      onChange={manejarCambio}
                      placeholder="Ej. Router, Switch, Access Point"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Número de puertos</label>

                    <input
                      type="number"
                      min="0"
                      name="numero_puertos"
                      value={formulario.numero_puertos}
                      onChange={manejarCambio}
                      placeholder="Ej. 24"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Velocidad de puertos</label>

                    <input
                      name="velocidad_puertos"
                      value={formulario.velocidad_puertos}
                      onChange={manejarCambio}
                      placeholder="Ej. 1 Gbps, 10 Gbps"
                    />
                  </div>

                  <div className="campo-formulario">
                    <label>Tipo de conexión de red</label>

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
                      name="firmware"
                      value={formulario.firmware}
                      onChange={manejarCambio}
                      placeholder="Versión de firmware"
                    />
                  </div>
                </div>
              </div>

              <div className="formulario-seccion">
                <h3>Información de adquisición</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label>Fecha de adquisición</label>

                    <input
                      type="date"
                      name="fecha_adquisicion"
                      value={formulario.fecha_adquisicion || ""}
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
                      value={formulario.moneda || "MXN"}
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
                      value={formulario.numero_factura || ""}
                      onChange={manejarCambio}
                      maxLength={200}
                    />
                  </div>

                  <div className="campo-formulario campo-completo">
                    <label>Observaciones</label>

                    <textarea
                      name="observaciones"
                      value={formulario.observaciones || ""}
                      onChange={manejarCambio}
                      rows="3"
                      placeholder="Información adicional del activo..."
                    />
                  </div>
                </div>
              </div>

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

            <div className="formulario-seccion">
              <h3>Información general</h3>

              <p>
                <strong>Inventario:</strong>{" "}
                {activoDetalle.numero_inventario}
              </p>

              <p>
                <strong>Clasificación:</strong>{" "}
                {obtenerNombreCategoria(activoDetalle)}
              </p>

              <p>
                <strong>Estado:</strong>{" "}
                {activoDetalle.estado_activo || "—"}
              </p>

              <p>
                <strong>Marca:</strong> {activoDetalle.marca || "—"}
              </p>

              <p>
                <strong>Modelo:</strong> {activoDetalle.modelo || "—"}
              </p>

              <p>
                <strong>Serie:</strong>{" "}
                {activoDetalle.numero_serie || "—"}
              </p>

              <p>
                <strong>Proveedor de adquisición:</strong>{" "}
                {proveedorDetalle(activoDetalle)}
              </p>
            </div>

            <div className="formulario-seccion">
              <h3>Características técnicas</h3>

              {[
                ["Tipo o característica del equipo", "tipo_equipo"],
                ["Sistema operativo", "sistema_operativo"],
                ["Procesador", "procesador"],
                ["Memoria RAM", "memoria_ram"],
                ["Almacenamiento", "almacenamiento"],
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
                mostrarCampoDetalle(activoDetalle, etiqueta, campo)
              )}
            </div>

            <div className="formulario-seccion">
              <h3>Software instalado y asignado</h3>

              {(() => {
                const software = softwareDelActivo(activoDetalle);

                if (software.length === 0) {
                  return (
                    <p>
                      Este equipo no tiene software ni licencias asignadas.
                    </p>
                  );
                }

                return software.map((asignacion) => (
                  <div key={asignacion.id}>
                    <p>
                      <strong>Software:</strong>{" "}
                      {asignacion.software || "—"}
                    </p>

                    <p>
                      <strong>Versión:</strong>{" "}
                      {asignacion.version || "—"}
                    </p>

                    <p>
                      <strong>Fecha de asignación:</strong>{" "}
                      {asignacion.fecha || "—"}
                    </p>

                    <p>
                      <strong>Estado:</strong>{" "}
                      {asignacion.estado || "—"}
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

            <div className="formulario-seccion">
              <h3>Información de adquisición</h3>

              <p>
                <strong>Fecha de adquisición:</strong>{" "}
                {activoDetalle.fecha_adquisicion || "—"}
              </p>

              <p>
                <strong>Costo:</strong>{" "}
                {activoDetalle.costo_adquisicion != null
                  ? activoDetalle.costo_adquisicion
                  : "—"}{" "}
                {activoDetalle.moneda || "MXN"}
              </p>

              <p>
                <strong>Factura:</strong>{" "}
                {activoDetalle.numero_factura || "—"}
              </p>
            </div>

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
