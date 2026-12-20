import { createRankingClient } from "../services/ranking";
import { loadLocalProfile, saveLocalProfile } from "../services/storage/local-save";
import { renderIntro } from "../scenes/intro-scene";
import { renderMenu } from "../scenes/menu-scene";
import { renderNameEntry } from "../scenes/name-entry-scene";
import { renderHud } from "../scenes/level-scene";
import { renderResults } from "../scenes/results-scene";
import { createId, nowIso, sleep } from "../shared/utils";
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
    const profile = loadLocalProfile();
    if (profile) setProfile(profile);
    this.showIntro();
  }

  private showIntro(): void {
    setScene("intro");
    renderIntro(this.uiRoot, () => this.showNameEntry());
  }

  private showNameEntry(): void {
    setScene("name-entry");
    renderNameEntry(this.uiRoot, gameState.profile?.displayName ?? "", async (name) => {
      const existingProfile = gameState.profile;
      const profile: PlayerProfile = {
        playerId: existingProfile?.playerId ?? createId("p"),
        displayName: name,
        createdAt: existingProfile?.createdAt ?? nowIso(),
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
      await this.showMenu();
    });
  }

  private async showMenu(): Promise<void> {
    if (!gameState.profile) {
      this.showNameEntry();
      return;
    }
    setScene("menu");
    let leaderboard: Awaited<ReturnType<RankingClient["getTopScores"]>> = [];
    let status = "Listo para abrir la cafetería más insoportablemente aesthetic del barrio.";
    try {
      const ranking = await this.rankingPromise;
      leaderboard = await ranking.getTopScores(10);
      status = `Ranking listo (${appConfig.rankingMode}). Top ${leaderboard.length}.`;
    } catch (err) {
      console.warn("No se pudo leer ranking:", err);
      status = `No pude leer el ranking (${appConfig.rankingMode}). Podés jugar igual.`;
    }
    renderMenu(this.uiRoot, gameState.profile, leaderboard, status, () => void this.playTestRun());
  }

  private async playTestRun(): Promise<void> {
    if (!gameState.profile) return;
    setScene("level");

    // Hito 1: simulación corta para validar flujo + escritura de score.
    const started = Date.now();
    let score = 0;
    let served = 0;
    const target = 5;
    for (let timeLeft = 5; timeLeft >= 1; timeLeft--) {
      served = Math.min(target, served + 1);
      score += 120 + timeLeft * 10;
      renderHud(this.uiRoot, {
        playerName: gameState.profile.displayName,
        score,
        timeLeft,
        served,
        target,
      });
      await sleep(700);
    }

    const result: RunResult = {
      runId: createId("r"),
      playerId: gameState.profile.playerId,
      displayName: gameState.profile.displayName,
      score,
      cafeReached: 1,
      levelReached: 1,
      durationMs: Date.now() - started,
      createdAt: nowIso(),
    };
    setLastResult(result);
    await this.showResults(result);
  }

  private async showResults(result: RunResult): Promise<void> {
    setScene("results");
    let submitStatus = "Enviando puntaje al ranking...";
    renderResults(this.uiRoot, result, submitStatus, () => void this.showMenu());
    try {
      const ranking = await this.rankingPromise;
      await ranking.submitRun(result);
      submitStatus = "Puntaje guardado en ranking. La falsa modestia también suma.";
    } catch (err) {
      console.warn("No se pudo enviar el puntaje:", err);
      submitStatus = "No se pudo enviar el puntaje al ranking remoto. El resultado quedó en esta sesión.";
    }
    renderResults(this.uiRoot, result, submitStatus, () => void this.showMenu());
  }
}
