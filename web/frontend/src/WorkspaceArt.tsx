const terminalPads = Array.from({ length: 8 }, (_, index) => <i key={index} />);

export function CircuitBoardArt() {
  return (
    <div className="circuit-art" aria-hidden="true">
      <div className="circuit-board">
        <div className="board-traces" />
        <div className="board-pads board-pads-in">{terminalPads}</div>
        <div className="board-pads board-pads-out">{terminalPads}</div>
        <div className="board-module board-module-main"><i /></div>
        <div className="board-module board-module-secondary"><i /></div>
        <div className="board-inductor"><i /></div>
        <div className="board-cans"><i /><i /><i /></div>
        <div className="board-vias"><i /><i /><i /><i /></div>
      </div>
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
