(function (global) {
  const DISASTER_META = {
    earthquake: {
      label: 'Terremoto',
      icon: '🌋',
      color: '#f97316',
      accent: '#fb923c',
      unitLabel: 'Mw',
      minSeverity: 4.5,
      maxSeverity: 9.5,
      step: 0.1,
      defaultSeverity: 7.8,
      hasDepth: true,
      advice: 'Colapso estructural en edificaciones no sismorresistentes; riesgo de réplicas.',
    },
    hurricane: {
      label: 'Huracán / Ciclón',
      icon: '🌀',
      color: '#06b6d4',
      accent: '#22d3ee',
      unitLabel: 'Cat.',
      minSeverity: 1,
      maxSeverity: 5,
      step: 0.5,
      defaultSeverity: 4,
      hasDepth: false,
      advice: 'Vientos extremos, marejada ciclónica e inundaciones por lluvia intensa.',
    },
    tsunami: {
      label: 'Tsunami',
      icon: '🌊',
      color: '#3b82f6',
      accent: '#60a5fa',
      unitLabel: 'Mw origen',
      minSeverity: 6.5,
      maxSeverity: 9.5,
      step: 0.1,
      defaultSeverity: 8.5,
      hasDepth: true,
      advice: 'Evacuación vertical o hacia zonas altas (>30 m) en franja costera.',
    },
    volcano: {
      label: 'Erupción Volcánica',
      icon: '🔥',
      color: '#ef4444',
      accent: '#f87171',
      unitLabel: 'VEI',
      minSeverity: 1,
      maxSeverity: 7,
      step: 0.5,
      defaultSeverity: 5,
      hasDepth: false,
      advice: 'Flujos piroclásticos letales en radio cercano y caída de ceniza en áreas amplias.',
    },
    flood: {
      label: 'Inundación Extrema',
      icon: '🌧️',
      color: '#0ea5e9',
      accent: '#38bdf8',
      unitLabel: 'Nivel',
      minSeverity: 1,
      maxSeverity: 10,
      step: 0.5,
      defaultSeverity: 7.5,
      hasDepth: false,
      advice: 'Desbordamiento de cauces, corte de servicios básicos y aislamiento urbano.',
    },
    wildfire: {
      label: 'Megaincendio',
      icon: '🌲',
      color: '#eab308',
      accent: '#facc15',
      unitLabel: 'Intensidad',
      minSeverity: 1,
      maxSeverity: 10,
      step: 0.5,
      defaultSeverity: 7,
      hasDepth: false,
      advice: 'Avance rápido por viento seco y aire tóxico por humo denso.',
    },
    nuclear: {
      label: 'Impacto Nuclear',
      icon: '☢️',
      color: '#a3e635',
      accent: '#bef264',
      unitLabel: 'Mt',
      minSeverity: 0.1,
      maxSeverity: 15,
      step: 0.1,
      defaultSeverity: 1.0,
      hasDepth: false,
      advice: 'Pulso térmico, onda expansiva supersónica y nube radiactiva. Refugio subterráneo 48 h.',
    },
  };

  const URBAN_PROFILES = {
    metropolis: { label: 'Metrópoli (>3M hab.)', densityPerKm2: 4200 },
    city: { label: 'Ciudad Media (500k–2M)', densityPerKm2: 1450 },
    town: { label: 'Zona Rural / Baja (<200k)', densityPerKm2: 260 },
  };

  const RESILIENCE_PROFILES = {
    high: { label: 'Alta (norma sísmica / alertas)', lethalityMult: 0.42, damageMult: 0.52 },
    medium: { label: 'Media (estándar urbano)', lethalityMult: 1.0, damageMult: 1.0 },
    low: { label: 'Baja (alta vulnerabilidad)', lethalityMult: 1.75, damageMult: 1.5 },
  };

  const NUCLEAR_MISSILES = [
    { id: 'b61', name: 'B61-12 Táctico', yieldMt: 0.3, desc: '300 kt · Bomba táctica de precisión' },
    { id: 'w88', name: 'Trident II (W88)', yieldMt: 0.475, desc: '475 kt · Misil balístico submarino' },
    { id: 'topol', name: 'Topol-M (ICBM)', yieldMt: 0.8, desc: '800 kt · Misil balístico intercontinental' },
    { id: 'df41', name: 'DF-41 Estratégico', yieldMt: 1.5, desc: '1.5 Mt · ICBM de largo alcance' },
    { id: 'satan', name: 'R-36M2 Satan', yieldMt: 8.0, desc: '8.0 Mt · Misil pesado estratégico' },
    { id: 'tsar', name: 'Zar (Escala Extrema)', yieldMt: 15.0, desc: '15.0 Mt · Ojiva termonuclear máxima' },
  ];

  function computeMaxRadiusKm(type, severity, depthKm) {
    switch (type) {
      case 'earthquake': {
        const base = Math.pow(10, 0.36 * severity - 0.98);
        const depthFactor = 1 / (1 + Math.max(0, depthKm) / 130);
        return Math.round(Math.max(10, Math.min(420, base * (0.72 + 0.42 * depthFactor))));
      }
      case 'hurricane':
        return Math.round(85 + severity * 50);
      case 'tsunami':
        return Math.round(Math.pow(10, 0.34 * severity - 0.85));
      case 'volcano':
        return Math.round(8 + Math.pow(severity, 2.05) * 4.2);
      case 'flood':
        return Math.round(12 + severity * 18);
      case 'wildfire':
        return Math.round(8 + severity * 14);
      case 'nuclear':
        // Escala Glasstone & Dolan: radio de onda ligera (1 psi) + pulso térmico
        return Math.round(Math.max(4, 18.5 * Math.pow(Math.max(0.05, severity), 0.36)));
      default:
        return 100;
    }
  }

  /**
   * Normaliza la severidad de cualquier tipo de catástrofe a un índice 0..1
   */
  function normalizeSeverity(type, severity, depthKm) {
    const meta = DISASTER_META[type];
    let norm;
    if (type === 'nuclear') {
      // Escala logarítmica para potencia nuclear (0.1 Mt -> 0.30, 1 Mt -> 0.62, 15 Mt -> 1.0)
      const y = Math.max(0.1, severity);
      norm = (Math.log10(y) - Math.log10(0.1)) / (Math.log10(15) - Math.log10(0.1));
      norm = 0.28 + norm * 0.72;
    } else {
      norm = (severity - meta.minSeverity) / (meta.maxSeverity - meta.minSeverity);
    }
    norm = Math.max(0, Math.min(1, norm));
    if (meta.hasDepth) {
      const depthPenalty = 1 - Math.min(0.45, Math.max(0, depthKm - 10) / 320);
      norm = norm * (0.62 + 0.38 * depthPenalty);
    }
    return Math.max(0.05, Math.min(1, norm));
  }

  /**
   * Genera 4 anillos concéntricos sutiles y realistas según el tipo de catástrofe
   * (agua azul para inundaciones/tsunamis, tonos sísmicos/térmicos sutiles para el resto)
   * con baja opacidad para no tapar calles ni edificios 3D.
   */
  function computeImpactZones(lat, lng, type, severity, depthKm, progress) {
    const maxKm = computeMaxRadiusKm(type, severity, depthKm);
    const scale = Math.max(0.08, Math.min(1, progress));

    const palettes = {
      flood: ['#38bdf8', '#0ea5e9', '#0284c7', '#0369a1'],
      tsunami: ['#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8'],
      hurricane: ['#67e8f9', '#22d3ee', '#06b6d4', '#0891b2'],
      wildfire: ['#fde047', '#facc15', '#f97316', '#dc2626'],
      volcano: ['#fbbf24', '#f97316', '#ef4444', '#b91c1c'],
      earthquake: ['#38bdf8', '#eab308', '#f97316', '#ef4444'],
      nuclear: ['#a3e635', '#eab308', '#f97316', '#ef4444'],
    };
    const colors = palettes[type] || palettes.earthquake;

    const isWater = type === 'flood' || type === 'tsunami';
    const isHurricane = type === 'hurricane';
    const isNuclear = type === 'nuclear';

    let rings;
    if (isNuclear) {
      // Radios reales de Glasstone & Dolan (NUKEMAP) para Y Mt
      const y = Math.max(0.05, severity);
      const rFireball = Math.max(0.3, 0.95 * Math.pow(y, 0.4));
      const rBlast5psi = Math.max(1.2, 7.2 * Math.pow(y, 1 / 3));
      const rThermal = Math.max(2.0, 11.8 * Math.pow(y, 0.41));
      const rLight = Math.max(4.0, maxKm);
      rings = [
        { level: 'light', label: 'Onda ligera / cristales (1 psi)', absKm: rLight, color: colors[0], opacity: 0.05 },
        { level: 'moderate', label: 'Pulso térmico (3er grado)', absKm: rThermal, color: colors[1], opacity: 0.09 },
        { level: 'severe', label: 'Destrucción severa (5 psi)', absKm: rBlast5psi, color: colors[2], opacity: 0.14 },
        { level: 'extreme', label: 'Bola de fuego (Zona Cero)', absKm: rFireball, color: colors[3], opacity: 0.28 },
      ];
    } else {
      rings = [
        { level: 'light', label: 'Alerta / Percepción', ratio: 1.0, color: colors[0], opacity: isHurricane ? 0.08 : 0.04 },
        { level: 'moderate', label: 'Impacto Moderado', ratio: 0.62, color: colors[1], opacity: isHurricane ? 0.13 : 0.07 },
        { level: 'severe', label: 'Daño Severo', ratio: 0.34, color: colors[2], opacity: isHurricane ? 0.18 : 0.11 },
        { level: 'extreme', label: 'Zona Crítica', ratio: 0.15, color: colors[3], opacity: isWater ? 0.24 : isHurricane ? 0.26 : 0.16 },
      ];
    }

    const center = [lng, lat];
    const features = rings.map((r) => {
      const baseKm = r.absKm != null ? r.absKm : maxKm * r.ratio;
      const radiusKm = Math.max(0.3, baseKm * scale);
      const poly = turf.circle(center, radiusKm, { steps: 72, units: 'kilometers' });
      poly.properties = {
        level: r.level,
        label: r.label,
        color: r.color,
        opacity: r.opacity,
        radiusKm: Number(radiusKm.toFixed(1)),
      };
      return poly;
    });

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  /**
   * Genera puntos de densidad urbana/calor alrededor del epicentro para visualizar
   * el impacto sobre la población en el mapa.
   */
  function computePopulationHeatPoints(lat, lng, type, severity, depthKm, progress) {
    const maxKm = computeMaxRadiusKm(type, severity, depthKm) * Math.max(0.15, progress);
    const norm = normalizeSeverity(type, severity, depthKm);
    const features = [];

    // Anillos deterministas de puntos alrededor del epicentro
    const radialSteps = [0.06, 0.14, 0.24, 0.36, 0.52, 0.72, 0.92];
    radialSteps.forEach((ratio, rIdx) => {
      const count = 10 + rIdx * 4;
      const distKm = maxKm * ratio;
      // Intensidad decae con la distancia y crece con la severidad
      const intensity = Math.max(0.08, Math.min(1, (1 - ratio * 0.85) * (0.45 + 0.55 * norm)));

      for (let i = 0; i < count; i++) {
        const angle = ((i / count) * 360 + rIdx * 17) % 360;
        const dest = turf.destination([lng, lat], distKm, angle, { units: 'kilometers' });
        dest.properties = {
          intensity: Number(intensity.toFixed(2)),
        };
        features.push(dest);
      }
    });

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  function computeShockwaveRing(lat, lng, type, severity, depthKm, progress) {
    const maxKm = computeMaxRadiusKm(type, severity, depthKm);
    const radiusKm = Math.max(2, maxKm * Math.max(0.05, progress));
    const poly = turf.circle([lng, lat], radiusKm, { steps: 72, units: 'kilometers' });
    return {
      type: 'FeatureCollection',
      features: [poly],
    };
  }

  /**
   * Calcula probabilidad de supervivencia estimada, desglose por zona y población afectada.
   */
  function computeSurvivalStats(type, severity, depthKm, urbanProfileKey, resilienceKey) {
    const norm = normalizeSeverity(type, severity, depthKm);
    const maxKm = computeMaxRadiusKm(type, severity, depthKm);
    const profile = URBAN_PROFILES[urbanProfileKey] || URBAN_PROFILES.city;
    const resilience = RESILIENCE_PROFILES[resilienceKey] || RESILIENCE_PROFILES.medium;

    const baseLethality = {
      earthquake: 0.30,
      tsunami: 0.40,
      volcano: 0.36,
      hurricane: 0.14,
      flood: 0.16,
      wildfire: 0.13,
      nuclear: 0.92,
    }[type] || 0.25;

    // Las normas sísmicas no protegen contra una bola de fuego nuclear
    const effectiveResilience =
      type === 'nuclear' ? 0.85 + resilience.lethalityMult * 0.15 : resilience.lethalityMult;
    const lethalityFactor = baseLethality * effectiveResilience;

    let criticalSurvival, severeSurvival, moderateSurvival, lightSurvival, overallSurvival;
    if (type === 'nuclear') {
      criticalSurvival = Math.round(Math.max(0, 8 - norm * 8));
      severeSurvival = Math.round(Math.max(4, 38 - norm * 32));
      moderateSurvival = Math.round(Math.max(18, 65 - norm * 42));
      lightSurvival = Math.round(Math.max(55, 92 - norm * 30));
      overallSurvival = Number(
        (
          criticalSurvival * 0.30 +
          severeSurvival * 0.35 +
          moderateSurvival * 0.23 +
          lightSurvival * 0.12
        ).toFixed(1)
      );
    } else {
      criticalSurvival = Math.round(Math.max(4, Math.min(95, 100 - norm * 100 * (lethalityFactor * 2.1))));
      severeSurvival = Math.round(Math.max(18, Math.min(98, 100 - norm * 100 * (lethalityFactor * 1.1))));
      moderateSurvival = Math.round(Math.max(58, Math.min(99.5, 100 - norm * 100 * (lethalityFactor * 0.38))));
      lightSurvival = Math.round(Math.max(90, Math.min(99.9, 100 - norm * 100 * (lethalityFactor * 0.08))));
      overallSurvival = Number(
        (
          criticalSurvival * 0.22 +
          severeSurvival * 0.32 +
          moderateSurvival * 0.28 +
          lightSurvival * 0.18
        ).toFixed(1)
      );
    }

    const effectiveUrbanKm = type === 'nuclear' ? Math.min(35, maxKm * 0.55) : Math.min(40, maxKm * 0.35);
    const exposedPop = Math.round(Math.PI * effectiveUrbanKm * effectiveUrbanKm * profile.densityPerKm2 * 0.55);

    const safePct = Math.max(5, Math.round(overallSurvival - (100 - overallSurvival) * 0.35));
    const injuredPct = Math.max(4, Math.min(48, Math.round((100 - safePct) * 0.45)));
    const criticalPct = Math.max(1, 100 - safePct - injuredPct);
    const estimatedFatalities = Math.round(exposedPop * ((100 - overallSurvival) / 100));
    const estimatedInjured = Math.round(exposedPop * (injuredPct / 100));

    let alertLevel = 'MODERADO';
    let alertColor = '#eab308';
    if (overallSurvival < 65) {
      alertLevel = 'CRÍTICO';
      alertColor = '#ef4444';
    } else if (overallSurvival < 82) {
      alertLevel = 'ALTO';
      alertColor = '#f97316';
    } else if (overallSurvival >= 92) {
      alertLevel = 'BAJO';
      alertColor = '#22c55e';
    }

    const y = Math.max(0.05, severity);
    const zoneRadii =
      type === 'nuclear'
        ? [
            Number((0.95 * Math.pow(y, 0.4)).toFixed(1)),
            Number((7.2 * Math.pow(y, 1 / 3)).toFixed(1)),
            Number((11.8 * Math.pow(y, 0.41)).toFixed(1)),
            maxKm,
          ]
        : [
            Math.max(2, Math.round(maxKm * 0.15)),
            Math.round(maxKm * 0.34),
            Math.round(maxKm * 0.62),
            maxKm,
          ];

    return {
      overallSurvival,
      alertLevel,
      alertColor,
      exposedPop,
      estimatedFatalities,
      estimatedInjured,
      safePct,
      injuredPct,
      criticalPct,
      zones: [
        { name: 'Zona Crítica', color: '#ef4444', survival: criticalSurvival, radiusKm: zoneRadii[0] },
        { name: 'Daño Severo', color: '#f97316', survival: severeSurvival, radiusKm: zoneRadii[1] },
        { name: 'Moderada', color: '#eab308', survival: moderateSurvival, radiusKm: zoneRadii[2] },
        { name: 'Periférica', color: '#38bdf8', survival: lightSurvival, radiusKm: zoneRadii[3] },
      ],
    };
  }

  function getIntensityLabel(type, severity) {
    switch (type) {
      case 'earthquake':
        if (severity >= 8.5) return 'MMI X+ (Catastrófico)';
        if (severity >= 7.5) return 'MMI IX (Violento)';
        if (severity >= 6.5) return 'MMI VII-VIII (Muy fuerte)';
        return 'MMI V-VI (Moderado)';
      case 'hurricane':
        return `Categoría ${Math.min(5, Math.max(1, Math.round(severity)))} Saffir-Simpson`;
      case 'tsunami':
        return severity >= 8.5 ? 'Olas > 15 m (Alerta Oceánica)' : 'Olas 3–10 m (Alerta Costera)';
      case 'volcano':
        return `Índice VEI ${Number(severity).toFixed(1)}`;
      case 'flood':
        return severity >= 7 ? 'Inundación Extrema' : 'Inundación Moderada';
      case 'wildfire':
        return severity >= 7 ? 'Megaincendio Fuera de Control' : 'Incendio Forestal Activo';
      case 'nuclear':
        return severity >= 5 ? 'Ojiva Termonuclear Estratégica' : severity >= 0.8 ? 'Ojiva Termonuclear (Megatón)' : 'Detonación Táctica (Kilotones)';
      default:
        return '';
    }
  }

  function findNearestHistorical(lat, lng, disasters, limit) {
    const origin = turf.point([lng, lat]);
    return disasters
      .map((d) => ({
        disaster: d,
        distanceKm: Math.round(
          turf.distance(origin, turf.point([d.lng, d.lat]), { units: 'kilometers' })
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit || 3);
  }

  function generateHurricaneTrack(lat, lng) {
    return [
      [lng + 6.8, lat - 4.2],
      [lng + 4.4, lat - 2.6],
      [lng + 2.1, lat - 1.1],
      [lng, lat],
      [lng - 1.6, lat + 1.8],
      [lng - 2.2, lat + 4.0],
    ];
  }

  function interpolateTrackPoint(track, progress) {
    if (!track || track.length === 0) return null;
    if (track.length === 1) return track[0];
    const t = Math.max(0, Math.min(1, progress));
    const scaled = t * (track.length - 1);
    const idx = Math.min(track.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const p1 = track[idx];
    const p2 = track[idx + 1];
    return [
      p1[0] + (p2[0] - p1[0]) * frac,
      p1[1] + (p2[1] - p1[1]) * frac,
    ];
  }

  function computePostDisasterReport(type, severity, depthKm, urbanProfileKey, resilienceKey) {
    const norm = normalizeSeverity(type, severity, depthKm);
    const stats = computeSurvivalStats(type, severity, depthKm, urbanProfileKey, resilienceKey);
    const resilience = RESILIENCE_PROFILES[resilienceKey] || RESILIENCE_PROFILES.medium;
    const maxKm = computeMaxRadiusKm(type, severity, depthKm);

    const damagedBuildings = Math.round(
      stats.exposedPop *
        (0.04 + norm * 0.16) *
        resilience.damageMult *
        (type === 'nuclear' ? 1.85 : type === 'earthquake' || type === 'volcano' ? 1.35 : 0.9)
    );
    const displacedPeople = Math.round(
      stats.exposedPop * (0.06 + norm * 0.28) * resilience.damageMult
    );
    const economicLossMillions = Math.round(
      (Math.pow(norm, 1.7) * 18500 + maxKm * 12) *
        resilience.damageMult *
        (urbanProfileKey === 'metropolis' ? 1.4 : urbanProfileKey === 'city' ? 0.85 : 0.35)
    );

    const statusLabel = (thresholdHigh, thresholdMid) => {
      if (norm >= thresholdHigh) return { text: 'Colapso / Corte crítico', color: '#ef4444' };
      if (norm >= thresholdMid) return { text: 'Daño severo / Intermitente', color: '#f97316' };
      return { text: 'Operación parcial', color: '#eab308' };
    };

    const recoveryTime =
      norm >= 0.8
        ? '2 – 5 años'
        : norm >= 0.55
        ? '6 – 18 meses'
        : norm >= 0.3
        ? '1 – 4 meses'
        : '2 – 4 semanas';

    const collapsePct = Math.round(
      Math.min(
        92,
        Math.max(
          5,
          norm *
            100 *
            resilience.damageMult *
            (type === 'nuclear' ? 0.95 : type === 'earthquake' || type === 'volcano' ? 0.65 : 0.25)
        )
      )
    );
    const collapsedBuildings = Math.round(damagedBuildings * (collapsePct / 100));

    return {
      damagedBuildings,
      collapsedBuildings,
      collapsePct,
      displacedPeople,
      economicLossMillions,
      recoveryTime,
      infrastructure: [
        { name: 'Red eléctrica', ...statusLabel(0.65, 0.35) },
        { name: 'Agua potable', ...statusLabel(0.72, 0.42) },
        { name: 'Vías y puentes', ...statusLabel(0.68, 0.38) },
        { name: 'Comunicaciones', ...statusLabel(0.78, 0.45) },
      ],
    };
  }

  /**
   * Genera volúmenes 3D reales (GeoJSON para fill-extrusion en MapLibre)
   * escalados al nivel urbano 3D (visibles junto a los edificios en pitch 60°):
   * - Tsunami: muros de ola 3D gigantes (80–160 m) barriendo la ciudad
   * - Inundación: volumen de agua 3D subiendo de nivel entre los edificios
   * - Volcán / Megaincendio: cono/foco incandescente + columna 3D de ceniza/humo
   * - Huracán: pared del ojo y bandas nubosas 3D
   * - Terremoto: frentes de onda sísmica 3D atravesando los edificios
   */
  function compute3DSimulationVolumes(lat, lng, type, severity, depthKm, progress) {
    const p = Math.max(0.08, Math.min(1, progress));
    const features = [];

    if (type === 'tsunami') {
      for (let i = 0; i < 3; i++) {
        const waveProg = Math.max(0.05, p - i * 0.16);
        if (waveProg <= 0.05) continue;
        const outerR = 0.25 + 2.6 * waveProg;
        const innerR = Math.max(0.08, outerR - 0.35);
        const outer = turf.circle([lng, lat], outerR, { steps: 64, units: 'kilometers' });
        const inner = turf.circle([lng, lat], innerR, { steps: 64, units: 'kilometers' });
        const waveHeight = Math.round((95 + (severity - 6) * 28) * (1 - i * 0.22));
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [outer.geometry.coordinates[0], inner.geometry.coordinates[0].slice().reverse()],
          },
          properties: {
            base: 0,
            height: Math.max(30, waveHeight),
            color: i === 0 ? '#7dd3fc' : '#0284c7',
            opacity: i === 0 ? 0.78 : 0.6,
          },
        });
      }
    } else if (type === 'flood') {
      // Volumen de agua 3D subiendo progresivamente entre los edificios
      const waterR = 0.6 + 2.2 * p;
      const waterHeight = Math.round((12 + severity * 4.5) * p);
      const poly = turf.circle([lng, lat], waterR, { steps: 64, units: 'kilometers' });
      poly.properties = {
        base: 0,
        height: Math.max(6, waterHeight),
        color: '#0ea5e9',
        opacity: 0.56,
      };
      features.push(poly);
    } else if (type === 'volcano' || type === 'wildfire') {
      const layers = [
        { offsetLng: 0, offsetLat: 0, rKm: 0.35, base: 0, height: type === 'volcano' ? 220 : 95, color: type === 'volcano' ? '#ef4444' : '#f97316', opacity: 0.88 },
        { offsetLng: 0.004 * p, offsetLat: 0.002 * p, rKm: 0.55 + 0.5 * p, base: 140, height: 380, color: type === 'volcano' ? '#475569' : '#64748b', opacity: 0.68 },
        { offsetLng: 0.01 * p, offsetLat: 0.005 * p, rKm: 0.8 + 0.9 * p, base: 340, height: 680, color: '#334155', opacity: 0.56 },
        { offsetLng: 0.018 * p, offsetLat: 0.009 * p, rKm: 1.1 + 1.3 * p, base: 620, height: 1050, color: '#1e293b', opacity: 0.44 },
      ];
      for (const l of layers) {
        const poly = turf.circle([lng + l.offsetLng, lat + l.offsetLat], l.rKm, { steps: 48, units: 'kilometers' });
        poly.properties = {
          base: l.base,
          height: l.height,
          color: l.color,
          opacity: l.opacity,
        };
        features.push(poly);
      }
    } else if (type === 'hurricane') {
      const wallOuter = 18 + severity * 4;
      const wallInner = wallOuter * 0.35;
      const outer = turf.circle([lng, lat], wallOuter, { steps: 64, units: 'kilometers' });
      const inner = turf.circle([lng, lat], wallInner, { steps: 64, units: 'kilometers' });
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [outer.geometry.coordinates[0], inner.geometry.coordinates[0].slice().reverse()],
        },
        properties: {
          base: 500,
          height: 4200,
          color: '#f0f9ff',
          opacity: 0.52,
        },
      });
      const bandOuter = wallOuter * 2.1;
      const bandInner = wallOuter * 1.15;
      const bOut = turf.circle([lng, lat], bandOuter, { steps: 64, units: 'kilometers' });
      const bIn = turf.circle([lng, lat], bandInner, { steps: 64, units: 'kilometers' });
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [bOut.geometry.coordinates[0], bIn.geometry.coordinates[0].slice().reverse()],
        },
        properties: {
          base: 800,
          height: 2800,
          color: '#38bdf8',
          opacity: 0.32,
        },
      });
    } else {
      // Terremoto: doble onda sísmica 3D atravesando los edificios de la ciudad
      for (let i = 0; i < 2; i++) {
        const wp = Math.max(0.05, p - i * 0.18);
        if (wp <= 0.05) continue;
        const waveR = 0.2 + 2.4 * wp;
        const innerR = Math.max(0.05, waveR - 0.28);
        const outer = turf.circle([lng, lat], waveR, { steps: 64, units: 'kilometers' });
        const inner = turf.circle([lng, lat], innerR, { steps: 64, units: 'kilometers' });
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [outer.geometry.coordinates[0], inner.geometry.coordinates[0].slice().reverse()],
          },
          properties: {
            base: 0,
            height: i === 0 ? Math.round(55 + (severity - 4) * 16) : 35,
            color: i === 0 ? '#f97316' : '#facc15',
            opacity: i === 0 ? 0.68 : 0.48,
          },
        });
      }
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  function computeFalloutPlume(lat, lng, severity, progress, windBearingDeg) {
    const p = Math.max(0.15, Math.min(1, progress));
    const y = Math.max(0.05, severity);
    const bearing = windBearingDeg != null ? windBearingDeg : 65;
    // Lluvia radiactiva realista: 45–160 km en dirección del viento
    const plumeKm = Math.round(45 * Math.pow(y, 0.35) * (0.45 + 0.75 * p));
    const center = turf.point([lng, lat]);

    const zones = [
      { distFrac: 0.85, radFrac: 0.24, color: '#84cc16', opacity: 0.26, label: 'Alerta radiactiva (10–100 rad/h)' },
      { distFrac: 0.52, radFrac: 0.2, color: '#a3e635', opacity: 0.38, label: 'Radiación severa (100–500 rad/h)' },
      { distFrac: 0.22, radFrac: 0.14, color: '#bef264', opacity: 0.52, label: 'Radiación letal (>500 rad/h)' },
    ];

    const features = zones.map((z) => {
      const pt = turf.destination(center, plumeKm * z.distFrac, bearing, { units: 'kilometers' });
      const poly = turf.circle(pt.geometry.coordinates, Math.max(2, plumeKm * z.radFrac), {
        steps: 36,
        units: 'kilometers',
      });
      poly.properties = {
        color: z.color,
        opacity: z.opacity,
        label: z.label,
      };
      return poly;
    });

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  global.DisasterPhysics = {
    DISASTER_META,
    URBAN_PROFILES,
    RESILIENCE_PROFILES,
    NUCLEAR_MISSILES,
    computeMaxRadiusKm,
    computeImpactZones,
    computePopulationHeatPoints,
    computeShockwaveRing,
    compute3DSimulationVolumes,
    computeFalloutPlume,
    computeSurvivalStats,
    computePostDisasterReport,
    getIntensityLabel,
    findNearestHistorical,
    generateHurricaneTrack,
    interpolateTrackPoint,
  };
})(window);
