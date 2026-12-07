# Cómo deja engli en línea

engli es un sitio estático. El progreso de Deni vive en este navegador y, si configuras la hoja, también en Google Sheets. No hay servidores de pago.

## 1. Publicar el sitio en GitHub Pages

1. En el repositorio `erik-valdez/engli`, entra a **Settings → Pages**.
2. En **Build and deployment → Source** elige **GitHub Actions**.
3. El flujo `.github/workflows/pages.yml` se ejecuta al fusionar cambios en `main`. También puedes lanzarlo a mano en la pestaña Actions.
4. Cuando termine, el sitio queda en `https://erik-valdez.github.io/engli/`.

La primera vez GitHub puede pedir permiso para el entorno `github-pages`. Acéptalo.

Para probar en tu computadora:

```bash
npm ci
npm run dev
```

Abre `http://localhost:5173/engli/`.

## 2. PIN de Deni y de Erik

Los PIN viven en `public/config.json`:

```json
{
  "appsScriptUrl": "",
  "apiToken": "",
  "pins": {
    "deni": "2468",
    "erik": "1357"
  }
}
```

Cámbialos, haz commit y deja que Pages vuelva a construir. El repositorio es público: el PIN solo evita entrar con un clic, no es una contraseña de verdad. Cualquiera que lea el archivo puede verlo.

Mientras `appsScriptUrl` esté vacío, todo se guarda en `localStorage` de ese navegador. Deni y Erik deben usar el mismo navegador si todavía no hay hoja, porque el admin lee el progreso local.

## 3. Crear la hoja y el Apps Script

1. Crea una hoja de cálculo en Google Drive. Ponle de nombre `engli`.
2. En la hoja: **Extensiones → Apps Script**.
3. Borra el código de ejemplo.
4. Crea los archivos con el mismo contenido del repositorio:
   - `Code.gs` → pega `apps-script/Code.gs`
   - `appsscript.json` → **Configuración del proyecto → Mostrar el archivo de manifiesto** y pega `apps-script/appsscript.json`.
5. En el editor, elige la función `setup` y pulsa **Ejecutar**. Autoriza el acceso a la hoja. Deben aparecer las pestañas `Estado`, `Progreso`, `Escritura`, `Habla` y `Eventos`.
6. Opcional: en el editor, **Configuración del proyecto → Propiedades del script**, agrega `ENGLI_TOKEN` con una frase larga. Copia la misma frase en `apiToken` dentro de `public/config.json`. Si no pones token, cualquiera que tenga la URL de la app puede escribir en la hoja. No compartas esa URL.

## 4. Publicar la app web

1. **Implementar → Nueva implementación**.
2. Tipo: **Aplicación web**.
3. Ejecutar como: **Yo**.
4. Quién tiene acceso: **Cualquier persona**.
5. Implementa y copia la URL que termina en `/exec`. La URL `/dev` no sirve para el sitio.
6. Pega esa URL en `public/config.json`, en `appsScriptUrl`.
7. Commit y push para que Pages publique el cambio.

Para comprobar la app, abre en el navegador:

`TU_URL/exec?action=ping`

Debes ver `{"ok":true,"service":"engli"}`.

Cada vez que cambies `Code.gs`, entra a **Implementar → Administrar implementaciones → lápiz → Nueva versión**. Así la URL no cambia. Una implementación nueva genera otra URL y tendrías que actualizar el config.

## 5. Qué guarda la hoja

| Pestaña | Para qué |
| --- | --- |
| Estado | El progreso completo, en JSON. El sitio lee y escribe esta celda. |
| Progreso | Una fila por tema: secciones listas y puntos. |
| Escritura | El texto de Deni, el puntaje y el comentario. |
| Habla | La transcripción, los minutos y la revisión. |
| Eventos | Un renglón por quiz, ejercicio, lectura, envío o calificación. |

El sitio manda el estado con `POST` y `Content-Type: text/plain` para que el navegador no bloquee la llamada. Acciones: `saveQuiz`, `saveExercise`, `saveProgress`, `saveWriting`, `saveSpeaking`, `grade`, `putState`. Para leer: `GET ?action=progress&learner=deni`.

Si la hoja no responde, Deni sigue estudiando. Lo nuevo se queda en el navegador y se intenta enviar después.

## 6. Uso diario

- Deni entra con su PIN y sigue el camino. Empieza en el tema 1.
- Los temas sin archivo se ven como **Próximamente**.
- Erik entra con su PIN, abre **Admin**, revisa writing y speaking, y puede dar acceso a cualquier tema (por ejemplo el 4) aunque el anterior no esté terminado. Ese acceso no marca el tema como hecho ni rellena respuestas. En el camino solo está abierto el primer tema sin terminar, más los que Erik haya desbloqueado. Al completar un tema, el siguiente queda disponible.
- El botón **Ver en inglés** cambia los letreros de la interfaz mientras se mantiene presionado. El inglés de la lección no se traduce.
