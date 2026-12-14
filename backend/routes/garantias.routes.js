
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// VALIDACIONES

function validarId(valor) {
    const id = Number(valor);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validarFecha(fecha) {
    if (typeof fecha !== "string") return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;

    const [anio, mes, dia] = fecha.split("-").map(Number);
    const fechaReal = new Date(Date.UTC(anio, mes - 1, dia));

    return (
        fechaReal.getUTCFullYear() === anio &&
        fechaReal.getUTCMonth() === mes - 1 &&
        fechaReal.getUTCDate() === dia
    );
}

function validarTexto(valor, limite, nombre) {
    if (valor === undefined || valor === null || valor === "") {
        return null;
    }

    if (typeof valor !== "string") {
        return `${nombre} debe ser texto.`;
    }

    if (valor.trim().length > limite) {
        return `${nombre} no puede superar ${limite} caracteres.`;
    }

    return null;
}

function obtenerTexto(valor) {
    return typeof valor === "string" && valor.trim()
        ? valor.trim()
        : null;
}

function validarDatosGarantia(datos) {
    if (!datos || typeof datos !== "object" || Array.isArray(datos)) {
        return { error: "Los datos de la garantía no son válidos." };
    }

    const {
        id_activo,
        id_proveedor,
        fecha_inicio,
        fecha_vencimiento,
        numero_garantia,
        numero_factura,
        cobertura,
        exclusiones,
        observaciones
    } = datos;

    const activo = validarId(id_activo);
    const proveedor = validarId(id_proveedor);

    if (!activo || !proveedor) {
        return {
            error: "Debes seleccionar un activo y un proveedor válidos."
        };
    }

    if (!validarFecha(fecha_inicio) || !validarFecha(fecha_vencimiento)) {
        return {
            error: "Debes proporcionar fechas válidas en formato AAAA-MM-DD."
        };
    }

    if (fecha_vencimiento < fecha_inicio) {
        return {
            error: "La fecha de vencimiento no puede ser anterior a la fecha de inicio."
        };
    }

    const campos = [
        [numero_garantia, 100, "Número de garantía"],
        [numero_factura, 100, "Número de factura"],
        [cobertura, 1000, "Cobertura"],
        [exclusiones, 1000, "Exclusiones"],
        [observaciones, 1000, "Observaciones"]
    ];

    for (const [valor, limite, nombre] of campos) {
        const error = validarTexto(valor, limite, nombre);
        if (error) return { error };
    }

    return {
        datos: {
            activo,
            proveedor,
            fecha_inicio,
            fecha_vencimiento,
            numero_garantia: obtenerTexto(numero_garantia),
            numero_factura: obtenerTexto(numero_factura),
            cobertura: obtenerTexto(cobertura),
            exclusiones: obtenerTexto(exclusiones),
            observaciones: obtenerTexto(observaciones)
        }
    };
}

// Verificar que existan el activo y el proveedor.
async function validarRelaciones(transaccion, datos) {
    const resultado = await new sql.Request(transaccion)
        .input("id_activo", sql.BigInt, datos.activo)
        .input("id_proveedor", sql.BigInt, datos.proveedor)
        .query(`
            SELECT
                A.id_activo,
                P.id_proveedor
            FROM dbo.SIS_ACTIVO A WITH (UPDLOCK, HOLDLOCK)
            CROSS JOIN dbo.SIS_PROVEEDOR P WITH (UPDLOCK, HOLDLOCK)
            WHERE A.id_activo = @id_activo
              AND P.id_proveedor = @id_proveedor;
        `);

    return resultado.recordset.length > 0;
}

// Agregar parámetros de garantía a una solicitud SQL.
function agregarParametros(request, datos) {
    return request
        .input("id_activo", sql.BigInt, datos.activo)
        .input("id_proveedor", sql.BigInt, datos.proveedor)
        .input("fecha_inicio", sql.Date, datos.fecha_inicio)
        .input("fecha_vencimiento", sql.Date, datos.fecha_vencimiento)
        .input("numero_garantia", sql.NVarChar(100), datos.numero_garantia)
        .input("numero_factura", sql.NVarChar(100), datos.numero_factura)
        .input("cobertura", sql.NVarChar(1000), datos.cobertura)
        .input("exclusiones", sql.NVarChar(1000), datos.exclusiones)
        .input("observaciones", sql.NVarChar(1000), datos.observaciones);
}

// CONSULTAR GARANTÍAS

router.get("/", async (_req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                G.id_garantia,
                G.id_activo,
                G.id_proveedor,
                A.numero_inventario,
                A.numero_serie,
                A.marca,
                A.modelo,
                P.razon_social AS proveedor,
                G.fecha_inicio,
                G.fecha_vencimiento,
                G.numero_garantia,
                G.numero_factura,
                G.cobertura,
                G.exclusiones,
                G.observaciones,
                CASE
                    WHEN G.fecha_vencimiento < CAST(GETDATE() AS DATE)
                        THEN 'Vencida'
                    WHEN G.fecha_vencimiento = CAST(GETDATE() AS DATE)
                        THEN 'Vence hoy'
                    ELSE 'Vigente'
                END AS estado_garantia
            FROM dbo.SIS_GARANTIA_ACTIVO G
            INNER JOIN dbo.SIS_ACTIVO A
                ON G.id_activo = A.id_activo
            INNER JOIN dbo.SIS_PROVEEDOR P
                ON G.id_proveedor = P.id_proveedor
            ORDER BY
                G.fecha_vencimiento ASC,
                G.id_garantia DESC;
        `);

        return res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar garantías:", error);

        return res.status(500).json({
            mensaje: "No fue posible consultar las garantías."
        });
    }
});

// REGISTRAR GARANTÍA

router.post("/", async (req, res) => {
    let transaccion = null;

    try {
        const validacion = validarDatosGarantia(req.body);

        if (validacion.error) {
            return res.status(400).json({
                mensaje: validacion.error
            });
        }

        const datos = validacion.datos;
        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();

        const relacionesValidas = await validarRelaciones(
            transaccion,
            datos
        );

        if (!relacionesValidas) {
            await transaccion.rollback();
            transaccion = null;

            return res.status(400).json({
                mensaje: "El activo o proveedor seleccionado no existe."
            });
        }

        const request = agregarParametros(
            new sql.Request(transaccion),
            datos
        );

        const resultado = await request.query(`
            INSERT INTO dbo.SIS_GARANTIA_ACTIVO (
                id_activo,
                id_proveedor,
                fecha_inicio,
                fecha_vencimiento,
                numero_garantia,
                numero_factura,
                cobertura,
                exclusiones,
                observaciones
            )
            OUTPUT INSERTED.id_garantia
            VALUES (
                @id_activo,
                @id_proveedor,
                @fecha_inicio,
                @fecha_vencimiento,
                @numero_garantia,
                @numero_factura,
                @cobertura,
                @exclusiones,
                @observaciones
            );
        `);

        const idGarantia = resultado.recordset[0].id_garantia;

        await transaccion.commit();
        transaccion = null;

        return res.status(201).json({
            mensaje: "Garantía registrada correctamente.",
            id_garantia: idGarantia
        });

    } catch (error) {
        if (transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al revertir registro de garantía:",
                    errorRollback
                );
            }
        }

        console.error("Error al registrar garantía:", error);

        if (error.number === 547) {
            return res.status(400).json({
                mensaje: "El activo o proveedor seleccionado no existe."
            });
        }

        return res.status(500).json({
            mensaje: "No fue posible registrar la garantía."
        });
    }
});

// ACTUALIZAR GARANTÍA

router.put("/:id", async (req, res) => {
    let transaccion = null;

    try {
        const idGarantia = validarId(req.params.id);

        if (!idGarantia) {
            return res.status(400).json({
                mensaje: "El identificador de la garantía no es válido."
            });
        }

        const validacion = validarDatosGarantia(req.body);

        if (validacion.error) {
            return res.status(400).json({
                mensaje: validacion.error
            });
        }

        const datos = validacion.datos;
        const pool = await sql.connect();

        transaccion = new sql.Transaction(pool);
        await transaccion.begin();

        // Bloquear y verificar la garantía antes de modificarla.
        const garantiaAnterior = await new sql.Request(transaccion)
            .input("id_garantia", sql.BigInt, idGarantia)
            .query(`
                SELECT
                    id_garantia,
                    id_activo,
                    id_proveedor
                FROM dbo.SIS_GARANTIA_ACTIVO WITH (UPDLOCK, HOLDLOCK)
                WHERE id_garantia = @id_garantia;
            `);

        if (garantiaAnterior.recordset.length === 0) {
            await transaccion.rollback();
            transaccion = null;

            return res.status(404).json({
                mensaje: "No se encontró la garantía que deseas actualizar."
            });
        }

        // Verificar las relaciones nuevas.
        const relacionesValidas = await validarRelaciones(
            transaccion,
            datos
        );

        if (!relacionesValidas) {
            await transaccion.rollback();
            transaccion = null;

            return res.status(400).json({
                mensaje: "El activo o proveedor seleccionado no existe."
            });
        }

        const request = agregarParametros(
            new sql.Request(transaccion),
            datos
        );

        request.input("id_garantia", sql.BigInt, idGarantia);

        const resultado = await request.query(`
            UPDATE dbo.SIS_GARANTIA_ACTIVO
            SET
                id_activo = @id_activo,
                id_proveedor = @id_proveedor,
                fecha_inicio = @fecha_inicio,
                fecha_vencimiento = @fecha_vencimiento,
                numero_garantia = @numero_garantia,
                numero_factura = @numero_factura,
                cobertura = @cobertura,
                exclusiones = @exclusiones,
                observaciones = @observaciones
            WHERE id_garantia = @id_garantia;
        `);

        if (resultado.rowsAffected[0] === 0) {
            throw new Error("No se pudo actualizar la garantía.");
        }

        await transaccion.commit();
        transaccion = null;

        return res.json({
            mensaje: "Garantía actualizada correctamente."
        });

    } catch (error) {
        if (transaccion) {
            try {
                await transaccion.rollback();
            } catch (errorRollback) {
                console.error(
                    "Error al revertir actualización de garantía:",
                    errorRollback
                );
            }
        }

        console.error("Error al actualizar garantía:", error);

        if (error.number === 547) {
            return res.status(400).json({
                mensaje: "El activo o proveedor seleccionado no existe."
            });
        }

        return res.status(500).json({
            mensaje: "No fue posible actualizar la garantía."
        });
    }
});

module.exports = router;
