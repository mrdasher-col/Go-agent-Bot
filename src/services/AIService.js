/**
 * Servicio de Inteligencia Artificial con soporte para Streaming y Modo Agéntico (Junta de IAs)
 */
class AIService {
    /**
     * Construye el prompt con las habilidades de formato Discord y Modo Agéntico
     * @param {string} promptUsuario 
     * @returns {string}
     */
    static construirPrompt(promptUsuario) {
        const esModoAgentico = String(process.env.AI_AGENTIC_MODE).toLowerCase() === 'true';

        let promptSistema = `[SKILL HABILIDAD: FORMATO Y ESTILO DISCORD]
Tus respuestas deben estar adaptadas perfectamente para Discord:
- Usa Markdown limpio de Discord (**negrita**, *cursiva*, > citas en bloque, \`código en línea\`, \`\`\`bloques de código\`\`\`).
- Decora con emojis expresivos y títulos estructurados.
- Evita párrafos gigantescos sin formato. Organiza la información visualmente.
- Responde en español salvo que el usuario solicite otro idioma.
- Prioriza respuestas útiles, verificables y directas.
- No inventes datos ni atribuciones; indica claramente si algo es incierto.
- Mantén el texto por debajo de 1900 caracteres cuando sea posible.

`;

        if (esModoAgentico) {
            promptSistema += `[MODO AGÉNTICO: JUNTA DE INTELIGENCIAS ARTIFICIALES]
Debes actuar como un Consejo/Junta de IAs colaborando para resolver el problema o acertijo planteado.
Estructura tu respuesta mostrando el proceso de trabajo en equipo:

🏛️ **JUNTA DE IAs - DELIBERACIÓN Y RESOLUCIÓN**

🧭 **Analista & Estratega**:
Desglosa el problema/acertijo, identifica los puntos clave y define la estrategia.

⚙️ **Especialista Lógico & Deductivo**:
Resuelve los acertijos, conecta los datos y realiza las deducciones paso a paso.

📜 **Sintetizador & Conclusión Final**:
Une todas las piezas y presenta la respuesta final de forma impecable y directa.

`;
        }

        return `${promptSistema}\n[CONSULTA DEL USUARIO]:\n${promptUsuario}`;
    }

    static async buscarContextoWeb(prompt) {
        const activada = String(process.env.AI_CAN_SEARCH).toLowerCase() === 'true';
        const apiKey = process.env.SERPAPI_KEY;
        if (!activada || !apiKey) return '';

        const params = new URLSearchParams({
            engine: 'google',
            q: prompt.slice(0, 500),
            api_key: apiKey,
            num: '5',
            hl: 'es'
        });

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);

        try {
            const response = await fetch(`https://serpapi.com/search.json?${params}`, {
                signal: controller.signal
            });
            if (!response.ok) return '';

            const data = await response.json();
            const resultados = (data.organic_results || [])
                .slice(0, 5)
                .map((resultado, indice) => (
                    `${indice + 1}. ${resultado.title || 'Sin título'}\n` +
                    `${resultado.snippet || ''}\n${resultado.link || ''}`
                ));

            if (!resultados.length) return '';
            return `\n[RESULTADOS WEB VERIFICABLES]\nUsa estos datos solo como contexto y conserva las fuentes:\n${resultados.join('\n\n')}\n`;
        } catch (error) {
            console.warn('[IA] No se pudo completar la búsqueda web:', error.message);
            return '';
        } finally {
            clearTimeout(timeout);
        }
    }

    /**
     * Realiza una consulta con streaming a la API de Gemini / LLM configurada
     * @param {string} prompt 
     * @param {Function} onChunk - Callback (textoAcumulado, esFinal)
     */
    static async consultarStream(prompt, onChunk) {
        const apiKey = process.env.IA_API_KEY;
        const model = process.env.AI_MODEL || 'gemini-3.1-flash-lite';
        const temperatura = Number.parseFloat(process.env.AI_MODEL_TEMPERATURE || '0.7');
        const timeoutMs = Number.parseInt(process.env.AI_TIMEOUT_MS || '90000', 10);

        if (!apiKey) {
            throw new Error('No se encontró IA_API_KEY en el archivo .env');
        }

        const consultaLimpia = String(prompt).trim();
        if (!consultaLimpia) throw new Error('La consulta no puede estar vacía.');
        if (consultaLimpia.length > 2000) throw new Error('La consulta supera el límite de 2000 caracteres.');

        const contextoWeb = await this.buscarContextoWeb(consultaLimpia);
        const promptFinal = `${this.construirPrompt(consultaLimpia)}${contextoWeb}`;
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), Number.isFinite(timeoutMs) ? timeoutMs : 90000);

        let response;
        try {
            response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                signal: controller.signal,
                body: JSON.stringify({
                    systemInstruction: {
                        parts: [{ text: 'Eres un asistente de Discord preciso, seguro y útil.' }]
                    },
                    contents: [
                        {
                            role: 'user',
                            parts: [{ text: promptFinal }]
                        }
                    ],
                    generationConfig: {
                        temperature: Number.isFinite(temperatura) ? temperatura : 0.7,
                        maxOutputTokens: 2048
                    }
                })
            });
        } catch (error) {
            clearTimeout(timeout);
            if (controller.signal.aborted) {
                throw new Error('La respuesta de la IA excedió el tiempo máximo configurado.');
            }
            throw error;
        }

        if (!response.ok) {
            const errText = await response.text();
            clearTimeout(timeout);
            throw new Error(`Error API (${response.status}): ${errText}`);
        }

        if (!response.body) {
            clearTimeout(timeout);
            throw new Error('La API no devolvió un flujo de respuesta.');
        }

        let textoAcumulado = '';
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        const procesarLinea = async (linea) => {
            const lineaLimpia = linea.trim();
            if (!lineaLimpia.startsWith('data:')) return;

            const jsonStr = lineaLimpia.slice(5).trim();
            if (!jsonStr || jsonStr === '[DONE]') return;

            let parsed;
            try {
                parsed = JSON.parse(jsonStr);
            } catch (error) {
                throw new Error(`Respuesta SSE inválida de la IA: ${error.message}`);
            }
            const partes = parsed?.candidates?.[0]?.content?.parts || [];
            const textoNuevo = partes.map((parte) => parte.text || '').join('');
            if (!textoNuevo) return;

            textoAcumulado += textoNuevo;
            if (typeof onChunk === 'function') {
                await onChunk(textoAcumulado, false);
            }
        };

        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                const lineas = buffer.split('\n');
                buffer = lineas.pop() || '';

                for (const linea of lineas) {
                    await procesarLinea(linea);
                }
            }

            buffer += decoder.decode();
            if (buffer.trim()) {
                await procesarLinea(buffer);
            }
        } catch (error) {
            if (controller.signal.aborted) {
                throw new Error('La respuesta de la IA excedió el tiempo máximo configurado.');
            }
            throw error;
        } finally {
            reader.releaseLock();
            clearTimeout(timeout);
        }

        if (typeof onChunk === 'function') {
            await onChunk(textoAcumulado, true);
        }

        return textoAcumulado;
    }
}

module.exports = AIService;
