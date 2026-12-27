(function () {
  const { createApp, ref, computed, watch, onMounted, onBeforeUnmount } = Vue;
  const {
    DISASTER_META,
    URBAN_PROFILES,
    RESILIENCE_PROFILES,
    NUCLEAR_MISSILES,
    computeMaxRadiusKm,
    computeImpactZones,
    computePopulationHeatPoints,
    computeShockwaveRing,
    computeSurvivalStats,
    computePostDisasterReport,
    computeFalloutPlume,
    getIntensityLabel,
    findNearestHistorical,
    generateHurricaneTrack,
    interpolateTrackPoint,
  } = window.DisasterPhysics;
  const {
    PRESET_CITIES,
    searchCities,
    fetchUsgsNearbyEarthquakes,
  } = window.GeocodingService;
  const { generateTerrainFloodOverlay } = window.TerrainFlood;
  const { createThreeDisasterLayer } = window.ThreeDisasterLayer;

  createApp({
    setup() {
      const mapContainer = ref(null);
      let map = null;
      let marker = null;
      let resizeObserver = null;
      let mapLoaded = false;
      let animFrameId = 0;
      let floodTimer = 0;
      let floodRequestId = 0;

      const selectedCity = ref({ ...PRESET_CITIES[0] });
      const lang = ref('es');
      const t = computed(() => window.AppI18n[lang.value]);
      const urbanProfile = ref('metropolis');
      const resilienceProfile = ref('medium');
      const selectedMissileId = ref('df41');
      const windBearing = ref(65);
      const historicalDisasters = ref([]);
      const usgsEvents = ref([]);
      const usgsLoading = ref(false);

      const showHistorical = ref(true);
      const showUsgs = ref(true);
      const showHeatmap = ref(true);
      const postDisasterMode = ref(false);
      const is3DView = ref(false);
      const sidebarOpen = ref(true);
      const playbackSpeed = ref(1);
      const floodStatus = ref({ loading: false, waterLevelM: 0, baseElevM: 0 });
      const shakeStyle = ref({});

      const tab = ref('simulate');
      const query = ref('');
      const searchResults = ref([]);
      const searching = ref(false);
      const searchError = ref('');
      const historyFilter = ref('all');

      const simulation = ref({
        type: 'earthquake',
        severity: 7.8,
        depthKm: 20,
        isPlaying: false,
        progress: 1,
        sourceDisaster: null,
      });

      const currentMeta = computed(() => DISASTER_META[simulation.value.type]);
      const isWaterDisaster = computed(
        () => simulation.value.type === 'flood' || simulation.value.type === 'tsunami'
      );
      const waterLevelMeters = computed(() => {
        if (simulation.value.type === 'flood') {
          return Math.round(2 + simulation.value.severity * 2.2);
        }
        if (simulation.value.type === 'tsunami') {
          return Math.round(4 + Math.max(0, simulation.value.severity - 6.2) * 7.5);
        }
        return 0;
      });

      const activeHurricaneTrack = computed(() => {
        if (simulation.value.type !== 'hurricane') return null;
        if (
          simulation.value.sourceDisaster &&
          simulation.value.sourceDisaster.track &&
          simulation.value.sourceDisaster.track.length > 1
        ) {
          return simulation.value.sourceDisaster.track;
        }
        return generateHurricaneTrack(selectedCity.value.lat, selectedCity.value.lng);
      });

      const activeEpicenter = computed(() => {
        if (
          simulation.value.type === 'hurricane' &&
          activeHurricaneTrack.value &&
          (simulation.value.isPlaying || simulation.value.progress < 0.99)
        ) {
          const pt = interpolateTrackPoint(
            activeHurricaneTrack.value,
            simulation.value.progress
          );
          if (pt) return { lng: pt[0], lat: pt[1] };
        }
        return { lng: selectedCity.value.lng, lat: selectedCity.value.lat };
      });

      const maxRadiusKm = computed(() =>
        computeMaxRadiusKm(
          simulation.value.type,
          simulation.value.severity,
          simulation.value.depthKm
        )
      );
      const affectedAreaKm2 = computed(() =>
        Math.round(Math.PI * maxRadiusKm.value * maxRadiusKm.value).toLocaleString('es-ES')
      );
      const intensityText = computed(() =>
        getIntensityLabel(simulation.value.type, simulation.value.severity)
      );
      const survivalStats = computed(() =>
        computeSurvivalStats(
          simulation.value.type,
          simulation.value.severity,
          simulation.value.depthKm,
          urbanProfile.value,
          resilienceProfile.value
        )
      );
      const survivalGaugeDash = computed(() => {
        const circumference = 2 * Math.PI * 34;
        const pct = survivalStats.value.overallSurvival / 100;
        return `${(circumference * pct).toFixed(1)} ${circumference.toFixed(1)}`;
      });
      const postReport = computed(() =>
        computePostDisasterReport(
          simulation.value.type,
          simulation.value.severity,
          simulation.value.depthKm,
          urbanProfile.value,
          resilienceProfile.value
        )
      );

      const nearestHistorical = computed(() =>
        findNearestHistorical(
          selectedCity.value.lat,
          selectedCity.value.lng,
          historicalDisasters.value,
          3
        )
      );
      const filteredHistorical = computed(() =>
        historyFilter.value === 'all'
          ? historicalDisasters.value
          : historicalDisasters.value.filter((d) => d.type === historyFilter.value)
      );

      function updateMapLayers() {
        const epi = activeEpicenter.value;
        if (marker) {
          marker.setLngLat([epi.lng, epi.lat]);
          const el = marker.getElement();
          el.style.borderColor = currentMeta.value.color;
          el.style.setProperty('--pulse-color', currentMeta.value.color);
        }
        if (!map || !mapLoaded) return;

        const zonesSrc = map.getSource('impact-zones');
        if (zonesSrc) {
          zonesSrc.setData(
            computeImpactZones(
              epi.lat,
              epi.lng,
              simulation.value.type,
              simulation.value.severity,
              simulation.value.depthKm,
              simulation.value.progress
            )
          );
        }

        const heatSrc = map.getSource('impact-heat');
        if (heatSrc) {
          heatSrc.setData(
            showHeatmap.value
              ? computePopulationHeatPoints(
                  epi.lat,
                  epi.lng,
                  simulation.value.type,
                  simulation.value.severity,
                  simulation.value.depthKm,
                  simulation.value.progress
                )
              : { type: 'FeatureCollection', features: [] }
          );
        }

        const shockSrc = map.getSource('shockwave-ring');
        if (shockSrc) {
          shockSrc.setData(
            computeShockwaveRing(
              epi.lat,
              epi.lng,
              simulation.value.type,
              simulation.value.severity,
              simulation.value.depthKm,
              simulation.value.progress
            )
          );
        }

        const trackSrc = map.getSource('hurricane-track');
        if (trackSrc) {
          const track = activeHurricaneTrack.value;
          trackSrc.setData({
            type: 'FeatureCollection',
            features: track
              ? [
                  {
                    type: 'Feature',
                    geometry: { type: 'LineString', coordinates: track },
                    properties: {},
                  },
                ]
              : [],
          });
        }

        const falloutSrc = map.getSource('fallout-plume');
        if (falloutSrc) {
          falloutSrc.setData(
            simulation.value.type === 'nuclear'
              ? computeFalloutPlume(
                  epi.lat,
                  epi.lng,
                  simulation.value.severity,
                  simulation.value.progress,
                  windBearing.value
                )
              : { type: 'FeatureCollection', features: [] }
          );
        }

        // Zona de destrucción / escombros / cráter visible en el suelo
        const scarSrc = map.getSource('damage-scars');
        if (scarSrc) {
          const showDamage = simulation.value.isPlaying || postDisasterMode.value;
          const isWater = simulation.value.type === 'flood' || simulation.value.type === 'tsunami';
          if (showDamage && !isWater) {
            const p = postDisasterMode.value ? 1 : simulation.value.progress;
            const rCore = Math.max(0.4, Math.min(8, maxRadiusKm.value * 0.12) * p);
            const rMid = Math.max(0.9, Math.min(18, maxRadiusKm.value * 0.25) * p);
            const cCore = turf.circle([epi.lng, epi.lat], rCore, { steps: 48, units: 'kilometers' });
            cCore.properties = {
              color: simulation.value.type === 'nuclear' || simulation.value.type === 'wildfire' ? '#09090b' : '#7f1d1d',
              opacity: 0.62,
            };
            const cMid = turf.circle([epi.lng, epi.lat], rMid, { steps: 48, units: 'kilometers' });
            cMid.properties = {
              color: '#dc2626',
              opacity: 0.32,
            };
            scarSrc.setData({ type: 'FeatureCollection', features: [cMid, cCore] });
          } else {
            scarSrc.setData({ type: 'FeatureCollection', features: [] });
          }
        }

        if (map.getLayer('3d-buildings')) {
          const isWater = simulation.value.type === 'flood' || simulation.value.type === 'tsunami';
          const showDamage = simulation.value.isPlaying || postDisasterMode.value;

          if (showDamage && !isWater) {
            // Colores contrastados de destrucción real: negro quemado, rojo colapso y naranja daño
            map.setPaintProperty('3d-buildings', 'fill-extrusion-color', [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'render_height'], 12],
              0,
              '#1c1917',
              18,
              '#b91c1c',
              45,
              '#ef4444',
              90,
              '#f97316',
            ]);
          } else if (showDamage && isWater) {
            map.setPaintProperty('3d-buildings', 'fill-extrusion-color', [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'render_height'], 12],
              0,
              '#0369a1',
              25,
              '#0ea5e9',
              90,
              '#7dd3fc',
            ]);
          } else {
            map.setPaintProperty('3d-buildings', 'fill-extrusion-color', [
              'interpolate',
              ['linear'],
              ['coalesce', ['get', 'render_height'], 12],
              0,
              '#475569',
              35,
              '#94a3b8',
              120,
              '#cbd5e1',
            ]);
          }

          // Colapso desigual de edificios 3D para que se vea destrucción real (no uniforme)
          let heightExpr = ['coalesce', ['get', 'render_height'], ['get', 'height'], 14];
          if (!isWater && showDamage) {
            const p = postDisasterMode.value ? 1 : simulation.value.progress;
            const collapseRatio = Math.min(0.85, (postReport.value.collapsePct / 100) * p);
            const lowScale = Math.max(0.15, 1 - collapseRatio);
            const midScale = Math.max(0.28, 1 - collapseRatio * 0.78);
            heightExpr = [
              'case',
              ['>', ['coalesce', ['get', 'render_height'], 14], 35],
              ['*', ['coalesce', ['get', 'render_height'], ['get', 'height'], 14], lowScale],
              ['*', ['coalesce', ['get', 'render_height'], ['get', 'height'], 14], midScale],
            ];
          }

          map.setPaintProperty('3d-buildings', 'fill-extrusion-height', heightExpr);
        }
      }

      async function refreshTerrainFlood() {
        if (!map || !mapLoaded) return;
        if (!isWaterDisaster.value) {
          if (map.getLayer('terrain-flood-layer')) {
            map.setLayoutProperty('terrain-flood-layer', 'visibility', 'none');
          }
          return;
        }

        const reqId = ++floodRequestId;
        floodStatus.value = {
          loading: true,
          waterLevelM: waterLevelMeters.value,
          baseElevM: floodStatus.value.baseElevM,
        };

        const result = await generateTerrainFloodOverlay(
          selectedCity.value.lat,
          selectedCity.value.lng,
          waterLevelMeters.value,
          16
        );

        if (reqId !== floodRequestId || !map || !mapLoaded) return;

        if (!result) {
          floodStatus.value.loading = false;
          return;
        }

        floodStatus.value = {
          loading: false,
          waterLevelM: waterLevelMeters.value,
          baseElevM: result.baseElev,
        };

        const existingSrc = map.getSource('terrain-flood-source');
        if (existingSrc) {
          existingSrc.updateImage({
            url: result.url,
            coordinates: result.coordinates,
          });
        } else {
          map.addSource('terrain-flood-source', {
            type: 'image',
            url: result.url,
            coordinates: result.coordinates,
          });
          map.addLayer(
            {
              id: 'terrain-flood-layer',
              type: 'raster',
              source: 'terrain-flood-source',
              paint: {
                'raster-opacity': 0.88,
                'raster-fade-duration': 200,
              },
            },
            map.getLayer('3d-buildings') ? '3d-buildings' : undefined
          );
        }

        if (map.getLayer('terrain-flood-layer')) {
          map.setLayoutProperty('terrain-flood-layer', 'visibility', 'visible');
        }
      }

      function scheduleTerrainFlood() {
        if (floodTimer) clearTimeout(floodTimer);
        floodTimer = setTimeout(refreshTerrainFlood, 220);
      }

      function updateHistoricalLayer() {
        if (!map || !mapLoaded) return;
        const src = map.getSource('historical-disasters');
        if (!src) return;

        src.setData({
          type: 'FeatureCollection',
          features: showHistorical.value
            ? historicalDisasters.value.map((d) => ({
                type: 'Feature',
                geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
                properties: {
                  id: d.id,
                  name: d.name,
                  type: d.type,
                  year: d.year,
                },
              }))
            : [],
        });
      }

      function updateUsgsLayer() {
        if (!map || !mapLoaded) return;
        const src = map.getSource('usgs-earthquakes');
        if (!src) return;

        src.setData({
          type: 'FeatureCollection',
          features: showUsgs.value
            ? usgsEvents.value.map((ev) => ({
                type: 'Feature',
                geometry: {
                  type: 'Point',
                  coordinates: [ev.geometry.coordinates[0], ev.geometry.coordinates[1]],
                },
                properties: {
                  id: ev.id,
                  mag: ev.properties.mag,
                  place: ev.properties.place,
                },
              }))
            : [],
        });
      }

      function selectCity(city) {
        selectedCity.value = { ...city };
        simulation.value.isPlaying = false;
        simulation.value.progress = 1;
      }

      function setDisasterType(type) {
        const meta = DISASTER_META[type];
        simulation.value.type = type;
        simulation.value.severity = meta.defaultSeverity;
        simulation.value.sourceDisaster = null;
      }

      function togglePlay() {
        if (!simulation.value.isPlaying && simulation.value.progress >= 1) {
          simulation.value.progress = 0.05;
          postDisasterMode.value = false;
        }
        simulation.value.isPlaying = !simulation.value.isPlaying;

        if (simulation.value.isPlaying && map) {
          if (simulation.value.type === 'hurricane') {
            is3DView.value = false;
            map.flyTo({
              center: [selectedCity.value.lng, selectedCity.value.lat],
              zoom: 6.2,
              pitch: 52,
              bearing: -15,
              duration: 900,
              essential: true,
            });
          } else {
            is3DView.value = true;
            map.flyTo({
              center: [selectedCity.value.lng, selectedCity.value.lat],
              zoom: 14.2,
              pitch: 62,
              bearing: -25,
              duration: 1000,
              essential: true,
            });
          }
        }
      }

      function resetWave() {
        simulation.value.isPlaying = false;
        simulation.value.progress = 1;
        postDisasterMode.value = false;
        shakeStyle.value = {};
      }

      function toggle3DView() {
        if (!map) return;
        is3DView.value = !is3DView.value;
        map.flyTo({
          center: [selectedCity.value.lng, selectedCity.value.lat],
          zoom: is3DView.value ? 14.5 : 6.5,
          pitch: is3DView.value ? 60 : 35,
          bearing: is3DView.value ? -22 : 0,
          duration: 1200,
          essential: true,
        });
      }

      function toggleLang() {
        lang.value = lang.value === 'es' ? 'en' : 'es';
        document.title = window.AppI18n[lang.value].appTitle;
      }

      function selectMissile(missile) {
        selectedMissileId.value = missile.id;
        simulation.value.severity = missile.yieldMt;
      }

      function togglePostDisaster() {
        postDisasterMode.value = !postDisasterMode.value;
        if (postDisasterMode.value && map && map.getZoom() < 13.5) {
          is3DView.value = true;
          map.flyTo({
            center: [selectedCity.value.lng, selectedCity.value.lat],
            zoom: 14.8,
            pitch: 62,
            bearing: -25,
            duration: 1000,
            essential: true,
          });
        }
      }

      function setSeverityPreset(level) {
        const m = currentMeta.value;
        if (level === 'low') {
          simulation.value.severity = Number((m.minSeverity + (m.maxSeverity - m.minSeverity) * 0.2).toFixed(1));
        } else if (level === 'mid') {
          simulation.value.severity = Number((m.minSeverity + (m.maxSeverity - m.minSeverity) * 0.6).toFixed(1));
        } else {
          simulation.value.severity = m.maxSeverity;
        }
      }

      function replayAtOrigin(d) {
        selectedCity.value = {
          name: d.city,
          displayName: `${d.city}, ${d.country}`,
          lat: d.lat,
          lng: d.lng,
        };
        const meta = DISASTER_META[d.type];
        simulation.value = {
          type: d.type,
          severity: Math.min(meta.maxSeverity, Math.max(meta.minSeverity, d.magnitude)),
          depthKm: d.depthKm || 15,
          isPlaying: true,
          progress: 0.05,
          sourceDisaster: d,
        };
      }

      function simulateHereFromHistorical(d) {
        const meta = DISASTER_META[d.type];
        simulation.value = {
          type: d.type,
          severity: Math.min(meta.maxSeverity, Math.max(meta.minSeverity, d.magnitude)),
          depthKm: d.depthKm || 15,
          isPlaying: true,
          progress: 0.05,
          sourceDisaster: d,
        };
        tab.value = 'simulate';
      }

      async function handleSearchSubmit() {
        if (query.value.trim().length < 2) return;
        searching.value = true;
        searchError.value = '';
        try {
          const results = await searchCities(query.value);
          searchResults.value = results;
          if (results.length === 0) {
            searchError.value = t.value.noResults;
          }
        } catch {
          searchError.value = t.value.searchConnError;
        } finally {
          searching.value = false;
        }
      }

      function pickSearchResult(c) {
        selectCity(c);
        searchResults.value = [];
        query.value = '';
      }

      async function loadUsgs() {
        usgsLoading.value = true;
        try {
          usgsEvents.value = await fetchUsgsNearbyEarthquakes(
            selectedCity.value.lat,
            selectedCity.value.lng,
            450
          );
          showUsgs.value = true;
        } catch (err) {
          console.error(err);
        } finally {
          usgsLoading.value = false;
        }
      }

      function selectUsgsEvent(ev) {
        const [lng, lat, depth] = ev.geometry.coordinates;
        const mag = ev.properties.mag || 5.0;
        selectedCity.value = {
          name: ev.properties.place || 'Epicentro USGS',
          displayName: ev.properties.title,
          lat,
          lng,
        };
        simulation.value = {
          type: 'earthquake',
          severity: Math.min(9.5, Math.max(4.5, mag)),
          depthKm: Math.round(depth || 15),
          isPlaying: false,
          progress: 1,
          sourceDisaster: null,
        };
      }

      watch(
        () => simulation.value.isPlaying,
        (playing) => {
          if (animFrameId) cancelAnimationFrame(animFrameId);
          if (!playing) {
            shakeStyle.value = {};
            return;
          }

          let lastTime = performance.now();
          const tick = (now) => {
            const dt = (now - lastTime) / 1000;
            lastTime = now;
            if (!simulation.value.isPlaying) {
              shakeStyle.value = {};
              return;
            }

            const baseSpeed = simulation.value.type === 'hurricane' ? 0.22 : 0.34;
            const next = simulation.value.progress + dt * baseSpeed * playbackSpeed.value;
            if (next >= 1) {
              simulation.value.progress = 1;
              simulation.value.isPlaying = false;
              postDisasterMode.value = true;
              shakeStyle.value = {};
              return;
            }
            simulation.value.progress = next;

            const canShake = ['earthquake', 'volcano', 'tsunami', 'nuclear'].includes(simulation.value.type);
            if (canShake && next < 0.75) {
              const decay = 1 - next / 0.75;
              const amp = Math.min(9, (simulation.value.severity - 3.5) * 1.45) * decay;
              const dx = ((Math.random() - 0.5) * 2 * amp).toFixed(1);
              const dy = ((Math.random() - 0.5) * 2 * amp).toFixed(1);
              shakeStyle.value = {
                transform: `translate(${dx}px, ${dy}px) scale(1.015)`,
              };
            } else {
              shakeStyle.value = {};
            }

            animFrameId = requestAnimationFrame(tick);
          };
          animFrameId = requestAnimationFrame(tick);
        }
      );

      watch(
        () => [selectedCity.value.lat, selectedCity.value.lng],
        ([lat, lng]) => {
          if (marker) marker.setLngLat([lng, lat]);
          if (map) {
            map.flyTo({
              center: [lng, lat],
              zoom: is3DView.value ? 14.5 : simulation.value.type === 'hurricane' ? 6.2 : Math.max(map.getZoom(), 10.5),
              duration: 1100,
              essential: true,
            });
          }
          updateMapLayers();
          scheduleTerrainFlood();
        }
      );

      watch(
        () => [
          simulation.value.type,
          simulation.value.severity,
          simulation.value.depthKm,
          simulation.value.progress,
          simulation.value.isPlaying,
          postDisasterMode.value,
          showHeatmap.value,
          windBearing.value,
        ],
        updateMapLayers
      );

      watch(
        () => [simulation.value.type, simulation.value.severity],
        scheduleTerrainFlood
      );

      watch([historicalDisasters, showHistorical], updateHistoricalLayer);
      watch([usgsEvents, showUsgs], updateUsgsLayer);

      onMounted(() => {
        fetch('./data/historical_disasters.json')
          .then((res) => res.json())
          .then((data) => {
            historicalDisasters.value = data;
          })
          .catch((err) => console.error('Error cargando JSON histórico:', err));

        map = new maplibregl.Map({
          container: mapContainer.value,
          style: {
            version: 8,
            sources: {
              'esri-satellite': {
                type: 'raster',
                tiles: [
                  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
                ],
                tileSize: 256,
                attribution: 'Esri, Maxar, Earthstar Geographics',
              },
              'esri-labels': {
                type: 'raster',
                tiles: [
                  'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
                ],
                tileSize: 256,
                attribution: 'Esri',
              },
            },
            layers: [
              {
                id: 'satellite-layer',
                type: 'raster',
                source: 'esri-satellite',
              },
              {
                id: 'labels-layer',
                type: 'raster',
                source: 'esri-labels',
                paint: {
                  'raster-opacity': 0.9,
                },
              },
            ],
          },
          center: [selectedCity.value.lng, selectedCity.value.lat],
          zoom: 12.8,
          pitch: 52,
          bearing: -15,
          antialias: true,
        });

        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

        requestAnimationFrame(() => {
          if (map) map.resize();
        });

        if (typeof ResizeObserver !== 'undefined' && mapContainer.value) {
          resizeObserver = new ResizeObserver(() => {
            if (map) map.resize();
          });
          resizeObserver.observe(mapContainer.value);
        }

        const markerEl = document.createElement('div');
        markerEl.className = 'epicenter-marker';
        markerEl.style.borderColor = currentMeta.value.color;
        markerEl.style.setProperty('--pulse-color', currentMeta.value.color);

        marker = new maplibregl.Marker({ element: markerEl, draggable: true })
          .setLngLat([selectedCity.value.lng, selectedCity.value.lat])
          .addTo(map);

        marker.on('dragend', () => {
          const lngLat = marker.getLngLat();
          selectedCity.value = {
            name: `${lngLat.lat.toFixed(2)}°, ${lngLat.lng.toFixed(2)}°`,
            displayName: `Punto personalizado (${lngLat.lat.toFixed(3)}, ${lngLat.lng.toFixed(3)})`,
            lat: lngLat.lat,
            lng: lngLat.lng,
          };
        });

        map.on('load', () => {
          mapLoaded = true;

          map.setLight({
            anchor: 'viewport',
            color: '#ffffff',
            intensity: 0.65,
            position: [1.15, 210, 35],
          });

          map.addSource('impact-zones', {
            type: 'geojson',
            data: computeImpactZones(
              selectedCity.value.lat,
              selectedCity.value.lng,
              simulation.value.type,
              simulation.value.severity,
              simulation.value.depthKm,
              simulation.value.progress
            ),
          });

          map.addLayer({
            id: 'impact-zones-fill',
            type: 'fill',
            source: 'impact-zones',
            paint: {
              'fill-color': ['get', 'color'],
              'fill-opacity': ['get', 'opacity'],
            },
          });

          map.addLayer({
            id: 'impact-zones-outline',
            type: 'line',
            source: 'impact-zones',
            paint: {
              'line-color': ['get', 'color'],
              'line-width': 2,
              'line-opacity': 0.85,
            },
          });

          map.addSource('impact-heat', {
            type: 'geojson',
            data: computePopulationHeatPoints(
              selectedCity.value.lat,
              selectedCity.value.lng,
              simulation.value.type,
              simulation.value.severity,
              simulation.value.depthKm,
              simulation.value.progress
            ),
          });

          map.addLayer({
            id: 'impact-heat-layer',
            type: 'heatmap',
            source: 'impact-heat',
            paint: {
              'heatmap-weight': ['get', 'intensity'],
              'heatmap-intensity': 1.1,
              'heatmap-radius': 38,
              'heatmap-opacity': [
                'interpolate',
                ['linear'],
                ['zoom'],
                6,
                0.55,
                11,
                0.28,
                13.5,
                0.05,
              ],
              'heatmap-color': [
                'interpolate',
                ['linear'],
                ['heatmap-density'],
                0,
                'rgba(0,0,0,0)',
                0.25,
                'rgba(56, 189, 248, 0.45)',
                0.5,
                'rgba(234, 179, 8, 0.65)',
                0.75,
                'rgba(249, 115, 22, 0.8)',
                1,
                'rgba(239, 68, 68, 0.95)',
              ],
            },
          });

          map.addSource('shockwave-ring', {
            type: 'geojson',
            data: computeShockwaveRing(
              selectedCity.value.lat,
              selectedCity.value.lng,
              simulation.value.type,
              simulation.value.severity,
              simulation.value.depthKm,
              simulation.value.progress
            ),
          });

          map.addLayer({
            id: 'shockwave-outline',
            type: 'line',
            source: 'shockwave-ring',
            paint: {
              'line-color': '#ffffff',
              'line-width': 2.5,
              'line-opacity': 0.85,
              'line-dasharray': [2, 2],
            },
          });

          map.addSource('hurricane-track', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });

          map.addLayer({
            id: 'hurricane-track-line',
            type: 'line',
            source: 'hurricane-track',
            paint: {
              'line-color': '#22d3ee',
              'line-width': 3,
              'line-dasharray': [2, 2],
              'line-opacity': 0.9,
            },
          });

          // Nube de radiación / lluvia radiactiva (Fallout) por niveles de dosis
          map.addSource('fallout-plume', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });

          map.addLayer({
            id: 'fallout-plume-fill',
            type: 'fill',
            source: 'fallout-plume',
            paint: {
              'fill-color': ['coalesce', ['get', 'color'], '#a3e635'],
              'fill-opacity': ['coalesce', ['get', 'opacity'], 0.32],
            },
          });

          map.addLayer({
            id: 'fallout-plume-line',
            type: 'line',
            source: 'fallout-plume',
            paint: {
              'line-color': ['coalesce', ['get', 'color'], '#a3e635'],
              'line-width': 2,
              'line-dasharray': [3, 2],
              'line-opacity': 0.85,
            },
          });

          // Cicatrices de cráter / quemaduras / escombros en el suelo
          map.addSource('damage-scars', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });

          map.addLayer({
            id: 'damage-scars-fill',
            type: 'fill',
            source: 'damage-scars',
            paint: {
              'fill-color': ['get', 'color'],
              'fill-opacity': ['get', 'opacity'],
            },
          });

          map.addSource('openfreemap-buildings', {
            type: 'vector',
            url: 'https://tiles.openfreemap.org/planet',
          });

          map.addLayer({
            id: '3d-buildings',
            source: 'openfreemap-buildings',
            'source-layer': 'building',
            type: 'fill-extrusion',
            minzoom: 12,
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 12],
                0,
                '#475569',
                35,
                '#64748b',
                140,
                '#94a3b8',
              ],
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 14],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
              'fill-extrusion-opacity': 0.92,
            },
          });

          // Capa WebGL Three.js con Shaders GLSL reales (Agua Gerstner, Fuego FBM, Espiral, Ondas)
          map.addLayer(
            createThreeDisasterLayer(() => ({
              lat: activeEpicenter.value.lat,
              lng: activeEpicenter.value.lng,
              type: simulation.value.type,
              severity: simulation.value.severity,
              progress: simulation.value.progress,
              isPlaying: simulation.value.isPlaying,
              windBearing: windBearing.value,
            }))
          );

          map.addSource('usgs-earthquakes', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });

          map.addLayer({
            id: 'usgs-points',
            type: 'circle',
            source: 'usgs-earthquakes',
            paint: {
              'circle-radius': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'mag'], 4.5],
                4.5,
                4,
                8.5,
                11,
              ],
              'circle-color': '#fbbf24',
              'circle-opacity': 0.75,
              'circle-stroke-width': 1,
              'circle-stroke-color': '#0f172a',
            },
          });

          map.addSource('historical-disasters', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] },
          });

          map.addLayer({
            id: 'historical-points',
            type: 'circle',
            source: 'historical-disasters',
            paint: {
              'circle-radius': 7,
              'circle-color': [
                'match',
                ['get', 'type'],
                'earthquake',
                DISASTER_META.earthquake.color,
                'hurricane',
                DISASTER_META.hurricane.color,
                'tsunami',
                DISASTER_META.tsunami.color,
                'volcano',
                DISASTER_META.volcano.color,
                'flood',
                DISASTER_META.flood.color,
                'wildfire',
                DISASTER_META.wildfire.color,
                '#94a3b8',
              ],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#f8fafc',
            },
          });

          map.on('mouseenter', 'historical-points', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', 'historical-points', () => {
            map.getCanvas().style.cursor = '';
          });

          map.on('click', 'historical-points', (e) => {
            const feature = e.features && e.features[0];
            if (!feature) return;
            const id = feature.properties && feature.properties.id;
            const found = historicalDisasters.value.find((d) => d.id === id);
            if (found) {
              replayAtOrigin(found);
              new maplibregl.Popup({ closeButton: true, maxWidth: '280px' })
                .setLngLat([found.lng, found.lat])
                .setHTML(
                  `<div style="font-size:13px;line-height:1.4">
                    <div style="font-weight:700;margin-bottom:4px">${found.name} (${found.year})</div>
                    <div style="color:#94a3b8;font-size:11px;margin-bottom:6px">${found.city}, ${found.country} · <b>${found.magnitudeLabel}</b></div>
                    <div style="font-size:12px">${found.summary}</div>
                  </div>`
                )
                .addTo(map);
            }
          });

          map.on('click', (e) => {
            const hits = map.queryRenderedFeatures(e.point, {
              layers: ['historical-points'],
            });
            if (hits.length > 0) return;
            selectedCity.value = {
              name: `${e.lngLat.lat.toFixed(2)}°, ${e.lngLat.lng.toFixed(2)}°`,
              displayName: `Punto personalizado (${e.lngLat.lat.toFixed(3)}, ${e.lngLat.lng.toFixed(3)})`,
              lat: e.lngLat.lat,
              lng: e.lngLat.lng,
            };
          });

          updateHistoricalLayer();
          updateUsgsLayer();
          updateMapLayers();
          scheduleTerrainFlood();
        });
      });

      onBeforeUnmount(() => {
        if (animFrameId) cancelAnimationFrame(animFrameId);
        if (floodTimer) clearTimeout(floodTimer);
        if (resizeObserver) {
          resizeObserver.disconnect();
          resizeObserver = null;
        }
        if (map) {
          map.remove();
          map = null;
        }
      });

      return {
        mapContainer,
        shakeStyle,
        lang,
        t,
        toggleLang,
        DISASTER_META,
        URBAN_PROFILES,
        RESILIENCE_PROFILES,
        NUCLEAR_MISSILES,
        PRESET_CITIES,
        selectedCity,
        urbanProfile,
        resilienceProfile,
        selectedMissileId,
        windBearing,
        historicalDisasters,
        usgsEvents,
        usgsLoading,
        showHistorical,
        showUsgs,
        showHeatmap,
        postDisasterMode,
        is3DView,
        sidebarOpen,
        playbackSpeed,
        isWaterDisaster,
        waterLevelMeters,
        floodStatus,
        tab,
        query,
        searchResults,
        searching,
        searchError,
        historyFilter,
        simulation,
        currentMeta,
        maxRadiusKm,
        affectedAreaKm2,
        intensityText,
        survivalStats,
        survivalGaugeDash,
        postReport,
        nearestHistorical,
        filteredHistorical,
        selectMissile,
        togglePostDisaster,
        setSeverityPreset,
        selectCity,
        setDisasterType,
        togglePlay,
        resetWave,
        toggle3DView,
        replayAtOrigin,
        simulateHereFromHistorical,
        handleSearchSubmit,
        pickSearchResult,
        loadUsgs,
        selectUsgsEvent,
      };
    },
  }).mount('#app');
})();
