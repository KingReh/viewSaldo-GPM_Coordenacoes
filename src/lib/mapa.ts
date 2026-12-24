/** Endereços de mapa de um ponto. Nenhum exige chave de API. */
export interface Ponto { lat: number; lng: number }

/** Metade da área mostrada, em graus: algumas quadras em volta do ponto. */
const MARGEM = { lat: 0.002, lng: 0.004 };

/** Mapa do OpenStreetMap para incorporar, com o ponto marcado no centro. */
export function urlMapa({ lat, lng }: Ponto): string {
  const area = [lng - MARGEM.lng, lat - MARGEM.lat, lng + MARGEM.lng, lat + MARGEM.lat].map((v) => v.toFixed(6));
  const busca = new URLSearchParams({ bbox: area.join(','), layer: 'mapnik', marker: `${lat},${lng}` });
  return `https://www.openstreetmap.org/export/embed.html?${busca}`;
}

export const linkGoogleMaps = ({ lat, lng }: Ponto) =>
  `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${lat},${lng}` })}`;

/** Rota até o ponto. A origem fica por conta do Google Maps: a localização do aparelho não vai no endereço. */
export const linkRota = ({ lat, lng }: Ponto) =>
  `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: `${lat},${lng}` })}`;
