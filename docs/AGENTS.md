# AGENTS.md — Guía de trabajo para agentes (IA/usuario)

## Propósito
Este documento define cómo trabajan los agentes (humanos o IA) en este repositorio: roles, flujo de historias de usuario, convenciones de ramas/commits/PRs, versionado y criterios de calidad.

**Contexto de producto:** antes de implementar, leer [`../doc1.md`](../doc1.md) (concepto y alcance general) y la [especificación técnica de Latte Run](Latte-run.md) (ciclo de juego, estados, progresión y configuración objetivo). Este `AGENTS.md` regula *cómo* trabajamos; ambos documentos definen *qué* estamos construyendo.

**Prioridad UX/gameplay:** el usuario considera que el nivel 1 actual es insatisfactorio. No tratarlo como calidad aprobada: priorizar su rediseño/onboarding y validarlo jugando desde cero. La especificación técnica describe el objetivo, no confirma que esos sistemas ya existan; verificar el código y `STATUS.md`, y separar MVP de trabajo futuro antes de ampliar alcance.

## Modelo de equipo (3 roles)

### 1) Orchestrator
- Prioriza el backlog y descompone trabajo en historias de usuario (US) pequeñas y verificables.
- Decide el alcance de cada sprint/hito y resuelve ambigüedades de producto (alineado con `doc1.md`).
- Asigna/valida la toma de US, revisa PRs, y cuida coherencia entre frontend, backend/ranking y assets.
- Define criterios de aceptación y confirma el Definition of Done.

### 2) Backend Agent
- Responsable de lógica/datos de soporte: integración con DynamoDB/ranking, contratos de datos, configuración AWS/entorno, scripts y tooling de backend cuando aplique.
- Mantiene compatibilidad del contrato de puntuaciones y la seguridad de credenciales/configuración.
- Implementa US ubicadas en `docs/user-stories/backend/`.
- No expone secretos; usa perfil/config local (`~/.aws`) y variables de entorno.

### 3) Frontend Agent
- Responsable de gameplay/UI en el cliente web (Vite + TypeScript + Three.js/pixel-art pipeline según `doc1.md`).
- Implementa HUD, flujo de pantallas, loop de juego, render, input y experiencia de usuario.
- Implementa US ubicadas en `docs/user-stories/frontend/`.
- Asegura que el build pase y que los cambios sean jugables/verificables.

> Un mismo colaborador puede usar distintos roles, pero el PR/US debe declarar claramente el rol principal y el alcance.

## Flujo de User Stories (US)

### Ubicación y nomenclatura
- Backend: `docs/user-stories/backend/US-backend-XXX.md`
- Frontend: `docs/user-stories/frontend/US-frontend-XXX.md`
- Formato de nombre: `US-backend-(numero)` / `US-frontend-(numero)`, con **3 dígitos zero-padded** (`001`, `002`, ...).
- Ejemplos: `US-backend-001.md`, `US-frontend-003.md`.

### Contenido mínimo de una US
Cada archivo de US debe incluir (plantilla sugerida):
- **ID / Título**
- **Contexto** (link a sección relevante de `doc1.md` o `docs/Latte-run.md` si aplica)
- **Descripción / valor**
- **Criterios de aceptación** (checklist)
- **Fuera de alcance**
- **Notas técnicas** (archivos/áreas esperadas)
- **Dependencias** (si las hay)

### Cómo tomar una US
1. **Revisar** que la US exista y tenga criterios de aceptación claros.
2. **Claim/assign**: el agente se asigna la US (en el tracker/issue correspondiente) o deja comentario de toma para evitar trabajo duplicado. Actualiza el estado de la US (`todo` → `in progress`) si el flujo lo contempla.
3. **Crear rama desde `main` actualizado** (ver convención abajo).
4. Implementar **una US por PR** cuando sea posible. Si hay dependencia fuerte, documentarlo en la PR.
5. Al abrir PR, enlazar la US y marcar criterios cumplidos.

## Loop paralelo recomendado (4 agentes)

Para avanzar rápido sin romper el árbol de trabajo, el Orchestrator puede ejecutar un loop con **4 agentes en paralelo** (2 backend + 2 frontend), cada uno con una US independiente.

### Reglas del loop
- Seleccionar 4 US sin solapamiento fuerte de archivos (2 backend / 2 frontend).
- Actualizar `docs/STATUS.md` antes de empezar: marcar cada US como `🟡 In Progress`, asignar responsable, rama y nota.
- Una rama por US (1 US = 1 PR cuando sea posible).
- No hacer trabajo manual en las ramas de los agentes mientras corren.

### Worktrees temporales (obligatorio en este loop)

Usar `git worktree` para aislar cada rama en un directorio temporal (evita romper el working tree principal y conflictos de cambios locales):

```bash
# desde el repo principal (main actualizado)
git fetch origin
mkdir -p /tmp/csg-worktrees

git worktree add -b <tipo>/US-<area>-<XXX>-<slug> /tmp/csg-worktrees/us-<area>-<xxx> origin/main
# repetir para las 4 US
```

Ejemplo (4 agentes):

```bash
git worktree add -b chore/US-backend-001-release-please /tmp/csg-worktrees/us-backend-001 origin/main
git worktree add -b feature/US-backend-002-dynamodb-contract /tmp/csg-worktrees/us-backend-002 origin/main
git worktree add -b feature/US-frontend-001-shell-navigation /tmp/csg-worktrees/us-frontend-001 origin/main
git worktree add -b feature/US-frontend-002-name-entry-validation /tmp/csg-worktrees/us-frontend-002 origin/main
```

### Ejecución por agente
- Cada agente trabaja **solo** dentro de su worktree/rama asignada.
- Cada agente lee su US, implementa, ejecuta validación (build/typecheck/tests según corresponda) y hace commit convencional.
- El agente no hace merge ni borra ramas; no pisa otros worktrees.

### Cierre del loop (Orchestrator)
1. Revisar commits/resultados de cada worktree.
2. Hacer push de cada rama:
   ```bash
   git -C /tmp/csg-worktrees/us-backend-001 push -u origin <rama>
   # repetir por cada worktree
   ```
3. Abrir PRs a `main` (1 por US) con link a la US y evidencia/validación.
4. Actualizar `docs/STATUS.md` (PR link / estado).
5. Tras merge, borrar ramas remotas/locales y limpiar worktrees:
   ```bash
   git worktree remove /tmp/csg-worktrees/us-backend-001
   # ...
   git worktree prune
   ```

### Notas
- Si una US depende de otra, no va en el mismo loop paralelo salvo coordinación explícita.
- Antes de crear worktrees nuevos, confirmar que no quedan worktrees viejos (`git worktree list`).

## Gitflow (trunk-based simple)

### Regla base
- `main` es la rama estable/integración.
- Flujo: **branch → PR → main**.
- Borrar la rama después del merge.
- No hacer commits directos a `main` salvo bootstrap inicial acordado por el Orchestrator.

### Tipos de rama permitidos
`feature/`, `improvement/`, `fix/`, `hotfix/`, `chore/`, `docs/`.

### Convención de nombre de rama
Formato: `<tipo>/US-<area>-<XXX>-<slug-corto>`

- `<tipo>`: uno de los permitidos.
- `<area>`: `backend` o `frontend` (o `general` solo para tareas no-US justificadas).
- `<XXX>`: número de 3 dígitos.
- `<slug-corto>`: minúsculas, palabras separadas por guiones.

Ejemplos:
- `feature/US-backend-001-dynamodb-ranking-contract`
- `feature/US-frontend-002-hud-timer-combos`
- `fix/US-frontend-003-collision-mesas`
- `docs/US-backend-004-ranking-setup`

Para tareas sin US (excepción, idealmente `chore/` o `docs/`): `chore/release-setup` (explicar motivo en la PR).

## Commits y Pull Requests

### Convención de commits
Usar **Conventional Commits**:
- `feat:` nueva funcionalidad
- `fix:` corrección de bug
- `chore:` mantenimiento/tooling
- `docs:` documentación
- `refactor:` refactor sin cambio funcional
- `test:` pruebas
- `perf:` mejoras de rendimiento
- `ci:` cambios de CI/CD

Ejemplos:
- `feat: add ranking submission to DynamoDB`
- `fix: prevent customer queue overflow`
- `docs: add agents workflow guide`

Recomendación: commits pequeños y atómicos; mensaje en imperativo y claro.

### Convención de PR
- **Título** debe referenciar la US: `[US-backend-001] DynamoDB ranking contract` (o formato equivalente que incluya el ID).
- La PR debe incluir:
   - Link a la US (`docs/user-stories/...`)
  - Resumen de cambios
  - Cómo probar (comandos/pasos)
  - Riesgos / rollback
  - Evidencia (captura/video/log) cuando aplique (especialmente UI/gameplay)
- Mantener PRs enfocadas (idealmente 1 US por PR).
- Merge a `main` solo con revisión/validación del Orchestrator (o revisión cruzada acordada).

## Versionado, release y changelog

### Política
- Se usa **Semantic Versioning (SemVer)**: `MAJOR.MINOR.PATCH`.
- El **primer commit** del proyecto debe crear el tag `v0.1.0`.
- **Cada PR mergeada a `main` debe generar changelog y bump de versión automáticamente** (vía CI), sin bump manual salvo recuperación de incidentes.

### Herramienta recomendada (primaria): `release-please` (GitHub Action)
Se recomienda **`release-please`** por ser simple para trunk-based, automatizar changelog + bump semver + release/tag a partir de Conventional Commits.

**Setup esperado (archivos):**
- `.github/workflows/release-please.yml` — workflow que corre en `push` a `main`.
- `release-please-config.json` — configuración del release (tipo de paquete, changelog sections, etc.).
- `.release-please-manifest.json` — versión actual rastreada por release-please (fuente de verdad del release).
- (Opcional según setup) `.github/release-please.yml` no es necesario si se usa la GitHub Action; preferir la Action explícita en workflow.

**Comportamiento esperado:**
1. Un PR se mergea a `main` con commits Conventional Commits.
2. El workflow de `release-please` se ejecuta automáticamente.
3. `release-please` abre/actualiza un **Release PR** con:
   - bump de versión SemVer calculado por los commits (`feat` => minor, `fix` => patch, breaking change => major; antes de `1.0.0` se puede configurar política de bumps),
   - actualización de `CHANGELOG.md`,
   - actualización del manifest/config según corresponda.
4. Al mergear ese Release PR, `release-please` crea el **tag** y el **GitHub Release**.
5. Resultado: changelog + versión + tag quedan consistentes y automatizados.

> Nota operativa: para que el bump sea correcto, los commits/PRs deben seguir Conventional Commits. Si se usa squash merge, el título del squash debe conservar el formato Conventional Commit y referencia a la US.

**Configuración mínima recomendada para este repo (Node/Vite, single package):**
- `release-type`: `node`
- `package-name`: nombre del paquete (o raíz del repo)
- `include-component-in-tag`: `false` (tag simple `vX.Y.Z`)
- Mantener `CHANGELOG.md` en raíz

### Alternativas (breves)
- **semantic-release**: muy potente, pero más configuración/plugins; típico en flujos 100% automatizados en CI.
- **changesets**: excelente para monorepos/versionado explícito por PR, pero añade fricción manual (archivo de changeset por PR).

Para este proyecto (single repo, trunk-based, equipo pequeño/agentes), `release-please` es la opción más pragmática.

## Definition of Done (DoD) para una US
Una US se considera **Done** cuando:
- [ ] Cumple todos los criterios de aceptación de la US.
- [ ] El cambio está en una rama correcta y la PR referencia la US.
- [ ] Commits siguen Conventional Commits.
- [ ] Build local pasa (`yarn build` o comando equivalente del proyecto).
- [ ] Lint/typecheck/tests relevantes pasan (si existen para el área tocada).
- [ ] No hay regresiones obvias en el flujo afectado (smoke test manual).
- [ ] Para cambios de UI/gameplay: se incluye evidencia visual (captura/video) y pasos de verificación.
- [ ] Para cambios de datos/ranking: se valida el contrato (lectura/escritura) en entorno local o de integración acordado.
- [ ] Documentación actualizada si cambia comportamiento, setup o comandos.
- [ ] Sin secretos ni credenciales en código, logs, commits o PR.
- [ ] PR aprobada y mergeada a `main` (la rama se elimina tras merge).

## Assets libres y gratuitos (3D, personajes, música, SFX, video, texturas)

Guía para conseguir assets de escenarios, clientes, barista, comida, música y video **sin pagar y con licencia compatible**. Estado verificado desde la PC de desarrollo: ✅ = probado (descarga funcionó), ⚠️ = requiere paso manual o API key, ❔ = recomendado, no probado.

### Reglas obligatorias
1. **Solo licencias permitidas**: CC0 / dominio público (preferido), CC BY (atribución obligatoria) y SIL OFL (fuentes). **Prohibido**: CC BY-NC, CC BY-ND, "free for personal use", rips de juegos y cualquier asset sin licencia explícita.
2. **Registrar todo en `public/assets/CREDITS.md`** en el mismo PR que agrega el asset: archivo, autor, URL de origen y licencia. Si es CC BY, la atribución también debe verse en el juego (hoy está en la intro: `src/scenes/intro-scene.ts`).
3. **Formatos**: 3D en glTF/GLB (lo carga `GLTFLoader`), entornos en `.hdr`, audio en `.mp3`/`.ogg`, fuentes en `.woff2`. Nada de `.blend`/`.fbx` dentro de `public/`: convertir antes (ver "Pipeline").
4. **Estructura**: `public/assets/{models/<id>/, hdri/, music/, sfx/, video/, textures/, fonts/}`. Un modelo por carpeta, con sus `textures/` y `.bin`.
5. **Presupuesto de peso**: el deploy es en la nube propia del usuario (no en antics), así que no hay límite de plataforma. Igual conviene mantener el peso razonable para la carga web: `public/assets` pesa ~63 MB hoy. Comprimir audio y texturas cuando sea práctico (ver "Pipeline"); usar texturas 1k por defecto y 2k solo para primer plano.
6. **Reutilizar**: los 5 niveles de cada cafetería comparten planta física (`doc1.md`); un asset nuevo debe servir a varios niveles.

### Qué usar para cada necesidad

| Necesidad | Fuente recomendada | Licencia | Estado | Cómo obtenerlo |
|---|---|---|---|---|
| Muebles, vajilla, comida, plantas, lámparas (PBR realista) | [Poly Haven](https://polyhaven.com/models) | CC0 | ✅ | `yarn assets:ph search <texto>` y `yarn assets:ph model <id>` |
| Iluminación y fondo de escena (HDRI) | [Poly Haven HDRIs](https://polyhaven.com/hdris) | CC0 | ✅ | `yarn assets:ph hdri <id>` (ej. `comfy_cafe`, `warm_bar`, `warm_restaurant`) |
| Personajes (clientes y barista) animados | [Quaternius](https://quaternius.com): `ultimatemodularcharacters`, `ultimatemodularwomen`, `animatedmen`, `animatedwomen`, `universalbasecharacters` | CC0 | ⚠️ | Página `quaternius.com/packs/<pack>.html` → link a Google Drive (descarga manual). Traen glTF con rig |
| Animaciones (caminar, sentarse, servir, idle, enojo) | Quaternius `universalanimationlibrary` / `universalanimationlibrary2` | CC0 | ⚠️ | Igual que arriba. Compatibles con los personajes "universal base" del mismo autor |
| Personajes y props low-poly cartoon | [KayKit (Kay Lousberg)](https://kaylousberg.itch.io): `kaykit-restaurant-bits`, `kaykit-adventurers` | CC0 | ⚠️ | itch.io → "Download" (se puede poner precio 0). Incluye glTF |
| Comida estilizada, cocina, restaurante | Quaternius `ultimatefood`, `sushirestaurantkit`, `junkfood`, `ultimatehomeinterior`, `ultimatefurniture` | CC0 | ⚠️ | Google Drive desde la página del pack |
| Kits Kenney (muebles, comida, mini personajes) | [kenney.nl/assets](https://kenney.nl/assets) | CC0 | ⚠️ | Solo descarga manual desde navegador: `kenney.nl/download-link/<id>` no responde a `curl` |
| Modelos low-poly variados | [Poly Pizza](https://poly.pizza) | CC0 o CC BY según modelo | ❔ | Descargar GLB; revisar la licencia de **cada** modelo |
| Modelos variados con filtro CC0 | [Sketchfab](https://sketchfab.com/search?features=downloadable&type=models) (filtrar licencia CC0 o CC BY) | CC0 / CC BY | ❔ | Requiere cuenta gratuita. Descargar en glTF |
| Rig y animaciones automáticas para personaje propio | [Mixamo](https://www.mixamo.com) | Licencia Adobe: uso libre en juegos, **no redistribuir los archivos sueltos** | ❔ | Cuenta Adobe gratis. Exporta FBX → convertir a GLB. Usar solo si Quaternius no alcanza |
| Texturas PBR (pisos, paredes, madera, azulejo) | [ambientCG](https://ambientcg.com) | CC0 | ✅ (API) | `https://ambientcg.com/api/v2/full_json?type=Material&q=wood&include=downloadData` → zips `1K-JPG` / `2K-JPG` |
| Texturas PBR (alternativa) | [Poly Haven textures](https://polyhaven.com/textures) | CC0 | ⚠️ | El script `yarn assets:ph` aún no descarga texturas; buscar con `search <texto> textures` y bajar a mano |
| **Música** | [Incompetech (Kevin MacLeod)](https://incompetech.com/music/royalty-free/music.html) | CC BY 4.0 | ✅ | URL directa: `https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Título>.mp3`. **Atribución obligatoria** |
| Música (alternativas) | [OpenGameArt](https://opengameart.org) (filtrar CC0), [Pixabay Music](https://pixabay.com/music/) | CC0 / Pixabay License | ⚠️ | OpenGameArt: descarga manual. Pixabay: descarga web; la API pide key |
| Efectos de sonido (taza, caja, campana, murmullo) | [Freesound](https://freesound.org) (filtrar CC0), [Kenney Audio](https://kenney.nl/assets?q=audio), [Sonniss GDC](https://sonniss.com/gameaudiogdc) | CC0 / licencia Sonniss (libre de regalías) | ⚠️ | Freesound: cuenta gratis, la API responde 401 sin key. Kenney: descarga manual |
| Video (intro, cinemáticas, fondos) | [Pexels Videos](https://www.pexels.com/videos/), [Pixabay Videos](https://pixabay.com/videos/), [Mixkit](https://mixkit.co/free-stock-video/) | Licencias propias, uso libre y sin atribución | ⚠️ | Descarga web. Las APIs de Pexels (401) y Pixabay (400) requieren key |
| Fuentes | [Google Fonts](https://fonts.google.com) vía [@fontsource](https://fontsource.org) | SIL OFL | ✅ | `https://cdn.jsdelivr.net/npm/@fontsource/<familia>/files/<familia>-latin-<peso>-normal.woff2` |
| Iconos / UI | [Kenney UI Pack](https://kenney.nl/assets/ui-pack), [game-icons.net](https://game-icons.net) | CC0 / CC BY 3.0 | ❔ | Descarga manual |

### API keys opcionales
Freesound, Pexels y Pixabay ofrecen API gratuita con key. Si se usan: guardar la key en `.env` (nunca en el repo) con nombres `FREESOUND_API_KEY`, `PEXELS_API_KEY`, `PIXABAY_API_KEY`, y agregar placeholders en `.env.example`.

### Pipeline recomendado (❔ no instalado aún)
- **Comprimir modelos**: `npx @gltf-transform/cli optimize in.gltf out.glb --texture-compress webp --texture-size 1024`. Convierte a un solo `.glb` y reduce mucho el peso.
- **FBX/Blend → glTF**: Blender (gratis): `File → Export → glTF 2.0 (.glb)`. En lote: `blender -b archivo.blend --python-expr "import bpy; bpy.ops.export_scene.gltf(filepath='out.glb')"`.
- **Audio**: `ffmpeg -i in.mp3 -b:a 96k -ac 2 out.mp3` (3 min ≈ 2 MB).
- **Video**: `ffmpeg -i in.mp4 -vf scale=1280:-2 -c:v libvpx-vp9 -b:v 1M -an out.webm`. Cortar a pocos segundos y usar loop.

### Script de Poly Haven (ya en el repo)
`tools/assets/fetch-polyhaven.mjs`, expuesto como `yarn assets:ph`:
- `yarn assets:ph search <texto> [models|hdris|textures]`
- `yarn assets:ph model <id> [1k|2k]` → `public/assets/models/<id>/`
- `yarn assets:ph hdri <id> [1k|2k]` → `public/assets/hdri/<id>_<res>.hdr`
- Variable `OUT_DIR` para descargar a otra carpeta. Poly Haven responde 403 a user-agents de scripts; el script usa un user-agent de navegador.

### Ya incluido en el repo
Ver `public/assets/CREDITS.md`: muebles y vajilla de Poly Haven (`dining_table`, `dining_chair_02`, `bar_chair_round_01`, `coffee_table_round_01`, `tea_set_01`, `jug_01`, `potted_plant_01`, `CoffeeCart_01`), HDRIs `comfy_cafe` y `brown_photostudio_02`, música de Kevin MacLeod (`lobby-time`, `carefree`) y la fuente Fredoka.

### Pendientes de assets para el Nivel 1 (prioridad)
1. **Clientes y barista**: reemplazar las cápsulas de `createActor` en `src/render/cafe-scene.ts` por personajes de Quaternius con animaciones `idle`, `walk`, `sit` y enojo (`THREE.AnimationMixer`).
2. **Barra de café**: `CoffeeCart_01` u otro modelo en lugar de las cajas del mostrador actual.
3. **Comida y bebida visibles** al servir: taza (`tea_set_01`), croissant, avocado (`food_avocado_01`).
4. **Texturas reales** de piso y paredes (ambientCG) en lugar del damero generado en canvas.
5. **SFX**: campana de pedido listo, caja registradora, cliente enojado.
6. **Música del nivel**: `carefree.mp3` ya está descargada; falta reproducirla en el nivel con `playTrack("carefree")` de `src/services/audio/music.ts`.
7. **Optimizar lo pesado** antes del primer deploy si hace falta carga rápida (ver "Presupuesto de peso").

## Seguridad y manejo de secretos
- **Nunca** commitear secretos, tokens, keys o credenciales.
- Las credenciales AWS deben permanecer en `~/.aws` (perfiles locales). Usar `AWS_PROFILE` / `AWS_SDK_LOAD_CONFIG=1` según corresponda.
- No imprimir variables sensibles en logs ni pegarlas en issues/PRs.
- `.env` reales no se commitean; usar `.env.example` con valores placeholder.
- Antes de abrir PR, revisar diff por si se filtró material sensible (incluyendo dumps, capturas con datos privados o outputs de consola).
