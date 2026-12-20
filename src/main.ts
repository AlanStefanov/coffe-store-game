import "./ui/styles.css";
import { GameApp } from "./app/game";

const uiRoot = document.getElementById("ui-root");
if (!uiRoot) {
  throw new Error("No se encontró #ui-root");
}

const app = new GameApp(uiRoot);
void app.start();
