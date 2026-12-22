import { ConverterBoard } from "./ConverterBoard";

export function CircuitBoardArt() {
  return (
    <div className="circuit-art" aria-hidden="true">
      <ConverterBoard />
    </div>
  );
}

export function CategorySignal({ category }: { category: string }) {
  const [input, output] = category.split("_");
  return (
    <span className="category-signal" aria-hidden="true">
      <span className="signal-terminal">{input === "ac" ? "∿" : "⎓"}</span>
      <span className="signal-arrow">→</span>
      <span className="signal-terminal">{output === "ac" ? "∿" : "⎓"}</span>
    </span>
  );
}
