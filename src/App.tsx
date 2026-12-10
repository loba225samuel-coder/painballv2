import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PaintballGame, type HudState, type RunResult, type Status } from "@/game/engine";
import Hud from "@/components/Hud";
import { GameOverScreen, PauseScreen, StartScreen } from "@/components/Screens";
import { bestScore, loadScores, saveScore, type ScoreRow } from "@/lib/scores";
import { Maximize } from "lucide-react";

const EMPTY_HUD: HudState = {
  hp: 6,
  maxHp: 6,
  score: 0,
  wave: 1,
  combo: 1,
  comboPct: 0,
  enemies: 0,
  coverage: 0,
  ammo: 12,
  mag: 12,
  time: 0,
  dashPct: 1,
  powerName: "",
  powerPct: 0,
};

/* --- aides plein écran / verrouillage d'écran (iOS n'a pas l'API) --- */
const fsElement = () =>
  (document.fullscreenElement || (document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement) ?? null;

async function goFullscreen() {
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" } as FullscreenOptions);
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else return false;
    return true;
  } catch {
    return false;
  }
}

async function leaveFullscreen() {
  try {
    const d = document as Document & { webkitExitFullscreen?: () => Promise<void> };
    if (d.exitFullscreen && fsElement()) await d.exitFullscreen();
    else if (d.webkitExitFullscreen) await d.webkitExitFullscreen();
  } catch {
    /* noop */
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<PaintballGame | null>(null);
  const wakeRef = useRef<{ release: () => void } | null>(null);
  const autoFsRef = useRef(false);

  const [status, setStatus] = useState<Status>("menu");
  const [hud, setHud] = useState<HudState>(EMPTY_HUD);
  const [result, setResult] = useState<RunResult | null>(null);
  const [rows, setRows] = useState<ScoreRow[]>([]);
  const [rank, setRank] = useState<number | null>(null);
  const [muted, setMuted] = useState(() => localStorage.getItem("pb.muted") === "1");
  const [vibe, setVibe] = useState(() => localStorage.getItem("pb.vibe") !== "0");
  const [toast, setToast] = useState<string | null>(null);

  const isTouch = useMemo(
    () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)")?.matches,
    []
  );
  const [portrait, setPortrait] = useState(
    () => typeof window !== "undefined" && window.innerHeight > window.innerWidth
  );
  const [fullscreen, setFullscreen] = useState(false);

  const say = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  /* ---------------- moteur ---------------- */
  useEffect(() => {
    setRows(loadScores());
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = new PaintballGame(canvas, {
      onHud: setHud,
      onStatus: setStatus,
      onGameOver: (r) => {
        setResult(r);
        setRank(null);
      },
    });
    gameRef.current = game;

    let rt = 0;
    const onResize = () => {
      // re-bavure du court coûte cher : on laisse la viewport se stabiliser
      clearTimeout(rt);
      rt = window.setTimeout(() => game.resize(), 90);
    };
    const onOrient = () => setPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrient);
    onOrient();
    const onFsChange = () => setFullscreen(!!fsElement());
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrient);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      clearTimeout(rt);
      game.destroy();
      gameRef.current = null;
    };
  }, []);

  // une rotation pendant une partie = pause, pas de morts gratuites
  useEffect(() => {
    if (isTouch && status === "playing") gameRef.current?.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portrait]);

  /* ---------------- écran reste allumé ---------------- */
  useEffect(() => {
    const wanted = isTouch && status === "playing";
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => void; type: string }> } };
    if (wanted && !wakeRef.current && nav.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((lock) => {
          wakeRef.current = lock;
        })
        .catch(() => {
          /* refusé : pas grave */
        });
    }
    if (!wanted && wakeRef.current) {
      try {
        wakeRef.current.release();
      } catch {
        /* noop */
      }
      wakeRef.current = null;
    }
    const relock = () => {
      if (document.visibilityState === "visible" && wanted && !wakeRef.current && nav.wakeLock) {
        nav.wakeLock.request("screen").then((l) => (wakeRef.current = l)).catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", relock);
    return () => document.removeEventListener("visibilitychange", relock);
  }, [status, isTouch]);

  /* ---------------- actions ---------------- */
  const start = useCallback(async () => {
    setResult(null);
    setRank(null);
    // premier lancement sur mobile : on prend tout l'écran (geste utilisateur requis)
    if (isTouch && !autoFsRef.current && !fsElement()) {
      autoFsRef.current = true;
      const ok = await goFullscreen();
      if (!ok && typeof (document.documentElement as HTMLElement).requestFullscreen !== "function") {
        say("PLEIN ÉCRAN : AJOUTE LE JEU À L'ÉCRAN D'ACCUEIL POUR LE LANCER SANS BARRE DE NAVIGATION");
      }
    }
    gameRef.current?.start();
  }, [isTouch, say]);

  const toMenu = useCallback(() => {
    setResult(null);
    setRank(null);
    gameRef.current?.toMenu();
  }, []);

  const toggleMute = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    setMuted(g.toggleMute());
  }, []);

  const toggleVibe = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    setVibe(g.toggleVibe());
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (fsElement()) {
      await leaveFullscreen();
      setFullscreen(false);
      return;
    }
    const ok = await goFullscreen();
    setFullscreen(!!fsElement());
    if (!ok) say("PLEIN ÉCRAN NON DISPO SUR CE NAVIGATEUR — PASSE PAR « AJOUTER À L'ÉCRAN D'ACCUEIL »");
  }, [say]);

  // raccourcis hors partie (le moteur gère les touches de jeu)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const s = gameRef.current?.status;
      if (s === "menu" && (e.code === "Space" || e.code === "Enter" || e.code === "NumpadEnter")) {
        e.preventDefault();
        void start();
      } else if (s === "gameover" && (e.code === "KeyR" || e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        void start();
      } else if (s === "paused" && (e.code === "Enter" || e.code === "KeyR")) {
        e.preventDefault();
        void start();
      } else if (e.code === "KeyM") {
        toggleMute();
      } else if (e.code === "KeyV") {
        toggleVibe();
      } else if (e.code === "KeyF") {
        void toggleFullscreen();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [start, toggleMute, toggleVibe, toggleFullscreen]);

  const handleSave = useCallback(
    (name: string) => {
      if (rank !== null || !result) return;
      const out = saveScore({
        name: name || "ACE",
        score: result.score,
        wave: result.wave,
        kills: result.kills,
        coverage: result.coverage,
        date: Date.now(),
      });
      setRows(out.rows);
      setRank(out.rank - 1);
    },
    [rank, result]
  );

  return (
    <div className="relative h-full w-full overflow-hidden bg-court-900">
      <canvas
        ref={canvasRef}
        className={"absolute inset-0 h-full w-full " + (status === "playing" ? "cursor-none" : "cursor-default")}
      />

      {/* lignes de balayage : désactivées sur mobile (coûteux pour rien) */}
      <div
        className="scanlines pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{ opacity: status === "playing" && !isTouch ? 1 : 0 }}
      />

      {(status === "playing" || status === "paused") && (
        <Hud
          hud={hud}
          muted={muted}
          vibe={vibe}
          isTouch={isTouch}
          portrait={portrait}
          onPause={() => gameRef.current?.togglePause()}
          onMute={toggleMute}
          onVibe={toggleVibe}
          onFullscreen={toggleFullscreen}
        />
      )}

      {status === "menu" && (
        <StartScreen
          onStart={() => void start()}
          rows={rows}
          best={bestScore(rows)}
          muted={muted}
          onMute={toggleMute}
          isTouch={isTouch}
          vibe={vibe}
          onVibe={toggleVibe}
          fullscreen={fullscreen}
          onFullscreen={() => void toggleFullscreen()}
          portrait={portrait}
        />
      )}

      {status === "paused" && (
        <PauseScreen
          onResume={() => gameRef.current?.resume()}
          onRestart={() => void start()}
          onMenu={toMenu}
          wave={hud.wave}
          score={hud.score}
          isTouch={isTouch}
          muted={muted}
          vibe={vibe}
          onMute={toggleMute}
          onVibe={toggleVibe}
        />
      )}

      {status === "gameover" && result && (
        <GameOverScreen
          result={result}
          rows={rows}
          savedRank={rank}
          onSave={handleSave}
          onRestart={() => void start()}
          onMenu={toMenu}
          isTouch={isTouch}
          muted={muted}
          onMute={toggleMute}
        />
      )}

      {toast && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
          <div className="panel anim-pop flex items-center gap-2 px-3 py-2">
            <Maximize className="h-4 w-4 shrink-0 text-gold" />
            <p className="font-cond text-[11px] font-extrabold leading-tight tracking-[0.14em] text-chalk">{toast}</p>
          </div>
        </div>
      )}
    </div>
  );
}
