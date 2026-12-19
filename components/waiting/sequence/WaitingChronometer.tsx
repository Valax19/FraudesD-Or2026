export default function WaitingChronometer({ remainingSeconds }: { remainingSeconds: number }) {
  const days = Math.floor(remainingSeconds / 86_400);
  const hours = Math.floor((remainingSeconds % 86_400) / 3_600);
  const minutes = Math.floor((remainingSeconds % 3_600) / 60);
  const seconds = remainingSeconds % 60;
  const formatted = [days, hours, minutes, seconds]
    .map((value) => value.toString().padStart(2, "0"))
    .join(" : ");

  return (
    <aside
      className="waiting-chronometer"
      aria-label={`Temps restant : ${days} jours, ${hours} heures, ${minutes} minutes et ${seconds} secondes`}
      aria-live="off"
    >
      <span className="waiting-chronometer__parts" aria-hidden="true">{formatted}</span>
    </aside>
  );
}
