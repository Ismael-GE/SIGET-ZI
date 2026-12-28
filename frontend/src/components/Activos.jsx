
import { useEffect, useState } from "react";
import {
  obtenerActivos,
  obtenerCatalogosActivos,
  registrarActivo,
  actualizarActivo,
  actualizarEstadoActivo,
} from "../services/activosService";
import "./Activos.css";

const ESTADO_DISPONIBLE_ID = 7;
const ESTADO_ASIGNADO_ID = 8;
const ESTADO_BAJA_ID = 13;

const obtenerFechaActual = () => {
  const hoy = new Date();

  return [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, "0"),
    String(hoy.getDate()).padStart(2, "0"),
  ].join("-");
};

const formularioInicial = {
  numero_inventario: "",
  id_tipo_activo: "",
  tipo_equipo: "",
  numero_serie: "",
  marca: "",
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

  id_estado_activo: String(ESTADO_DISPONIBLE_ID),
  id_sede: "",
  id_colaborador: "",
  id_departamento: "",
  fecha_asignacion: obtenerFechaActual(),
  observaciones_asignacion: "",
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
  colaboradores = [],
  departamentosInventario = [],
}) {
  const [formulario, setFormulario] = useState(formularioInicial);
  const [mostrarModal, setMostrarModal] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("error");
  const [activoEditando, setActivoEditando] = useState(null);
  const [activoDetalle, setActivoDetalle] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [sedes, setSedes] = useState([]);
  const [errorCatalogoSedes, setErrorCatalogoSedes] = useState("");

  useEffect(() => {
    let activo = true;

    obtenerCatalogosActivos()
      .then((catalogos) => {
        if (!activo) return;
        const lista = Array.isArray(catalogos.sedes) ? catalogos.sedes : [];
        setSedes(lista.filter((sede) => sede.habilitado === true || Number(sede.habilitado) === 1));
        setErrorCatalogoSedes("");
      })
      .catch((error) => {
        if (!activo) return;
        setSedes([]);
        setErrorCatalogoSedes(error.message || "No fue posible consultar las sedes.");
      });

    return () => { activo = false; };
  }, []);

  const categoriasDisponibles = categorias.filter(
    (categoria) =>
      (categoria.habilitado === true ||
        Number(categoria.habilitado) === 1) &&
      !esClasificacionDeSoftware(categoria)
  );

  const estadosIniciales = estadosActivos.filter((estado) =>
    [ESTADO_DISPONIBLE_ID, ESTADO_ASIGNADO_ID].includes(
      Number(estado.id_estado_activo)
    )
  );

  const colaboradoresActivos = colaboradores.filter(
    (colaborador) =>
      normalizarTexto(colaborador.estado_colaborador) === "activo"
  );

  const estadoInicialAsignado =
    Number(formulario.id_estado_activo) === ESTADO_ASIGNADO_ID;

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

    return `ZI-${String(
      Math.max(0, ...numerosExistentes) + 1
    ).padStart(4, "0")}`;
  };

  const abrirFormulario = () => {
    setFormulario({
      ...formularioInicial,
      numero_inventario: generarNumeroInventario(),
      fecha_asignacion: obtenerFechaActual(),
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

    setFormulario((anterior) => {
      const siguiente = { ...anterior, [name]: value };

      if (name === "id_colaborador") {
        const colaborador = colaboradoresActivos.find(
          (item) => String(item.id_colaborador) === String(value)
        );

        siguiente.id_departamento = colaborador?.id_departamento
          ? String(colaborador.id_departamento)
          : "";
      }

      if (
        name === "id_estado_activo" &&
        Number(value) !== ESTADO_ASIGNADO_ID
      ) {
        siguiente.id_sede = "";
        siguiente.id_colaborador = "";
        siguiente.id_departamento = "";
        siguiente.observaciones_asignacion = "";
      }

      return siguiente;
    });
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

  const obtenerDatosTecnicos = () => {
    const texto = (valor) => {
      const resultado = String(valor ?? "").trim();
      return resultado || null;
    };

    return {
      tipo_equipo: texto(formulario.tipo_equipo),
      sistema_operativo: texto(formulario.sistema_operativo),
      procesador: texto(formulario.procesador),
      memoria_ram: texto(formulario.memoria_ram),
      almacenamiento: texto(formulario.almacenamiento),
      tamano_pantalla: texto(formulario.tamano_pantalla),
      resolucion: texto(formulario.resolucion),
      tipo_lectura_codigo: texto(formulario.tipo_lectura_codigo),
      tipo_conexion: texto(formulario.tipo_conexion),
      consumible: texto(formulario.consumible),
      tipo_impresion: texto(formulario.tipo_impresion),
      color: texto(formulario.color),
      imei: texto(formulario.imei),
      numero_telefonico: texto(formulario.numero_telefonico),
      conectividad_movil: texto(formulario.conectividad_movil),
      tipo_dispositivo_red: texto(formulario.tipo_dispositivo_red),
      numero_puertos:
        formulario.numero_puertos === "" ||
        formulario.numero_puertos == null
          ? null
          : Number(formulario.numero_puertos),
      velocidad_puertos: texto(formulario.velocidad_puertos),
      tipo_conexion_red: texto(formulario.tipo_conexion_red),
      estandar_wifi: texto(formulario.estandar_wifi),
      firmware: texto(formulario.firmware),
    };
  };

  const guardarActivo = async (e) => {
    e.preventDefault();

    const marcaFinal = formulario.marca.trim();
    const clasificacion = obtenerCategoriaPorId(
      formulario.id_tipo_activo
    );

    const activoActual = equipos.find(
      (activo) =>
        String(activo.id_activo) === String(activoEditando)
    );

    const conservaClasificacionHistorica =
      activoEditando !== null &&
      String(activoActual?.id_tipo_activo) ===
        String(formulario.id_tipo_activo);

    if (!clasificacion) {
      mostrarMensaje(
        "No se encontró la clasificación seleccionada. Verifica el catálogo de tipos de activo."
      );
      return;
    }

    const clasificacionDeshabilitada =
      clasificacion.habilitado === false ||
      Number(clasificacion.habilitado) === 0;

    if (
      clasificacionDeshabilitada &&
      !conservaClasificacionHistorica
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

    if (!marcaFinal) {
      mostrarMensaje("Escribe la marca del activo.");
      return;
    }

    if (!formulario.modelo.trim()) {
      mostrarMensaje("Escribe el modelo del activo.");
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
        "Describe el subtipo de equipo para esta computadora o tableta."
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
      formulario.numero_puertos !== "" &&
      formulario.numero_puertos != null &&
      (
        !Number.isInteger(Number(formulario.numero_puertos)) ||
        Number(formulario.numero_puertos) < 0
      )
    ) {
      mostrarMensaje(
        "El número de puertos debe ser un número entero igual o mayor que cero."
      );
      return;
    }

    if (
      formulario.costo_adquisicion !== "" &&
      (
        !Number.isFinite(Number(formulario.costo_adquisicion)) ||
        Number(formulario.costo_adquisicion) < 0
      )
    ) {
      mostrarMensaje(
        "El costo de adquisición debe ser un número válido."
      );
      return;
    }

    const estadoSeleccionado = estadosActivos.find(
      (estado) =>
        Number(estado.id_estado_activo) ===
        Number(formulario.id_estado_activo)
    );

    if (
      activoEditando === null &&
      ![
        ESTADO_DISPONIBLE_ID,
        ESTADO_ASIGNADO_ID,
      ].includes(Number(formulario.id_estado_activo))
    ) {
      mostrarMensaje(
        "Al registrar un activo solo puedes seleccionar Disponible o Asignado."
      );
      return;
    }

    if (activoEditando === null && !estadoSeleccionado) {
      mostrarMensaje(
        "No se encontró el estado inicial seleccionado en el catálogo de estados."
      );
      return;
    }

    if (activoEditando === null && estadoInicialAsignado) {
      if (!formulario.id_sede || !formulario.id_colaborador || !formulario.id_departamento) {
        mostrarMensaje(
          "Para registrar un activo como Asignado debes seleccionar sede y colaborador activo."
        );
        return;
      }

      const colaboradorSeleccionado = colaboradoresActivos.find(
        (item) =>
          String(item.id_colaborador) ===
          String(formulario.id_colaborador)
      );

      if (!colaboradorSeleccionado) {
        mostrarMensaje("Selecciona un colaborador activo válido.");
        return;
      }

      if (
        String(colaboradorSeleccionado.id_departamento) !==
        String(formulario.id_departamento)
      ) {
        mostrarMensaje(
          "El departamento no coincide con el departamento del colaborador."
        );
        return;
      }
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

    const datosAsignacionInicial =
      activoEditando === null && estadoInicialAsignado
        ? {
            id_sede: Number(formulario.id_sede),
            id_colaborador: Number(formulario.id_colaborador),
            id_departamento: Number(formulario.id_departamento),
            fecha_asignacion:
              formulario.fecha_asignacion || obtenerFechaActual(),
            observaciones_asignacion:
              formulario.observaciones_asignacion.trim() || null,
          }
        : null;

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
        id_estado_activo: Number(formulario.id_estado_activo),
        id_usuario_registro: usuario.id_usuario,
        ...(datosAsignacionInicial
          ? { asignacion_inicial: datosAsignacionInicial }
          : {}),
      });

      setEquipos((anteriores) => [
        {
          ...datosBase,
          id_activo: respuesta.id_activo,
          id_estado_activo: Number(formulario.id_estado_activo),
          estado_activo:
            estadoSeleccionado.nombre ||
            estadoSeleccionado.estado_activo ||
            (estadoInicialAsignado ? "Asignado" : "Disponible"),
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
    const categoriaRegistrada = obtenerCategoriaPorId(
      activo.id_tipo_activo
    );

    if (!categoriaRegistrada) {
      mostrarMensaje(
        "No se encontró la clasificación original del activo. No es posible editarlo sin verificar primero su clasificación."
      );
      return;
    }

    setFormulario({
      ...formularioInicial,
      ...activo,
      id_tipo_activo: String(activo.id_tipo_activo ?? ""),
      marca: activo.marca || "",
      modelo: activo.modelo || "",
      id_proveedor_adquisicion: String(
        activo.id_proveedor_adquisicion ?? ""
      ),
      costo_adquisicion:
        activo.costo_adquisicion == null
          ? ""
          : String(activo.costo_adquisicion),
      numero_inventario: activo.numero_inventario || "",
      id_estado_activo: String(
        activo.id_estado_activo ?? ESTADO_DISPONIBLE_ID
      ),
      id_colaborador: "",
      id_departamento: "",
      observaciones_asignacion: "",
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

    const fechaBaja = obtenerFechaActual();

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

  const camposTecnicos = [
    ["Tipo o característica del equipo", "tipo_equipo"],
    ["Sistema operativo", "sistema_operativo"],
    ["Procesador", "procesador"],
    ["Memoria RAM", "memoria_ram"],
    ["Almacenamiento / capacidad", "almacenamiento"],
    ["Tamaño de pantalla", "tamano_pantalla"],
    ["Resolución", "resolucion"],
    ["Tipo de lectura de código", "tipo_lectura_codigo"],
    ["Tipo de conexión", "tipo_conexion"],
    ["Consumible", "consumible"],
    ["Tipo de impresión", "tipo_impresion"],
    ["Color", "color"],
    ["IMEI", "imei"],
    ["Número telefónico", "numero_telefonico"],
    ["Conectividad móvil", "conectividad_movil"],
    ["Tipo de dispositivo de red", "tipo_dispositivo_red"],
    ["Velocidad de puertos", "velocidad_puertos"],
    ["Tipo de conexión de red", "tipo_conexion_red"],
    ["Estándar Wi-Fi", "estandar_wifi"],
    ["Firmware", "firmware"],
  ];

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
              <div>
                <h2>
                  {activoEditando !== null
                    ? "Editar activo"
                    : "Registrar nuevo activo"}
                </h2>
                <p>Información del inventario tecnológico.</p>
              </div>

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
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="id_estado_activo">
                      Estado inicial *
                    </label>

                    {activoEditando !== null ? (
                      <input
                        type="text"
                        value={
                          equipos.find(
                            (activo) =>
                              String(activo.id_activo) ===
                              String(activoEditando)
                          )?.estado_activo || "Estado actual"
                        }
                        readOnly
                        disabled
                      />
                    ) : (
                      <select
                        id="id_estado_activo"
                        name="id_estado_activo"
                        value={formulario.id_estado_activo}
                        onChange={manejarCambio}
                        required
                      >
                        {estadosIniciales.map((estado) => (
                          <option
                            key={estado.id_estado_activo}
                            value={estado.id_estado_activo}
                          >
                            {estado.nombre ||
                              estado.estado_activo ||
                              estado.descripcion ||
                              (Number(estado.id_estado_activo) ===
                              ESTADO_ASIGNADO_ID
                                ? "Asignado"
                                : "Disponible")}
                          </option>
                        ))}
                      </select>
                    )}

                    <small>
                      Al registrar solo puedes elegir Disponible o Asignado.
                      Los demás estados se gestionan mediante movimientos.
                    </small>
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="id_proveedor_adquisicion">
                      Proveedor de adquisición
                    </label>

                    <select
                      id="id_proveedor_adquisicion"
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
                    <label htmlFor="numero_serie">Número de serie</label>
                    <input
                      id="numero_serie"
                      type="text"
                      name="numero_serie"
                      value={formulario.numero_serie}
                      onChange={manejarCambio}
                      placeholder="Número de serie"
                      maxLength={200}
                    />
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="marca">Marca *</label>
                    <input
                      id="marca"
                      type="text"
                      name="marca"
                      value={formulario.marca}
                      onChange={manejarCambio}
                      placeholder="Escribe la marca del activo"
                      maxLength={200}
                      required
                    />
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="modelo">Modelo *</label>
                    <input
                      id="modelo"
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

              {activoEditando === null && estadoInicialAsignado && (
                <div className="formulario-seccion">
                  <h3>Asignación inicial</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label htmlFor="id_sede">Sede *</label>
                      <select
                        id="id_sede"
                        name="id_sede"
                        value={formulario.id_sede}
                        onChange={manejarCambio}
                        required
                      >
                        <option value="">Selecciona una sede</option>
                        {sedes.map((sede) => (
                          <option key={sede.id_sede} value={sede.id_sede}>
                            {sede.nombre}
                          </option>
                        ))}
                      </select>
                      {errorCatalogoSedes && <p className="mensaje-catalogo-error">{errorCatalogoSedes}</p>}
                    </div>

                    <div className="campo-formulario">
                      <label htmlFor="id_colaborador">
                        Colaborador responsable *
                      </label>

                      <select
                        id="id_colaborador"
                        name="id_colaborador"
                        value={formulario.id_colaborador}
                        onChange={manejarCambio}
                        required
                      >
                        <option value="">
                          Selecciona un colaborador
                        </option>

                        {colaboradoresActivos.map((colaborador) => (
                          <option
                            key={colaborador.id_colaborador}
                            value={colaborador.id_colaborador}
                          >
                            {`${colaborador.nombre || ""} ${
                              colaborador.apellidos || ""
                            }`.trim()}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="campo-formulario">
                      <label>Departamento</label>
                      <input
                        type="text"
                        value={
                          departamentosInventario.find(
                            (departamento) =>
                              String(departamento.id_departamento) ===
                              String(formulario.id_departamento)
                          )?.departamento ||
                          departamentosInventario.find(
                            (departamento) =>
                              String(departamento.id_departamento) ===
                              String(formulario.id_departamento)
                          )?.nombre ||
                          "Se obtiene del colaborador"
                        }
                        readOnly
                        disabled
                      />
                    </div>

                    <div className="campo-formulario">
                      <label htmlFor="fecha_asignacion">
                        Fecha de asignación *
                      </label>
                      <input
                        id="fecha_asignacion"
                        type="date"
                        name="fecha_asignacion"
                        value={formulario.fecha_asignacion}
                        onChange={manejarCambio}
                        required
                      />
                    </div>

                    <div className="campo-formulario campo-completo">
                      <label htmlFor="observaciones_asignacion">
                        Observaciones de entrega
                      </label>
                      <textarea
                        id="observaciones_asignacion"
                        name="observaciones_asignacion"
                        value={formulario.observaciones_asignacion}
                        onChange={manejarCambio}
                        rows="2"
                        placeholder="Observaciones sobre la asignación inicial"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="formulario-seccion">
                <h3>Características técnicas</h3>

                <div className="formulario-grid">
                  {camposTecnicos.map(([etiqueta, campo]) => (
                    <div className="campo-formulario" key={campo}>
                      <label htmlFor={campo}>{etiqueta}</label>
                      <input
                        id={campo}
                        type="text"
                        name={campo}
                        value={formulario[campo] ?? ""}
                        onChange={manejarCambio}
                        placeholder={`Captura ${etiqueta.toLowerCase()}`}
                      />
                    </div>
                  ))}

                  <div className="campo-formulario">
                    <label htmlFor="numero_puertos">
                      Número de puertos
                    </label>
                    <input
                      id="numero_puertos"
                      type="number"
                      min="0"
                      step="1"
                      name="numero_puertos"
                      value={formulario.numero_puertos}
                      onChange={manejarCambio}
                      placeholder="Ej. 24"
                    />
                  </div>
                </div>
              </div>

              <div className="formulario-seccion">
                <h3>Información de adquisición</h3>

                <div className="formulario-grid">
                  <div className="campo-formulario">
                    <label htmlFor="fecha_adquisicion">
                      Fecha de adquisición
                    </label>
                    <input
                      id="fecha_adquisicion"
                      type="date"
                      name="fecha_adquisicion"
                      value={formulario.fecha_adquisicion || ""}
                      onChange={manejarCambio}
                    />
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="costo_adquisicion">
                      Costo de adquisición
                    </label>
                    <input
                      id="costo_adquisicion"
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
                    <label htmlFor="moneda">Moneda</label>
                    <select
                      id="moneda"
                      name="moneda"
                      value={formulario.moneda || "MXN"}
                      onChange={manejarCambio}
                    >
                      <option value="MXN">MXN</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="numero_factura">
                      Número de factura
                    </label>
                    <input
                      id="numero_factura"
                      type="text"
                      name="numero_factura"
                      value={formulario.numero_factura || ""}
                      onChange={manejarCambio}
                      maxLength={200}
                    />
                  </div>

                  <div className="campo-formulario campo-completo">
                    <label htmlFor="observaciones">Observaciones</label>
                    <textarea
                      id="observaciones"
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
              <div>
                <h2>Detalle del activo</h2>
                <p>Información registrada en el inventario.</p>
              </div>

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

              {camposTecnicos.map(([etiqueta, campo]) =>
                mostrarCampoDetalle(activoDetalle, etiqueta, campo)
              )}

              {mostrarCampoDetalle(
                activoDetalle,
                "Número de puertos",
                "numero_puertos"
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
