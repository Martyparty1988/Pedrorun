export class GameLogic {
    constructor() {
        this.skills = {
            doubleJump: { unlocked: true, cooldown: 0, duration: 2000 },
            dash: { unlocked: true, cooldown: 0, duration: 5000 },
            superJump: { unlocked: true, cooldown: 0, duration: 3000 }
        };
    }

    getInitialGameState() {
        return {
            isPlaying: true, isPaused: false, isDashing: false,
            score: 0, speed: 8, baseSpeed: 8, maxSpeed: 30,
            startTime: Date.now(),
            playerY: -0.6, playerVelocityY: 0, jumpCount: 0,
            lane: 1, lives: 3, maxLives: 5,
            invincibilityTimer: 0, hasShield: false,
            runStats: { jumps: 0, dashes: 0, powerups: 0, obstaclesDodged: 0 },
            combo: 0,
            comboMultiplier: 1.0,
            lastObstaclePassTime: 0
        };
    }

    resetSkills() {
        Object.values(this.skills).forEach(skill => skill.cooldown = 0);
    }

    updateSkills(delta) {
        if (this.currentGameState && this.currentGameState.invincibilityTimer > 0) {
            this.currentGameState.invincibilityTimer -= delta * 1000;
        }

        for (const skill of Object.values(this.skills)) {
            if (skill.cooldown > 0) {
                skill.cooldown -= delta * 1000;
                if (skill.cooldown < 0) skill.cooldown = 0;
            }
        }
    }
    
    activateSkill(skillName) {
        if(this.skills[skillName]) {
            this.skills[skillName].cooldown = this.skills[skillName].duration;
        }
    }

    canJump(gameState) {
        return gameState.jumpCount < 1 && gameState.playerY <= -0.6 && !gameState.isDoingFrontFlip;
    }

    canDoubleJump(gameState) {
        return gameState.jumpCount < 2 && this.skills.doubleJump.cooldown <= 0;
    }

    canSuperJump(gameState) {
        return this.skills.superJump.cooldown <= 0;
    }

    canDash(gameState) {
        return !gameState.isDashing && this.skills.dash.cooldown <= 0;
    }

    updateScore(gameState, delta) {
        this.currentGameState = gameState;
        
        // Progresivní obtížnost
        gameState.speed = Math.min(gameState.maxSpeed, gameState.baseSpeed + (Date.now() - gameState.startTime) / 2500);
        
        // Skóre s combo multiplikátorem
        const basePoints = Math.floor(gameState.speed * delta * 10);
        gameState.score += Math.floor(basePoints * gameState.comboMultiplier);
        
        // Combo decay po čase
        const timeSinceLastObstacle = Date.now() - gameState.lastObstaclePassTime;
        if (timeSinceLastObstacle > 3000 && gameState.combo > 0) {
            this.resetCombo(gameState);
        }
    }
    
    incrementCombo(gameState) {
        gameState.combo++;
        gameState.comboMultiplier = 1.0 + (gameState.combo * 0.1);
        gameState.lastObstaclePassTime = Date.now();
        return gameState.combo;
    }
    
    resetCombo(gameState) {
        gameState.combo = 0;
        gameState.comboMultiplier = 1.0;
    }

    updatePlayerVerticalPosition(gameState, delta, gravity) {
        if (gameState.playerY > -0.6 || gameState.playerVelocityY !== 0) {
            gameState.playerVelocityY += gravity * delta;
            gameState.playerY += gameState.playerVelocityY * delta;
            if (gameState.playerY <= -0.6) {
                gameState.playerY = -0.6;
                gameState.playerVelocityY = 0;
                gameState.jumpCount = 0;
            }
        }
    }

    collectPowerup(gameState, index, gameObjects) {
        const obj = gameObjects[index];
        if (!obj || !obj.mesh.visible) return null;

        obj.mesh.visible = false;
        gameState.runStats.powerups++;
        
        const { powerupType } = obj;

        if (powerupType === 'shield') gameState.hasShield = true;
        else if (powerupType === 'life') {
            if (gameState.lives < gameState.maxLives) gameState.lives++;
        } else { // 'speed'
            gameState.score += 500;
            gameState.baseSpeed += 1;
            setTimeout(() => gameState.baseSpeed -= 1, 5000);
        }
        
        return powerupType;
    }
    
    consumeShield(gameState) {
        if (gameState.hasShield) {
            gameState.hasShield = false;
            return true;
        }
        return false;
    }

    handlePlayerHit(gameState) {
        gameState.lives--;
        gameState.invincibilityTimer = 2000;
        this.resetCombo(gameState);
        return gameState.lives <= 0;
    }

    getFinalStats(gameState) {
        const stats = { 
            score: gameState.score, 
            time: ((Date.now() - gameState.startTime) / 1000).toFixed(1), 
            ...gameState.runStats 
        };
        const best = localStorage.getItem('fp3d_bestScore') || 0;
        stats.bestScore = Math.max(best, stats.score);
        return stats;
    }

    saveStats(finalStats) {
        localStorage.setItem('fp3d_bestScore', finalStats.bestScore);
    }
    
    loadStats(elements) {
        elements['best-score'].textContent = localStorage.getItem('fp3d_bestScore') || 0;
    }
}
