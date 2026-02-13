import { useState, useCallback } from "react";
import Wheel from "./Wheel";
import styles from "./App.module.css";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

function App() {
  const [names, setNames] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [winner, setWinner] = useState<string | null>(null);

  const addName = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setNames((prev) => [...prev, trimmed]);
    setInput("");
  };

  const removeName = (index: number) => {
    setNames((prev) => prev.filter((_, i) => i !== index));
    setWinner(null);
    setWinnerIndex(null);
  };

  const handleSpin = useCallback(async () => {
    if (names.length === 0 || spinning) return;
    setSpinning(true);
    setWinner(null);
    setWinnerIndex(null);

    try {
      const res = await fetch(`${API_BASE}/api/spin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names }),
      });
      const data = await res.json();
      // Set winner index – the Wheel component will animate to this slice
      setWinnerIndex(data.winnerIndex);
    } catch {
      alert("Failed to reach the server. Is it running?");
      setSpinning(false);
    }
  }, [names, spinning]);

  const handleSpinComplete = useCallback(
    (idx: number) => {
      setWinner(names[idx]);
      setSpinning(false);
    },
    [names]
  );

  const handleReset = () => {
    setNames([]);
    setInput("");
    setWinner(null);
    setWinnerIndex(null);
    setSpinning(false);
  };

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Spin the Wheel</h1>

      {/* ── Name input ────────────────────────────── */}
      <div className={styles.inputRow}>
        <input
          type="text"
          placeholder="Enter a name..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addName()}
          disabled={spinning}
          className={styles.nameInput}
        />
        <button
          onClick={addName}
          disabled={spinning || !input.trim()}
          className={styles.addBtn}
        >
          Add
        </button>
      </div>

      {/* ── Name list ─────────────────────────────── */}
      {names.length > 0 && (
        <ul className={styles.nameList}>
          {names.map((n, i) => (
            <li key={i} className={styles.nameItem}>
              <span className={styles.nameText}>{n}</span>
              <button
                onClick={() => removeName(i)}
                disabled={spinning}
                className={styles.removeBtn}
                aria-label={`Remove ${n}`}
              >
                &times;
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* ── Wheel ─────────────────────────────────── */}
      <div className={styles.wheelSection}>
        <Wheel
          names={names}
          winnerIndex={winnerIndex}
          onSpinComplete={handleSpinComplete}
        />
      </div>

      {/* ── Controls ──────────────────────────────── */}
      <div className={styles.controls}>
        <button
          onClick={handleSpin}
          disabled={spinning || names.length === 0}
          className={styles.spinBtn}
        >
          {spinning ? "Spinning..." : "Spin"}
        </button>
        <button onClick={handleReset} className={styles.resetBtn}>
          Reset
        </button>
      </div>

      {/* ── Winner ────────────────────────────────── */}
      {winner && (
        <div className={styles.winnerPanel}>
          <span className={styles.winnerLabel}>Winner</span>
          <span className={styles.winnerName}>{winner}</span>
        </div>
      )}
    </div>
  );
}

export default App;
