const defaults=['gallery','videos','events'];
export function mediaOrderFrom(value) {
  return Array.isArray(value) && value.length===3 && defaults.every(key=>value.includes(key))
    ? [...value] : [...defaults];
}
export const mediaLabels={gallery:'Galeries photos',videos:'Vidéos',events:'Événements'};
export const mediaAnchors={gallery:'galerie',videos:'videos',events:'evenements'};
