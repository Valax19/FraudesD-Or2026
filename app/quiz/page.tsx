import { requireQuiz } from "@/lib/quiz/access";
import Broadcast from "@/components/quiz/Broadcast";

export default async function QuizPage() {
  await requireQuiz(false);
  return <Broadcast />;
}
