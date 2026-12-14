
const express = require("express");
const router = express.Router();

const { sql } = require("../config/database");

// ======================================================
// VALIDAR QUE EL USUARIO AUTENTICADO SEA ADMINISTRADOR
// ======================================================

async function esAdministrador(pool, idUsuario) {
    if (!idUsuario) return false;

    const resultado = await pool.request()
        .input("id_admin", sql.BigInt, idUsuario)
        .query(`
            SELECT TOP 1 1 AS es_administrador
            FROM dbo.SIS_USUARIO u
            INNER JOIN dbo.SIS_COLABORADOR c
                ON c.id_colaborador = u.id_colaborador
            INNER JOIN dbo.SIS_USUARIO_ROL ur
                ON ur.id_usuario = u.id_usuario
            INNER JOIN dbo.SIS_ROL r
                ON r.id_rol = ur.id_rol
            WHERE u.id_usuario = @id_admin
                AND u.estado_usuario = N'Activo'
                AND c.estado_colaborador = N'Activo'
                AND ur.estado_asignacion = N'Activo'
                AND (
                    ur.fecha_finalizacion IS NULL
                    OR ur.fecha_finalizacion > SYSDATETIME()
                )
                AND r.nombre = N'Administrador'
                AND r.habilitado = 1;
        `);

    return resultado.recordset.length > 0;
}

async function exigirAdministrador(req, res, pool) {
    const idUsuario = req.usuario?.id_usuario;

    if (!idUsuario) {
        res.status(401).json({
            mensaje: "No se pudo identificar al usuario autenticado."
        });
        return false;
    }

    const autorizado = await esAdministrador(pool, idUsuario);

    if (!autorizado) {
        res.status(403).json({
            mensaje: "Solo el Administrador puede administrar roles."
        });
        return false;
    }

    return true;
}

// ======================================================
// VALIDACIONES
// ======================================================

function validarNombre(nombre) {
    if (typeof nombre !== "string") return null;

    const limpio = nombre.trim();

    if (!limpio || limpio.length > 80) return null;

    if (limpio.toLowerCase() === "administrador") return null;

    return limpio;
}

function validarDescripcion(descripcion) {
    if (
        descripcion !== undefined &&
        descripcion !== null &&
        typeof descripcion !== "string"
    ) {
        return null;
    }

    const limpia = String(descripcion || "").trim();

    if (limpia.length > 250) return null;

    return limpia || null;
}

function validarPermisos(permisos) {
    if (!Array.isArray(permisos)) return false;

    const ids = permisos.map((permiso) =>
        Number(permiso?.id_permiso)
    );

    if (ids.some((id) =>
        !Number.isSafeInteger(id) || id <= 0
    )) {
        return false;
    }

    if (new Set(ids).size !== ids.length) return false;

    return permisos.every((permiso) =>
        typeof permiso.autorizado === "boolean"
    );
}

function validarClasificacionTecnica(valor) {
    return valor === undefined || typeof valor === "boolean";
}

async function validarPermisosExistentes(request, permisos) {
    for (const permiso of permisos) {
        const resultado = await request
            .input(
                `id_permiso_${permiso.id_permiso}`,
                sql.BigInt,
                permiso.id_permiso
            )
            .query(`
                SELECT id_permiso
                FROM dbo.SIS_PERMISO
                WHERE id_permiso = @id_permiso_${permiso.id_permiso}
                    AND habilitado = 1;
            `);

        if (!resultado.recordset.length) {
            throw new Error(
                `El permiso ${permiso.id_permiso} no existe o está deshabilitado.`
            );
        }
    }
}

async function guardarPermisos(transaction, idRol, permisos) {
    for (const permiso of permisos) {
        await new sql.Request(transaction)
            .input("id_rol", sql.BigInt, idRol)
            .input("id_permiso", sql.BigInt, permiso.id_permiso)
            .input("autorizado", sql.Bit, permiso.autorizado)
            .query(`
                INSERT INTO dbo.SIS_ROL_PERMISO (
                    id_rol,
                    id_permiso,
                    autorizado
                )
                VALUES (
                    @id_rol,
                    @id_permiso,
                    @autorizado
                );
            `);
    }
}

// ======================================================
// CONSULTAR TODOS LOS ROLES
// ======================================================

router.get("/", async (_req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_rol,
                nombre,
                descripcion,
                habilitado,
                es_rol_tecnico
            FROM dbo.SIS_ROL
            ORDER BY nombre;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar roles:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar roles."
        });
    }
});

// ======================================================
// CONSULTAR TODOS LOS PERMISOS
// ======================================================

router.get("/permisos", async (_req, res) => {
    try {
        const pool = await sql.connect();

        const resultado = await pool.request().query(`
            SELECT
                id_permiso,
                codigo,
                nombre,
                modulo,
                descripcion,
                habilitado
            FROM dbo.SIS_PERMISO
            WHERE habilitado = 1
            ORDER BY modulo, codigo;
        `);

        res.json(resultado.recordset);
    } catch (error) {
        console.error("Error al consultar permisos:", error.message);

        res.status(500).json({
            mensaje: "Error al consultar permisos."
        });
    }
});

// ======================================================
// CONSULTAR PERMISOS DE UN ROL
// ======================================================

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
        console.error(
            "Error al consultar permisos del rol:",
            error.message
        );

        res.status(500).json({
            mensaje: "Error al consultar permisos del rol."
        });
    }
});

// ======================================================
// REGISTRAR UN ROL
// ======================================================

router.post("/", async (req, res) => {
    let transaction;

    try {
        const pool = await sql.connect();

        if (!await exigirAdministrador(req, res, pool)) return;

        const nombre = validarNombre(req.body.nombre);
        const descripcion = validarDescripcion(req.body.descripcion);
        const permisos = req.body.permisos;
        const esTecnico = req.body.es_rol_tecnico ?? false;

        if (!nombre) {
            return res.status(400).json({
                mensaje: "El nombre es obligatorio, máximo 80 caracteres y no puede ser Administrador."
            });
        }

        if (descripcion === null && req.body.descripcion != null) {
            return res.status(400).json({
                mensaje: "La descripción no es válida."
            });
        }

        if (!validarPermisos(permisos)) {
            return res.status(400).json({
                mensaje: "La lista de permisos contiene datos no válidos."
            });
        }

        if (!validarClasificacionTecnica(esTecnico)) {
            return res.status(400).json({
                mensaje: "La clasificación técnica no es válida."
            });
        }

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        const request = new sql.Request(transaction);

        const duplicado = await request
            .input("nombre", sql.NVarChar(80), nombre)
            .query(`
                SELECT id_rol
                FROM dbo.SIS_ROL
                WHERE LOWER(LTRIM(RTRIM(nombre))) = LOWER(@nombre);
            `);

        if (duplicado.recordset.length) {
            await transaction.rollback();
            transaction = null;

            return res.status(409).json({
                mensaje: "Ya existe un rol con ese nombre."
            });
        }

        await validarPermisosExistentes(
            new sql.Request(transaction),
            permisos
        );

        const registro = await new sql.Request(transaction)
            .input("nombre", sql.NVarChar(80), nombre)
            .input("descripcion", sql.NVarChar(250), descripcion)
            .input("es_rol_tecnico", sql.Bit, esTecnico)
            .query(`
                INSERT INTO dbo.SIS_ROL (
                    nombre,
                    descripcion,
                    habilitado,
                    es_rol_tecnico
                )
                OUTPUT INSERTED.id_rol
                VALUES (
                    @nombre,
                    @descripcion,
                    1,
                    @es_rol_tecnico
                );
            `);

        const idRol = registro.recordset[0].id_rol;

        await guardarPermisos(transaction, idRol, permisos);

        await transaction.commit();
        transaction = null;

        res.status(201).json({
            mensaje: "Rol creado correctamente.",
            id_rol: idRol,
            es_rol_tecnico: esTecnico
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (_) {}
        }

        console.error("Error al registrar rol:", error.message);

        res.status(500).json({
            mensaje: "Error al registrar el rol."
        });
    }
});

// ======================================================
// EDITAR UN ROL Y SUS PERMISOS
// ======================================================

router.put("/:id", async (req, res) => {
    let transaction;

    try {
        const idRol = Number(req.params.id);

        if (!Number.isSafeInteger(idRol) || idRol <= 0) {
            return res.status(400).json({
                mensaje: "Identificador de rol no válido."
            });
        }

        const pool = await sql.connect();

        if (!await exigirAdministrador(req, res, pool)) return;

        const nombre = validarNombre(req.body.nombre);
        const descripcion = validarDescripcion(req.body.descripcion);
        const permisos = req.body.permisos;
        const esTecnico = req.body.es_rol_tecnico ?? false;

        if (!nombre) {
            return res.status(400).json({
                mensaje: "El nombre es obligatorio, máximo 80 caracteres y no puede ser Administrador."
            });
        }

        if (descripcion === null && req.body.descripcion != null) {
            return res.status(400).json({
                mensaje: "La descripción no es válida."
            });
        }

        if (!validarPermisos(permisos)) {
            return res.status(400).json({
                mensaje: "La lista de permisos contiene datos no válidos."
            });
        }

        if (!validarClasificacionTecnica(esTecnico)) {
            return res.status(400).json({
                mensaje: "La clasificación técnica no es válida."
            });
        }

        const consultaRol = await pool.request()
            .input("id_rol", sql.BigInt, idRol)
            .query(`
                SELECT id_rol, nombre
                FROM dbo.SIS_ROL
                WHERE id_rol = @id_rol;
            `);

        if (!consultaRol.recordset.length) {
            return res.status(404).json({
                mensaje: "El rol no existe."
            });
        }

        if (
            consultaRol.recordset[0].nombre
                .trim()
                .toLowerCase() === "administrador"
        ) {
            return res.status(403).json({
                mensaje: "El rol Administrador está protegido."
            });
        }

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        const duplicado = await new sql.Request(transaction)
            .input("id_rol", sql.BigInt, idRol)
            .input("nombre", sql.NVarChar(80), nombre)
            .query(`
                SELECT id_rol
                FROM dbo.SIS_ROL
                WHERE LOWER(LTRIM(RTRIM(nombre))) = LOWER(@nombre)
                    AND id_rol <> @id_rol;
            `);

        if (duplicado.recordset.length) {
            await transaction.rollback();
            transaction = null;

            return res.status(409).json({
                mensaje: "Ya existe otro rol con ese nombre."
            });
        }

        await validarPermisosExistentes(
            new sql.Request(transaction),
            permisos
        );

        await new sql.Request(transaction)
            .input("id_rol", sql.BigInt, idRol)
            .input("nombre", sql.NVarChar(80), nombre)
            .input("descripcion", sql.NVarChar(250), descripcion)
            .input("es_rol_tecnico", sql.Bit, esTecnico)
            .query(`
                UPDATE dbo.SIS_ROL
                SET
                    nombre = @nombre,
                    descripcion = @descripcion,
                    es_rol_tecnico = @es_rol_tecnico
                WHERE id_rol = @id_rol;
            `);

        await new sql.Request(transaction)
            .input("id_rol", sql.BigInt, idRol)
            .query(`
                DELETE FROM dbo.SIS_ROL_PERMISO
                WHERE id_rol = @id_rol;
            `);

        await guardarPermisos(transaction, idRol, permisos);

        await transaction.commit();
        transaction = null;

        res.json({
            mensaje: "Rol actualizado correctamente.",
            es_rol_tecnico: esTecnico
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (_) {}
        }

        console.error("Error al actualizar rol:", error.message);

        res.status(500).json({
            mensaje: "Error al actualizar el rol."
        });
    }
});

// ======================================================
// HABILITAR O DESHABILITAR UN ROL
// ======================================================

router.patch("/:id/estado", async (req, res) => {
    try {
        const idRol = Number(req.params.id);
        const { habilitado } = req.body;

        if (
            !Number.isSafeInteger(idRol) ||
            idRol <= 0 ||
            typeof habilitado !== "boolean"
        ) {
            return res.status(400).json({
                mensaje: "Los datos del estado no son válidos."
            });
        }

        const pool = await sql.connect();

        if (!await exigirAdministrador(req, res, pool)) return;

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

        if (
            rol.recordset[0].nombre
                .trim()
                .toLowerCase() === "administrador"
        ) {
            return res.status(403).json({
                mensaje: "El rol Administrador está protegido."
            });
        }

        await pool.request()
            .input("id_rol", sql.BigInt, idRol)
            .input("habilitado", sql.Bit, habilitado)
            .query(`
                UPDATE dbo.SIS_ROL
                SET habilitado = @habilitado
                WHERE id_rol = @id_rol;
            `);

        res.json({
            mensaje: habilitado
                ? "El rol se habilitó correctamente."
                : "El rol se deshabilitó correctamente."
        });

    } catch (error) {
        console.error(
            "Error al cambiar el estado del rol:",
            error.message
        );

        res.status(500).json({
            mensaje: "Error al cambiar el estado del rol."
        });
    }
});

module.exports = router;
