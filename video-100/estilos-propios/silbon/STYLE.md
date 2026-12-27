# silbon · leyenda ilustrada con criatura

Dibujo plano por código (Canvas 2D), sin imágenes de IA. Funciona en 9:16 y 16:9. La biblioteca es `silbon.js`; la demo (`demo/index.html`, 30 s) usa todas las piezas y es la barra de calidad.

## Cómo se ve

- **Color por momento.** `PAL.ocaso` (morado, magenta, naranja) para el gancho; `PAL.noche` (azul profundo, luna) para el miedo; `PAL.amanecer` para el día siguiente y el cierre. Un solo tono manda en cada toma.
- **Criatura contra personas.** La criatura es alta, angulosa, sin contorno negro y con un filo de luz. Las personas son chaparritas, de cabeza grande y contorno negro. Ese contraste da el susto: ponlas juntas.
- **El pasado va en pergamino.** Todo "cuentan que…" se narra con siluetas café sobre cuero estirado. Un solo acento rojo por escena.
- **Ficha del ser.** Nombre, apodo, medidor de peligro y retrato de frente. Una vez por video, 4 a 5 s, cuando se dice su nombre.
- **Subtítulos.** Dos o tres palabras: blanca la dicha, rosa la actual, gris la que falta.

## Ritmo sugerido (2 min)

| Parte | Toma | Paleta |
| --- | --- | --- |
| Gancho, 0–8 s | Perfil cercano y plano abierto caminando | ocaso o noche |
| Nombre, 4–5 s | Ficha | — |
| Origen, 15–25 s | Pergamino, 3 o 4 escenas | cuero |
| Relato | Exterior, cuarto y detalles alternados | noche |
| Clímax | Sombra enorme, ventana, mano | noche con luz cálida |
| Final | Mañana siguiente, detalle inquietante, pregunta | amanecer, luego noche |

Cambia de toma cada 3 a 5 s. En cada toma algo se mueve además de la cámara (paso, pasto, agua, humo, mirada). Acercamiento lento con `stage.useCamera({ zoom: 1 + u * .02 }, ...)`. Entre tomas, fundido corto con `L.corte`.

## Piezas de `silbon.js`

| Función | Para qué |
| --- | --- |
| `cargarFuentes()` | Espérala con `await` antes de crear el escenario |
| `cielo`, `nubes`, `dibujaLuna`, `horizonte`, `agua`, `tierra`, `pasto`, `lluvia` | Paisaje. La luna se dibuja después de las nubes |
| `arbol(c, tipo, …)` | `palma`, `seco`, `nopal`, `organo`. Usa la vegetación del lugar de la leyenda |
| `criatura(c, {x, y, h, fase, dir, agacha, brazo, mano, silba, costal, sombrero, col})` | Ser articulado de perfil. `y` es el piso. `fase = distancia / (ZANCADA * h)` para que no patine |
| `retrato(c, x, y, e, t, col)` | El mismo ser, de frente |
| `persona(c, {x, y, h, gesto, falda, rebozo, sombrero, cabello, bigote, manoA, manoB, fase})` | Gestos: `calma`, `susto`, `duerme`, `triste`, `habla` |
| `animal(c, {tipo})` | `vaca` o `perro` |
| `fogata`, `casa`, `cuarto` | Escenarios; `cuarto` acepta `ventana.fondo` |
| `conFilo(st, color, dx, dy, fn, {tinte})` | Filo de luz y tinte nocturno sobre lo que dibuje `fn` |
| `silueta(st, color, fn, alpha)` | Siluetas del pergamino y sombras gigantes |
| `pergamino(st, t, fn)`, `sueloTinta`, `chozaTinta` | Escenas del pasado; `fn` recibe las medidas y el piso |
| `ficha(st, u, {...})` | Ficha con medidor; `u` son los segundos desde que entra |
| `acabado(st, t, {fundido})` | Viñeta y grano. Va antes de firma y subtítulos |
| `agrupar(palabras)`, `subtitulos(st, t, grupos)` | Subtítulos con los tiempos `words` de ElevenLabs |
| `firma(st)` | "Historias Perdidas" abajo a la izquierda |

## Reglas

- **Un ser nuevo en cada leyenda.** La criatura de la biblioteca (manta raída, sombrero alto, costal, ojos ámbar) es la de El Silbón. Para otro ser cambia `col`, quita costal y sombrero, o dibuja uno nuevo con `tramo`, `articula` y `poli`.
- **Diseños originales.** No copies personajes, encuadres, textos ni marcas de otros canales, aunque el usuario pase un video de referencia. No uses al niño de gorro amarillo y bufanda roja del video que inspiró este estilo.
- Todo depende solo de `t`: usa `createRng` y `noise2D`.
- La violencia se sugiere con siluetas, un destello o un corte; nunca heridas a la vista.
- El silbido de El Silbón son siete notas: fuerte cuando anda lejos, bajito cuando está cerca. Sintetízalo y mézclalo con la voz.
- La demo reparte los tiempos a mano. En un video real `PALABRAS` son los `words` de la voz, y aplica la regla de nunca entregar un video sin voz.
- Fuentes Fira incluidas en `fuentes/`, con licencia OFL.
