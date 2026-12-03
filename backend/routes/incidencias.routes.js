const express = require("express");
const router = express.Router();
const { sql } = require("../config/database");

// Consultar incidencias
router.get("/", async (req, res) => {
    try {
        const resultado = await sql.query(`
            SELECT
                id_incidencia,
                id_activo,
                id_colaborador_reporta,
                id_usuario_registro,
                titulo,
                descripcion,
                prioridad,
                estado_incidencia,
                fecha_reporte,
                fecha_cierre,
                solucion,
                observaciones
            FROM dbo.SIS_INCIDENCIA
            ORDER BY fecha_reporte DESC;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar incidencias:", error.message);
        res.status(500).json({
            mensaje: "No se pudieron consultar las incidencias."
        });
    }
});

// Registrar incidencia
router.post("/", async (req, res) => {
    try {
        const {
            id_activo,
            id_colaborador_reporta,
            id_usuario_registro,
            titulo,
            descripcion,
            prioridad,
            observaciones
        } = req.body;

        if (
            !id_activo ||
            !id_usuario_registro ||
            !titulo?.trim() ||
            !descripcion?.trim() ||
            !prioridad
        ) {
            return res.status(400).json({
                mensaje: "Completa los datos obligatorios de la incidencia."
            });
        }

        const resultado = await sql.query`
            INSERT INTO dbo.SIS_INCIDENCIA (
                id_activo,
                id_colaborador_reporta,
                id_usuario_registro,
                titulo,
                descripcion,
                prioridad,
                estado_incidencia,
                fecha_reporte,
                fecha_cierre,
                solucion,
                observaciones
            )
            OUTPUT INSERTED.*
            VALUES (
                ${Number(id_activo)},
                ${id_colaborador_reporta ? Number(id_colaborador_reporta) : null},
                ${Number(id_usuario_registro)},
                ${titulo.trim()},
                ${descripcion.trim()},
                ${prioridad},
                ${"Abierta"},
                SYSDATETIME(),
                NULL,
                NULL,
                ${observaciones?.trim() || null}
            );
        `;

        res.status(201).json({
            mensaje: "Incidencia registrada correctamente.",
            incidencia: resultado.recordset[0]
        });
    } catch (error) {
        console.error("Error al registrar incidencia:", error.message);
        res.status(500).json({
            mensaje: "No se pudo registrar la incidencia."
        });
    }
});

// Actualizar incidencia
router.put("/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { estado_incidencia, solucion } = req.body;

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                mensaje: "El identificador de la incidencia no es válido."
            });
        }

        if (
            !["Abierta", "En proceso", "Cerrada", "Cancelada"].includes(
                estado_incidencia
            )
        ) {
            return res.status(400).json({
                mensaje: "El estado de la incidencia no es válido."
            });
        }

        if (
            estado_incidencia === "Cerrada" &&
            !solucion?.trim()
        ) {
            return res.status(400).json({
                mensaje: "Debes registrar la solución antes de cerrar."
            });
        }

        const resultado = await sql.query`
            UPDATE dbo.SIS_INCIDENCIA
            SET
                estado_incidencia = ${estado_incidencia},
                solucion = ${solucion?.trim() || null},
                fecha_cierre = ${
                    estado_incidencia === "Cerrada"
                        ? new Date()
                        : null
                }
            OUTPUT INSERTED.*
            WHERE id_incidencia = ${id};
        `;

        if (resultado.recordset.length === 0) {
            return res.status(404).json({
                mensaje: "No se encontró la incidencia."
            });
        }

        res.json({
            mensaje: "Incidencia actualizada correctamente.",
            incidencia: resultado.recordset[0]
        });
    } catch (error) {
        console.error("Error al actualizar incidencia:", error.message);
        res.status(500).json({
            mensaje: "No se pudo actualizar la incidencia."
        });
    }
});

module.exports = router;
