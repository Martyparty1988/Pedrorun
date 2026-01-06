import * as THREE from 'https://cdn.skypack.dev/three@0.132.2';
import { EffectComposer } from 'https://cdn.skypack.dev/three@0.132.2/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://cdn.skypack.dev/three@0.132.2/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://cdn.skypack.dev/three@0.132.2/examples/jsm/postprocessing/UnrealBloomPass.js';
import { Player } from './player.js';
import { Environment } from './environment.js';
import { GameObjectFactory } from './gameObjectFactory.js';

const LANE_WIDTH = 4;

export class Game3D {
    constructor(options) {
        this.canvas = options.canvas;
        this.onCollision = options.onCollision;
        this.onObstacleDodged = options.onObstacleDodged || (() => {});
        this.gameObjects = [];
        this.lastSpawnZ = 0;
        this.currentZone = 'aurora';
        this.zoneLength = 2000;
    }

    async init() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
        this.camera.position.set(0, 4, 10);
        this.clock = new THREE.Clock();
        this.playerCollider = new THREE.Box3();
        this.obstacleCollider = new THREE.Box3();
        
        try {
            this.renderer = new THREE.WebGLRenderer({ 
                canvas: this.canvas, 
                antialias: true, 
                alpha: true, 
                powerPreference: "high-performance",
                failIfMajorPerformanceCaveat: false,
                precision: "mediump" // Lepší kompatibilita pro starší mobily
            });
        } catch (e) {
            console.error("WebGL Renderer creation failed:", e);
            // Fallback na základní renderer bez antialiasingu
            this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas });
        }
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // Sníženo pro výkon
        
        this.setupPostProcessing();
        this.setupWorld();
    }
    
    setupPostProcessing() {
        // Enhanced post-processing pro lepší vizuály
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        
        // Bloom efekt pro neon glow
        const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            0.8,  // strength
            0.4,  // radius
            0.85  // threshold
        );
        this.composer.addPass(bloomPass);
        
        // ChromaticAberration shader
        const aberrationShader = {
            uniforms: {
                'tDiffuse': { value: null },
                'amount': { value: 0.003 },
                'angle': { value: 0.0 }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform float amount;
                uniform float angle;
                varying vec2 vUv;
                void main() {
                    vec2 offset = amount * vec2(cos(angle), sin(angle));
                    vec4 cr = texture2D(tDiffuse, vUv + offset);
                    vec4 cga = texture2D(tDiffuse, vUv);
                    vec4 cb = texture2D(tDiffuse, vUv - offset);
                    gl_FragColor = vec4(cr.r, cga.g, cb.b, cga.a);
                }
            `
        };
        
        const aberrationPass = new THREE.ShaderPass(aberrationShader);
        this.composer.addPass(aberrationPass);
    }

    setupWorld() {
        this.player = new Player();
        this.environment = new Environment();
        this.objectFactory = new GameObjectFactory();
        
        this.scene.fog = new THREE.Fog(0x0D0E1B, 50, 400); 
        this.ambientLight = new THREE.AmbientLight(0xffffff, 2.5); // Extrémně silné okolní světlo
        this.scene.add(this.ambientLight);

        this.scene.add(this.player.mesh);
        this.player.mesh.visible = false;
        
        this.scene.add(this.environment.tunnel, this.environment.floor, this.environment.dustParticles, this.environment.lightRings);
        
        this.shield = this.objectFactory.createShield();
        this.player.mesh.add(this.shield);

        // Přidáme více světel pro maximální viditelnost
        this.keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
        this.keyLight.position.set(0, 10, 5);
        this.scene.add(this.keyLight);

        const fillLight = new THREE.PointLight(0xffffff, 1.5, 50);
        fillLight.position.set(0, 2, -10);
        this.scene.add(fillLight);
        
        // Trail systém pro hráče
        this.setupTrail();
        
        // Camera shake systém
        this.cameraShake = { intensity: 0, decay: 0.95 };
        
        // Particle systém pro efekty
        this.setupParticleSystem();
    }
    
    setupParticleSystem() {
        // Particle pool pro efekty (jump, dash, power-up)
        const particleCount = 100;
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const velocities = [];
        const lifetimes = [];
        
        for (let i = 0; i < particleCount; i++) {
            positions[i * 3] = 0;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = 0;
            velocities.push({ x: 0, y: 0, z: 0 });
            lifetimes.push(0);
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const material = new THREE.PointsMaterial({
            size: 0.2,
            color: 0x00ffff,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending
        });
        
        this.particleSystem = new THREE.Points(geometry, material);
        this.scene.add(this.particleSystem);
        this.particles = { velocities, lifetimes, activeCount: 0 };
    }
    
    emitParticles(position, count, color, velocity) {
        const positions = this.particleSystem.geometry.attributes.position.array;
        const startIdx = this.particles.activeCount;
        
        for (let i = 0; i < count && this.particles.activeCount < 100; i++) {
            const idx = this.particles.activeCount;
            
            positions[idx * 3] = position.x + (Math.random() - 0.5) * 0.5;
            positions[idx * 3 + 1] = position.y + (Math.random() - 0.5) * 0.5;
            positions[idx * 3 + 2] = position.z + (Math.random() - 0.5) * 0.5;
            
            this.particles.velocities[idx] = {
                x: (Math.random() - 0.5) * velocity,
                y: Math.random() * velocity * 0.5,
                z: (Math.random() - 0.5) * velocity * 0.5
            };
            
            this.particles.lifetimes[idx] = 1.0;
            this.particles.activeCount++;
        }
        
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.material.color.setHex(color);
    }
    
    updateParticles(delta) {
        const positions = this.particleSystem.geometry.attributes.position.array;
        let activeCount = 0;
        
        for (let i = 0; i < this.particles.activeCount; i++) {
            if (this.particles.lifetimes[i] > 0) {
                // Update position
                positions[i * 3] += this.particles.velocities[i].x * delta;
                positions[i * 3 + 1] += this.particles.velocities[i].y * delta;
                positions[i * 3 + 2] += this.particles.velocities[i].z * delta;
                
                // Apply gravity
                this.particles.velocities[i].y -= 9.8 * delta;
                
                // Update lifetime
                this.particles.lifetimes[i] -= delta;
                
                activeCount++;
            }
        }
        
        this.particles.activeCount = activeCount;
        this.particleSystem.geometry.attributes.position.needsUpdate = true;
        this.particleSystem.material.opacity = 0.8;
    }
    
    setupTrail() {
        const trailGeometry = new THREE.BufferGeometry();
        const positions = new Float32Array(60 * 3); // 20 bodů trail
        trailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const trailMaterial = new THREE.LineBasicMaterial({
            color: 0x00ffff,
            transparent: true,
            opacity: 0.6,
            linewidth: 2
        });
        
        this.trail = new THREE.Line(trailGeometry, trailMaterial);
        this.scene.add(this.trail);
        this.trailPositions = [];
    }
    
    reset() {
        this.gameObjects.forEach(o => this.scene.remove(o.mesh));
        this.gameObjects = [];
        this.lastSpawnZ = 0;
        this.player.mesh.position.set(0, 0, 0);
        this.player.mesh.visible = true;
        this.camera.position.set(0, 4, 10);
        this.camera.rotation.set(0, 0, 0);
        this.player.mesh.rotation.set(0, 0, 0);
        this.player.trickRotation = 0;
        this.player.frontFlipRotation = 0;
        this.currentZone = 'aurora';
        this.environment.setZone(this.currentZone, this.scene, this.ambientLight);
    }
    
    updateMenuBackground(delta) {
        this.camera.position.z -= delta * 2;
        this.camera.rotation.y += delta * 0.05;
        this.camera.position.y = 2 + Math.sin(Date.now() * 0.0002) * 2;
        
        const camPos = this.camera.position;
        if (this.keyLight && this.keyLight.position) {
            this.keyLight.position.set(camPos.x, camPos.y + 10, camPos.z + 5);
        }
        
        this.environment.update(delta * 2, this.camera.position);
        this.composer.render();
    }
    
    update(gameState, targetX, delta) {
        this.player.mesh.position.y = gameState.playerY;
        this.player.mesh.position.x += (targetX - this.player.mesh.position.x) * 0.15;
        if (!gameState.isDoingFrontFlip) {
            this.player.mesh.rotation.y = (this.player.mesh.position.x - targetX) * -0.1;
        }
        this.player.update();

        if (gameState.isDoingTrick) {
            this.player.trickRotation += 15 * delta;
            this.player.mesh.rotation.z = this.player.trickRotation;
            if (this.player.trickRotation >= Math.PI * 2) {
                this.player.trickRotation = 0;
                this.player.mesh.rotation.z = 0;
                gameState.isDoingTrick = false;
            }
        }
        
        if (gameState.isDoingFrontFlip) {
            this.player.frontFlipRotation += 10 * delta;
            this.player.mesh.rotation.x = this.player.frontFlipRotation;
            if (this.player.frontFlipRotation >= Math.PI * 2 && gameState.playerY <= -0.6) {
                this.player.frontFlipRotation = 0;
                this.player.mesh.rotation.x = 0;
                gameState.isDoingFrontFlip = false;
            }
        }

        const moveZ = gameState.speed * delta * (gameState.isDashing ? 3 : 1);
        this.player.mesh.position.z -= moveZ;
        
        const distance = Math.abs(this.player.mesh.position.z);
        const zoneIndex = Math.floor(distance / this.zoneLength) % 3;
        const zones = ['aurora', 'sunset', 'matrix'];
        const newZone = zones[zoneIndex];

        if (newZone !== this.currentZone) {
            this.currentZone = newZone;
            this.environment.setZone(this.currentZone, this.scene, this.ambientLight);
        }

        this.lastSpawnZ += moveZ;
        if (this.lastSpawnZ > (600 / gameState.speed)) {
            this.spawnObject();
            this.lastSpawnZ = 0;
        }
        
        if (gameState.invincibilityTimer > 0) {
            this.player.mesh.visible = Math.floor(Date.now() / 100) % 2 === 0;
        } else {
            this.player.mesh.visible = true;
        }
        this.shield.visible = gameState.hasShield;
        if (this.shield.visible) {
            this.shield.rotation.y += delta;
            this.shield.rotation.x += delta * 0.5;
        }

        if (gameState.isDashing) this.player.activateBoost();
        else this.player.deactivateBoost();

        this.environment.update(moveZ, this.player.mesh.position);
        this.updateGameObjects(delta);
        this.updateParticles(delta);
        this.checkCollisions(gameState);
        this.cleanupObjects();
        this.updateCameraAndLights();
        
        this.composer.render();
    }
    
    updateGameObjects(delta) {
        for (const obj of this.gameObjects) {
            if (obj.movement) {
                obj.mesh.position.x += obj.movement.speed * delta * obj.movement.direction;
                if (Math.abs(obj.mesh.position.x) > LANE_WIDTH) {
                    obj.movement.direction *= -1;
                }
            }
        }
    }

    updateCameraAndLights() {
        const playerPos = this.player.mesh.position;
        
        // Camera shake
        let shakeX = 0, shakeY = 0;
        if (this.cameraShake.intensity > 0.01) {
            shakeX = (Math.random() - 0.5) * this.cameraShake.intensity;
            shakeY = (Math.random() - 0.5) * this.cameraShake.intensity;
            this.cameraShake.intensity *= this.cameraShake.decay;
        }
        
        this.camera.position.x += (playerPos.x * 0.5 - this.camera.position.x + shakeX) * 0.1;
        this.camera.position.y += (playerPos.y + 3 - this.camera.position.y + shakeY) * 0.1;
        this.camera.position.z = playerPos.z + 10;
        
        this.camera.lookAt(playerPos.x, playerPos.y, playerPos.z - 20);

        if (this.keyLight && this.keyLight.position) {
            this.keyLight.position.set(playerPos.x, playerPos.y + 10, playerPos.z + 5);
        }
        
        // Update trail
        this.updateTrail(playerPos);
    }
    
    updateTrail(playerPos) {
        // Přidat novou pozici
        this.trailPositions.unshift({
            x: playerPos.x,
            y: playerPos.y,
            z: playerPos.z
        });
        
        // Omezit délku trail
        if (this.trailPositions.length > 20) {
            this.trailPositions.pop();
        }
        
        // Aktualizovat geometrii
        const positions = this.trail.geometry.attributes.position.array;
        for (let i = 0; i < this.trailPositions.length; i++) {
            const pos = this.trailPositions[i];
            positions[i * 3] = pos.x;
            positions[i * 3 + 1] = pos.y;
            positions[i * 3 + 2] = pos.z;
        }
        this.trail.geometry.attributes.position.needsUpdate = true;
        
        // Fade efekt na trail
        const opacity = 0.6 - (0.3 * (this.trailPositions.length / 20));
        this.trail.material.opacity = Math.max(opacity, 0.3);
    }
    
    addCameraShake(intensity = 0.5) {
        this.cameraShake.intensity = Math.min(this.cameraShake.intensity + intensity, 2.0);
    }

    triggerShieldBreakEffect() {
        if (!this.shield) return;
        let scale = 1;
        const animate = () => {
            scale += 0.5;
            this.shield.scale.set(scale, scale, scale);
            this.shield.material.opacity -= 0.1;
            if (this.shield.material.opacity > 0) {
                requestAnimationFrame(animate);
            } else {
                this.shield.scale.set(1, 1, 1);
                this.shield.material.opacity = 0.3;
            }
        };
        animate();
    }

    spawnObject() { 
        const rand = Math.random();
        const zPos = this.player.mesh.position.z - 150;
        let newObject;

        if (rand < 0.70) newObject = this.objectFactory.createObstacle(zPos);
        else if (rand < 0.85) newObject = this.objectFactory.createPowerup('speed', zPos);
        else if (rand < 0.95) newObject = this.objectFactory.createPowerup('shield', zPos);
        else newObject = this.objectFactory.createPowerup('life', zPos);
        
        if (newObject.mesh) {
            this.scene.add(newObject.mesh);
            this.gameObjects.push(newObject);
        }
    }
    
    checkCollisions(gameState) {
        if (!this.player.mesh.visible) return;
        this.playerCollider.setFromObject(this.player.mesh);

        for (let i = this.gameObjects.length - 1; i >= 0; i--) {
            const obj = this.gameObjects[i];
            if (!obj.mesh || !obj.mesh.visible) continue;
            
            this.obstacleCollider.setFromObject(obj.mesh);
            if (this.playerCollider.intersectsBox(this.obstacleCollider)) {
                this.onCollision(obj.type, i);
                break;
            }
        }
    }
    
    cleanupObjects() {
        for (let i = this.gameObjects.length - 1; i >= 0; i--) {
            const obj = this.gameObjects[i];
            if (obj.mesh && obj.mesh.position.z > this.camera.position.z + 10) {
                // Pokud to byla překážka a nebyla smazána (visible = true), hráč se jí vyhnul
                if (obj.type === 'obstacle' && obj.mesh.visible) {
                    this.onObstacleDodged();
                }
                
                this.scene.remove(obj.mesh);
                obj.mesh.traverse(child => {
                    if (child.isMesh) {
                        child.geometry.dispose();
                        if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
                        else if(child.material) child.material.dispose();
                    }
                });
                this.gameObjects.splice(i, 1);
            }
        }
    }

    onWindowResize() {
        if (!this.camera || !this.renderer) return;
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        if (this.composer) {
            this.composer.setSize(window.innerWidth, window.innerHeight);
        }
    }
}
