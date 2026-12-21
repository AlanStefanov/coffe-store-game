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

/** Altura objetivo de la cadera sentada, en metros del mundo. */
const SEATED_HIP_HEIGHT = 0.46;
const SEATED_THIGH_ANGLE = -Math.PI * 0.42;
const SEATED_SHIN_ANGLE = -Math.PI / 2;

// GLTFLoader sanitiza los puntos de los nombres (UpperLeg.L -> UpperLegL), por eso se incluyen ambas variantes.
const BONE_ALIASES = {
  hips: ["Hips", "hips", "mixamorig:Hips", "mixamorigHips"],
  upperLeft: ["UpperLeg.L", "UpperLegL", "thigh_l", "mixamorig:LeftUpLeg", "mixamorigLeftUpLeg"],
  upperRight: ["UpperLeg.R", "UpperLegR", "thigh_r", "mixamorig:RightUpLeg", "mixamorigRightUpLeg"],
  lowerLeft: ["LowerLeg.L", "LowerLegL", "calf_l", "mixamorig:LeftLeg", "mixamorigLeftLeg"],
  lowerRight: ["LowerLeg.R", "LowerLegR", "calf_r", "mixamorig:RightLeg", "mixamorigRightLeg"],
} as const;

interface SeatedPose {
  anchor: THREE.Bone;
  legs: Array<{ bone: THREE.Bone; angle: number }>;
  hipDrop: number;
}

function findBone(root: THREE.Object3D, names: readonly string[]): THREE.Bone | undefined {
  for (const name of names) {
    const found = root.getObjectByName(name);
    if (found instanceof THREE.Bone) return found;
  }
  return undefined;
}

function modelScale(character: THREE.Group): number {
  const model = character.children[0];
  return model ? Math.max(0.001, Math.abs(model.scale.x)) : 1;
}

function restRotation(bone: THREE.Bone): THREE.Euler {
  return (bone.userData.restRotation as THREE.Euler | undefined) ?? bone.rotation.clone();
}

function restPosition(bone: THREE.Bone): THREE.Vector3 {
  return (bone.userData.restPosition as THREE.Vector3 | undefined) ?? bone.position.clone();
}

function buildSeatedPose(character: THREE.Group): SeatedPose | null {
  const hips = findBone(character, BONE_ALIASES.hips);
  const upperLeft = findBone(character, BONE_ALIASES.upperLeft);
  const upperRight = findBone(character, BONE_ALIASES.upperRight);
  const lowerLeft = findBone(character, BONE_ALIASES.lowerLeft);
  const lowerRight = findBone(character, BONE_ALIASES.lowerRight);
  if (!hips || !upperLeft || !upperRight || !lowerLeft || !lowerRight) return null;

  // En el rig Quaternius las piernas cuelgan de `Body`, no de `Hips`: hay que bajar
  // el ancestro común para que torso y muslos bajen juntos y los pies queden en el piso.
  const sharedParent = upperLeft.parent;
  const anchor = sharedParent instanceof THREE.Bone && hips.parent === sharedParent ? sharedParent : hips;
  const scale = modelScale(character);
  character.updateWorldMatrix(true, true);
  const unposedHips = hips.parent
    ? hips.parent.localToWorld(restPosition(hips).clone())
    : hips.getWorldPosition(new THREE.Vector3());
  const hipDrop = Math.max(0, (unposedHips.y - SEATED_HIP_HEIGHT) / scale);
  return {
    anchor,
    hipDrop,
    legs: [
      { bone: upperLeft, angle: SEATED_THIGH_ANGLE },
      { bone: upperRight, angle: SEATED_THIGH_ANGLE },
      { bone: lowerLeft, angle: SEATED_SHIN_ANGLE },
      { bone: lowerRight, angle: SEATED_SHIN_ANGLE },
    ],
  };
}

/** Pose de sentado por huesos. Se llama DESPUÉS de `mixer.update` para ganarle a la animación. */
export function applySeatedPose(character: THREE.Group): void {
  let pose = character.userData.seatedPose as SeatedPose | null | undefined;
  if (pose === undefined) {
    pose = buildSeatedPose(character);
    character.userData.seatedPose = pose;
  }
  if (!pose) return;

  pose.anchor.position.copy(restPosition(pose.anchor));
  pose.anchor.position.y -= pose.hipDrop;
  for (const { bone, angle } of pose.legs) {
    const rest = restRotation(bone);
    bone.rotation.set(rest.x + angle, rest.y, rest.z);
  }
  character.userData.seatedApplied = true;
}

/** Restaura la pose sentada sin pelear con el mixer (se usa una sola vez al levantarse). */
export function clearSeatedPose(character: THREE.Group): void {
  if (!character.userData.seatedApplied) return;
  const pose = character.userData.seatedPose as SeatedPose | null | undefined;
  if (pose) {
    pose.anchor.position.copy(restPosition(pose.anchor));
    for (const { bone } of pose.legs) bone.rotation.copy(restRotation(bone));
  }
  character.userData.seatedApplied = false;
}
