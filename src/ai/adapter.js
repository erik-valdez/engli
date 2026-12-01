/**
 * Adaptador de conversación. Desactivado a propósito.
 * Para conectar un proveedor más adelante:
 * 1. Pon `enabled` en true.
 * 2. Implementa `complete()` (un solo lugar).
 * 3. No guardes claves en el repositorio: léelas de un backend propio.
 * Speaking usa el guion del tema cuando `enabled` es false.
 */
export const chatAdapter = {
  enabled: false,

  /**
   * @param {{ role: "partner" | "learner", text: string }[]} turns
   * @param {string} learnerText
   * @returns {Promise<{ text: string }>}
   */
  async complete(_turns, _learnerText) {
    // TODO: conectar un proveedor de chat.
    // const res = await fetch("https://tu-endpoint.example/chat", {
    //   method: "POST",
    //   headers: { "Content-Type": "application/json" },
    //   body: JSON.stringify({ turns: _turns, learnerText: _learnerText }),
    // });
    // if (!res.ok) throw new Error("AI_HTTP");
    // return res.json();
    throw new Error("AI_DISABLED");
  },
};
