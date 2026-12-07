# Brujumiau
mascota 3D

# Brujumiau · Laboratorio de animación v0.4

Prototipo independiente para evaluar la marcha y las transiciones. Selecciona un clip y pulsa **Reproducir**. Puedes pausar, ajustar la velocidad o recorrer la línea de tiempo para examinar los apoyos. Usa **Marcha v0.3** para comparar con el ciclo anterior. Los clips de locomoción terminan en reposo y se reproducen de nuevo bajo demanda.

## Abrir el laboratorio

- **Autónomo**. Descarga y abre `Brujumiau-v04.html` en un navegador compatible con JavaScript y Canvas. El archivo incluye código, estilos e imágenes. En Android, abre el archivo en el navegador en lugar de la vista previa del gestor de archivos. Si tu combinación de navegador y gestor no admite la apertura del HTML local, usa la versión servida por HTTP.
- **Modular**. Desde la carpeta de este README, ejecuta `python3 -m http.server 3000 --bind 0.0.0.0` y abre `http://localhost:3000/`. Para probar desde el teléfono, conecta ambos dispositivos a la misma red y abre `http://IP-DEL-ORDENADOR:3000/`.
- **Copia v0.3**. `v03/` contiene los archivos del ZIP original. Sirve `/v03/` desde el mismo servidor o abre la copia autónoma `Brujumiau-v03.html`.

## Código y recursos

- `src/locomocion.mjs` contiene la trayectoria y el apoyo de cada pata, con un perfil de velocidad, frenado y callback de llegada.
- `src/rig.mjs` recorta torso, cabeza, cola y patas de la ilustración original. Las patas se doblan con cinemática inversa y se renderizan como mallas texturizadas. El pie se fija en coordenadas del suelo durante el apoyo.
- `src/secuencias.mjs` organiza la marcha y las fases de cada acción. La secuencia autónoma del laboratorio está guionizada para que la evaluación se pueda repetir. No añade solicitudes de cuidado, urgencias, penalizaciones, recompensas ni rachas.
- `src/lab.mjs` conserva la interfaz, el renderizado Canvas/WebGL de las animaciones aceptadas y la evaluación local por clip.
- `assets/` contiene los WebP originales. Los recortes se construyen en tiempo de ejecución a partir de `feed-0.webp`. Comer y beber usan los fotogramas `feed-0` a `feed-5` y conservan la deformación de mandíbula y los lamidos existentes.

## Reproducir la entrega

```sh
python3 scripts/build.py
node --test --test-isolation=none test/*.test.mjs
```

Con el servidor en marcha, ejecuta `node scripts/capture.cjs` con Playwright y Chromium disponibles. Ejecuta `sh scripts/encode.sh` con FFmpeg para convertir las capturas en los GIF y el MP4. Las capturas salen del lienzo del laboratorio modular.

Consulta [el informe de pruebas](INFORME-PRUEBAS.md) para ver qué se verificó y qué necesita revisión artística.
