const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

const EVENTO_CAMBIO_COMPONENTE = 5;

const ESTADOS_COMPONENTE = [
    "Instalado",
    "Disponible",
    "En reparación",
    "En mantenimiento"
];

// Matriz basada en los IDs reales de los catálogos de SIGET-ZI.
// Clave: CAT_TIPO_ACTIVO.id_tipo_activo
// Valores: CAT_TIPO_COMPONENTE.id_tipo_componente
const COMPONENTES_POR_TIPO_ACTIVO = {
    31: [1, 2, 3, 4, 5, 7, 9, 10, 11, 12], // LAPTOP
    41: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],   // PC
    26: [1, 2, 3, 4, 5, 7, 9, 10, 12],     // IMAC
    27: [1, 2, 3, 4, 5, 7, 8, 9, 10],      // IMAC MINI
    52: [1, 2, 3, 4, 5, 6, 8, 10],         // SERVIDOR
    65: [11, 12],                           // CELULAR
    85: [11, 12],                           // SMARTPHONE
    30: [11, 12],                           // IPAD
    56: [11, 12]                            // TABLETA
};

function validarId(valor) {
    const id = Number(valor);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function normalizarTexto(valor) {
    if (valor === undefined || valor === null) return null;
    const texto = String(valor).trim();
    return texto === "" ? null : texto;
}

function normalizarFecha(valor) {
    if (!valor) return null;

    if (valor instanceof Date) {
        return valor.toISOString().slice(0, 10);
    }

    return String(valor).slice(0, 10);
}

function validarFecha(fecha) {
    if (typeof fecha !== "string") return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;

    const valor = new Date(`${fecha}T00:00:00`);
    return (
        !Number.isNaN(valor.getTime()) &&
        valor.toISOString().slice(0, 10) === fecha
    );
}

function obtenerDescripcionComponente(componente) {
    const partes = [
        componente.tipo_componente || componente.id_tipo_componente,
        componente.marca,
        componente.modelo,
        componente.numero_serie,
        componente.capacidad
    ].filter(Boolean);

    return partes.join(" | ") || "Componente";
}

async function registrarEventoComponente(
    transaccion,
    {
        idActivo,
        idUsuario,
        descripcion,
        observaciones
    }
) {
    await transaccion.request()
        .input("id_activo", sql.BigInt, idActivo)
        .input("id_tipo_evento", sql.Int, EVENTO_CAMBIO_COMPONENTE)
        .input("id_usuario", sql.BigInt, idUsuario)
        .input("descripcion", sql.NVarChar(500), descripcion)
        .input("observaciones", sql.NVarChar(1000), observaciones || null)
        .query(`
            INSERT INTO dbo.SIS_EVENTO_ACTIVO (
                id_activo,
                id_tipo_evento,
                id_usuario,
                fecha_evento,
                descripcion,
                estado_anterior,
                estado_nuevo,
                observaciones
            )
            VALUES (
                @id_activo,
                @id_tipo_evento,
                @id_usuario,
                GETDATE(),
                @descripcion,
                NULL,
                NULL,
                @observaciones
            );
        `);
}

function obtenerDatosComparables(componente) {
    return {
        id_activo: Number(componente.id_activo),
        id_tipo_componente: Number(componente.id_tipo_componente),
        marca: normalizarTexto(componente.marca),
        modelo: normalizarTexto(componente.modelo),
        numero_serie: normalizarTexto(componente.numero_serie),
        capacidad: normalizarTexto(componente.capacidad),
        fecha_instalacion: normalizarFecha(componente.fecha_instalacion),
        estado_componente: componente.estado_componente,
        observaciones: normalizarTexto(componente.observaciones)
    };
}

function compararComponentes(anterior, nuevo) {
    const campos = [
        "id_activo",
        "id_tipo_componente",
        "marca",
        "modelo",
        "numero_serie",
        "capacidad",
        "fecha_instalacion",
        "estado_componente",
        "observaciones"
    ];

    return campos.filter(
        campo => anterior[campo] !== nuevo[campo]
    );
}

// Valida que existan el activo y el tipo de componente, y que la combinación
// esté autorizada por la matriz. La categoría se obtiene de la relación real
// SIS_ACTIVO.id_tipo_activo -> CAT_TIPO_ACTIVO.id_tipo_activo.
async function validarActivoYTipo(transaccion, idActivo, idTipo) {
    const resultado = await transaccion.request()
        .input("id_activo", sql.BigInt, idActivo)
        .input("id_tipo_componente", sql.BigInt, idTipo)
        .query(`
            SELECT
                A.id_activo,
                A.id_tipo_activo,
                TA.categoria,
                TC.id_tipo_componente,
                TC.nombre AS tipo_componente
            FROM dbo.SIS_ACTIVO AS A WITH (UPDLOCK, HOLDLOCK)
            LEFT JOIN dbo.CAT_TIPO_ACTIVO AS TA
                ON TA.id_tipo_activo = A.id_tipo_activo
            CROSS JOIN dbo.CAT_TIPO_COMPONENTE AS TC
            WHERE A.id_activo = @id_activo
              AND TC.id_tipo_componente = @id_tipo_componente;
        `);

    if (resultado.recordset.length === 0) {
        const activo = await transaccion.request()
            .input("id_activo", sql.BigInt, idActivo)
            .query(`
                SELECT id_activo
                FROM dbo.SIS_ACTIVO
                WHERE id_activo = @id_activo;
            `);

        if (activo.recordset.length === 0) {
            return "El activo seleccionado no existe.";
        }

        return "El tipo de componente seleccionado no existe.";
    }

    const datos = resultado.recordset[0];
    const idsPermitidos =
        COMPONENTES_POR_TIPO_ACTIVO[Number(datos.id_tipo_activo)] || [];

    if (idsPermitidos.length === 0) {
        return (
            `El activo de tipo "${datos.categoria || "sin categoría"}" ` +
            "no tiene componentes compatibles habilitados."
        );
    }

    if (!idsPermitidos.includes(Number(idTipo))) {
        return (
            `El componente "${datos.tipo_componente}" no es compatible ` +
            `con el tipo de activo "${datos.categoria}".`
        );
    }

    return null;
}


// =====================================================
// CONSULTAR COMPONENTES
// =====================================================

router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                C.id_componente_activo,
                C.id_activo,
                C.id_tipo_componente,
                TC.nombre AS tipo_componente,
                C.marca,
                C.modelo,
                C.numero_serie,
                C.capacidad,
                CONVERT(VARCHAR(10), C.fecha_instalacion, 23) AS fecha_instalacion,
                CONVERT(VARCHAR(10), C.fecha_retiro, 23) AS fecha_retiro,
                C.estado_componente,
                C.observaciones,
                A.numero_inventario,
                A.id_tipo_activo,
                TA.categoria AS tipo_activo
            FROM dbo.SIS_COMPONENTE_ACTIVO AS C
            INNER JOIN dbo.CAT_TIPO_COMPONENTE AS TC
                ON C.id_tipo_componente = TC.id_tipo_componente
            INNER JOIN dbo.SIS_ACTIVO AS A
                ON C.id_activo = A.id_activo
            LEFT JOIN dbo.CAT_TIPO_ACTIVO AS TA
                ON A.id_tipo_activo = TA.id_tipo_activo
            ORDER BY C.id_componente_activo DESC;
        `);

        return res.json({
            mensaje: "Componentes consultados correctamente",
            componentes: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar componentes:", error.message);

        return res.status(500).json({
            mensaje: "Error al consultar los componentes."
        });
    }
});


// =====================================================
// REGISTRAR COMPONENTE
// =====================================================

router.post("/", async (req, res) => {
    let transaccion;
    let iniciada = false;

    try {
        const {
            id_activo,
            id_tipo_componente,
            marca,
            modelo,
            numero_serie,
            capacidad,
            fecha_instalacion,
            estado_componente,
            fecha_retiro,
            observaciones
        } = req.body || {};

        const idActivo = validarId(id_activo);
        const idTipo = validarId(id_tipo_componente);
        const idUsuario = validarId(req.usuario?.id_usuario);

        if (!idActivo || !idTipo || !idUsuario) {
            return res.status(400).json({
                mensaje: "El activo, tipo de componente o usuario no es válido."
            });
        }

        if (!fecha_instalacion || !validarFecha(fecha_instalacion)) {
            return res.status(400).json({
                mensaje: "La fecha de instalación no es válida."
            });
        }

        if (!ESTADOS_COMPONENTE.includes(estado_componente)) {
            return res.status(400).json({
                mensaje: "Selecciona un estado válido para el componente."
            });
        }

        if (fecha_retiro) {
            return res.status(400).json({
                mensaje: "Un componente nuevo no puede tener fecha de retiro."
            });
        }

        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();
        iniciada = true;

        const errorValidacion = await validarActivoYTipo(
            transaccion,
            idActivo,
            idTipo
        );

        if (errorValidacion) {
            await transaccion.rollback();
            iniciada = false;

            return res.status(400).json({
                mensaje: errorValidacion
            });
        }

        const resultado = await transaccion.request()
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_tipo_componente", sql.BigInt, idTipo)
            .input("marca", sql.NVarChar(100), normalizarTexto(marca))
            .input("modelo", sql.NVarChar(100), normalizarTexto(modelo))
            .input("numero_serie", sql.NVarChar(100), normalizarTexto(numero_serie))
            .input("capacidad", sql.NVarChar(100), normalizarTexto(capacidad))
            .input("fecha_instalacion", sql.Date, fecha_instalacion)
            .input("fecha_retiro", sql.Date, null)
            .input("estado_componente", sql.NVarChar(30), estado_componente)
            .input("observaciones", sql.NVarChar(1000), normalizarTexto(observaciones))
            .query(`
                INSERT INTO dbo.SIS_COMPONENTE_ACTIVO (
                    id_activo,
                    id_tipo_componente,
                    marca,
                    modelo,
                    numero_serie,
                    capacidad,
                    fecha_instalacion,
                    fecha_retiro,
                    estado_componente,
                    observaciones
                )
                OUTPUT INSERTED.id_componente_activo
                VALUES (
                    @id_activo,
                    @id_tipo_componente,
                    @marca,
                    @modelo,
                    @numero_serie,
                    @capacidad,
                    @fecha_instalacion,
                    @fecha_retiro,
                    @estado_componente,
                    @observaciones
                );
            `);

        const idComponente =
            resultado.recordset[0].id_componente_activo;

        const descripcionComponente = obtenerDescripcionComponente({
            id_tipo_componente: idTipo,
            marca,
            modelo,
            numero_serie,
            capacidad
        });

        await registrarEventoComponente(transaccion, {
            idActivo,
            idUsuario,
            descripcion: "Se registró un componente en el activo.",
            observaciones:
                `Componente: ${descripcionComponente}. ` +
                `Estado: ${estado_componente}.`
        });

        await transaccion.commit();
        iniciada = false;

        return res.status(201).json({
            mensaje: "Componente registrado correctamente.",
            id_componente_activo: idComponente
        });

    } catch (error) {
        if (iniciada && transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al revertir registro de componente:",
                    errorRollback.message
                );
            }
        }

        console.error("Error al registrar componente:", error.message);

        return res.status(500).json({
            mensaje: "Error al registrar el componente."
        });
    }
});


// =====================================================
// ACTUALIZAR COMPONENTE
// =====================================================

router.put("/:id", async (req, res) => {
    let transaccion;
    let iniciada = false;

    try {
        const idComponente = validarId(req.params.id);
        const idUsuario = validarId(req.usuario?.id_usuario);

        if (!idComponente || !idUsuario) {
            return res.status(400).json({
                mensaje: "El identificador del componente o usuario no es válido."
            });
        }

        const {
            id_activo,
            id_tipo_componente,
            marca,
            modelo,
            numero_serie,
            capacidad,
            fecha_instalacion,
            estado_componente,
            observaciones
        } = req.body || {};

        const idActivo = validarId(id_activo);
        const idTipo = validarId(id_tipo_componente);

        if (!idActivo || !idTipo) {
            return res.status(400).json({
                mensaje: "El activo o tipo de componente no es válido."
            });
        }

        if (!fecha_instalacion || !validarFecha(fecha_instalacion)) {
            return res.status(400).json({
                mensaje: "La fecha de instalación no es válida."
            });
        }

        if (!ESTADOS_COMPONENTE.includes(estado_componente)) {
            return res.status(400).json({
                mensaje: "Selecciona un estado válido. Para retirar el componente utiliza la opción Retirar."
            });
        }

        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();
        iniciada = true;

        const actual = await transaccion.request()
            .input("id", sql.BigInt, idComponente)
            .query(`
                SELECT
                    C.id_componente_activo,
                    C.id_activo,
                    C.id_tipo_componente,
                    C.marca,
                    C.modelo,
                    C.numero_serie,
                    C.capacidad,
                    CONVERT(VARCHAR(10), C.fecha_instalacion, 23) AS fecha_instalacion,
                    C.estado_componente,
                    C.observaciones,
                    TC.nombre AS tipo_componente
                FROM dbo.SIS_COMPONENTE_ACTIVO AS C
                    WITH (UPDLOCK, HOLDLOCK)
                LEFT JOIN dbo.CAT_TIPO_COMPONENTE AS TC
                    ON TC.id_tipo_componente = C.id_tipo_componente
                WHERE C.id_componente_activo = @id
                  AND C.estado_componente <> 'Retirado';
            `);

        if (actual.recordset.length === 0) {
            await transaccion.rollback();
            iniciada = false;

            return res.status(404).json({
                mensaje: "No se encontró el componente o ya fue retirado."
            });
        }

        const componenteAnterior = actual.recordset[0];

        const errorValidacion = await validarActivoYTipo(
            transaccion,
            idActivo,
            idTipo
        );

        if (errorValidacion) {
            await transaccion.rollback();
            iniciada = false;

            return res.status(400).json({
                mensaje: errorValidacion
            });
        }

        const componenteNuevo = {
            id_activo: idActivo,
            id_tipo_componente: idTipo,
            marca: normalizarTexto(marca),
            modelo: normalizarTexto(modelo),
            numero_serie: normalizarTexto(numero_serie),
            capacidad: normalizarTexto(capacidad),
            fecha_instalacion,
            estado_componente,
            observaciones: normalizarTexto(observaciones)
        };

        const anteriorComparable =
            obtenerDatosComparables(componenteAnterior);

        const nuevoComparable =
            obtenerDatosComparables(componenteNuevo);

        const camposModificados = compararComponentes(
            anteriorComparable,
            nuevoComparable
        );

        if (camposModificados.length === 0) {
            await transaccion.commit();
            iniciada = false;

            return res.json({
                mensaje: "El componente no tenía cambios. No se generó un movimiento."
            });
        }

        await transaccion.request()
            .input("id", sql.BigInt, idComponente)
            .input("id_activo", sql.BigInt, idActivo)
            .input("id_tipo_componente", sql.BigInt, idTipo)
            .input("marca", sql.NVarChar(100), componenteNuevo.marca)
            .input("modelo", sql.NVarChar(100), componenteNuevo.modelo)
            .input("numero_serie", sql.NVarChar(100), componenteNuevo.numero_serie)
            .input("capacidad", sql.NVarChar(100), componenteNuevo.capacidad)
            .input("fecha_instalacion", sql.Date, fecha_instalacion)
            .input("estado_componente", sql.NVarChar(30), estado_componente)
            .input("observaciones", sql.NVarChar(1000), componenteNuevo.observaciones)
            .query(`
                UPDATE dbo.SIS_COMPONENTE_ACTIVO
                SET
                    id_activo = @id_activo,
                    id_tipo_componente = @id_tipo_componente,
                    marca = @marca,
                    modelo = @modelo,
                    numero_serie = @numero_serie,
                    capacidad = @capacidad,
                    fecha_instalacion = @fecha_instalacion,
                    estado_componente = @estado_componente,
                    observaciones = @observaciones
                WHERE id_componente_activo = @id
                  AND estado_componente <> 'Retirado';
            `);

        const descripcionAnterior =
            obtenerDescripcionComponente(componenteAnterior);

        const descripcionNueva =
            obtenerDescripcionComponente({
                ...componenteNuevo,
                tipo_componente: componenteNuevo.id_tipo_componente
            });

        const cambioActivo =
            anteriorComparable.id_activo !== nuevoComparable.id_activo;

        const detalleCambios =
            `Componente: ${descripcionAnterior}. ` +
            `Cambios realizados: ${camposModificados.join(", ")}. ` +
            `Nuevo componente: ${descripcionNueva}.`;

        if (cambioActivo) {
            await registrarEventoComponente(transaccion, {
                idActivo: anteriorComparable.id_activo,
                idUsuario,
                descripcion: "Se retiró o trasladó un componente a otro activo.",
                observaciones:
                    `Componente ${descripcionAnterior}. ` +
                    `Se trasladó al activo ID ${idActivo}.`
            });

            await registrarEventoComponente(transaccion, {
                idActivo,
                idUsuario,
                descripcion: "Se recibió un componente procedente de otro activo.",
                observaciones:
                    `Componente ${descripcionNueva}. ` +
                    `Procede del activo ID ${anteriorComparable.id_activo}.`
            });
        } else {
            await registrarEventoComponente(transaccion, {
                idActivo,
                idUsuario,
                descripcion: "Se actualizaron los datos de un componente.",
                observaciones: detalleCambios
            });
        }

        await transaccion.commit();
        iniciada = false;

        return res.json({
            mensaje: "Componente actualizado correctamente."
        });

    } catch (error) {
        if (iniciada && transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al revertir actualización de componente:",
                    errorRollback.message
                );
            }
        }

        console.error("Error al actualizar componente:", error.message);

        return res.status(500).json({
            mensaje: "Error al actualizar el componente."
        });
    }
});


// =====================================================
// RETIRAR COMPONENTE Y CONSERVAR SU HISTORIAL
// =====================================================

router.delete("/:id", async (req, res) => {
    let transaccion;
    let iniciada = false;

    try {
        const idComponente = validarId(req.params.id);
        const idUsuario = validarId(req.usuario?.id_usuario);

        if (!idComponente || !idUsuario) {
            return res.status(400).json({
                mensaje: "El identificador del componente o usuario no es válido."
            });
        }

        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();
        iniciada = true;

        const actual = await transaccion.request()
            .input("id", sql.BigInt, idComponente)
            .query(`
                SELECT
                    C.id_componente_activo,
                    C.id_activo,
                    C.id_tipo_componente,
                    C.marca,
                    C.modelo,
                    C.numero_serie,
                    C.capacidad,
                    C.estado_componente,
                    TC.nombre AS tipo_componente
                FROM dbo.SIS_COMPONENTE_ACTIVO AS C
                    WITH (UPDLOCK, HOLDLOCK)
                LEFT JOIN dbo.CAT_TIPO_COMPONENTE AS TC
                    ON TC.id_tipo_componente = C.id_tipo_componente
                WHERE C.id_componente_activo = @id
                  AND C.estado_componente <> 'Retirado';
            `);

        if (actual.recordset.length === 0) {
            await transaccion.rollback();
            iniciada = false;

            return res.status(404).json({
                mensaje: "No se encontró el componente o ya fue retirado."
            });
        }

        const componente = actual.recordset[0];

        const resultado = await transaccion.request()
            .input("id", sql.BigInt, idComponente)
            .query(`
                UPDATE dbo.SIS_COMPONENTE_ACTIVO
                SET
                    fecha_retiro = CAST(GETDATE() AS DATE),
                    estado_componente = 'Retirado'
                OUTPUT
                    INSERTED.id_componente_activo,
                    INSERTED.fecha_retiro,
                    INSERTED.estado_componente
                WHERE id_componente_activo = @id
                  AND estado_componente <> 'Retirado';
            `);

        if (resultado.recordset.length === 0) {
            await transaccion.rollback();
            iniciada = false;

            return res.status(404).json({
                mensaje: "No se encontró el componente o ya fue retirado."
            });
        }

        const descripcionComponente =
            obtenerDescripcionComponente(componente);

        await registrarEventoComponente(transaccion, {
            idActivo: componente.id_activo,
            idUsuario,
            descripcion: "Se retiró un componente del activo.",
            observaciones:
                `Componente retirado: ${descripcionComponente}.`
        });

        await transaccion.commit();
        iniciada = false;

        return res.json({
            mensaje: "Componente retirado correctamente.",
            componente: resultado.recordset[0]
        });

    } catch (error) {
        if (iniciada && transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al revertir retiro de componente:",
                    errorRollback.message
                );
            }
        }

        console.error("Error al retirar componente:", error.message);

        return res.status(500).json({
            mensaje: "Error al retirar el componente."
        });
    }
});

module.exports = router;