
const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// CONSULTAR TODOS LOS ROLES
router.get("/", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT id_rol, nombre, descripcion, habilitado
            FROM dbo.SIS_ROL
            ORDER BY nombre;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar roles:", error.message);
        res.status(500).json({ mensaje: "Error al consultar roles" });
    }
});

// CONSULTAR TODOS LOS PERMISOS
router.get("/permisos", async (req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT id_permiso, codigo, nombre, modulo, descripcion, habilitado
            FROM dbo.SIS_PERMISO
            WHERE habilitado = 1
            ORDER BY modulo, codigo;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar permisos:", error.message);
        res.status(500).json({ mensaje: "Error al consultar permisos" });
    }
});

// CONSULTAR PERMISOS DE UN ROL
router.get("/:id/permisos", async (req, res) => {
    try {
        const idRol = Number(req.params.id);

        if (!Number.isSafeInteger(idRol) || idRol <= 0) {
            return res.status(400).json({
                mensaje: "El identificador del rol no es válido."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_rol", sql.BigInt, idRol)
            .query(`
                SELECT
                    p.id_permiso,
                    p.codigo,
                    p.nombre,
                    p.modulo,
                    rp.autorizado
                FROM dbo.SIS_PERMISO p
                LEFT JOIN dbo.SIS_ROL_PERMISO rp
                    ON rp.id_permiso = p.id_permiso
                    AND rp.id_rol = @id_rol
                WHERE p.habilitado = 1
                ORDER BY p.modulo, p.codigo;
            `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar permisos del rol:", error.message);
        res.status(500).json({
            mensaje: "Error al consultar permisos del rol"
        });
    }
});

// REGISTRAR UN ROL
router.post("/", async (req, res) => {
    try {
        const { nombre, descripcion, permisos } = req.body;
        const nombreLimpio = String(nombre || "").trim();

        if (!nombreLimpio) {
            return res.status(400).json({
                mensaje: "El nombre del rol es obligatorio."
            });
        }

        if (!Array.isArray(permisos)) {
            return res.status(400).json({
                mensaje: "La lista de permisos no es válida."
            });
        }

        const pool = await sql.connect();
        const transaction = new sql.Transaction(pool);

        await transaction.begin();

        try {
            const solicitud = new sql.Request(transaction);

            const existente = await solicitud
                .input("nombre", sql.NVarChar(160), nombreLimpio)
                .query(`
                    SELECT id_rol
                    FROM dbo.SIS_ROL
                    WHERE LOWER(nombre) = LOWER(@nombre);
                `);

            if (existente.recordset.length > 0) {
                await transaction.rollback();
                return res.status(409).json({
                    mensaje: "Ya existe un rol con ese nombre."
                });
            }

            const registro = await new sql.Request(transaction)
                .input("nombre", sql.NVarChar(160), nombreLimpio)
                .input("descripcion", sql.NVarChar(500), descripcion || null)
                .query(`
                    INSERT INTO dbo.SIS_ROL
                        (nombre, descripcion, habilitado)
                    OUTPUT INSERTED.id_rol
                    VALUES
                        (@nombre, @descripcion, 1);
                `);

            const idRol = registro.recordset[0].id_rol;

            for (const permiso of permisos) {
                await new sql.Request(transaction)
                    .input("id_rol", sql.BigInt, idRol)
                    .input("id_permiso", sql.BigInt, permiso.id_permiso)
                    .input("autorizado", sql.Bit, Boolean(permiso.autorizado))
                    .query(`
                        INSERT INTO dbo.SIS_ROL_PERMISO
                            (id_rol, id_permiso, autorizado)
                        VALUES
                            (@id_rol, @id_permiso, @autorizado);
                    `);
            }

            await transaction.commit();

            res.status(201).json({
                mensaje: "Rol creado correctamente.",
                id_rol: idRol
            });
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    } catch (error) {
        console.error("Error al registrar rol:", error.message);
        res.status(500).json({ mensaje: "Error al registrar rol." });
    }
});

// EDITAR UN ROL Y SUS PERMISOS
router.put("/:id", async (req, res) => {
    try {
        const idRol = Number(req.params.id);
        const { nombre, descripcion, permisos } = req.body;

        if (!Number.isSafeInteger(idRol) || idRol <= 0) {
            return res.status(400).json({
                mensaje: "Identificador de rol no válido."
            });
        }

        if (!String(nombre || "").trim() || !Array.isArray(permisos)) {
            return res.status(400).json({
                mensaje: "Los datos del rol no son válidos."
            });
        }

        const pool = await sql.connect();

        const rol = await pool.request()
            .input("id_rol", sql.BigInt, idRol)
            .query(`
                SELECT nombre
                FROM dbo.SIS_ROL
                WHERE id_rol = @id_rol;
            `);

        if (!rol.recordset.length) {
            return res.status(404).json({
                mensaje: "El rol no existe."
            });
        }

        if (rol.recordset[0].nombre.toLowerCase() === "administrador") {
            return res.status(403).json({
                mensaje: "El rol Administrador está protegido."
            });
        }

        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const duplicado = await new sql.Request(transaction)
                .input("id_rol", sql.BigInt, idRol)
                .input("nombre", sql.NVarChar(160), nombre.trim())
                .query(`
                    SELECT id_rol
                    FROM dbo.SIS_ROL
                    WHERE LOWER(nombre) = LOWER(@nombre)
                    AND id_rol <> @id_rol;
                `);

            if (duplicado.recordset.length) {
                await transaction.rollback();
                return res.status(409).json({
                    mensaje: "Ya existe otro rol con ese nombre."
                });
            }

            await new sql.Request(transaction)
                .input("id_rol", sql.BigInt, idRol)
                .input("nombre", sql.NVarChar(160), nombre.trim())
                .input("descripcion", sql.NVarChar(500), descripcion || null)
                .query(`
                    UPDATE dbo.SIS_ROL
                    SET nombre = @nombre,
                        descripcion = @descripcion
                    WHERE id_rol = @id_rol;
                `);

            await new sql.Request(transaction)
                .input("id_rol", sql.BigInt, idRol)
                .query(`
                    DELETE FROM dbo.SIS_ROL_PERMISO
                    WHERE id_rol = @id_rol;
                `);

            for (const permiso of permisos) {
                await new sql.Request(transaction)
                    .input("id_rol", sql.BigInt, idRol)
                    .input("id_permiso", sql.BigInt, permiso.id_permiso)
                    .input("autorizado", sql.Bit, Boolean(permiso.autorizado))
                    .query(`
                        INSERT INTO dbo.SIS_ROL_PERMISO
                            (id_rol, id_permiso, autorizado)
                        VALUES
                            (@id_rol, @id_permiso, @autorizado);
                    `);
            }

            await transaction.commit();

            res.json({ mensaje: "Rol actualizado correctamente." });
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    } catch (error) {
        console.error("Error al actualizar rol:", error.message);
        res.status(500).json({ mensaje: "Error al actualizar rol." });
    }
});

// HABILITAR O DESHABILITAR UN ROL
router.patch("/:id/estado", async (req, res) => {
    try {
        const idRol = Number(req.params.id);
        const { habilitado } = req.body;

        if (!Number.isSafeInteger(idRol) || idRol <= 0 ||
            typeof habilitado !== "boolean") {
            return res.status(400).json({
                mensaje: "Datos de estado no válidos."
            });
        }

        const pool = await sql.connect();

        const resultado = await pool.request()
            .input("id_rol", sql.BigInt, idRol)
            .input("habilitado", sql.Bit, habilitado)
            .query(`
                UPDATE dbo.SIS_ROL
                SET habilitado = @habilitado
                WHERE id_rol = @id_rol
                AND LOWER(nombre) <> 'administrador';

                SELECT @@ROWCOUNT AS afectados;
            `);

        if (resultado.recordset[0].afectados === 0) {
            return res.status(403).json({
                mensaje: "No se encontró el rol o está protegido."
            });
        }

        res.json({ mensaje: "Estado del rol actualizado." });
    } catch (error) {
        console.error("Error al cambiar estado del rol:", error.message);
        res.status(500).json({
            mensaje: "Error al cambiar estado del rol."
        });
    }
});

module.exports = router;
