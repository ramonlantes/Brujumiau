# Brujumiau · Laboratorio de animación v0.3

Prototipo independiente; no sustituye al juego v0.2. Abrir `index.html` con un servidor local (`python3 -m http.server 8000`) o utilizar el HTML autónomo distribuido aparte. No depende de paquetes externos.

## Motor
- `frame(t)`: estado visual puro para cada clip (pose, puntos de deformación, posición, dirección, objetos).
- WebGL: deformación inversa localizada con pesos gaussianos. Si WebGL está deshabilitado, Canvas 2D ejecuta una deformación equivalente por CPU a resolución reducida. No es un rig de huesos con capas independientes; los controles deforman la imagen plana.
- Marcha y acercamiento: sprites reutilizados de v0.2; comer y beber tienen descenso de cabeza, mandíbula simulada y lengua ilustrada superpuesta.
- Respiración, parpadeo, cabeza, orejas, cola, dormir y juego: controles localizados, poses originales; las transiciones de juego son provisionales.
- Las valoraciones se guardan en localStorage si está disponible; también se exportan como texto.

## Próximo encargo para Codex
1. Revisar visualmente los diez clips, especialmente los cambios de silueta y contacto de las patas con el suelo.
2. Sustituir marcha y transiciones por ciclos dibujados coherentes, y cabeza/orejas/cola por capas separadas con pivotes reales cuando estén disponibles. Mantener el estilo ilustrado aprobado.
3. Mejorar cierre de ojos, giro de cabeza, articulación de mandíbula y lengua. No dar por resuelto un giro real de cabeza con una deformación 2D.
4. Separar el motor de animación de la interfaz y añadir pruebas de clips, cancelación y cambios de dirección. Integrar en v0.2 solo después de validación visual del laboratorio.
5. Mantener principios de PEDAGOGIA.md del repositorio original: autonomía, ausencia sin castigo, sin urgencias, sin rachas, respeto a límites, sin recompensas de interacción compulsiva.

No se han añadido nuevas mecánicas, habitaciones ni sonidos. No se ha comprobado en teléfono físico.
