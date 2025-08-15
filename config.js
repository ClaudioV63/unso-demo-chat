// Configuración del Chat UNSO
const CONFIG_CHAT_UNSO = {
    // URL del webhook n8n - CAMBIAR POR LA URL REAL
    webhookUrl: 'https://n8n.nexserver.ar/webhook/47beec69-2e9f-437f-a536-28bb1ee4b074',
    
    // Configuraciones adicionales
    timeoutRespuesta: 30000, // 30 segundos timeout
    reintentos: 3, // Número de reintentos en caso de error
    
    // Configuración de debug
    debug: true, // Cambiar a false en producción
    
    // Información de contacto para errores
    contactoSoporte: {
        telefono: '(011) 4567-8900',
        email: 'soporte@unso.edu.ar'
    }
};

// Exportar configuración
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CONFIG_CHAT_UNSO;
}
