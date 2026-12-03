// Episode & program helpers (multi-program: 'podcast' | 'almashy').
export type EpisodeProgram = 'podcast' | 'almashy';

const ORDINALS = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر'];

export function episodeProgram(ep: any): EpisodeProgram {
  return ep?.program === 'almashy' ? 'almashy' : 'podcast';
}

export function episodeSeason(ep: any): number {
  return Number(ep?.season) || 1;
}

export function episodeNumber(ep: any): number {
  return Number(ep?.episode_number) || Number(ep?.id ?? ep?._id) || 1;
}

export function programName(program: EpisodeProgram): string {
  return program === 'almashy' ? 'فيزيوهاية ع الماشي' : 'ليه فيزيو؟';
}

/** "الموسم الثاني" */
export function seasonName(season: number): string {
  return `الموسم ${ORDINALS[season] || season}`;
}

/** Short corner badge prefix ("ع الماشي ⚡" or "م2") */
export function episodeShortPrefix(ep: any): string {
  return episodeProgram(ep) === 'almashy' ? 'ع الماشي ⚡' : `م${episodeSeason(ep)}`;
}

/** Detail header badge prefix ("فيزيوهاية ع الماشي ⚡" or "الموسم الثاني") */
export function episodeHeaderPrefix(ep: any): string {
  return episodeProgram(ep) === 'almashy' ? 'فيزيوهاية ع الماشي ⚡' : seasonName(episodeSeason(ep));
}

/** Full label: "فيزيوهاية ع الماشي · الحلقة 1" or "الموسم 2 · الحلقة 1" */
export function episodeLabel(ep: any): string {
  if (episodeProgram(ep) === 'almashy') {
    return `فيزيوهاية ع الماشي · الحلقة ${episodeNumber(ep)}`;
  }
  return `الموسم ${episodeSeason(ep)} · الحلقة ${episodeNumber(ep)}`;
}

/** Seasons newest first, episodes newest first inside each season */
export function groupBySeason<T>(episodes: T[]): { season: number; episodes: T[] }[] {
  const map = new Map<number, T[]>();
  for (const ep of episodes) {
    const s = episodeSeason(ep);
    if (!map.has(s)) map.set(s, []);
    map.get(s)!.push(ep);
  }
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([season, eps]) => ({ season, episodes: eps.sort((a, b) => episodeNumber(b) - episodeNumber(a)) }));
}

export interface EpisodeGroup<T> {
  key: string;
  program: EpisodeProgram;
  season: number;
  label: string;
  episodes: T[];
  latestId: number;
}

/** Group by (program, season), sorted by latest activity descending. */
export function groupEpisodes<T extends { id?: number; _id?: number }>(episodes: T[]): EpisodeGroup<T>[] {
  const map = new Map<string, EpisodeGroup<T>>();
  for (const ep of episodes) {
    const program = episodeProgram(ep);
    const season = episodeSeason(ep);
    const key = `${program}:${season}`;
    const idVal = Number(ep?.id ?? ep?._id) || 0;
    let group = map.get(key);
    if (!group) {
      const label = program === 'almashy'
        ? (season > 1 ? `فيزيوهاية ع الماشي ⚡ · م${season}` : 'فيزيوهاية ع الماشي ⚡')
        : seasonName(season);
      group = { key, program, season, label, episodes: [], latestId: idVal };
      map.set(key, group);
    }
    group.episodes.push(ep);
    if (idVal > group.latestId) group.latestId = idVal;
  }
  return [...map.values()]
    .map((g) => ({
      ...g,
      episodes: [...g.episodes].sort((a, b) => episodeNumber(b) - episodeNumber(a)),
    }))
    .sort((a, b) => b.latestId - a.latestId);
}
