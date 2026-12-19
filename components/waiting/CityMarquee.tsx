const CITIES = [
  "LIMOGES",
  "PARIS",
  "BORDEAUX",
  "LAUSANNE",
  "MONTLUÇON",
  "PÉRIGUEUX",
  "BRIVE",
];

type CityMarqueeProps = {
  direction: "left" | "right";
  label: string;
};

export default function CityMarquee({ direction, label }: CityMarqueeProps) {
  return (
    <div
      className={`city-marquee city-marquee--${direction}`}
      role="group"
      aria-label={label}
    >
      <span className="sr-only">{CITIES.join(" · ")}</span>
      <div className="city-marquee__window" aria-hidden="true">
        <div className="city-marquee__track">
          {[0, 1].map((copy) => (
            <ul className="city-marquee__sequence" key={copy}>
              {CITIES.map((city) => (
                <li className="city-marquee__city" key={`${copy}-${city}`}>
                  <span className="city-marquee__star" aria-hidden="true">•</span>
                  <span>{city}</span>
                  <span className="city-marquee__star" aria-hidden="true">•</span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
