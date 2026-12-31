import sharp from "sharp";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { demoBank } from "@/lib/quiz/demo";
import { variants, soundKeys, type Command, type Control, type Packet } from "@/lib/quiz/model";
import { wave } from "@/lib/quiz/wave";
import { capture, launch, makeFixture, origin, signIn, testServer } from "./harness";
import { observeAudio } from "./audio";

async function run() {
  const fixtures = await makeFixture();
  const server = testServer();
  const browser = await launch();
  try {
    await server.start();
    const admin = await signIn(browser,fixtures.admin);
    const viewer = await signIn(browser,fixtures.member);
    const desk = admin.page, tv = viewer.page;
    const client = admin.session.request;
    const errors: string[] = [];
    for (const p of [desk,tv]) {
      p.on("pageerror", e => errors.push(e.message.slice(0,100)));
      p.setDefaultTimeout(20000);
      await observeAudio(p);
    }
    // Trace gains on every voice in the actual Web Audio graph. The nodes
    // are observed in place, without changing their connections or levels.
    await tv.addInitScript(() => {
      const voices: AudioBufferSourceNode[] = [];
      const links = new Map<AudioNode,GainNode>();
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function(this:AudioNode,...args:unknown[]) {
        if(args[0] instanceof GainNode) {
          if(this instanceof AudioBufferSourceNode) voices.push(this);
          links.set(this,args[0]);
        }
        return Reflect.apply(connect,this,args);
      } as typeof connect;
      Reflect.set(window,"levels",()=>voices.map(source=>{
        let gain = 1;
        for(let node = links.get(source);node;node=links.get(node)) gain*=node.gain.value;
        return gain;
      }));
    });
    const url = "/api/quiz/control";
    const read = async () => await (await client.get(url)).json() as Packet<Control>;
    async function send(command: Command) {
      const revision = (await read()).revision;
      const response = await client.post(url, { headers:{origin}, data:{ revision,command } });
      assert.equal(response.status(),200,command.type);
    }
    if ((await read()).data.game.card) await send({type:"returnCard"});
    const bank = demoBank();
    const { players } = JSON.parse(readFileSync("docs/quiz-modeles/cartes.json","utf8"));
    for (const p of bank.players) p.cards = players[0].cards;
    const dir = process.env.QUIZ_PACK;
    const manifest = dir && JSON.parse(readFileSync(join(dir,"manifest.json"),"utf8"));
    for (const [i,key] of soundKeys.entries()) {
      if (dir ? !manifest[key] : key === "card") continue;
      const name = dir ? manifest[key] : key+".wav";
      const bytes = dir ? readFileSync(join(dir,name)) :
        Buffer.from(wave(Float32Array.from({ length: 96000 }, (_,n) => .18*Math.sin(n*(i+1)*.025))));
      const response = await client.post("/api/quiz/media",{headers:{origin,"content-type":"audio/wav"},data:bytes});
      assert.equal(response.status(),201);
      bank.sounds[key] = {id:(await response.json()).id,name,ms:(bytes.length-44)/64};
    }
    await send({type:"import",bank});
    await desk.goto("/quiz/contenu");
    await desk.getByLabel("Rôle dans l’émission").selectOption("presenter");
    const button = (name:string) => desk.getByRole("button",{name,exact:true});
    await button("Cartes").click();
    await desk.getByLabel("Drapeau").selectOption("FR");
    await desk.getByLabel("Région d’origine").fill("Bretagne");
    await desk.getByLabel("Club de football favori").fill("FC des Étoiles");
    const logo = async (label:string, format:"jpeg"|"png"|"webp", width:number) => {
      const fixture=Buffer.from(`<svg width="${width}" height="240" xmlns="http://www.w3.org/2000/svg"><path d="M8 16H${width-8}V150L${width/2} 236L8 150Z" fill="${width>240?"#1d68aa":"#c43338"}" stroke="white" stroke-width="8"/><circle cx="${width/2}" cy="98" r="51" fill="#ffd65e"/></svg>`);
      await desk.getByLabel(label,{exact:true}).setInputFiles({name:"test."+format,mimeType:"image/"+format,
        buffer:await sharp(fixture).toFormat(format).toBuffer()});
      await desk.getByRole("img",{name:"Aperçu · "+label}).waitFor();
    };
    await logo("Logo du club","jpeg",220);
    await button("Supprimer · Logo du club").click();
    await logo("Logo du club","webp",160);
    await logo("Logo de la région","jpeg",300);
    await logo("Logo de la région","png",360);
    await button("Enregistrer").click();
    await desk.getByText("Enregistré",{exact:true}).waitFor();
    assert.equal((await read()).data.bank.players[0].country,"FR");
    const saved=(await read()).data.bank.players[0];
    assert.equal(saved.role,"presenter");
    assert.equal((await read()).data.game.scores[saved.id],undefined);
    await server.stop();
    await server.start();
    assert.deepEqual((await read()).data.bank.players[0], saved);
    for(const [id,width] of [[saved.regionLogo,360],[saved.clubLogo,160]] as const) {
      assert.ok(id);
      const path="/api/quiz/media/"+id;
      assert.equal((await viewer.session.request.get(path)).status(),404);
      const meta=await sharp(await (await client.get(path)).body()).metadata();
      assert.equal(meta.width,width);
      assert.equal(meta.height,240);
      assert.ok(meta.hasAlpha);
    }
    console.log("OK · import JPEG/PNG/WebP, remplacement, suppression, proportions et alpha après redémarrage");
    await send({type:"sound",key:"ambience"});
    await desk.goto("/quiz/regie");
    assert.equal(await desk.getByRole("button",{name:"Corriger "+saved.name}).count(),0);
    await tv.goto("/quiz");
    await tv.locator(".qp-broadcast").waitFor();
    await tv.keyboard.press("Enter");
    await tv.locator(".qp-enable").waitFor({state:"hidden"});
    await tv.waitForFunction(()=>Reflect.get(window,"signalLevel")()>.003);
    const levels = async () => tv.evaluate(()=>Reflect.get(window,"levels")() as number[]);
    const movie = tv.locator(".qp-film");
    const at = (seconds:number) => tv.waitForFunction(s=> Number(document.querySelector<HTMLElement>(".qp-film")?.dataset.time) >= s, seconds);
    const calls = () => tv.evaluate(()=>Reflect.get(window,"calls") as {length:number;hz:number;when:number;offset:number}[]);
    const open = () => desk.getByRole("button",{name:/Cartes ·/}).click();
    const back = async () => {
      await button("Retour à l’écran précédent").click();
      await movie.waitFor({state:"detached"});
    };
    for(const i of [0,1,2]) {
      await open();
      assert.equal(await desk.getByRole("combobox",{name:"Fraude"}).inputValue(),saved.id);
      await button(variants[i]).click();
      await button("Révéler à l’antenne").click();
      await movie.waitFor();
      await at(.5);
      assert.equal(await movie.getAttribute("data-render"),"3d");
      await tv.waitForFunction(()=>Reflect.get(window,"levels")()[0]<.0001);
      assert.ok((await levels())[0]<.0001,"ambiance masquée pendant la séquence");
      const performance = tv.evaluate(async () => {
        const times:number[] = [];
        const root = document.querySelector<HTMLElement>(".qp-film")!;
        let peak = 0, impact = 0;
        while (Number(root.dataset.time)<15.8 && root.isConnected) {
          const t = await new Promise<number>(done=>requestAnimationFrame(done));
          if (Number(root.dataset.time)>=10 && !impact) impact=Number(root.dataset.time);
          peak=Math.max(peak,Reflect.get(window,"signalLevel")());
          times.push(t);
        }
        const intervals=times.slice(1).map((t,j)=>t-times[j]).sort((a,b)=>a-b);
        return {fps:Math.round(1000*intervals.length/(times.at(-1)!-times[0])), p95:Math.round(intervals[Math.floor(intervals.length*.95)]),peak,impact};
      });
      // Keep errors observable even if a failed capture closes the page.
      void performance.catch(()=>undefined);
      for(const s of (i===0 ? [1.1,2.7,4.7,6.8,9.5,10.6,12.1,15] : [1.1,2.7,4.7,6.8,9.5,10.6,14])) {
        await at(s);
        if(s===4.7 || s===6.8) {
          const index=s===4.7 ? 2 : 3;
          const clue=movie.locator(".qp-clue").nth(index);
          assert.equal(await clue.evaluate(el=>getComputedStyle(el).opacity),"1");
          assert.ok(await clue.locator('[role="img"]').evaluate(el=>getComputedStyle(el).backgroundImage.includes("/api/quiz/media/")));
        }
        await capture(tv,"film-"+i+"-"+s);
      }
      const result = await performance;
      const events = await calls();
      const last = events.slice(-3).filter(e=>e.length/e.hz<19).sort((a,b)=>b.length-a.length);
      const sync = (last[1].when-last[1].offset)-(last[0].when-last[0].offset);
      console.log(variants[i],result,"écart supporters (ms)",Math.round(1000*(sync-10)));
      assert.ok(Math.abs(sync-10)<.12);
      assert.ok(result.peak>.02 && result.peak<1);
      assert.equal(await movie.locator(".qp-collectible").count(),1);
      assert.equal(await movie.locator(".qp-attributes > div").last().evaluate(el=>getComputedStyle(el).opacity),"1");
      await at(16);
      const transform=()=>movie.locator(".qp-plate").evaluate(el=>el.style.transform);
      const first=await transform();
      await tv.waitForTimeout(1700);
      assert.notEqual(await transform(),first);
      assert.ok((await levels())[0]<.0001);
      await tv.waitForFunction(()=>Reflect.get(window,"signalLevel")()>.001);
      await capture(tv,"idle-"+i);
      {
        const cdp=await tv.context().newCDPSession(tv);
        const metrics=async()=>{
          await cdp.send("HeapProfiler.collectGarbage");
          return [await cdp.send("Runtime.getHeapUsage"),await cdp.send("Memory.getDOMCounters")];
        };
        console.log("Début boucle",await metrics());
        await tv.waitForTimeout(i===0 ? 31000 : 21000);
        console.log("Après raccord",await metrics());
        await tv.waitForFunction(()=>Reflect.get(window,"signalLevel")()>.001);
        assert.equal((await calls()).length,events.length);
      }
      await back();
      await tv.waitForTimeout(900);
      assert.ok((await levels())[0]>.55,"ambiance de retour au niveau prévu");
      assert.equal((await calls()).length,1+(i+1)*3,"aucun redémarrage de l’ambiance");
    }
    await open();
    await button("Rejouer la carte").click();
    await at(1);
    await button("Rejouer la carte").click();
    await tv.waitForFunction(()=>Number(document.querySelector<HTMLElement>(".qp-film")?.dataset.time)<1);
    await button("Passer l’animation").click();
    await at(16);
    await tv.waitForTimeout(1500);
    assert.ok((await levels())[0]<.0001);
    await tv.waitForFunction(()=>Reflect.get(window,"signalLevel")()>.001);
    await back();
    await tv.waitForTimeout(850);
    const before = (await calls()).length;
    await send({type:"sound",key:"intro"});
    await tv.waitForFunction(n=>Reflect.get(window,"calls").length>n,before);
    await tv.waitForTimeout(430);
    assert.ok((await levels())[0]<.0001);
    await send({type:"sound",key:"good"});
    await tv.waitForFunction(n=>Reflect.get(window,"calls").length>n,before+1);
    await tv.waitForTimeout(45);
    const overlay = await levels();
    assert.ok(overlay[before]>.55 && overlay[before+1]>.6, "effet et musique audibles");
    await send({type:"sound",key:"selection"});
    await tv.waitForFunction(n=>Reflect.get(window,"calls").length>n,before+2);
    await tv.waitForTimeout(500);
    const outgoing = await levels();
    assert.ok(outgoing[before]<.0001 && outgoing[before+2]>.55, "fondu vers la sélection");
    await send({type:"sound",key:null});
    await tv.waitForFunction(()=>Reflect.get(window,"signalLevel")()<.00001);
    await tv.waitForTimeout(10500);
    assert.ok(await tv.evaluate(()=>Reflect.get(window,"signalLevel")()<.00001));
    assert.equal(await desk.evaluate(()=>Reflect.get(window,"calls").length),0);
    assert.deepEqual(errors,[]);
    console.log("OK · trois cartes, retour, rejeu, saut, aucun son résiduel, régie silencieuse");
  } finally { await browser.close(); await server.stop(); }
}
run().catch(error=>{
  console.error(error instanceof Error ? error.message.slice(0,400) : "Erreur de recette.");
  if(error instanceof Error) console.error(error.stack?.split("\n").filter(line=>line.includes("cinema.ts")).slice(-3).join("\n"));
  process.exitCode=1;
});
