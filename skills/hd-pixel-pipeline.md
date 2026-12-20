# Skill: hd-pixel-pipeline

Usar al implementar el pipeline visual HD pixel art.

## Alcance
- Atlas/spritesheets, padding, filtrado nítido (NearestFilter, mipmaps controlados).
- Integración Three.js: WebGPURenderer + TSL con fallback WebGL2.
- Reutilización de props entre niveles/cafés.

## Reglas
- No "dibujar en código" props finales; usar assets/atlas.
- Validar que no haya bleeding ni blur en sprites.
- Verificar FPS y capturas reales por nivel (QA visual).
