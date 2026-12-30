import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import type { APIRequestContext, Page } from "playwright-core";
import sharp from "sharp";
import { demoBank } from "@/lib/quiz/demo";
import { wave } from "@/lib/quiz/wave";
import type { Command, Control, Packet } from "@/lib/quiz/model";
import type { Screen } from "@/lib/quiz/display";
import { capture, launch, makeFixture, origin, signIn, testServer } from "./harness";

import { observeAudio } from "./audio";

const endpoint = "/api/quiz/control";
const read = async (client: APIRequestContext) => (await (await client.get(endpoint)).json()) as Packet<Control>;
const post = (client: APIRequestContext, revision: number, command: Command) => client.post(endpoint,
  { headers: { origin }, data: { revision, command } });

async function checkMix(page: Page, count: number, from = 0) {
  await page.waitForFunction(n => Reflect.get(window, "calls").length >= n, count + from);
  const calls: { when: number; offset: number; hz: number; length: number; rms: number; state: string }[] =
    await page.evaluate(() => Reflect.get(window, "calls"));
  const mix = calls.slice(from, from + count);
  const ref = mix[0];
  for (const stem of mix) {
    assert.equal(stem.state, "running");
    assert.ok(stem.rms > .001);
    assert.equal(stem.length, ref.length);
    const difference = Math.round(((stem.when - stem.offset) - (ref.when - ref.offset)) * ref.hz);
    assert.ok(Math.abs(difference % stem.length) <= 1, "Désynchronisation de plus d’un échantillon");
  }
  return calls.length;
}

async function editAndUpload(editor: Page) {
  await observeAudio(editor);
  await editor.goto("/quiz/contenu");
  await editor.locator(".qp-edit-main").waitFor();
  const demo = demoBank();
  await editor.getByRole("button", { name: "Import et sauvegardes" }).click();
  const { questions, ...profile } = demo.players[0];
  const cards = {
    classique: { general: 71, INT: 72, SAL: 73, MOT: 74, RIG: 75 },
    gaming: { general: 81, AIM: 82, HAB: 83, REF: 84, TAL: 85 },
    soiree: { general: 91, ALC: 92, DRA: 93, MUS: 94, CHA: 95 },
  };
  const sections = [
    { section: "candidats", players: [{ ...profile, bio: "Portrait modifié et enregistré pendant la répétition." }] },
    { section: "questions-manche-1", players: [{ id: profile.id, questions }] },
    { section: "themes", themes: demo.themes },
    { section: "cartes", players: [{ id: profile.id, cards }] },
    { section: "musiques", songs: [
      { title: "Signal de minuit", artist: "Studio Démo", files: ["a.wav","b.wav","c.wav","d.wav","e.wav"], start:0,length:8 },
      { title: "TEST SECRET EXCLUSIF", artist: "Artiste caché", files: [0,1,2,3,4].map(i => `test-${i}.wav`), start:0,length:2 },
    ] },
  ];
  for (const section of sections) {
    await editor.locator('.qp-transfer input[type="file"]').setInputFiles({
      name: section.section + ".json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({version:1, ...section})),
    });
    await editor.getByRole("button", { name: "Appliquer la section au brouillon" }).click();
  }
  await editor.getByRole("button", { name: "Candidats", exact:true }).click();
  await editor.getByLabel("Présentation à l’antenne").fill("Portrait modifié et enregistré pendant la répétition.");
  const avatar = await sharp({ create: { width: 250, height: 260, channels: 3, background: "#875845" } }).png().toBuffer();
  await editor.locator('.qp-portrait-form input[type="file"]').setInputFiles({ name: "test.png", mimeType: "image/png", buffer: avatar });
  await editor.locator(".qp-portrait-form span.qp-portrait").waitFor();
  await editor.getByRole("button", { name: "Question 1" }).click();
  await editor.getByLabel("Énoncé").fill("Quel objet ouvre la répétition de démonstration ?");
  await editor.getByRole("button", { name: "Les 31 thèmes" }).click();
  await editor.getByRole("button", { name: "Réserve" }).click();
  await editor.getByLabel("Énoncé").fill("Réserve privée pour la répétition ?");
  await editor.getByRole("button", { name: "Blind test" }).click();
  await editor.getByLabel("Bibliothèque").selectOption("1");
  const fixtures = [0,1,2,3,4].map(i => {
    const pcm = Float32Array.from({ length: 64000 }, (_, n) => .17 * Math.sin(n * (i+1) * .04));
    return { name: `test-${i}.wav`, mimeType:"audio/wav", buffer: Buffer.from(wave(pcm)) };
  });
  await editor.getByLabel("Associer les fichiers par nom").setInputFiles(fixtures.reverse());
  await editor.getByRole("button", { name: "Importer les cinq pistes" }).click();
  await editor.getByText("5 pistes enregistrées", { exact:true }).waitFor();
  await editor.getByRole("button", { name: "Tester le mix" }).click();
  await editor.locator(".qp-check-mix").getByRole("button", { name: "Voix", exact:true }).click();
  await checkMix(editor,5);
  await editor.getByRole("button", { name: "Arrêter le test" }).click();
  await editor.getByRole("button", { name:"Règles et barèmes" }).click();
  await editor.getByLabel("Points pour gagner").fill("4");
  await editor.getByLabel("Durée (s)", { exact:true }).fill("30");
  await editor.getByRole("button", { name: "Enregistrer", exact:true }).click();
  await editor.getByText("Enregistré", { exact: true }).waitFor();
  await editor.reload();
  await editor.locator(".qp-edit-main").waitFor();
  assert.match(await editor.getByLabel("Présentation à l’antenne").inputValue(), /modifié/);
  const stored = await read(editor.request);
  assert.equal(stored.data.bank.players[0].cards?.gaming.general,81);
  assert.match(stored.data.bank.players[0].questions[0].text, /ouvre la répétition/);
  assert.ok(stored.data.bank.players[0].photo);
  const tracks = stored.data.bank.songs[1].tracks;
  assert.ok(Array.isArray(tracks));
  const file = await editor.request.get("/api/quiz/media/" + tracks[0]);
  assert.equal(file.status(), 200);
  assert.equal((await file.body()).length, 128044);
  const retry = await editor.request.post("/api/quiz/media", {
    headers: { origin, "Content-Type":"audio/wav" }, data: await file.body(),
  });
  assert.equal((await retry.json()).id,tracks[0]);
  await editor.getByRole("button", { name: "Import et sauvegardes" }).click();
  const download = editor.waitForEvent("download");
  await editor.getByRole("button", { name: "Exporter le JSON" }).click();
  const input = JSON.parse((await readFile(await (await download).path())).toString());
  // Keep the synthetic demo available for the game, alongside the attached tracks.
  input.songs[0] = demo.songs[0];
  assert.equal(input.themes.length, 31);
  input.themes[30].name = "Tout dernier appel";
  const fileInput = editor.locator('.qp-transfer input[type="file"]');
  await fileInput.setInputFiles({ name: "invalide.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await editor.locator(".qp-edit-notice[role=alert]").waitFor();
  await editor.getByRole("button", { name: "Fermer", exact: true }).click();
  await fileInput.setInputFiles({ name: "repetition.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(input)) });
  await editor.getByText("Fichier valide").waitFor();
  editor.once("dialog", dialog => dialog.accept());
  await editor.getByRole("button", { name: "Importer et recommencer" }).click();
  await editor.getByLabel("Pseudo", { exact:true }).waitFor();
  const after = await read(editor.request);
  assert.equal(after.data.bank.themes[30].name, "Tout dernier appel");
  return tracks;
}

async function run() {
  const fixtures = await makeFixture();
  const browser = await launch();
  const server = testServer();
  const errors: string[] = [];
  let page: Page | undefined;
  try {
    await server.start();
    const anon = await browser.newContext({ baseURL:origin });
    assert.equal((await anon.request.get("/api/quiz")).status(), 401);
    assert.equal((await anon.request.get("/api/quiz/media/unknown")).status(), 401);
    assert.equal((await anon.request.get(endpoint)).status(), 401);
    assert.equal((await anon.request.get("/quiz/regie", { maxRedirects:0 })).status(), 307);
    await anon.close();
    const admin = await signIn(browser, fixtures.admin);
    const member = await signIn(browser, fixtures.member);
    const desk = admin.page;
    page = desk;
    await desk.setViewportSize({ width: 1500, height: 990 });
    const tv = member.page;
    for (const p of [desk,tv]) {
      p.setDefaultTimeout(12500);
      p.on("pageerror", e => errors.push(e.name));
    }
    const client = admin.session.request;
    const viewer = member.session.request;
    for (const path of ["/quiz/regie","/quiz/contenu"]) {
      await tv.goto(path);
      assert.equal(await tv.locator(".qp-console").count(), 0);
      await tv.getByText("404", { exact:true }).waitFor();
    }
    assert.equal((await viewer.get(endpoint)).status(), 403);
    assert.equal((await post(viewer,0,{type:"reset"})).status(), 403);
    assert.equal((await viewer.post("/api/quiz/media",{headers:{origin}, data:"x"})).status(), 403);
    assert.equal((await client.post(endpoint, { headers:{origin:"https://other.invalid"}, data:{} })).status(), 403);
    const start = await read(client);
    const fixtureBank = demoBank();
    const mysteryQuestions = fixtureBank.four.topics[5].oral;
    mysteryQuestions.push(...fixtureBank.four.topics[0].oral.slice(0,2));
    assert.equal((await post(client,start.revision,{ type:"import", bank:fixtureBank })).status(), 200);
    const race = await Promise.all([0,1].map(() => post(client,start.revision+1,{ type:"scene",scene:"intro" })));
    assert.deepEqual(race.map(r => r.status()).sort(), [200,409]);
    console.log("OK · Better Auth, membre refusé, origine et conflit de révision");
    const editor = await admin.session.newPage();
    page = editor;
    editor.setDefaultTimeout(15000);
    editor.on("pageerror", e => errors.push(e.name));
    const tracks = await editAndUpload(editor);
    assert.equal((await viewer.get("/api/quiz/media/"+tracks[0])).status(),404);
    console.log("OK · portrait, questions, règles, WAV, export, refus JSON invalide, import");
    await editor.close();
    page = desk;
    await observeAudio(tv);
    await desk.goto("/quiz/regie");
    await tv.goto("/quiz");
    await tv.locator(".qp-stage").waitFor();
    await desk.locator(".qp-workspace").waitFor();
    assert.equal(await tv.locator(".qp-console").count(),0);
    await tv.getByRole("button", { name:"Activer le son" }).click();
    await tv.locator(".qp-enable").waitFor({ state:"hidden" });
    const waitDesk = async (revision: number) => {
      await desk.waitForFunction(n => Number(document.querySelector(".qp-workspace")?.getAttribute("data-revision")) >= n, revision);
      await desk.locator("fieldset:enabled").waitFor();
    };
    const screen = async () => (await (await viewer.get("/api/quiz")).json()).data as Screen;
    async function act(runAction: () => Promise<unknown>) {
      const rev = Number(await desk.locator(".qp-workspace").getAttribute("data-revision"));
      const response = desk.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === "POST");
      await runAction();
      const res = await response;
      assert.equal(res.status(),200,`Action refusée · ${res.status()}`);
      await waitDesk(rev+1);
    }
    async function sync() {
      const target = Number(await desk.locator(".qp-workspace").getAttribute("data-revision"));
      await tv.waitForFunction(n => Number(document.querySelector(".qp-broadcast")?.getAttribute("data-revision")) >= n, target);
    }
    const click = (name: RegExp) => act(() => desk.getByRole("button",{ name }).click());
    const key = (key: string) => act(() => desk.keyboard.press(key));
    const open = async (round: number) => {
      await act(() => desk.locator(".qp-rounds button").nth(round-1).click());
      await click(/Ouvrir le plateau/);
    };
    const person = (name: string) => act(() => desk.locator(".qp-people button").filter({hasText:name}).click());
    const shot = async (name: string, ms=850) => {
      await sync();
      await tv.waitForTimeout(ms);
      await capture(tv,name);
      assert.equal(await tv.locator(".qp-stage").evaluate(el => el.clientWidth), 1920);
    };
    await click(/Lancer la manche 1/);
    await click(/Ouvrir le plateau/);
    await person("Malo");
    await shot("portrait",1600);
    await click(/Question 1/);
    assert.equal((await screen()).question, null);
    await click(/Dévoiler la question/);
    assert.equal((await screen()).question?.answer, null);
    await click(/Shot/i);
    await click(/Afficher les propositions/);
    await shot("question",1150);
    await key("v");
    await key("s");
    await shot("response");
    assert.equal((await screen()).question?.answer,"Mars");
    await click(/Ajouter un point à Malo/);
    assert.equal((await screen()).players[1].score,4);
    await key("Control+z");
    assert.equal((await screen()).players[1].score,3);
    await desk.reload();
    await tv.reload();
    await tv.getByText("Mars",{ exact:true }).waitFor();
    await desk.locator(".qp-workspace").waitFor();
    await key("Escape");
    await sync();
    await tv.getByText("Entracte").waitFor();
    await key("Escape");
    console.log("OK · M1, synchro entre deux sessions, score, annulation et actualisation");
    await open(2);
    await shot("themes",1650);
    async function assign(index: number, player: string, giver: string) {
      await desk.getByLabel("Candidat qui répond").selectOption(player);
      await desk.getByLabel("Donneur du thème").selectOption(giver);
      await desk.locator(".qp-board-pick button").nth(index).click();
      await click(/Attribuer le thème/);
      await click(/Dévoiler la question/);
    }
    await assign(0,"p-2","p-1");
    await click(/Changer \(/);
    assert.equal((await screen()).question,null);
    await click(/Dévoiler la question/);
    assert.match((await screen()).question!.text,/Réserve privée/);
    await click(/Cul sec/i);
    await key("x");
    await click(/Terminer le thème/);
    assert.equal((await screen()).players[0].score,3);
    await assign(1,"p-3","p-2");
    await click(/Deuxième chance \(/);
    await click(/Gorgée/i);
    await click(/Afficher les propositions/);
    await key("v");
    await click(/Passer à la réserve/);
    await key("d");
    await click(/Cul sec/i);
    await key("v");
    await click(/Terminer le thème/);
    assert.equal((await screen()).players[2].score,6);
    assert.deepEqual((await screen()).board?.done,[0,1]);
    await click(/^Classement$/);
    await shot("ranking",1500);
    console.log("OK · M2, attribution, changement, cumul, classement");
    await open(3);
    await sync();
    await tv.getByRole("button", { name: "Activer le son" }).waitFor();
    await click(/Signal de minuit/);
    await key("Space");
    await sync();
    assert.equal(await tv.evaluate(() => Reflect.get(window,"calls").length),0);
    await tv.getByRole("button", { name: "Activer le son" }).click();
    await checkMix(tv,1);
    await key("j");
    await person("Malo");
    await desk.getByLabel(/Titre \+/).check();
    await desk.getByLabel(/Artiste \+/).check();
    await click(/Valider les points/);
    assert.equal((await screen()).players[1].score,8);
    await key("j");
    await key("j");
    await key("j");
    await sync();
    let seen = await checkMix(tv,5);
    await tv.waitForFunction(() => Reflect.get(window,"signalLevel")() > .001);
    await shot("music");
    await key("Space");
    await sync();
    await tv.waitForFunction(() => Reflect.get(window,"signalLevel")() < .00001);
    await key("Space");
    await sync();
    seen = await checkMix(tv,5,seen);
    await click(/Relancer/);
    await sync();
    seen = await checkMix(tv,5,seen);
    await click(/Révéler et terminer/);
    await click(/TEST SECRET EXCLUSIF/);
    assert.equal(JSON.stringify(await screen()).includes("TEST SECRET"), false);
    assert.equal((await viewer.get("/api/quiz/media/"+tracks[4])).status(),404);
    await click(/^Lecture/);
    for(let i=0;i<4;i++) await key("j");
    await sync();
    await checkMix(tv,5,seen);
    await tv.waitForFunction(() => Reflect.get(window,"signalLevel")() > .001);
    assert.equal((await viewer.get("/api/quiz/media/"+tracks[4])).status(),200);
    await key("r");
    await click(/Révéler et terminer/);
    console.log("OK · M3, geste audio, horloge commune des 5 pistes synthétiques et 5 WAV importés, points et accès");
    await open(4);
    await person("Alba");
    await shot("selection",1450);
    assert.ok(!JSON.stringify(await screen()).includes(demoBank().four.topics[5].name));
    await desk.locator(".qp-six-controls button").nth(5).click();
    assert.equal((await screen()).selection?.topics[5].name,null);
    await click(/Valider le thème/);
    await shot("mystery");
    assert.equal((await screen()).streak?.theme,demoBank().four.topics[5].name);
    await key("Space");
    await key("v");
    await desk.waitForTimeout(330);
    await key("v");
    await key("Space");
    await shot("streak");
    assert.ok(!JSON.stringify(await screen()).includes(demoBank().four.topics[5].oral[0].text));
    const pausedAt = (await screen()).streak!.clock.elapsed;
    await desk.reload();
    await desk.locator(".qp-workspace").waitFor();
    assert.equal((await screen()).streak!.clock.elapsed,pausedAt);
    await key("Space");
    const questions = mysteryQuestions;
    const originalClock = (await screen()).streak!.clock;
    const hit = async (value: string) => {
      await desk.waitForTimeout(305);
      await key(value);
    };
    // Two correct answers precede the pause. Pass the next five and judge
    // all remaining original questions before revisiting the queue.
    for (let index=2; index<questions.length; index++) await hit(index<7 ? "p" : "x");
    assert.deepEqual((await screen()).streak!.clock,originalClock);
    await desk.locator(".qp-private").getByText(questions[2].answer,{exact:true}).waitFor();
    await hit("p");
    await desk.locator(".qp-private").getByText(questions[3].answer,{exact:true}).waitFor();
    await hit("x");
    await desk.locator(".qp-private").getByText(questions[4].answer,{exact:true}).waitFor();
    const sounds: string[] = [];
    tv.on("response", response => {
      if (response.ok() && response.url().includes("asset=streak")) sounds.push(new URL(response.url()).searchParams.get("asset")!);
    });
    for (let i=1;i<=4;i++) {
      if (i===4) await desk.locator(".qp-private").getByText(questions[2].answer,{exact:true}).waitFor();
      await hit("v");
      await sync();
      assert.equal((await screen()).audio.accent?.id,"streak"+i);
    }
    await tv.waitForFunction(()=>Reflect.get(window,"signalLevel")()>.001);
    assert.deepEqual(sounds.slice(-2),["streak3","streak4"]);
    assert.equal((await screen()).players[2].score,16);
    assert.equal((await screen()).streak?.finished,true);
    await person("Orion");
    assert.ok(await desk.locator(".qp-six-controls button").nth(5).isDisabled());
    await desk.locator(".qp-six-controls button").nth(1).click();
    await click(/Valider le thème/);
    await key("Space");
    await key("v");
    await desk.getByText(/Passage terminé/).waitFor({ timeout:40000 });
    assert.equal((await screen()).players[3].score,1);
    console.log("OK · M4, meilleure série, pause, reprise, quatre succès et expiration réelle");
    await open(5);
    await click(/Placer les finalistes/);
    await key("Space");
    await act(() => desk.evaluate(() => {
      for (const event of [{key:"a"},{key:"a",repeat:true},{key:"e"}])
        window.dispatchEvent(new KeyboardEvent("keydown",{...event,bubbles:true}));
    }));
    assert.equal((await screen()).duel?.buzz,0);
    await shot("duel");
    await key("x");
    assert.equal((await screen()).duel?.hand,1);
    await key("n");
    await key("Space");
    await key("e");
    assert.equal((await screen()).duel?.buzz,1);
    assert.equal((await screen()).duel?.locked,4);
    await sync();
    await tv.reload();
    await tv.getByText("Verrouillé").waitFor();
    await desk.waitForTimeout(5300);
    await key("v");
    await shot("victory",2050);
    const final = await screen();
    assert.equal(final.scene,"winner");
    assert.deepEqual(final.duel?.scores,[0,4]);
    assert.equal(final.players[1].score,8);
    assert.equal(final.players[2].score,16);
    assert.ok(!JSON.stringify(final).includes(demoBank().final[1].text));
    console.log("OK · M5, buzz, invalidation, transfert, verrouillage > 5 s, scores séparés et victoire");
    await desk.goto("/quiz/contenu");
    await desk.getByRole("button",{name:"Import et sauvegardes"}).click();
    const backup = desk.waitForEvent("download");
    await desk.getByRole("button",{ name:"Télécharger la sauvegarde" }).click();
    const bytes = await readFile(await (await backup).path());
    const packet = await read(client);
    assert.equal((await post(client, packet.revision, { type:"reset" })).status(),200);
    await desk.reload();
    await desk.getByRole("button",{name:"Import et sauvegardes"}).click();
    await desk.locator('.qp-transfer input[type="file"]').setInputFiles({ name:"sauvegarde.json", mimeType:"application/json", buffer:bytes });
    desk.once("dialog", d => d.accept());
    await desk.getByRole("button",{name:"Restaurer la partie"}).click();
    await desk.getByLabel("Pseudo",{exact:true}).waitFor();
    assert.equal((await screen()).paused,true);
    assert.equal((await screen()).scene,"winner");
    await tv.goto("/quiz/cartes");
    await tv.getByRole("heading",{name:"Classique"}).waitFor();
    assert.equal(await tv.getByLabel("Candidat", { exact:true }).count(),0);
    await desk.goto("/quiz/cartes");
    await desk.getByLabel("Candidat", { exact:true }).selectOption("p-1");
    await desk.getByRole("button",{name:"Gaming"}).click();
    assert.equal(await desk.locator(".qp-card-overall strong").textContent(),"81");
    for (const [i, name] of ["Classique","Gaming","Soirée"].entries()) {
      await tv.getByRole("button", {name}).click();
      await tv.getByRole("heading",{name}).waitFor();
      await tv.waitForTimeout(3400);
      assert.equal(await tv.locator(".qp-attributes strong").count(),4);
      await capture(tv,"card-"+i);
    }
    await tv.getByRole("button",{name:"Rejouer"}).click();
    await tv.getByRole("button",{name:"Tout lire"}).click();
    await tv.getByRole("heading",{name:"Gaming"}).waitFor();
    await tv.getByRole("heading",{name:"Soirée"}).waitFor();
    assert.deepEqual(errors,[]);
    console.log("OK · sauvegarde restaurée, trois cartes, relecture et transitions automatiques");
  } catch (error) {
    if (page && !page.isClosed()) await capture(page,"failure").catch(() => undefined);
    throw error;
  } finally { await browser.close(); await server.stop(); }
}

run().catch(error => {
  console.error(error instanceof Error ? error.message.slice(0,800) : "Erreur de recette.");
  if (error instanceof Error) console.error(error.stack?.split("\n").filter(line => line.includes("quiz.ts")).slice(-3).join("\n"));
  process.exitCode = 1;
});
