/* Bixie's public interface language: British English. */
(() => {
  "use strict";

  const translations = [
    ["Tu comunidad, en un solo lugar", "Your community, in one place"],
    ["Dashboard de Bixie", "Bixie dashboard"],
    ["Conecta tu cuenta de Discord para ver y administrar tus servidores.", "Connect your Discord account to view and manage your servers."],
    ["Continuar con Discord", "Continue with Discord"],
    ["Tus servidores", "Your servers"],
    ["Solo aparecen los servidores que administras o de los que eres propietario. Entra a los que ya tienen Bixie o añádela a los que todavía faltan.", "Only servers you own or manage are shown. Open a server that already has Bixie, or add Bixie to one that does not."],
    ["Actualizar lista desde Discord", "Refresh list from Discord"],
    ["Buscar un servidor…", "Search for a server…"],
    ["Buscar servidor", "Search servers"],
    ["Filtrar servidores", "Filter servers"],
    ["Todos los que administras", "All servers you manage"],
    ["Con Bixie", "Bixie installed"],
    ["Por añadir", "Not installed"],
    ["Usados recientemente", "Recently used"],
    ["Nombre A–Z", "Name A–Z"],
    ["Más miembros", "Most members"],
    ["Cambiar servidor", "Change server"],
    ["RESUMEN DEL SERVIDOR", "SERVER OVERVIEW"],
    ["Una vista general de la actividad, los miembros y el estado de las funciones de tu servidor.", "An overview of activity, members and the status of your server's features."],
    ["Tu cuenta", "Your account"],
    ["Rol más alto", "Highest role"],
    ["Áreas de configuración", "Settings"],
    ["Empieza por los ajustes generales y continúa con comunidad, seguridad y herramientas.", "Start with general settings, then move on to community, security and tools."],
    ["Servidor y visibilidad", "Server and visibility"],
    ["Mantén visible la ficha de tu servidor y sus recordatorios.", "Keep your server listing and reminders up to date."],
    ["Comunidad", "Community"],
    ["Bienvenidas, despedidas, boosts y formularios", "Welcomes, farewells, boosts and forms"],
    ["Seguridad", "Security"],
    ["Protege el espacio con filtros, anti-raid y herramientas de moderación.", "Protect your server with filters, anti-raid and moderation tools."],
    ["Tickets y soporte", "Tickets and support"],
    ["Un punto de encuentro para solicitudes y consultas de la comunidad.", "A place to manage community requests and enquiries."],
    ["Roles", "Roles"],
    ["Reacción, etiqueta, actividad y gestión manual", "Reaction, tag, activity and manual management"],
    ["Herramientas", "Tools"],
    ["Dale forma a los mensajes, reacciones y detalles visuales de tu servidor.", "Customise messages, reactions and other details of your server."],
    ["Entretenimiento", "Entertainment"],
    ["Mensajes anónimos, respuestas automáticas, museo y sugerencias", "Anonymous messages, automatic replies, the museum and suggestions"],
    ["Encuentra una herramienta", "Find a tool"],
    ["Busca por función: bienvenida, roles, CAPTCHA, tickets, mensajes y más.", "Search by feature: welcomes, roles, CAPTCHA, tickets, messages and more."],
    ["¿Qué quieres configurar?", "What would you like to configure?"],
    ["Buscar herramienta del dashboard", "Search dashboard tools"],
    ["Explora", "Explore"],
    ["muro de fanarts", "fan art gallery"],
    ["manual oficial", "official guide"],
    ["Estadísticas del servidor", "Server statistics"],
    ["Las estadísticas comienzan a registrarse cuando activas cada sistema.", "Statistics are recorded after you enable each system."],
    ["Dato", "Metric"],
    ["Nuevos miembros", "New members"],
    ["Miembros que salieron", "Members who left"],
    ["Barras", "Bars"],
    ["Líneas", "Lines"],
    ["Dona · resumen", "Doughnut · summary"],
    ["BIENVENIDO/A", "WELCOME"],
    ["Elige un servidor", "Choose a server"],
    ["Desde aquí puedes recorrer las herramientas sin mezclar sus controles.", "Use this page to explore the tools without mixing their settings."],
    ["Volver al servidor", "Back to server"],
    ["Volver a seguridad", "Back to security"],
    ["Volver a Roles", "Back to roles"],
    ["Volver a Entretenimiento", "Back to entertainment"],
    ["Seguridad y moderación", "Security and moderation"],
    ["Configura las herramientas de protección y moderación de tu servidor.", "Configure your server's security and moderation tools."],
    ["Centro de seguridad y moderación", "Security and moderation centre"],
    ["AutoMod, protección anti-raid, acciones administrativas y registros de moderación.", "AutoMod, anti-raid protection, administrative actions and moderation logs."],
    ["Verificación CAPTCHA", "CAPTCHA verification"],
    ["Configura el método, los roles y los paneles de verificación.", "Configure verification methods, roles and panels."],
    ["Configura el canal trampa, la acción automática y el historial eliminado.", "Configure the trap channel, automatic action and message history deletion."],
    ["Honeypot", "Honeypot"],
    ["Administra los roles que no pertenecen al sistema de verificación CAPTCHA.", "Manage roles that are not part of CAPTCHA verification."],
    ["Roles por actividad", "Activity roles"],
    ["Asigna un rol al alcanzar un objetivo de mensajes y, si corresponde, retira otro.", "Assign a role when a message target is reached and, where relevant, remove another."],
    ["Recompensas por nivel", "Level rewards"],
    ["Prepara los roles especiales que se entregan al llegar a cada hito de XP.", "Set up special roles awarded at each XP milestone."],
    ["Colores y avisos", "Colours and notifications"],
    ["Publica un panel para que cada miembro elija roles decorativos y notificaciones opcionales.", "Publish a panel where members can choose decorative roles and optional notifications."],
    ["Guardar recompensas", "Save rewards"],
    ["Sin recompensa", "No reward"],
    ["Guardar roles disponibles", "Save available roles"],
    ["Publicar / actualizar panel", "Publish / update panel"],
    ["Roles de color (selección de uno)", "Colour roles (choose one)"],
    ["El miembro puede elegir un color. El anterior se retira al cambiar.", "Members can choose one colour. Their previous colour is removed when they switch."],
    ["Roles de avisos (selección de hasta cinco)", "Notification roles (choose up to five)"],
    ["Cada miembro activa solo las categorías de avisos que desea.", "Members can enable only the notification categories they want."],
    ["Rol «Menos avisos» (opcional)", "“Fewer notifications” role (optional)"],
    ["No ofrecer esta preferencia", "Do not offer this preference"],
    ["Quien lo active dejará sus roles de ping de Bixie. La preferencia no bloquea menciones enviadas por otras personas.", "Anyone who selects this will lose their Bixie ping roles. This preference does not block mentions from other people."],
    ["Canal donde publicar el panel", "Channel for the panel"],
    ["Selecciona un canal de texto", "Select a text channel"],
    ["Crea y publica formularios directamente desde este panel.", "Create and publish forms directly from this panel."],
    ["Creador de formularios", "Form builder"],
    ["Diseña cuestionarios y elige respuestas por DM o desde la web.", "Create questionnaires and choose whether replies are collected by DM or on the web."],
    ["Sistema de alianzas", "Partnerships"],
    ["Recibe plantillas de otras comunidades y publica anuncios personalizados.", "Receive templates from other communities and publish customised announcements."],
    ["Mensajes de comunidad", "Community messages"],
    ["Acompaña cada llegada, despedida y señal de actividad de tu comunidad.", "Manage welcomes, farewells and community activity notices."],
    ["Configura mensajes anónimos, respuestas automáticas exactas, el museo comunitario y el envío de sugerencias.", "Configure anonymous messages, exact-match automatic replies, the community museum and suggestions."],
    ["Estos ajustes se guardan por servidor. Las respuestas automáticas solo se activan cuando el mensaje completo coincide con el disparador configurado.", "These settings are saved per server. Automatic replies run only when the entire message matches the configured trigger."],
    ["Mensajes anónimos", "Anonymous messages"],
    ["Activar mensajes anónimos", "Enable anonymous messages"],
    ["Canal de publicación", "Publishing channel"],
    ["Selecciona un canal", "Select a channel"],
    ["Título del embed", "Embed title"],
    ["Respuestas automáticas exactas", "Exact-match automatic replies"],
    ["Respuesta", "Reply"],
    ["Texto que Bixie publicará", "Text Bixie will publish"],
    ["Añadir regla", "Add rule"],
    ["Cancelar edición", "Cancel edit"],
    ["Todavía no hay respuestas automáticas.", "There are no automatic replies yet."],
    ["Canal observado", "Monitored channel"],
    ["Canal de exposición", "Display channel"],
    ["Guardar configuración", "Save settings"],
    ["Configura AutoMod, anti-raid y registros; ejecuta también las acciones administrativas de moderación desde este dashboard o desde Discord.", "Configure AutoMod, anti-raid and logs. You can also run moderation actions from this dashboard or Discord."],
    ["AutoMod y anti-raid comienzan desactivados. Se recomienda probar primero en modo de alerta y revisar los expedientes.", "AutoMod and anti-raid are disabled by default. Start in alert-only mode and review the reports before enabling actions."],
    ["Bloquear invitaciones", "Block invites"],
    ["Bloquear enlaces no permitidos", "Block unapproved links"],
    ["Limitar menciones masivas", "Limit mass mentions"],
    ["Detectar mayúsculas excesivas", "Detect excessive capitalisation"],
    ["Detectar spam y flood", "Detect spam and flooding"],
    ["Palabras o frases bloqueadas (una por línea)", "Blocked words or phrases (one per line)"],
    ["Dominios permitidos para enlaces (uno por línea)", "Allowed link domains (one per line)"],
    ["Canales exentos", "Exempt channels"],
    ["Roles exentos", "Exempt roles"],
    ["Puedes seleccionar varios canales.", "You can select multiple channels."],
    ["Activar anti-raid", "Enable anti-raid"],
    ["Administración", "Administration"],
    ["Configuración", "Settings"],
    ["General", "General"],
    ["Guardar", "Save"],
    ["Guardar cambios", "Save changes"],
    ["Guardar configuración", "Save settings"],
    ["Cancelar", "Cancel"],
    ["Aceptar", "Accept"],
    ["Cerrar", "Close"],
    ["Eliminar", "Delete"],
    ["Borrar", "Delete"],
    ["Editar", "Edit"],
    ["Crear", "Create"],
    ["Añadir", "Add"],
    ["Agregar", "Add"],
    ["Quitar", "Remove"],
    ["Desactivar", "Disable"],
    ["Activar", "Enable"],
    ["Habilitar", "Enable"],
    ["Actualizar", "Refresh"],
    ["Actualizar estado", "Refresh status"],
    ["Volver", "Back"],
    ["Continuar", "Continue"],
    ["Enviar", "Send"],
    ["Copiar", "Copy"],
    ["Buscar", "Search"],
    ["Seleccionar", "Select"],
    ["Selecciona", "Select"],
    ["Seleccionado", "Selected"],
    ["Seleccionados", "Selected"],
    ["No configurado", "Not configured"],
    ["No disponible", "Unavailable"],
    ["Pendiente", "Pending"],
    ["Cargando…", "Loading…"],
    ["Cargando", "Loading"],
    ["Procesando…", "Processing…"],
    ["Comprobando…", "Checking…"],
    ["No se pudo cargar", "Could not load"],
    ["No se pudo guardar", "Could not save"],
    ["No se pudo actualizar", "Could not update"],
    ["No se pudo eliminar", "Could not delete"],
    ["Se ha guardado correctamente.", "Saved successfully."],
    ["Cambios guardados.", "Changes saved."],
    ["No hay resultados.", "No results found."],
    ["No hay elementos.", "There are no items."],
    ["No hay servidores disponibles.", "No servers are available."],
    ["Inicio", "Home"],
    ["Servidores", "Servers"],
    ["Documentación", "Documentation"],
    ["Términos", "Terms"],
    ["Privacidad", "Privacy"],
    ["Donaciones", "Donations"],
    ["Ayuda", "Help"],
    ["Mi perfil", "My profile"],
    ["Perfil", "Profile"],
    ["Cerrar sesión", "Sign out"],
    ["Iniciar sesión", "Sign in"],
    ["Entrar", "Open"],
    ["Dashboard", "Dashboard"],
    ["Comunidad", "Community"],
    ["Seguridad", "Security"],
    ["Herramientas", "Tools"],
    ["Economía", "Economy"],
    ["Experiencia", "Experience"],
    ["Tickets", "Tickets"],
    ["Soporte", "Support"],
    ["Verificación", "Verification"],
    ["Miembros", "Members"],
    ["Canales", "Channels"],
    ["Categorías", "Categories"],
    ["Invitaciones", "Invites"],
    ["Mensajes", "Messages"],
    ["Embeds", "Embeds"],
    ["Permisos", "Permissions"],
    ["Estado", "Status"],
    ["Latencia", "Latency"],
    ["Tiempo en línea", "Uptime"],
    ["Servidor", "Server"],
    ["Nombre", "Name"],
    ["Descripción", "Description"],
    ["Motivo", "Reason"],
    ["Duración", "Duration"],
    ["Canal", "Channel"],
    ["Rol", "Role"],
    ["Usuario", "Member"],
    ["Miembro", "Member"],
    ["General", "General"]
  ];

  const protectedSelector = [
    "script", "style", "noscript", "code", "pre", "kbd", "samp", "textarea",
    "[contenteditable='true']", "[data-user-content]", ".user-content",
    ".user-generated", ".user-message", ".member-message", ".post-content",
    ".comment-content", ".profile-bio", ".user-bio", ".custom-message",
    ".babel-block", ".babel-message", ".tower-block", ".tower-message",
    ".message-author-content", ".user-description"
  ].join(",");

  function translateValue(value) {
    let translated = String(value ?? "");
    for (const [source, target] of translations) {
      if (translated.includes(source)) translated = translated.split(source).join(target);
    }
    return translated;
  }

  function isProtected(node) {
    const parent = node?.parentElement;
    if (!parent) return true;
    return Boolean(parent.closest(protectedSelector));
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== Node.TEXT_NODE || isProtected(node)) return;
    const original = node.nodeValue;
    if (!original || !original.trim()) return;
    const translated = translateValue(original);
    if (translated !== original) node.nodeValue = translated;
  }

  function translateAttributes(element) {
    if (!(element instanceof Element) || element.closest(protectedSelector)) return;
    for (const attribute of ["aria-label", "title", "placeholder"]) {
      const current = element.getAttribute(attribute);
      if (!current) continue;
      const translated = translateValue(current);
      if (translated !== current) element.setAttribute(attribute, translated);
    }
  }

  function translateTree(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      translateTextNode(root);
      return;
    }
    if (root.nodeType === Node.ELEMENT_NODE) translateAttributes(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) translateTextNode(node);
  }

  function start() {
    document.documentElement.lang = "en-GB";
    document.documentElement.dataset.language = "en-GB";
    window.BixieI18n = {
      language: "en-GB",
      translate: translateValue,
      refresh: () => translateTree(document.body)
    };
    window.MollyI18n = window.BixieI18n;
    translateTree(document.body);

    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "characterData") translateTextNode(record.target);
        for (const node of record.addedNodes || []) translateTree(node);
        if (record.type === "attributes") translateAttributes(record.target);
      }
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["aria-label", "title", "placeholder"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
