# Cómo agregar una lección

Cada tema listo es un archivo `src/content/topic-NN.json`. `NN` es el número del tema, con cero a la izquierda si quieres (`topic-05.json` o `topic-5.json`: el id de adentro manda). Al arrancar, la app carga sola todos los `topic-*.json`. No hay que registrarlos en otro índice.

Si el tema no tiene archivo, en el camino dice **Próximamente** y no se puede abrir. Un archivo `"ready"` no abre el tema por sí solo: en el camino solo está disponible el primer tema sin terminar, más los que Erik desbloqueó en Admin. Desbloquear da acceso; no marca el tema como terminado. Al completar un tema, el siguiente queda disponible.

El tema 58 usa `"status": "exam"` y solo describe las partes del examen. Los temas 1 a 40 usan `"status": "ready"`. Si un tema no tiene archivo, el camino dice **Próximamente**.

## Esquema

```json
{
  "id": 5,
  "status": "ready",
  "grammar": [
    {
      "id": "subtema",
      "title": { "es": "Título", "en": "Title" },
      "highlight": "am",
      "lead": { "es": "Explicación corta.", "en": "Short explanation." },
      "lina": { "es": "Tip de Lina. **Así** se marca una palabra.", "en": "Lina's tip." },
      "interactive": { "type": "subjects", "start": "I", "items": [{ "subject": "I", "verb": "am" }] },
      "formula": [
        { "text": "I" },
        { "text": "am", "klass": "am" },
        { "text": { "es": "complemento", "en": "complement" } }
      ],
      "examples": [
        {
          "image": "laptop-cafe",
          "alt": "Laptop y café",
          "before": "I",
          "verb": "am",
          "klass": "am",
          "after": "a developer.",
          "es": "Yo soy desarrollador."
        }
      ],
      "pairs": [{ "from": "I am", "to": "I'm" }],
      "rule": {
        "text": { "es": "La regla con **negritas** y *cursiva*.", "en": "The rule." },
        "table": [{ "left": "I", "right": "am", "klass": "am" }],
        "tip": { "es": "Truco.", "en": "Tip." },
        "bad": "I is ready.",
        "ok": "I am ready."
      },
      "quiz": {
        "type": "fill",
        "prompt": { "es": "Quiz rápido", "en": "Quick quiz" },
        "sentence": "I ____ ready.",
        "options": [{ "id": "am", "label": "am" }, { "id": "is", "label": "is" }],
        "answer": "am"
      }
    }
  ],
  "exercises": [],
  "readings": [],
  "listening": {
    "title": { "es": "", "en": "" },
    "tracks": [
      { "id": "audio-1", "title": { "es": "", "en": "" }, "sentences": [], "questions": [] }
    ]
  },
  "writing": {
    "prompt": { "es": "", "en": "" },
    "minParagraphs": 2,
    "minWords": 40,
    "hint": { "es": "", "en": "" }
  },
  "speaking": {
    "minutes": 15,
    "intro": { "es": "", "en": "" },
    "prompts": [{ "say": "Hi!", "tip": { "es": "", "en": "" }, "keywords": ["hi"] }]
  }
}
```

`klass` puede ser `am`, `is` o `are`. Así el verbo toma su color.

### Juegos

- `interactive.type = "subjects"`: botones de sujeto. Cada item tiene `subject` y `verb` (`am`, `is` o `are`).
- `interactive.type = "letters"`: cuadrícula. Cada letra tiene `letter`, `name` (lo que se lee en pantalla), `word` y `es`. Al tocarla, el navegador pronuncia la letra y la palabra.
- `pairs`: tarjetas `from → to`, útiles para contracciones o deletreo.
- `examples.image`: nombre de un recorte en `public/assets/cutouts/` (sin `.png`). Los personajes y objetos van sueltos, no dentro de un marco de foto.

### Quizzes y ejercicios

`type` es `choice`, `fill` u `order`.

- `choice` y `fill`: `answer` es el `id` de la opción. Si hay `sentence`, escribe `____` donde va el hueco.
- `order`: `answer` es la lista de ids en el orden correcto. Las `options` van desordenadas.
- En ejercicios, `"review": 1` muestra la etiqueta **Repaso** cuando la pregunta vuelve a un tema anterior.
- Pon alrededor de 20 ejercicios. Mezcla las tres formas.

El quiz de cada subtema da 10 puntos a la primera y 5 si hubo un error. En ejercicios y listening son 5 y 2. No se vuelven a sumar si ya estaba bien.

### Lectura

`readings` es una lista. Hoy la pantalla usa la primera; puedes dejar varias para más adelante.

Cada párrafo:

```json
{ "text": "She is at the office.", "image": "oficina", "alt": "La oficina" }
```

`image` es el nombre del archivo en `public/assets/gemini/` sin `.jpg`. Pon la foto solo en algunos párrafos.

`glossary` usa la palabra en minúsculas:

```json
"office": { "es": "oficina", "ipa": "/ˈɑː.fɪs/" }
```

Cada palabra del texto es un botón. Si está en el glosario del tema, o en la lista común de `src/glossary.js`, el recuadro muestra el significado y la pronunciación. Si no está, solo se escucha. La voz es `speechSynthesis` en `en-US`.

Apunta a unos **20 párrafos**, de vida diaria o de una oficina de desarrollo, con el grammar del tema. Puedes partir la historia con `heading` (`{ "es", "en" }`) en un párrafo. La pantalla muestra una barra de progreso (párrafo actual de N) mientras se lee.

Un párrafo con título:

```json
{ "heading": { "es": "Por la tarde", "en": "In the afternoon" }, "text": "Lina is at her desk." }
```

### Listening

Cada tema listo lleva **3 audios** en `listening.tracks`. Cada audio tiene unas **380 a 450 palabras** (unos 3 minutos con la voz del navegador a velocidad normal) y sus `questions`.

`sentences` es el guion, una frase por elemento. El reproductor las lee de corrido: solo el botón grande pausa o reanuda. Normal es 0.75 y lento es 0.6. La pausa no usa `speechSynthesis.pause` (en Chrome se queda trabada): cancela y vuelve a hablar desde la frase actual.

Cada frase tiene una duración estimada. −3s, −5s y −10s restan ese tiempo y saltan a la frase que corresponde. El minutero es una estimación, no un archivo de audio.

Si el navegador no tiene voz en inglés, la barra igual avanza y se muestra la transcripción.

### Writing

El texto pide 2 o 3 párrafos. La app exige al menos `minParagraphs` (2) y `minWords` (40), separados por una línea en blanco. Al enviar queda **pendiente de revisión**. Erik pone puntaje y comentario en Admin.

### Speaking

`minutes` debe ser 15. El cronómetro empieza con **Empezar sesión de speaking (15 min)** y solo corre mientras la sesión está activa. A los 15:00 se envía sola. **Terminar y enviar** también la entrega antes. `prompts` son las preguntas de Lina; el alumno pasa a la siguiente con el botón. El micrófono es el modo principal (Chrome o Edge, `en-US`, reconocimiento continuo). Escribir es un respaldo. `keywords` sirven para un comentario sencillo y no bloquean el avance.

`src/ai/adapter.js` está apagado (`enabled: false`). Más adelante se puede conectar un chat en `complete()` sin tocar el resto de Speaking.

## Imágenes

| Carpeta | Uso |
| --- | --- |
| `public/assets/cutouts/*.png` | Lina, Tom, amigos, laptop, maletín. Fondos transparentes. |
| `public/assets/gemini/*.jpg` | Escenas de las lecturas (`oficina`, `laptop-cafe`, `tom`, `amigos`, `maletin`). |

Para una imagen nueva: guárdala en la carpeta que toca y usa el nombre sin extensión en el JSON.

## Antes de subir

```bash
npm run check
npm run build
```

`scripts/check-content.mjs` revisa que el sílabo tenga 58 temas y que los temas 1 a 40 y el 58 cumplan el mínimo: lectura de 20 párrafos, 3 audios de 380 a 450 palabras, y que cada respuesta exista entre las opciones. Un archivo `"ready"` sigue sin abrir el tema: hace falta el progreso anterior o el desbloqueo de Admin.
