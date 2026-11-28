// Gobble Getaway — everything the player sees, drawn with canvas shapes only.
// One job: turn a World into a frame — scenery, characters, HUD, menus.
// The camera follows the turkey; the world is wider and taller than the screen.
import { PALETTE, VIEW, WORLD } from './config.js';
import { FARMER_STATE } from './farmer.js';
import { RUN_STATE } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.canvas.width = VIEW.width;
    this.canvas.height = VIEW.height;
  }

  cameraFor(world) {
    if (world.state === RUN_STATE.TITLE) return { x: 0, y: 360 };
    const turkey = world.turkey;
    return {
      x: Math.max(0, Math.min(WORLD.width - VIEW.width, turkey.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - VIEW.height, turkey.y - VIEW.height / 2)),
    };
  }

  render(world) {
    const ctx = this.ctx;
    const camera = this.cameraFor(world);
    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawGround(ctx, world, camera);
    this.drawLeaves(ctx, world, camera);
    this.drawGate(ctx, world, camera);
    for (const obstacle of world.obstacles) this.drawObstacle(ctx, world, camera, obstacle);
    for (const cob of world.corn) this.drawCorn(ctx, camera, cob);
    this.drawKnives(ctx, camera, world.knives);
    this.drawParticles(ctx, camera, world.particles);
    this.drawTurkey(ctx, world, camera);
    this.drawFarmer(ctx, world, camera);
    ctx.restore();

    if (world.state === RUN_STATE.PLAY) this.drawHud(ctx, world);
    if (world.state === RUN_STATE.TITLE) this.drawTitle(ctx, world);
    if (world.state === RUN_STATE.ESCAPED) this.drawEnd(ctx, world, true);
    if (world.state === RUN_STATE.CAUGHT) this.drawEnd(ctx, world, false);
  }

  // --- Ground: grass, barn boards, kitchen tiles, with a dirt path down the middle. ---
  drawGround(ctx, world, camera) {
    const x0 = Math.max(0, camera.x - 40);
    const x1 = Math.min(WORLD.width, camera.x + VIEW.width + 40);
    const y0 = Math.max(0, camera.y - 40);
    const y1 = Math.min(WORLD.height, camera.y + VIEW.height + 40);
    for (const stage of world.stages) {
      const sx0 = Math.max(stage.stage.from, x0);
      const sx1 = Math.min(stage.stage.to, x1);
      if (sx0 >= sx1) continue;
      if (stage.stage.name === 'FARMYARD') {
        ctx.fillStyle = PALETTE.grassLight;
        ctx.fillRect(sx0 - camera.x, y0 - camera.y, sx1 - sx0, y1 - y0);
        ctx.fillStyle = PALETTE.grassDark;
        for (let gx = Math.floor(sx0 / 130) * 130; gx < sx1; gx += 130) {
          for (let gy = Math.floor(y0 / 130) * 130; gy < y1; gy += 130) {
            if (((gx + gy) / 130) % 2 === 0) ctx.fillRect(gx - camera.x, gy - camera.y, 130, 130);
          }
        }
      } else if (stage.stage.name === 'BARN') {
        ctx.fillStyle = PALETTE.wood;
        ctx.fillRect(sx0 - camera.x, y0 - camera.y, sx1 - sx0, y1 - y0);
        ctx.fillStyle = PALETTE.woodDark;
        for (let gy = Math.floor(y0 / 90) * 90; gy < y1; gy += 90) {
          ctx.fillRect(sx0 - camera.x, gy - camera.y, sx1 - sx0, 4);
        }
      } else {
        for (let tx = Math.floor(sx0 / 120) * 120; tx < sx1; tx += 120) {
          for (let ty = Math.floor(y0 / 120) * 120; ty < y1; ty += 120) {
            ctx.fillStyle = ((tx + ty) / 120) % 2 === 0 ? PALETTE.tileLight : PALETTE.tileDark;
            ctx.fillRect(tx - camera.x, ty - camera.y, 120, 120);
          }
        }
      }
    }
    // The dirt escape path, straight through all three stages.
    ctx.fillStyle = PALETTE.dirt;
    ctx.fillRect(x0 - camera.x, 660 - camera.y, x1 - x0, 120);
    ctx.fillStyle = PALETTE.dirtDark;
    for (let px = Math.floor(x0 / 90) * 90; px < x1; px += 90) {
      ellipse(ctx, px - camera.x + 30, 700 - camera.y + ((px / 90) % 2) * 30, 12, 7);
    }
  }

  drawLeaves(ctx, world, camera) {
    for (const leaf of world.leaves) {
      const x = leaf.x - camera.x;
      const y = leaf.y - camera.y;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(leaf.sway + world.now) * 0.6);
      ctx.fillStyle = leaf.color;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-leaf.size / 2, -leaf.size / 4, leaf.size, leaf.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawGate(ctx, world, camera) {
    const gate = WORLD.gate;
    const x = gate.x - camera.x;
    const y = gate.y - camera.y;
    if (x < -200 || x > VIEW.width + 200) return;
    ctx.fillStyle = '#2f6b2f';
    ellipse(ctx, x - 30, y - gate.height / 2, 70, 60);
    ellipse(ctx, x + 30, y - gate.height / 2, 70, 60);
    ellipse(ctx, x, y - gate.height / 2 - 40, 80, 55);
    ctx.fillStyle = '#3a7d3a';
    ctx.fillRect(x - 14, y - gate.height / 2, 28, gate.height);
    ctx.fillStyle = PALETTE.gold;
    // Keep the label on screen when the gate sits at the world's edge.
    const labelX = Math.min(x, VIEW.width - 70);
    text(ctx, 'FREEDOM', labelX, y - gate.height / 2 - 95, 22, PALETTE.gold);
    ctx.fillStyle = '#f7ead1';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('the woods are this way', labelX, y - gate.height / 2 - 72);
  }

  drawObstacle(ctx, world, camera, obstacle) {
    const x = obstacle.x - camera.x;
    const y = obstacle.y - camera.y;
    if (x + obstacle.w < -80 || x > VIEW.width + 80 || y + obstacle.h < -80 || y > VIEW.height + 80) return;
    const { w, h } = obstacle;
    switch (obstacle.kind) {
      case 'fence': {
        ctx.fillStyle = PALETTE.fenceDark;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = PALETTE.fence;
        for (let px = x; px < x + w; px += 90) ctx.fillRect(px, y - 26, 10, h + 26);
        break;
      }
      case 'hay': {
        ctx.fillStyle = PALETTE.hayDark;
        roundRect(ctx, x + 3, y + 5, w, h, 18);
        ctx.fill();
        ctx.fillStyle = PALETTE.hay;
        roundRect(ctx, x, y, w, h, 18);
        ctx.fill();
        ctx.strokeStyle = PALETTE.hayDark;
        ctx.lineWidth = 3;
        for (let i = 1; i < 4; i += 1) {
          ctx.beginPath();
          ctx.moveTo(x + 8, y + (h / 4) * i);
          ctx.lineTo(x + w - 8, y + (h / 4) * i);
          ctx.stroke();
        }
        break;
      }
      case 'crate': {
        ctx.fillStyle = PALETTE.woodDark;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = PALETTE.wood;
        ctx.fillRect(x + 5, y + 5, w - 10, h - 10);
        ctx.strokeStyle = PALETTE.woodDark;
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 5);
        ctx.lineTo(x + w - 5, y + h - 5);
        ctx.moveTo(x + w - 5, y + 5);
        ctx.lineTo(x + 5, y + h - 5);
        ctx.stroke();
        break;
      }
      case 'trough': {
        ctx.fillStyle = PALETTE.woodDark;
        roundRect(ctx, x, y, w, h, 12);
        ctx.fill();
        ctx.fillStyle = '#7a9cc6';
        roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 8);
        ctx.fill();
        break;
      }
      case 'tree': {
        ctx.fillStyle = '#5d3717';
        ctx.fillRect(x + w / 2 - 8, y + h - 20, 16, 26);
        ctx.fillStyle = '#4e7a35';
        ellipse(ctx, x + w / 2, y + h / 2 - 6, 46, 40);
        ctx.fillStyle = '#5d8a3f';
        ellipse(ctx, x + w / 2 - 14, y + h / 2 - 16, 26, 22);
        break;
      }
      case 'pumpkin': {
        for (let i = 0; i < 5; i += 1) {
          const px = x + 20 + (i % 3) * 45;
          const py = y + 25 + Math.floor(i / 3) * 45;
          ctx.fillStyle = PALETTE.leafOrange;
          ellipse(ctx, px, py, 18, 15);
          ctx.fillStyle = '#4e7a35';
          ctx.fillRect(px - 2, py - 18, 4, 8);
        }
        break;
      }
      case 'counter':
      case 'table': {
        ctx.fillStyle = PALETTE.counter;
        roundRect(ctx, x, y, w, h, 10);
        ctx.fill();
        ctx.fillStyle = '#f7ead1';
        roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 7);
        ctx.fill();
        ctx.fillStyle = PALETTE.leafOrange;
        ellipse(ctx, x + w / 2 - 20, y + h / 2, 12, 10);
        ctx.fillStyle = PALETTE.leafRed;
        ellipse(ctx, x + w / 2 + 22, y + h / 2, 12, 10);
        break;
      }
      case 'oven': {
        const bursting = world.ovenBurst && world.ovenBurst.oven === obstacle;
        const flaming = bursting && world.now >= world.ovenBurst.telegraphUntil;
        ctx.fillStyle = PALETTE.ovenBody;
        roundRect(ctx, x, y, w, h, 10);
        ctx.fill();
        ctx.fillStyle = flaming ? '#ff9a3d' : '#2e2e35';
        roundRect(ctx, x + 20, y + 22, w - 40, h - 50, 8);
        ctx.fill();
        if (flaming || (bursting && Math.floor(world.now * 8) % 2 === 0)) {
          ctx.fillStyle = PALETTE.ovenGlow;
          ellipse(ctx, x + w / 2, y + h / 2, 34, 20);
        }
        ctx.fillStyle = '#c8c8d0';
        ctx.fillRect(x + 20, y + 8, 40, 8);
        // Hot zone in front of the oven.
        ctx.fillStyle = flaming ? 'rgba(255,122,26,0.4)' : 'rgba(255,122,26,0.12)';
        const hot = obstacle.hot;
        ctx.fillRect(hot.x - camera.x, hot.y - camera.y, hot.w, hot.h);
        break;
      }
      default:
        break;
    }
  }

  drawCorn(ctx, camera, cob) {
    if (cob.taken) return;
    const x = cob.x - camera.x;
    const y = cob.y - camera.y;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
    if (cob.golden) {
      ctx.fillStyle = 'rgba(242,193,78,0.35)';
      ellipse(ctx, x, y, 26, 26);
    }
    ctx.fillStyle = cob.golden ? PALETTE.gold : '#f2d54e';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ellipse(ctx, 0, 0, 9, 15);
    ctx.fillStyle = cob.golden ? '#d99a1f' : '#d9b93a';
    for (let row = -1; row <= 1; row += 1) {
      for (let col = -1; col <= 1; col += 1) ellipse(ctx, col * 5, row * 8, 2, 3);
    }
    ctx.restore();
    ctx.fillStyle = '#4e7a35';
    ctx.fillRect(x - 2, y + 13, 4, 8);
  }

  drawKnives(ctx, camera, knives) {
    for (const knife of knives) {
      const x = knife.x - camera.x;
      const y = knife.y - camera.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(knife.angle);
      ctx.fillStyle = '#d8d8de';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-8, -5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-8, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2413';
      ctx.fillRect(-22, -3, 10, 6);
      ctx.restore();
    }
  }

  drawParticles(ctx, camera, particles) {
    for (const particle of particles) {
      const x = particle.x - camera.x;
      const y = particle.y - camera.y;
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ellipse(ctx, x, y, particle.size, particle.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  // --- The turkey: fanned tail, brown body, red wattle, busy little legs. ---
  drawTurkey(ctx, world, camera) {
    const turkey = world.turkey;
    if (!turkey.alive) return;
    // While invulnerable the turkey flickers but stays visible.
    if (turkey.invulnerable && Math.floor(world.now * 12) % 2 === 0) ctx.globalAlpha = 0.4;
    const x = turkey.x - camera.x;
    const y = turkey.y - camera.y;
    const step = Math.sin(turkey.stepPhase) * 6;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, x, y + 26, 24, 8);
    // Tail fan.
    ctx.save();
    ctx.translate(x - turkey.facing * 14, y - 6);
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.42 * turkey.facing);
      ctx.fillStyle = i % 2 === 0 ? PALETTE.feather : PALETTE.turkeyDark;
      ellipse(ctx, -turkey.facing * 16, 0, 9, 20);
      ctx.restore();
    }
    ctx.restore();
    // Body.
    ctx.fillStyle = PALETTE.turkeyBrown;
    ellipse(ctx, x, y, 24, 21);
    ctx.fillStyle = PALETTE.turkeyDark;
    ellipse(ctx, x - turkey.facing * 4, y + 8, 18, 12);
    // Wing.
    ctx.fillStyle = PALETTE.feather;
    ellipse(ctx, x - turkey.facing * 2, y - 2, 12, 9);
    // Head.
    const hx = x + turkey.facing * 20;
    const hy = y - 18;
    ctx.fillStyle = PALETTE.turkeyBrown;
    ellipse(ctx, hx, hy, 10, 10);
    ctx.fillStyle = PALETTE.leafRed;
    ellipse(ctx, hx + turkey.facing * 3, hy + 8, 4, 7);
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.moveTo(hx + turkey.facing * 8, hy);
    ctx.lineTo(hx + turkey.facing * 20, hy + 3);
    ctx.lineTo(hx + turkey.facing * 8, hy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d1206';
    ellipse(ctx, hx + turkey.facing * 3, hy - 3, 2, 2);
    // Legs.
    ctx.strokeStyle = '#f2a541';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 18);
    ctx.lineTo(x - 8 + step, y + 28);
    ctx.moveTo(x + 8, y + 18);
    ctx.lineTo(x + 8 - step, y + 28);
    ctx.stroke();
    if (turkey.hidden) {
      text(ctx, 'HIDDEN', x, y - 46, 13, '#e8f5d8');
    }
    ctx.globalAlpha = 1;
  }

  // --- The farmer: hat, overalls, moustache, and a very determined walk. ---
  drawFarmer(ctx, world, camera) {
    const farmer = world.farmer;
    const x = farmer.x - camera.x;
    const y = farmer.y - camera.y;
    const step = Math.sin(farmer.stepPhase) * 5;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(ctx, x, y + 30, 26, 8);
    // Legs (overalls).
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x - 7, y + 8);
    ctx.lineTo(x - 7 + step, y + 28);
    ctx.moveTo(x + 7, y + 8);
    ctx.lineTo(x + 7 - step, y + 28);
    ctx.stroke();
    // Body: shirt + overalls.
    ctx.fillStyle = PALETTE.farmerShirt;
    roundRect(ctx, x - 17, y - 16, 34, 30, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerOveralls;
    ctx.fillRect(x - 14, y - 2, 28, 16);
    // Arms; raised with a knife during the wind-up.
    ctx.strokeStyle = PALETTE.farmerShirt;
    ctx.lineWidth = 7;
    ctx.beginPath();
    if (farmer.windingUp) {
      ctx.moveTo(x + 14, y - 8);
      ctx.lineTo(x + 26, y - 26);
    } else {
      ctx.moveTo(x - 16, y - 8);
      ctx.lineTo(x - 24, y + 6 + step * 0.4);
      ctx.moveTo(x + 16, y - 8);
      ctx.lineTo(x + 24, y + 6 - step * 0.4);
    }
    ctx.stroke();
    if (farmer.windingUp) {
      ctx.save();
      ctx.translate(x + 27, y - 28);
      ctx.rotate(-0.7);
      ctx.fillStyle = '#d8d8de';
      ctx.fillRect(-2, -16, 5, 18);
      ctx.fillStyle = '#3a2413';
      ctx.fillRect(-3, 2, 7, 6);
      ctx.restore();
    }
    // Head.
    ctx.fillStyle = PALETTE.farmerSkin;
    ellipse(ctx, x, y - 26, 13, 13);
    ctx.fillStyle = '#5d3717';
    ellipse(ctx, x - 4, y - 24, 5, 2);
    ellipse(ctx, x + 4, y - 24, 5, 2);
    // Hat.
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, x, y - 36, 18, 5);
    ctx.fillRect(x - 10, y - 48, 20, 13);
    // State bubble: ! when he sees the turkey, ? while searching.
    if (farmer.state === FARMER_STATE.CHASE || farmer.state === FARMER_STATE.CORNER) {
      text(ctx, '!', x, y - 62, 30, PALETTE.danger);
    } else if (farmer.state === FARMER_STATE.SEARCH) {
      text(ctx, '?', x, y - 62, 26, PALETTE.gold);
    }
    if (farmer.taunting) {
      text(ctx, 'GOTCHA!', x, y - 62, 18, PALETTE.danger);
    }
  }

  // --- HUD and screens. ---
  drawHud(ctx, world) {
    // Top bar.
    ctx.fillStyle = 'rgba(30,18,6,0.72)';
    roundRect(ctx, 12, 10, VIEW.width - 24, 54, 12);
    ctx.fill();
    // Lives, drawn as hearts: two lobes and a point.
    for (let i = 0; i < 3; i += 1) {
      const hx = 44 + i * 34;
      ctx.fillStyle = i < world.lives ? '#e84a5f' : 'rgba(255,255,255,0.25)';
      ellipse(ctx, hx - 7, 36, 8, 8);
      ellipse(ctx, hx + 7, 36, 8, 8);
      ctx.beginPath();
      ctx.moveTo(hx - 14, 38);
      ctx.lineTo(hx + 14, 38);
      ctx.lineTo(hx, 56);
      ctx.closePath();
      ctx.fill();
    }
    text(ctx, `SCORE ${world.score}`, 170, 37, 22, PALETTE.cream, 'left');
    text(ctx, `${world.distanceMeters} m`, 430, 37, 22, PALETTE.cream, 'left');
    text(ctx, world.stage.stage.name, 640, 37, 20, PALETTE.gold);
    // Stamina bar.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 900, 26, 140, 12, 6);
    ctx.fill();
    ctx.fillStyle = world.turkey.sprinting ? '#f2c14e' : '#8fce6e';
    roundRect(ctx, 900, 26, 140 * (world.turkey.stamina / 100), 12, 6);
    ctx.fill();
    text(ctx, 'SPRINT', 972, 52, 11, PALETTE.cream);
    // Progress to the forest gate.
    const progress = Math.min(1, Math.max(0, (world.turkey.x - 120) / (WORLD.gate.x - 120)));
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, 1060, 26, 190, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#7ec850';
    roundRect(ctx, 1060, 26, 190 * progress, 12, 6);
    ctx.fill();
    text(ctx, 'ESCAPE', 1155, 52, 11, PALETTE.cream);

    if (world.now < world.spottedFlash) {
      ctx.fillStyle = 'rgba(212,61,42,0.9)';
      roundRect(ctx, VIEW.width / 2 - 110, 78, 220, 40, 10);
      ctx.fill();
      text(ctx, 'SPOTTED! RUN!', VIEW.width / 2, 99, 22, '#ffffff');
    }
    if (world.now < world.hurtFlash) {
      ctx.fillStyle = 'rgba(212,61,42,0.25)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (world.message && world.now < world.messageUntil) {
      ctx.fillStyle = 'rgba(30,18,6,0.8)';
      const w = 480;
      roundRect(ctx, VIEW.width / 2 - w / 2, 130, w, 44, 10);
      ctx.fill();
      text(ctx, world.message, VIEW.width / 2, 153, 19, PALETTE.cream);
    }
    text(ctx, 'WASD / arrows to run · SHIFT to sprint · P pause · M mute', VIEW.width / 2, VIEW.height - 18, 13, 'rgba(247,234,209,0.75)');
  }

  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(30,18,6,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'GOBBLE GETAWAY', VIEW.width / 2, 190, 72, PALETTE.gold);
    text(ctx, 'One turkey. One farmer. One Thanksgiving dinner to escape.', VIEW.width / 2, 250, 22, PALETTE.cream);
    const lines = [
      'Run from the farmyard, through the barn, across the kitchen —',
      'and out the back door to the woods before the farmer catches you.',
      '',
      'Dodge his carving knives. Mind the hot ovens. Hide behind the hay.',
      'Eat corn for points. Sprint with SHIFT, but watch your stamina.',
    ];
    lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 320 + i * 30, 19, PALETTE.cream));
    const pulse = 0.65 + Math.sin(world.now * 4) * 0.35;
    ctx.globalAlpha = pulse;
    text(ctx, 'Press ENTER or click to start', VIEW.width / 2, 520, 26, '#ffffff');
    ctx.globalAlpha = 1;
    text(ctx, 'WASD / arrows to move · SHIFT to sprint', VIEW.width / 2, 570, 16, 'rgba(247,234,209,0.8)');
  }

  drawEnd(ctx, world, escaped) {
    ctx.fillStyle = escaped ? 'rgba(20,60,20,0.55)' : 'rgba(60,10,5,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const panelY = 150;
    ctx.fillStyle = 'rgba(247,234,209,0.96)';
    roundRect(ctx, VIEW.width / 2 - 330, panelY, 660, 400, 18);
    ctx.fill();
    text(ctx, escaped ? 'ESCAPED!' : 'CAUGHT!', VIEW.width / 2, panelY + 55, 58, escaped ? '#2f7a2f' : PALETTE.danger);
    text(
      ctx,
      escaped ? 'Giblet made it to the woods — no Thanksgiving dinner this year!'
        : 'The farmer got you. Dinner is served... better luck next run!',
      VIEW.width / 2, panelY + 115, 19, PALETTE.ink,
    );
    const breakdown = world.scoreBreakdown();
    const rows = [
      [`Distance run`, `${breakdown.distance} m`],
      [`Corn eaten`, `${breakdown.corn} × 50`],
      [`Stage bonus`, `${breakdown.stageBonus}`],
      [`Escape time bonus`, `${breakdown.timeBonus}`],
      [`TOTAL SCORE`, `${breakdown.total}`],
    ];
    rows.forEach(([label, value], i) => {
      const y = panelY + 165 + i * 34;
      const last = i === rows.length - 1;
      text(ctx, label, VIEW.width / 2 - 260, y, last ? 24 : 19, PALETTE.ink, 'left', last ? 'bold' : 'normal');
      text(ctx, value, VIEW.width / 2 + 260, y, last ? 24 : 19, last ? '#2f7a2f' : PALETTE.ink, 'right', last ? 'bold' : 'normal');
    });
    const pulse = 0.65 + Math.sin(world.now * 4) * 0.35;
    ctx.globalAlpha = pulse;
    text(ctx, 'Press R or click to run again', VIEW.width / 2, panelY + 355, 22, PALETTE.ink);
    ctx.globalAlpha = 1;
  }
}
