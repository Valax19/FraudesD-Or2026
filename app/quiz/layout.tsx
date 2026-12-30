import type { Metadata } from "next";
import "@fontsource-variable/cinzel";
import "./quiz.css";

export const metadata: Metadata = {
  title: "Questions pour une Fraude · Fraudes d’Or",
  robots: { index: false, follow: false },
};

export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return <div className="qp">{children}</div>;
}
