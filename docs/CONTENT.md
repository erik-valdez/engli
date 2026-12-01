# Cómo agregar una lección

Cada tema listo es un archivo `src/content/topic-NN.json`. `NN` es el número del tema, con cero a la izquierda si quieres (`topic-05.json` o `topic-5.json`: el id de adentro manda). Al arrancar, la app carga sola todos los `topic-*.json`. No hay que registrarlos en otro índice.

Si el tema no tiene archivo, en el camino dice **Próximamente** y no se puede abrir.

El tema 58 usa `"status": "exam"` y solo describe las partes del examen. Los temas 1 y 4 usan `"status": "ready"`.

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
  "listening": { "title": { "es": "", "en": "" }, "sentences": [], "questions": [] },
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

Apunta a unos 10 párrafos, de vida diaria o de una oficina de desarrollo, con el grammar del tema.

### Listening

`sentences` es el guion, frase por frase. El reproductor usa la voz del navegador: normal a 0.75 y lento a 0.6. −3s, −5s y −10s saltan palabras o frases; no es un audio con minutero exacto. Después de escuchar (o si el navegador no tiene voz) aparecen las `questions`, con el mismo formato de quiz.

### Writing

El texto pide 2 o 3 párrafos. La app exige al menos `minParagraphs` (2) y `minWords` (40), separados por una línea en blanco. Al enviar queda **pendiente de revisión**. Erik pone puntaje y comentario en Admin.

### Speaking

`minutes` debe ser 15. El cronómetro corre solo con la página abierta, se puede pausar y tiene que llegar a cero para completar la sección. `prompts` son las líneas de Lina. `keywords` sirven para un comentario sencillo, no bloquean el avance.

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

`scripts/check-content.mjs` revisa que el sílabo tenga 58 temas y que los temas 1, 4 y 58 cumplan el mínimo.
