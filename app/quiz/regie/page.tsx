import { requireQuiz } from "@/lib/quiz/access";
import Desk from "@/components/quiz/Desk";

export const metadata = { title: "Régie · Questions pour une Fraude" };
export default async function DeskPage() {
  await requireQuiz(true);
  return <Desk />;
}
