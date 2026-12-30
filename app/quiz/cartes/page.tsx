import { allowed, requireQuiz } from "@/lib/quiz/access";
import Cards from "@/components/quiz/Cards";
import { readShow } from "@/lib/quiz/store";

export const metadata = { title: "Les cartes · Fraudes d’Or" };
export default async function CardsPage() {
  const session = await requireQuiz(false);
  const show = await allowed(session, true) ? await readShow() : null;
  const entries = show?.bank.players.flatMap(({ id, name, portrait, photo, cards }) =>
    cards ? [{ face: { id, name, portrait, photo }, cards }] : []) ?? [];
  return <Cards entries={entries}/>;
}
