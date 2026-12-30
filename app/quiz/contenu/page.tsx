import { requireQuiz } from "@/lib/quiz/access";
import Editor from "@/components/quiz/Editor";

export const metadata = { title: "Contenu · Questions pour une Fraude" };
export default async function ContentPage() {
  await requireQuiz(true);
  return <Editor />;
}
