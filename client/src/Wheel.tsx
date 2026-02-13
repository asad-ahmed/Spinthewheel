import { useRef, useEffect, useCallback } from "react";
import confetti from "canvas-confetti";
import styles from "./Wheel.module.css";

// ── Color palette for slices ────────────────────────────────
const COLORS = [
  "#6366f1",
  "#f59e0b",
  "#10b981",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#14b8a6",
  "#f97316",
  "#3b82f6",
  "#84cc16",
  "#e11d48",
  "#06b6d4",
];

interface WheelProps {
  names: string[];
  winnerIndex: number | null;
  onSpinComplete: (index: number) => void;
}

const WHEEL_SIZE = 380; // px  (canvas is 2× for retina)
const CENTER = WHEEL_SIZE / 2;
const RADIUS = CENTER - 12;

// Spin parameters
const MIN_ROTATIONS = 6;
const MAX_ROTATIONS = 10;
const SPIN_DURATION_MS = 4500;

export default function Wheel({ names, winnerIndex, onSpinComplete }: WheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const currentAngleRef = useRef(0); // cumulative rotation offset (radians)
  const animFrameRef = useRef(0);
  const isSpinningRef = useRef(false);

  // ── Draw the wheel at a given rotation angle ──────────────
  const draw = useCallback(
    (rotationAngle: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d")!;
      const dpr = window.devicePixelRatio || 1;
      const size = WHEEL_SIZE * dpr;

      canvas.width = size;
      canvas.height = size;
      ctx.scale(dpr, dpr);

      ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);

      if (names.length === 0) {
        // Empty state
        ctx.beginPath();
        ctx.arc(CENTER, CENTER, RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = "600 16px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("Add names to spin", CENTER, CENTER);
        return;
      }

      const sliceAngle = (Math.PI * 2) / names.length;

      names.forEach((name, i) => {
        const startAngle = rotationAngle + i * sliceAngle;
        const endAngle = startAngle + sliceAngle;

        // Slice
        ctx.beginPath();
        ctx.moveTo(CENTER, CENTER);
        ctx.arc(CENTER, CENTER, RADIUS, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length];
        ctx.fill();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Text
        ctx.save();
        ctx.translate(CENTER, CENTER);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        const fontSize = names.length > 12 ? 11 : names.length > 8 ? 13 : 15;
        ctx.font = `600 ${fontSize}px Inter, sans-serif`;
        const maxLen = RADIUS - 30;
        const text = truncateText(ctx, name, maxLen);
        ctx.fillText(text, RADIUS - 16, 0);
        ctx.restore();
      });

      // Center circle
      ctx.beginPath();
      ctx.arc(CENTER, CENTER, 18, 0, Math.PI * 2);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(CENTER, CENTER, 14, 0, Math.PI * 2);
      ctx.fillStyle = "#6366f1";
      ctx.fill();
    },
    [names]
  );

  // ── Animate spin ──────────────────────────────────────────
  useEffect(() => {
    if (winnerIndex === null || names.length === 0) return;
    if (isSpinningRef.current) return;
    isSpinningRef.current = true;

    const n = names.length;
    const sliceAngle = (Math.PI * 2) / n;

    // We want the winning slice to land under the pointer at the top.
    // Pointer is at angle = -PI/2 (12-o'clock).
    // After rotation, slice i occupies [rotation + i*sliceAngle, rotation + (i+1)*sliceAngle].
    // We need the center of winnerIndex's slice to be at -PI/2.
    // So: rotation + winnerIndex*sliceAngle + sliceAngle/2 = -PI/2  (mod 2PI)
    // => targetRotation = -PI/2 - winnerIndex*sliceAngle - sliceAngle/2

    const targetSliceCenter =
      -Math.PI / 2 - winnerIndex * sliceAngle - sliceAngle / 2;

    // Add some randomness within the slice so it doesn't always land dead-center
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.6;
    const baseTarget = targetSliceCenter + jitter;

    // Normalize so target is ahead of current
    const fullRotations =
      MIN_ROTATIONS +
      Math.floor(Math.random() * (MAX_ROTATIONS - MIN_ROTATIONS + 1));
    const totalRotation =
      fullRotations * Math.PI * 2 +
      ((baseTarget - currentAngleRef.current) % (Math.PI * 2)) -
      // ensure positive forward spin
      (((baseTarget - currentAngleRef.current) % (Math.PI * 2)) > 0
        ? 0
        : -Math.PI * 2);

    // Make sure we always spin a lot forward
    const endAngle = currentAngleRef.current + Math.abs(totalRotation) + fullRotations * Math.PI * 2;
    // Recalculate: we want endAngle mod 2PI to equal baseTarget mod 2PI
    const adjustedEnd = (() => {
      // Find an end angle that: 1) is far enough ahead, 2) mod 2PI = baseTarget mod 2PI
      let target = baseTarget;
      // normalize target to [0, 2PI)
      while (target < 0) target += Math.PI * 2;
      target = target % (Math.PI * 2);
      // start from current + fullRotations * 2PI, then find the nearest angle matching target
      let e = currentAngleRef.current + fullRotations * Math.PI * 2;
      // normalize e to see where we are in current revolution
      const emod = ((e % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      // how much more to add to reach target
      let extra = target - emod;
      if (extra < 0) extra += Math.PI * 2;
      return e + extra;
    })();

    const startAngle = currentAngleRef.current;
    const delta = adjustedEnd - startAngle;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / SPIN_DURATION_MS, 1);

      // Ease-out cubic for realistic deceleration
      const eased = 1 - Math.pow(1 - t, 3);

      const angle = startAngle + delta * eased;
      currentAngleRef.current = angle;
      draw(angle);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        // Spin complete
        isSpinningRef.current = false;
        currentAngleRef.current = adjustedEnd;

        // Fire confetti!
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.55 },
          colors: ["#6366f1", "#a78bfa", "#f59e0b", "#10b981", "#ef4444", "#ec4899"],
        });
        confetti({
          particleCount: 80,
          angle: 60,
          spread: 55,
          origin: { x: 0, y: 0.55 },
        });
        confetti({
          particleCount: 80,
          angle: 120,
          spread: 55,
          origin: { x: 1, y: 0.55 },
        });

        onSpinComplete(winnerIndex);
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animFrameRef.current);
  }, [winnerIndex, names.length, draw, onSpinComplete]);

  // ── Redraw when names change (not during spin) ────────────
  useEffect(() => {
    if (!isSpinningRef.current) {
      draw(currentAngleRef.current);
    }
  }, [names, draw]);

  return (
    <div className={styles.wheelWrapper}>
      {/* Pointer / indicator */}
      <div className={styles.pointer} />
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}
      />
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────
function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 0 && ctx.measureText(truncated + "...").width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return truncated + "...";
}
