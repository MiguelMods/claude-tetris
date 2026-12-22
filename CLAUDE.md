# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Tetris en JavaScript vanilla con Canvas 2D. Sin dependencias, `package.json`, build, linter ni tests; es una decisión explícita del proyecto (ver `README.md`). Los textos para el usuario y el README están en español; los identificadores y comentarios del código, en inglés.

## Ejecución

Los cambios se verifican jugando en el navegador.

## Arquitectura

Toda la lógica vive en `game.js`, un script clásico (no módulo ES) que se carga al final del `<body>`, toma sus referencias al DOM por `id` al cargar y arranca con `init()`. El estado son variables `let` globales del archivo, que `init()` reinicia por completo; toda variable de estado nueva debe reiniciarse ahí.

- **Ciclo de una pieza**: `loop` (gravedad), `softDrop` y `hardDrop` terminan en `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` promueve `next` a `current` y llama a `endGame()` si la pieza nueva ya colisiona.
- **Render y entrada**: `loop` redibuja todo el tablero en cada frame, así que los handlers de teclado solo mutan estado. Las excepciones son la vista previa (`drawNext()`, solo desde `spawn()`) y el marcador (`updateHUD()`), que hay que actualizar explícitamente.
- **Pausa y Game Over** comparten el mismo `#overlay`: se cambia su texto y se muestra u oculta con la clase `hidden`. Ambos detienen el juego cancelando `animId`; al reanudar hay que reiniciar `lastTime` para que el tiempo en pausa no cuente como caída.

## Acoplamientos a tener en cuenta

- El valor de cada celda (1–7) es a la vez tipo de pieza e índice en `COLORS` y `PIECES` (el índice 0 es vacío). Para agregar una pieza hay que extender ambos arreglos y el `7` fijo en `randomPiece()`.
- Si cambian `COLS`, `ROWS` o `BLOCK`, hay que ajustar `width`/`height` de `#board` en `index.html` (`COLS × BLOCK` por `ROWS × BLOCK`). `#next-canvas` (120×120) supone una cuadrícula de 4×4 con celdas de 30 px (`NB` en `drawNext()`).
- La velocidad inicial (`1000`) está tanto en `init()` como en la fórmula de `clearLines()`.
- Los controles están en el handler `keydown` de `game.js`, en el panel de `index.html` y en la tabla del README.
