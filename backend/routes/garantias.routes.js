
const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// Consultar garantías registradas
router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_garantia,
                id_activo,
                id_proveedor,
                fecha_inicio,
                fecha_vencimiento,
                numero_garantia,
                numero_factura,
                cobertura,
                exclusiones,
                observaciones
            FROM dbo.SIS_GARANTIA_ACTIVO
            ORDER BY fecha_vencimiento ASC;
        `);

        res.json(resultado.recordset);

    } catch (error) {
        console.error("Error al consultar garantías:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar garantías.",
            error: error.message
        });
    }
});

// Registrar una garantía
router.post("/", async (req, res) => {
    try {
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
        } = req.body;
        
        const activo = Number(id_activo);
        const proveedor = Number(id_proveedor);

        if (
            !Number.isSafeInteger(activo) || activo <= 0 ||
            !Number.isSafeInteger(proveedor) || proveedor <= 0
        ) {
            return res.status(400).json({
                mensaje: "Debes seleccionar un activo y un proveedor válidos."
            });
        }

        if (!fecha_inicio || !fecha_vencimiento) {
            return res.status(400).json({
                mensaje: "Las fechas de inicio y vencimiento son obligatorias."
            });
        }

        if (fecha_vencimiento < fecha_inicio) {
            return res.status(400).json({
                mensaje: "La fecha de vencimiento no puede ser anterior a la fecha de inicio."
            });
        }

        const camposTexto = [
            [numero_garantia, 100, "Número de garantía"],
            [numero_factura, 100, "Número de factura"],
            [cobertura, 1000, "Cobertura"],
            [exclusiones, 1000, "Exclusiones"],
            [observaciones, 1000, "Observaciones"]
        ];

        for (const [valor, limite, nombre] of camposTexto) {
            if (valor && valor.length > limite) {
                return res.status(400).json({
                    mensaje: `${nombre} no puede superar ${limite} caracteres.`
                });
            }
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_activo", sql.BigInt, activo)
            .input("id_proveedor", sql.BigInt, proveedor)
            .input("fecha_inicio", sql.Date, fecha_inicio)
            .input("fecha_vencimiento", sql.Date, fecha_vencimiento)
            .input("numero_garantia", sql.NVarChar(100), numero_garantia?.trim() || null)
            .input("numero_factura", sql.NVarChar(100), numero_factura?.trim() || null)
            .input("cobertura", sql.NVarChar(1000), cobertura?.trim() || null)
            .input("exclusiones", sql.NVarChar(1000), exclusiones?.trim() || null)
            .input("observaciones", sql.NVarChar(1000), observaciones?.trim() || null)
            .query(`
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

        res.status(201).json({
            mensaje: "Garantía registrada correctamente.",
            id_garantia: resultado.recordset[0].id_garantia
        });

    } catch (error) {
        console.error("Error al registrar garantía:", error.message);

        res.status(500).json({
            mensaje: "Error al registrar garantía.",
            error: error.message
        });
    }
});


// Actualizar una garantía existente
router.put("/:id", async (req, res) => {
    try {
        const idGarantia = Number(req.params.id);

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
        } = req.body;

        const activo = Number(id_activo);
        const proveedor = Number(id_proveedor);

        // Validar identificadores
        if (
            !Number.isSafeInteger(idGarantia) || idGarantia <= 0 ||
            !Number.isSafeInteger(activo) || activo <= 0 ||
            !Number.isSafeInteger(proveedor) || proveedor <= 0
        ) {
            return res.status(400).json({
                mensaje: "La garantía, el activo y el proveedor deben ser válidos."
            });
        }

        // Validar fechas
        if (!fecha_inicio || !fecha_vencimiento) {
            return res.status(400).json({
                mensaje: "Las fechas de inicio y vencimiento son obligatorias."
            });
        }

        if (fecha_vencimiento < fecha_inicio) {
            return res.status(400).json({
                mensaje: "La fecha de vencimiento no puede ser anterior a la fecha de inicio."
            });
        }

        // Validar longitud de los campos
        const camposTexto = [
            [numero_garantia, 100, "Número de garantía"],
            [numero_factura, 100, "Número de factura"],
            [cobertura, 1000, "Cobertura"],
            [exclusiones, 1000, "Exclusiones"],
            [observaciones, 1000, "Observaciones"]
        ];

        for (const [valor, limite, nombre] of camposTexto) {
            if (valor && valor.length > limite) {
                return res.status(400).json({
                    mensaje: `${nombre} no puede superar ${limite} caracteres.`
                });
            }
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_garantia", sql.BigInt, idGarantia)
            .input("id_activo", sql.BigInt, activo)
            .input("id_proveedor", sql.BigInt, proveedor)
            .input("fecha_inicio", sql.Date, fecha_inicio)
            .input("fecha_vencimiento", sql.Date, fecha_vencimiento)
            .input("numero_garantia", sql.NVarChar(100), numero_garantia?.trim() || null)
            .input("numero_factura", sql.NVarChar(100), numero_factura?.trim() || null)
            .input("cobertura", sql.NVarChar(1000), cobertura?.trim() || null)
            .input("exclusiones", sql.NVarChar(1000), exclusiones?.trim() || null)
            .input("observaciones", sql.NVarChar(1000), observaciones?.trim() || null)
            .query(`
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
            return res.status(404).json({
                mensaje: "No se encontró la garantía que deseas actualizar."
            });
        }

        res.json({
            mensaje: "Garantía actualizada correctamente."
        });

    } catch (error) {
        console.error("Error al actualizar garantía:", error.message);

        res.status(500).json({
            mensaje: "Error al actualizar la garantía.",
            error: error.message
        });
    }
});


module.exports = router;
