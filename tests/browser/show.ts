import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { demoBank } from "@/lib/quiz/demo";
import { soundKeys, soundLabels, type Command, type Control, type Packet } from "@/lib/quiz/model";
import type { Screen } from "@/lib/quiz/display";
import { wave } from "@/lib/quiz/wave";
import { capture, launch, makeFixture, origin, signIn, testServer } from "./harness";
import { observeAudio } from "./audio";

async function run() {
  const fixtures = await makeFixture();
  const server = testServer();
  const browser = await launch();
  let page: Page | undefined;
  try {
    await server.start();
    const admin = await signIn(browser,fixtures.admin);
    const viewer = await signIn(browser,fixtures.member);
    const desk = page = admin.page, tv = viewer.page;
    const client = admin.session.request;
    const errors: string[] = [];
    for (const p of [desk,tv]) {
      p.on("pageerror", e => errors.push(e.name));
      p.setDefaultTimeout(11000);
      await observeAudio(p);
    }
    const url = "/api/quiz/control";
    const read = async () => await (await client.get(url)).json() as Packet<Control>;
    const screen = async () => (await (await viewer.session.request.get("/api/quiz")).json()).data as Screen;
    async function send(command: Command) {
      const revision = (await read()).revision;
      const response = await client.post(url, { headers:{origin}, data:{ revision,command } });
      assert.equal(response.status(),200,command.type);
    }
    const bank = demoBank();
    const { players } = JSON.parse(readFileSync("docs/quiz-modeles/cartes.json","utf8"));
    for (const p of bank.players) p.cards = players[0].cards;
    await send({type:"import",bank});
    await desk.goto("/quiz/contenu");
    const button = (name:string) => desk.getByRole("button",{name,exact:true});
    await button("4 à la suite").click();
    await desk.getByLabel("Thème mystère").selectOption("1");
    await desk.getByLabel("Thème à modifier").selectOption("1");
    await desk.getByLabel("Titre secret du thème").fill("Mystère privé de répétition");
    await button("Ajouter une fiche").click();
    const cards = desk.locator(".qp-oral-card");
    await cards.last().getByLabel("Question et indices").fill("Fiche interdite à la diffusion");
    await cards.last().getByLabel("Réponse",{exact:true}).fill("Solution interdite à la diffusion");
    await cards.last().getByLabel("Monter").click();
    await cards.last().getByLabel("Retirer la fiche").click();
    await button("Habillage sonore").click();
    for (const [i,key] of soundKeys.entries()) {
      // Distinct pure test tones for the 13 slots. No recordings.
      const pcm = Float32Array.from({ length: key === "intro" ? 160000 : 64000 }, (_,n) => .18*Math.sin(n*(i+1)*.025));
      await desk.getByLabel(soundLabels[key],{exact:true}).setInputFiles({
        name: key+".wav", mimeType:"audio/wav", buffer:Buffer.from(wave(pcm)),
      });
      await desk.getByText(key+".wav · " + (key === "intro" ? "5.0" : "2.0") + " s",{exact:true}).waitFor();
    }
    await button("Enregistrer").click();
    await desk.getByText("Enregistré",{exact:true}).waitFor();
    const edited = (await read()).data.bank;
    assert.equal(edited.four.mystery,1);
    assert.equal(edited.four.topics[1].oral[9].answer,"Solution interdite à la diffusion");
    assert.equal(Object.keys(edited.sounds).length,soundKeys.length);
    console.log("OK · éditeur de thèmes, ajout, ordre, retrait et stockage des sons WAV");
    await desk.goto("/quiz/regie");
    await tv.goto("/quiz");
    await tv.locator(".qp-broadcast").waitFor();
    await tv.keyboard.press("Enter");
    await tv.locator(".qp-enable").waitFor({state:"hidden"});
    async function sync() {
      const rev = (await read()).revision;
      await Promise.all([tv.waitForFunction(n => document.querySelector(".qp-broadcast")?.getAttribute("data-revision") === String(n),rev),
        desk.waitForFunction(n => document.querySelector(".qp-workspace")?.getAttribute("data-revision") === String(n),rev)]);
    }
    async function act(action: () => Promise<unknown>) {
      const pending = desk.waitForResponse(r=>r.url().endsWith(url) && r.request().method()==="POST");
      await action();
      assert.equal((await pending).status(),200);
      await sync();
    }
    const click = (name:string) => act(() => button(name).click());
    const level = (sound:boolean) => tv.waitForFunction(positive => positive ? Reflect.get(window,"signalLevel")()>.015 :
      Reflect.get(window,"signalLevel")()<.00001,sound);
    const media = (key: keyof typeof edited.sounds) => viewer.session.request.get("/api/quiz/media/"+edited.sounds[key]!.id);
    assert.equal((await media("ambience")).status(),404);
    await desk.getByRole("button",{name:/Régie sonore/}).click();
    await click("Ambiance générale");
    await level(true);
    assert.equal((await media("ambience")).status(),200);
    await tv.waitForTimeout(2250);
    await level(true);
    await act(() => desk.getByLabel("Général",{exact:true}).press("Home"));
    await level(false);
    await act(() => desk.getByLabel("Général",{exact:true}).press("End"));
    await level(true);
    await act(() => desk.getByLabel("Déclenchements automatiques").click());
    await click("Couper l’habillage");
    await level(false);
    await send({type:"scene",scene:"intro"});
    await sync();
    assert.equal((await screen()).audio.effect,null);
    await act(() => desk.getByLabel("Déclenchements automatiques").click());
    await click("Rejouer le générique");
    await level(true);
    const playbackCount = () => tv.evaluate(() => (Reflect.get(window,"calls") as unknown[]).length);
    const reset = async () => {
      desk.once("dialog", dialog => dialog.accept());
      await click("Nouvelle partie");
      const data = await screen();
      assert.equal(data.scene,"intro");
      assert.equal(data.audio.bed,null);
      assert.equal(data.audio.accent,null);
      assert.equal(data.audio.countdown,null);
      assert.equal(data.audio.effect?.id,edited.sounds.intro?.id);
      assert.equal(data.audio.effect?.at,data.take);
      return data.take;
    };
    let lastTake = 0;
    for (let i=0; i<3; i++) {
      const before = await playbackCount();
      const take = await reset();
      assert.ok(take > lastTake);
      lastTake = take;
      await tv.waitForFunction(count => Reflect.get(window,"calls").length === count,before+1);
      await level(true);
    }
    await tv.reload();
    await tv.locator(".qp-enable").waitFor();
    assert.ok(await reset() > lastTake);
    assert.equal(await playbackCount(),0);
    await tv.keyboard.press("Enter");
    await tv.locator(".qp-enable").waitFor({state:"hidden"});
    await level(true);
    assert.equal(await playbackCount(),1);
    await reset();
    await tv.waitForFunction(() => Reflect.get(window,"calls").length === 2);
    console.log("OK · nouvelles parties successives, son automatique avec autorisation et reprise après actualisation");
    await click("Ambiance générale");
    await capture(desk,"sound-desk");
    await desk.getByRole("button",{name:/Régie sonore/}).click();
    await send({type:"round",round:3});
    assert.equal((await screen()).audio.effect?.id,edited.sounds.transition?.id);
    await send({type:"scene",scene:"play"});
    await sync();
    await level(false);
    assert.equal((await screen()).audio.bed,null);
    assert.equal(await desk.evaluate(()=>Reflect.get(window,"calls").length),0);
    console.log("OK · sortie TV unique, volumes, boucle, auto, générique, transition et silence avant le blind test");
    await send({type:"round",round:4});
    await send({type:"scene",scene:"play"});
    await send({type:"streakPlayer",player:"p-2"});
    await sync();
    assert.ok(!JSON.stringify(await screen()).includes("privé de répétition"));
    await send({type:"chooseTopic",index:1});
    await send({type:"timer",action:"start"});
    await send({type:"hit",hit:"good"});
    await sync();
    await level(true);
    assert.equal((await screen()).audio.countdown?.id,edited.sounds.streak?.id);
    assert.ok(!JSON.stringify(await screen()).includes("interdite à la diffusion"));
    await send({type:"pause"});
    await sync();
    const before = (await read()).data.game;
    assert.equal((await screen()).audio.bed?.id,edited.sounds.break?.id);
    await desk.getByRole("button",{name:/Cartes ·/}).click();
    await desk.getByRole("combobox",{name:"Fraude"}).selectOption("p-3");
    await button("Gaming").click();
    await desk.locator(".qp-card-preview").waitFor();
    assert.equal((await screen()).card,null);
    assert.equal((await media("card")).status(),404);
    await capture(desk,"private-preview");
    await click("Révéler à l’antenne");
    const onAir = await screen();
    assert.equal(onAir.card?.player,"p-3");
    assert.deepEqual(onAir.card?.stats,players[0].cards.gaming);
    assert.ok(!JSON.stringify(onAir).includes('"ALC"'));
    assert.equal(onAir.audio.effect?.id,edited.sounds.card?.id);
    await tv.waitForTimeout(3450);
    await capture(tv,"live-gaming");
    await click("Rejouer la carte");
    assert.notEqual((await screen()).card?.at,onAir.card?.at);
    await Promise.all([desk.reload(),tv.reload()]);
    await sync();
    await tv.locator(".qp-on-air-card").waitFor();
    await tv.keyboard.press("Enter");
    await click("Retour à l’écran précédent");
    await tv.getByText("Entracte").waitFor();
    const after = (await read()).data.game;
    assert.deepEqual(after.revealed,{"p-3":[1]});
    assert.deepEqual({...after,mix:before.mix,revealed:{}},before);
    await send({type:"resume"});
    await sync();
    assert.ok((await screen()).streak!.clock.started);
    assert.equal((await screen()).streak!.current,1);
    await send({type:"timer",action:"finish"});
    await sync();
    await desk.getByText("Corriger les thèmes joués").click();
    desk.once("dialog", dialog => dialog.accept());
    await act(() => desk.getByRole("button",{name:/Rouvrir ·/}).click());
    assert.equal((await screen()).selection?.topics[1].name,null);
    assert.equal((await screen()).players[1].score,1);
    await send({type:"round",round:2});
    await send({type:"scene",scene:"play"});
    await send({type:"assign",player:"p-3",giver:"p-1",index:3});
    await send({type:"reveal"});
    const question = await screen();
    await send({type:"card",player:"p-3",variant:2});
    await sync();
    await tv.locator(".qp-on-air-card").waitFor();
    assert.equal((await screen()).question,null);
    await send({type:"returnCard"});
    await sync();
    assert.deepEqual((await screen()).question,question.question);
    assert.deepEqual((await screen()).board,question.board);
    await send({type:"card",player:"p-1",variant:0});
    await sync();
    await tv.locator(".qp-on-air-card").waitFor();
    await send({type:"returnCard"});
    await sync();
    assert.deepEqual((await read()).data.game.revealed,{"p-3":[1,2],"p-1":[0]});
    console.log("OK · décompte synchro, pause, aperçu privé, carte, relecture, F5, reprise exacte et correction");
    await send({type:"round",round:5});
    await send({type:"scene",scene:"play"});
    await send({type:"pair",pair:["p-1","p-2"]});
    await send({type:"sound",key:null});
    await send({type:"timer",action:"start"});
    await sync();
    await level(true);
    assert.equal((await screen()).audio.countdown?.id,edited.sounds.duel?.id);
    await send({type:"buzz",side:0});
    await sync();
    await level(false);
    assert.equal((await screen()).audio.countdown,null);
    console.log("OK · retour à la question avec joker intact, décompte de finale audible puis arrêté au buzz");
    const state = (await read()).data.game;
    await desk.goto("/profil");
    await button("Se déconnecter").click();
    await desk.waitForURL("**/login");
    const reconnected = await signIn(browser,fixtures.admin);
    await reconnected.page.goto("/quiz/regie");
    await reconnected.page.getByRole("button",{name:/Cartes · 3\/12/}).waitFor();
    assert.deepEqual((await (await reconnected.session.request.get(url)).json()).data.game,state);
    assert.deepEqual(errors,[]);
    console.log("OK · reconnexion administrateur, scores et révélations persistés");
  } catch (error) {
    if (page && !page.isClosed()) await capture(page,"failure-show").catch(()=>undefined);
    throw error;
  } finally { await browser.close(); await server.stop(); }
}
run().catch(error => {
  console.error(error instanceof Error ? error.message.slice(0,600) : "Erreur de recette.");
  if (error instanceof Error) console.error(error.stack?.split("\n").filter(line=>line.includes("show.ts")).slice(-3).join("\n"));
  process.exitCode = 1;
});
