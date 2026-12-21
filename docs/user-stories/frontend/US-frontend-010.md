# US-frontend-010: Nivel 1 — clientes sentados y costo GPU de la escena

- **ID:** US-frontend-010
- **Título:** US-frontend-(010) Clientes sentados en su mesa y aligeramiento del render del Nivel 1
- **Tipo:** improvement
- **Prioridad:** Alta
- **Estimación:** M

## Como

jugador del Café 1 Nivel 1

## Quiero

que los grupos que asigno a una mesa se vean efectivamente sentados en ella, y que el local se renderice con un costo GPU razonable

## Para

que el loop se lea como una cafetería real (no como gente de pie al lado de la mesa) y para acercarnos al objetivo de fluidez sin depender de una GPU dedicada

## Contexto

El diagnóstico de `docs/HANDOFF-nivel1-rendimiento.md` (corte 2026-12-21, `main` en `a026df6`) marca dos dolores concretos del Nivel 1:

1. Los clientes cambian de estado (`reading`, `readyToOrder`, `cooking`, `ready`, `drinking`, `waitingForCheck`) pero `createActor`/`placeActor` los deja parados al costado de la mesa; el pack Quaternius no trae clip de `sit` (`docs/Latte-run.md` §3, estados 3–7).
2. El hilo JS está ~95% idle y el cuello está en el proceso GPU: piso/pared con `MeshStandardMaterial` (normal + roughness), cuatro `PointLight` y sombras suaves sobre un plano de 26×18. El HUD **no** es el cuello de FPS (eso se trata en otra US).

Esta US ataca esos dos puntos antes que la pipeline HD (US-frontend-006). No modifica reglas de negocio: los estados y el `LevelState` siguen siendo los mismos; sólo se interpreta visualmente cuándo un grupo está sentado.

## Historia de usuario

Como jugador, al seleccionar un grupo de la fila y tocar una mesa libre, quiero ver que el grupo camina hasta la silla de esa mesa y se sienta con las piernas flexionadas, sigue sentado mientras lee el menú, pide, espera el café, lo bebe y espera la cuenta, y se levanta recién cuando cobra. Además, quiero que el LOCAL se dibuje con materiales y luces baratos sin dejar de parecer una cafetería cálida, para ganar FPS medibles.

## Criterios de aceptación

- [x] Existe un predicado visual de "grupo sentado" que cubre `reading`, `readyToOrder`, `cooking`, `ready`, `pickedUp`, `drinking` y `waitingForCheck`; `spawning`, `queued`, `walkingToTable` y `exiting` quedan fuera.
- [x] La pose se aplica por huesos **después de `mixer.update`**, de modo que `Idle`/`Wave` no sobrescriban piernas ni cadera; al dejar el estado sentado se restaura la pose de descanso una sola vez, sin pelear con la animación de caminar.
- [x] La pose baja al ancestro común de cadera y piernas hasta dejar la cadera a ~0,46 m del piso, rota muslos y pantorrillas en ejes locales y respeta la escala que aplica `fitCharacter` (la caída se calcula en unidades del modelo dividiendo por `scale`).
- [x] Los nombres de huesos admiten tanto la variante del glTF (`UpperLeg.L`) como la que sanitiza `GLTFLoader` (`UpperLegL`), además de alias de rig tipo `thigh_l` / Mixamo.
- [x] El grupo sentado se ubica en la silla del lado alejado de la cámara de la mesa asignada (`z - 0.85`) y mira hacia la mesa; el trayecto `walkingToTable` termina en esa misma silla, sin teletransporte al cambiar de estado.
- [x] Los clientes sentados no hacen el "bob" vertical de los personajes parados.
- [x] Piso, pared, alfombra, pizarrón y props genéricos usan `MeshLambertMaterial` en lugar de PBR; se cargan sólo las texturas difusas (se dejan de pedir normal/roughness).
- [x] Se eliminan los cuatro `PointLight` de las lámparas (conservan pantalla, bulb y halo), el shadow map baja de 2048/PCFSoft a 1024/PCF y el piso/pared/alfombra dejan de recibir sombras. Se conserva una direccional + hemisférico y el environment map para no perder la estética cafetería.
- [x] `yarn typecheck`, `yarn test --run` y `yarn build` pasan.
- [x] Se mide FPS con `requestAnimationFrame` real (reloj de la página, sin reloj virtual) en un bench temporal de escena sola, y se documenta baseline vs final. El bench se borra al terminar.

## Fuera de alcance

- HUD / `renderLevelHud` (US-frontend-003): ni un solo archivo de `src/scenes/level-scene.ts` ni del CSS del HUD.
- Pipeline HD de assets (US-frontend-006), importar un clip `sit` de Quaternius, o reemplazar modelos 3D.
- El swap silla/carrito por KayKit (`perf/nivel1-swap-modelos-livianos`): es otra rama/PR; **no** se incluye aquí, aunque se midió por separado su combinación.
- Cambios de dominio: no se agregan estados, no se tocan `rules.ts`, `navigation.ts`, `types.ts`, `level-session.ts` ni el contrato de `RunResult`.
- DynamoDB, ranking, backend, audio/SFX, onboarding y nuevos poderes de juego.
- Garantizar 15 FPS en SwiftShader: ese número se valida en hardware con GPU; aquí se reporta la medición y el delta.

## Notas técnicas

### Archivos tocados

- `src/render/characters.ts`: alias de huesos (incluye nombres sanitizados), `applySeatedPose` / `clearSeatedPose`, `SEATED_HIP_HEIGHT = 0.46`.
- `src/render/cafe-scene.ts`: `SEATED_STATUSES`, `Actor.seated`, `placeActor` (silla), `updateCharacter(..., seated)` con pose post-mixer, bob condicionado, materiales Lambert, luces/sombras y carga de texturas.
- `docs/user-stories/frontend/US-frontend-010.md`: esta historia.

### Rig y calibración

- `GLTFLoader` convierte `UpperLeg.L` en `UpperLegL`; por eso los alias incluyen ambas formas.
- `renderer.setPixelRatio` pasa de un tope de 2 a 1,5 en pantallas de alta densidad (en el bench headless `devicePixelRatio` es 1, así que no altera la medición).
- En este rig `Hips` es **hermano** de `UpperLeg.L/R` (ambos cuelgan de `Body`), así que bajar sólo `Hips` deja las piernas paradas. La pose baja `Body` cuando es ancestro común; en rigs tipo Mixamo, donde las piernas cuelgan de `Hips`, baja `Hips`.
- Los ángulos no son literalmente los del handoff (-90°/+90°): los ejes locales de este rig están rotados en el bind pose. Se calibraron con posiciones de huesos en un bench headless hasta obtener cadera 0,46 m, rodilla ~0,49 m y ~0,16 m por delante de la cadera, pantorrilla apuntando abajo y pies en el piso: muslo `-0.42π`, pantorrilla `-0.5π` (radianes, relativos a la rotación de descanso).
- `clearSeatedPose` se llama sólo en la transición Sentado → No sentado; el mixer ya se encarga de reescribir rotaciones animadas.

### Medición (rAF real, bench de escena sola)

Brave headless con `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`, 960×600, `createCafeScene` sin intro ni HUD, 3 s de warm-up y 3 muestras de 5 s cada una:

| Escenario | Media FPS | Muestras | Delta vs baseline |
|---|---:|---|---:|
| Baseline `origin/main` (`a026df6`) | 0,63 | 0,52 / 0,68 / 0,68 | — |
| Esta US (modelos originales de `main`) | 0,99 | 0,92 / 0,98 / 1,07 | +57 % |
| Esta US + swap KayKit temporal (no incluido) | 4,62 | 4,32 / 4,69 / 4,84 | +633 % |

El bench temporal vivió en `/tmp/opencode/csg-bench` y sus archivos dentro del worktree (`bench.html`, `bench-main.ts`, `pose-bench.html`, `pose-bench.ts`) fueron borrados al terminar. No se usó reloj virtual.

**Interpretación:** el recorte de materiales/luces mejora de forma medible, pero en SwiftShader el objetivo de 15 FPS sigue lejos; el modelo de silla/carrito pesado aporta un costo grande (de 0,99 a 4,62 FPS al cambiarlo). La meta de 15 FPS debe validarse en la laptop/celular con GPU; si allí tampoco alcanza, el siguiente paso es atacar geometría y/o resolución, no el HUD.

## Dependencias / notas

- Parte de `origin/main` con el core loop (US-frontend-004) y personajes animados (US-frontend-009).
- Se beneficia de (pero no depende de) `perf/nivel1-swap-modelos-livianos`; al mergear ambas, conviene verificar el resolver de conflictos en las dos líneas de `loadAsync`.
- Rama: `improvement/US-frontend-010-nivel1-sentado-fps`. Worktree: `/tmp/csg-worktrees/us-frontend-010-nivel1-sentado-fps`.
- Verificación manual: iniciar Nivel 1, seleccionar un grupo, tocar una mesa libre; corroborar que el grupo se sienta al costado lejano de la mesa, que permanece sentado mientras pide/bebe/cobra, que al cobrar se levanta y camina a la salida, y que no aparece "temblor" de piernas al caminar.

## Commits sugeridos (NO ejecutados)

```
feat: seat customers at assigned table and cut level 1 GPU cost
```
