/**
 * Shared Dark-Baroque Gothic Pixel-Crisp Canvas 2D Renderer.
 * Renders 100% real PNG sprites from AssetStore + atmospheric stained-glass god rays,
 * ember particles, weapon slash trails, parry flashes, damage popups, and optional RL debug overlay.
 */

import { ARENA, PRAYERS, RL_ACTIONS, WEAPONS } from '/src/sim/constants.js';

export class GothicRenderer {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.particles = [];
    this.floatTexts = [];
    this.slashArcs = [];
    this.ambientEmbers = [];
    this.showDebug = false;
    this.flashOverlay = 0;
    this.flashColor = '#ffd86b';

    for (let i = 0; i < 42; i++) {
      this.ambientEmbers.push({
        x: Math.random() * ARENA.width,
        y: Math.random() * ARENA.floorY,
        vy: -14 - Math.random() * 24,
        vx: (Math.random() - 0.5) * 16,
        size: 1.5 + Math.random() * 2.5,
        alpha: 0.25 + Math.random() * 0.55,
      });
    }
  }

  resetVfx() {
    this.particles = [];
    this.floatTexts = [];
    this.slashArcs = [];
    this.flashOverlay = 0;
  }

  ingestEvents(events) {
    if (!events || events.length === 0) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'player_swing': {
          const col = ev.weapon === 'veredicto'
            ? (ev.ignited ? '#ff9d2e' : '#e6b84c')
            : ev.weapon === 'sarmiento'
              ? '#6cd6ff'
              : (ev.bloodPact ? '#ff2b4a' : '#d6303a');
          this.slashArcs.push({
            x: ev.x,
            y: ev.y,
            facing: ev.facing,
            weapon: ev.weapon,
            color: col,
            life: 11,
            maxLife: 11,
            tier: ev.lightningTier || 0,
          });
          break;
        }
        case 'boss_hit':
          this._burst(ev.x, ev.y, 12, '#e03448', 240);
          this._burst(ev.x, ev.y, 6, '#ffd86b', 180);
          this.floatTexts.push({
            x: ev.x + (Math.random() - 0.5) * 32,
            y: ev.y - 14,
            vy: -54,
            text: `${ev.damage}`,
            color: ev.weapon === 'sarmiento' ? '#8ce4ff' : (ev.weapon === 'veredicto' ? '#ffb648' : '#ffe6d6'),
            size: ev.damage >= 45 ? 22 : 16,
            life: 36,
          });
          break;
        case 'parry':
          this.flashOverlay = 0.55;
          this.flashColor = '#ffe48a';
          this._burst(ev.x, ev.y, 28, '#ffe48a', 380);
          this.floatTexts.push({
            x: ev.x,
            y: ev.y - 36,
            vy: -42,
            text: `PARRY RIPOSTE! ${ev.damage}`,
            color: '#ffe48a',
            size: 23,
            life: 52,
          });
          break;
        case 'execution':
          this.flashOverlay = 0.7;
          this.flashColor = '#ff3a4e';
          this._burst(ev.x, ev.y, 38, '#ffd86b', 420);
          this._burst(ev.x, ev.y, 26, '#e03448', 320);
          this.floatTexts.push({
            x: ev.x,
            y: ev.y - 46,
            vy: -36,
            text: `PENANCE EXECUTED! ${ev.damage}`,
            color: '#ffdf78',
            size: 25,
            life: 62,
          });
          break;
        case 'stagger':
          this._burst(ev.x, ev.y, 24, '#ffd86b', 300);
          this.floatTexts.push({
            x: ev.x,
            y: ev.y - 40,
            vy: -30,
            text: 'STAGGERED — PRESS [E] TO EXECUTE!',
            color: '#ffd86b',
            size: 20,
            life: 70,
          });
          break;
        case 'phase2':
          this.flashOverlay = 0.65;
          this.flashColor = '#b81a2c';
          this._burst(ev.x, ev.y, 44, '#ff4848', 420);
          this.floatTexts.push({
            x: ARENA.width * 0.5,
            y: 230,
            vy: -12,
            text: 'PHASE II — AWAKENED PENANCE',
            color: '#ff6464',
            size: 26,
            life: 80,
          });
          break;
        case 'player_hit':
          this.flashOverlay = 0.35;
          this.flashColor = '#b01222';
          this._burst(ev.x, ev.y, 14, '#e03448', 220);
          this.floatTexts.push({
            x: ev.x,
            y: ev.y - 24,
            vy: -48,
            text: `-${ev.damage}`,
            color: '#ff5c6a',
            size: 19,
            life: 40,
          });
          break;
        case 'heal':
          this._burst(ev.x, ev.y, 18, '#ff4458', 170);
          this.floatTexts.push({
            x: ev.x,
            y: ev.y - 26,
            vy: -38,
            text: `+${ev.amount} HP`,
            color: '#ff7d88',
            size: 18,
            life: 44,
          });
          break;
        case 'lightning':
          this._burst(ev.x, ev.y, 14, '#84e0ff', 280);
          break;
        case 'fire_burst':
        case 'dive_slam':
        case 'shockwave':
          this._burst(ev.x, ev.y, 22, '#ff9830', 300);
          break;
        case 'blood_pact':
          this._burst(ev.x, ev.y, 24, '#ff2640', 260);
          this.floatTexts.push({ x: ev.x, y: ev.y - 30, vy: -32, text: 'BLOOD PACT!', color: '#ff3a50', size: 20, life: 50 });
          break;
        case 'ignite':
          this._burst(ev.x, ev.y, 20, '#ffae34', 240);
          this.floatTexts.push({ x: ev.x, y: ev.y - 30, vy: -32, text: 'CENSER IGNITED', color: '#ffbe42', size: 19, life: 45 });
          break;
        default:
          break;
      }
    }
  }

  _burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) break;
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 2 + Math.random() * 4,
        color,
        life: 16 + Math.floor(Math.random() * 22),
        maxLife: 38,
      });
    }
  }

  updateVfx() {
    if (this.flashOverlay > 0) this.flashOverlay = Math.max(0, this.flashOverlay - 0.04);
    for (const em of this.ambientEmbers) {
      em.x += em.vx / 60;
      em.y += em.vy / 60;
      if (em.y < 20) { em.y = ARENA.floorY - 6; em.x = Math.random() * ARENA.width; }
      if (em.x < 0) em.x = ARENA.width;
      if (em.x > ARENA.width) em.x = 0;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx / 60;
      pt.y += pt.vy / 60;
      pt.vy += 420 / 60;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.y += ft.vy / 60;
      ft.vy *= 0.94;
      ft.life--;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life--;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }
  }

  render(frame, { showHud = true } = {}) {
    const ctx = this.ctx;
    const W = ARENA.width;
    const H = ARENA.height;
    const theme = frame.theme || {
      bgTop: '#160d14',
      bgBottom: '#2d151b',
      rayColor: 'rgba(240, 148, 52, 0.14)',
      accent: '#f08a24',
      fogColor: 'rgba(210, 92, 30, 0.12)',
    };

    ctx.save();
    // Dynamic camera shake
    if (frame.cameraShake > 0.3) {
      const sx = (Math.random() - 0.5) * frame.cameraShake * 1.4;
      const sy = (Math.random() - 0.5) * frame.cameraShake * 1.4;
      ctx.translate(sx, sy);
    }

    // 1. Cathedral Sky / Vault Gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(0.75, theme.bgBottom);
    grad.addColorStop(1, '#0c080c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 2. Gothic Arches & Real Stained Glass Windows
    this._drawCathedralBackdrop(ctx, frame, theme);

    // 3. Ambient Floating Cathedral Ash & Embers
    for (const em of this.ambientEmbers) {
      ctx.fillStyle = theme.accent;
      ctx.globalAlpha = em.alpha * 0.65;
      ctx.fillRect(em.x, em.y, em.size, em.size);
    }
    ctx.globalAlpha = 1;

    // 4. Arena Floor, Walls, Platforms & Prie Dieu Altar (100% Real PNG Sprites)
    this._drawArenaArchitecture(ctx, frame);

    // 5. Floor Hazards (Judgement Beams & Crimson Spikes)
    this._drawHazards(ctx, frame.hazards);

    // 6. Active Prayers (Debla Celestial Pillar & Taranto Lightning)
    this._drawPrayers(ctx, frame.prayersActive);

    // 7. Boss Entity (Real PNG Multi-Frame Sprite + Telegraph Glint + Phase 2 Aura)
    this._drawBoss(ctx, frame.boss, theme);

    // 8. Player Afterimages + El Penitente de Ceniza (Real PNG Animated Sprite)
    this._drawPlayer(ctx, frame.player);

    // 9. Weapon Slash Arcs & Lightning Trails
    this._drawSlashArcs(ctx);

    // 10. Projectiles (Real PNG Sprites) & Ground Shockwaves
    this._drawProjectilesAndShockwaves(ctx, frame);

    // 11. Particles & Floating Damage Popups
    for (const pt of this.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    for (const ft of this.floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life / 18);
      ctx.font = `bold ${ft.size}px "Cinzel", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090609';
      ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // 12. Impact Flash Vignette
    if (this.flashOverlay > 0.01) {
      ctx.fillStyle = this.flashColor;
      ctx.globalAlpha = this.flashOverlay * 0.28;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    // 13. Subtle Dark Gothic Vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, H * 0.35, W * 0.5, H * 0.5, W * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6,3,8,0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 14. Optional RL & Hitbox Debug Overlay
    if (this.showDebug) {
      this._drawDebugOverlay(ctx, frame);
    }

    // 15. Native Blasphemous-Style In-Canvas HUD
    if (showHud) {
      this._drawHud(ctx, frame);
    }

    ctx.restore();
  }

  _drawCathedralBackdrop(ctx, frame, theme) {
    const W = ARENA.width;
    const parallax = (frame.player.x - W * 0.5) * -0.04;

    // Distant gothic ribbed pillars
    ctx.fillStyle = 'rgba(14, 10, 18, 0.72)';
    for (let i = 0; i < 6; i++) {
      const px = 80 + i * 224 + parallax * 0.6;
      ctx.fillRect(px, 60, 42, ARENA.floorY - 60);
      // Pointed gothic arch rib
      ctx.strokeStyle = 'rgba(92, 72, 68, 0.32)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(px + 21, 160);
      ctx.quadraticCurveTo(px + 132, 34, px + 245, 160);
      ctx.stroke();
    }

    // 3 Tall Real Stained Glass Cathedral Windows + Volumetric God Rays
    const winXs = [230, 592, 954];
    for (const wx of winXs) {
      const drawX = wx + parallax;
      this.assets.drawFrame(ctx, 'env_stained_glass', 0, drawX, 118, 128, 256, false, 0.85);
      // Angled volumetric stained-glass light shaft
      ctx.save();
      ctx.fillStyle = theme.rayColor;
      ctx.beginPath();
      ctx.moveTo(drawX + 20, 220);
      ctx.lineTo(drawX + 110, 220);
      ctx.lineTo(drawX + 225, ARENA.floorY);
      ctx.lineTo(drawX - 45, ARENA.floorY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Phase 2 Dramatic Blood Eclipse / Radiant Aura behind arena
    if (frame.boss.phase === 2) {
      const pulse = 0.5 + 0.5 * Math.sin(frame.tick * 0.08);
      const rg = ctx.createRadialGradient(W * 0.5, 220, 20, W * 0.5, 220, 340);
      rg.addColorStop(0, `rgba(218, 36, 52, ${0.22 + pulse * 0.1})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, ARENA.floorY);
    }

    // Prie Dieu Altar ornament in center cathedral background
    this.assets.drawFrame(ctx, 'env_prie_dieu', 0, W * 0.5 - 48 + parallax * 1.1, ARENA.floorY - 120, 96, 120, false, 0.78);

    // Ground mist
    const fog = ctx.createLinearGradient(0, ARENA.floorY - 75, 0, ARENA.floorY);
    fog.addColorStop(0, 'rgba(0,0,0,0)');
    fog.addColorStop(1, theme.fogColor);
    ctx.fillStyle = fog;
    ctx.fillRect(0, ARENA.floorY - 75, W, 75);
  }

  _drawArenaArchitecture(ctx, frame) {
    // Side stone walls (wall-cling surfaces)
    ctx.fillStyle = '#1b161e';
    ctx.fillRect(0, 0, ARENA.leftWall, ARENA.height);
    ctx.fillRect(ARENA.rightWall, 0, ARENA.width - ARENA.rightWall, ARENA.height);
    ctx.fillStyle = '#5e4c3a';
    ctx.fillRect(ARENA.leftWall - 4, 0, 4, ARENA.floorY);
    ctx.fillRect(ARENA.rightWall, 0, 4, ARENA.floorY);

    // One-way gothic iron platforms (Real PNG)
    for (const pl of ARENA.platforms) {
      this.assets.drawFrame(ctx, 'env_platform', 0, pl.x, pl.y, pl.w, 22, false, 1);
    }

    // Cathedral Flagstone Floor (Real PNG tiled)
    for (let x = 0; x < ARENA.width; x += 64) {
      this.assets.drawFrame(ctx, 'env_floor_tile', 0, x, ARENA.floorY, 64, 36, false, 1);
      ctx.fillStyle = '#141016';
      ctx.fillRect(x, ARENA.floorY + 36, 64, ARENA.height - (ARENA.floorY + 36));
    }
  }

  _drawHazards(ctx, hazards) {
    for (const hz of hazards) {
      if (hz.warnTicks > 0) {
        const prog = 1 - hz.warnTicks / Math.max(1, hz.maxWarnTicks);
        ctx.save();
        ctx.fillStyle = hz.kind === 'beam' ? 'rgba(255, 214, 108, 0.14)' : 'rgba(224, 48, 68, 0.22)';
        ctx.fillRect(hz.x - hz.w * 0.5, hz.y - hz.h, hz.w, hz.h);
        // Tightening telegraph warning line
        ctx.strokeStyle = hz.color;
        ctx.lineWidth = 2 + prog * 3;
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        ctx.lineTo(hz.x, hz.y - hz.h);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        if (hz.kind === 'beam') {
          ctx.fillStyle = hz.color;
          ctx.globalAlpha = 0.78;
          ctx.fillRect(hz.x - hz.w * 0.5, hz.y - hz.h, hz.w, hz.h);
          ctx.fillStyle = '#fff7d6';
          ctx.globalAlpha = 0.92;
          ctx.fillRect(hz.x - hz.w * 0.22, hz.y - hz.h, hz.w * 0.44, hz.h);
        } else {
          // Crimson erupting iron thorns
          ctx.fillStyle = '#7e1222';
          ctx.beginPath();
          ctx.moveTo(hz.x - hz.w * 0.5, hz.y);
          ctx.lineTo(hz.x, hz.y - hz.h);
          ctx.lineTo(hz.x + hz.w * 0.5, hz.y);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ff4a5e';
          ctx.beginPath();
          ctx.moveTo(hz.x - hz.w * 0.22, hz.y);
          ctx.lineTo(hz.x, hz.y - hz.h + 8);
          ctx.lineTo(hz.x + hz.w * 0.22, hz.y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  _drawPrayers(ctx, prayers) {
    for (const pr of prayers) {
      const alpha = Math.min(1, pr.timer / 12);
      ctx.save();
      if (pr.id === 'debla') {
        const w = 132 * (0.85 + 0.15 * Math.sin(pr.timer * 0.6));
        ctx.fillStyle = 'rgba(255, 224, 118, 0.35)';
        ctx.globalAlpha = alpha;
        ctx.fillRect(pr.x - w * 0.5, 40, w, ARENA.floorY - 40);
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(pr.x - w * 0.2, 40, w * 0.4, ARENA.floorY - 40);
      } else if (pr.id === 'taranto' && pr.lastBoltX) {
        ctx.strokeStyle = '#92e6ff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        let bx = pr.lastBoltX;
        ctx.moveTo(bx, 40);
        for (let y = 90; y <= ARENA.floorY; y += 52) {
          bx += ((y * 17) % 30) - 15;
          ctx.lineTo(bx, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawBoss(ctx, b, theme) {
    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(b.x, ARENA.floorY + 3, b.w * 0.58, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Phase 2 Burning Sacred Aura behind boss
    if (b.phase === 2 && b.state !== 'dead') {
      ctx.save();
      const pulse = 1 + Math.sin(b.animTick * 0.15) * 0.08;
      const g = ctx.createRadialGradient(b.x, b.y - b.h * 0.55, 16, b.x, b.y - b.h * 0.55, b.w * 1.1 * pulse);
      g.addColorStop(0, `${theme.accent}66`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y - b.h * 0.55, b.w * 1.1 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Select exact animation frame from 8-frame boss PNG spritesheet
    let stateOffset = 0;
    if (b.state === 'telegraph') stateOffset = 2;
    else if (b.state === 'active') stateOffset = 4;
    else if (b.phase === 2) stateOffset = 6;
    const frameIdx = stateOffset + (Math.floor(b.animTick / 12) % 2);

    const drawW = 168;
    const drawH = 168;
    const dx = b.x - drawW * 0.5;
    const dy = b.y - drawH + 12 + (b.state === 'staggered' ? 10 : 0);

    ctx.save();
    if (b.state === 'dead') ctx.globalAlpha = 0.4;
    if (b.flashTimer > 0) ctx.filter = 'brightness(2.5) contrast(1.2)';
    this.assets.drawFrame(ctx, b.spriteKey, frameIdx, dx, dy, drawW, drawH, b.facing < 0, 1);
    ctx.restore();

    // Golden Parryable Telegraph Glint Rune!
    if (b.state === 'telegraph' && b.parryable) {
      const pulse = 0.7 + 0.3 * Math.sin(b.animTick * 0.6);
      const gx = b.x + b.facing * 26;
      const gy = b.y - b.h - 14;
      ctx.save();
      ctx.strokeStyle = '#ffe88a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx - 18 * pulse, gy);
      ctx.lineTo(gx + 18 * pulse, gy);
      ctx.moveTo(gx, gy - 18 * pulse);
      ctx.lineTo(gx, gy + 18 * pulse);
      ctx.stroke();
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(gx, gy, 5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 12px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe88a';
      ctx.fillText('PARRY [F]', gx, gy - 22);
      ctx.restore();
    }

    // Staggered Execution Rune Prompt!
    if (b.state === 'staggered') {
      const pulse = 0.8 + 0.2 * Math.sin(b.animTick * 0.35);
      ctx.save();
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y - b.h * 0.6, 32 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = 'bold 14px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd86b';
      ctx.fillText('✦ EXECUTE [E] ✦', b.x, b.y - b.h - 22);
      ctx.restore();
    }
  }

  _drawPlayer(ctx, p) {
    // Shadow
    if (p.onGround || p.y > ARENA.floorY - 140) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(p.x, ARENA.floorY + 2, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dash / Dive ghost afterimages (using real PNG silhouette)
    for (const img of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.45;
      this.assets.drawFrame(ctx, 'player_dash', 0, img.x - 48, img.y - 90, 96, 96, img.facing < 0, 1);
      ctx.restore();
    }

    // Tiento Golden Invulnerability Barrier Aura
    if (p.tientoTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 34, 42 + Math.sin(p.animTick * 0.3) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Blood Pact Crimson Aura
    if (p.ruegoBloodPactTimer > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 38, 68, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 34, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Choose real PNG spritesheet for current animation state & equipped weapon
    let sheet = 'player_idle';
    let frameIdx = Math.floor(p.animTick / 10);
    if (p.state === 'attack') {
      const weap = WEAPONS[p.weaponIdx];
      sheet = `player_atk_${weap.id}`;
      const prog = 1 - p.attackTimer / Math.max(1, p.attackDuration);
      frameIdx = Math.min(3, Math.floor(prog * 4));
    } else if (p.state === 'run') {
      sheet = 'player_run';
      frameIdx = Math.floor(p.animTick / 6);
    } else if (p.state === 'jump') {
      sheet = 'player_jump';
    } else if (p.state === 'fall' || p.state === 'dive') {
      sheet = 'player_fall';
    } else if (p.state === 'dash') {
      sheet = 'player_dash';
    } else if (p.state === 'parry') {
      sheet = 'player_parry';
    } else if (p.state === 'wall') {
      sheet = 'player_wall';
    } else if (p.state === 'heal') {
      sheet = 'player_heal';
    }

    const drawW = 96;
    const drawH = 96;
    const dx = p.x - drawW * 0.5;
    const dy = p.y - drawH + 8;

    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(p.animTick / 3) % 2 === 0 && p.state !== 'dash') {
      ctx.globalAlpha = 0.55;
    }
    if (p.flashTimer > 0) ctx.filter = 'brightness(2.4)';
    this.assets.drawFrame(ctx, sheet, frameIdx, dx, dy, drawW, drawH, p.facing < 0, 1);
    ctx.restore();

    // Sarmiento & Centella Lightning Tier Sparks orbiting Penitent
    if (p.weaponIdx === 2 && p.sarmientoTier > 0) {
      ctx.save();
      for (let i = 0; i < p.sarmientoTier; i++) {
        const a = p.animTick * 0.14 + (i * Math.PI * 2) / p.sarmientoTier;
        const ox = p.x + Math.cos(a) * 26;
        const oy = p.y - 36 + Math.sin(a) * 18;
        ctx.fillStyle = '#8ce6ff';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawSlashArcs(ctx) {
    for (const s of this.slashArcs) {
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = t * 0.88;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.weapon === 'veredicto' ? 14 * t : (s.weapon === 'sarmiento' ? 6 * t : 10 * t);
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (s.weapon === 'sarmiento') {
        ctx.moveTo(s.x - s.facing * 24, s.y);
        ctx.lineTo(s.x + s.facing * 72, s.y - 4);
        ctx.moveTo(s.x - s.facing * 14, s.y + 8);
        ctx.lineTo(s.x + s.facing * 64, s.y + 6);
      } else {
        const radius = s.weapon === 'veredicto' ? 76 : 58;
        if (s.facing > 0) ctx.arc(s.x - 16, s.y, radius, -1.25, 0.95);
        else ctx.arc(s.x + 16, s.y, radius, Math.PI - 0.95, Math.PI + 1.25);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawProjectilesAndShockwaves(ctx, frame) {
    for (const pr of frame.projectiles) {
      const sz = pr.radius * 3.1;
      this.assets.drawFrame(ctx, pr.spriteKey, 0, pr.x - sz * 0.5, pr.y - sz * 0.5, sz, sz, pr.vx < 0, 1);
    }
    for (const sw of frame.shockwaves) {
      ctx.save();
      ctx.fillStyle = sw.color;
      ctx.globalAlpha = Math.min(1, sw.life / 18) * 0.85;
      ctx.beginPath();
      ctx.moveTo(sw.x - sw.w * 0.6, sw.y);
      ctx.quadraticCurveTo(sw.x, sw.y - sw.h * 1.4, sw.x + sw.w * 0.6, sw.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.moveTo(sw.x - sw.w * 0.28, sw.y);
      ctx.quadraticCurveTo(sw.x, sw.y - sw.h * 0.9, sw.x + sw.w * 0.28, sw.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawDebugOverlay(ctx, frame) {
    const p = frame.player;
    const b = frame.boss;
    ctx.save();
    ctx.strokeStyle = '#3cff8f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(p.x - p.w * 0.5, p.y - p.h, p.w, p.h);

    ctx.strokeStyle = '#ff6b4a';
    ctx.strokeRect(b.x - b.w * 0.5, b.y - b.h, b.w, b.h);

    if (b.activeHitbox) {
      const hb = b.activeHitbox;
      ctx.fillStyle = hb.parryable ? 'rgba(255, 224, 96, 0.25)' : 'rgba(255, 48, 64, 0.28)';
      ctx.fillRect(hb.x - hb.w * 0.5, hb.y - hb.h * 0.5, hb.w, hb.h);
      ctx.strokeStyle = hb.parryable ? '#ffe060' : '#ff3040';
      ctx.strokeRect(hb.x - hb.w * 0.5, hb.y - hb.h * 0.5, hb.w, hb.h);
    }

    // RL State & Legal Mask Strip at top-right
    ctx.fillStyle = 'rgba(10, 8, 14, 0.82)';
    ctx.fillRect(ARENA.width - 332, 14, 318, 92);
    ctx.strokeStyle = '#a8843c';
    ctx.strokeRect(ARENA.width - 332, 14, 318, 92);
    ctx.font = '12px monospace';
    ctx.fillStyle = '#e8d8b0';
    ctx.fillText(`TICK: ${frame.tick} | BOSS: ${b.state} (${b.moveId || '-'}) t=${b.stateTimer}`, ARENA.width - 322, 34);
    ctx.fillText(`PLAYER: ${p.state} | ACT: ${frame.rl?.actionName || 'HUMAN'}`, ARENA.width - 322, 52);
    ctx.fillText(`PARRIES: ${p.parriesLanded} | EXECS: ${p.executionsLanded} | HITS: ${p.hitsTaken}`, ARENA.width - 322, 70);
    // Legal mask chips
    const mask = frame.rl?.legalMask || [];
    for (let i = 0; i < mask.length; i++) {
      ctx.fillStyle = mask[i] ? '#44d67c' : '#3a2a34';
      ctx.fillRect(ARENA.width - 322 + i * 16, 82, 13, 12);
    }
    ctx.restore();
  }

  _drawHud(ctx, frame) {
    const p = frame.player;
    const b = frame.boss;
    const weap = WEAPONS[p.weaponIdx];
    const prayer = PRAYERS[p.prayerIdx];

    ctx.save();
    // --- TOP-LEFT: Ornate Gothic Player Panel ---
    ctx.fillStyle = 'rgba(14, 10, 16, 0.78)';
    ctx.fillRect(18, 16, 356, 104);
    ctx.strokeStyle = '#9c7838';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 16, 356, 104);

    // HP Bar (Crimson)
    const hpPct = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = '#240b10';
    ctx.fillRect(30, 28, 232, 18);
    ctx.fillStyle = '#cc2436';
    ctx.fillRect(30, 28, 232 * hpPct, 18);
    ctx.fillStyle = '#ff6b72';
    ctx.fillRect(30, 28, 232 * hpPct, 4);
    ctx.strokeStyle = '#c49844';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(30, 28, 232, 18);
    ctx.font = 'bold 11px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#f8ead2';
    ctx.fillText(`VITAE ${Math.ceil(p.hp)}/${p.maxHp}`, 38, 41);

    // Fervour Bar (Azure-Gold)
    const fvPct = Math.max(0, p.fervour / p.maxFervour);
    ctx.fillStyle = '#0e1828';
    ctx.fillRect(30, 52, 200, 12);
    ctx.fillStyle = '#3890d8';
    ctx.fillRect(30, 52, 200 * fvPct, 12);
    ctx.strokeStyle = '#7e6a40';
    ctx.strokeRect(30, 52, 200, 12);
    ctx.font = '10px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#d4e9ff';
    ctx.fillText(`FERVOUR ${Math.floor(p.fervour)}`, 36, 61);

    // Bile Flask Real PNG Icons
    for (let i = 0; i < p.maxFlasks; i++) {
      this.assets.drawFrame(
        ctx,
        i < p.flasks ? 'ui_flask_full' : 'ui_flask_empty',
        0,
        26 + i * 28,
        72,
        28,
        28
      );
    }

    // Active Prayer Badge
    ctx.font = 'bold 11px "Cinzel", Georgia, serif';
    ctx.fillStyle = p.fervour >= prayer.cost ? prayer.color : '#6e656c';
    ctx.fillText(`[R] ${prayer.name} (${prayer.cost})`, 30, 112);

    // Active Weapon Portrait & Unique Gauge on right of panel
    this.assets.drawFrame(ctx, `ui_weapon_${weap.id}`, 0, 294, 24, 58, 58);
    ctx.strokeStyle = weap.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(290, 22, 66, 62);
    ctx.font = 'bold 10px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = weap.accent;
    ctx.fillText(weap.name.split(' ')[0].toUpperCase(), 323, 98);

    // Weapon Unique Status Chip
    let statusTxt = '';
    if (weap.id === 'veredicto') statusTxt = p.veredictoIgnited ? 'IGNITED 🔥' : '[C] IGNITE';
    else if (weap.id === 'ruego') statusTxt = p.ruegoBloodPactTimer > 0 ? 'BLOOD PACT' : `BLOOD ${Math.floor(p.ruegoBloodGauge)}%`;
    else statusTxt = `LIGHTNING T${p.sarmientoTier}`;
    ctx.fillStyle = '#f0dec0';
    ctx.fillText(statusTxt, 323, 111);
    ctx.textAlign = 'left';

    // Combo Counter (mid-left when > 1)
    if (p.comboCount >= 2) {
      ctx.font = 'bold 24px "Cinzel", Georgia, serif';
      ctx.fillStyle = '#ffd86b';
      ctx.fillText(`${p.comboCount} HIT PENANCE`, 26, 152);
    }

    // --- BOTTOM: Ornate Blasphemous-Style Boss Bar + Poise/Stagger Meter ---
    const barW = 720;
    const barX = (ARENA.width - barW) * 0.5;
    const barY = ARENA.height - 62;

    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "Cinzel", Georgia, serif';
    ctx.fillStyle = '#090609';
    ctx.fillText(b.name, ARENA.width * 0.5 + 1, barY - 12);
    ctx.fillStyle = b.phase === 2 ? '#ff6464' : '#f2d99a';
    ctx.fillText(`${b.name}${b.phase === 2 ? '  ✦  PHASE II' : ''}`, ARENA.width * 0.5, barY - 13);

    // Boss HP Bar
    const bhp = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = '#18090d';
    ctx.fillRect(barX, barY, barW, 18);
    ctx.fillStyle = b.phase === 2 ? '#e02438' : '#b81d2c';
    ctx.fillRect(barX, barY, barW * bhp, 18);
    ctx.fillStyle = '#ff6a70';
    ctx.fillRect(barX, barY, barW * bhp, 4);
    ctx.strokeStyle = '#c49844';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, 18);

    // Phase 2 threshold notch (50%)
    ctx.fillStyle = '#ffd86b';
    ctx.fillRect(barX + barW * 0.5 - 1, barY - 2, 2, 22);

    // Boss Poise / Stagger Bar right underneath
    const poisePct = Math.max(0, b.poise / b.maxPoise);
    ctx.fillStyle = '#141118';
    ctx.fillRect(barX + 60, barY + 23, barW - 120, 7);
    ctx.fillStyle = b.state === 'staggered' ? '#fff2a6' : '#e6a832';
    ctx.fillRect(barX + 60, barY + 23, (barW - 120) * poisePct, 7);
    ctx.strokeStyle = '#7c6230';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX + 60, barY + 23, barW - 120, 7);

    ctx.restore();
  }
}
