import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { arenaCamera, clubCamera, lightRig } from "./VariantStage";
import { film } from "@/lib/quiz/film";

const tau = Math.PI * 2;
const step = (x: number) => T.MathUtils.smoothstep(x, 0, 1);
const blend = T.MathUtils.lerp;
const height = 5.2;

// A real perspective camera drives both the bevel mesh and the high-resolution
// DOM foil. Flip the Y axis on both sides of the model-view matrix for CSS.
function project(el: HTMLElement, obj: T.Object3D, camera: T.PerspectiveCamera, focal: number, scale: number) {
  const e = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, obj.matrixWorld).elements;
  for (const i of [1,4,6,7,9,13]) e[i] *= -1;
  el.style.transform = "perspective("+focal+"px) translateZ("+focal+"px) matrix3d("+e.join(",")+
    ") scale("+scale+") translate(-50%,-50%)";
}

function texture(beam = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  if (beam) {
    for (let y=0;y<256;y++) {
      const w = 3 + .49*y;
      const g = c.createLinearGradient(128-w,0,128+w,0);
      ["#fff0","#fff7","#ffff","#fff7","#fff0"].forEach((col,i) => g.addColorStop(i/4,col));
      c.globalAlpha = (1-y/256)**1.65;
      c.fillStyle = g;
      c.fillRect(0,y,256,1);
    }
  } else {
    const g = c.createRadialGradient(128,128,0,128,128,128);
    for (const [k,v] of [[0,1],[.06,.88],[.17,.45],[.36,.18],[.68,.04],[1,0]]) g.addColorStop(k,"rgba(255,255,255,"+v+")");
    c.fillStyle = g;
    c.fillRect(0,0,256,256);
  }
  return new T.CanvasTexture(canvas);
}

// Batch architectural details with identical finishes, including the radial
// engraving around the portal. Keep the draw count independent of rib count.
function batch(parent: T.Object3D, material: T.Material, items: T.BufferGeometry[]) {
  const mesh = new T.Mesh(mergeGeometries(items), material);
  parent.add(mesh);
  for (const item of items) item.dispose();
  return mesh;
}
function box(w: number,h: number,d: number,x: number,y: number,z: number) {
  return new T.BoxGeometry(w,h,d).translate(x,y,z);
}

export function stage(canvas: HTMLCanvasElement, variant: number, plate: HTMLElement, seal: HTMLElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias:true, powerPreference:"high-performance" });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38,16/9,.06,80);
  const ice = variant === 2;
  const gaming = variant === 1;
  const tint = ice ? 0x37bcff : variant === 1 ? 0xff9d24 : 0xffc246;
  const white = ice ? 0xd9fbff : 0xffecad;
  const shade = ice ? 0x031532 : gaming ? 0x020204 : 0x0a0805;
  scene.background = new T.Color(0x030307);
  scene.fog = new T.FogExp2(ice ? 0x041025 : 0x080604,.028);
  const gold = new T.MeshPhongMaterial({color:ice ? 0x529ac7 : 0xba802d, specular:0xffffff, shininess:44});
  const black = new T.MeshPhongMaterial({color:ice ? 0x0a1a39 : 0x121115, specular:0x938569, shininess:65});
  const led = new T.MeshBasicMaterial({color:white});
  const trim = new T.MeshBasicMaterial({color:tint});
  const halo = texture(), shaft = texture(true);
  scene.add(new T.HemisphereLight(white,shade,.85));
  const key = new T.PointLight(white,100,30);
  const foot = new T.PointLight(tint,65,20);
  scene.add(key,foot);
  const floor = new T.Mesh(new T.PlaneGeometry(70,70),black);
  floor.rotation.x = -Math.PI/2;
  scene.add(floor);

  function glow(x: number,y: number,z: number,size: number,color: number,opacity: number) {
    const lamp = new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    lamp.scale.setScalar(size);
    lamp.position.set(x,y,z);
    scene.add(lamp);
    return lamp;
  }
  const flares = [glow(0,3,-2,18,tint,.6),glow(0,.35,1,7,tint,.3)];
  flares[1].scale.y = 1.2;
  const pillars: T.BufferGeometry[] = [], ribs: T.BufferGeometry[] = [], strips: T.BufferGeometry[] = [];
  for (let i=0;i<80;i++) {
    const a = i*tau/80;
    if (Math.cos(a)<-.52) continue;
    const r = 11 + (i%2)*.36;
    const column = (w:number,h:number,d:number,rr:number) => box(w,h,d,0,h/2,-rr).rotateY(a);
    pillars.push(column(.83,15,.8,r));
    ribs.push(column(.55,14,.12,r-.45));
    pillars.push(column(.46,14,.12,r-.53));
    if(gaming) {
      for(let j=0;j<12;j++) strips.push(box(.62,.025,.02,0,j*.9+(i%3)*.29,-r+.61).rotateY(a));
    }
    strips.push(column(i%4===0 ? .08 : .022, 5+3*Math.sin(a*7)+i%3,.05,r-.61));
  }
  for (let i=0;i<72;i++) {
    const a = i*tau/72;
    ribs.push(box(.022,.012,8,0,.005,7).rotateY(a));
    if (i%3===0) strips.push(box(.035,.014,4,0,.012,6).rotateY(a));
  }
  // Travelling shot along the illuminated runway.
  for (const sign of [-1,1]) {
    for(let i=0;i<5;i++) {
      const z=4+i*2.7;
      pillars.push(box(.55,11,.75,sign*5,5,z));
      for(let j=0;j<3;j++) strips.push(box(.06,10,.06,sign*(4.68+j*.14),5,z-.41));
      ribs.push(box(.09,.04,2.7,sign*2,.025,z));
    }
  }
  batch(scene,black,pillars);
  batch(scene,gold,ribs);
  batch(scene,trim,strips);
  for(let i=0;i<4;i++) {
    const r=4.4-i*.38;
    const disk = new T.Mesh(new T.CylinderGeometry(r,r,.135,128),black);
    disk.position.y=.065+i*.135;
    scene.add(disk);
    const rim = new T.Mesh(new T.TorusGeometry(r,.024,6,144),i%2===0 ? led : gold);
    rim.rotation.x=Math.PI/2;
    rim.position.y=disk.position.y+.04;
    scene.add(rim);
  }

  const beams = Array.from({length:14},(_,i) => {
    const s = i%2 ? 1 : -1;
    const pivot = new T.Group();
    pivot.position.set(s*(3.25+Math.floor(i/2)*.99), 8+i%3,-6+i%7);
    const cone = new T.Mesh(new T.PlaneGeometry(5.5,17).translate(0,-8.5,0),
      new T.MeshBasicMaterial({map:shaft, transparent:true,blending:T.AdditiveBlending, side:T.DoubleSide,
        depthWrite:false,color:i%3===0 ? white : tint}));
    pivot.add(cone);
    scene.add(pivot);
    glow(pivot.position.x,pivot.position.y,pivot.position.z,2,white,1);
    return {pivot,cone,s};
  });

  // Moving gold iris and a fluted medallion. The medallion drops into
  // the plinth before the shield turns, leaving the rings behind it.
  const gate = new T.Group();
  gate.position.set(0,3.52,-.65);
  scene.add(gate);
  const rings = [0,1,2].map(n => {
    const radius = 2.56+n*.42;
    const ring = new T.Group();
    ring.position.z=-n*.38;
    gate.add(ring);
    for(const [delta,width,mat] of [[0,.105,gold],[.12,.018,led],[-.12,.022,trim]] as const) {
      ring.add(new T.Mesh(new T.TorusGeometry(radius+delta,width,10,gaming ? 8 : 160),mat));
    }
    const count = gaming ? 8 : 120;
    const marks = Array.from({length:count},(_,i) => box(gaming ? .18 : i%5 ? .013 : .046,
      gaming ? .18 : i%5 ? .085 : .21,.03,0,radius,.105).rotateZ(tau*i/count));
    batch(ring,led,marks);
    return ring;
  });
  const disc = new T.Group();
  gate.add(disc);
  disc.add(new T.Mesh(new T.CylinderGeometry(2.5,2.5,.2,128).rotateX(Math.PI/2),new T.MeshPhongMaterial({color:shade,shininess:22,specular:0x2d2722})));
  const spokes = Array.from({length:80},(_,i) => box(.01,i%2 ? .26 : .48,.018,0,2.23,.11).rotateZ(tau*i/80));
  batch(disc,gold,spokes);
  const sealPlane = new T.Object3D();
  sealPlane.position.z=.14;
  disc.add(sealPlane);

  const body = new T.Group();
  const shape = new T.Shape();
  const outline = [[0,50],[13,46.9],[30,44],[44,43.3],[49,39],[49,-25],[47,-31],[41,-36],[32,-40],[17,-45],[0,-50]];
  [...outline,...outline.slice(1,-1).reverse().map(([x,y])=>[-x,y])].forEach(([x,y],i) =>
    shape[i ? "lineTo" : "moveTo"](x*height/145,y*height/100));
  shape.closePath();
  const shield = new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.115,bevelSize:.038,bevelThickness:.036,bevelSegments:3}),gold);
  body.add(shield);
  const foil = new T.Object3D();
  foil.position.z=.154;
  body.add(foil);
  scene.add(body);
  const sparks = [-1,1].map(s => glow(s*2.32,1,1.3,4,white,0));
  const dust = new Float32Array(2200*3);
  for(let i=0;i<dust.length;i+=3) {
    dust[i]=Math.random()*22-11;
    dust[i+1]=Math.random()*14-3;
    dust[i+2]=Math.random()*15-9;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position",new T.BufferAttribute(dust,3));
  const stars = new T.Points(geometry,new T.PointsMaterial({color:white,size:.095,map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(stars);
  const shower = new T.InstancedMesh(new T.PlaneGeometry(.046,.13),new T.MeshBasicMaterial({side:T.DoubleSide,color:white}),500);
  shower.frustumCulled=false;
  scene.add(shower);
  const flakes = Array.from({length:shower.count},(_,i) => {
    shower.setColorAt(i,new T.Color(i%2 ? white : tint).multiplyScalar(.45+Math.random()));
    return {s:i%2 ? -1 : 1, x:Math.random()*5-1.6,y:Math.random()*6+6,z:Math.random()*5-3,delay:Math.random()*.54,spin:Math.random()*12};
  });
  const flake = new T.Object3D();

  const rig = variant ? lightRig(scene,gaming) : null;
  const magenta = new T.Color(0xff41cd);
  const cyan = new T.Color(0x55edff);
  let width = 0, h = 0;
  function draw(t:number, beat:number, idle:number) {
    if(width!==canvas.clientWidth || h!==canvas.clientHeight) {
      width=canvas.clientWidth;
      h=canvas.clientHeight;
      if(!width || !h) return;
      renderer.setSize(Math.min(width,1920),Math.min(h,1080),false);
      camera.aspect=width/h;
      camera.updateProjectionMatrix();
    }
    const impact = t-film.impact;
    const open = step((t-8.1)/1.9);
    const burst = Math.exp(-Math.abs(impact)*3);
    const linger = step(impact/6);
    // Four cuts timed to the accents, then a close orbit and a dolly out.
    let roll=0;
    if(gaming) roll=arenaCamera(camera.position,t);
    else if(ice) roll=clubCamera(camera.position,t);
    else if(t<film.clues[0]) {
      const k=1-(1-t/1.74)**2;
      camera.position.set(blend(-1.6,.6,k),blend(.74,3.8,k),blend(18,9,k));
      roll=-.08*(1-k);
    } else if(t<film.clues[1]) {
      const k=(t-film.clues[0])/2.05;
      camera.position.set(-5.4+3.8*k,2.1+k*1.6,7.6+.7*k);
      roll=.06*(1-k);
    } else if(t<film.clues[2]) {
      const k=(t-film.clues[1])/2.05;
      camera.position.set(4.6-3.1*k,6.6-3*k,8.35-.8*k);
      roll=-.05*(1-k);
    } else if(t<8) {
      const k=(t-film.clues[2])/2.17;
      camera.position.set(-3.2+4*k,2+1.35*k,9.4-2.6*k);
    } else if(t<9.96) {
      const k=step((t-8)/1.96);
      camera.position.set( .8+4.4*Math.sin(k*Math.PI),3.35-2.3*Math.sin(k*Math.PI),6.8+1.2*k);
    } else {
      const k=1-Math.exp(-Math.max(0,impact+.04)*4);
      camera.position.set(.8*(1-k)+.55*Math.sin(linger*Math.PI*2),3.35+.6*k-.53*linger,8+3.5*k-1.6*linger);
    }
    // Continue the moving lights at their current speed, then gently settle.
    const drift = idle * .24 + .76 * (1-Math.exp(-idle));
    const weight = step(idle/2);
    camera.position.x += .19*weight*Math.sin(idle*.28);
    camera.position.z += .065*weight*Math.sin(idle*.35);
    const blackout=rig?.(t,idle,beat) ?? 0;
    const kick=variant ? Math.exp(-10*((t+idle)%.5))*(1-step((t-13)/3)) : 0;
    t += drift;
    camera.lookAt(0,3.52-.27*open,blend(-.65,0,open));
    camera.rotateZ(roll);
    key.position.set(6*Math.cos(t*1.5),6+Math.sin(t),4);
    key.intensity=80+beat*130+burst*350;
    foot.position.set(3*Math.sin(t),1,1);
    foot.intensity=40+beat*40+burst*180;
    if(gaming) {
      key.color.setHex(white).lerp(cyan,beat*.8);
      key.intensity *= (1-blackout*.96)*(1+kick);
      foot.intensity *= 1-blackout;
      led.color.setHex(white).lerp(cyan,beat).multiplyScalar(1-.94*blackout);
      trim.color.setHex(tint).multiplyScalar((1-.96*blackout)*(.48+.52*kick));
    } else if(ice) {
      foot.color.copy(magenta);
      key.color.copy(cyan).lerp(magenta,.5+.48*Math.sin(t*2.85));
      foot.intensity*=1+kick*1.8;
      trim.color.copy(cyan).lerp(magenta,.5+.48*Math.sin(t*2));
      flares[0].material.color.copy(magenta);
    }
    flares[0].material.opacity=.45+burst*.55;
    flares[1].material.opacity=.34+burst*.64;
    beams.forEach(({pivot,cone,s},i)=>{
      pivot.rotation.z=-s*(.24+.52*Math.sin(i+t*(.58+i*.026))+burst*.68);
      pivot.rotation.x=Math.sin(i+t*.45)*.26;
      cone.material.opacity=((ice?.38:.31)+beat*.26+burst*.45+kick*.22)*(1-blackout);
      if(ice) {
        cone.material.color.copy(cyan).lerp(magenta,.5+.5*Math.sin(i+t*2));
        pivot.rotation.z+=s*.36*Math.sin(2*t+i*.24);
      } else if(gaming) pivot.rotation.z+=s*beat*.42;
    });
    stars.rotation.y=t*.065;
    stars.position.y=(t-drift)*.12 + .48*Math.sin(drift*.25);
    rings.forEach((ring,i)=>{
      ring.rotation.z=(i%2 ? -1 : 1)*(t*(.09+i*.07)+open*2.7);
      ring.rotation.y=Math.sin(t*.83+i)*(.09+i*.08)+open*Math.PI*2;
      ring.rotation.x=Math.cos(t*.8+i)*(.07+i*.06);
    });
    if(gaming) rings.forEach((ring,i)=>{
      ring.rotation.z+= (i%2 ? 1 : -1)*Math.PI/4*(step((t-2)/.28)+step((t-4)/.28)+step((t-6)/.28));
    });
    gate.position.z=-.65-1.1*open;
    gate.scale.setScalar(1+open*.25-.32*step((impact-.15)/1.35));
    disc.scale.setScalar(gaming ? .88 : 1);
    disc.position.y=-6*step((t-8.3)/.72);
    disc.visible=t<9.02;
    body.visible=t>=8.56;
    body.rotation.y=blend(-Math.PI*1.08,0,step((t-8.56)/1.52))+.065*Math.sin(linger*tau);
    body.rotation.x=.18*(1-open);
    body.position.set(0,3.31+.085*Math.sin(linger*tau)-6*(1-step((t-8.56)/1.1)),0);
    if(ice) body.rotation.z=.24*Math.sin(impact*3)*Math.exp(-Math.abs(impact)*1.6);
    if(gaming) body.rotation.x+=.34*Math.exp(-Math.abs(impact+.45)*6);
    body.position.y += .055*weight*Math.sin(idle*.85);
    body.rotation.y += .036*weight*Math.sin(.53*idle);
    sparks.forEach(lamp=>{lamp.material.opacity=burst;});
    shower.visible=impact>=0 && impact<4;
    if(shower.visible) {
      flakes.forEach(({s,x,y,z,delay,spin},i)=>{
        const u=Math.max(0,impact-delay);
        flake.position.set(s*(2.45+x*u+.11*Math.sin(spin*u)),.68+y*u-4.1*u*u,z*u);
        flake.rotation.set(spin*u,spin*(u+.3),x*u*3);
        flake.scale.setScalar(u>0 ? 1 : 0);
        flake.updateMatrix();
        shower.setMatrixAt(i,flake.matrix);
      });
      shower.instanceMatrix.needsUpdate=true;
    }
    renderer.render(scene,camera);
    const focal=h*.5*camera.projectionMatrix.elements[5];
    if(disc.visible) project(seal,sealPlane,camera,focal,3.63/800);
    if(body.visible) project(plate,foil,camera,focal,height/1160);
  }

  return {draw,dispose(){
    const materials = new Set<T.Material>();
    scene.traverse(obj=>{
      if(obj instanceof T.InstancedMesh) obj.dispose();
      if(obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Sprite) {
        obj.geometry.dispose();
        materials.add(obj.material);
      }
    });
    materials.forEach(m=>m.dispose());
    halo.dispose();
    shaft.dispose();
    renderer.dispose();
  }};
}
