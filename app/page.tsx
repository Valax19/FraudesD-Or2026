import WaitingSequence from "@/components/waiting/sequence/WaitingSequence";
import { requireUser } from "@/lib/authorization";

export default async function Home() {
  await requireUser();
  return <WaitingSequence />;
}
