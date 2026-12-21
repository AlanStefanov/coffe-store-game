# Handoff — Nivel 1 (Café 1): sentado de clientes, FPS y HUD

Fecha de corte: 2026-12-21. Repo: `AlanStefanov/coffe-store-game`, rama `main` (último merge `a026df6`).

## Estado actual

- `main` contiene el MVP: intro "Latte Run", nivel 1 jugable, personajes Quaternius animados (PR #1 mergeado).
- Release-please corregido (PR #2 mergeado: `target-branch: main`). Permiso de Actions para crear PRs habilitado.
- Release PR abierto: **#3 `chore(main): release 0.2.0`**. El tag `v0.2.0` se crea al mergear #3. **No crear tags a mano.**
- Default branch del repo: `main`. Rama `master` borrada (remoto y local).
- **Cambio sin commitear en el working tree** (`src/render/cafe-scene.ts`, 2 líneas):
  - Silla: `dining_chair_02` (22 000 tris) → KayKit `chair_A` (428 tris).
  - Carrito de café: `CoffeeCart_01` (27 000 tris) → KayKit `stove_multi_countertop` (708 tris).
  - Medido: 0,8 → 1,6 FPS en el nivel. Es un cambio válido; conviene commitearlo en su propia rama/PR.
- No quedan procesos de prueba (vite 5299 cerrado, bench temporal borrado).
- Sin tocar: `public/assets/textures/` (texturas de origen no verificado) y `.vscode/` (config local).

## Pendientes pedidos por el usuario

1. **Que los clientes se sienten** en las mesas.
2. **Llegar a 15 FPS** en el nivel (medido en software SwiftShader de Brave headless, 960×600).
3. **HUD más fluido**: hoy `renderLevelHud` (`src/scenes/level-scene.ts`) reemplaza todo el HTML con `innerHTML` cada 200 ms y cada tick. El usuario lo describe como "divs html": hay que pasar a nodos persistentes que se actualizan solo cuando cambia el valor (`textContent` / `style` por diff), sin reflow del panel completo.

## Diagnóstico de rendimiento (medido, no supuesto)

| Prueba | Resultado |
|---|---|
| WebGL crudo (un triángulo fullscreen) | 59 FPS → el entorno no es el límite |
| Nivel completo, línea base | 0,8 FPS |
| Hilo JS (CPU profiler) | 95% idle → cuello en el proceso GPU (rasterizado), no en JS |
| Ocultar UI (`#ui-root`) | sin cambio → el HUD no es el cuello de FPS (sí lo es de fluidez visual) |
| Ocultar clientes/barista | sin cambio |
| Sombras apagadas | 1,6 → 2 FPS (poco) |
| Resolución 480×300 vs 960×600 | sin cambio → no es fill-rate puro |
| Antialias apagado | sin cambio |
| Environment map apagado | ~sin cambio |
| **Bench solo escena** (sin intro/HUD/sesión) | **1,6 FPS** → el problema es de la escena |
| Bench sin habitación (`buildRoom`) | 4,8 FPS |
| Bench sin piso (plano 26×18) | 3 FPS |
| Bench sin point lights | 1,8 FPS |
| Bench sin lámparas (cono+bulbo+halo+luz) | 1,6 FPS |
| Bench con piso `MeshLambertMaterial` | 2,4 FPS |

**Conclusión**: el costo dominante es el **piso y la habitación a pantalla completa** (material PBR + luces + env + sombras sobre un plano enorme), más el **peso de geometría de la escena** (que ya bajamos con KayKit). En SwiftShader cada fragmento PBR es muy caro. Sin GPU real no se llega a 15 FPS sólo bajando geometría.

## Cómo avanzar (orden sugerido)

1. **Commitear el cambio de modelos** (silla/carrito) en rama propia y PR. Verificar `yarn typecheck`, tests y build.
2. **Piso y paredes**: reemplazar `MeshStandardMaterial` por material barato (Lambert o Basic con textura horneada) o bajar el plano a pocas mallas. Medir con el bench (escena sola) antes de tocar el resto.
3. **Luces**: tener **una** luz direccional + hemisferio. Quitar `PointLight` de las lámparas y dejar solo el sprite de halo (las point lights multiplican el costo por material).
4. **Sombras**: desactivar en el piso (`receiveShadow = false`) o mapa de 1024 con `PCFShadowMap`.
5. **HUD**: reescribir `renderLevelHud` con nodos creados una vez y actualización por diff. Usar `requestAnimationFrame` o throttle a 10 Hz para texto.
6. **Sentado**: el pack Quaternius (`public/assets/models/quaternius-characters/*.gltf`) no trae animación de sentarse. Armar pose por huesos: `Hips` baja ~0,5 m (en espacio del modelo, dividir por la escala de `fitCharacter`), `UpperLeg.L/R` rota ~ -90° en X, `LowerLeg.L/R` ~ +90°. Aplicarla **después** de `mixer.update` para que sobrescriba las piernas. Huesos existentes: `Root, Body, Hips, Abdomen, Torso, Chest, Neck, Head, UpperArm.L/R, LowerArm.L/R, UpperLeg.L/R, LowerLeg.L/R, Foot.L/R`.
7. Medir FPS con `page.evaluate` + `requestAnimationFrame` en un bench temporal, luego borrarlo.

## Cómo medir (reproducible)

- Dev server en puerto propio (no usar 5173 si otra sesión lo usa): `npx vite --port 5299 --strictPort`.
- Brave headless con flags: `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` (ruta `/usr/bin/brave`, `puppeteer-core`).
- Medir FPS con rAF real (sin reloj virtual) durante 5 s, con el nivel ya cargado (esperar ~8 s).
- Para aislar escena: montar `createCafeScene(el)` en una página temporal `bench.html` + entry TS, sin intro ni sesión. Borrar al terminar.
- Trace/CPU: `Profiler.start` de CDP da el reparto JS; si el hilo JS está idle, el cuello es GPU.
- No usar `pkill -f <patrón>` desde el shell de la sesión: mata el propio shell.

## Riesgos y notas

- En SwiftShader el resultado es **peor que en GPU real**. El objetivo de 15 FPS debe validarse en una máquina con GPU (la laptop del usuario y el celular).
- El reloj virtual (`performance.now` / rAF parcheados) sirve para pruebas de lógica, **no** para medir FPS.
- `public/assets` pesa ~63 MB. Deploy en la nube propia del usuario: sin límite de plataforma, pero la carga inicial importa.
- La lógica de sentado debe respetar el estado `seated`/`cooking`/`ready` del dominio (`src/gameplay/rules.ts`, `navigation.ts`); hoy hay estados nuevos (`walkingToTable`, `reading`, `drinking`, `waitingForCheck`).

## Archivos clave

- `src/render/cafe-scene.ts`: escena 3D, `buildRoom`, `createActor`, `fitCharacter`, `updateCharacter`, `animateCharacter`.
- `src/render/characters.ts`: loader de personajes Quaternius y helper de animación (módulo aislado).
- `src/scenes/level-scene.ts`: HUD (`renderLevelHud`), a reescribir.
- `src/app/level-session.ts`: loop del nivel, throttle de HUD (200 ms).
- `src/gameplay/rules.ts`, `navigation.ts`, `types.ts`: dominio (no tocar para rendimiento).
- `public/assets/CREDITS.md`: licencias (Quaternius CC0, KayKit CC0, Poly Haven CC0).
