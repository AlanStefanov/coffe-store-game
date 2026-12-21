import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { clone as cloneSkinnedModel } from "three/examples/jsm/utils/SkeletonUtils.js";
import { patienceRatio } from "../gameplay/rules";
import { animationForStatus, loadCharacterTemplates, type CharacterAnimation } from "./characters";
import { HOME_NODE, PICKUP_COUNTER_NODE, TABLE_POSITIONS, TRASH_SINK_NODE } from "../gameplay/navigation";
import type { Customer, LevelState } from "../gameplay/types";

const BASE = import.meta.env.BASE_URL;
const QUEUE_ORIGIN = new THREE.Vector3(-7.3, 0, -3.5);
const STATUS_ICON: Record<Customer["status"], string> = {
  spawning: "🚪",
  queued: "👋",
  walkingToTable: "→",
  reading: "📖",
  readyToOrder: "!",
  cooking: "☕",
  ready: "🔔",
  pickedUp: "☕",
  drinking: "☕",
  waitingForCheck: "＄",
  exiting: "👋",
};

export interface CafeScene {
  setState(state: LevelState): void;
  onPick(handler: (pickId: string) => void): void;
  dispose(): void;
}

interface Actor {
  root: THREE.Group;
  characters: THREE.Group[];
  walking: boolean;
  pose: CharacterAnimation;
  bubble: THREE.Sprite;
  patience: THREE.Mesh;
  selection: THREE.Mesh;
  bubbleKey: string;
}

interface TableVisual {
  root: THREE.Group;
  hit: THREE.Mesh;
  ring: THREE.Mesh;
  label: THREE.Sprite;
  labelKey: string;
}

export async function createCafeScene(container: HTMLElement, tableCount = 4): Promise<CafeScene> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a211d);
  scene.fog = new THREE.Fog(0x2a211d, 22, 40);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 15, 15);
  camera.lookAt(0, 0, 0.5);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const hdr = await new RGBELoader().loadAsync(`${BASE}assets/hdri/brown_photostudio_02_1k.hdr`);
  const environmentMap = pmrem.fromEquirectangular(hdr).texture;
  scene.environment = environmentMap;
  scene.environmentIntensity = 0.6;
  hdr.dispose();
  pmrem.dispose();

  const sun = new THREE.DirectionalLight(0xfff1dc, 2.2);
  sun.position.set(-6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12, near: 1, far: 40 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xffe9cf, 0x3a2a22, 0.5));

  const loader = new GLTFLoader();
  const [tableGltf, chairGltf, coffeeCartGltf, characterTemplates] = await Promise.all([
    loader.loadAsync(`${BASE}assets/models/dining_table/dining_table_1k.gltf`),
    loader.loadAsync(`${BASE}assets/models/kaykit-restaurant-bits/Assets/gltf/chair_A.gltf`),
    loader.loadAsync(`${BASE}assets/models/kaykit-restaurant-bits/Assets/gltf/stove_multi_countertop.gltf`),
    loadCharacterTemplates(loader),
  ]);

  const environmentTextures = await loadCafeTextures();
  buildRoom(scene, environmentTextures);

  const pickables: THREE.Object3D[] = [];
  const tableVisuals: TableVisual[] = [];
  TABLE_POSITIONS.slice(0, tableCount).forEach(({ x, z }, index) => {
    const root = new THREE.Group();
    const table = fitModel(tableGltf, 0.78, 1.25);
    table.position.set(x, 0, z);
    root.add(table);
    [-0.85, 0.85].forEach((dz) => {
      const chair = fitModel(chairGltf, 0.95, 0.55);
      chair.position.set(x, 0, z + dz);
      chair.rotation.y = dz > 0 ? Math.PI : 0;
      root.add(chair);
    });
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 1.8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, 0.6, z);
    hit.userData.pickId = `table:${index}`;
    root.add(hit);
    pickables.push(hit);
    const ring = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.68, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.035, z);
    ring.visible = false;
    root.add(ring);
    const label = createLabelSprite("MESA LIBRE", "#2c211c", "#ffe7b8");
    label.position.set(x, 2.45, z);
    label.scale.set(1.7, 0.42, 1);
    root.add(label);
    scene.add(root);
    tableVisuals.push({ root, hit, ring, label, labelKey: "" });
  });

  const counter = createCoffeeCounter(coffeeCartGltf);
  counter.position.set(0, 0, -6.2);
  scene.add(counter);

  const sink = new THREE.Group();
  sink.add(box(1.35, 0.55, 1.05, 0x6f7776, TRASH_SINK_NODE.x, 0.28, TRASH_SINK_NODE.z));
  sink.add(box(0.9, 0.12, 0.72, 0xabc0bc, TRASH_SINK_NODE.x, 0.62, TRASH_SINK_NODE.z));
  const sinkLabel = createLabelSprite("FREGADERO · VACIAR TAZAS", "#2c211c", "#ffe7b8");
  sinkLabel.position.set(TRASH_SINK_NODE.x, 1.3, TRASH_SINK_NODE.z);
  sinkLabel.scale.set(2.2, 0.48, 1);
  sink.add(sinkLabel);
  const sinkHit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.5), new THREE.MeshBasicMaterial({ visible: false }));
  sinkHit.position.set(TRASH_SINK_NODE.x, 0.7, TRASH_SINK_NODE.z);
  sinkHit.userData.pickId = "sink";
  sink.add(sinkHit);
  pickables.push(sinkHit);
  scene.add(sink);

  const pickupSign = createLabelSprite("PEDIDOS LISTOS · RETIRAR", "#2c211c", "#ffe7b8");
  pickupSign.position.set(PICKUP_COUNTER_NODE.x, 1.65, -5.15);
  pickupSign.scale.set(2.8, 0.58, 1);
  scene.add(pickupSign);

  const barista = createBarista(characterTemplates.barista);
  barista.position.set(HOME_NODE.x, 0, HOME_NODE.z);
  scene.add(barista);

  const actors = new Map<string, Actor>();
  const pickupActors = new Map<string, THREE.Group>();
  const actionBadges = new Map<string, THREE.Sprite>();
  let baristaTarget = new THREE.Vector3(HOME_NODE.x, 0, HOME_NODE.z);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pickHandler: ((pickId: string) => void) | null = null;
  let frame = 0;
  let disposed = false;

  const onPointer = (event: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([...pickables, ...[...actors.values()].map((a) => a.root), ...[...pickupActors.values()]], true)[0];
    if (!hit) return;
    let node: THREE.Object3D | null = hit.object;
    while (node && !node.userData.pickId) node = node.parent;
    if (node?.userData.pickId) pickHandler?.(node.userData.pickId as string);
  };
  renderer.domElement.addEventListener("pointerdown", onPointer);

  const resize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener("resize", resize);

  const clock = new THREE.Clock();
  const animate = () => {
    if (disposed) return;
    frame = requestAnimationFrame(animate);
    const delta = clock.getDelta();
    const t = clock.elapsedTime;
    for (const a of actors.values()) {
      a.root.position.y = Math.sin(t * 3 + a.root.id) * 0.025;
      a.characters.forEach((character) => updateCharacter(character, delta, t, a.pose));
    }
    barista.position.lerp(baristaTarget, 1 - Math.exp(-delta * 9));
    updateCharacter(barista.userData.character as THREE.Group, delta, t, barista.position.distanceTo(baristaTarget) > 0.12 ? "Walk" : "Idle");
    const facingX = baristaTarget.x - barista.position.x;
    const facingZ = baristaTarget.z - barista.position.z;
    if (Math.abs(facingX) > 0.08 || Math.abs(facingZ) > 0.08) {
      barista.rotation.y = Math.abs(facingX) > Math.abs(facingZ)
        ? facingX > 0 ? Math.PI / 2 : -Math.PI / 2
        : facingZ > 0 ? 0 : Math.PI;
    }
    renderer.render(scene, camera);
  };
  animate();

  function syncActors(next: LevelState): void {
    const live = new Set(next.customers.map((c) => c.id));
    for (const [id, actor] of actors) {
      if (!live.has(id)) {
        scene.remove(actor.root);
        actors.delete(id);
      }
    }
    for (const c of next.customers) {
      let actor = actors.get(c.id);
      if (!actor) {
        actor = createActor(c, characterTemplates.clients);
        actors.set(c.id, actor);
        scene.add(actor.root);
      }
      placeActor(actor, c, next);
      actor.walking = c.status === "spawning" || c.status === "walkingToTable" || c.status === "exiting";
      actor.pose = animationForStatus(c.status);
      actor.selection.visible = next.selectedCustomerId === c.id;
      const key = `${c.status}:${c.order}:${c.groupSize}`;
      if (actor.bubbleKey !== key) {
        actor.bubbleKey = key;
        const map = actor.bubble.material.map as THREE.CanvasTexture;
        drawBubble(map, `${STATUS_ICON[c.status]}${c.groupSize > 1 ? ` ×${c.groupSize}` : ""}`);
      }
      const ratio = patienceRatio(c);
      actor.patience.scale.x = Math.max(0.001, ratio);
      actor.patience.position.x = -0.5 * (1 - ratio) * 0.9;
      (actor.patience.material as THREE.MeshBasicMaterial).color.set(ratio > 0.5 ? 0x7aa27a : ratio > 0.25 ? 0xe0a040 : 0xc45454);
    }

    next.tables.forEach((table, index) => {
      const visual = tableVisuals[index];
      if (!visual) return;
      const selectedCustomer = next.customers.find((customer) => customer.id === next.selectedCustomerId);
      const selectable = table.status === "empty" && selectedCustomer !== undefined && selectedCustomer.groupSize <= table.capacity;
      visual.ring.visible = selectable || table.status === "dirty";
      (visual.ring.material as THREE.MeshBasicMaterial).color.set(table.status === "dirty" ? 0xd97745 : table.status === "occupied" ? 0x7aa27a : 0xffd9a0);
      const labelText = table.status === "dirty" ? "🧽 LIMPIAR" : table.status === "occupied" ? `MESA ${index + 1} · OCUPADA` : `MESA ${index + 1} · ${table.capacity} LUGARES`;
      if (visual.labelKey !== labelText) {
        visual.labelKey = labelText;
        drawBubble(visual.label.material.map as THREE.CanvasTexture, labelText);
      }
    });

    const readyCustomers = next.customers.filter((customer) => customer.status === "ready");
    const readyIds = new Set(readyCustomers.map((customer) => customer.id));
    for (const [id, pickup] of pickupActors) {
      if (!readyIds.has(id)) {
        scene.remove(pickup);
        pickupActors.delete(id);
      }
    }
    readyCustomers.forEach((customer, index) => {
      if (pickupActors.has(customer.id)) return;
      const pickup = createCoffeePickup(customer.id, customer.tableIndex ?? 0, index);
      pickupActors.set(customer.id, pickup);
      scene.add(pickup);
    });

    const inventory = next.barista.inventory;
    const hands = barista.userData.hands as THREE.Group[];
    hands.forEach((hand, index) => {
      const item = inventory[index];
      const held = hand.userData.held as THREE.Mesh;
      held.visible = Boolean(item);
      if (item) (held.material as THREE.MeshStandardMaterial).color.set(item.kind === "coffee" ? 0xf6f0e6 : 0xd8c3a5);
    });
    baristaTarget.set(next.barista.position.x, 0, next.barista.position.z);

    const actionIds = new Set(next.barista.actionQueue.map((action) => action.id));
    for (const [id, badge] of actionBadges) {
      if (!actionIds.has(id)) {
        scene.remove(badge);
        actionBadges.delete(id);
      }
    }
    next.barista.actionQueue.forEach((action, index) => {
      let badge = actionBadges.get(action.id);
      if (!badge) {
        badge = createLabelSprite(String(index + 1), "#d97745", "#fff6e8");
        badge.scale.set(0.38, 0.38, 1);
        actionBadges.set(action.id, badge);
        scene.add(badge);
      }
      const target = action.type === "discardCups"
        ? { x: 9, z: -4 }
        : action.type === "pickupCoffee"
          ? { x: 0, z: -5.2 }
          : TABLE_POSITIONS[action.tableIndex ?? 0];
      badge.position.set(target.x, 2.85 + index * 0.1, target.z);
    });
  }

  return {
    setState(next) {
      syncActors(next);
    },
    onPick(handler) {
      pickHandler = handler;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("pointerdown", onPointer);
      const disposedTextures = new Set<THREE.Texture>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Sprite || o instanceof THREE.Points) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((material) => {
            for (const value of Object.values(material)) {
              if (value instanceof THREE.Texture && !disposedTextures.has(value)) {
                disposedTextures.add(value);
                value.dispose();
              }
            }
            material.dispose();
          });
        }
      });
      environmentMap.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

interface CafeTextures {
  floor: THREE.Texture | null;
  floorNormal: THREE.Texture | null;
  floorRoughness: THREE.Texture | null;
  wall: THREE.Texture | null;
  wallNormal: THREE.Texture | null;
  wallRoughness: THREE.Texture | null;
}

async function loadCafeTextures(): Promise<CafeTextures> {
  const textureLoader = new THREE.TextureLoader();
  const load = (path: string) => textureLoader.loadAsync(`${BASE}${path}`).catch((error: unknown) => {
    console.warn(`No se pudo cargar la textura ${path}:`, error);
    return null;
  });
  const [floor, floorNormal, floorRoughness, wall, wallNormal, wallRoughness] = await Promise.all([
    load("assets/textures/wood_floor/wood_floor_diff_1k.jpg"),
    load("assets/textures/wood_floor/wood_floor_nor_gl_1k.jpg"),
    load("assets/textures/wood_floor/wood_floor_rough_1k.jpg"),
    load("assets/textures/beige_wall_001/beige_wall_001_diff_1k.jpg"),
    load("assets/textures/beige_wall_001/beige_wall_001_nor_gl_1k.jpg"),
    load("assets/textures/beige_wall_001/beige_wall_001_rough_1k.jpg"),
  ]);
  for (const texture of [floor, floorNormal, floorRoughness, wall, wallNormal, wallRoughness]) {
    if (!texture) continue;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = texture === floor || texture === wall ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  }
  if (floor) floor.repeat.set(5, 4);
  if (floorNormal) floorNormal.repeat.set(5, 4);
  if (floorRoughness) floorRoughness.repeat.set(5, 4);
  if (wall) wall.repeat.set(5, 1.5);
  if (wallNormal) wallNormal.repeat.set(5, 1.5);
  if (wallRoughness) wallRoughness.repeat.set(5, 1.5);
  return { floor, floorNormal, floorRoughness, wall, wallNormal, wallRoughness };
}

function buildRoom(scene: THREE.Scene, textures: CafeTextures): void {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshStandardMaterial({
    map: textures.floor,
    normalMap: textures.floorNormal,
    roughnessMap: textures.floorRoughness,
    roughness: 0.85,
    color: textures.floor ? 0xffffff : 0xe9dcc7,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 7), new THREE.MeshStandardMaterial({
    map: textures.wall,
    normalMap: textures.wallNormal,
    roughnessMap: textures.wallRoughness,
    roughness: 0.95,
    color: textures.wall ? 0xffffff : 0xd8c3a5,
  }));
  wall.position.set(0, 3.5, -9);
  wall.receiveShadow = true;
  scene.add(wall);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.5), new THREE.MeshStandardMaterial({ color: 0x9c5f46, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.01, 0.5);
  rug.receiveShadow = true;
  scene.add(rug);

  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.4), new THREE.MeshStandardMaterial({ map: chalkboardTexture(), roughness: 0.9 }));
  board.position.set(-5.4, 3.6, -8.95);
  scene.add(board);

  for (const { x, z } of TABLE_POSITIONS) {
    const lamp = new THREE.Group();
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.45, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x2b2b2e, side: THREE.DoubleSide, roughness: 0.5 }));
    shade.position.y = 4.1;
    lamp.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    bulb.position.y = 3.95;
    lamp.add(bulb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(2.4, 2.4, 1);
    glow.position.y = 3.9;
    lamp.add(glow);
    const warmLight = new THREE.PointLight(0xffc27a, 18, 8, 2);
    warmLight.position.y = 3.55;
    lamp.add(warmLight);
    lamp.position.set(x, 0, z);
    scene.add(lamp);
  }

  const plant = new THREE.Group();
  plant.add(box(0.6, 0.7, 0.6, 0xb5673f, 0, 0.35, 0));
  plant.add(sphere(0.9, 0x4f7a4f, 0, 1.4, 0));
  plant.position.set(9.5, 0, 3.5);
  plant.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  scene.add(plant);
}

function createCoffeeCounter(coffeeCart: GLTF): THREE.Group {
  const counter = new THREE.Group();
  counter.add(box(9.5, 1.1, 1.3, 0x805039, 0, 0.55, 0));
  counter.add(box(9.8, 0.12, 1.5, 0xe9dcc7, 0, 1.16, 0));
  const machine = fitModel(coffeeCart, 1.65, 2.45);
  machine.position.set(-2.15, 1.2, -0.02);
  counter.add(machine);
  const grinder = new THREE.Group();
  grinder.add(box(0.58, 0.58, 0.56, 0x343436, 0, 0.29, 0));
  grinder.add(cylinder(0.22, 0.18, 0.42, 0x3e3a37, 0, 0.78, 0));
  grinder.add(cylinder(0.16, 0.16, 0.05, 0x977153, 0, 1.02, 0));
  grinder.position.set(2.15, 1.2, 0);
  counter.add(grinder);
  counter.position.set(0, 0, 0);
  counter.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return counter;
}

function fitModel(gltf: GLTF, targetHeight: number, targetWidth: number): THREE.Group {
  const model = gltf.scene.clone(true);
  const group = new THREE.Group();
  group.add(model);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const scale = Math.min(targetHeight / size.y, targetWidth / Math.max(size.x, size.z));
  model.scale.setScalar(scale);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

function createActor(c: Customer, clients: GLTF[]): Actor {
  const root = new THREE.Group();
  root.userData.pickId = c.id;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.9, c.groupSize * 0.42), 1.9, 1.1), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.95;
  hit.userData.pickId = c.id;
  root.add(hit);
  const characters: THREE.Group[] = [];
  const groupOffsets = c.groupSize === 2 ? [-0.42, 0.42] : [-0.58, -0.2, 0.2, 0.58];
  for (let index = 0; index < c.groupSize; index++) {
    const seed = Number(c.id.slice(1)) + index;
    const character = fitCharacter(clients[seed % clients.length], index === 0 ? 1.66 : 1.48, seed % 4);
    character.position.x = groupOffsets[index] ?? 0;
    characters.push(character);
    root.add(character);
  }

  const bubbleMat = new THREE.SpriteMaterial({ map: canvasTexture(), transparent: true, depthTest: false });
  const bubble = new THREE.Sprite(bubbleMat);
  bubble.scale.set(1.1, 0.55, 1);
  bubble.position.y = 2.05;
  root.add(bubble);

  const track = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.1), new THREE.MeshBasicMaterial({ color: 0x333333, depthTest: false, transparent: true, opacity: 0.6 }));
  track.position.set(0, 1.75, 0);
  root.add(track);
  const patience = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.1), new THREE.MeshBasicMaterial({ color: 0x7aa27a, depthTest: false }));
  patience.position.set(0, 1.75, 0.001);
  root.add(patience);

  const selection = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.66, 32), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  selection.rotation.x = -Math.PI / 2;
  selection.position.y = 0.03;
  selection.visible = false;
  root.add(selection);

  return { root, characters, walking: false, pose: "Idle", bubble, patience, selection, bubbleKey: "" };
}

function placeActor(actor: Actor, c: Customer, state: LevelState): void {
  const queueIndex = state.customers.filter((customer) => customer.status === "queued" || customer.status === "walkingToTable").findIndex((customer) => customer.id === c.id);
  const linePosition = QUEUE_ORIGIN.clone().add(new THREE.Vector3(0, 0, Math.max(0, queueIndex) * 1.3));
  if (c.status === "spawning") {
    const entrance = new THREE.Vector3(-9.2, 0, -3.5);
    const progress = THREE.MathUtils.clamp(1 - c.phaseTimerMs / 900, 0, 1);
    actor.root.position.lerpVectors(entrance, QUEUE_ORIGIN, progress);
    actor.root.rotation.y = Math.PI / 2;
    return;
  }
  if (c.status === "queued") {
    actor.root.position.copy(linePosition);
    actor.root.rotation.y = Math.PI / 2;
    return;
  }
  if (c.tableIndex !== null) {
    const { x, z } = TABLE_POSITIONS[c.tableIndex];
    const side = c.tableIndex % 2 === 0 ? -1 : 1;
    const tablePosition = new THREE.Vector3(x + side * 0.35, 0, z);
    if (c.status === "walkingToTable") {
      const progress = THREE.MathUtils.clamp(1 - c.phaseTimerMs / 650, 0, 1);
      actor.root.position.lerpVectors(linePosition, tablePosition, progress);
    } else {
      actor.root.position.copy(tablePosition);
    }
    actor.root.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  }
}

function createBarista(characterModel: GLTF): THREE.Group {
  const root = new THREE.Group();
  const character = fitCharacter(characterModel, 1.72, 0);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.08), new THREE.MeshStandardMaterial({ color: 0x8c4d2f, roughness: 0.82 }));
  apron.position.set(0, 0.95, 0.2);
  apron.castShadow = true;
  const leftHand = makeHand(-0.43);
  const rightHand = makeHand(0.43);
  character.add(apron);
  attachHandProp(character, leftHand, "hand_l", -0.43);
  attachHandProp(character, rightHand, "hand_r", 0.43);
  root.add(character);
  root.userData.character = character;
  root.userData.hands = [leftHand, rightHand];
  return root;
}

function fitCharacter(source: GLTF, targetHeight: number, paletteIndex: number): THREE.Group {
  const model = cloneSkinnedModel(source.scene) as THREE.Group;
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = true;
    object.receiveShadow = true;
    const sourceMaterials = Array.isArray(object.material) ? object.material : [object.material];
    const materials = sourceMaterials.map((sourceMaterial) => {
      const material = sourceMaterial.clone();
      if ("color" in material && material.color) {
        const tint = [0xffffff, 0xffe6d3, 0xdce9e6, 0xf3e3bf][paletteIndex % 4];
        material.color.multiply(new THREE.Color(tint));
      }
      if ("roughness" in material) material.roughness = Math.max(0.48, material.roughness);
      return material;
    });
    object.material = Array.isArray(object.material) ? materials : materials[0];
  });
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(size.y, 0.001);
  model.scale.setScalar(scale);
  model.position.set(-((bounds.min.x + bounds.max.x) * 0.5) * scale, -bounds.min.y * scale, -((bounds.min.z + bounds.max.z) * 0.5) * scale);
  model.traverse((object) => {
    if (object instanceof THREE.Bone) object.userData.restRotation = object.rotation.clone();
  });
  const character = new THREE.Group();
  character.add(model);
  if (source.animations.length > 0) {
    const mixer = new THREE.AnimationMixer(model);
    const actions = new Map(source.animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
    character.userData.mixer = mixer;
    character.userData.actions = actions;
  }
  return character;
}

function updateCharacter(character: THREE.Group, delta: number, time: number, pose: CharacterAnimation): void {
  const mixer = character.userData.mixer as THREE.AnimationMixer | undefined;
  if (!mixer) {
    animateCharacter(character, time, pose === "Walk");
    return;
  }
  const actions = character.userData.actions as Map<string, THREE.AnimationAction>;
  const next = actions.get(pose) ?? actions.get("Idle");
  const current = character.userData.current as THREE.AnimationAction | undefined;
  if (next && next !== current) {
    next.reset().fadeIn(0.25).play();
    current?.fadeOut(0.25);
    character.userData.current = next;
  }
  mixer.update(delta);
}

function animateCharacter(character: THREE.Group, time: number, walking: boolean): void {
  const stride = walking ? Math.sin(time * 11) * 0.48 : 0;
  const idleBreath = walking ? 0 : Math.sin(time * 2.4) * 0.025;
  const pose = (name: string, rotationX: number) => {
    const bone = character.getObjectByName(name);
    if (!(bone instanceof THREE.Bone)) return;
    const rest = bone.userData.restRotation as THREE.Euler | undefined;
    bone.rotation.x = (rest?.x ?? 0) + rotationX;
  };
  pose("thigh_l", stride);
  pose("thigh_r", -stride);
  pose("calf_l", Math.max(0, -stride) * 0.75);
  pose("calf_r", Math.max(0, stride) * 0.75);
  pose("upperarm_l", -stride * 0.55);
  pose("upperarm_r", stride * 0.55);
  pose("spine_02", idleBreath);
}

function makeHand(x: number): THREE.Group {
  const group = new THREE.Group();
  const held = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0xf6f0e6, roughness: 0.35 }));
  held.position.set(0, 0.12, 0.04);
  held.castShadow = true;
  held.visible = false;
  group.add(held);
  group.userData.held = held;
  return group;
}

function attachHandProp(character: THREE.Group, prop: THREE.Group, boneName: string, fallbackX: number): void {
  const handBone = character.getObjectByName(boneName);
  if (handBone) handBone.add(prop);
  else {
    prop.position.set(fallbackX, 0.48, 0.08);
    character.add(prop);
  }
}

function createCoffeePickup(customerId: string, tableIndex: number, index: number): THREE.Group {
  const root = new THREE.Group();
  root.userData.pickId = `pickup:${customerId}`;
  root.position.set(-1.25 + (index % 4) * 0.8, 1.25, -5.15);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 16), new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.25 }));
  cup.castShadow = true;
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.16, 16), new THREE.MeshBasicMaterial({ color: 0x6b3b22 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.18;
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.045, 20), new THREE.MeshStandardMaterial({ color: 0xd9b88c, roughness: 0.35 }));
  saucer.position.y = -0.18;
  const label = createLabelSprite(`MESA ${tableIndex + 1}`, "#6b3b22", "#fff6e8");
  label.position.y = 0.57;
  label.scale.set(0.8, 0.28, 1);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.8, 0.72), new THREE.MeshBasicMaterial({ visible: false }));
  hit.userData.pickId = `pickup:${customerId}`;
  root.add(cup, coffee, saucer, label, hit);
  return root;
}

function createLabelSprite(text: string, background: string, foreground: string): THREE.Sprite {
  const texture = canvasTexture();
  drawBubble(texture, text, background, foreground);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
}

function drawBubble(
  texture: THREE.CanvasTexture,
  text: string,
  background = "rgba(255,246,232,0.95)",
  foreground = "#2a2320",
): void {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = background;
  ctx.strokeStyle = "#3a2f2b";
  ctx.lineWidth = 8;
  roundRect(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 40);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = foreground;
  const fontSize = Math.min(84, Math.max(26, (canvas.width - 30) * 1.5 / Math.max(text.length, 1)));
  ctx.font = `bold ${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4, canvas.width - 30);
  texture.needsUpdate = true;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function canvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  drawBubble(tex, "");
  return tex;
}

function checkerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#e9dcc7";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#d8c4a6";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillRect(64, 64, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function box(w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  m.position.set(x, y, z);
  return m;
}

function cylinder(rt: number, rb: number, h: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
  m.position.set(x, y, z);
  return m;
}

function chalkboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 920;
  canvas.height = 480;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2f3a34";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "#8b6b4a";
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  ctx.fillStyle = "#f4efe6";
  ctx.textAlign = "center";
  ctx.font = "bold 56px sans-serif";
  ctx.fillText("MENÚ DEL DÍA", canvas.width / 2, 110);
  ctx.font = "40px sans-serif";
  ctx.fillText("Flat white de avena (nombre impronunciable)", canvas.width / 2, 210);
  ctx.fillText("Avocado toast deconstruido", canvas.width / 2, 280);
  ctx.fillText("Agua con vibras · sin precio", canvas.width / 2, 350);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function glowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.35, "rgba(255,255,255,0.25)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function sphere(r: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  m.position.set(x, y, z);
  return m;
}
