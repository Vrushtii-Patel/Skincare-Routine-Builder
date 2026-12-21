import * as THREE from 'three';

function splineLathePoints(knots: Array<[number, number]>, samples: number): THREE.Vector2[] {
  const curve = new THREE.SplineCurve(knots.map(([x, y]) => new THREE.Vector2(x, y)));
  return curve.getPoints(samples);
}

/**
 * Generates an editorial studio softbox reflection environment for glass and rose-gold metals.
 */
export function createSkincareStudioEnv(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x2d2128);

  const panels: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    size: [number, number];
    color: number;
    intensity: number;
  }> = [
    // Overhead softbox
    { pos: [0, 7, 1], rot: [Math.PI / 2, 0, 0], size: [10, 8], color: 0xfff8f9, intensity: 3.0 },
    // Left vertical specular strip (creates clean glass edge highlight)
    { pos: [-5.5, 0.5, 3.2], rot: [0, Math.PI / 2.6, 0], size: [1.8, 9], color: 0xffffff, intensity: 4.2 },
    // Right warm blush rim strip
    { pos: [5.8, 0.2, 2.2], rot: [0, -Math.PI / 2.4, 0], size: [2.0, 9], color: 0xffe4ec, intensity: 3.4 },
    // Front fill card (softens front reflections without glazing over the label)
    { pos: [0, 1.5, 7.5], rot: [0, Math.PI, 0], size: [7, 5], color: 0xfff6f8, intensity: 1.4 },
    // Rose floor bounce card
    { pos: [0, -6.5, 0], rot: [-Math.PI / 2, 0, 0], size: [12, 12], color: 0xf4cdd9, intensity: 1.5 },
  ];

  const disposable: Array<{ dispose: () => void }> = [];
  for (const panel of panels) {
    const geo = new THREE.PlaneGeometry(panel.size[0], panel.size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(panel.color).multiplyScalar(panel.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...panel.pos);
    mesh.rotation.set(...panel.rot);
    envScene.add(mesh);
    disposable.push(geo, mat);
  }

  const envTex = pmrem.fromScene(envScene, 0.035).texture;
  for (const item of disposable) item.dispose();
  pmrem.dispose();
  return envTex;
}

export function createSerumBottle(maxAnisotropy = 8): THREE.Group {
  const bottleGroup = new THREE.Group();

  // 1. Crisp, high-contrast editorial label matching the cylindrical UV ratio (~1.5:1)
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 1536;
  labelCanvas.height = 1024;
  const ctx = labelCanvas.getContext('2d');
  if (ctx) {
    // Warm cotton paper base
    ctx.fillStyle = '#FFFCF9';
    ctx.fillRect(0, 0, 1536, 1024);

    // Subtle vertical edge shading to sit flush on curved glass
    const edgeShade = ctx.createLinearGradient(0, 0, 1536, 0);
    edgeShade.addColorStop(0, 'rgba(61, 38, 48, 0.08)');
    edgeShade.addColorStop(0.06, 'rgba(255, 252, 249, 0)');
    edgeShade.addColorStop(0.94, 'rgba(255, 252, 249, 0)');
    edgeShade.addColorStop(1, 'rgba(61, 38, 48, 0.08)');
    ctx.fillStyle = edgeShade;
    ctx.fillRect(0, 0, 1536, 1024);

    // Crisp outer & inner editorial frame
    ctx.strokeStyle = '#6B1D36';
    ctx.lineWidth = 10;
    ctx.strokeRect(52, 44, 1432, 936);

    ctx.strokeStyle = '#C47D93';
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 64, 1392, 896);

    ctx.textAlign = 'center';

    // Top eyebrow & number
    ctx.fillStyle = '#7C324B';
    ctx.font = '700 36px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText('SKINCARE RITUAL  ·  N° 01', 768, 170);

    // Thin divider rule
    ctx.strokeStyle = '#C47D93';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(548, 212);
    ctx.lineTo(988, 212);
    ctx.stroke();

    // Primary product title (large & legible from hero scale)
    ctx.fillStyle = '#24111A';
    ctx.font = '800 108px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText('HYDRA-GLOW', 768, 368);

    ctx.fillStyle = '#8F2E4E';
    ctx.font = '700 54px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText('ACTIVE SERUM', 768, 446);

    // Key ingredients
    ctx.fillStyle = '#2D141F';
    ctx.font = '600 42px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText('5% Niacinamide  +  Multi-Peptides', 768, 592);

    ctx.fillStyle = '#6B4857';
    ctx.font = '500 34px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText('Hyaluronic Acid  ·  Centella Asiatica', 768, 654);

    // Bottom divider & volume
    ctx.strokeStyle = 'rgba(196, 125, 147, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(460, 760);
    ctx.lineTo(1076, 760);
    ctx.stroke();

    ctx.fillStyle = '#2D141F';
    ctx.font = '700 34px Poppins, system-ui, -apple-system, sans-serif';
    ctx.fillText('30 mL  /  1.0 FL. OZ.', 768, 845);
  }

  const labelTexture = new THREE.CanvasTexture(labelCanvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  labelTexture.anisotropy = Math.min(maxAnisotropy, 16);
  labelTexture.minFilter = THREE.LinearMipmapLinearFilter;
  labelTexture.magFilter = THREE.LinearFilter;
  labelTexture.needsUpdate = true;

  // 2. Outer Crystal Glass Bottle (Smooth curved shoulders & heavy optical glass base)
  const outerGlassPoints = splineLathePoints(
    [
      [0, -1.25],
      [0.48, -1.25],
      [0.64, -1.20],
      [0.685, -1.04],
      [0.685, -0.35],
      [0.685, 0.44],
      [0.645, 0.64],
      [0.52, 0.78],
      [0.37, 0.87],
      [0.34, 0.96],
      [0.34, 1.15],
    ],
    64
  );

  const glassGeo = new THREE.LatheGeometry(outerGlassPoints, 96);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8fa,
    opacity: 0.32,
    transparent: true,
    roughness: 0.03,
    metalness: 0.05,
    ior: 1.52,
    reflectivity: 0.98,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.75,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 3;
  bottleGroup.add(glassMesh);

  // Heavy solid glass base prism (gives weight & realistic optical bottom edge)
  const basePoints = splineLathePoints(
    [
      [0, -1.245],
      [0.48, -1.245],
      [0.62, -1.19],
      [0.635, -1.08],
      [0.55, -1.03],
      [0.32, -1.08],
      [0, -1.09],
    ],
    24
  );
  const baseGeo = new THREE.LatheGeometry(basePoints, 96);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbe0e9,
    opacity: 0.56,
    transparent: true,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.5,
    depthWrite: false,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.renderOrder = 2;
  bottleGroup.add(baseMesh);

  // 3. Inner Liquid (Luminous Rose Serum with curved surface meniscus)
  const liquidPoints = splineLathePoints(
    [
      [0, -1.07],
      [0.35, -1.06],
      [0.53, -1.01],
      [0.565, -0.88],
      [0.565, 0.34],
      [0.545, 0.36],
      [0.42, 0.33],
      [0.14, 0.32],
      [0, 0.32],
    ],
    36
  );

  const liquidGeo = new THREE.LatheGeometry(liquidPoints, 72);
  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: 0xf48da8,
    emissive: 0x421625,
    emissiveIntensity: 0.14,
    roughness: 0.1,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.88,
  });
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.renderOrder = 1;
  bottleGroup.add(liquidMesh);

  // Liquid meniscus specular rim
  const meniscusGeo = new THREE.TorusGeometry(0.545, 0.014, 16, 72);
  const meniscusMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd2df,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });
  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.rotation.x = Math.PI / 2;
  meniscusMesh.position.y = 0.345;
  meniscusMesh.renderOrder = 2;
  bottleGroup.add(meniscusMesh);

  // 4. Internal Pipette (Glass Tube + Drawn Serum Column)
  const pipetteGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.82, 32);
  const pipetteMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    opacity: 0.55,
    transparent: true,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.4,
    depthWrite: false,
  });
  const pipetteMesh = new THREE.Mesh(pipetteGeo, pipetteMat);
  pipetteMesh.position.y = 0.08;
  pipetteMesh.renderOrder = 1;
  bottleGroup.add(pipetteMesh);

  const tipGeo = new THREE.CylinderGeometry(0.055, 0.022, 0.14, 32);
  const tipMesh = new THREE.Mesh(tipGeo, pipetteMat);
  tipMesh.position.y = -0.90;
  tipMesh.renderOrder = 1;
  bottleGroup.add(tipMesh);

  const innerLiquidGeo = new THREE.CylinderGeometry(0.036, 0.036, 1.25, 24);
  const innerLiquidMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6537b,
    roughness: 0.12,
    clearcoat: 0.7,
    transparent: true,
    opacity: 0.85,
  });
  const innerLiquidMesh = new THREE.Mesh(innerLiquidGeo, innerLiquidMat);
  innerLiquidMesh.position.y = -0.22;
  innerLiquidMesh.renderOrder = 1;
  bottleGroup.add(innerLiquidMesh);

  // 5. Brushed Champagne Rose-Gold Dropper Collar (High-segment, chamfered rings)
  const collarMat = new THREE.MeshPhysicalMaterial({
    color: 0xe4b5c0,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.45,
  });
  const collarGeo = new THREE.CylinderGeometry(0.382, 0.382, 0.44, 96);
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.y = 1.06;
  bottleGroup.add(collarMesh);

  const collarRingGeo = new THREE.TorusGeometry(0.392, 0.024, 20, 96);
  const collarRingBottom = new THREE.Mesh(collarRingGeo, collarMat);
  collarRingBottom.rotation.x = Math.PI / 2;
  collarRingBottom.position.y = 0.865;
  bottleGroup.add(collarRingBottom);

  const collarRingTop = new THREE.Mesh(collarRingGeo, collarMat);
  collarRingTop.rotation.x = Math.PI / 2;
  collarRingTop.position.y = 1.28;
  collarRingTop.scale.setScalar(0.94);
  bottleGroup.add(collarRingTop);

  // 6. Silky Matte Silicone Dropper Bulb (Spline-smoothed 96-segment dome — zero facets)
  const smoothBulbPoints = splineLathePoints(
    [
      [0.315, 1.29],
      [0.352, 1.45],
      [0.350, 1.66],
      [0.312, 1.86],
      [0.225, 2.00],
      [0.115, 2.07],
      [0.0, 2.09],
    ],
    36
  );
  const bulbGeo = new THREE.LatheGeometry(smoothBulbPoints, 96);
  const bulbMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbe8ee,
    roughness: 0.42,
    metalness: 0.02,
    sheen: 0.65,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.0,
  });
  const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
  bottleGroup.add(bulbMesh);

  // 7. Curved Cotton-Paper Label (Opaque matte paper backing so serum never washes out typography)
  const labelGeo = new THREE.CylinderGeometry(
    0.688,
    0.688,
    1.04,
    96,
    1,
    true,
    -Math.PI * 0.38,
    Math.PI * 0.76
  );
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTexture,
    roughness: 0.78,
    metalness: 0.01,
    envMapIntensity: 0.75,
    side: THREE.FrontSide,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.position.y = -0.24;
  labelMesh.renderOrder = 4;
  bottleGroup.add(labelMesh);

  // 8. Subtle Micro-bubbles inside serum
  const bubbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.82,
  });

  const bubbleCoords = [
    { x: 0.18, y: -0.42, z: 0.14, r: 0.026 },
    { x: -0.22, y: -0.15, z: -0.12, r: 0.021 },
    { x: 0.14, y: 0.12, z: -0.18, r: 0.029 },
    { x: -0.16, y: -0.68, z: 0.11, r: 0.022 },
    { x: 0.05, y: -0.32, z: 0.22, r: 0.019 },
  ];

  bubbleCoords.forEach((b) => {
    const geo = new THREE.SphereGeometry(b.r, 20, 20);
    const m = new THREE.Mesh(geo, bubbleMat);
    m.position.set(b.x, b.y, b.z);
    m.renderOrder = 2;
    bottleGroup.add(m);
  });

  // Center pivot around label & orient front (+Z) toward +X to match Welcome keyframes
  bottleGroup.position.y = -0.38;
  bottleGroup.rotation.y = Math.PI / 2;

  const root = new THREE.Group();
  root.add(bottleGroup);
  return root;
}
