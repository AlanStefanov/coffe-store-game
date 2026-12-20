import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

const BASE = import.meta.env.BASE_URL;

export interface IntroScene {
  dispose(): void;
}

export async function createIntroScene(container: HTMLElement): Promise<IntroScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = await new RGBELoader().loadAsync(`${BASE}assets/hdri/comfy_cafe_1k.hdr`);
  const envMap = pmrem.fromEquirectangular(hdr).texture;
  scene.environment = envMap;
  scene.background = envMap;
  scene.backgroundBlurriness = 0.6;
  scene.backgroundIntensity = 0.32;
  scene.environmentIntensity = 0.9;
  hdr.dispose();
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffe2b8, 2.4);
  key.position.set(-4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
  key.shadow.bias = -0.0005;
  scene.add(key);

  const loader = new GLTFLoader();
  const [tea, jug, plant] = await Promise.all([
    loader.loadAsync(`${BASE}assets/models/tea_set_01/tea_set_01_1k.gltf`),
    loader.loadAsync(`${BASE}assets/models/jug_01/jug_01_1k.gltf`),
    loader.loadAsync(`${BASE}assets/models/potted_plant_01/potted_plant_01_1k.gltf`),
  ]);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(1.25, 1.3, 0.5, 64),
    new THREE.MeshStandardMaterial({ color: 0x8a5a3c, roughness: 0.55, metalness: 0.05 }),
  );
  plinth.position.y = -0.25;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  scene.add(plinth);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.06, 64), new THREE.MeshStandardMaterial({ color: 0xe9dcc7, roughness: 0.35 }));
  top.position.y = 0.03;
  top.receiveShadow = true;
  scene.add(top);

  const set = place(tea, 0.4, 0.7, -0.85, 0.03, 0.2);
  const pitcher = place(jug, 0.45, 0.4, 0.85, 0.03, 0.25);
  const pot = place(plant, 0.9, 0.5, 0.55, 0.03, -0.8);
  scene.add(set, pitcher, pot);

  const motes = dust(140);
  scene.add(motes);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.6, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  let frame = 0;
  let disposed = false;
  const clock = new THREE.Clock();
  const animate = () => {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    const t = clock.getElapsedTime();
    const angle = t * 0.12;
    camera.position.set(Math.sin(angle) * 4.2, 1.7 + Math.sin(t * 0.4) * 0.08, Math.cos(angle) * 4.2);
    camera.lookAt(0, 0.55, 0);
    set.rotation.y = t * 0.1;
    pitcher.position.y = 0.03 + Math.sin(t * 1.3) * 0.02;
    motes.rotation.y = t * 0.02;
    composer.render();
  };
  animate();

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => m.dispose());
        }
      });
      envMap.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function place(gltf: GLTF, targetHeight: number, targetWidth: number, x: number, y: number, z: number): THREE.Group {
  const model = gltf.scene.clone(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(targetHeight / size.y, targetWidth / Math.max(size.x, size.z));
  model.scale.setScalar(scale);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  const group = new THREE.Group();
  group.add(model);
  group.position.set(x, y, z);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

function dust(count: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 12;
    positions[i * 3 + 1] = Math.random() * 6;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffe6c4, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  return new THREE.Points(geo, mat);
}
