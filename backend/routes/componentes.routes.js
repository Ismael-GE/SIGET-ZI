
const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// =============================================
// CONSULTAR COMPONENTES
// =============================================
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
                A.numero_inventario
            FROM dbo.SIS_COMPONENTE_ACTIVO AS C
            INNER JOIN dbo.CAT_TIPO_COMPONENTE AS TC
                ON C.id_tipo_componente = TC.id_tipo_componente
            INNER JOIN dbo.SIS_ACTIVO AS A
                ON C.id_activo = A.id_activo
            ORDER BY C.id_componente_activo DESC;
        `);

        res.json({
            mensaje: "Componentes consultados correctamente",
            componentes: resultado.recordset
        });

    } catch (error) {
        console.error("Error al consultar componentes:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar los componentes."
        });
    }
});

// =============================================
// REGISTRAR COMPONENTE
// =============================================
router.post("/", async (req, res) => {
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
        } = req.body;

        // Validar campos obligatorios
        if (
            !id_activo ||
            !id_tipo_componente ||
            !fecha_instalacion
        ) {
            return res.status(400).json({
                mensaje: "Completa los campos obligatorios del componente."
            });
        }

        // Validar identificadores
        if (
            !/^\d+$/.test(String(id_activo)) ||
            !/^\d+$/.test(String(id_tipo_componente))
        ) {
            return res.status(400).json({
                mensaje: "El activo o tipo de componente no es válido."
            });
        }

        // Validar estados permitidos
        const estadosPermitidos = [
        "Instalado",
        "Disponible",
        "En reparación",
        "En mantenimiento"
];

if (!estadosPermitidos.includes(estado_componente)) {
    return res.status(400).json({
        mensaje: "Selecciona un estado válido para el componente."
    });
}

        // No permitir fecha de retiro al registrar
        if (fecha_retiro) {
            return res.status(400).json({
                mensaje: "Un componente nuevo no puede tener fecha de retiro."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_activo", sql.BigInt, id_activo)
            .input("id_tipo_componente", sql.BigInt, id_tipo_componente)
            .input("marca", sql.NVarChar(100), marca || null)
            .input("modelo", sql.NVarChar(100), modelo || null)
            .input("numero_serie", sql.NVarChar(100), numero_serie || null)
            .input("capacidad", sql.NVarChar(100), capacidad || null)
            .input("fecha_instalacion", sql.Date, fecha_instalacion)
            .input("fecha_retiro", sql.Date, null)
            .input("estado_componente", sql.NVarChar(30), estado_componente)
            .input("observaciones", sql.NVarChar(1000), observaciones || null)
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

        res.status(201).json({
            mensaje: "Componente registrado correctamente",
            id_componente_activo:
                resultado.recordset[0].id_componente_activo
        });

    } catch (error) {
        console.error("Error al registrar componente:", error.message);

        res.status(500).json({
            mensaje: "Error al registrar el componente."
        });
    }
});

// =============================================
// ACTUALIZAR COMPONENTE
// =============================================
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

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
        } = req.body;

        // Validar identificador
        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                mensaje: "El identificador del componente no es válido."
            });
        }

        // Validar campos obligatorios
        if (
            !id_activo ||
            !id_tipo_componente ||
            !fecha_instalacion
        ) {
            return res.status(400).json({
                mensaje: "Completa los campos obligatorios del componente."
            });
        }

        // Validar identificadores
        if (
            !/^\d+$/.test(String(id_activo)) ||
            !/^\d+$/.test(String(id_tipo_componente))
        ) {
            return res.status(400).json({
                mensaje: "El activo o tipo de componente no es válido."
            });
        }

        // Validar estado
        if (
            !estado_componente ||
            estado_componente === "Retirado"
        ) {
            return res.status(400).json({
                mensaje: "Selecciona un estado válido. Para retirar el componente utiliza la opción Retirar."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id", sql.BigInt, id)
            .input("id_activo", sql.BigInt, id_activo)
            .input("id_tipo_componente", sql.BigInt, id_tipo_componente)
            .input("marca", sql.NVarChar(100), marca || null)
            .input("modelo", sql.NVarChar(100), modelo || null)
            .input("numero_serie", sql.NVarChar(100), numero_serie || null)
            .input("capacidad", sql.NVarChar(100), capacidad || null)
            .input("fecha_instalacion", sql.Date, fecha_instalacion)
            .input("estado_componente", sql.NVarChar(30), estado_componente)
            .input("observaciones", sql.NVarChar(1000), observaciones || null)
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

                SELECT @@ROWCOUNT AS filas_afectadas;
            `);

        if (resultado.recordset[0].filas_afectadas === 0) {
            return res.status(404).json({
                mensaje: "No se encontró el componente o ya fue retirado."
            });
        }

        res.json({
            mensaje: "Componente actualizado correctamente."
        });

    } catch (error) {
        console.error("Error al actualizar componente:", error.message);

        res.status(500).json({
            mensaje: "Error al actualizar el componente."
        });
    }
});

// =============================================
// RETIRAR COMPONENTE Y CONSERVAR SU HISTORIAL
// =============================================
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                mensaje: "El identificador del componente no es válido."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id", sql.BigInt, id)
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
            return res.status(404).json({
                mensaje: "No se encontró el componente o ya fue retirado."
            });
        }

        res.json({
            mensaje: "Componente retirado correctamente.",
            componente: resultado.recordset[0]
        });

    } catch (error) {
        console.error("Error al retirar componente:", error.message);

        res.status(500).json({
            mensaje: "Error al retirar el componente."
        });
    }
});

module.exports = router;
