export type SceneElement =
  | {
      type: 'narration';
      content: string;
    }
  | {
      type: 'dialogue';
      characterId: string;
      content: string;
    };

export interface Scene {
  id: string;
  characterIds: string[];
  elements: SceneElement[];
}

export const SCENE_MIN_TURNS = 8;
export const SCENE_MAX_TURNS = 12;
