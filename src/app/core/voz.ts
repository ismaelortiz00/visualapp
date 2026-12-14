/** Lee un texto en voz alta en español. */
export function hablar(texto: string, opciones: { interrumpir?: boolean; tono?: number } = {}): void {
  if (!texto || !('speechSynthesis' in window)) return;
  if (opciones.interrumpir ?? true) window.speechSynthesis.cancel();
  const mensaje = new SpeechSynthesisUtterance(texto);
  mensaje.lang = 'es-ES';
  mensaje.rate = 1;
  mensaje.pitch = opciones.tono ?? 1;
  window.speechSynthesis.speak(mensaje);
}
