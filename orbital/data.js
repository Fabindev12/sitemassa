export function normalize(data) {
  if (!Array.isArray(data.results)) throw new Error('Resposta inválida');
  return data.results.filter(launch => Number.isFinite(Date.parse(launch.net))).map(launch => ({
    id: launch.id,
    name: launch.name.split(' | ').at(-1),
    rocket: launch.name.split(' | ')[0],
    agency: launch.launch_service_provider?.name ?? 'Agência a confirmar',
    date: launch.net,
    precision: launch.net_precision?.abbrev,
    status: launch.status?.abbrev,
    pad: launch.pad?.name,
    location: launch.pad?.location?.name ?? 'Local a confirmar',
    image: launch.image?.thumbnail_url,
    description: launch.mission?.description,
    orbit: launch.mission?.orbit?.name,
    missionType: launch.mission?.type
  }));
}
