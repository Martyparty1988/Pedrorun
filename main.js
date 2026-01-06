// ZMĚNA: Tento soubor nyní správně importuje a spouští hru.
import { GameCore } from './game-core.js';

// Přidáme malý delay, aby se prohlížeč stihl inicializovat
window.addEventListener('load', () => {
    setTimeout(() => {
        try {
            new GameCore();
        } catch (e) {
            console.error("Inicializace hry selhala:", e);
        }
    }, 100);
});
