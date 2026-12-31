import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { demoBank } from "@/lib/quiz/demo";
import { displayData } from "@/lib/quiz/display";
import { newGame, play, projectTime, RuleError } from "@/lib/quiz/engine";
import { bankSchema, commandSchema, type Command, type Round } from "@/lib/quiz/model";
import { duration, elapsed, zoneAt } from "@/lib/quiz/time";
import { validWave, wave } from "@/lib/quiz/wave";
import { mergeSection, sections } from "@/lib/quiz/imports";

function studio(round: Round) {
  let bank = demoBank();
  let game = newGame(bank);
  let now = 1_798_500_000_000;
  function send(command: Exclude<Command, { type: "undo" }>) {
    const parsed = commandSchema.parse(command);
    assert.ok(parsed.type !== "undo");
    const result = play(bank, game, parsed, now);
    bank = result.bank;
    game = result.game;
  }
  send({ type: "round", round });
  send({ type: "scene", scene: "play" });
  return { send, advance: (ms: number) => { now += ms; },
    get bank() { return bank; }, get game() { return game; }, get now() { return now; },
    screen: () => displayData(bank, projectTime(game, bank, now)),
  };
}

test("banque complète, trois questions par personne et 31 paires uniques", () => {
  const b = demoBank();
  assert.equal(b.themes.length, 31);
  assert.equal(b.players[0].questions.length, 3);
  assert.equal(bankSchema.safeParse({ ...b, themes: b.themes.slice(1) }).success, false);
  b.themes[5].questions[1].answer = "Autre";
  assert.equal(bankSchema.safeParse(b).success, false);
  assert.equal(commandSchema.safeParse({ type: "judge", correct: true, points: 999 }).success, false);
});

test("les drapeaux ne se dévoilent qu’avec leur question et ne donnent pas la réponse", () => {
  const t = studio(2);
  const bank = structuredClone(t.bank);
  const [main, reserve] = bank.themes[0].questions;
  assert.throws(() => bankSchema.parse({ ...bank, themes: bank.themes.map(theme =>
    ({ ...theme, questions: [{ ...main, visual: "../secret" }, reserve] })) }));
  main.visual = "01";
  reserve.visual = "02";
  t.send({ type: "save", bank });
  t.send({ type: "assign", index: 0, player: "p-1", giver: null });
  for (const visual of ["01", "02"]) {
    if (visual === "02") t.send({ type: "swap" });
    assert.equal(t.screen().question, null);
    t.send({ type: "reveal" });
    assert.equal(t.screen().question?.visual, visual);
    assert.equal(t.screen().question?.answer, null);
    assert.match(readFileSync(`public/quiz/indice-${visual}.svg`, "utf8"), /<svg/);
  }
});

test("présentations, réponses cachées puis révélées, trois modes, protection du double score", () => {
  const t = studio(1);
  t.send({ type: "present", player: "p-1" });
  for (const slot of [0, 1, 2] as const) {
    t.send({ type: "pick", slot });
    assert.equal(t.screen().question, null);
    t.send({ type: "reveal" });
    t.send({ type: "mode", mode: slot });
    assert.equal(t.screen().question?.answer, null);
    assert.deepEqual(t.screen().question?.options, []);
    if (slot !== 2) t.send({ type: "choices" });
    else assert.throws(() => t.send({ type: "choices" }), RuleError);
    assert.equal(t.screen().question?.options.length, [2, 4, 0][slot]);
    t.send({ type: "judge", correct: slot !== 1 });
    assert.equal(t.screen().question?.answer, null);
    assert.throws(() => t.send({ type: "judge", correct: true }), RuleError);
    t.send({ type: "solution" });
    assert.equal(t.screen().question?.answer, t.bank.players[0].questions[slot].answer);
    assert.throws(() => t.send({ type: "pick", slot }), RuleError);
  }
  assert.equal(t.game.scores["p-1"], 6);
  t.send({ type: "score", player: "p-1", delta: -2, final: false });
  assert.equal(t.game.scores["p-1"], 4);
});

test("donneur, changement irréversible, plafond de jokers et transfert", () => {
  const t = studio(2);
  const grant = { type: "assign", index: 0, player: "p-1", giver: "p-2" } as const;
  assert.throws(() => t.send({ ...grant, giver: grant.player }), RuleError);
  t.send(grant);
  assert.equal(JSON.stringify(t.screen()).includes(t.bank.themes[0].questions[0].text), false);
  t.send({ type: "reveal" });
  t.send({ type: "swap" });
  assert.equal(t.screen().question, null);
  t.send({ type: "reveal" });
  assert.equal(t.screen().question?.text, t.bank.themes[0].questions[1].text);
  assert.throws(() => t.send({ type: "swap" }), RuleError);
  assert.throws(() => t.send({ type: "double" }), RuleError);
  t.send({ type: "mode", mode: 0 });
  t.send({ type: "judge", correct: false });
  t.send({ type: "close" });
  assert.equal(t.game.scores["p-2"], 3);
  assert.deepEqual(t.game.board.used["p-2"], [1, 0, 0]);
  assert.deepEqual(t.game.board.used["p-1"], [0, 1, 0]);
  assert.throws(() => t.send({ ...grant, index: 2 }), RuleError);
  assert.throws(() => t.send({ ...grant, giver: null }), RuleError);
});

test("deuxième chance cumulable et montant configurable sur le second échec", () => {
  for (const correct of [true, false]) {
    const t = studio(2);
    const bank = structuredClone(t.bank);
    bank.rules.secondTransfer = 2;
    t.send({ type: "save", bank });
    t.send({ type: "assign", index: 3, player: "p-2", giver: "p-1" });
    t.send({ type: "reveal" });
    t.send({ type: "mode", mode: 2 });
    t.send({ type: "judge", correct: true });
    t.send({ type: "double" });
    assert.throws(() => t.send({ type: "close" }), RuleError);
    t.send({ type: "reserve" });
    t.send({ type: "reveal" });
    t.send({ type: "mode", mode: 1 });
    t.send({ type: "judge", correct });
    t.send({ type: "close" });
    assert.equal(t.game.scores["p-2"], correct ? 8 : 5);
    assert.equal(t.game.scores["p-1"], correct ? 0 : 2);
    assert.deepEqual(t.game.board.done, [3]);
  }
});

test("blind test, pas d’étape automatique, bonus indépendant, pas de double crédit", () => {
  const t = studio(3);
  t.send({ type: "song", song: 0 });
  t.send({ type: "timer", action: "start" });
  t.advance(40000);
  assert.equal(t.screen().music?.layer, 1);
  assert.equal(JSON.stringify(t.screen()).includes(t.bank.songs[0].artist), false);
  t.send({ type: "respond", player: "p-1" });
  t.send({ type: "track", title: false, artist: true });
  t.send({ type: "layer" });
  t.send({ type: "respond", player: "p-2" });
  assert.throws(() => t.send({ type: "track", title: true, artist: true }), RuleError);
  t.send({ type: "track", title: true, artist: false });
  assert.equal(t.game.scores["p-1"], 1);
  assert.equal(t.game.scores["p-2"], 4);
  t.send({ type: "pause" });
  t.advance(3000);
  t.send({ type: "resume" });
  assert.equal(elapsed(t.game.music.clock, t.now), 40000);
  t.send({ type: "timer", action: "restart" });
  assert.equal(elapsed(t.game.music.clock, t.now), 0);
  for (let i = 0; i < 3; i++) t.send({ type: "layer" });
  assert.throws(() => t.send({ type: "layer" }), RuleError);
  t.send({ type: "answerSong" });
  assert.equal(t.screen().music?.answer?.title, t.bank.songs[0].title);
  assert.equal(t.game.music.clock.started, null);
});

test("4 à la suite, touches répétées, passe, erreur et arrêt immédiat à quatre", () => {
  const t = studio(4);
  t.send({ type: "streakPlayer", player: "p-2" });
  t.send({ type: "chooseTopic", index: 1 });
  t.send({ type: "timer", action: "start" });
  assert.ok(!JSON.stringify(t.screen()).includes(t.bank.four.topics[1].oral[0].text));
  t.send({ type: "hit", hit: "good" });
  assert.throws(() => t.send({ type: "hit", hit: "good" }), RuleError);
  for (const hit of ["pass", "good", "wrong", "good", "good", "good", "good"] as const) {
    t.advance(400);
    t.send({ type: "hit", hit });
  }
  assert.equal(t.game.streak.current, 4);
  assert.equal(t.game.streak.clock.started, null);
  assert.equal(t.game.scores["p-2"], 10);
  assert.throws(() => t.send({ type: "timer", action: "finish" }), RuleError);
});

test("expiration après interruption, meilleur enchaînement conservé, attribution unique", () => {
  const t = studio(4);
  t.send({ type: "streakPlayer", player: "p-3" });
  t.send({ type: "chooseTopic", index: 1 });
  t.send({ type: "timer", action: "start" });
  for (const hit of ["good", "good", "wrong"] as const) {
    t.advance(500);
    t.send({ type: "hit", hit });
  }
  t.send({ type: "pause" });
  t.advance(50000);
  assert.equal(t.screen().streak?.finished, false);
  t.send({ type: "resume" });
  t.advance(38500);
  assert.equal(t.screen().streak?.finished, true);
  assert.equal(t.screen().players[2].score, 3);
  t.send({ type: "timer", action: "expire" });
  assert.equal(t.game.streak.results["p-3"], 2);
  assert.throws(() => t.send({ type: "timer", action: "expire" }), RuleError);
  assert.equal(t.game.scores["p-3"], 3);
});

test("finale, bornes des zones inégales, verrouillage du buzz et victoire séparée", () => {
  const t = studio(5);
  const b = structuredClone(t.bank);
  b.rules.zones = [2, 3, 5, 6];
  b.rules.target = 4;
  assert.equal(duration(b.rules.zones), 16000);
  assert.deepEqual([1999, 2000, 5000, 10000, 16000].map(ms => zoneAt(b.rules.zones, ms)), [4, 3, 2, 1, 0]);
  t.send({ type: "save", bank: b });
  t.send({ type: "pair", pair: ["p-1", "p-3"] });
  assert.ok(!JSON.stringify(t.screen()).includes(t.bank.final[0].text));
  t.send({ type: "timer", action: "start" });
  t.advance(1999);
  t.send({ type: "buzz", side: 1 });
  t.advance(30000);
  assert.equal(t.game.duel.locked, 4);
  assert.throws(() => t.send({ type: "buzz", side: 0 }), RuleError);
  t.send({ type: "decide", correct: true });
  assert.equal(t.game.scene, "winner");
  assert.equal(t.game.duel.winner, 1);
  assert.deepEqual(t.game.duel.scores, [0, 4]);
  assert.equal(t.game.scores["p-3"], 0);
  t.send({ type: "score", delta: -1, final: true, player: "p-3" });
  assert.equal(t.game.duel.winner, null);
});

test("mauvaise réponse en finale, transfert, reprise et expiration", () => {
  const t = studio(5);
  t.send({ type: "pair", pair: ["p-2", "p-4"] });
  t.send({ type: "timer", action: "start" });
  t.advance(5000);
  t.send({ type: "buzz", side: 0 });
  assert.equal(t.game.duel.locked, 3);
  t.send({ type: "decide", correct: false });
  assert.equal(t.game.duel.hand, 1);
  assert.equal(t.game.duel.buzz, null);
  t.send({ type: "timer", action: "start" });
  t.advance(15000);
  t.send({ type: "buzz", side: 1 });
  assert.equal(t.game.duel.last, "timeout");
  t.send({ type: "next" });
  assert.equal(t.game.duel.cursor, 1);
  assert.deepEqual(t.game.duel.scores, [0, 0]);
});

test("sauvegarde portable, restauration figée au temps d’export, références vérifiées", () => {
  const t = studio(4);
  t.send({ type: "streakPlayer", player: "p-1" });
  t.send({ type: "chooseTopic", index: 1 });
  t.send({ type: "timer", action: "start" });
  t.advance(5800);
  const snapshot = { format: "fraudes-quiz-v1", savedAt: t.now, bank: t.bank, game: t.game } as const;
  t.advance(500000);
  t.send({ type: "restore", snapshot });
  assert.equal(t.game.streak.clock.elapsed, 5800);
  assert.equal(t.game.streak.clock.started, null);
  assert.ok(t.game.paused);
  assert.throws(() => t.send({ type: "restore", snapshot: { ...snapshot, game: { ...t.game,
    streak: { ...t.game.streak, player: "p-404" } } } }), RuleError);
});

test("WAV normalisé, contrôle de taille et rejet des métadonnées", () => {
  const bytes = wave(new Float32Array(32000));
  assert.ok(validWave(bytes));
  assert.equal(validWave(bytes.slice(0, -2)), false);
  bytes[36] = 0;
  assert.equal(validWave(bytes), false);
});

test("les six modèles documentés sont reconnus et composables", () => {
  const demo = demoBank();
  let edited = demo;
  for (const section of ["candidats", "questions-manche-1", "themes", "musiques", "cartes", "4-a-la-suite"]) {
    const value = JSON.parse(readFileSync(`docs/quiz-modeles/${section}.json`, "utf8"));
    edited = mergeSection(edited, sections.parse(value));
  }
  assert.ok(bankSchema.safeParse(edited).success);
  assert.equal(edited.themes.length, 31);
  assert.equal(edited.songs[0].tracks, null);
  assert.equal(edited.players[0].cards?.classique.general, 88);
  assert.equal(demo.songs[0].tracks, "demo");
  assert.throws(() => mergeSection(demo, { section: "cartes", version: 1,
    players: [{ id: "p-absent", cards: edited.players[0].cards! }] }), /inconnu/);
  const t = studio(3);
  t.send({ type: "import", bank: edited });
  t.send({ type: "round", round: 3 });
  t.send({ type: "scene", scene: "play" });
  assert.throws(() => t.send({ type: "song", song: 0 }), RuleError);
  assert.ok(!JSON.stringify(t.screen()).includes(edited.songs[0].source!.files[0]));
});

test("annuler une sélection rend le thème et le joker avant diffusion", () => {
  const t = studio(2);
  const command = { type: "assign", index: 0, player: "p-2", giver: "p-1" } as const;
  t.send(command);
  assert.deepEqual(t.game.board.used["p-1"], [1, 0, 0]);
  t.send({ type: "cancelTheme" });
  assert.deepEqual(t.game.board.used["p-1"], [0, 0, 0]);
  assert.equal(t.game.board.turn, null);
  t.send(command);
  t.send({ type: "reveal" });
  assert.throws(() => t.send({ type: "cancelTheme" }), RuleError);
  const bank = structuredClone(t.bank);
  bank.themes[0].questions[0].text = "Autre énoncé";
  assert.throws(() => t.send({ type: "save", bank }), /antenne/);
});

test("restaurer une sauvegarde créée après le temps limite conserve le résultat", () => {
  const t = studio(4);
  t.send({ type: "streakPlayer", player: "p-2" });
  t.send({ type: "chooseTopic", index: 1 });
  t.send({ type: "timer", action: "start" });
  t.send({ type: "hit", hit: "good" });
  t.advance(45000);
  const snapshot = { format: "fraudes-quiz-v1", savedAt: t.now, bank: t.bank, game: t.game } as const;
  t.send({ type: "restore", snapshot });
  assert.equal(t.game.streak.results["p-2"], 1);
  assert.equal(t.game.scores["p-2"], 1);
  t.send({ type: "resume" });
  assert.equal(t.game.streak.clock.started, null);
  assert.throws(() => t.send({ type: "timer", action: "finish" }), RuleError);
});

test("choix privé du 4, verrouillage, réouverture et remise à zéro", () => {
  const t = studio(4);
  const mystery = t.bank.four.mystery;
  const topic = t.bank.four.topics[mystery];
  assert.equal(t.screen().selection?.topics.length,6);
  assert.ok(!JSON.stringify(t.screen()).includes(topic.name));
  t.send({ type:"streakPlayer", player:"p-1" });
  assert.throws(() => t.send({ type:"timer",action:"start" }), RuleError);
  t.send({ type:"chooseTopic", index:mystery });
  assert.equal(t.screen().streak?.theme,topic.name);
  assert.ok(!JSON.stringify(t.screen()).includes(topic.oral[0].text));
  t.send({ type:"timer",action:"start" });
  assert.throws(() => t.send({ type:"chooseTopic",index:0 }), RuleError);
  t.send({ type:"hit",hit:"good" });
  t.send({ type:"timer",action:"reset" });
  assert.equal(t.game.streak.topic,mystery);
  t.send({ type:"timer",action:"start" });
  t.send({ type:"hit",hit:"good" });
  t.send({ type:"timer",action:"finish" });
  t.send({ type:"streakPlayer",player:"p-2" });
  assert.equal(t.screen().selection?.topics[mystery].used,true);
  assert.throws(() => t.send({ type:"chooseTopic", index:mystery }),RuleError);
  t.send({ type:"freeTopic",index:mystery });
  assert.equal(t.game.scores["p-1"],1);
  assert.ok(!JSON.stringify(t.screen()).includes(topic.name));
  t.send({ type:"chooseTopic",index:mystery });
  assert.equal(t.game.streak.topic,mystery);
});

test("reprise de l’ancienne banque et du chrono sans perte des fiches", () => {
  const t = studio(4);
  const { four, ...base } = t.bank;
  const legacy = { ...base, players: base.players.map((p,i)=>({
    ...p, streakTheme:four.topics[i].name, oral:four.topics[i].oral,
  })) };
  const old = JSON.parse(JSON.stringify(t.game));
  delete old.card;
  delete old.revealed;
  delete old.mix;
  delete old.streak.used;
  delete old.streak.topic;
  old.streak.player = "p-2";
  old.streak.results = {"p-1":2};
  old.streak.clock.started = t.now;
  const restore = commandSchema.parse({ type:"restore",snapshot:{
    format:"fraudes-quiz-v1",game:old,bank:legacy,savedAt:t.now+4700,
  } });
  assert.ok(restore.type === "restore");
  t.send(restore);
  assert.deepEqual(t.bank.four.topics.slice(0,4),four.topics.slice(0,4));
  assert.equal(t.game.streak.topic,1);
  assert.equal(t.game.streak.used["p-1"],0);
  assert.equal(t.game.streak.clock.elapsed,4700);
  assert.equal(t.game.paused,true);
});

test("carte seule, commandes verrouillées et retour à la question", () => {
  const t = studio(1);
  const part = sections.parse(JSON.parse(readFileSync("docs/quiz-modeles/cartes.json","utf8")));
  t.send({type:"save",bank:mergeSection(t.bank,part)});
  t.send({type:"present",player:"p-1"});
  t.send({type:"pick",slot:0});
  t.send({type:"reveal"});
  const before = t.game;
  for (const variant of [2,0,1,1] as const) {
    t.send({type:"card",player:"p-1",variant});
    assert.equal(t.screen().question,null);
    assert.equal(t.screen().card?.variant,variant);
    assert.equal(t.screen().audio.effect?.id,["galerie","arena","club"][variant]);
    assert.equal(t.screen().audio.finale?.id,["sillage","arena-idle","club-idle"][variant]);
    assert.equal(t.screen().audio.crowd?.at,t.screen().card!.at+10000);
    assert.throws(()=> t.send({type:"round",round:3}),RuleError);
    assert.throws(()=> t.send({type:"score",player:"p-1",delta:5,final:false}),RuleError);
    t.send({type:"returnCard"});
    assert.equal(t.screen().question?.text,t.bank.players[0].questions[0].text);
  }
  assert.deepEqual(t.game.revealed,{"p-1":[2,0,1]});
  assert.deepEqual({...t.game,revealed:{}},before);
  t.send({type:"round",round:3});
  t.send({type:"scene",scene:"play"});
  t.send({type:"song",song:0});
  t.send({type:"timer",action:"start"});
  assert.throws(()=>t.send({type:"card",player:"p-1",variant:0}),RuleError);
});

test("son de finale arrêté au buzz, reprise synchronisée et victoire", () => {
  const t = studio(5);
  const bank = structuredClone(t.bank);
  bank.rules.target = 4;
  const sound = { id:"5f8e0439-6841-49f4-9bdd-1df5920647d1",name:"non-public.wav",ms:3000 };
  bank.sounds = { duel:sound, victory:sound };
  t.send({type:"save",bank});
  t.send({type:"pair",pair:["p-1","p-2"]});
  t.send({type:"timer",action:"start"});
  t.advance(800);
  assert.equal(t.screen().audio.countdown?.at,t.now-800);
  t.send({type:"timer",action:"pause"});
  assert.equal(t.screen().audio.countdown,null);
  t.advance(2000);
  t.send({type:"timer",action:"start"});
  assert.equal(t.screen().audio.countdown?.at,t.now-800);
  t.send({type:"buzz",side:0});
  assert.equal(t.screen().audio.countdown,null);
  t.send({type:"decide",correct:true});
  assert.equal(t.screen().audio.effect?.id,sound.id);
  assert.ok(!JSON.stringify(t.screen()).includes(sound.name));
});

test("mix exclusif, superposition des verdicts, chrono et blind test", () => {
  const t = studio(1);
  const bank = structuredClone(t.bank);
  const file = { id:"5f8e0439-6841-49f4-9bdd-1df5920647d1",name:"audio.wav",ms:5000 };
  bank.sounds = { ambience:file, intro:file, transition:file, entrance:file, suspense:file,
    good:file, wrong:file, streak:file, selection:file };
  t.send({type:"save",bank});
  t.send({type:"sound",key:"ambience"});
  const bed = t.screen().audio.bed;
  t.advance(800);
  t.send({type:"present",player:"p-1"});
  const entrance = t.screen().audio.effect;
  assert.ok(entrance);
  t.advance(600);
  t.send({type:"sound",key:"wrong"});
  assert.deepEqual(t.screen().audio.effect,entrance);
  assert.equal(t.screen().audio.accent?.at,t.now);
  t.send({type:"pick",slot:0});
  t.send({type:"reveal"});
  assert.equal(t.game.mix.effect?.key,"suspense");
  t.send({type:"mode",mode:2});
  t.send({type:"judge",correct:true});
  assert.equal(t.screen().audio.effect,null);
  assert.equal(t.game.mix.accent?.key,"good");
  assert.deepEqual(t.screen().audio.bed,bed);
  t.send({type:"round",round:3});
  assert.ok(t.screen().audio.effect);
  t.send({type:"scene",scene:"play"});
  assert.equal(t.screen().audio.bed,null);
  assert.equal(t.screen().audio.effect,null);
  t.send({type:"round",round:4});
  t.send({type:"scene",scene:"play"});
  t.send({type:"streakPlayer",player:"p-2"});
  t.send({type:"chooseTopic",index:2});
  t.send({type:"timer",action:"start"});
  const countdown = t.screen().audio.countdown;
  assert.ok(countdown);
  t.advance(850);
  t.send({type:"hit",hit:"good"});
  assert.deepEqual(t.screen().audio.countdown,countdown);
  assert.equal(t.screen().audio.accent?.at,t.now);
  assert.equal(t.screen().audio.effect,null);
  assert.equal(t.screen().audio.bed,null);
});

test("indices privés, carte synchronisée, saut, rejeu et coupure du mix", () => {
  const t = studio(1);
  const bank = mergeSection(t.bank,sections.parse(JSON.parse(readFileSync("docs/quiz-modeles/cartes.json","utf8"))));
  Object.assign(bank.players[0],{country:"FR",region:"Région de test",club:"Club fictif"});
  t.send({type:"save",bank});
  assert.ok(!JSON.stringify(t.screen()).includes("Club fictif"));
  t.send({type:"card",player:"p-1",variant:2});
  assert.equal(t.screen().card?.club,"Club fictif");
  assert.equal(t.screen().audio.effect?.at,t.now);
  assert.equal(t.screen().audio.crowd?.at,t.now+10000);
  assert.equal(t.screen().audio.finale?.at,t.now+16000);
  assert.ok(t.screen().audio.finale?.loop);
  t.advance(2200);
  t.send({type:"skipCard"});
  assert.ok(t.screen().card?.skipped);
  assert.equal(t.screen().audio.finale?.at,t.now);
  assert.equal(t.screen().audio.crowd,null);
  assert.equal(t.screen().audio.effect,null);
  t.advance(800);
  t.send({type:"card",player:"p-1",variant:2});
  assert.equal(t.screen().audio.effect?.at,t.now);
  assert.ok(!t.screen().card?.skipped);
  assert.equal(t.screen().audio.finale?.at,t.now+16000);
  t.send({type:"sound",key:null});
  assert.equal(t.screen().audio.crowd,null);
  assert.equal(t.screen().audio.effect,null);
  t.send({type:"returnCard"});
  assert.equal(t.screen().audio.finale,null);
  assert.deepEqual(t.game.revealed,{"p-1":[2]});
  t.send({type:"mix",settings:{auto:false}});
  t.send({type:"card",player:"p-1",variant:0});
  assert.equal(t.screen().audio.effect,null);
  assert.equal(t.screen().audio.crowd,null);
});

test("nouvelle partie relance le générique et conserve les réglages du mix", () => {
  const t = studio(1);
  const bank = structuredClone(t.bank);
  const file = { id:"5f8e0439-6841-49f4-9bdd-1df5920647d1",name:"audio.wav",ms:5000 };
  bank.sounds = { ambience:file, intro:file, good:file };
  t.send({type:"save",bank});
  t.send({type:"mix",settings:{master:62,music:51,effects:44,loop:false}});
  t.send({type:"sound",key:null});
  t.send({type:"sound",key:"ambience"});
  t.send({type:"sound",key:"good"});
  t.send({type:"reset"});
  const started = t.game.mix.effect;
  assert.deepEqual(t.game.mix,{
    master:62,music:51,effects:44,loop:false,auto:true,
    bed:null,accent:null,effect:{key:"intro",at:t.game.take},muteTimer:false,
  });
  assert.equal(t.screen().audio.effect?.id,file.id);
  t.send({type:"reset"});
  assert.ok(t.game.mix.effect!.at > started!.at);
  t.send({type:"mix",settings:{auto:false}});
  t.send({type:"reset"});
  assert.equal(t.screen().audio.effect,null);
  assert.equal(t.game.mix.auto,false);
  t.send({type:"mix",settings:{auto:true}});
  t.send({type:"save",bank:{...bank,sounds:{}}});
  t.send({type:"reset"});
  assert.equal(t.screen().audio.effect,null);
});

test("les passes reviennent en file et le dernier verdict clôt le passage", () => {
  const t = studio(4);
  t.send({type:"streakPlayer",player:"p-1"});
  t.send({type:"chooseTopic",index:0});
  t.send({type:"timer",action:"start"});
  const started = t.game.streak.clock.started;
  function hit(value: "good" | "wrong" | "pass") {
    t.advance(350);
    t.send({type:"hit",hit:value});
  }
  for (let i=0;i<10;i++) hit(i===1 || i===5 ? "pass" : "wrong");
  assert.deepEqual(t.game.streak.pending,[1,5]);
  hit("pass");
  assert.deepEqual(t.game.streak.pending,[5,1]);
  hit("good");
  assert.equal(t.screen().audio.accent?.id,"streak1");
  assert.equal(t.game.streak.clock.started,started);
  hit("wrong");
  assert.deepEqual(t.game.streak.pending,[]);
  assert.equal(t.game.streak.clock.started,null);
  assert.equal(t.game.streak.results["p-1"],1);
});

test("le présentateur garde ses cartes hors scores et hors sélection après export et import", () => {
  const t = studio(1);
  const bank = mergeSection(t.bank,sections.parse(JSON.parse(readFileSync("docs/quiz-modeles/cartes.json","utf8"))));
  const owner = bank.players[0];
  Object.assign(owner,{role:"presenter",country:"FR",region:"Bretagne",club:"Club de test"});
  t.send({type:"save",bank});
  assert.equal(t.game.scores[owner.id],undefined);
  assert.equal(t.game.board.used[owner.id],undefined);
  assert.ok(!t.screen().players.some(p=>p.id === owner.id));
  const expectRejected = (command: Exclude<Command,{type:"undo"}>) => assert.throws(()=>t.send(command),RuleError);
  expectRejected({type:"present",player:owner.id});
  expectRejected({type:"score",player:owner.id,delta:1,final:false});
  t.send({type:"round",round:2});
  t.send({type:"scene",scene:"play"});
  expectRejected({type:"assign",player:owner.id,giver:null,index:0});
  expectRejected({type:"assign",player:"p-2",giver:owner.id,index:0});
  t.send({type:"round",round:3});
  t.send({type:"scene",scene:"play"});
  expectRejected({type:"respond",player:owner.id});
  t.send({type:"round",round:4});
  t.send({type:"scene",scene:"play"});
  expectRejected({type:"streakPlayer",player:owner.id});
  t.send({type:"round",round:5});
  t.send({type:"scene",scene:"play"});
  expectRejected({type:"pair",pair:[owner.id,"p-2"]});
  for (const variant of [0,1,2] as const) {
    t.send({type:"card",player:owner.id,variant});
    assert.equal(t.screen().card?.face.id,owner.id);
    assert.equal(t.screen().card?.country,"FR");
    assert.equal(t.screen().card?.club,"Club de test");
    t.send({type:"returnCard"});
  }
  const snapshot = JSON.parse(JSON.stringify({format:"fraudes-quiz-v1",bank:t.bank,game:t.game,savedAt:t.now}));
  t.send({type:"import",bank:JSON.parse(JSON.stringify(t.bank))});
  assert.deepEqual(t.bank.players[0],owner);
  t.send({type:"restore",snapshot});
  assert.deepEqual(t.game.revealed[owner.id],[0,1,2]);
  assert.equal(t.game.scores[owner.id],undefined);
});
