// 從 importmap 對應的本地 ./lib/three.module.js 匯入 Three.js 核心模組
import * as THREE from 'three';

// ==========================================
// 1. 場景、相機與渲染器初始化
// ==========================================

// 取得放置 3D 畫布的 DOM 容器
const container = document.getElementById('scene-container');

// 建立 Three.js 場景並設定萬聖節夜幕底色與遠處霧氣
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x161026);
scene.fog = new THREE.FogExp2(0x161026, 0.012);

// 建立透視相機（視野 60 度、長寬比依視窗、近裁剪面 0.1、遠裁剪面 200）
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  200
);

// 建立 WebGL 渲染器並開啟抗鋸齒與陰影支援
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// 加入環境光讓陰影處不會全黑
const ambientLight = new THREE.AmbientLight(0x8c7ae6, 0.85);
scene.add(ambientLight);

// 加入方向光模擬月光／主光源並投射陰影
const dirLight = new THREE.DirectionalLight(0xfff1d0, 1.35);
dirLight.position.set(16, 28, 14);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 80;
const d = 24;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// 加入電玩店門口的霓虹點光源，營造電玩店氛圍
const arcadeLight = new THREE.PointLight(0xff2d95, 2.4, 12);
arcadeLight.position.set(-10, 3.5, -6);
scene.add(arcadeLight);

// ==========================================
// 2. 40×40 草地與十字道路
// ==========================================

// 小鎮邊界半徑（40×40 的範圍即 x 在 [-20, 20]、z 在 [-20, 20]）
const TOWN_HALF_SIZE = 20;

// 建立 40×40 草地面板
const groundGeo = new THREE.PlaneGeometry(40, 40);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x24472c,
  roughness: 0.9,
  metalness: 0.05,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 建立十字道路材質（深灰柏油路）
const roadMat = new THREE.MeshStandardMaterial({
  color: 0x2b2d42,
  roughness: 0.85,
});

// 東西向道路（寬度 5，長度 40）
const roadEW = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 5), roadMat);
roadEW.position.set(0, 0.03, 0);
roadEW.receiveShadow = true;
scene.add(roadEW);

// 南北向道路（寬度 5，長度 40）
const roadNS = new THREE.Mesh(new THREE.BoxGeometry(5, 0.06, 40), roadMat);
roadNS.position.set(0, 0.03, 0);
roadNS.receiveShadow = true;
scene.add(roadNS);

// 建立十字道路中央與路面的虛線標記
const lineMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
for (let pos = -16; pos <= 16; pos += 4) {
  if (Math.abs(pos) <= 2) continue; // 避開十字路口中心
  const dashEW = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.22), lineMat);
  dashEW.position.set(pos, 0.04, 0);
  scene.add(dashEW);

  const dashNS = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 1.6), lineMat);
  dashNS.position.set(0, 0.04, pos);
  scene.add(dashNS);
}

// ==========================================
// 3. 房子（含深紫色電玩店招牌、鬼屋與 4 棟不同顏色房子）與 8 棵樹
// ==========================================

// 存放每棟房子的碰撞箱資訊（x, z, halfW, halfD）避免主角穿牆
const houseColliders = [];

// 建立四角錐屋頂的共用小工具函式（使用 ConeGeometry 4 邊形並旋轉 45 度對齊方塊）
function createPyramidRoof(width, depth, height, color) {
  const radius = Math.hypot(width, depth) * 0.5;
  const roofGeo = new THREE.ConeGeometry(radius, height, 4);
  const roofMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.75,
  });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(width / Math.SQRT2 / radius, 1, depth / Math.SQRT2 / radius);
  roof.castShadow = true;
  return roof;
}

// 用 CanvasTexture 製作電玩店屋頂招牌（「GAME 電玩店」霓虹粉紅字）
function createArcadeSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // 招牌底色設為深紫黑並加上發光邊框
  ctx.fillStyle = '#19082b';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#ff2d95';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  // 設定霓虹粉紅字體與發光陰影
  ctx.font = 'bold 54px "Microsoft JhengHei", "PingFang TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff2d95';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff5ec4';
  ctx.fillText('GAME 電玩店', canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

// --- 第 1 棟：深紫色大房子「電玩店」（含可轉動的門與屋頂招牌） ---
const arcadeGroup = new THREE.Group();
arcadeGroup.position.set(-10, 0, -9);

const arcadeW = 7.6;
const arcadeD = 6.2;
const arcadeH = 4.2;

// 電玩店深紫色主體方塊
const arcadeBody = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeW, arcadeH, arcadeD),
  new THREE.MeshStandardMaterial({ color: 0x3b0d6e, roughness: 0.65 })
);
arcadeBody.position.y = arcadeH / 2;
arcadeBody.castShadow = true;
arcadeBody.receiveShadow = true;
arcadeGroup.add(arcadeBody);

// 電玩店四角錐屋頂
const arcadeRoof = createPyramidRoof(arcadeW + 0.6, arcadeD + 0.6, 2.4, 0x240046);
arcadeRoof.position.y = arcadeH + 1.2;
arcadeGroup.add(arcadeRoof);

// 電玩店屋頂招牌（面向 +Z 前方道路）
const signMesh = new THREE.Mesh(
  new THREE.BoxGeometry(5.6, 1.5, 0.35),
  new THREE.MeshBasicMaterial({ map: createArcadeSignTexture() })
);
signMesh.position.set(0, arcadeH + 2.55, arcadeD / 2 - 0.3);
arcadeGroup.add(signMesh);

// 建立門的樞紐群組（放在門框左邊緣，讓門繞著門邊轉開）
const doorWidth = 1.5;
const doorHeight = 2.4;
const doorPivot = new THREE.Group();
// 門位於建築前方 (+Z) 中央偏左一點作為轉軸
doorPivot.position.set(-doorWidth / 2, 0, arcadeD / 2 + 0.06);

const doorMesh = new THREE.Mesh(
  new THREE.BoxGeometry(doorWidth, doorHeight, 0.18),
  new THREE.MeshStandardMaterial({ color: 0xff2d95, roughness: 0.4, metalness: 0.2 })
);
// 將門板往 +X 推一半寬度，使群組原點剛好落在門邊轉軸上
doorMesh.position.set(doorWidth / 2, doorHeight / 2, 0);
doorMesh.castShadow = true;
doorPivot.add(doorMesh);
arcadeGroup.add(doorPivot);

scene.add(arcadeGroup);

// 記錄電玩店門口的 svět 座標（方便判斷 2 公尺內與進出動畫）
const arcadeDoorWorldPos = new THREE.Vector3(-10, 0, -9 + arcadeD / 2 + 0.9);
const arcadeInsideWorldPos = new THREE.Vector3(-10, 0, -9 + arcadeD / 2 - 0.6);

// 加入電玩店碰撞箱
houseColliders.push({
  x: -10,
  z: -9,
  halfW: arcadeW / 2 + 0.35,
  halfD: arcadeD / 2 + 0.35,
});

// --- 第 2 棟：橘紅色房子「鬼屋」（可互動進入迷宮＋英文問答） ---
const hauntedGroup = new THREE.Group();
hauntedGroup.position.set(10, 0, -9);

const hauntedW = 6.2;
const hauntedD = 5.6;
const hauntedH = 3.6;

const hauntedBody = new THREE.Mesh(
  new THREE.BoxGeometry(hauntedW, hauntedH, hauntedD),
  new THREE.MeshStandardMaterial({ color: 0xd9480f, roughness: 0.8 })
);
hauntedBody.position.y = hauntedH / 2;
hauntedBody.castShadow = true;
hauntedBody.receiveShadow = true;
hauntedGroup.add(hauntedBody);

const hauntedRoof = createPyramidRoof(hauntedW + 0.5, hauntedD + 0.5, 2.2, 0x343a40);
hauntedRoof.position.y = hauntedH + 1.1;
hauntedGroup.add(hauntedRoof);

// 鬼屋門框裝飾
const hauntedDoor = new THREE.Mesh(
  new THREE.BoxGeometry(1.3, 2.1, 0.2),
  new THREE.MeshStandardMaterial({ color: 0x212529 })
);
hauntedDoor.position.set(0, 1.05, hauntedD / 2 + 0.08);
hauntedGroup.add(hauntedDoor);

scene.add(hauntedGroup);
const hauntedDoorWorldPos = new THREE.Vector3(10, 0, -9 + hauntedD / 2 + 1.0);
houseColliders.push({
  x: 10,
  z: -9,
  halfW: hauntedW / 2 + 0.35,
  halfD: hauntedD / 2 + 0.35,
});

// --- 第 3 棟：青綠色房子 ---
const house3 = new THREE.Group();
house3.position.set(-10.5, 0, 9.5);
const h3Body = new THREE.Mesh(
  new THREE.BoxGeometry(5.4, 3.2, 5.0),
  new THREE.MeshStandardMaterial({ color: 0x12b886, roughness: 0.75 })
);
h3Body.position.y = 1.6;
h3Body.castShadow = true;
h3Body.receiveShadow = true;
house3.add(h3Body);
const h3Roof = createPyramidRoof(6.0, 5.6, 2.0, 0x087f5b);
h3Roof.position.y = 4.2;
house3.add(h3Roof);
scene.add(house3);
houseColliders.push({ x: -10.5, z: 9.5, halfW: 3.05, halfD: 2.85 });

// --- 第 4 棟：琥珀黃色房子 ---
const house4 = new THREE.Group();
house4.position.set(10.5, 0, 9.5);
const h4Body = new THREE.Mesh(
  new THREE.BoxGeometry(5.6, 3.4, 5.2),
  new THREE.MeshStandardMaterial({ color: 0xf59f00, roughness: 0.75 })
);
h4Body.position.y = 1.7;
h4Body.castShadow = true;
h4Body.receiveShadow = true;
house4.add(h4Body);
const h4Roof = createPyramidRoof(6.2, 5.8, 2.1, 0xb2f2bb);
h4Roof.position.y = 4.45;
house4.add(h4Roof);
scene.add(house4);
houseColliders.push({ x: 10.5, z: 9.5, halfW: 3.15, halfD: 2.95 });

// --- 8 棵樹（圓柱樹幹 + 圓錐樹冠） ---
const treePositions = [
  [-4.5, -14],
  [4.5, -14],
  [-16.5, -2.5],
  [16.5, -2.5],
  [-16.5, 4.5],
  [16.5, 4.5],
  [-4.5, 14.5],
  [4.5, 14.5],
];

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2b8a3e, roughness: 0.8 });

treePositions.forEach(([tx, tz]) => {
  const tree = new THREE.Group();
  tree.position.set(tx, 0, tz);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.4, 8), trunkMat);
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  tree.add(trunk);

  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.0, 8), foliageMat);
  crown.position.y = 2.8;
  crown.castShadow = true;
  tree.add(crown);

  scene.add(tree);
});

// --- 萬聖節裝飾（發光南瓜燈與萬聖節燈柱） ---
const pumpkinMat = new THREE.MeshStandardMaterial({
  color: 0xff6b00,
  emissive: 0x551800,
  roughness: 0.5,
});
const stemMat = new THREE.MeshStandardMaterial({ color: 0x2b8a3e });
const pumpkinCoords = [
  [-6.2, -5.2],
  [6.2, -5.2],
  [-3.8, -3.8],
  [3.8, 3.8],
  [-7.5, 6.2],
  [7.5, 6.2],
];

const pumpkins = [];
pumpkinCoords.forEach(([px, pz], idx) => {
  const pGroup = new THREE.Group();
  pGroup.position.set(px, 0, pz);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), pumpkinMat);
  body.scale.set(1.15, 0.9, 1.15);
  body.position.y = 0.4;
  body.castShadow = true;
  pGroup.add(body);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.25, 6), stemMat);
  stem.position.y = 0.85;
  pGroup.add(stem);

  scene.add(pGroup);
  pumpkins.push({ group: pGroup, phase: idx * 0.9 });
});

// ==========================================
// 4. 主角建立（方塊身體、球形頭、圓柱手腳、紅色帽子）
// ==========================================

const playerGroup = new THREE.Group();
// 主角初始站在十字道路偏南側，面向北方 (-Z) 電玩店方向
playerGroup.position.set(0, 0, 5.5);
scene.add(playerGroup);

// 身體方塊
const torsoMesh = new THREE.Mesh(
  new THREE.BoxGeometry(0.75, 0.95, 0.45),
  new THREE.MeshStandardMaterial({ color: 0x339af0, roughness: 0.6 })
);
torsoMesh.position.y = 1.25;
torsoMesh.castShadow = true;
playerGroup.add(torsoMesh);

// 球形頭部
const headMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.38, 16, 16),
  new THREE.MeshStandardMaterial({ color: 0xffe0bd, roughness: 0.6 })
);
headMesh.position.y = 2.12;
headMesh.castShadow = true;
playerGroup.add(headMesh);

// 紅色帽子（帽簷圓柱 + 帽頂半球/圓錐）
const hatMat = new THREE.MeshStandardMaterial({ color: 0xe03131, roughness: 0.5 });
const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 16), hatMat);
hatBrim.position.y = 2.42;
hatBrim.castShadow = true;
playerGroup.add(hatBrim);

const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
hatTop.position.y = 2.42;
hatTop.castShadow = true;
playerGroup.add(hatTop);

// 圓柱手臂（將 pivot 設在肩膀處，方便前後擺動與通關舉手）
const armGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.72, 10);
const armMat = new THREE.MeshStandardMaterial({ color: 0x74c0fc, roughness: 0.6 });

const leftArmPivot = new THREE.Group();
leftArmPivot.position.set(-0.52, 1.65, 0);
const leftArmMesh = new THREE.Mesh(armGeo, armMat);
leftArmMesh.position.y = -0.32;
leftArmMesh.castShadow = true;
leftArmPivot.add(leftArmMesh);
playerGroup.add(leftArmPivot);

const rightArmPivot = new THREE.Group();
rightArmPivot.position.set(0.52, 1.65, 0);
const rightArmMesh = new THREE.Mesh(armGeo, armMat);
rightArmMesh.position.y = -0.32;
rightArmMesh.castShadow = true;
rightArmPivot.add(rightArmMesh);
playerGroup.add(rightArmPivot);

// 圓柱腿部（將 pivot 設在髖關節處，方便走路前後擺動）
const legGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.76, 10);
const legMat = new THREE.MeshStandardMaterial({ color: 0x1c7ed6, roughness: 0.7 });

const leftLegPivot = new THREE.Group();
leftLegPivot.position.set(-0.2, 0.78, 0);
const leftLegMesh = new THREE.Mesh(legGeo, legMat);
leftLegMesh.position.y = -0.38;
leftLegMesh.castShadow = true;
leftLegPivot.add(leftLegMesh);
playerGroup.add(leftLegPivot);

const rightLegPivot = new THREE.Group();
rightLegPivot.position.set(0.2, 0.78, 0);
const rightLegMesh = new THREE.Mesh(legGeo, legMat);
rightLegMesh.position.y = -0.38;
rightLegMesh.castShadow = true;
rightLegPivot.add(rightLegMesh);
playerGroup.add(rightLegPivot);

// ==========================================
// 5. 輸入控制（鍵盤方向鍵 / WASD / E 鍵 + 手機按鈕）
// ==========================================

// 記錄目前按下的按鍵狀態
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
};

// 遊戲狀態旗標：避免開門進店、過關慶祝或鬼屋視窗開啟時重複觸發
let isTransitioning = false;
let isPlayingArcade = false;
let isInHauntedHouse = false;
let celebrateTimer = 0; // 通關後跳躍與舉手慶祝計時器（秒）
let doorOpenProgress = 0; // 0 表示關門，1 表示完全轉開
let doorTargetOpen = 0;

// 監聽鍵盤按下事件
window.addEventListener('keydown', (e) => {
  if (isPlayingArcade || isInHauntedHouse) return;

  switch (e.key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      keys.up = true;
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      keys.down = true;
      break;
    case 'ArrowLeft':
    case 'a':
    case 'A':
      keys.left = true;
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      keys.right = true;
      break;
    case 'e':
    case 'E':
      handleInteractAction();
      break;
    default:
      break;
  }
});

// 監聽鍵盤放開事件
window.addEventListener('keyup', (e) => {
  switch (e.key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      keys.up = false;
      break;
    case 'ArrowDown':
    case 's':
    case 'S':
      keys.down = false;
      break;
    case 'ArrowLeft':
    case 'a':
    case 'A':
      keys.left = false;
      break;
    case 'ArrowRight':
    case 'd':
    case 'D':
      keys.right = false;
      break;
    default:
      break;
  }
});

// 綁定手機觸控方向鍵的按下與放開事件
function bindHoldButton(btnId, dirKey) {
  const btn = document.getElementById(btnId);
  const press = (ev) => {
    ev.preventDefault();
    if (!isPlayingArcade && !isInHauntedHouse) keys[dirKey] = true;
  };
  const release = (ev) => {
    ev.preventDefault();
    keys[dirKey] = false;
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('pointerleave', release);
}

bindHoldButton('btn-up', 'up');
bindHoldButton('btn-down', 'down');
bindHoldButton('btn-left', 'left');
bindHoldButton('btn-right', 'right');

// 綁定手機右下角圓形 E 按鈕
document.getElementById('btn-e').addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  if (!isPlayingArcade && !isInHauntedHouse) {
    handleInteractAction();
  }
});

// ==========================================
// 6. 電玩店開門、進店、p5.js 遊戲與通關回鎮流程
// ==========================================

const promptBox = document.getElementById('prompt-box');
const fadeOverlay = document.getElementById('fade-overlay');
const gameFrame = document.getElementById('game-frame');
const clearBanner = document.getElementById('clear-banner');

// 取得主角與電玩店門口的平面距離
function getDistanceToArcadeDoor() {
  const dx = playerGroup.position.x - arcadeDoorWorldPos.x;
  const dz = playerGroup.position.z - arcadeDoorWorldPos.z;
  return Math.hypot(dx, dz);
}

// 取得主角與鬼屋門口的平面距離
function getDistanceToHauntedDoor() {
  const dx = playerGroup.position.x - hauntedDoorWorldPos.x;
  const dz = playerGroup.position.z - hauntedDoorWorldPos.z;
  return Math.hypot(dx, dz);
}

// 按下 E 鍵或點擊手機 E 按鈕時的互動判斷
function handleInteractAction() {
  if (isTransitioning) return;

  // 若在電玩店門口 2 公尺內，執行開門 -> 走進門 -> 黑幕 -> 啟動 game/index.html
  if (getDistanceToArcadeDoor() <= 2.0) {
    startEnterArcadeSequence();
    return;
  }

  // 若在鬼屋門口 2.2 公尺內，進入鬼屋迷宮與英文問答
  if (getDistanceToHauntedDoor() <= 2.2) {
    openHauntedMaze();
  }
}

// 執行「門轉開 → 主角自動走進門裡 → 畫面變黑 → 載入 game/index.html 並取得鍵盤焦點」
function startEnterArcadeSequence() {
  isTransitioning = true;
  doorTargetOpen = 1; // 門繞著門邊轉開

  // 等待門轉開約 450ms 後，讓主角朝門內自動走一小段
  setTimeout(() => {
    const startPos = playerGroup.position.clone();
    const targetPos = arcadeInsideWorldPos.clone();
    const walkDuration = 550;
    const startTime = performance.now();

    function stepWalkInside(now) {
      const t = Math.min((now - startTime) / walkDuration, 1);
      playerGroup.position.lerpVectors(startPos, targetPos, t);
      // 走進店內時擺動手腳
      const swing = Math.sin(t * Math.PI * 6) * 0.6;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;

      if (t < 1) {
        requestAnimationFrame(stepWalkInside);
      } else {
        // 畫面變黑並開啟全螢幕 iframe 載入 game/index.html
        fadeOverlay.classList.add('active');
        setTimeout(() => {
          isPlayingArcade = true;
          gameFrame.classList.add('active');
          gameFrame.src = 'game/index.html';

          // 載入完成後主動聚焦 iframe 與內部 window，讓鍵盤方向鍵能直接操作 p5.js
          gameFrame.onload = () => {
            gameFrame.focus();
            if (gameFrame.contentWindow) {
              gameFrame.contentWindow.focus();
            }
          };
        }, 350);
      }
    }

    requestAnimationFrame(stepWalkInside);
  }, 450);
}

// 監聽來自 p5.js 遊戲的 postMessage 通關訊息 { type: "game-cleared", score }
window.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'game-cleared') return;

  const score = typeof data.score === 'number' ? data.score : 0;

  // 關閉 p5.js 遊戲 iframe
  isPlayingArcade = false;
  gameFrame.classList.remove('active');
  gameFrame.src = 'about:blank';

  // 主角站在門內位置，準備往外跑出門口
  playerGroup.position.copy(arcadeInsideWorldPos);
  playerGroup.rotation.y = 0; // 朝 +Z 走出電玩店

  // 淡出黑幕並讓主角從門裡往外跑
  fadeOverlay.classList.remove('active');

  setTimeout(() => {
    const startPos = playerGroup.position.clone();
    const exitPos = new THREE.Vector3(arcadeDoorWorldPos.x, 0, arcadeDoorWorldPos.z + 1.4);
    const runDuration = 500;
    const startTime = performance.now();

    function stepRunOut(now) {
      const t = Math.min((now - startTime) / runDuration, 1);
      playerGroup.position.lerpVectors(startPos, exitPos, t);
      const swing = Math.sin(t * Math.PI * 8) * 0.75;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;

      if (t < 1) {
        requestAnimationFrame(stepRunOut);
      } else {
        // 跳一下並舉起雙手慶祝
        celebrateTimer = 1.6;
        // 在畫面上方中央顯示「闖關完成！得分 n / 3」
        clearBanner.textContent = `闖關完成！得分 ${score} / 3`;
        clearBanner.classList.remove('hidden');

        // 稍後關上門並恢復正常走動操作
        setTimeout(() => {
          doorTargetOpen = 0;
          isTransitioning = false;
          window.focus();
        }, 1200);
      }
    }

    requestAnimationFrame(stepRunOut);
  }, 250);
});

// ==========================================
// 7. 鬼屋迷宮、英文題目、逃生提示與恐怖女鬼
// ==========================================

const hauntedModal = document.getElementById('haunted-modal');
const hauntedCloseBtn = document.getElementById('haunted-close');
const mazeCanvas = document.getElementById('maze-canvas');
const mazeCtx = mazeCanvas.getContext('2d');
const hauntedQaBox = document.getElementById('haunted-qa');
const hauntedQuestionEl = document.getElementById('haunted-question');
const hauntedOptionsEl = document.getElementById('haunted-options');
const hauntedFeedbackEl = document.getElementById('haunted-feedback');
const ghostJumpscareEl = document.getElementById('ghost-jumpscare');
const ghostDismissBtn = document.getElementById('ghost-dismiss');

// 迷宮地圖：1 代表牆壁，0 代表通道，2 代表英文題目點，3 代表出口
const MAZE_GRID = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 0, 0, 1, 2, 0, 0, 1],
  [1, 0, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 1, 2, 0, 0, 0, 0, 1],
  [1, 0, 1, 1, 1, 0, 1, 1, 1],
  [1, 0, 0, 0, 0, 0, 2, 0, 1],
  [1, 1, 1, 0, 1, 1, 1, 0, 1],
  [1, 0, 0, 0, 0, 0, 0, 3, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 1],
];

// 簡單英文題目與答對後提供的逃生路線提示
const ENGLISH_QUESTIONS = [
  {
    q: 'English Quiz: "Ghost" in Chinese means ____?',
    options: ['鬼魂', '南瓜', '城堡'],
    answer: '鬼魂',
    hint: '逃生提示 1：往右走到底再往下，靠近出口轉角！',
  },
  {
    q: 'English Quiz: Choose the word for "Exit" (出口):',
    options: ['Enter', 'Exit', 'Dark'],
    answer: 'Exit',
    hint: '逃生提示 2：出口就在迷宮右下角（第 7 列第 7 格）！',
  },
  {
    q: 'English Quiz: "Scary" means ____?',
    options: ['甜蜜的', '恐怖的', '安靜的'],
    answer: '恐怖的',
    hint: '逃生提示 3：避開死路，沿著下方橫向通道直奔右下出口！',
  },
];

let mazePlayer = { r: 1, c: 1 };
let activeQuestionIndex = null;

// 開啟鬼屋迷宮視窗
function openHauntedMaze() {
  isInHauntedHouse = true;
  mazePlayer = { r: 1, c: 1 };
  activeQuestionIndex = null;
  hauntedQaBox.classList.add('hidden');
  ghostJumpscareEl.classList.add('hidden');
  hauntedFeedbackEl.textContent = '使用方向鍵或 WASD 在迷宮移動，踩到「？」英文題目格可獲得逃生提示！';
  hauntedModal.classList.remove('hidden');
  drawMaze();
}

// 關閉鬼屋迷宮視窗
function closeHauntedMaze() {
  isInHauntedHouse = false;
  hauntedModal.classList.add('hidden');
  window.focus();
}

hauntedCloseBtn.addEventListener('click', closeHauntedMaze);
ghostDismissBtn.addEventListener('click', () => {
  ghostJumpscareEl.classList.add('hidden');
});

// 繪製 2D 鬼屋迷宮
function drawMaze() {
  const cellSize = mazeCanvas.width / MAZE_GRID[0].length;
  mazeCtx.clearRect(0, 0, mazeCanvas.width, mazeCanvas.height);

  for (let r = 0; r < MAZE_GRID.length; r++) {
    for (let c = 0; c < MAZE_GRID[r].length; c++) {
      const val = MAZE_GRID[r][c];
      const x = c * cellSize;
      const y = r * cellSize;

      if (val === 1) {
        mazeCtx.fillStyle = '#3c096c';
      } else if (val === 3) {
        mazeCtx.fillStyle = '#2b9348';
      } else {
        mazeCtx.fillStyle = '#140c1f';
      }
      mazeCtx.fillRect(x, y, cellSize, cellSize);

      mazeCtx.strokeStyle = '#240046';
      mazeCtx.strokeRect(x, y, cellSize, cellSize);

      if (val === 2) {
        mazeCtx.fillStyle = '#ffd166';
        mazeCtx.font = 'bold 18px sans-serif';
        mazeCtx.textAlign = 'center';
        mazeCtx.textBaseline = 'middle';
        mazeCtx.fillText('?', x + cellSize / 2, y + cellSize / 2);
      } else if (val === 3) {
        mazeCtx.fillStyle = '#ffffff';
        mazeCtx.font = 'bold 12px sans-serif';
        mazeCtx.textAlign = 'center';
        mazeCtx.textBaseline = 'middle';
        mazeCtx.fillText('出口', x + cellSize / 2, y + cellSize / 2);
      }
    }
  }

  // 繪製迷宮中的玩家圓點
  mazeCtx.fillStyle = '#ff2d95';
  mazeCtx.beginPath();
  mazeCtx.arc(
    (mazePlayer.c + 0.5) * cellSize,
    (mazePlayer.r + 0.5) * cellSize,
    cellSize * 0.3,
    0,
    Math.PI * 2
  );
  mazeCtx.fill();
}

// 觸發英文題目問答
function triggerEnglishQuestion(qIndex) {
  const item = ENGLISH_QUESTIONS[qIndex % ENGLISH_QUESTIONS.length];
  activeQuestionIndex = qIndex % ENGLISH_QUESTIONS.length;
  hauntedQuestionEl.textContent = item.q;
  hauntedOptionsEl.innerHTML = '';

  item.options.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.textContent = opt;
    btn.addEventListener('click', () => {
      if (opt === item.answer) {
        // 答對：給予逃生路線提示
        hauntedFeedbackEl.textContent = `答對了！${item.hint}`;
        hauntedQaBox.classList.add('hidden');
      } else {
        // 答錯：跳出非常恐怖的女鬼驚嚇畫面
        ghostJumpscareEl.classList.remove('hidden');
        hauntedFeedbackEl.textContent = '答錯啦！女鬼出現了，再試一次英文題目吧！';
      }
    });
    hauntedOptionsEl.appendChild(btn);
  });

  hauntedQaBox.classList.remove('hidden');
}

// 在鬼屋迷宮開啟時接收方向鍵移動玩家
window.addEventListener('keydown', (e) => {
  if (!isInHauntedHouse) return;
  let dr = 0;
  let dc = 0;
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dr = -1;
  else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dr = 1;
  else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dc = -1;
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dc = 1;
  else return;

  const nr = mazePlayer.r + dr;
  const nc = mazePlayer.c + dc;
  if (MAZE_GRID[nr] && MAZE_GRID[nr][nc] !== 1) {
    mazePlayer = { r: nr, c: nc };
    drawMaze();

    if (MAZE_GRID[nr][nc] === 2) {
      triggerEnglishQuestion(nr + nc);
    } else if (MAZE_GRID[nr][nc] === 3) {
      hauntedFeedbackEl.textContent = '恭喜找到鬼屋出口！可以按右上角「離開鬼屋」回到 3D 小鎮。';
    }
  }
});

// ==========================================
// 8. 碰撞偵測、提示文字更新與主迴圈動畫
// ==========================================

// 檢查目標 (x, z) 是否撞到房子或超出 40×40 草地邊界
function canMoveTo(x, z) {
  const playerRadius = 0.45;
  const limit = TOWN_HALF_SIZE - playerRadius;

  // 限制不能走出 40×40 小鎮範圍
  if (x < -limit || x > limit || z < -limit || z > limit) {
    return false;
  }

  // 檢查是否與任何一棟房子的矩形碰撞箱重疊
  for (const box of houseColliders) {
    const closestX = Math.max(box.x - box.halfW, Math.min(x, box.x + box.halfW));
    const closestZ = Math.max(box.z - box.halfD, Math.min(z, box.z + box.halfD));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < playerRadius * playerRadius) {
      return false;
    }
  }

  return true;
}

// 更新畫面上的互動提示文字
function updatePromptText() {
  if (isPlayingArcade || isInHauntedHouse || isTransitioning) {
    promptBox.classList.add('hidden');
    return;
  }

  if (getDistanceToArcadeDoor() <= 2.0) {
    promptBox.textContent = '按 E 開門';
    promptBox.classList.remove('hidden');
  } else if (getDistanceToHauntedDoor() <= 2.2) {
    promptBox.textContent = '按 E 進入鬼屋迷宮';
    promptBox.classList.remove('hidden');
  } else {
    promptBox.classList.add('hidden');
  }
}

const clock = new THREE.Clock();
let walkCycle = 0;

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // 南瓜燈輕微呼吸起伏動畫
  pumpkins.forEach((p) => {
    p.group.position.y = Math.sin(elapsed * 2.5 + p.phase) * 0.06;
  });

  // 平滑更新電玩店門的轉開／關上角度（繞門邊 Y 軸旋轉）
  doorOpenProgress += (doorTargetOpen - doorOpenProgress) * Math.min(dt * 8, 1);
  doorPivot.rotation.y = -doorOpenProgress * (Math.PI * 0.55);

  // 一般自由走動狀態（未在轉場、未進電玩店、未進鬼屋）
  if (!isTransitioning && !isPlayingArcade && !isInHauntedHouse) {
    let moveX = 0;
    let moveZ = 0;
    if (keys.up) moveZ -= 1;
    if (keys.down) moveZ += 1;
    if (keys.left) moveX -= 1;
    if (keys.right) moveX += 1;

    const isMoving = moveX !== 0 || moveZ !== 0;

    if (isMoving) {
      // 正規化移動向量，避免斜走速度變快
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;

      const speed = 6.2;
      const nextX = playerGroup.position.x + moveX * speed * dt;
      const nextZ = playerGroup.position.z + moveZ * speed * dt;

      // 分軸測試碰撞，撞到房子或邊界時順著另一軸滑動或停住
      if (canMoveTo(nextX, playerGroup.position.z)) {
        playerGroup.position.x = nextX;
      }
      if (canMoveTo(playerGroup.position.x, nextZ)) {
        playerGroup.position.z = nextZ;
      }

      // 讓主角面向移動方向
      playerGroup.rotation.y = Math.atan2(moveX, moveZ);

      // 走路時手腳自然擺動
      walkCycle += dt * 11;
      const swing = Math.sin(walkCycle) * 0.65;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;
    } else {
      // 停止移動時手腳慢慢回到自然垂放姿勢
      leftArmPivot.rotation.x *= 0.8;
      rightArmPivot.rotation.x *= 0.8;
      leftLegPivot.rotation.x *= 0.8;
      rightLegPivot.rotation.x *= 0.8;
    }

    // 處理通關後的「跳一下並舉起雙手」慶祝動作
    if (celebrateTimer > 0) {
      celebrateTimer = Math.max(0, celebrateTimer - dt);
      const jumpProgress = 1 - celebrateTimer / 1.6;
      playerGroup.position.y = Math.abs(Math.sin(jumpProgress * Math.PI * 2)) * 0.9;
      // 雙手向上舉起（繞 X 軸往後／往上抬）
      leftArmPivot.rotation.x = -2.6;
      rightArmPivot.rotation.x = -2.6;
    } else {
      playerGroup.position.y = 0;
    }
  }

  // 更新互動提示文字
  updatePromptText();

  // 相機跟在主角後上方跟隨
  const desiredCamPos = new THREE.Vector3(
    playerGroup.position.x,
    playerGroup.position.y + 6.5,
    playerGroup.position.z + 9.5
  );
  camera.position.lerp(desiredCamPos, Math.min(dt * 6, 1));
  camera.lookAt(
    playerGroup.position.x,
    playerGroup.position.y + 1.5,
    playerGroup.position.z - 1.5
  );

  renderer.render(scene, camera);
}

// 視窗大小改變時同步更新相機長寬比與渲染器尺寸
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 啟動 3D 動畫主迴圈
animate();