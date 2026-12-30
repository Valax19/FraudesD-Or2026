import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { demoBank } from "@/lib/quiz/demo";
import { type Command, type Control, type Packet, type Round } from "@/lib/quiz/model";
import { capture, launch, makeFixture, origin, signIn, testServer } from "./harness";

async function rehearsal() {
  const fixtures = await makeFixture();
  const browser = await launch();
  const { start, stop } = testServer();
  try {
    await start();
    const { session, page: desk } = await signIn(browser,fixtures.admin);
    await desk.goto("/quiz/regie");
    const tv = await session.newPage();
    await tv.goto("/quiz");
    await tv.locator(".qp-broadcast").waitFor();
    await desk.getByText("Diffusion locale · activer le son sur la TV").waitFor();
    await tv.keyboard.press("Enter");
    await desk.getByText("Diffusion locale · son activé").waitFor();
    const client = session.request;
    const url = "/api/quiz/control";
    async function read() {
      const response = await client.get(url);
      assert.equal(response.status(),200);
      return await response.json() as Packet<Control>;
    }
    let packet = await read();
    async function send(command: Command) {
      const response = await client.post(url, { headers:{origin}, data: { revision:packet.revision, command } });
      assert.equal(response.status(), 200, `${command.type} refusé à la révision ${packet.revision}`);
      packet = await response.json();
      await response.dispose();
    }
    async function open(round: Round) {
      await send({type:"round",round});
      await send({type:"scene",scene:"play"});
    }
    const bank = demoBank();
    for (const [id, name, theme] of [["p-5", "Iris", "Cinéma de minuit"], ["p-6", "Nils", "Exploration spatiale"]]) {
      const prototype = bank.players[id === "p-5" ? 0 : 1];
      bank.players.push({ ...structuredClone(prototype), id, name, theme, portrait: bank.players.length,
        bio: `${name} participe à la répétition de l’émission.` });
    }
    const count = bank.players.length;
    await send({type:"import",bank});
    await open(4);
    await send({ type:"streakPlayer",player:"p-1" });
    await send({ type:"chooseTopic",index:5 });
    await send({ type:"timer",action:"start" });
    await send({ type:"hit",hit:"good" });
    await desk.waitForFunction(rev => Number(document.querySelector(".qp-workspace")?.getAttribute("data-revision")) === rev,packet.revision);
    await tv.getByText("Chrono en marche").waitFor();
    const before = packet;
    await stop();
    await wait(2150);
    await start();
    await Promise.all([desk.reload(),tv.reload()]);
    await desk.locator(".qp-workspace").waitFor();
    await tv.getByText("Chrono en marche").waitFor();
    assert.deepEqual((await read()).data.game,before.data.game);
    await send({type:"timer",action:"pause"});
    assert.ok(packet.data.game.streak.clock.elapsed >= 2150);
    assert.equal(packet.data.game.streak.best,1);
    await send({type:"undo"});
    assert.equal(packet.data.game.streak.clock.started,null);
    assert.equal(packet.data.game.streak.best,1);
    await send({type:"undo"});
    assert.equal(packet.data.game.streak.best,0);
    console.log("OK · redémarrage de Next avec sessions et chrono actif, deux annulations après reprise");
    await send({type:"import",bank});
    const first = packet.revision;
    await open(1);
    for (const p of bank.players) {
      await send({ type:"present",player:p.id });
      for (const slot of [0,1,2] as const) {
        await send({type:"pick",slot});
        await send({type:"reveal"});
        await send({type:"mode",mode:slot});
        if (slot < 2) await send({type:"choices"});
        await send({type:"judge",correct:true});
        await send({type:"solution"});
      }
    }
    assert.equal(packet.data.game.introductions.done.length,18);
    const scores = bank.players.map(() => 9);
    assert.deepEqual(bank.players.map(p => packet.data.game.scores[p.id]),scores);
    await open(2);
    for (let index=0; index<31; index++) {
      const id = index % count;
      const donor = (id + 1) % count;
      const player = bank.players[id].id;
      await send({type:"assign",index,player,giver:index<count?bank.players[donor].id:null});
      await send({type:"reveal"});
      if (index<count) {
        await send({type:"swap"});
        await send({type:"reveal"});
      } else if (index<2*count) await send({type:"double"});
      await send({type:"mode",mode:1});
      await send({type:"choices"});
      await send({type:"judge",correct:index>=count});
      scores[index<count ? donor : id] += 3;
      await send({type:"solution"});
      if (index>=count && index<2*count) {
        await send({type:"reserve"});
        await send({type:"reveal"});
        await send({type:"mode",mode:2});
        await send({type:"judge",correct:true});
        scores[id] += 5;
      }
      await send({type:"close"});
    }
    assert.equal(packet.data.game.board.done.length,31);
    assert.ok(Object.values(packet.data.game.board.used).every(v => v.join() === "1,1,1"));
    assert.deepEqual(bank.players.map(p => packet.data.game.scores[p.id]),scores);
    await tv.getByText("Les 31 thèmes ont été joués").waitFor();
    await capture(tv,"closed-board");
    console.log("OK · 6 candidats, 18 questions personnelles, 31 thèmes épuisés, trois jokers par joueur");
    await open(3);
    await send({type:"song",song:0});
    await send({type:"respond",player:"p-1"});
    await send({type:"track",title:true,artist:false});
    await send({type:"respond",player:"p-1"});
    await send({type:"track",title:false,artist:true});
    await send({type:"answerSong"});
    scores[0] += 6;
    await open(4);
    for (const [i,p] of bank.players.entries()) {
      await send({type:"streakPlayer",player:p.id});
      await send({type:"chooseTopic",index:5-i});
      await send({type:"timer",action:"start"});
      for (let k=0;k<4;k++) {
        if (k) await wait(320);
        await send({type:"hit",hit:"good"});
      }
      scores[i]+=10;
    }
    assert.deepEqual(bank.players.map(p => packet.data.game.scores[p.id]),scores);
    await send({type:"scene",scene:"ranking"});
    await tv.getByRole("heading",{name:"Classement"}).waitFor();
    await open(5);
    await send({type:"pair",pair:["p-1","p-2"]});
    for (let n=1;n<=3;n++) {
      await send({type:"hand",side:0});
      await send({type:"timer",action:"start"});
      await send({type:"buzz",side:0});
      await send({type:"decide",correct:true});
      if (n<3) await send({type:"next"});
    }
    await tv.getByText("Victoire",{exact:true}).waitFor();
    assert.deepEqual(packet.data.game.duel.scores,[12,0]);
    assert.deepEqual(bank.players.map(p => packet.data.game.scores[p.id]),scores);
    await capture(desk,"desk-final");
    console.log(`OK · 6 passages, finale à 12 points, ${packet.revision-first} commandes validées en base`);
    await send({type:"reset"});
    await desk.reload();
    await desk.locator(".qp-workspace").waitFor();
    const t0 = Date.now();
    await desk.getByRole("button",{name:"Lancer la manche 1"}).click();
    await tv.getByRole("heading",{name:"Les présentations"}).waitFor();
    console.log(`OK · deux fenêtres de même session, transition visible après ${Date.now()-t0} ms`);
    await desk.goto("/profil");
    await desk.getByRole("button",{name:"Se déconnecter"}).click();
    await tv.getByText(/Session terminée/).waitFor();
    assert.equal((await client.get(url)).status(),401);
    console.log("OK · déconnexion de la régie répercutée sur la diffusion");
  } finally { await browser.close(); await stop(); }
}

rehearsal().catch(error => {
  console.error(error instanceof Error ? error.message.slice(0,600) : "Erreur de recette.");
  if (error instanceof Error) console.error(error.stack?.split("\n").filter(line => line.includes("recovery.ts")).slice(-3).join("\n"));
  process.exitCode = 1;
});
