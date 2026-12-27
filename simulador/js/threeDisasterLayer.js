(function (global) {
  /**
   * Opción 3: Capa 3D WebGL (Three.js + Shaders GLSL personalizados) sobre MapLibre GL JS.
   * - Agua (Tsunami / Inundación): Ondas de Gerstner + Fresnel + espuma procedural FBM en GPU
   * - Fuego / Volcán: Shader GLSL de llama turbulenta + rampa térmica + ceniza/brasas 3D
   * - Huracán: Shader GLSL de bandas nubosas en espiral logarítmica con ojo despejado
   * - Terremoto: Shader GLSL de ondas sísmicas P/S radiales con brillo suave
   */
  function createThreeDisasterLayer(getState) {
    let camera = null;
    let scene = null;
    let renderer = null;
    let mapInstance = null;

    let shaderMesh = null;
    let shaderMat = null;
    let emberPoints = null;
    let emberGeo = null;
    let mushroomGroup = null;
    let mushroomStem = null;
    let mushroomCap = null;
    let mushroomRing = null;
    const startTime = performance.now();

    const VERTEX_SHADER = `
      uniform float uTime;
      uniform int uType; // 0: earthquake, 1: tsunami, 2: flood, 3: volcano, 4: wildfire, 5: hurricane, 6: nuclear
      uniform float uProgress;
      uniform float uSeverity;

      varying vec2 vWorldPos;
      varying float vHeight;
      varying float vCrest;
      varying float vMask;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 pos = position;
        vWorldPos = pos.xy;
        float r = length(pos.xy);
        float z = 0.0;
        float crest = 0.0;
        float mask = 1.0;

        if (uType == 1) {
          // TSUNAMI: frente de ola curvo con ondas de Gerstner y cresta rompiente
          float maxH = 38.0 + max(0.0, uSeverity - 6.0) * 18.0;
          float frontX = -2000.0 + uProgress * 3700.0;
          float curve = sin(pos.y * 0.0018) * 220.0 + (fbm(pos.xy * 0.0015 + uTime * 0.15) - 0.5) * 240.0;
          float localFront = frontX + curve;

          float edgeY = 1.0 - smoothstep(1800.0, 2750.0, abs(pos.y));
          float edgeBack = smoothstep(-2750.0, -1900.0, pos.x);
          float frontMask = 1.0 - smoothstep(localFront - 40.0, localFront + 120.0, pos.x);
          mask = edgeY * edgeBack * frontMask;

          float distBehind = max(0.0, localFront - pos.x);
          float wall = exp(-pow((pos.x - localFront) / 135.0, 2.0)) * maxH;
          float swell = (sin(distBehind * 0.011 - uTime * 3.0) * 0.28 + 0.45) * maxH;
          float detail = (fbm(pos.xy * 0.006 + vec2(-uTime * 0.45, uTime * 0.2)) - 0.5) * maxH * 0.35;

          z = max(0.0, (wall + swell + detail) * mask);
          crest = clamp(wall / maxH + max(0.0, detail) / (maxH * 0.4), 0.0, 1.0);
        } else if (uType == 2) {
          // INUNDACIÓN: superficie de agua subiendo suavemente con oleaje FBM
          float maxH = 12.0 + uSeverity * 2.5;
          float rad = 550.0 + uProgress * 1850.0 + (fbm(pos.xy * 0.0015) - 0.5) * 450.0;
          mask = 1.0 - smoothstep(rad - 320.0, rad, r);
          float ripple = (fbm(pos.xy * 0.008 + uTime * 0.35) - 0.5) * 6.0;
          z = max(0.0, (maxH * uProgress + ripple) * mask);
          crest = clamp(ripple / 4.0, 0.0, 1.0);
        } else if (uType == 3 || uType == 4) {
          // VOLCÁN (3) / MEGAINCENDIO (4): relieve de lava/llamas turbulentas
          float rad = (uType == 3 ? 350.0 : 480.0) + uProgress * (uType == 3 ? 650.0 : 1300.0);
          rad += (fbm(pos.xy * 0.002 + uTime * 0.1) - 0.5) * 320.0;
          mask = 1.0 - smoothstep(rad * 0.55, rad, r);
          float n = fbm(pos.xy * 0.009 + vec2(uTime * 0.6, -uTime * 0.8));
          float cone = uType == 3 ? pow(mask, 1.6) * 95.0 : 0.0;
          z = (n * (uType == 3 ? 95.0 : 58.0) * mask) + cone;
          crest = clamp(n * 1.35, 0.0, 1.0);
        } else if (uType == 5) {
          // HURACÁN: espiral ciclónica con ojo despejado
          float rad = 2300.0;
          float eye = smoothstep(180.0, 420.0, r);
          float outerFade = 1.0 - smoothstep(1750.0, rad, r);
          mask = eye * outerFade;
          float ang = atan(pos.y, pos.x) + uTime * 1.9 - r * 0.0022;
          float spiral = sin(ang * 3.0 + fbm(pos.xy * 0.002) * 3.0) * 0.5 + 0.5;
          z = spiral * mask * 110.0;
          crest = spiral;
        } else if (uType == 6) {
          // IMPACTO NUCLEAR: bola de fuego en Zona Cero + onda de choque supersónica
          float fireballR = 460.0 + min(1.0, uProgress * 2.5) * 260.0;
          float fireballMask = 1.0 - smoothstep(fireballR * 0.4, fireballR, r);
          float shockR = 200.0 + uProgress * 2100.0;
          float shockBand = exp(-pow((r - shockR) / 145.0, 2.0));
          mask = max(fireballMask, shockBand);
          float turb = fbm(pos.xy * 0.008 + uTime * 0.9);
          z = fireballMask * (110.0 + turb * 55.0) + shockBand * 48.0;
          crest = clamp(fireballMask + shockBand * 0.85, 0.0, 1.0);
        } else {
          // TERREMOTO: ondas sísmicas radiales
          float ringR = 160.0 + uProgress * 1950.0;
          float band = exp(-pow((r - ringR) / 160.0, 2.0));
          mask = band;
          z = sin((r - ringR) * 0.04) * band * (22.0 + (uSeverity - 4.0) * 8.0);
          crest = band;
        }

        pos.z = z;
        vHeight = z;
        vCrest = crest;
        vMask = mask;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `;

    const FRAGMENT_SHADER = `
      uniform float uTime;
      uniform int uType;
      varying vec2 vWorldPos;
      varying float vHeight;
      varying float vCrest;
      varying float vMask;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        if (vMask < 0.02) discard;

        vec3 color = vec3(0.0);
        float alpha = vMask;

        if (uType == 1 || uType == 2) {
          // Agua realista con Fresnel simulado, caústicas y espuma en crestas
          float foamNoise = noise(vWorldPos * 0.022 - vec2(uTime * 1.4, uTime * 0.6));
          vec3 deepWater = vec3(0.01, 0.24, 0.52);
          vec3 shallowWater = vec3(0.06, 0.62, 0.88);
          vec3 foamColor = vec3(0.92, 0.98, 1.0);

          float depthMix = clamp(vHeight / 45.0, 0.0, 1.0);
          color = mix(deepWater, shallowWater, depthMix);

          float foam = smoothstep(0.58, 0.88, vCrest * 0.85 + foamNoise * 0.45);
          color = mix(color, foamColor, foam);
          alpha = clamp(vMask * (0.68 + foam * 0.28), 0.0, 0.9);
        } else if (uType == 3 || uType == 4) {
          // Rampa térmica realista: carbón -> rojo lava -> naranja -> amarillo incandescente
          float flicker = noise(vWorldPos * 0.025 + vec2(0.0, -uTime * 2.5));
          float heat = clamp(vCrest * 0.8 + flicker * 0.35, 0.0, 1.0);
          vec3 charCol = vec3(0.12, 0.04, 0.02);
          vec3 redCol = vec3(0.88, 0.14, 0.05);
          vec3 orangeCol = vec3(0.98, 0.52, 0.06);
          vec3 yellowCol = vec3(1.0, 0.93, 0.55);

          color = mix(charCol, redCol, smoothstep(0.0, 0.35, heat));
          color = mix(color, orangeCol, smoothstep(0.35, 0.68, heat));
          color = mix(color, yellowCol, smoothstep(0.68, 1.0, heat));
          alpha = clamp(vMask * 0.88, 0.0, 0.92);
        } else if (uType == 5) {
          // Bandas nubosas ciclónicas suaves
          float cloudTex = noise(vWorldPos * 0.008 + uTime * 0.4);
          color = mix(vec3(0.35, 0.78, 0.96), vec3(0.96, 0.99, 1.0), vCrest * 0.7 + cloudTex * 0.3);
          alpha = clamp(vMask * (0.25 + vCrest * 0.5), 0.0, 0.75);
        } else if (uType == 6) {
          // Pulso nuclear: blanco cegador -> plasma naranja -> anillo radiactivo lima/ámbar
          float r = length(vWorldPos);
          float core = 1.0 - smoothstep(120.0, 520.0, r);
          vec3 plasma = mix(vec3(0.98, 0.45, 0.05), vec3(1.0, 0.98, 0.85), core);
          vec3 fallout = vec3(0.64, 0.9, 0.21);
          color = mix(fallout, plasma, clamp(core + vCrest * 0.65, 0.0, 1.0));
          alpha = clamp(vMask * 0.9, 0.0, 0.94);
        } else {
          // Onda sísmica brillante
          color = mix(vec3(0.96, 0.45, 0.08), vec3(1.0, 0.88, 0.45), vCrest);
          alpha = clamp(vMask * 0.65, 0.0, 0.75);
        }

        gl_FragColor = vec4(color, alpha);
      }
    `;

    function typeToInt(type) {
      switch (type) {
        case 'tsunami':
          return 1;
        case 'flood':
          return 2;
        case 'volcano':
          return 3;
        case 'wildfire':
          return 4;
        case 'hurricane':
          return 5;
        case 'nuclear':
          return 6;
        default:
          return 0;
      }
    }

    function buildEmberPoints() {
      const count = 260;
      const geo = new THREE.BufferGeometry();
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: 16,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });

      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      return { pts, geo };
    }

    function buildMushroomCloud() {
      const group = new THREE.Group();

      const stemGeo = new THREE.CylinderGeometry(85, 165, 1, 24);
      stemGeo.rotateX(Math.PI / 2); // Alinear eje Z hacia arriba
      const stemMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.frustumCulled = false;
      group.add(stem);

      const capGeo = new THREE.SphereGeometry(1, 28, 18);
      const capMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.frustumCulled = false;
      group.add(cap);

      const ringGeo = new THREE.TorusGeometry(1, 0.28, 14, 36);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xa3e635,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.frustumCulled = false;
      group.add(ring);

      group.visible = false;
      return { group, stem, cap, ring };
    }

    function updateEmbers(elapsedSec, state) {
      const isFire = state.type === 'volcano' || state.type === 'wildfire';
      const isTsunami = state.type === 'tsunami';
      const isNuclear = state.type === 'nuclear';
      emberPoints.visible = isFire || isTsunami || isNuclear;

      if (mushroomGroup) {
        mushroomGroup.visible = isNuclear;
        if (isNuclear) {
          const p = Math.max(0.08, Math.min(1, state.progress));
          const yieldScale = 0.75 + Math.min(1.5, Math.sqrt(state.severity || 1) * 0.45);
          const stemH = (220 + p * 780) * yieldScale;
          mushroomStem.scale.set(yieldScale, yieldScale, stemH);
          mushroomStem.position.set(0, 0, stemH * 0.5);

          const capR = (180 + p * 440) * yieldScale;
          mushroomCap.scale.set(capR, capR, capR * 0.52);
          mushroomCap.position.set(0, 0, stemH);

          const ringR = capR * 0.92;
          mushroomRing.scale.set(ringR, ringR, ringR);
          mushroomRing.position.set(0, 0, stemH * 0.88);
          mushroomRing.rotation.z = elapsedSec * 0.4;
        }
      }

      if (!emberPoints.visible) return;

      const ePos = emberGeo.attributes.position;
      const eCol = emberGeo.attributes.color;
      const prog = Math.max(0.05, Math.min(1, state.progress));
      const frontX = -2000 + prog * 3700;

      for (let i = 0; i < ePos.count; i++) {
        const seed = i * 1.731;
        const life = (elapsedSec * (0.45 + (i % 7) * 0.08) + seed) % 1;

        if (isTsunami) {
          const py = ((i * 89) % 4200) - 2100;
          const px = frontX + Math.sin(py * 0.0018) * 220 + Math.sin(seed) * 100 - life * 120;
          const pz = Math.sin(life * Math.PI) * (50 + (i % 5) * 14);
          ePos.setXYZ(i, px, py, pz);
          eCol.setXYZ(i, 0.92, 0.98, 1.0);
        } else if (isNuclear) {
          const ang = seed * 2.7 + elapsedSec * 0.35;
          const windRad = (((state.windBearing != null ? state.windBearing : 65) - 90) * Math.PI) / 180;
          const driftDist = life * 1650;
          const rad = 120 + life * 650;
          const px = Math.cos(ang) * rad + Math.cos(-windRad) * driftDist;
          const py = Math.sin(ang) * rad + Math.sin(-windRad) * driftDist;
          const pz = 180 + Math.sin(life * Math.PI) * 850;
          ePos.setXYZ(i, px, py, pz);
          eCol.setXYZ(i, 0.68, 0.96, 0.22);
        } else {
          const ang = seed * 3.1 + elapsedSec * 0.55;
          const rad = life * (state.type === 'volcano' ? 750 : 950);
          const px = Math.cos(ang) * rad + life * 260;
          const py = Math.sin(ang) * rad + life * 120;
          const pz = 15 + life * (state.type === 'volcano' ? 760 : 440);
          ePos.setXYZ(i, px, py, pz);
          eCol.setXYZ(i, 1.0, 0.45 + (1 - life) * 0.5, 0.08);
        }
      }
      ePos.needsUpdate = true;
      eCol.needsUpdate = true;
    }

    return {
      id: 'sim-threejs-3d',
      type: 'custom',
      renderingMode: '3d',

      onAdd(map, gl) {
        mapInstance = map;
        camera = new THREE.Camera();
        scene = new THREE.Scene();

        const geo = new THREE.PlaneGeometry(5600, 5600, 140, 140);
        shaderMat = new THREE.ShaderMaterial({
          vertexShader: VERTEX_SHADER,
          fragmentShader: FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uType: { value: 0 },
            uProgress: { value: 1 },
            uSeverity: { value: 7.5 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        });

        shaderMesh = new THREE.Mesh(geo, shaderMat);
        shaderMesh.frustumCulled = false;
        scene.add(shaderMesh);

        const embers = buildEmberPoints();
        emberPoints = embers.pts;
        emberGeo = embers.geo;
        scene.add(emberPoints);

        const mush = buildMushroomCloud();
        mushroomGroup = mush.group;
        mushroomStem = mush.stem;
        mushroomCap = mush.cap;
        mushroomRing = mush.ring;
        scene.add(mushroomGroup);

        renderer = new THREE.WebGLRenderer({
          canvas: map.getCanvas(),
          context: gl,
          antialias: true,
        });
        renderer.autoClear = false;
      },

      render(gl, args) {
        if (!renderer || !scene || !camera) return;

        const state = getState();
        const origin = maplibregl.MercatorCoordinate.fromLngLat(
          [state.lng, state.lat],
          0
        );
        const scale = origin.meterInMercatorCoordinateUnits();
        const elapsedSec = (performance.now() - startTime) / 1000;

        shaderMat.uniforms.uTime.value = elapsedSec;
        shaderMat.uniforms.uType.value = typeToInt(state.type);
        shaderMat.uniforms.uProgress.value = Math.max(0.05, Math.min(1, state.progress));
        shaderMat.uniforms.uSeverity.value = state.severity || 7.5;

        updateEmbers(elapsedSec, state);

        const rawMatrix =
          args && args.defaultProjectionData && args.defaultProjectionData.mainMatrix
            ? args.defaultProjectionData.mainMatrix
            : args;

        const m = new THREE.Matrix4().fromArray(rawMatrix);
        const l = new THREE.Matrix4()
          .makeTranslation(origin.x, origin.y, origin.z || 0)
          .scale(new THREE.Vector3(scale, -scale, scale));

        const finalMatrix = m.multiply(l);
        camera.projectionMatrix.fromArray(finalMatrix.elements);

        renderer.resetState();
        renderer.render(scene, camera);

        if (mapInstance) {
          mapInstance.triggerRepaint();
        }
      },
    };
  }

  global.ThreeDisasterLayer = {
    createThreeDisasterLayer,
  };
})(window);
