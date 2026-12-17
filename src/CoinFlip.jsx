
import React, { useState } from "react";
import "./CoinFlip.css";

const CoinFlip = () => {
  const [choice, setChoice] = useState("Heads");
  const [result, setResult] = useState("");
  const [flipping, setFlipping] = useState(false);
  const [pendingResult, setPendingResult] = useState("");

  const [points, setPoints] = useState(() => {
    return Number(localStorage.getItem("spendwise-lucky-flip-points")) || 0;
  });

  const flipCoin = () => {
    if (flipping) return;

    const coinResult = Math.random() < 0.5 ? "Heads" : "Tails";

    setPendingResult(coinResult);
    setResult("");
    setFlipping(true);

    setTimeout(() => {
      setResult(coinResult);
      setFlipping(false);

      if (coinResult === choice) {
        setPoints((previousPoints) => {
          const updatedPoints = previousPoints + 10;

          localStorage.setItem(
            "spendwise-lucky-flip-points",
            String(updatedPoints)
          );

          return updatedPoints;
        });
      }
    }, 1400);
  };

  return (
    <div className="lucky-flip-card">
      <h3 className="lucky-flip-heading">Lucky Flip</h3>

      <div className="coin-area">
        <div className="coin-scene">
          <div
            className={`coin ${
              flipping
                ? `coin-flipping coin-${pendingResult.toLowerCase()}`
                : `coin-${result.toLowerCase() || "heads"}`
            }`}
          >
            <div className="coin-face coin-heads">
              <span>H</span>
            </div>

            <div className="coin-face coin-tails">
              <span>T</span>
            </div>
          </div>
        </div>
      </div>

      <div className="coin-choices">
        <button
          className={choice === "Heads" ? "selected" : ""}
          onClick={() => setChoice("Heads")}
          disabled={flipping}
        >
          Heads
        </button>

        <button
          className={choice === "Tails" ? "selected" : ""}
          onClick={() => setChoice("Tails")}
          disabled={flipping}
        >
          Tails
        </button>
      </div>

      <button
        className="coin-flip-button"
        onClick={flipCoin}
        disabled={flipping}
      >
        {flipping ? "Flipping..." : "Flip Coin"}
      </button>

      {result && (
        <p className="coin-result">
          {result === choice ? "Correct! +10 points" : `${result}! Try again`}
        </p>
      )}

      <div className="coin-points">
        <span>🏆</span>
        <span>Points: {points}</span>
      </div>
    </div>
  );
};

export default CoinFlip;
