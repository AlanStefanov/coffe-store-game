import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinnedModel } from "three/examples/jsm/utils/SkeletonUtils.js";

const BASE = import.meta.env.BASE_URL;
const CHARACTER_DIR = `${BASE}assets/models/quaternius-characters`;

export const CLIENT_MODELS = ["Casual_Hoodie", "Suit", "Casual_2", "Punk", "Beach", "Farmer", "Adventurer", "King"] as const;
export const BARISTA_MODEL = "Worker";

export type CharacterAnimation = "Idle" | "Walk" | "Run" | "Interact" | "Wave" | "Death";

export interface CharacterTemplates {
  clients: GLTF[];
  barista: GLTF;
}

export interface CharacterInstance {
  root: THREE.Group;
  play(animation: CharacterAnimation, fadeSeconds?: number): void;
  update(deltaSeconds: number): void;
}

export async function loadCharacterTemplates(loader = new GLTFLoader()): Promise<CharacterTemplates> {
  const [clients, barista] = await Promise.all([
    Promise.all(CLIENT_MODELS.map((name) => loader.loadAsync(`${CHARACTER_DIR}/${name}.gltf`))),
    loader.loadAsync(`${CHARACTER_DIR}/${BARISTA_MODEL}.gltf`),
  ]);
  return { clients, barista };
}

export function createCharacter(template: GLTF, initial: CharacterAnimation = "Idle"): CharacterInstance {
  const root = new THREE.Group();
  const model = cloneSkinnedModel(template.scene);
  root.add(model);
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });

  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<CharacterAnimation, THREE.AnimationAction>();
  for (const clip of template.animations) {
    const name = clip.name as CharacterAnimation;
    actions.set(name, mixer.clipAction(clip));
  }

  let current: CharacterAnimation | null = null;
  const play = (animation: CharacterAnimation, fadeSeconds = 0.25) => {
    if (animation === current) return;
    const next = actions.get(animation);
    if (!next) return;
    const previous = current ? actions.get(current) : undefined;
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fadeSeconds).play();
    previous?.fadeOut(fadeSeconds);
    current = animation;
  };

  play(initial, 0);
  return {
    root,
    play,
    update(deltaSeconds: number) {
      mixer.update(deltaSeconds);
    },
  };
}

export function animationForStatus(status: string): CharacterAnimation {
  if (status === "ready") return "Wave";
  if (status === "walkingToTable" || status === "spawning" || status === "exiting") return "Walk";
  return "Idle";
}
