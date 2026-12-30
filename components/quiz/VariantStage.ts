import * as T from "three";

const step = (x:number) => T.MathUtils.smoothstep(x,0,1);

// Short push-ins on the kick and reverse angles on the two-second cuts.
// The pause before the downbeat is deliberately almost still.
export function arenaCamera(p:T.Vector3,t:number) {
  if(t<2) {
    const k=1-(1-t/2)**3;
    p.set(-2+2*k,.84+2.2*k,18-10*k);
    return .13*(1-k);
  }
  if(t<8) {
    const shot=Math.floor(t/2);
    const side=shot===2 ? -1 : 1;
    const u=t%2;
    const k=.74*step(u/.4)+.26*step(u/1.94);
    p.set(side*(5.2-k*3.35),shot===2 ? 7-3*k : 1.12+1.6*k,9.3-1.6*k+.6*step((u-1.8)/.2));
    return side*(.18*(1-k)-.045);
  }
  if(t<10) {
    const k=step((t-8)/1.08);
    p.set(-4.6+4.6*k,.96+2.15*k,9-2*k);
    return -.16*(1-k);
  }
  const u=t-10, punch=1-Math.exp(-7*u);
  p.set(.55*Math.sin(u*2)*Math.exp(-u),3.11+.31*punch,7+4.3*punch-1.4*step(u/6));
  return .045*Math.sin(u*22)*Math.exp(-5*u);
}

// A single floating crane passage circles the clues and accelerates into
// a wide reverse sweep on the drop. The last bar settles on the card axis.
export function clubCamera(p:T.Vector3,t:number) {
  const end=step((t-10)/6), u=Math.max(0,t-10);
  const a=.57*Math.cos(t*Math.PI/2+.24)*(1-step((t-7)/3));
  const radius=9.25+3.1*(1-step(t/2))-.88*Math.sin(t*1.52)-1.4*step((t-7)/3);
  const z=radius*Math.cos(a);
  const lift=2.1*Math.sin(t*1.4-.7)*(1-step((t-8)/2));
  p.set(radius*Math.sin(a)+1.55*Math.sin(u*1.35)*(1-end),3.42+lift+.52*Math.sin(u*2)*(1-end),
    t<10 ? z : 7.85-.88*Math.sin(15.2)+3.6*(1-Math.exp(-u*3.3))-(1.55-.88*Math.sin(15.2))*end);
  return .084*Math.sin(t*1.65)*(1-end);
}

// Two instanced light banks. The arena uses tiered LED meters and the club
// projects moving fans from either side of the stage, behind the seal.
export function lightRig(scene:T.Scene,gaming:boolean) {
  const count=gaming ? 48 : 26;
  const object=new T.Object3D();
  const geometry=new T.BoxGeometry(1,1,1).translate(0,.5,0);
  const lights=new T.InstancedMesh(geometry,new T.MeshBasicMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  }),count);
  lights.frustumCulled=false;
  scene.add(lights);
  const gold=new T.Color(0xffaf21), cyan=new T.Color(0x54faff);
  const violet=new T.Color(0xb24bff), pink=new T.Color(0xff388b);
  const color=new T.Color();
  return (time:number,idle:number,beat:number)=>{
    const t=time+idle;
    const relax=step((time-13)/3);
    const pulse=Math.exp(-9*(t%.5));
    const drop=Math.exp(-Math.abs(time-10)*3);
    const blackout=gaming ? step((time-8)/.6)*(1-step((time-9.85)/.15)) : 0;
    lights.material.opacity=(gaming ? .75 : .58)*(1-.68*relax)*(1-blackout);
    for(let i=0;i<count;i++) {
      const side=i%2 ? 1 : -1;
      const j=Math.floor(i/2);
      if(gaming) {
        const wave=.5+.5*Math.cos(j*.54-4*t);
        object.position.set(side*(3.25+j*.24),.32,-3.3-.45*Math.cos(j*.45));
        object.scale.set(.135,1+wave*3.7+pulse*(1-relax)*2+drop*4,.07);
        object.rotation.z=side*.16;
        color.copy(gold).lerp(cyan,step(Math.cos(j*.35-3*t))* .86);
      } else {
        object.position.set(side*4.85,.38,-2.6);
        object.rotation.set(-.18,0,side*(j*.098-.46+.4*Math.sin(t*1.45)+.25*drop));
        object.scale.set(.013+.014*pulse,14,.014);
        color.copy(j%3 ? violet : cyan).lerp(pink,.5+.48*Math.sin(t*2+j*.25));
      }
      object.updateMatrix();
      lights.setMatrixAt(i,object.matrix);
      lights.setColorAt(i,color.multiplyScalar(.62+beat+drop+.34*pulse));
    }
    lights.instanceMatrix.needsUpdate=true;
    lights.instanceColor!.needsUpdate=true;
    return blackout;
  };
}
