import { createRankingClient } from "../services/ranking";
import { loadLocalProfile, saveLocalProfile } from "../services/storage/local-save";
import { mountIntroFrame, renderIntro } from "../scenes/intro-scene";
import { renderMenu } from "../scenes/menu-scene";
import { renderNameEntry } from "../scenes/name-entry-scene";
import { runLevel } from "./level-session";
import { cafe01 } from "../campaign/cafes/cafe-01";
import { renderResults } from "../scenes/results-scene";
import { createId, nowIso } from "../shared/utils";
import type { PlayerProfile, RunResult } from "../shared/types";
import { gameState, setLastResult, setProfile, setScene } from "./state";
import { appConfig } from "./config";
import type { RankingClient } from "../services/ranking";

export class GameApp {
  private uiRoot: HTMLElement;
  private rankingPromise: Promise<RankingClient>;

  constructor(uiRoot: HTMLElement) {
    this.uiRoot = uiRoot;
    this.rankingPromise = createRankingClient();
  }

  async start(): Promise<void> {
    try {
      const profile = loadLocalProfile();
      if (profile) setProfile(profile);
      this.showIntro();
    } catch (err) {
      console.error("Error al iniciar la app:", err);
      this.showFatalFallback("No pude iniciar el turno. Recargá la página y probamos de nuevo.");
    }
  }

  private showIntro(): void {
    try {
      setScene("intro");
      const hasProfile = Boolean(gameState.profile);
      renderIntro(this.uiRoot, {
        ctaLabel: hasProfile ? "Entrar al menú" : "Empezar turno",
        note: hasProfile
          ? `Volviste, ${gameState.profile?.displayName ?? "barista"}. El delantal sigue juzgándote.`
          : "Tip: sonreí. El cliente \"está en un proceso\".",
        onContinue: () => {
          if (gameState.profile) {
            void this.showMenu();
          } else {
            this.showNameEntry();
          }
        },
      });
    } catch (err) {
      this.handleNavigationError("intro", err);
    }
  }

  private showNameEntry(): void {
    try {
      setScene("name-entry");
      const isNameChange = Boolean(gameState.profile);
      renderNameEntry(this.uiRoot, {
        initialName: gameState.profile?.displayName ?? "",
        canCancel: isNameChange,
        onCancel: () => void this.showMenu(),
        onSubmit: async (name) => {
          const profile: PlayerProfile = {
            playerId: gameState.profile?.playerId ?? createId("p"),
            displayName: name,
            createdAt: gameState.profile?.createdAt ?? nowIso(),
          };
          try {
            saveLocalProfile(profile);
          } catch (err) {
            console.error("No se pudo guardar el perfil local:", err);
            throw err; // la escena muestra el error y mantiene el formulario
          }
          setProfile(profile);

          try {
            const ranking = await this.rankingPromise;
            await ranking.upsertProfile(profile);
          } catch (err) {
            // Fallback local: si falla remoto, el jugador igual puede seguir.
            console.warn("No se pudo registrar el perfil en ranking remoto (fallback local):", err);
          }
          if (isNameChange) await this.showMenu();
          else await this.playTestRun();
        },
      });
    } catch (err) {
      this.handleNavigationError("name-entry", err);
    }
  }

  private async showMenu(): Promise<void> {
    if (!gameState.profile) {
      this.showNameEntry();
      return;
    }
    try {
      setScene("menu");
      let leaderboard: Awaited<ReturnType<RankingClient["getTopScores"]>> = [];
      let status = "Listo para abrir la cafetería más insoportablemente aesthetic del barrio.";
      try {
        const ranking = await this.rankingPromise;
        leaderboard = await ranking.getTopScores(10);
        status = `Ranking listo (${appConfig.rankingMode}). Top ${leaderboard.length}.`;
      } catch (err) {
        console.warn("No se pudo leer ranking:", err);
        status = `No pude leer el ranking (${appConfig.rankingMode}). Podés jugar igual, el ego se banca solo.`;
      }
      renderMenu(this.uiRoot, {
        profile: gameState.profile,
        leaderboard,
        status,
        onPlay: () => void this.playTestRun(),
        onChangeName: () => this.showNameEntry(),
        onBackToIntro: () => this.showIntro(),
      });
    } catch (err) {
      this.handleNavigationError("menu", err);
    }
  }

  private async playTestRun(): Promise<void> {
    if (!gameState.profile) {
      this.showNameEntry();
      return;
    }
    try {
      setScene("level");
      const config = cafe01.levels[0];
      const gameRoot = document.getElementById("game-root");
      if (!gameRoot) throw new Error("No se encontró #game-root");

      const outcome = await runLevel({
        config,
        levelTitle: `${cafe01.name} · Nivel ${config.level}`,
        playerName: gameState.profile.displayName,
        gameRoot,
        uiRoot: this.uiRoot,
      });

      const result: RunResult = {
        runId: createId("r"),
        playerId: gameState.profile.playerId,
        displayName: gameState.profile.displayName,
        score: outcome.state.score,
        cafeReached: config.cafeId,
        levelReached: config.level,
        durationMs: outcome.durationMs,
        createdAt: nowIso(),
      };
      setLastResult(result);
      await this.showResults(result, outcome.state.status === "won" ? "ganado" : "perdido");
    } catch (err) {
      this.handleNavigationError("level", err);
    }
  }

  private async showResults(result: RunResult, outcome: "ganado" | "perdido"): Promise<void> {
    try {
      setScene("results");
      let submitStatus = "Enviando puntaje al ranking...";

      const render = (status: string): void => {
        renderResults(this.uiRoot, {
          result,
          outcome,
          submitStatus: status,
          onBack: () => void this.showMenu(),
          onPlayAgain: () => void this.playTestRun(),
        });
      };

      render(submitStatus);
      try {
        const ranking = await this.rankingPromise;
        await ranking.submitRun(result);
        submitStatus = "Puntaje guardado en ranking. La falsa modestia también suma.";
      } catch (err) {
        console.warn("No se pudo enviar el puntaje:", err);
        submitStatus = "No se pudo enviar el puntaje al ranking remoto. El resultado quedó en esta sesión.";
      }
      // Evita re-render si el jugador ya navegó a otra escena.
      if (gameState.scene === "results" && gameState.lastResult?.runId === result.runId) {
        render(submitStatus);
      }
    } catch (err) {
      this.handleNavigationError("results", err);
    }
  }

  private handleNavigationError(scene: string, err: unknown): void {
    console.error(`Error de navegación en escena "${scene}":`, err);
    if (gameState.profile) {
      this.showFatalFallback(
        "Algo salió mal en la navegación. Volvamos al menú antes de que se enfríe el café.",
        () => {
          void this.showMenu();
        },
        "Volver al menú",
      );
      return;
    }
    this.showFatalFallback(
      "Algo salió mal en la navegación. Volvemos a la intro para retomar el turno.",
      () => {
        this.showIntro();
      },
      "Ir a la intro",
    );
  }

  private showFatalFallback(message: string, action?: () => void, actionLabel = "Reintentar"): void {
    setScene("intro");
    mountIntroFrame(this.uiRoot, `
      <div class="intro__main lobby-main lobby-main--error">
        <section class="lobby-card lobby-card--error">
          <p class="lobby-eyebrow">Sistema de emergencias baristas</p>
          <h2 class="lobby-card__title">Se nos derramó el café</h2>
          <p class="lobby-card__lead">${escapeHtml(message)}</p>
          ${action ? `<div class="lobby-actions"><button id="btn-fallback" class="intro__cta" type="button">${escapeHtml(actionLabel)}</button></div>` : ""}
        </section>
      </div>
    `, { compact: true });
    const btn = this.uiRoot.querySelector<HTMLButtonElement>("#btn-fallback");
    if (action && btn) btn.addEventListener("click", action, { once: true });
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}
