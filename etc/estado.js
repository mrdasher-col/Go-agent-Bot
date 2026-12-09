const { MessageFlags } = require('discord.js');

let mantenimiento = false;

function estaEnMantenimiento() {
    return mantenimiento;
}

function establecerMantenimiento(activo) {
    mantenimiento = activo;
    return mantenimiento;
}

async function verificarMantenimiento(interaccion) {
    if (!mantenimiento) {
        return false;
    }

    const esInteraccion = typeof interaccion.isRepliable === 'function' && interaccion.isRepliable();
    if (!esInteraccion && typeof interaccion.reply !== 'function') {
        return false;
    }

    const respuesta = {
        content: 'El bot está en modo mantenimiento. Por favor, espera un momento.',
        ...(esInteraccion ? { flags: MessageFlags.Ephemeral } : {})
    };

    if (esInteraccion) {
        if (interaccion.replied || interaccion.deferred) {
            await interaccion.followUp(respuesta);
        } else {
            await interaccion.reply(respuesta);
        }
    } else {
        await interaccion.reply(respuesta.content);
    }

    return true;
}

module.exports = {
    estaEnMantenimiento,
    establecerMantenimiento,
    verificarMantenimiento
};