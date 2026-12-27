(function (global) {
  function lng2tile(lon, zoom) {
    return Math.floor(((lon + 180) / 360) * Math.pow(2, zoom));
  }

  function lat2tile(lat, zoom) {
    const rad = (lat * Math.PI) / 180;
    return Math.floor(
      ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
        Math.pow(2, zoom)
    );
  }

  function tile2lng(x, z) {
    return (x / Math.pow(2, z)) * 360 - 180;
  }

  function tile2lat(y, z) {
    const n = Math.PI - (2 * Math.PI * y) / Math.pow(2, z);
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  }

  function loadTileImage(z, x, y) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve({ img, x, y });
      img.onerror = () => resolve(null);
      img.src = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
    });
  }

  /**
   * Genera un overlay de inundación/tsunami basado en altitud real (AWS Terrarium DEM).
   * Pinta únicamente las zonas cuya elevación está por debajo de `waterLevelMeters`
   * (respetando montañas, cerros y zonas altas).
   */
  async function generateTerrainFloodOverlay(lat, lng, waterLevelMeters, radiusKm) {
    const zoom = 12;
    const deltaLat = (radiusKm || 16) / 111;
    const deltaLng = (radiusKm || 16) / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));

    const minX = lng2tile(lng - deltaLng, zoom);
    const maxX = lng2tile(lng + deltaLng, zoom);
    const minY = lat2tile(lat + deltaLat, zoom);
    const maxY = lat2tile(lat - deltaLat, zoom);

    // Limitar a máximo 4x4 tiles para mantener fluidez instantánea
    const cols = Math.min(4, maxX - minX + 1);
    const rows = Math.min(4, maxY - minY + 1);
    const tileSize = 256;

    const tasks = [];
    for (let dx = 0; dx < cols; dx++) {
      for (let dy = 0; dy < rows; dy++) {
        tasks.push(loadTileImage(zoom, minX + dx, minY + dy));
      }
    }

    const loaded = await Promise.all(tasks);
    const validTiles = loaded.filter(Boolean);
    if (validTiles.length === 0) return null;

    const width = cols * tileSize;
    const height = rows * tileSize;

    const demCanvas = document.createElement('canvas');
    demCanvas.width = width;
    demCanvas.height = height;
    const demCtx = demCanvas.getContext('2d', { willReadFrequently: true });

    for (const t of validTiles) {
      demCtx.drawImage(t.img, (t.x - minX) * tileSize, (t.y - minY) * tileSize);
    }

    const imgData = demCtx.getImageData(0, 0, width, height);
    const px = imgData.data;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const outCtx = outCanvas.getContext('2d');
    const outData = outCtx.createImageData(width, height);
    const out = outData.data;

    // Encontrar elevación mínima en tierra cercana para inundaciones en ciudades interiores (ej. CDMX)
    let minLandElev = Infinity;
    for (let i = 0; i < px.length; i += 16) {
      const elev = px[i] * 256 + px[i + 1] + px[i + 2] / 256 - 32768;
      if (elev > 0.5 && elev < minLandElev) {
        minLandElev = elev;
      }
    }
    // Si es ciudad costera (elevación mínima cerca de 0), usar nivel del mar (0 m);
    // si es ciudad de altiplano (> 150 m), inundar desde la cota baja local.
    const baseElev = minLandElev > 150 && minLandElev < 5000 ? minLandElev : 0;
    const threshold = baseElev + waterLevelMeters;

    for (let i = 0; i < px.length; i += 4) {
      const elev = px[i] * 256 + px[i + 1] + px[i + 2] / 256 - 32768;
      // Ignorar mar abierto (<= 0.1 m) para resaltar solo tierra inundada
      if (elev > 0.1 && elev <= threshold) {
        const depth = threshold - elev;
        const ratio = Math.min(1, depth / Math.max(1, waterLevelMeters));
        // Azul agua realista: más claro en la orilla, más profundo en zonas bajas
        out[i] = Math.round(56 - ratio * 42); // R
        out[i + 1] = Math.round(189 - ratio * 84); // G
        out[i + 2] = Math.round(248 - ratio * 35); // B
        out[i + 3] = Math.round(95 + ratio * 95); // Alpha
      } else {
        out[i + 3] = 0;
      }
    }

    outCtx.putImageData(outData, 0, 0);

    // Suavizar bordes de píxeles para que el agua se vea natural al hacer zoom
    const smoothCanvas = document.createElement('canvas');
    smoothCanvas.width = width;
    smoothCanvas.height = height;
    const smoothCtx = smoothCanvas.getContext('2d');
    smoothCtx.imageSmoothingEnabled = true;
    smoothCtx.imageSmoothingQuality = 'high';
    smoothCtx.filter = 'blur(1.6px)';
    smoothCtx.drawImage(outCanvas, 0, 0);

    const west = tile2lng(minX, zoom);
    const east = tile2lng(minX + cols, zoom);
    const north = tile2lat(minY, zoom);
    const south = tile2lat(minY + rows, zoom);

    return {
      url: smoothCanvas.toDataURL('image/png'),
      coordinates: [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ],
      baseElev: Math.round(baseElev),
    };
  }

  global.TerrainFlood = {
    generateTerrainFloodOverlay,
  };
})(window);
