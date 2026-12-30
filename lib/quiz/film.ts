// Times in seconds on the same timeline as galerie.mp3 and tribunes.mp3.
export const film = { clues: [1.73, 3.78, 5.83], impact: 10, duration: 16, stat: (i: number) => 11.1 + i * .48 };
export const scoreId = "galerie";
export const loopId = "sillage";
export const crowdId = "tribunes";
export const scores = [scoreId, "arena", "club"];
export const loops = [loopId, "arena-idle", "club-idle"];
export const streakCues = ["streak1", "streak2", "streak3", "streak4"] as const;
export const filmAssets = [...scores, ...loops, crowdId, ...streakCues];
export const cues = [
  film,
  { ...film, clues:[2,4,6], stat:(i:number)=>10.75+i*.75 },
  { ...film, clues:[1.5,3.5,5.5], stat:(i:number)=>11+i*.5 },
];
