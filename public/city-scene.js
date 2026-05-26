import * as THREE from "three";
import { OrbitControls } from "/vendor/controls/OrbitControls.js";

const canvas = document.querySelector("#city-canvas");
const statusText = document.querySelector("#scene-status-text");
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x141b23, 0.018);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.setClearColor(0x151b24, 1);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 240);
const initialCameraPose = getCameraPose();
camera.position.copy(initialCameraPose.position);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 18;
controls.maxDistance = 64;
controls.minPolarAngle = Math.PI * 0.22;
controls.maxPolarAngle = Math.PI * 0.47;
controls.target.copy(initialCameraPose.target);

const city = new THREE.Group();
city.name = "London miniature city";
city.scale.setScalar(1.08);
scene.add(city);

const palette = {
  stone: new THREE.Color("#d7c4a6"),
  limestone: new THREE.Color("#ead9b9"),
  bronze: new THREE.Color("#88674a"),
  blue: new THREE.Color("#6ab3c7"),
  glass: new THREE.Color("#85d4df"),
  roof: new THREE.Color("#253548"),
  dark: new THREE.Color("#1a2632"),
  water: new THREE.Color("#2e7c87"),
  path: new THREE.Color("#b59a79")
};

const materials = {
  ground: new THREE.MeshStandardMaterial({ color: "#324047", roughness: 0.95, metalness: 0.02 }),
  road: new THREE.MeshStandardMaterial({ color: "#26313a", roughness: 0.9 }),
  water: new THREE.MeshPhysicalMaterial({
    color: palette.water,
    roughness: 0.35,
    metalness: 0.05,
    transmission: 0,
    transparent: true,
    opacity: 0.76
  }),
  stone: new THREE.MeshStandardMaterial({ color: palette.stone, roughness: 0.78 }),
  limestone: new THREE.MeshStandardMaterial({ color: palette.limestone, roughness: 0.82 }),
  bronze: new THREE.MeshStandardMaterial({ color: palette.bronze, roughness: 0.68 }),
  roof: new THREE.MeshStandardMaterial({ color: palette.roof, roughness: 0.64 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: palette.glass,
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.78
  }),
  dark: new THREE.MeshStandardMaterial({ color: palette.dark, roughness: 0.72 }),
  path: new THREE.MeshStandardMaterial({ color: palette.path, roughness: 0.86 }),
  gold: new THREE.MeshStandardMaterial({ color: "#d8ad57", roughness: 0.42, metalness: 0.25 }),
  red: new THREE.MeshStandardMaterial({ color: "#a74335", roughness: 0.7 })
};

const softShadow = (mesh) => {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};

buildLights();
buildBase();
buildCityBlocks();
buildLandmarks();
buildLabels();

let autoRotate = true;
let resumeTimer = 0;
let lastTime = 0;

controls.addEventListener("start", () => {
  autoRotate = false;
  statusText.textContent = "自由浏览中";
  window.clearTimeout(resumeTimer);
});

controls.addEventListener("end", () => {
  window.clearTimeout(resumeTimer);
  resumeTimer = window.setTimeout(() => {
    autoRotate = true;
    statusText.textContent = "自动旋转中";
  }, 1800);
});

window.addEventListener("resize", onResize);
animate(0);

function buildLights() {
  scene.add(new THREE.HemisphereLight(0xbddce2, 0x281b17, 2.2));

  const key = new THREE.DirectionalLight(0xffdfb0, 3.6);
  key.position.set(-20, 28, 18);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 80;
  key.shadow.camera.left = -32;
  key.shadow.camera.right = 32;
  key.shadow.camera.top = 32;
  key.shadow.camera.bottom = -32;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x77d7ff, 2.2);
  rim.position.set(24, 14, -22);
  scene.add(rim);

  const glow = new THREE.PointLight(0xff7a4a, 2.8, 42, 1.8);
  glow.position.set(-10, 7, 9);
  scene.add(glow);
}

function buildBase() {
  const ground = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(23, 24.5, 1.2, 8), materials.ground));
  ground.position.y = -0.7;
  ground.rotation.y = Math.PI / 8;
  city.add(ground);

  const river = softShadow(new THREE.Mesh(new THREE.BoxGeometry(45, 0.08, 5.2), materials.water));
  river.position.set(0, 0.02, 4.6);
  river.rotation.y = -0.19;
  city.add(river);

  for (let index = 0; index < 6; index += 1) {
    const road = softShadow(new THREE.Mesh(new THREE.BoxGeometry(35, 0.06, 0.42), materials.road));
    road.position.set(0, 0.08, -13 + index * 4.2);
    road.rotation.y = index % 2 ? 0.14 : -0.1;
    city.add(road);
  }

  for (let index = 0; index < 5; index += 1) {
    const path = softShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 28), materials.path));
    path.position.set(-16 + index * 8, 0.1, -3);
    path.rotation.y = index % 2 ? -0.08 : 0.12;
    city.add(path);
  }
}

function buildCityBlocks() {
  const positions = [
    [-17, -9, 2.1, 2.8, 1.8],
    [-12, -11, 2.7, 3.4, 2.2],
    [-7, -10, 1.8, 2.5, 2],
    [4, -11, 3.1, 3.8, 2.4],
    [9, -9, 2.2, 2.9, 1.9],
    [15, -8, 2.8, 3.2, 2.1],
    [-15, 0, 2.2, 2.3, 2],
    [-7, -1, 3.4, 2.2, 2.2],
    [6, -1, 2.4, 2.8, 2.1],
    [13, 1, 3.7, 2.6, 2.4],
    [-17, 10, 2.5, 3.1, 2.2],
    [-10, 11, 3.2, 2.6, 2.1],
    [8, 10, 2.3, 3.1, 2.1],
    [15, 9, 2.9, 2.5, 2]
  ];

  positions.forEach(([x, z, height, width, depth], index) => {
    const block = buildingBlock(width, height, depth, index % 3 === 0 ? materials.limestone : materials.stone);
    block.position.set(x, height / 2, z);
    block.rotation.y = (index % 4) * 0.08 - 0.12;
    city.add(block);
  });
}

function buildLandmarks() {
  city.add(bigBen(-8.8, 1.2));
  city.add(towerBridge(6.6, 6.6));
  city.add(londonEye(-15.8, 4.2));
  city.add(theShard(13.8, -7.2));
  city.add(stPauls(2.6, -7.9));
  city.add(westminsterAbbey(-12.2, -2.4));
}

function bigBen(x, z) {
  const group = landmarkGroup("Big Ben");
  const tower = softShadow(new THREE.Mesh(new THREE.BoxGeometry(2.1, 11.5, 2.1), materials.limestone));
  tower.position.y = 5.75;
  group.add(tower);

  for (const [dx, dz] of [
    [0, 1.12],
    [0, -1.12],
    [1.12, 0],
    [-1.12, 0]
  ]) {
    const clock = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 48), materials.gold));
    clock.position.set(dx, 8.25, dz);
    clock.rotation.x = dz ? Math.PI / 2 : 0;
    clock.rotation.z = dx ? Math.PI / 2 : 0;
    group.add(clock);
  }

  const belfry = softShadow(new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.1, 2.5), materials.dark));
  belfry.position.y = 11.1;
  group.add(belfry);

  const roof = softShadow(new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.4, 4), materials.roof));
  roof.position.y = 13.35;
  roof.rotation.y = Math.PI / 4;
  group.add(roof);

  const spire = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.6, 12), materials.gold));
  spire.position.y = 15.5;
  group.add(spire);

  group.position.set(x, 0, z);
  return group;
}

function towerBridge(x, z) {
  const group = landmarkGroup("Tower Bridge");

  for (const dx of [-2.8, 2.8]) {
    const tower = buildingBlock(1.7, 7.2, 1.7, materials.limestone);
    tower.position.set(dx, 3.6, 0);
    group.add(tower);

    const roof = softShadow(new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.2, 4), materials.roof));
    roof.position.set(dx, 8.3, 0);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
  }

  const upper = softShadow(new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.36, 0.48), materials.roof));
  upper.position.y = 5.9;
  group.add(upper);

  const lower = softShadow(new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.28, 0.52), materials.bronze));
  lower.position.y = 2.2;
  group.add(lower);

  for (const dx of [-1.7, 0, 1.7]) {
    const cable = softShadow(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.035, 8, 40, Math.PI), materials.gold));
    cable.position.set(dx, 4.3, 0.02);
    cable.rotation.z = Math.PI;
    group.add(cable);
  }

  group.position.set(x, 0, z);
  group.rotation.y = -0.12;
  return group;
}

function londonEye(x, z) {
  const group = landmarkGroup("London Eye");
  const wheel = softShadow(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.08, 12, 96), materials.glass));
  wheel.position.y = 4.3;
  wheel.rotation.y = Math.PI / 2;
  group.add(wheel);

  for (let index = 0; index < 16; index += 1) {
    const angle = (index / 16) * Math.PI * 2;
    const spoke = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.2, 8), materials.glass));
    spoke.position.y = 4.3;
    spoke.rotation.z = angle;
    spoke.rotation.y = Math.PI / 2;
    group.add(spoke);

    const pod = softShadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.26), materials.limestone));
    pod.position.set(0, 4.3 + Math.sin(angle) * 3.2, Math.cos(angle) * 3.2);
    group.add(pod);
  }

  const legA = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 10), materials.limestone));
  legA.position.set(0, 2.4, -1.2);
  legA.rotation.x = -0.3;
  group.add(legA);

  const legB = legA.clone();
  legB.position.z = 1.2;
  legB.rotation.x = 0.3;
  group.add(legB);

  group.position.set(x, 0, z);
  group.rotation.y = -0.32;
  return group;
}

function theShard(x, z) {
  const group = landmarkGroup("The Shard");
  const shard = softShadow(new THREE.Mesh(new THREE.ConeGeometry(2.2, 14.5, 4), materials.glass));
  shard.position.y = 7.25;
  shard.rotation.y = Math.PI / 4;
  group.add(shard);

  const core = softShadow(new THREE.Mesh(new THREE.ConeGeometry(1.1, 13.1, 4), materials.dark));
  core.position.y = 6.65;
  core.rotation.y = Math.PI / 4;
  core.scale.set(0.6, 1, 0.6);
  group.add(core);

  group.position.set(x, 0, z);
  return group;
}

function stPauls(x, z) {
  const group = landmarkGroup("St Paul's Cathedral");
  const base = buildingBlock(4.8, 2.4, 3.2, materials.limestone);
  base.position.y = 1.2;
  group.add(base);

  const drum = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 1.6, 36), materials.limestone));
  drum.position.y = 3.2;
  group.add(drum);

  const dome = softShadow(new THREE.Mesh(new THREE.SphereGeometry(1.65, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), materials.bronze));
  dome.position.y = 4;
  group.add(dome);

  const lantern = softShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.2, 18), materials.limestone));
  lantern.position.y = 5.45;
  group.add(lantern);

  const cross = softShadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.12), materials.gold));
  cross.position.y = 6.42;
  group.add(cross);

  group.position.set(x, 0, z);
  return group;
}

function westminsterAbbey(x, z) {
  const group = landmarkGroup("Westminster Abbey");
  const nave = buildingBlock(5.2, 2.8, 2.4, materials.stone);
  nave.position.y = 1.4;
  group.add(nave);

  for (const dx of [-2.1, 2.1]) {
    const tower = buildingBlock(1.2, 5.2, 1.25, materials.limestone);
    tower.position.set(dx, 2.6, -0.35);
    group.add(tower);

    const cap = softShadow(new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.2, 4), materials.roof));
    cap.position.set(dx, 5.8, -0.35);
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
  }

  for (let i = -2; i <= 2; i += 1) {
    const buttress = softShadow(new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 0.4), materials.limestone));
    buttress.position.set(i, 2.1, 1.35);
    group.add(buttress);
  }

  group.position.set(x, 0, z);
  group.rotation.y = 0.15;
  return group;
}

function buildingBlock(width, height, depth, material) {
  const group = new THREE.Group();
  const body = softShadow(new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material));
  group.add(body);

  const roof = softShadow(new THREE.Mesh(new THREE.BoxGeometry(width * 1.08, 0.24, depth * 1.08), materials.roof));
  roof.position.y = height / 2 + 0.12;
  group.add(roof);

  const windowMaterial = new THREE.MeshStandardMaterial({
    color: "#f7d58b",
    emissive: "#d08a3e",
    emissiveIntensity: 0.22,
    roughness: 0.45
  });

  const rows = Math.max(1, Math.floor(height / 1.2));
  const cols = Math.max(2, Math.floor(width / 0.65));
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if ((row + col) % 3 === 0) continue;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.04), windowMaterial);
      win.position.set(-width / 2 + 0.45 + col * 0.55, -height / 2 + 0.62 + row * 0.82, depth / 2 + 0.025);
      group.add(win);
    }
  }

  return group;
}

function buildLabels() {
  const labelData = [
    ["Big Ben", -8.8, 16.4, 1.2],
    ["Tower Bridge", 6.6, 10, 6.6],
    ["London Eye", -15.8, 8.4, 4.2],
    ["The Shard", 13.8, 15.5, -7.2],
    ["St Paul's", 2.6, 7.3, -7.9]
  ];

  labelData.forEach(([text, x, y, z]) => {
    const sprite = makeTextSprite(text);
    sprite.position.set(x, y, z);
    city.add(sprite);
  });
}

function makeTextSprite(text) {
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512;
  labelCanvas.height = 128;
  const context = labelCanvas.getContext("2d");
  context.clearRect(0, 0, labelCanvas.width, labelCanvas.height);
  context.fillStyle = "rgba(13, 19, 27, 0.58)";
  roundRect(context, 42, 34, 428, 58, 22);
  context.fill();
  context.strokeStyle = "rgba(255, 248, 234, 0.32)";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#fff8ea";
  context.font = "700 34px Inter, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 256, 63);

  const texture = new THREE.CanvasTexture(labelCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(4.6, 1.15, 1);
  return sprite;
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function landmarkGroup(name) {
  const group = new THREE.Group();
  group.name = name;
  return group;
}

function animate(time) {
  const delta = Math.min((time - lastTime) / 1000 || 0, 0.032);
  lastTime = time;

  if (autoRotate) {
    city.rotation.y += delta * 0.09;
  }

  const river = city.children.find((child) => child.material === materials.water);
  if (river) {
    river.material.opacity = 0.7 + Math.sin(time * 0.0012) * 0.06;
  }

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  setCameraForViewport();
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function setCameraForViewport() {
  const pose = getCameraPose();
  camera.position.copy(pose.position);
  controls.target.copy(pose.target);
}

function getCameraPose() {
  const isMobile = window.innerWidth < 720;
  if (isMobile) {
    return {
      position: new THREE.Vector3(31, 24, 38),
      target: new THREE.Vector3(1.5, 3.4, 0.8)
    };
  }

  return {
    position: new THREE.Vector3(29, 21, 33),
    target: new THREE.Vector3(1.2, 3.1, 0.5)
  };
}
