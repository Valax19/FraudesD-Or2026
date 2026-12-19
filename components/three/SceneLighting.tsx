export default function SceneLighting() {
  return (
    <>
      <ambientLight intensity={0.035} color="#9a8a69" />
      <hemisphereLight args={["#262626", "#020202", 0.12]} />
    </>
  );
}
