# US-frontend-006: Pipeline base de render HD pixel

- **ID:** US-frontend-006
- **Título:** US-frontend-(006) Pipeline base de render HD pixel (Three.js + fallback)
- **Tipo:** feature
- **Prioridad:** Media
- **Estimación:** L

## Como
equipo de frontend del juego

## Quiero
una base de renderizado HD pixel art integrada con Three.js

## Para
mostrar el café con estética pixel nítida y preparar el Hito 3 sin acoplar la lógica del gameplay al render

## Contexto
Actualmente `src/render/renderer.ts` expone `createPlaceholderRenderer` (WebGLRenderer básico) y no se integra en el flujo principal (`src/main.ts` solo monta `GameApp` sobre `#ui-root`). El layout tiene `#game-root` y `#ui-root` en `index.html`, con estilos en `src/ui/styles.css`.

Esta historia crea la base técnica del pipeline visual (Hito 3): inicialización de renderer con preferencia WebGPU y fallback WebGL2, configuración de pixel ratio/filtros para look pixel-art, y un loader placeholder de atlas/sprites. No incluye arte final ni gameplay completo; sí deja una API clara para que la escena de nivel dibuje estado.

## Criterios de aceptación
- [ ] Existe una capa de render en `src/render/` que inicializa Three.js intentando `WebGPURenderer` cuando está disponible y cae a WebGL2 de forma transparente.
- [ ] El renderer se monta en `#game-root` y se adapta al resize de ventana sin deformar la escena.
- [ ] La configuración de filtros preserva el filo del pixel art (escalado nítido / `NearestFilter` y control de mipmaps cuando aplique a texturas).
- [ ] Hay un loader placeholder de atlas/manifest (JSON + imagen) que puede cargar assets desde `public/` y reportar errores en español.
- [ ] Se renderiza una escena placeholder (plano/cámara/props simples) para validar el pipeline sin depender del loop de gameplay.
- [ ] La lógica de juego no importa Three.js directamente; el render recibe datos/estado a través de una interfaz explícita.
- [ ] El fallback funciona en navegadores sin WebGPU (no rompe la app).

## Tareas técnicas
- [ ] Refactorizar `src/render/renderer.ts` en módulos (ej. `create-renderer.ts`, `pixel-filters.ts`, `atlas-loader.ts`, `scene-renderer.ts`).
- [ ] Implementar detección de soporte WebGPU y fallback a `THREE.WebGLRenderer` (WebGL2).
- [ ] Configurar tamaño lógico/escala (pixel ratio controlado) y listener de `resize`.
- [ ] Crear contrato de atlas placeholder (ej. `public/assets/atlases/placeholder.json`) y loader con validación básica.
- [ ] Definir interfaz `RenderFrame`/`renderLevel(state)` para desacoplar gameplay de Three.js.
- [ ] Integrar el montaje del renderer en `src/main.ts` o `src/app/game.ts` sin romper la UI de `#ui-root`.
- [ ] Documentar en comentarios breves cómo enchufar sprites reales de `assets-src/` en Hito 3.

## Rama sugerida
`feature/US-frontend-006-pipeline-render-hd-pixel`

## Dependencias / notas
- Depende de US-frontend-001 (shell de UI).
- Coordinar con US-frontend-004: la lógica de gameplay debe exponer estado, no dibujar.
- Roadmap Hito 3 (`doc1.md`): "Pipeline HD Pixel Art", atlas/filtros nítidos/fallback WebGPU-WebGL2.
- No usar generación de arte por código como fuente final; preparar pipeline para atlas reales.
