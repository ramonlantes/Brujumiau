# Informe de pruebas · Brujumiau v0.4

## Verificación técnica

| Prueba | Resultado |
| --- | --- |
| Ocho pruebas de Node.js | Pasaron. Cubren el orden de las patas y apoyos fijos en ambos sentidos, aceleración, frenado, encadenamiento, cinemática inversa, reflejo, reposo y posiciones de los cuencos. |
| Laboratorio modular en Chromium 156 por HTTP local | Pasó. Se abrieron las pruebas del sprint, la marcha anterior, cabeza y parpadeo. Se comprobó reproducción, pausa, reinicio, velocidad, evaluación y descarga de la evaluación. |
| Renderizadores en Chromium | Pasaron por separado Canvas 2D y WebGL con SwiftShader. Sin excepciones de JavaScript ni errores de recursos en esas ejecuciones. |
| HTML autónomo con perfil móvil Pixel 7 | Pasó con el contenido del archivo cargado directamente en un contexto Chromium sin red. Sin solicitudes HTTP ni desbordamiento horizontal. La política del Chromium gestionado bloquea URLs `file:`. Queda pendiente abrir el archivo desde un gestor de archivos en Android real. |
| Copia v0.3 | Se verificó la carga de la copia autónoma y de la marcha anterior. El directorio `v03/` contiene la extracción del ZIP original. |
| Demostraciones | Capturas del lienzo real a 20 fps, codificadas en tres GIF y un MP4. El MP4 muestra la marcha y la secuencia autónoma con comida y bebida. |

```sh
node --test --test-isolation=none test/*.test.mjs
node scripts/capture.cjs --verify-only
BRUJUMIAU_WEBGL=1 node scripts/capture.cjs --verify-only
```

## Material revisado

El ZIP contiene `README.md`, HTML, CSS, JS y WebP. No incluye `AGENTS.md`, `PEDAGOGIA.md`, `GAME_DESIGN.md` ni `ART_DIRECTION.md`. El README especifica los principios pedagógicos de la versión anterior. Los ocho fotogramas de marcha existentes se conservan para comparar. El personaje y los cuencos proceden de v0.3.

## Limitaciones visuales y materiales pendientes

En las capturas se observan tanto la flexión de las patas como la alineación con el cuenco. El anclaje en coordenadas del suelo se comprobó numéricamente. La percepción de patinaje, la naturalidad del movimiento y la calidad gráfica final requieren revisión humana con los clips en movimiento.

El arte fuente está aplanado. La malla reutiliza los píxeles visibles y tiene poca textura de reserva en las zonas originalmente tapadas. Se pueden percibir pequeños cortes de contorno en hombros, cadera y base de la cola al exagerar una flexión. El sentado de perfil se construye con el mismo torso y es provisional. El paso a los fotogramas de agachado mantiene el anclaje y la escala, pero todavía puede apreciarse una diferencia de silueta. La mirada de anticipación es una inclinación breve. La orientación izquierda/derecha se refleja en perfiles que empiezan orientados hacia su destino. Queda por dibujar un giro continuo del cuerpo para invertir marcha dentro de una misma toma.

Los recursos que permitirían terminar ese pulido son los siguientes.

- Torso lateral completo y limpio detrás de las extremidades, con hombros, cadera y barriga dibujados hasta debajo de los solapes. Incluir capas de orejas, cabeza con cuello continuo y cola con la base íntegra.
- Las cuatro patas completas dibujadas por separado, con partes cercanas y lejanas, muslos, segmentos inferiores y pies. Marcar los pivotes y contactos de hombro/cadera, codo/rodilla, muñeca/corvejón y dedos.
- Una pose sentada lateral con el arte original, una pose erguida lateral con cuatro apoyos y dos o tres poses intermedias de transferencia de peso. Registrar el suelo, la escala y los mismos pivotes.
- Poses de tres cuartos y frontal para un giro hacia el lado opuesto, y una pose de aproximación al cuenco con cuatro apoyos de pie compatible con el primer fotograma de descenso. Marcar boca, superficie del agua y posición del alimento.
- Si se prefiere un ciclo dibujado, una secuencia lateral original de 12 a 16 fotogramas con los cuatro contactos, el desplazamiento del torso y el registro del suelo por fotograma. El motor puede seguir proporcionando la trayectoria y los tiempos de apoyo.

La autonomía del clip es una secuencia repetible para revisión, sin una simulación de necesidades o decisiones de la mascota jugable. La valoración artística definitiva queda pendiente.
