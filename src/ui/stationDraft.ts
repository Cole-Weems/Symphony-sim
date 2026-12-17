import { STATION_DRAFT_KEY } from '../storageKeys';
import { validRoutine, type Step } from '../station';
import { GAME_IDS, type GameId } from '../games/types';

export interface StationDraft {
  steps: Step[];
  battery: number;
}
export function readStationDrafts(raw: string | null): Partial<Record<GameId, StationDraft>> {
  try {
    const data = JSON.parse(raw ?? '{}');
    if (data?.version !== 1) return {};
    return Object.fromEntries(
      GAME_IDS.flatMap((id) => {
        const d = data.drafts?.[id];
        return d && validRoutine(d.steps) && [10.8, 12.8].includes(d.battery)
          ? [[id, { steps: d.steps.map((step: Step) => ({ ...step })), battery: d.battery }]]
          : [];
      }),
    );
  } catch {
    return {};
  }
}
export function loadStationDraft(game: GameId): StationDraft {
  try {
    return readStationDrafts(localStorage.getItem(STATION_DRAFT_KEY))[game] ?? { steps: [], battery: 12.8 };
  } catch {
    return { steps: [], battery: 12.8 };
  }
}
export function saveStationDraft(game: GameId, draft: StationDraft): boolean {
  if (!validRoutine(draft.steps) || ![10.8, 12.8].includes(draft.battery)) return false;
  try {
    const drafts = readStationDrafts(localStorage.getItem(STATION_DRAFT_KEY));
    localStorage.setItem(
      STATION_DRAFT_KEY,
      JSON.stringify({ version: 1, drafts: { ...drafts, [game]: draft } }),
    );
    return true;
  } catch {
    return false;
  }
}
