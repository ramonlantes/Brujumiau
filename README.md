# Brujumiau

**Mascota jugable.** Abre `mascota.html` desde el servidor local o descarga `Brujumiau-mascota.html` para usarla sin conexión. Puedes saludar a Brujumiau, ofrecerle comida o agua, lanzarle el ovillo o mirar por la ventana y pausar la escena. Brujumiau también pasea, bebe, descansa y puede jugar con un ovillo que ya esté en la alfombra por su cuenta. Con **Solo observar** puedes ocultar las invitaciones mientras la habitación sigue activa. Al saludar, Brujumiau se vuelve hacia ti un momento. Al descansar puede preferir que solo lo acompañes.

El estado visible describe el momento actual, como Tranquilo, Entretenido o Descansando. No hay un medidor de bienestar que mantener. Los cuencos están siempre disponibles. Puedes colocar el ovillo a la izquierda, en el centro o a la derecha. Si lo lanzas, Brujumiau irá a buscarlo tras la caída cuando esté disponible. Si está tumbado, puede quedarse descansando. Si el navegador admite almacenamiento local, la habitación recuerda la pausa, el modo de observación y la posición del juguete. La actividad transcurre mientras la página está visible y no hay penalizaciones por cerrar o pausar.

**Activar sonido** habilita efectos suaves al rodar el ovillo y beber. Cada sesión comienza en silencio. La pausa y el cambio de pestaña silencian la habitación.

## Preguntas y canción

**Preguntas tranquilas** ofrece rondas de tres ejercicios breves de matemáticas, lengua y naturaleza de nivel orientativo de 2.º de primaria. Cada respuesta tiene una explicación. Al cerrar una ronda, si Brujumiau lleva un rato dormido, puede asomarse aunque hayas fallado alguna respuesta.

Puede cantar una melodía original de «miau miau» una vez por sesión tras comer, beber, descansar y jugar. La canción suena con **Activar sonido**. La habitación describe el momento sin mostrar objetivos ni guardar esas actividades entre visitas.

## Añadir a la pantalla de inicio

Para abrir la habitación como aplicación, visita `mascota.html` desde un alojamiento HTTPS y usa **Instalar** cuando aparezca o **Añadir a pantalla de inicio** en el menú del navegador. La primera visita necesita conexión. Luego se puede abrir la habitación sin red desde el acceso instalado. El laboratorio requiere conexión cuando se usa desde un alojamiento web.

Para probar el modo instalable en tu ordenador, usa `http://localhost:3000/mascota.html`. Un servidor HTTP abierto desde la IP local del ordenador permite probar la habitación desde el teléfono, pero el modo instalable del navegador requiere HTTPS en ese caso.

## Laboratorio de animación v0.5

Selecciona un movimiento y pulsa **Reproducir**. El selector **Esqueleto** cambia entre el nuevo y el de v0.4 sin reiniciar la línea de tiempo. **Marcha v0.3** permite consultar el ciclo más antiguo. Puedes ajustar la velocidad, pausar, examinar los apoyos y exportar una valoración.

## Abrir el laboratorio

- **Autónomo**. Descarga y abre `Brujumiau-v05.html` en un navegador con JavaScript y Canvas. El archivo incluye código, estilos e imágenes. Si el gestor de archivos de Android solo muestra una vista previa, abre el archivo en el navegador o utiliza la versión servida por HTTP.
- **Modular**. Desde la carpeta del proyecto, ejecuta `python3 -m http.server 3000 --bind 0.0.0.0` y abre `http://localhost:3000/`. Para probar en el teléfono, abre `http://IP-DEL-ORDENADOR:3000/` desde la misma red.
- **Versiones anteriores**. `Brujumiau-v04.html` conserva la entrega anterior. Para v0.3 se puede usar `Brujumiau-v03.html` o servir `/v03/`.

## Recursos gráficos

`assets/character/` contiene las láminas originales. `assets/character/extracted/` conserva 37 PNG con alfa, incluida la variante de torso sin pies dibujados. El [informe de integración](INFORME-RECURSOS.md) documenta la limpieza de alfa, la calibración y las limitaciones visuales.

`src/locomocion.mjs` conserva la trayectoria y el motor de apoyos. `src/rig.mjs` registra las piezas nuevas en el mismo esqueleto. `src/secuencias.mjs` organiza la marcha, el giro, la alimentación y el reposo. No se han introducido necesidades, rachas, premios ni recordatorios.

## Regenerar y probar

La extracción requiere Pillow, NumPy y SciPy. El HTML autónomo se construye con Python. Las pruebas de navegador y la captura necesitan Playwright, Chromium y un servidor local. Los GIF se convierten con FFmpeg.

```sh
python3 scripts/extract_character.py
python3 scripts/export-app-icons.py
python3 scripts/build.py
node --test --test-isolation=none test/*.test.mjs
node scripts/capture.cjs
sh scripts/encode-character.sh
```

Con `node scripts/capture.cjs --verify-only` puedes ejecutar solo la verificación en navegador. Las seis demostraciones se guardan en `demo/v05/`.

Para comprobar la mascota en Chromium, ejecuta `node scripts/test-mascota.cjs` con el servidor en marcha.
