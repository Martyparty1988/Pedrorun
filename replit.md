# Pedrova jízda

## Overview
A procedural underground runner game set in Prague sewers. Built with vanilla HTML, CSS, and JavaScript using WebGL for 3D rendering.

## Project Structure
- `index.html` - Main game HTML
- `main.js` - Entry point that initializes GameCore
- `game-core.js` - Core game engine
- `game-3d.js` - WebGL 3D rendering
- `game-assets.js` - Asset management
- `game-audio.js` - Audio system
- `game-logic.js` - Game mechanics
- `game-ui.js` - UI components
- `player.js` - Player logic
- `gameObjectFactory.js` - Game object creation
- `environment.js` - Environment/level generation
- `style.css` - Styling
- `server.py` - Static file server for development
- `icons/` - PWA icons
- `manifest.json` - PWA manifest
- `service-worker.js` - PWA service worker

## Running the Project
The game is served via a Python HTTP server on port 5000:
```
python server.py
```

## Technical Details
- Language: JavaScript (ES6 modules)
- Rendering: WebGL
- No build system required - pure static files
- PWA-enabled for mobile installation
