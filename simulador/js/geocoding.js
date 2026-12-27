(function (global) {
  const PRESET_CITIES = [
    { name: 'Ciudad de México', displayName: 'Ciudad de México, México', lat: 19.4326, lng: -99.1332 },
    { name: 'Tokio', displayName: 'Tokio, Japón', lat: 35.6762, lng: 139.6503 },
    { name: 'Santiago', displayName: 'Santiago, Chile', lat: -33.4489, lng: -70.6693 },
    { name: 'Miami', displayName: 'Miami, Estados Unidos', lat: 25.7617, lng: -80.1918 },
    { name: 'Estambul', displayName: 'Estambul, Turquía', lat: 41.0082, lng: 28.9784 },
    { name: 'Manila', displayName: 'Manila, Filipinas', lat: 14.5995, lng: 120.9842 },
  ];

  async function searchCities(query) {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', trimmed);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '6');
    url.searchParams.set('accept-language', 'es');

    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      throw new Error('No se pudo consultar Nominatim.');
    }

    const data = await res.json();
    return data.map((item) => ({
      name: item.name || item.display_name.split(',')[0],
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  }

  async function fetchUsgsNearbyEarthquakes(lat, lng, maxRadiusKm) {
    const url = new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
    url.searchParams.set('format', 'geojson');
    url.searchParams.set('latitude', lat.toFixed(4));
    url.searchParams.set('longitude', lng.toFixed(4));
    url.searchParams.set('maxradiuskm', String(maxRadiusKm || 450));
    url.searchParams.set('minmagnitude', '4.5');
    url.searchParams.set('starttime', '1970-01-01');
    url.searchParams.set('orderby', 'magnitude');
    url.searchParams.set('limit', '20');

    const res = await fetch(url.toString());
    if (!res.ok) {
      throw new Error('No se pudieron obtener registros del USGS.');
    }

    const data = await res.json();
    return data.features || [];
  }

  global.GeocodingService = {
    PRESET_CITIES,
    searchCities,
    fetchUsgsNearbyEarthquakes,
  };
})(window);
