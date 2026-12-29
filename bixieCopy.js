/**
 * Bixie-owned interface copy.
 *
 * This module only translates exact, known interface strings. It never tries
 * to translate arbitrary member posts, administrator templates or profile text.
 * Use it at platform response boundaries so Discord and Matador stay aligned.
 */
const COPY = new Map([
  ["Opción", "Option"],
  ["Selecciona una opción", "Select an option"],
  ["Selecciona un canal", "Select a channel"],
  ["Selecciona una persona", "Select a member"],
  ["Selecciona una persona o rol", "Select a member or role"],
  ["Selecciona un rol", "Select a role"],
  ["Campo", "Field"],
  ["Abrir", "Open"],
  ["Rol", "Role"],
  ["canal", "channel"],
  ["nuevo-rol", "new-role"],
  ["nuevo-canal", "new-channel"],
  ["Servidor Matador", "Matador server"],
  ["Comando de Bixie.", "Bixie command."],
  ["Comprueba si Bixie está conectada a Matador.", "Check whether Bixie is connected to Matador."],
  ["Busca y ejecuta otras acciones de Bixie.", "Find and run other Bixie commands."],
  ["Comando que quieres ejecutar", "Command to run"],
  ["Opciones adicionales en formato JSON", "Additional options in JSON format"],
  ["Selecciona una acción", "Choose an action"],
  ["Tu respuesta está vacía.", "Your answer is empty."],
  ["No se encontró ese miembro.", "That member could not be found."],
  ["No tienes permiso para hacer eso.", "You do not have permission to do that."],
  ["Necesitas el permiso Administrar servidor para usar este comando.", "You need the Manage server permission to use this command."],
  ["Necesitas el permiso Administrar canales para usar este comando.", "You need the Manage channels permission to use this command."],
  ["No se pudo completar la acción.", "The action could not be completed."],
  ["No se pudo completar esta acción. Inténtalo de nuevo.", "The action could not be completed. Please try again."],
  ["No se pudo completar el comando.", "The command could not be completed."],
  ["El comando no está disponible.", "This command is unavailable."],
  ["Este comando no está disponible en Matador.", "This command is not available on Matador."],
  ["No hay resultados.", "No results found."],
  ["No hay elementos configurados.", "No items have been configured."],
  ["No hay roles configurados.", "No roles have been configured."],
  ["No hay canales configurados.", "No channels have been configured."],
  ["No hay servidores disponibles.", "No servers are available."],
  ["Configuración guardada.", "Settings saved."],
  ["Cambios guardados.", "Changes saved."],
  ["Configuración actualizada.", "Settings updated."],
  ["La configuración se ha guardado.", "Settings have been saved."],
  ["La configuración no se pudo guardar.", "Settings could not be saved."],
  ["El nombre no puede estar vacío.", "The name cannot be empty."],
  ["La descripción no puede estar vacía.", "The description cannot be empty."],
  ["Selecciona un canal de texto válido.", "Select a valid text channel."],
  ["No se encontró ese canal.", "That channel could not be found."],
  ["No se encontró ese rol.", "That role could not be found."],
  ["El rol no está disponible.", "That role is unavailable."],
  ["El canal no está disponible.", "That channel is unavailable."],
  ["Bixie no está disponible en ese servidor.", "Bixie is not available in that server."],
  ["El servidor no está disponible.", "The server is unavailable."],
  ["El usuario no está disponible.", "The user is unavailable."],
  ["Verificación completada.", "Verification complete."],
  ["La verificación ha caducado.", "Verification has expired."],
  ["El código de verificación no es válido.", "The verification code is not valid."],
  ["Tu respuesta es correcta.", "Your answer is correct."],
  ["Tu respuesta no es correcta.", "Your answer is not correct."],
  ["Vuelve a intentarlo.", "Please try again."],
  ["Inténtalo de nuevo más tarde.", "Please try again later."],
  ["Volver", "Back"],
  ["Continuar", "Continue"],
  ["Cancelar", "Cancel"],
  ["Guardar", "Save"],
  ["Guardar cambios", "Save changes"],
  ["Eliminar", "Delete"],
  ["Editar", "Edit"],
  ["Añadir", "Add"],
  ["Crear", "Create"],
  ["Actualizar", "Refresh"],
  ["Desactivar", "Disable"],
  ["Activar", "Enable"],
  ["Enviar", "Send"],
  ["Cerrar", "Close"],
  ["Confirmar", "Confirm"],
  ["Seleccionar", "Select"],
  ["Buscar", "Search"],
  ["Siguiente", "Next"],
  ["Anterior", "Previous"],

  ["Necesitas Gestionar servidor para configurar estos sistemas.", "You need the Manage server permission to configure these systems."],
  ["Necesitas el permiso Administrar servidor para configurar esto.", "You need the Manage server permission to change this setting."],
  ["La frase no puede estar vacía.", "The phrase cannot be empty."],
  ["La respuesta no puede quedar vacía.", "The reply cannot be empty."],
  ["Canal guardado.", "Channel saved."],
  ["No encontré esa regla en el canal seleccionado. Usa /automessage list para revisar las reglas guardadas.", "That rule was not found in the selected channel. Use /automessage list to review saved rules."],
  ["Respuesta automática actualizada.", "Automatic reply updated."],
  ["No encontré esa frase.", "That phrase was not found."],
  ["Respuesta eliminada.", "Reply deleted."],
  ["No hay respuestas configuradas.", "No automatic replies have been configured."],
  ["No hay respuestas automáticas.", "There are no automatic replies."],
  ["La respuesta no puede quedar vacía.", "The reply cannot be empty."],
  ["Bixie necesita Ver canal, Enviar mensajes e Insertar enlaces en el canal seleccionado.", "Bixie needs View channel, Send messages and Embed links permissions in the selected channel."],
  ["Selecciona un canal de texto válido para publicar el panel de Discord.", "Select a valid text channel for the Discord panel."],
  ["El canal elegido ya no está disponible.", "The selected channel is no longer available."],
  ["No se encontró ese formulario.", "That form could not be found."],
  ["Cada servidor puede tener hasta 20 formularios activos.", "Each server can have up to 20 active forms."],
  ["Añade entre 1 y 40 preguntas válidas (máximo 1.000 caracteres cada una).", "Add between 1 and 40 valid questions (up to 1,000 characters each)."],
  ["Selecciona un método de respuesta válido.", "Select a valid response method."],
  ["El equipo todavía no ha configurado la preferencia de menos avisos.", "The team has not configured the fewer-notifications preference yet."],
  ["Solo puedes seleccionar los roles que el equipo configuró en este panel.", "You can only select roles configured by the team in this panel."],
  ["Bixie no puede administrar los roles de esta selección. Avisa al equipo.", "Bixie cannot manage the roles in this selection. Please contact the team."],
  ["La preferencia de menos avisos ya no está configurada de forma segura. Avisa al equipo.", "The fewer-notifications preference is no longer configured safely. Please contact the team."],
  ["Uno de los roles ya no es apto para selección voluntaria. Avisa al equipo para actualizar el panel.", "One of these roles is no longer eligible for voluntary selection. Please ask the team to update the panel."],
  ["Tu color se actualizó.", "Your colour has been updated."],
  ["Retiraste tu color personalizado.", "You removed your custom colour."],
  ["Desactivaste la preferencia de menos avisos. Elige de nuevo los roles de aviso que quieras recibir.", "You turned off the fewer-notifications preference. Choose the notification roles you want again."],
  ["No se pudieron actualizar los roles. Revisa los permisos y la jerarquía de Bixie.", "The roles could not be updated. Check Bixie's permissions and role hierarchy."],
  ["Selecciona un servidor válido.", "Select a valid server."],
  ["Selecciona primero el canal donde publicar el panel de roles.", "Choose the channel where the role panel should be published first."],
  ["El mensaje no puede estar vacío.", "The message cannot be empty."],
  ["Configura ambos canales del museo antes de activarlo.", "Set both museum channels before enabling it."],
  ["Configura hasta diez roles requeridos.", "You can configure up to ten required roles."],
  ["El rol de menos avisos debe ser independiente de los roles de color y de avisos.", "The fewer-notifications role must be separate from colour and notification roles."],
  ["Cada respuesta automática necesita un disparador y una respuesta.", "Each automatic reply needs a trigger and a reply."],
  ["El emoji del museo no es válido.", "The museum emoji is not valid."],
  ["El canal no es válido.", "The channel is not valid."],
  ["La duración del rol temporal debe estar entre 1 y 43200 minutos.", "The temporary role duration must be between 1 and 43,200 minutes."],
  ["Se agotaron los intentos.", "You have run out of attempts."],
  ["El desafío caducó.", "The challenge has expired."],
  ["El código no coincide.", "The code does not match."],
  ["La palabra no coincide.", "The word does not match."],
  ["El equipo todavía no ha añadido colores.", "The team has not added any colours yet."],
  ["El equipo todavía no ha añadido roles de avisos.", "The team has not added any notification roles yet."],
  ["El equipo todavía no ha configurado el rol de menos avisos.", "The team has not configured the fewer-notifications role yet."],
  ["El equipo todavía no ha configurado esta función.", "The team has not configured this feature yet."],
  ["Canal: ", "Channel: "],
  ["Sin configurar", "Not configured"],
  ["Activado", "Enabled"],
  ["Desactivado", "Disabled"],
  ["Configuración de comunidad", "Community settings"],
  ["Selecciona un módulo en el menú para editar los ajustes disponibles.", "Choose a module from the menu to edit its settings."],
  ["Roles voluntarios", "Opt-in roles"],
  ["Mensajes anónimos", "Anonymous messages"],
  ["Confesiones anónimas", "Anonymous confessions"],
  ["Respuestas automáticas exactas", "Exact-match automatic replies"],
  ["Autoroles y roles permanentes", "Auto-roles and persistent roles"],
  ["Sugerencias a programadores", "Developer suggestions"],
  ["Elige el módulo que quieres configurar", "Choose the module you want to configure"],
  ["Elige un color", "Choose a colour"],
  ["Elige tus avisos", "Choose your notifications"],
  ["Prefiero menos avisos", "Fewer notifications"],
  ["Editar presentación", "Edit presentation"],
  ["Añadir regla", "Add rule"],
  ["Selecciona una regla para editar", "Select a rule to edit"],
  ["Selecciona una regla para eliminar", "Select a rule to delete"],
  ["1 · Canal donde se publican los mensajes", "1 · Channel where messages are posted"],
  ["2 · Canal donde se expondrán", "2 · Channel where posts are displayed"],
  ["Desactivar museo", "Disable museum"],
  ["Activar museo", "Enable museum"],
  ["Elige cómo quieres aparecer y qué avisos te interesan. Estas opciones son voluntarias y no conceden permisos de moderación.", "Choose how you appear and which notifications you want. These options are voluntary and do not grant moderation permissions."],
  ["Selecciona un color para tu nombre. Solo puedes tener uno de este grupo.", "Choose a colour for your name. You can only have one colour from this group."],
  ["Activa únicamente los avisos que quieras recibir. Puedes cambiar tu selección cuando quieras.", "Enable only the notifications you want. You can change your selection at any time."],
  ["Activa esta preferencia para retirar tus roles de avisos de Bixie. Si la activas, no podrás mantener roles de ping voluntarios a la vez.", "Enable this preference to remove your Bixie notification roles. While it is active, you cannot keep opt-in ping roles at the same time."],
  ["El texto no se guarda junto al autor; configura aquí el canal y el intervalo.", "The text is not stored alongside the author. Set the channel and interval here."],
  ["Una regla solo responde si el mensaje completo coincide con el disparador. No responde si la palabra aparece dentro de otra frase.", "A rule replies only when the entire message matches its trigger. It will not reply when the word appears within a longer phrase."],
  ["Elige cómo quieres aparecer y qué avisos te interesan.", "Choose how you appear and which notifications you want."],
  ["¡Ya puedes volver a hacer bump! Gracias por apoyar a nuestra comunidad.", "You can bump again now. Thank you for supporting our community."],
  ["Mmmm, parece que este servidor está un poco tranquilo... ¡Necesitamos revivir el chat! {role}", "This server has been quiet lately. Let's get the conversation going again! {role}"],
  ["¡Hola {member}! 🌷 Bienvenido/a a {server}. Nos alegra tenerte acá.", "Hello {member}. Welcome to {server}. We are glad to have you here."],
  ["Hasta luego, {member}. Gracias por haber formado parte de {server}.", "Goodbye, {member}. Thank you for being part of {server}."],
  ["{member} entró al servidor gracias a la invitación de {inviter}. {inviter} ha invitado a {inviteCount} personas en total.", "{member} joined the server using {inviter}'s invite. {inviter} has invited {inviteCount} people in total."],
  ["Ese código no coincide, {mention}. Te quedan {attempts} intentos.", "That code does not match, {mention}. You have {attempts} attempts left."],
  ["Se agotaron los intentos, {mention}. Puedes tocar Verificarme para empezar otra vez.", "You have run out of attempts, {mention}. Select Verify me to start again."],
  ["El desafío caducó, {mention}. Pulsa Verificarme para intentarlo de nuevo.", "The challenge has expired, {mention}. Select Verify me to try again."],
  ["¡Listo, {mention}! Ya puedes entrar y disfrutar del servidor.", "All set, {mention}. You can now access the server."],
  ["Tu respuesta fue correcta, {mention}, pero Bixie no pudo asignar el rol. Avísale a un moderador.", "Your answer was correct, {mention}, but Bixie could not assign the role. Please contact a moderator."],
  ["La respuesta era correcta, pero Bixie no pudo asignar el rol. Avísale a un moderador.", "The answer was correct, but Bixie could not assign the role. Please contact a moderator."],
  ["Bixie no pudo guardar ese GIF. Revisa los registros de Bixie e inténtalo de nuevo.", "Bixie could not save that GIF. Check the logs and try again."],
  ["El mensaje no puede estar vacío.", "The message cannot be empty."],
  ["Canal guardado.", "Channel saved."],
  ["Respuesta eliminada.", "Reply deleted."],
  ["No hay respuestas configuradas.", "No replies have been configured."],
  ["No se pudo guardar ese GIF. Revisa los registros de Bixie e inténtalo de nuevo.", "Bixie could not save that GIF. Check the logs and try again."]
]);

export function translateBixieCopy(value) {
  const text = String(value ?? "");
  return COPY.get(text.trim()) ?? text;
}

const STRUCTURAL_KEYS = new Set([
  "id", "custom_id", "customId", "value", "url", "image", "thumbnail",
  "video", "attachment", "files", "allowedMentions", "allowed_mentions"
]);

/**
 * Translate exact known Bixie-owned strings inside a response payload.
 * Arbitrary member text and administrator-authored custom messages are left alone.
 */
export function translateBixiePayload(value, parentKey = "") {
  if (STRUCTURAL_KEYS.has(parentKey)) return value;
  if (typeof value === "string") return translateBixieCopy(value);
  if (Array.isArray(value)) return value.map(entry => translateBixiePayload(entry));
  if (value && typeof value === "object") {
    // Discord.js builders expose JSON payloads through toJSON(). Convert those
    // before walking them so EmbedBuilder and ActionRowBuilder remain valid API data.
    if (typeof value.toJSON === "function") {
      return translateBixiePayload(value.toJSON(), parentKey);
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return value;
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
      key,
      translateBixiePayload(entry, key)
    ]));
  }
  return value;
}
