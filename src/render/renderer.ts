import * as THREE from "three";

/**
 * Hito 1: placeholder de renderer.
 * El pipeline HD pixel (WebGPU + fallback WebGL2, atlas, filtros nítidos)
 * se implementa en el Hito 3.
 */
export function createPlaceholderRenderer(container: HTMLElement): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
  renderer.setClearColor(0x2b2422, 1);
  container.appendChild(renderer.domElement);
  return renderer;
}
