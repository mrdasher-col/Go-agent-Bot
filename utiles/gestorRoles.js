const fs = require('node:fs');
const path = require('node:path');
const { PermissionFlagsBits } = require('discord.js');

/**
 * Carga el archivo Roles.json definido en el entorno o la ruta por defecto en etc/
 * @returns {Record<string, { id: string, important_role: boolean, permissions: string | string[] }>}
 */
function cargarConfigRoles() {
    try {
        const rutaRoles = process.env.DIRECTION_ROLES || path.join(__dirname, '..', 'etc', 'Roles.json');
        const rutaFinal = path.isAbsolute(rutaRoles) ? rutaRoles : path.resolve(process.cwd(), rutaRoles);
        if (!fs.existsSync(rutaFinal)) {
            console.warn(`[GestorRoles] No se encontró el archivo de roles en ${rutaFinal}`);
            return {};
        }
        const contenido = fs.readFileSync(rutaFinal, 'utf8');
        return JSON.parse(contenido);
    } catch (error) {
        console.error('[GestorRoles] Error al leer Roles.json:', error.message);
        return {};
    }
}

/**
 * Obtiene las definiciones de roles de Roles.json que posee un miembro
 * @param {import('discord.js').GuildMember} member
 */
function obtenerRolesDeMiembro(member) {
    if (!member || !member.roles) return [];
    const rolesConfig = cargarConfigRoles();
    const rolesEncontrados = [];

    for (const [nombreRol, datosRol] of Object.entries(rolesConfig)) {
        if (member.roles.cache.has(datosRol.id)) {
            rolesEncontrados.push({
                nombre: nombreRol,
                ...datosRol
            });
        }
    }

    return rolesEncontrados;
}

/**
 * Verifica si un miembro posee un permiso específico según Roles.json
 * Soporta administradores de Discord y dueños del servidor automáticamente
 * @param {import('discord.js').GuildMember} member
 * @param {string} permisoRequerido
 * @returns {boolean}
 */
function tienePermisoRol(member, permisoRequerido) {
    if (!member) return false;

    // Dueño del servidor siempre tiene permisos
    if (member.guild && member.guild.ownerId === member.id) {
        return true;
    }

    // Administrador nativo de Discord
    if (member.permissions && member.permissions.has(PermissionFlagsBits.Administrator)) {
        return true;
    }

    const rolesMiembro = obtenerRolesDeMiembro(member);

    for (const rol of rolesMiembro) {
        // Los roles con owner_commands tienen acceso a todos los comandos
        if (rol.permissions === 'owner_commands') {
            return true;
        }

        // Si los permisos están en un array
        if (Array.isArray(rol.permissions)) {
            if (rol.permissions.includes(permisoRequerido)) {
                return true;
            }
        } else if (typeof rol.permissions === 'string') {
            if (rol.permissions === permisoRequerido) {
                return true;
            }
        }
    }

    return false;
}

/**
 * Comprueba si el miembro tiene asignado al menos un rol catalogado como important_role en Roles.json
 * @param {import('discord.js').GuildMember} member
 * @returns {boolean}
 */
function esRolImportante(member) {
    if (!member || !member.roles) return false;
    const rolesMiembro = obtenerRolesDeMiembro(member);
    return rolesMiembro.some((r) => r.important_role === true);
}

/**
 * Devuelve la lista de nombres de roles que poseen un permiso dado según Roles.json
 * @param {string} permiso
 * @returns {string[]}
 */
function obtenerRolesConPermiso(permiso) {
    const rolesConfig = cargarConfigRoles();
    const resultado = [];

    for (const [nombreRol, datosRol] of Object.entries(rolesConfig)) {
        if (datosRol.permissions === 'owner_commands') {
            resultado.push(nombreRol);
        } else if (Array.isArray(datosRol.permissions) && datosRol.permissions.includes(permiso)) {
            resultado.push(nombreRol);
        } else if (datosRol.permissions === permiso) {
            resultado.push(nombreRol);
        }
    }

    return resultado;
}

module.exports = {
    cargarConfigRoles,
    obtenerRolesDeMiembro,
    tienePermisoRol,
    esRolImportante,
    obtenerRolesConPermiso
};
