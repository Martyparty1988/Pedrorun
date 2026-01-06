// Achievements systém
export class Achievements {
    constructor() {
        this.achievements = {
            firstBlood: {
                id: 'firstBlood',
                name: 'První krev',
                description: 'Dosáhni 1000 bodů',
                icon: '🩸',
                threshold: 1000,
                unlocked: false
            },
            speedDemon: {
                id: 'speedDemon',
                name: 'Rychlostní démon',
                description: 'Dosáhni maximální rychlosti',
                icon: '⚡',
                condition: 'maxSpeed',
                unlocked: false
            },
            comboMaster: {
                id: 'comboMaster',
                name: 'Combo master',
                description: 'Dosáhni 20x combo',
                icon: '🔥',
                threshold: 20,
                type: 'combo',
                unlocked: false
            },
            survivor: {
                id: 'survivor',
                name: 'Přeživší',
                description: 'Přežij 2 minuty',
                icon: '💀',
                threshold: 120,
                type: 'time',
                unlocked: false
            },
            collector: {
                id: 'collector',
                name: 'Sběratel',
                description: 'Získej 50 power-upů',
                icon: '💎',
                threshold: 50,
                type: 'powerups',
                unlocked: false
            },
            jumper: {
                id: 'jumper',
                name: 'Skokán',
                description: 'Proved 100 skoků',
                icon: '🦘',
                threshold: 100,
                type: 'jumps',
                unlocked: false
            },
            dasher: {
                id: 'dasher',
                name: 'Bleskový',
                description: 'Proved 50 dashů',
                icon: '💨',
                threshold: 50,
                type: 'dashes',
                unlocked: false
            },
            dodger: {
                id: 'dodger',
                name: 'Uhýbač',
                description: 'Vyhni se 100 překážkám',
                icon: '🎯',
                threshold: 100,
                type: 'dodges',
                unlocked: false
            },
            legend: {
                id: 'legend',
                name: 'Legenda',
                description: 'Dosáhni 10 000 bodů',
                icon: '👑',
                threshold: 10000,
                unlocked: false
            },
            godMode: {
                id: 'godMode',
                name: 'God Mode',
                description: 'Dosáhni 50x combo',
                icon: '🌟',
                threshold: 50,
                type: 'combo',
                unlocked: false
            }
        };
        
        this.loadProgress();
        this.notifications = [];
    }
    
    loadProgress() {
        const saved = localStorage.getItem('fp3d_achievements');
        if (saved) {
            try {
                const progress = JSON.parse(saved);
                Object.keys(progress).forEach(id => {
                    if (this.achievements[id]) {
                        this.achievements[id].unlocked = progress[id];
                    }
                });
            } catch (e) {
                console.error('Failed to load achievements:', e);
            }
        }
    }
    
    saveProgress() {
        const progress = {};
        Object.values(this.achievements).forEach(ach => {
            progress[ach.id] = ach.unlocked;
        });
        localStorage.setItem('fp3d_achievements', JSON.stringify(progress));
    }
    
    check(gameState) {
        const newUnlocks = [];
        
        // Score achievements
        if (gameState.score >= 1000 && !this.achievements.firstBlood.unlocked) {
            this.unlock('firstBlood');
            newUnlocks.push(this.achievements.firstBlood);
        }
        
        if (gameState.score >= 10000 && !this.achievements.legend.unlocked) {
            this.unlock('legend');
            newUnlocks.push(this.achievements.legend);
        }
        
        // Combo achievements
        if (gameState.combo >= 20 && !this.achievements.comboMaster.unlocked) {
            this.unlock('comboMaster');
            newUnlocks.push(this.achievements.comboMaster);
        }
        
        if (gameState.combo >= 50 && !this.achievements.godMode.unlocked) {
            this.unlock('godMode');
            newUnlocks.push(this.achievements.godMode);
        }
        
        // Speed achievement
        if (gameState.speed >= gameState.maxSpeed && !this.achievements.speedDemon.unlocked) {
            this.unlock('speedDemon');
            newUnlocks.push(this.achievements.speedDemon);
        }
        
        // Time achievement
        const playTime = (Date.now() - gameState.startTime) / 1000;
        if (playTime >= 120 && !this.achievements.survivor.unlocked) {
            this.unlock('survivor');
            newUnlocks.push(this.achievements.survivor);
        }
        
        // Stats achievements
        if (gameState.runStats.powerups >= 50 && !this.achievements.collector.unlocked) {
            this.unlock('collector');
            newUnlocks.push(this.achievements.collector);
        }
        
        if (gameState.runStats.jumps >= 100 && !this.achievements.jumper.unlocked) {
            this.unlock('jumper');
            newUnlocks.push(this.achievements.jumper);
        }
        
        if (gameState.runStats.dashes >= 50 && !this.achievements.dasher.unlocked) {
            this.unlock('dasher');
            newUnlocks.push(this.achievements.dasher);
        }
        
        if (gameState.runStats.obstaclesDodged >= 100 && !this.achievements.dodger.unlocked) {
            this.unlock('dodger');
            newUnlocks.push(this.achievements.dodger);
        }
        
        return newUnlocks;
    }
    
    unlock(achievementId) {
        const ach = this.achievements[achievementId];
        if (ach && !ach.unlocked) {
            ach.unlocked = true;
            this.saveProgress();
            return true;
        }
        return false;
    }
    
    getProgress() {
        const total = Object.keys(this.achievements).length;
        const unlocked = Object.values(this.achievements).filter(a => a.unlocked).length;
        return { unlocked, total, percentage: Math.round((unlocked / total) * 100) };
    }
    
    getAll() {
        return Object.values(this.achievements);
    }
}
