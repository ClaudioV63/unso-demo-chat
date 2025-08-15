// Gestión del chat de la Universidad UNSO
class ChatUNSO {
    constructor() {
        this.inicializarElementos();
        this.configurarEventos();
        this.chatAbierto = false;
        this.mensajesSimulados = this.obtenerMensajesSimulados();
        
        // Configuración del webhook n8n
        this.webhookUrl = CONFIG_CHAT_UNSO.webhookUrl;
        this.chatbotId = this.generarChatbotId();
        this.contadorMensajes = 0;
        this.timeoutRespuesta = CONFIG_CHAT_UNSO.timeoutRespuesta;
        this.debug = CONFIG_CHAT_UNSO.debug;
    }

    // Inicializar referencias a elementos del DOM
    inicializarElementos() {
        this.botonChat = document.getElementById('botonChat');
        this.ventanaChat = document.getElementById('ventanaChat');
        this.botonCerrar = document.getElementById('botonCerrar');
        this.botonReiniciar = document.getElementById('botonReiniciar');
        this.overlayChat = document.getElementById('overlayChat');
        this.areaMensajes = document.getElementById('areaMensajes');
        this.campoMensaje = document.getElementById('campoMensaje');
        this.botonEnviar = document.getElementById('botonEnviar');
        this.botonesRapidos = document.querySelectorAll('.boton-rapido');
    }

    // Configurar todos los eventos del chat
    configurarEventos() {
        // Eventos para abrir/cerrar chat
        this.botonChat.addEventListener('click', () => this.abrirChat());
        this.botonCerrar.addEventListener('click', () => this.cerrarChat());
        this.botonReiniciar.addEventListener('click', () => this.reiniciarChat());
        this.overlayChat.addEventListener('click', () => this.cerrarChat());

        // Eventos para enviar mensajes
        this.botonEnviar.addEventListener('click', () => this.enviarMensaje());
        this.campoMensaje.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.enviarMensaje();
            }
        });

        // Eventos para botones de preguntas rápidas
        this.botonesRapidos.forEach(boton => {
            boton.addEventListener('click', async () => {
                const pregunta = boton.getAttribute('data-pregunta');
                await this.manejarPreguntaRapida(pregunta);
            });
        });

        // Evento para habilitar/deshabilitar botón enviar
        this.campoMensaje.addEventListener('input', () => {
            this.actualizarEstadoBotonEnviar();
        });

        // Eventos de teclado para accesibilidad
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.chatAbierto) {
                this.cerrarChat();
            }
        });
    }

    // Abrir la ventana del chat
    abrirChat() {
        this.chatAbierto = true;
        this.ventanaChat.classList.add('activa');
        this.overlayChat.classList.add('activo');
        this.botonChat.style.display = 'none';
        
        // Enfocar el campo de mensaje después de la animación
        setTimeout(() => {
            this.campoMensaje.focus();
        }, 300);
        
        // Desplazar al último mensaje
        this.desplazarAlUltimoMensaje();
    }

    // Cerrar la ventana del chat
    cerrarChat() {
        this.chatAbierto = false;
        this.ventanaChat.classList.remove('activa');
        this.overlayChat.classList.remove('activo');
        
        // Mostrar botón flotante después de la animación
        setTimeout(() => {
            this.botonChat.style.display = 'flex';
        }, 300);
    }

    // Reiniciar la conversación del chat
    reiniciarChat() {
        // Limpiar el área de mensajes
        this.areaMensajes.innerHTML = '';
        
        // Agregar mensaje de bienvenida inicial
        const mensajeBienvenida = document.createElement('div');
        mensajeBienvenida.className = 'mensaje-bienvenida';
        mensajeBienvenida.innerHTML = `
            <div class="mensaje asistente">
                <div class="contenido-mensaje">
                    <p>¡Hola! Soy el asistente virtual de la Universidad UNSO. Estoy aquí para ayudarte con información sobre:</p>
                    <ul>
                        <li>Carreras y programas académicos</li>
                        <li>Proceso de inscripción</li>
                        <li>Novedades y eventos</li>
                        <li>Información general de la universidad</li>
                    </ul>
                    <p>¿En qué puedo asistirte?</p>
                </div>
            </div>
        `;
        
        this.areaMensajes.appendChild(mensajeBienvenida);
        
        // Limpiar campo de mensaje
        this.campoMensaje.value = '';
        this.actualizarEstadoBotonEnviar();
        
        // Enfocar el campo de mensaje
        this.campoMensaje.focus();
        
        // Desplazar al mensaje inicial
        this.desplazarAlUltimoMensaje();
        
        // Mostrar confirmación visual
        this.mostrarNotificacionReinicio();
    }

    // Mostrar notificación de reinicio
    mostrarNotificacionReinicio() {
        const notificacion = document.createElement('div');
        notificacion.className = 'notificacion-reinicio';
        notificacion.innerHTML = '<i class="fas fa-redo-alt"></i> Chat reiniciado';
        notificacion.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: var(--color-fondo-secundario);
            color: var(--color-texto-secundario);
            padding: 0.75rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
            z-index: 10000;
            font-size: 0.9rem;
            font-weight: 500;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.3s ease;
        `;
        
        document.body.appendChild(notificacion);
        
        // Mostrar notificación
        setTimeout(() => {
            notificacion.style.opacity = '1';
            notificacion.style.transform = 'translateX(0)';
        }, 100);
        
        // Ocultar y eliminar notificación
        setTimeout(() => {
            notificacion.style.opacity = '0';
            notificacion.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notificacion.parentNode) {
                    notificacion.parentNode.removeChild(notificacion);
                }
            }, 300);
        }, 2000);
    }

    // Enviar mensaje del usuario
    async enviarMensaje() {
        const mensaje = this.campoMensaje.value.trim();
        if (!mensaje) return;

        // Agregar mensaje del usuario
        this.agregarMensaje(mensaje, 'usuario');
        this.campoMensaje.value = '';
        this.actualizarEstadoBotonEnviar();

        // Enviar al webhook n8n y obtener respuesta
        await this.enviarMensajeWebhook(mensaje);
    }

    // Manejar preguntas rápidas predefinidas
    async manejarPreguntaRapida(tipoPregunta) {
        let pregunta = '';
        
        switch(tipoPregunta) {
            case 'novedades':
                pregunta = '¿Cuáles son las últimas novedades de la universidad?';
                break;
            case 'carreras':
                pregunta = '¿Qué carreras y cursos ofrece la universidad?';
                break;
            case 'inscripciones':
                pregunta = '¿Cómo puedo inscribirme en la universidad?';
                break;
        }

        if (pregunta) {
            this.agregarMensaje(pregunta, 'usuario');
            await this.enviarMensajeWebhook(pregunta);
        }
    }

    // Agregar mensaje al área de chat
    agregarMensaje(texto, tipo, esHTML = false) {
        const mensajeDiv = document.createElement('div');
        mensajeDiv.className = `mensaje ${tipo}`;

        const contenidoDiv = document.createElement('div');
        contenidoDiv.className = 'contenido-mensaje';

        if (esHTML) {
            contenidoDiv.innerHTML = texto;
        } else {
            contenidoDiv.textContent = texto;
        }

        mensajeDiv.appendChild(contenidoDiv);
        this.areaMensajes.appendChild(mensajeDiv);
        
        this.desplazarAlUltimoMensaje();
    }

    // Generar ID único para el chatbot
    generarChatbotId() {
        /*
        const fecha = new Date().toISOString().split('T')[0];
        const numeroAleatorio = Math.floor(Math.random() * 100000000);
        return `usr_${numeroAleatorio}_${fecha}`;
        */
        return 'usr_123456789_2025-08-15';
    }

    // Generar ID único para cada mensaje
    generarMensajeId() {
        this.contadorMensajes++;
        return Date.now().toString() + this.contadorMensajes.toString().padStart(3, '0');
    }

    // Enviar mensaje al webhook n8n
    async enviarMensajeWebhook(pregunta) {
        // Mostrar indicador de escritura
        this.mostrarIndicadorEscritura();

        try {
            const payload = {
                chatbot_id: this.chatbotId,
                pregunta: pregunta,
                mensaje_id: this.generarMensajeId(),
                timestamp: new Date().toISOString(),
                mensaje_tipo: "texto"
            };


            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeoutRespuesta);

            const response = await fetch(this.webhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(payload),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            // Ocultar indicador de escritura
            this.ocultarIndicadorEscritura();

            // Procesar respuesta
            this.procesarRespuestaWebhook(data);

        } catch (error) {
            console.error('Error al conectar con el webhook:', error);
            
            // Ocultar indicador de escritura
            this.ocultarIndicadorEscritura();
            
            // Mostrar mensaje de error
            this.mostrarMensajeError();
        }
    }

    // Procesar respuesta del webhook n8n
    procesarRespuestaWebhook(data) {
        try {
            // Verificar si la respuesta es un array
            const respuesta = Array.isArray(data) ? data[0] : data;

            if (respuesta.estado === true) {
                // Estado exitoso - convertir datos a HTML y mostrar
                const htmlFormateado = this.convertirMarkdownAHTML(respuesta.datos);
                this.agregarMensaje(htmlFormateado, 'asistente', true);
            } else {
                // Estado de error - convertir mensaje a HTML y mostrar
                const htmlFormateado = this.convertirMarkdownAHTML(respuesta.mensaje);
                this.agregarMensaje(htmlFormateado, 'asistente', true);
            }
        } catch (error) {
            console.error('Error al procesar respuesta:', error);
            this.mostrarMensajeError();
        }
    }

    // Convertir texto con formato Markdown a HTML
    convertirMarkdownAHTML(texto) {
        if (!texto) return '';

        let html = texto;

        // Convertir títulos Markdown
        html = html.replace(/^### (.*$)/gm, '<h3>$1</h3>');
        html = html.replace(/^## (.*$)/gm, '<h2>$1</h2>');
        html = html.replace(/^# (.*$)/gm, '<h1>$1</h1>');

        // Convertir saltos de línea dobles a párrafos
        html = html.replace(/\n\n/g, '</p><p>');
        html = '<p>' + html + '</p>';

        // Convertir texto en negrita **texto** a <strong>
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // Convertir enlaces [texto](url) a <a>
        html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

        // Convertir listas numeradas
        html = html.replace(/^(\d+\.\s.*?)(?=\n\d+\.|\n[^-\s]|\n$|$)/gms, (match) => {
            const lines = match.trim().split('\n');
            let content = lines[0].replace(/^\d+\.\s/, '');
            let subList = '';
            
            for (let i = 1; i < lines.length; i++) {
                if (/^\s+[-*]\s/.test(lines[i])) {
                    if (!subList) subList = '<ul>';
                    subList += `<li>${lines[i].replace(/^\s*[-*]\s/, '')}</li>`;
                }
            }
            if (subList) subList += '</ul>';
            
            return `<li>${content}${subList}</li>`;
        });
        
        html = html.replace(/(<li>.*?<\/li>)+/gs, '<ol>$&</ol>');

        // Convertir listas con viñetas independientes
        html = html.replace(/^([-*]\s.*)$/gm, '<li>$1</li>');
        html = html.replace(/<li>[-*]\s(.*)<\/li>/g, '<li>$1</li>');
        html = html.replace(/(<li>(?!.*<ol>).*?<\/li>)+/gs, '<ul>$&</ul>');

        // Limpiar párrafos vacíos
        html = html.replace(/<p>\s*<\/p>/g, '');
        html = html.replace(/<p><\/p>/g, '');

        // Manejar párrafos que contienen listas
        html = html.replace(/<p>(.*?)<\/p>/gs, (match, content) => {
            if (content.includes('<ol>') || content.includes('<ul>')) {
                return content;
            }
            return match;
        });

        // Convertir saltos de línea simples dentro de párrafos a <br>
        html = html.replace(/<p>(.*?)<\/p>/gs, (match, content) => {
            if (!content.includes('<ol>') && !content.includes('<ul>')) {
                const formattedContent = content.replace(/\n/g, '<br>');
                return `<p>${formattedContent}</p>`;
            }
            return match;
        });

        return html;
    }

    // Mostrar mensaje de error cuando falla la conexión
    mostrarMensajeError() {
        const mensajeError = `
            <p><strong>⚠️ Error de Conexión</strong></p>
            <p>No se pudo conectar con el servidor. Por favor:</p>
            <ul>
                <li>Verifica tu conexión a internet</li>
                <li>Intenta nuevamente en unos momentos</li>
                <li>Si el problema persiste, contacta a soporte técnico</li>
            </ul>
            <p><strong>📞 Soporte:</strong> ${CONFIG_CHAT_UNSO.contactoSoporte.telefono}</p>
            <p><strong>📧 Email:</strong> ${CONFIG_CHAT_UNSO.contactoSoporte.email}</p>
        `;
        this.agregarMensaje(mensajeError, 'asistente', true);
    }

    // Simular respuesta del asistente virtual (mantener para fallback)
    simularRespuestaAsistente(preguntaUsuario, tipoPregunta = null) {
        // Mostrar indicador de escritura
        this.mostrarIndicadorEscritura();

        // Simular delay de respuesta
        setTimeout(() => {
            this.ocultarIndicadorEscritura();
            
            let respuesta = '';
            
            if (tipoPregunta) {
                respuesta = this.obtenerRespuestaPredefinida(tipoPregunta);
            } else {
                respuesta = this.generarRespuestaContextual(preguntaUsuario);
            }

            this.agregarMensaje(respuesta, 'asistente', true);
        }, 1500 + Math.random() * 1000); // Delay aleatorio entre 1.5-2.5s
    }

    // Obtener respuesta predefinida según el tipo
    obtenerRespuestaPredefinida(tipo) {
        const respuestas = {
            novedades: `
                <p><strong>📢 Últimas Novedades de UNSO</strong></p>
                <ul>
                    <li><strong>Inscripciones 2024:</strong> Ya están abiertas las inscripciones para el ciclo académico 2024</li>
                    <li><strong>Nueva carrera:</strong> Lanzamos la Licenciatura en Ciencias de Datos</li>
                    <li><strong>Becas disponibles:</strong> Programa de becas de excelencia académica</li>
                    <li><strong>Campus virtual:</strong> Nuevas herramientas de aprendizaje online</li>
                </ul>
                <p>¿Te interesa alguna novedad en particular?</p>
            `,
            carreras: `
                <p><strong>🎓 Nuestras Carreras y Programas</strong></p>
                <p><strong>Grado:</strong></p>
                <ul>
                    <li>Ingeniería en Sistemas</li>
                    <li>Administración de Empresas</li>
                    <li>Psicología</li>
                    <li>Ciencias de Datos <em>(¡Nuevo!)</em></li>
                    <li>Marketing Digital</li>
                </ul>
                <p><strong>Posgrado:</strong></p>
                <ul>
                    <li>MBA Ejecutivo</li>
                    <li>Especialización en IA</li>
                    <li>Maestría en Gestión</li>
                </ul>
                <p>¿Sobre qué carrera te gustaría saber más?</p>
            `,
            inscripciones: `
                <p><strong>📝 Proceso de Inscripción</strong></p>
                <p><strong>Pasos a seguir:</strong></p>
                <ol>
                    <li><strong>Completar formulario online</strong> en nuestro sitio web</li>
                    <li><strong>Presentar documentación:</strong>
                        <ul>
                            <li>Certificado de estudios secundarios</li>
                            <li>DNI o documento de identidad</li>
                            <li>2 fotos carnet</li>
                        </ul>
                    </li>
                    <li><strong>Realizar entrevista</strong> con el coordinador académico</li>
                    <li><strong>Confirmar inscripción</strong> con el pago de la matrícula</li>
                </ol>
                <p><strong>📞 Contacto:</strong> (011) 4567-8900</p>
                <p>¿Necesitas ayuda con algún paso específico?</p>
            `
        };

        return respuestas[tipo] || this.generarRespuestaGenerica();
    }

    // Generar respuesta contextual basada en palabras clave
    generarRespuestaContextual(pregunta) {
        const preguntaLower = pregunta.toLowerCase();
        
        if (preguntaLower.includes('horario') || preguntaLower.includes('hora')) {
            return `
                <p><strong>🕒 Horarios de Atención</strong></p>
                <ul>
                    <li><strong>Secretaría:</strong> Lunes a Viernes 8:00 - 18:00</li>
                    <li><strong>Biblioteca:</strong> Lunes a Sábado 7:00 - 22:00</li>
                    <li><strong>Atención al estudiante:</strong> Lunes a Viernes 9:00 - 17:00</li>
                </ul>
                <p>¿Hay algún departamento específico que necesites contactar?</p>
            `;
        }
        
        if (preguntaLower.includes('ubicación') || preguntaLower.includes('dirección') || preguntaLower.includes('donde')) {
            return `
                <p><strong>📍 Nuestra Ubicación</strong></p>
                <p><strong>Campus Principal:</strong><br>
                Av. Universidad 1234, Ciudad Universitaria<br>
                Buenos Aires, Argentina</p>
                <p><strong>🚌 Cómo llegar:</strong></p>
                <ul>
                    <li>Colectivos: Líneas 60, 152, 194</li>
                    <li>Subte: Línea D - Estación Universidad</li>
                    <li>Tren: Línea Mitre - Estación Campus</li>
                </ul>
                <p>¿Necesitas más información sobre el transporte?</p>
            `;
        }
        
        if (preguntaLower.includes('costo') || preguntaLower.includes('precio') || preguntaLower.includes('arancel')) {
            return `
                <p><strong>💰 Información de Aranceles</strong></p>
                <p>Los costos varían según la carrera y modalidad:</p>
                <ul>
                    <li><strong>Matrícula:</strong> $15.000 (pago único)</li>
                    <li><strong>Cuota mensual grado:</strong> $25.000 - $35.000</li>
                    <li><strong>Cuota mensual posgrado:</strong> $45.000 - $60.000</li>
                </ul>
                <p><strong>💳 Formas de pago:</strong> Efectivo, transferencia, tarjetas de crédito</p>
                <p><strong>🎓 Becas disponibles:</strong> Hasta 50% de descuento por mérito académico</p>
                <p>¿Te interesa información sobre becas?</p>
            `;
        }
        
        return this.generarRespuestaGenerica();
    }

    // Respuesta genérica cuando no se reconoce la consulta
    generarRespuestaGenerica() {
        const respuestasGenericas = [
            `
                <p>Gracias por tu consulta. Te puedo ayudar con información sobre:</p>
                <ul>
                    <li><strong>Carreras y programas académicos</strong></li>
                    <li><strong>Proceso de inscripción</strong></li>
                    <li><strong>Horarios y ubicación</strong></li>
                    <li><strong>Aranceles y becas</strong></li>
                    <li><strong>Novedades institucionales</strong></li>
                </ul>
                <p>¿Sobre qué tema específico te gustaría saber más?</p>
            `,
            `
                <p>¡Hola! Soy el asistente virtual de UNSO y estoy aquí para ayudarte.</p>
                <p>Puedes preguntarme sobre nuestras carreras, inscripciones, horarios, ubicación, o cualquier información que necesites sobre la universidad.</p>
                <p>También puedes usar los botones de acceso rápido para consultas frecuentes.</p>
                <p>¿En qué puedo asistirte hoy?</p>
            `
        ];
        
        return respuestasGenericas[Math.floor(Math.random() * respuestasGenericas.length)];
    }

    // Mostrar indicador de que el asistente está escribiendo
    mostrarIndicadorEscritura() {
        const indicadorDiv = document.createElement('div');
        indicadorDiv.className = 'mensaje asistente mensaje-cargando';
        indicadorDiv.id = 'indicador-escritura';
        
        indicadorDiv.innerHTML = `
            <div class="contenido-mensaje">
                <span>El asistente está escribiendo</span>
                <div class="puntos-carga">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>
        `;
        
        this.areaMensajes.appendChild(indicadorDiv);
        this.desplazarAlUltimoMensaje();
    }

    // Ocultar indicador de escritura
    ocultarIndicadorEscritura() {
        const indicador = document.getElementById('indicador-escritura');
        if (indicador) {
            indicador.remove();
        }
    }

    // Actualizar estado del botón enviar
    actualizarEstadoBotonEnviar() {
        const tieneTexto = this.campoMensaje.value.trim().length > 0;
        this.botonEnviar.disabled = !tieneTexto;
    }

    // Desplazar automáticamente al último mensaje
    desplazarAlUltimoMensaje() {
        setTimeout(() => {
            this.areaMensajes.scrollTop = this.areaMensajes.scrollHeight;
        }, 100);
    }

    // Obtener mensajes simulados para demostración
    obtenerMensajesSimulados() {
        return [
            {
                tipo: 'asistente',
                texto: '¡Bienvenido al chat de UNSO! ¿En qué puedo ayudarte?',
                timestamp: new Date()
            }
        ];
    }
}

// Funciones utilitarias para mejorar la experiencia
class UtilidadesChat {
    // Formatear texto con Markdown básico
    static formatearMarkdown(texto) {
        return texto
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`(.*?)`/g, '<code>$1</code>')
            .replace(/\n/g, '<br>');
    }

    // Validar entrada del usuario
    static validarEntrada(texto) {
        if (!texto || texto.trim().length === 0) {
            return { valido: false, error: 'El mensaje no puede estar vacío' };
        }
        
        if (texto.length > 500) {
            return { valido: false, error: 'El mensaje es demasiado largo (máximo 500 caracteres)' };
        }
        
        return { valido: true };
    }

    // Detectar enlaces en el texto
    static detectarEnlaces(texto) {
        const patronURL = /(https?:\/\/[^\s]+)/g;
        return texto.replace(patronURL, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    }
}

// Inicializar el chat cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    // Crear instancia del chat
    window.chatUNSO = new ChatUNSO();
    
    // Configurar estado inicial
    document.getElementById('botonEnviar').disabled = true;
    
});

// Manejar errores globales del chat
window.addEventListener('error', (e) => {
    console.error('Error en el chat UNSO:', e.error);
    
    // Mostrar mensaje de error amigable al usuario si el chat está abierto
    if (window.chatUNSO && window.chatUNSO.chatAbierto) {
        window.chatUNSO.agregarMensaje(
            'Lo siento, ha ocurrido un error técnico. Por favor, intenta nuevamente o contacta a soporte técnico.',
            'asistente'
        );
    }
});

// Exportar para uso en otros módulos si es necesario
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { ChatUNSO, UtilidadesChat };
}
