# Integración de recursos · Brujumiau v0.5

## Extracción y coherencia

Las dos láminas originales son PNG RGBA de 1448 × 1086. Se extrajeron 24 piezas de la primera lámina, incluidos el torso recortado y los elementos faciales, y 13 poses de la segunda. El script recorta por áreas registradas, identifica los componentes visibles y retiene su borde suavizado hasta dos píxeles alrededor. La limpieza elimina halos aislados que aparecían al componer la imagen sobre fondos claros. Los PNG se conservan en `assets/character/extracted/`.

El cuerpo de pie de la lámina incluye muñones y partes de cuatro patas. Se recortaron antes de colocar muslos, segmentos inferiores y pies independientes. Los segmentos inferiores originales miran hacia atrás respecto al perfil derecho del laboratorio. Se reflejaron y registraron en el tobillo, con un ajuste por debajo del tobillo que mantiene plana la suela. Los segmentos lejanos se oscurecen ligeramente para conservar profundidad. La frente y el hocico conservan rasgos coherentes entre láminas, con diferencias de tamaño y giro que requieren registro por vista.

## Registro del esqueleto

Los pivotes siguientes usan el espacio de referencia del esqueleto, 486 × 337. La escala en el escenario es 0,66. La línea de apoyo del escenario está en y=333 y cada pie se ancla por su propia suela.

| Pieza | Pivote proximal | Articulación intermedia | Tobillo |
| --- | --- | --- | --- |
| Trasera cercana | (125, 195) | (85, 250) | (57, 295) |
| Delantera cercana | (292, 202) | (318, 254) | (358, 289) |
| Trasera lejana | (145, 211) | (153, 276) | (178, 300) |
| Delantera lejana | (277, 206) | (255, 263) | (252, 300) |

La cabeza se articula en el cuello (309, 182), el torso en el hombro (294, 193) y la cola alrededor de la base de la cadera (110, 178). La cadera desplaza la base de la cola y rota el torso al sentarse. Los anclajes locales de los PNG de muslo y pierna son proporciones del rectángulo de cada recorte y se declaran en `makeCharacterRig`. Los ojos, bocas, orejas sueltas y demás variantes de cola quedan extraídos como material editable. Los clips aceptados siguen usando sus fotogramas y deformaciones originales.

## Verificación

- Dieciocho pruebas de Node.js cubren los apoyos y el frenado de v0.4, la inversión de marcha y el reposo sentado.
- Las pruebas de Chromium validan el selector de esqueletos sobre el mismo instante, reproducción, pausa, velocidad, evaluación, el laboratorio modular y el HTML autónomo sin red con perfil Pixel 7 emulado. También comparan los fotogramas de comer, beber, cabeza y parpadeo con ambos esqueletos.
- Los seis GIF provienen de muestras del lienzo real a 20 fps. Queda pendiente la prueba de apertura local en un Android físico.

## Revisión artística pendiente

- El giro usa poses laterales, de tres cuartos y frontales registradas al suelo. Los apoyos se recolocan durante el giro y enlazan con el mismo motor de marcha. Las ilustraciones de las vistas intermedias son fijas, En la revisión del giro, las vistas contiguas se interpolan con sus anclajes en el suelo. Entre tres cuartos y frente, una corrección horizontal gradual aproxima la cabeza sin deformar las suelas. Entre perfil y tres cuartos se registran localmente cabeza, lomo y cola en ambos sentidos. El solape puede dejar un doble contorno breve y el apoyo calculado no mueve individualmente las patas dibujadas dentro de esas vistas. Para una rotación continua hacen falta poses intermedias adicionales o piezas independientes también en vistas frontal y de tres cuartos.
- El sentado recoloca los apoyos de forma escalonada antes de transferir el peso a la cadera. El último tramo enlaza el esqueleto con el torso y la cola de la referencia lateral sentada, conservando la cabeza articulada. El registro local aproxima la posición de cola y cadera al sentarse y al levantarse. Todavía puede verse un breve solape de líneas interiores en la zona de la cadera. Las patas de la pose final forman parte de la ilustración.
- La marcha usa una sola ilustración lateral, `feed-0.webp`, tanto de pie como en movimiento. Los apoyos deforman localmente la imagen, con un orden mínimo entre patas que evita invertir la malla. Las suelas tienen una zona de traslación uniforme y el ajuste se reparte entre los pies. El ritmo de paseo es de 94 píxeles de escena por segundo, y el frenado se inicia al alcanzar un punto de la escena. Con este arte plano todavía puede apreciarse estiramiento en las piernas. Las capas recortadas permanecen disponibles para referencia y la opción v0.4 conserva su renderizador de comparación.
- Después de acercarse al cuenco, el esqueleto nuevo prepara la posición de cabeza y cuello y enlaza con la primera ilustración original mientras los apoyos y el cuenco permanecen fijos. Se conservan el descenso, la mandíbula y los lamidos. El registro local aproxima los contornos de cola, cabeza y hombro antes de mezclar ambas ilustraciones. Todavía puede verse un leve solape en las líneas interiores donde difiere el dibujo.

La aprobación artística queda pendiente de revisión humana. La comparación con v0.4 sigue disponible desde el selector y en el HTML anterior.
