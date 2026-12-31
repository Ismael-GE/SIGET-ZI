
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
const ESTADO_ASIGNADO_ID = 8;
const ESTADO_BAJA_ID = 13;

const CLASIFICACIONES_OFICIALES = new Set([
  "ACCESS POINT",
  "ACCESORIO DE CALIBRACION",
  "ADAPTADOR DE MEMORIA USB",
  "ADAPTADOR INALAMBRICO",
  "BOCINAS",
  "CAMARA",
  "CAMARA WEB",
  "CHECADOR",
  "CONSOLA",
  "CONVERTIDOR",
  "DIADEMA",
  "DISCO EXTERNO",
  "DOCKING",
  "DVR",
  "ELIMINADOR",
  "ESCANER",
  "ESPATULA",
  "ETIQUETADORA",
  "EXTENSOR",
  "EXTENSOR POE",
  "FIREWALL",
  "FUENTE DE PODER",
  "FUNDA PARA TABLET",
  "GABINETE",
  "GABINETE PARA DISCO SSD",
  "GRABADORA DE V.",
  "IMAC",
  "IMAC MINI",
  "IMPRESORA",
  "IMPRESORA 3D",
  "IPAD",
  "ISLA TELEFONICA",
  "KIT DE GRABADOR ELECTRICO",
  "KIT DE TESTEO",
  "LAPTOP",
  "LECTOR DE CASET",
  "LECTOR DVD EXTERNO",
  "LIMPIADOR DE BOQUILLA",
  "MICROFONO",
  "MOCHILA",
  "MODEM",
  "MONITOR",
  "MOUSE",
  "MULTIFUNCIONAL",
  "NO-BREAK",
  "PANTALLA",
  "PANTALLA ELECTRICA",
  "PC",
  "PINZA DE CORTE",
  "PROYECTOR",
  "RECEPTOR",
  "REPETIDOR",
  "REPUESTO DE BOQUILLA",
  "ROUTER",
  "SECURITY SEALED",
  "SERVIDOR",
  "SMARTPHONE",
  "SWITCH",
  "SWITCH KVM",
  "TABLETA",
  "TABLETA DE DISEÑO",
  "TARJETA DE MEMORIA SD",
  "TECLADO",
  "TELEFONO",
  "TERMINAL MOVIL",
  "TRANSCEIVER",
]);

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
  direccion_ip: "",
  direccion_mac: "",
  id_proveedor_adquisicion: "",
  fecha_adquisicion: "",
  costo_adquisicion: "",
  moneda: "MXN",
  numero_factura: "",
  observaciones: "",
  id_estado_activo: String(ESTADO_DISPONIBLE_ID),
  id_colaborador: "",
  id_departamento: "",
  fecha_asignacion: (() => {
    const hoy = new Date();
    return [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, "0"),
      String(hoy.getDate()).padStart(2, "0"),
    ].join("-");
  })(),
  observaciones_asignacion: "",
};

function normalizarTexto(valor = "") {
  return String(valor ?? "")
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

  /*
   * Se muestran únicamente las clasificaciones habilitadas
   * que pertenecen a las 66 clasificaciones oficiales.
   * Software y licencias se administran en su propio módulo.
   */
  const categoriasDisponibles = categorias.filter((categoria) => {
    const nombre = String(categoria.categoria ?? "")
      .trim()
      .toUpperCase();

    return (
      (categoria.habilitado === true ||
        Number(categoria.habilitado) === 1) &&
      CLASIFICACIONES_OFICIALES.has(nombre) &&
      !esClasificacionDeSoftware(categoria)
    );
  });

  const estadosIniciales = estadosActivos.filter((estado) =>
    [ESTADO_DISPONIBLE_ID, ESTADO_ASIGNADO_ID].includes(
      Number(estado.id_estado_activo)
    )
  );

  const colaboradoresActivos = colaboradores.filter((colaborador) =>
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

    setFormulario((anterior) => {
      const siguiente = { ...anterior, [name]: value };

      if (name === "id_tipo_activo" && value !== anterior.id_tipo_activo) {
        [
          "tipo_equipo", "sistema_operativo", "procesador", "memoria_ram",
          "almacenamiento", "tamano_pantalla", "resolucion",
          "tipo_lectura_codigo", "tipo_conexion", "consumible",
          "tipo_impresion", "color", "imei", "numero_telefonico",
          "conectividad_movil", "tipo_dispositivo_red", "numero_puertos",
          "velocidad_puertos", "tipo_conexion_red", "estandar_wifi",
          "firmware", "direccion_ip", "direccion_mac",
        ].forEach((campo) => {
          siguiente[campo] = "";
        });
      }

      if (name === "id_colaborador") {
        const colaborador = colaboradoresActivos.find(
          (item) => String(item.id_colaborador) === String(value)
        );

        siguiente.id_departamento = colaborador?.id_departamento
          ? String(colaborador.id_departamento)
          : "";
      }

      if (name === "id_estado_activo" && Number(value) !== ESTADO_ASIGNADO_ID) {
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
    direccion_ip: formulario.direccion_ip || null,
    direccion_mac: formulario.direccion_mac || null,
  });

  const guardarActivo = async (e) => {
    e.preventDefault();

    const marcaFinal =
      formulario.marca === "OTRA"
        ? String(formulario.marca_personalizada ?? "").trim()
        : String(formulario.marca ?? "").trim();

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

    // La validación de las 66 clasificaciones aplica únicamente a altas nuevas.
    // Al editar se conserva la clasificación histórica del activo.
    if (
      activoEditando === null &&
      !CLASIFICACIONES_OFICIALES.has(
        String(clasificacion.categoria ?? "").trim().toUpperCase()
      )
    ) {
      mostrarMensaje(
        "Esta clasificación no forma parte de las 66 clasificaciones oficiales del inventario."
      );
      return;
    }

    if (
      !marcaFinal ||
      !String(formulario.modelo ?? "").trim()
    ) {
      mostrarMensaje(
        "Completa los campos obligatorios: marca y modelo."
      );
      return;
    }

    if (
      formulario.marca === "OTRA" &&
      !String(formulario.marca_personalizada ?? "").trim()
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
      !String(formulario.tipo_equipo ?? "").trim()
    ) {
      mostrarMensaje(
        "Selecciona o describe el subtipo de equipo para esta computadora o tableta."
      );
      return;
    }

    const numeroInventario = String(
      formulario.numero_inventario ?? ""
    ).trim();

    const numeroSerie = String(
      formulario.numero_serie ?? ""
    ).trim();

    const inventarioDuplicado = equipos.some(
      (activo) =>
        String(activo.numero_inventario ?? "").toLowerCase() ===
          numeroInventario.toLowerCase() &&
        String(activo.id_activo) !== String(activoEditando)
    );

    if (inventarioDuplicado) {
      mostrarMensaje("Ese número de inventario ya está registrado.");
      return;
    }

    if (numeroSerie) {
      const serieDuplicada = equipos.some(
        (activo) =>
          String(activo.numero_serie ?? "").trim().toLowerCase() ===
            numeroSerie.toLowerCase() &&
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

    const estadoSeleccionado = estadosActivos.find(
      (estado) =>
        Number(estado.id_estado_activo) ===
        Number(formulario.id_estado_activo)
    );

    if (
      activoEditando === null &&
      ![ESTADO_DISPONIBLE_ID, ESTADO_ASIGNADO_ID].includes(
        Number(formulario.id_estado_activo)
      )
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
      if (!formulario.id_colaborador || !formulario.id_departamento) {
        mostrarMensaje(
          "Para registrar un activo como Asignado debes seleccionar un colaborador activo. El departamento se obtiene del colaborador."
        );
        return;
      }

      const colaboradorSeleccionado = colaboradoresActivos.find(
        (item) =>
          String(item.id_colaborador) === String(formulario.id_colaborador)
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
          "El departamento seleccionado no coincide con el departamento del colaborador."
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
      numero_inventario: numeroInventario,
      numero_serie: numeroSerie || null,
      marca: marcaFinal,
      modelo: String(formulario.modelo ?? "").trim(),
      fecha_adquisicion: formulario.fecha_adquisicion || null,
      costo_adquisicion:
        formulario.costo_adquisicion === ""
          ? null
          : Number(formulario.costo_adquisicion),
      moneda: formulario.moneda || "MXN",
      numero_factura:
        String(formulario.numero_factura ?? "").trim() || null,
      observaciones:
        String(formulario.observaciones ?? "").trim() || null,
      tipo_activo: clasificacion.categoria,
      ...obtenerDatosTecnicos(),
    };

    const datosAsignacionInicial =
      activoEditando === null && estadoInicialAsignado
        ? {
            id_colaborador: Number(formulario.id_colaborador),
            id_departamento: Number(formulario.id_departamento),
            fecha_asignacion: formulario.fecha_asignacion || null,
            observaciones_asignacion:
              String(
                formulario.observaciones_asignacion ?? ""
              ).trim() || null,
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
    const marcaRegistrada = activo.marca || "";
    const marcaExiste = marcasDisponibles.includes(marcaRegistrada);

    const datosFormulario = {
      ...formularioInicial,
      ...activo,
    };

    // Evita que los campos controlados reciban null desde la API.
    Object.keys(formularioInicial).forEach((campo) => {
      if (datosFormulario[campo] == null) {
        datosFormulario[campo] = formularioInicial[campo] ?? "";
      }
    });

    setFormulario({
      ...datosFormulario,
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
      numero_serie: activo.numero_serie ?? "",
      modelo: activo.modelo ?? "",
      tipo_equipo: activo.tipo_equipo ?? "",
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

  const nombreTipoSeleccionado = normalizarTexto(
    obtenerCategoriaPorId(formulario.id_tipo_activo)?.categoria || ""
  );

  const esLaptop = /laptop|notebook|portatil/.test(nombreTipoSeleccionado);
  const esComputo = /\bpc\b|computadora|computo|imac|mac|servidor/.test(nombreTipoSeleccionado);
  const esTablet = /tablet|tableta|ipad/.test(nombreTipoSeleccionado);
  const esImpresora = /impresora|printer|multifuncional|plotter|etiquetadora/.test(nombreTipoSeleccionado);
  const esCelular = /celular|telefono|smartphone|movil/.test(nombreTipoSeleccionado);
  const esMonitor = /monitor|pantalla|display/.test(nombreTipoSeleccionado);
  const esProyector = /proyector|proyectora/.test(nombreTipoSeleccionado);
  const esEscaner = /escaner|scanner/.test(nombreTipoSeleccionado);
  const esLector = /lector|codigo de barras|barcode/.test(nombreTipoSeleccionado);
  const esKvm = /kvm/.test(nombreTipoSeleccionado);
  const esRed = !esKvm && /access point|acces point|router|switch|firewall|modem|antena|red|wifi|wi fi/.test(nombreTipoSeleccionado);
  const esCamara = /camara|cctv|videovigilancia|dvr|grabadora/.test(nombreTipoSeleccionado);
  const esAdaptadorInalambrico = /adaptador inalambrico|receptor inalam/.test(nombreTipoSeleccionado);
  const esEquipoComputo = esLaptop || esComputo || esTablet;

  const camposTecnicos = [];

  const agregarCampos = (...campos) => camposTecnicos.push(...campos);

  const campo = (name, label, placeholder = "", type = "text", options = null) => ({
    name, label, placeholder, type, options,
  });

  const campos = {
    tipoEquipo: campo("tipo_equipo", "Tipo o característica del equipo", "Ej. Laptop empresarial, estación de trabajo"),
    sistema: campo("sistema_operativo", "Sistema operativo", "Ej. Windows 11, macOS, Android"),
    procesador: campo("procesador", "Procesador", "Ej. Intel Core i5, AMD Ryzen"),
    ram: campo("memoria_ram", "Memoria RAM", "Ej. 8 GB, 16 GB"),
    almacenamiento: campo("almacenamiento", "Almacenamiento", "Ej. SSD 512 GB, HDD 1 TB"),
    pantalla: campo("tamano_pantalla", "Tamaño de pantalla", "Ej. 15.6 pulgadas"),
    resolucion: campo("resolucion", "Resolución", "Ej. 1920 x 1080, Full HD"),
    lectura: campo("tipo_lectura_codigo", "Tipo de lectura de código", "", "select", ["Código de barras 1D", "Código 2D / QR", "Código 1D y 2D"]),
    conexion: campo("tipo_conexion", "Tipo de conexión", "", "select", ["USB", "USB-C", "HDMI", "DisplayPort", "Bluetooth", "Inalámbrica", "Ethernet", "SATA", "PCI Express"]),
    consumible: campo("consumible", "Consumible", "Ej. Tóner, tinta, cinta"),
    impresion: campo("tipo_impresion", "Tecnología de impresión", "", "select", ["Láser", "Inyección de tinta", "Térmica", "Matriz de puntos", "Térmica directa", "Transferencia térmica"]),
    color: campo("color", "Impresión a color", "", "select", ["Color", "Blanco y negro", "Monocromática"]),
    imei: campo("imei", "IMEI", "Número IMEI"),
    telefono: campo("numero_telefonico", "Número telefónico", "Número de línea"),
    movil: campo("conectividad_movil", "Conectividad móvil", "", "select", ["Wi-Fi", "4G", "5G", "Wi-Fi y 4G", "Wi-Fi y 5G"]),
    dispositivoRed: campo("tipo_dispositivo_red", "Tipo de dispositivo de red", "Ej. Router, Switch, Access Point"),
    puertos: campo("numero_puertos", "Número de puertos", "Ej. 24", "number"),
    velocidad: campo("velocidad_puertos", "Velocidad de puertos", "Ej. 1 Gbps, 10 Gbps"),
    conexionRed: campo("tipo_conexion_red", "Tipo de conexión de red", "", "select", ["Ethernet", "Fibra óptica", "Inalámbrica", "Ethernet y fibra óptica"]),
    wifi: campo("estandar_wifi", "Estándar Wi-Fi", "", "select", ["Wi-Fi 4", "Wi-Fi 5", "Wi-Fi 6", "Wi-Fi 6E", "Wi-Fi 7"]),
    firmware: campo("firmware", "Firmware", "Versión de firmware"),
    ip: campo("direccion_ip", "Dirección IP", "Ej. 192.168.1.10"),
    mac: campo("direccion_mac", "Dirección MAC", "Ej. 00:1A:2B:3C:4D:5E"),
  };

  if (esEquipoComputo) {
    agregarCampos(campos.tipoEquipo, campos.sistema, campos.procesador, campos.ram, campos.almacenamiento);
    if (esLaptop || esTablet) agregarCampos(campos.pantalla, campos.resolucion);
  } else if (esImpresora) {
    agregarCampos(campos.tipoEquipo, campos.impresion, campos.consumible, campos.color, campos.conexion, campos.ip, campos.mac);
  } else if (esCelular) {
    agregarCampos(campos.sistema, campos.almacenamiento, campos.imei, campos.telefono, campos.movil);
  } else if (esMonitor || esProyector) {
    agregarCampos(campos.pantalla, campos.resolucion, campos.conexion);
  } else if (esEscaner) {
    agregarCampos(campos.resolucion, campos.conexion);
  } else if (esLector) {
    agregarCampos(campos.lectura, campos.conexion);
  } else if (esRed) {
    agregarCampos(campos.dispositivoRed, campos.puertos, campos.velocidad, campos.conexionRed, campos.wifi, campos.firmware, campos.ip, campos.mac);
  } else if (esCamara) {
    agregarCampos(campos.resolucion, campos.conexion, campos.firmware, campos.ip, campos.mac);
  } else if (esKvm) {
    agregarCampos(campos.tipoEquipo, campos.puertos, campos.conexion);
  } else if (esAdaptadorInalambrico) {
    agregarCampos(campos.tipoEquipo, campos.conexion, campos.wifi);
  } else {
    agregarCampos(campos.tipoEquipo, campos.conexion);
  }

  const renderCampoTecnico = (definicion) => (
    <div className="campo-formulario" key={definicion.name}>
      <label htmlFor={definicion.name}>{definicion.label}</label>

      {definicion.type === "select" ? (
        <select
          id={definicion.name}
          name={definicion.name}
          value={formulario[definicion.name] || ""}
          onChange={manejarCambio}
        >
          <option value="">Selecciona una opción</option>
          {definicion.options.map((opcion) => (
            <option key={opcion} value={opcion}>{opcion}</option>
          ))}
        </select>
      ) : (
        <input
          id={definicion.name}
          type={definicion.type}
          min={definicion.type === "number" ? "0" : undefined}
          maxLength={definicion.name === "direccion_ip" ? 90 : definicion.name === "direccion_mac" ? 34 : undefined}
          name={definicion.name}
          value={formulario[definicion.name] || ""}
          onChange={manejarCambio}
          placeholder={definicion.placeholder}
        />
      )}
    </div>
  );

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
                  </div>

                  <div className="campo-formulario">
                    <label htmlFor="id_estado_activo">Estado inicial *</label>

                    {activoEditando !== null ? (
                      <input
                        type="text"
                        value={
                          equipos.find(
                            (activo) => String(activo.id_activo) === String(activoEditando)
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
                          <option key={estado.id_estado_activo} value={estado.id_estado_activo}>
                            {estado.nombre || estado.estado_activo || estado.descripcion || (Number(estado.id_estado_activo) === ESTADO_ASIGNADO_ID ? "Asignado" : "Disponible")}
                          </option>
                        ))}
                      </select>
                    )}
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

              {activoEditando === null && estadoInicialAsignado && (
                <div className="formulario-seccion">
                  <h3>Asignación inicial</h3>

                  <div className="formulario-grid">
                    <div className="campo-formulario">
                      <label htmlFor="id_colaborador">Colaborador responsable *</label>
                      <select
                        id="id_colaborador"
                        name="id_colaborador"
                        value={formulario.id_colaborador}
                        onChange={manejarCambio}
                        required
                      >
                        <option value="">Selecciona un colaborador</option>
                        {colaboradoresActivos.map((colaborador) => (
                          <option key={colaborador.id_colaborador} value={colaborador.id_colaborador}>
                            {`${colaborador.nombre || ""} ${colaborador.apellidos || ""}`.trim()}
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
                            (departamento) => String(departamento.id_departamento) === String(formulario.id_departamento)
                          )?.departamento ||
                          departamentosInventario.find(
                            (departamento) => String(departamento.id_departamento) === String(formulario.id_departamento)
                          )?.nombre || "Se obtiene del colaborador"
                        }
                        readOnly
                        disabled
                      />
                    </div>

                    <div className="campo-formulario">
                      <label htmlFor="fecha_asignacion">Fecha de asignación *</label>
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
                      <label htmlFor="observaciones_asignacion">Observaciones de entrega</label>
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
                {!formulario.id_tipo_activo ? (
                  <p className="texto-ayuda">Selecciona primero el tipo de activo para mostrar únicamente sus características técnicas.</p>
                ) : camposTecnicos.length > 0 ? (
                  <div className="formulario-grid">
                    {camposTecnicos.map(renderCampoTecnico)}
                  </div>
                ) : (
                  <p className="texto-ayuda">No hay características técnicas específicas configuradas para esta clasificación.</p>
                )}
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
                ["Dirección IP", "direccion_ip"],
                ["Dirección MAC", "direccion_mac"],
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

            {tipoMensaje !== "exito" && <p>{mensaje}</p>}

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
