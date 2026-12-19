export type SceneState = {
  camera: { value: number };
  reveal: { value: number };
  title: { value: number };
  lights: number[];
};

export const initialSceneState = (): SceneState => ({
  camera: { value: 0 },
  reveal: { value: 0 },
  title: { value: 0 },
  lights: [0, 0, 0, 0, 0, 0],
});
