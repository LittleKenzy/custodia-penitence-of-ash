#pragma once
/**
 * Native 1280x720 32-bit BGRA Pixel-Crisp Gothic Framebuffer Renderer + Built-in Bitmap Font.
 * Renders all 32 embedded real PNG sprites, cathedral stained-glass god rays, particles,
 * slash arcs, damage popups, ornate Blasphemous-2 HUD, interactive Menus, and RL Debug Overlay.
 */

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <string>
#include <unordered_map>
#include <vector>

#include "sim.h"
#include "sprites_embedded.h"

namespace custodia {

// Compact 5x7 ASCII bitmap font (32..95) — zero external font files required!
inline const uint8_t* glyph5x7(char ch) {
    if (ch >= 'a' && ch <= 'z') ch = char(ch - 'a' + 'A');
    static const uint8_t BLANK[7] = {0, 0, 0, 0, 0, 0, 0};
    struct Entry { char c; uint8_t r[7]; };
    static const Entry TABLE[] = {
        {'0',{0x0E,0x11,0x13,0x15,0x19,0x11,0x0E}}, {'1',{0x04,0x0C,0x04,0x04,0x04,0x04,0x0E}},
        {'2',{0x0E,0x11,0x01,0x02,0x04,0x08,0x1F}}, {'3',{0x1F,0x02,0x04,0x02,0x01,0x11,0x0E}},
        {'4',{0x02,0x06,0x0A,0x12,0x1F,0x02,0x02}}, {'5',{0x1F,0x10,0x1E,0x01,0x01,0x11,0x0E}},
        {'6',{0x06,0x08,0x10,0x1E,0x11,0x11,0x0E}}, {'7',{0x1F,0x01,0x02,0x04,0x08,0x08,0x08}},
        {'8',{0x0E,0x11,0x11,0x0E,0x11,0x11,0x0E}}, {'9',{0x0E,0x11,0x11,0x0F,0x01,0x02,0x0C}},
        {'A',{0x0E,0x11,0x11,0x1F,0x11,0x11,0x11}}, {'B',{0x1E,0x11,0x11,0x1E,0x11,0x11,0x1E}},
        {'C',{0x0E,0x11,0x10,0x10,0x10,0x11,0x0E}}, {'D',{0x1C,0x12,0x11,0x11,0x11,0x12,0x1C}},
        {'E',{0x1F,0x10,0x10,0x1E,0x10,0x10,0x1F}}, {'F',{0x1F,0x10,0x10,0x1E,0x10,0x10,0x10}},
        {'G',{0x0E,0x11,0x10,0x17,0x11,0x11,0x0F}}, {'H',{0x11,0x11,0x11,0x1F,0x11,0x11,0x11}},
        {'I',{0x0E,0x04,0x04,0x04,0x04,0x04,0x0E}}, {'J',{0x07,0x02,0x02,0x02,0x02,0x12,0x0C}},
        {'K',{0x11,0x12,0x14,0x18,0x14,0x12,0x11}}, {'L',{0x10,0x10,0x10,0x10,0x10,0x10,0x1F}},
        {'M',{0x11,0x1B,0x15,0x15,0x11,0x11,0x11}}, {'N',{0x11,0x11,0x19,0x15,0x13,0x11,0x11}},
        {'O',{0x0E,0x11,0x11,0x11,0x11,0x11,0x0E}}, {'P',{0x1E,0x11,0x11,0x1E,0x10,0x10,0x10}},
        {'Q',{0x0E,0x11,0x11,0x11,0x15,0x12,0x0D}}, {'R',{0x1E,0x11,0x11,0x1E,0x14,0x12,0x11}},
        {'S',{0x0F,0x10,0x10,0x0E,0x01,0x01,0x1E}}, {'T',{0x1F,0x04,0x04,0x04,0x04,0x04,0x04}},
        {'U',{0x11,0x11,0x11,0x11,0x11,0x11,0x0E}}, {'V',{0x11,0x11,0x11,0x11,0x11,0x0A,0x04}},
        {'W',{0x11,0x11,0x11,0x15,0x15,0x1B,0x11}}, {'X',{0x11,0x11,0x0A,0x04,0x0A,0x11,0x11}},
        {'Y',{0x11,0x11,0x0A,0x04,0x04,0x04,0x04}}, {'Z',{0x1F,0x01,0x02,0x04,0x08,0x10,0x1F}},
        {'-',{0x00,0x00,0x00,0x1F,0x00,0x00,0x00}}, {'+',{0x00,0x04,0x04,0x1F,0x04,0x04,0x00}},
        {':',{0x00,0x04,0x04,0x00,0x04,0x04,0x00}}, {'/',{0x01,0x02,0x02,0x04,0x08,0x08,0x10}},
        {'.',{0x00,0x00,0x00,0x00,0x00,0x0C,0x0C}}, {',',{0x00,0x00,0x00,0x00,0x04,0x04,0x08}},
        {'!',{0x04,0x04,0x04,0x04,0x04,0x00,0x04}}, {'%',{0x19,0x19,0x02,0x04,0x08,0x13,0x13}},
        {'[',{0x0E,0x08,0x08,0x08,0x08,0x08,0x0E}}, {']',{0x0E,0x02,0x02,0x02,0x02,0x02,0x0E}},
        {'(',{0x02,0x04,0x08,0x08,0x08,0x04,0x02}}, {')',{0x08,0x04,0x02,0x02,0x02,0x04,0x08}},
        {'&',{0x0C,0x12,0x14,0x08,0x15,0x12,0x0D}}, {'=',{0x00,0x00,0x1F,0x00,0x1F,0x00,0x00}},
        {'*',{0x00,0x15,0x0E,0x1F,0x0E,0x15,0x00}}, {'|',{0x04,0x04,0x04,0x04,0x04,0x04,0x04}},
        {'>',{0x10,0x08,0x04,0x02,0x04,0x08,0x10}}, {'<',{0x02,0x04,0x08,0x10,0x08,0x04,0x02}},
    };
    for (const auto& e : TABLE) if (e.c == ch) return e.r;
    return BLANK;
}

struct Particle { float x, y, vx, vy, size; uint32_t color; int life, maxLife; };
struct FloatText { float x, y, vy; std::string text; uint32_t color; int scale, life; };
struct SlashArc { float x, y; int facing, weaponIdx, life, maxLife; uint32_t color; };
struct Ember { float x, y, vx, vy, size, alpha; };

enum AppScreen { SCR_MENU, SCR_PLAYING, SCR_RESULT, SCR_REPLAY };

struct UiButtonRect {
    int x, y, w, h;
    int id;
    bool hovered(int mx, int my) const { return mx >= x && mx < x + w && my >= y && my < y + h; }
};

class NativeRenderer {
public:
    static constexpr int W = ARENA_W;
    static constexpr int H = ARENA_H;
    std::vector<uint32_t> fb;
    std::unordered_map<std::string, SpriteSheet> sprites;
    std::vector<UiButtonRect> buttons;
    bool showDebug = false;
    float flashAlpha = 0.0f;
    uint32_t flashColor = 0xFFFFE48Au;

    NativeRenderer() : fb(W * H, 0xFF0A070Bu) {
        sprites = decodeEmbeddedSprites();
        SeededRng r(5555);
        for (int i = 0; i < 42; i++) {
            embers_.push_back(Ember{r.range(0, W), r.range(40, FLOOR_Y), r.range(-10, 10), r.range(-38, -14), r.range(2, 4), r.range(0.25f, 0.75f)});
        }
    }

    void resetVfx() {
        particles_.clear();
        floatTexts_.clear();
        slashes_.clear();
        flashAlpha = 0.0f;
    }

    void ingestEvents(const std::vector<SimEvent>& evs) {
        for (const auto& ev : evs) {
            switch (ev.type) {
                case EV_SWING: {
                    uint32_t col = ev.weaponIdx == 0 ? (ev.flag ? 0xFFFF9D2Eu : 0xFFE6B84Cu)
                                 : ev.weaponIdx == 2 ? 0xFF6CD6FFu
                                 : (ev.flag ? 0xFFFF2B4Au : 0xFFD6303Au);
                    slashes_.push_back(SlashArc{ev.x, ev.y, ev.facing, ev.weaponIdx, 11, 11, col});
                    break;
                }
                case EV_BOSS_HIT:
                    burst(ev.x, ev.y, 12, 0xFFE03448u, 240);
                    burst(ev.x, ev.y, 6, 0xFFFFD86Bu, 180);
                    floatTexts_.push_back({ev.x, ev.y - 16, -54, std::to_string(ev.value),
                        ev.weaponIdx == 2 ? 0xFF8CE4FFu : (ev.weaponIdx == 0 ? 0xFFFFB648u : 0xFFFFE6D6u), ev.value >= 45 ? 3 : 2, 36});
                    break;
                case EV_PARRY:
                    flashAlpha = 0.55f; flashColor = 0xFFFFE48Au;
                    burst(ev.x, ev.y, 26, 0xFFFFE48Au, 360);
                    floatTexts_.push_back({ev.x, ev.y - 36, -42, "PARRY RIPOSTE! " + std::to_string(ev.value), 0xFFFFE48Au, 3, 52});
                    break;
                case EV_EXECUTION:
                    flashAlpha = 0.68f; flashColor = 0xFFFF3A4Eu;
                    burst(ev.x, ev.y, 34, 0xFFFFD86Bu, 400);
                    floatTexts_.push_back({ev.x, ev.y - 46, -34, "PENANCE EXECUTED! " + std::to_string(ev.value), 0xFFFFDF78u, 3, 60});
                    break;
                case EV_STAGGER:
                    burst(ev.x, ev.y, 22, 0xFFFFD86Bu, 290);
                    floatTexts_.push_back({ev.x, ev.y - 42, -26, "STAGGERED - PRESS [E]!", 0xFFFFD86Bu, 2, 68});
                    break;
                case EV_PHASE2:
                    flashAlpha = 0.62f; flashColor = 0xFFB81A2Cu;
                    burst(ev.x, ev.y, 40, 0xFFFF4848u, 400);
                    floatTexts_.push_back({W * 0.5f, 220, -10, "PHASE II - AWAKENED PENANCE", 0xFFFF6464u, 3, 76});
                    break;
                case EV_PLAYER_HIT:
                    flashAlpha = 0.35f; flashColor = 0xFFB01222u;
                    burst(ev.x, ev.y, 14, 0xFFE03448u, 220);
                    floatTexts_.push_back({ev.x, ev.y - 26, -48, "-" + std::to_string(ev.value), 0xFFFF5C6Au, 2, 40});
                    break;
                case EV_HEAL:
                    burst(ev.x, ev.y, 16, 0xFFFF4458u, 170);
                    floatTexts_.push_back({ev.x, ev.y - 26, -38, "+" + std::to_string(ev.value) + " HP", 0xFFFF7D88u, 2, 44});
                    break;
                case EV_LIGHTNING: burst(ev.x, ev.y, 14, 0xFF84E0FFu, 280); break;
                case EV_FIRE_BURST: case EV_DIVE_SLAM: case EV_SHOCKWAVE: burst(ev.x, ev.y, 20, 0xFFFF9830u, 290); break;
                case EV_BLOOD_PACT: burst(ev.x, ev.y, 22, 0xFFFF2640u, 250); floatTexts_.push_back({ev.x, ev.y - 30, -30, "BLOOD PACT!", 0xFFFF3A50u, 2, 48}); break;
                case EV_IGNITE: burst(ev.x, ev.y, 18, 0xFFFFAE34u, 230); floatTexts_.push_back({ev.x, ev.y - 30, -30, "CENSER IGNITED", 0xFFFFBE42u, 2, 44}); break;
                default: break;
            }
        }
    }

    void updateVfx() {
        if (flashAlpha > 0.0f) flashAlpha = std::max(0.0f, flashAlpha - 0.04f);
        for (auto& e : embers_) {
            e.x += e.vx * DT; e.y += e.vy * DT;
            if (e.y < 20) { e.y = FLOOR_Y - 6; e.x = float((int(e.x) * 37 + 113) % W); }
            if (e.x < 0) e.x += W; if (e.x >= W) e.x -= W;
        }
        for (int i = int(particles_.size()) - 1; i >= 0; i--) {
            auto& pt = particles_[i];
            pt.x += pt.vx * DT; pt.y += pt.vy * DT; pt.vy += 420.0f * DT;
            if (--pt.life <= 0) particles_.erase(particles_.begin() + i);
        }
        for (int i = int(floatTexts_.size()) - 1; i >= 0; i--) {
            floatTexts_[i].y += floatTexts_[i].vy * DT; floatTexts_[i].vy *= 0.94f;
            if (--floatTexts_[i].life <= 0) floatTexts_.erase(floatTexts_.begin() + i);
        }
        for (int i = int(slashes_.size()) - 1; i >= 0; i--) {
            if (--slashes_[i].life <= 0) slashes_.erase(slashes_.begin() + i);
        }
    }

    // --- Primitive Software Drawing Helpers (Fast 32-bit BGRA) ---
    static inline uint32_t blendPx(uint32_t dst, uint32_t src, uint32_t alpha) {
        if (alpha == 0) return dst;
        if (alpha >= 255) return 0xFF000000u | (src & 0x00FFFFFFu);
        uint32_t ia = 255 - alpha;
        uint32_t rb = (((src & 0x00FF00FFu) * alpha + (dst & 0x00FF00FFu) * ia) >> 8) & 0x00FF00FFu;
        uint32_t g = (((src & 0x0000FF00u) * alpha + (dst & 0x0000FF00u) * ia) >> 8) & 0x0000FF00u;
        return 0xFF000000u | rb | g;
    }

    inline void putPx(int x, int y, uint32_t c) {
        if (uint32_t(x) >= uint32_t(W) || uint32_t(y) >= uint32_t(H)) return;
        uint32_t a = (c >> 24) & 0xFFu;
        fb[y * W + x] = blendPx(fb[y * W + x], c, a);
    }

    void fillRect(int x, int y, int w, int h, uint32_t c) {
        int x0 = std::max(0, x), y0 = std::max(0, y), x1 = std::min(W, x + w), y1 = std::min(H, y + h);
        uint32_t a = (c >> 24) & 0xFFu;
        if (a == 0 || x0 >= x1 || y0 >= y1) return;
        if (a == 255) {
            uint32_t solid = 0xFF000000u | (c & 0x00FFFFFFu);
            for (int yy = y0; yy < y1; yy++) std::fill_n(&fb[yy * W + x0], x1 - x0, solid);
        } else {
            for (int yy = y0; yy < y1; yy++) {
                uint32_t* row = &fb[yy * W];
                for (int xx = x0; xx < x1; xx++) row[xx] = blendPx(row[xx], c, a);
            }
        }
    }

    void strokeRect(int x, int y, int w, int h, uint32_t c, int thick = 1) {
        fillRect(x, y, w, thick, c);
        fillRect(x, y + h - thick, w, thick, c);
        fillRect(x, y, thick, h, c);
        fillRect(x + w - thick, y, thick, h, c);
    }

    void fillCircle(int cx, int cy, int r, uint32_t c) {
        int r2 = r * r;
        for (int dy = -r; dy <= r; dy++) {
            int yy = cy + dy;
            if (yy < 0 || yy >= H) continue;
            int dxMax = int(std::sqrt(float(r2 - dy * dy)));
            fillRect(cx - dxMax, yy, dxMax * 2 + 1, 1, c);
        }
    }

    void drawLine(int x0, int y0, int x1, int y1, uint32_t c, int thick = 1) {
        int dx = std::abs(x1 - x0), dy = std::abs(y1 - y0);
        int sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy;
        while (true) {
            if (thick <= 1) putPx(x0, y0, c);
            else fillRect(x0 - thick / 2, y0 - thick / 2, thick, thick, c);
            if (x0 == x1 && y0 == y1) break;
            int e2 = 2 * err;
            if (e2 > -dy) { err -= dy; x0 += sx; }
            if (e2 < dx) { err += dx; y0 += sy; }
        }
    }

    void drawText(const std::string& text, int x, int y, uint32_t col, int scale = 2, bool center = false, bool shadow = true) {
        int totalW = int(text.size()) * 6 * scale;
        int sx = center ? x - totalW / 2 : x;
        for (size_t i = 0; i < text.size(); i++) {
            const uint8_t* g = glyph5x7(text[i]);
            int cx = sx + int(i) * 6 * scale;
            for (int row = 0; row < 7; row++) {
                uint8_t bits = g[row];
                if (!bits) continue;
                for (int colB = 0; colB < 5; colB++) {
                    if (bits & (1u << (4 - colB))) {
                        if (shadow) fillRect(cx + colB * scale + scale / 2 + 1, y + row * scale + scale / 2 + 1, scale, scale, 0xCC090609u);
                        fillRect(cx + colB * scale, y + row * scale, scale, scale, col);
                    }
                }
            }
        }
    }

    void drawSprite(const std::string& key, int frameIdx, int dx, int dy, int dw, int dh, bool flipX = false, float alphaMul = 1.0f, bool flash = false) {
        auto it = sprites.find(key);
        if (it == sprites.end() || it->second.pixels.empty()) return;
        const auto& s = it->second;
        int f = ((frameIdx % std::max(1, s.frames)) + s.frames) % s.frames;
        int srcX0 = f * s.frameW;
        int x0 = std::max(0, dx), y0 = std::max(0, dy), x1 = std::min(W, dx + dw), y1 = std::min(H, dy + dh);
        for (int yy = y0; yy < y1; yy++) {
            int sy = ((yy - dy) * s.frameH) / std::max(1, dh);
            const uint32_t* sRow = &s.pixels[sy * s.sheetW + srcX0];
            uint32_t* dRow = &fb[yy * W];
            for (int xx = x0; xx < x1; xx++) {
                int sx = ((xx - dx) * s.frameW) / std::max(1, dw);
                if (flipX) sx = s.frameW - 1 - sx;
                uint32_t px = sRow[sx];
                uint32_t a = (px >> 24) & 0xFFu;
                if (a == 0) continue;
                if (alphaMul < 0.99f) a = uint32_t(float(a) * alphaMul);
                if (flash) px = 0xFFFFFFFFu;
                dRow[xx] = blendPx(dRow[xx], px, a);
            }
        }
    }

    void renderWorld(const GameSim& sim, bool showHud, bool autopilot) {
        const auto& def = BOSS_ROSTER[sim.bossIndex];
        const auto& th = def.theme;
        int shakeX = 0, shakeY = 0;
        if (sim.cameraShake > 0.4f) {
            shakeX = int(std::sin(sim.tick * 2.7f) * sim.cameraShake * 0.9f);
            shakeY = int(std::cos(sim.tick * 3.1f) * sim.cameraShake * 0.7f);
        }

        // 1. Vertical dark cathedral gradient
        uint32_t r0 = (th.bgTop >> 16) & 0xFF, g0 = (th.bgTop >> 8) & 0xFF, b0 = th.bgTop & 0xFF;
        uint32_t r1 = (th.bgBottom >> 16) & 0xFF, g1 = (th.bgBottom >> 8) & 0xFF, b1 = th.bgBottom & 0xFF;
        for (int y = 0; y < H; y++) {
            float t = std::min(1.0f, float(y) / float(FLOOR_Y));
            uint32_t r = uint32_t(r0 + (r1 - r0) * t);
            uint32_t g = uint32_t(g0 + (g1 - g0) * t);
            uint32_t b = uint32_t(b0 + (b1 - b0) * t);
            std::fill_n(&fb[y * W], W, 0xFF000000u | (r << 16) | (g << 8) | b);
        }

        // 2. Gothic Cathedral Pillars + 3 Stained Glass Windows + Volumetric God Rays
        int par = int((sim.player.x - W * 0.5f) * -0.04f) + shakeX;
        for (int i = 0; i < 6; i++) {
            int px = 80 + i * 224 + int(par * 0.6f);
            fillRect(px, 60, 42, int(FLOOR_Y) - 60, 0xB80E0A12u);
            drawLine(px + 21, 150, px + 132, 46, 0x55644C46u, 4);
            drawLine(px + 132, 46, px + 245, 150, 0x55644C46u, 4);
        }
        const int winXs[3] = {230, 592, 954};
        for (int wx : winXs) {
            int dx = wx + par;
            drawSprite("env_stained_glass", 0, dx, 118 + shakeY, 128, 256, false, 0.88f);
            // Slanted volumetric stained-glass ray
            for (int y = 220; y < int(FLOOR_Y); y += 2) {
                float u = float(y - 220) / float(int(FLOOR_Y) - 220);
                int lx = dx + int(20 - u * 65);
                int rx = dx + int(110 + u * 115);
                fillRect(lx, y + shakeY, rx - lx, 2, th.rayRgb);
            }
        }

        // Phase 2 Blood Eclipse Glow
        if (sim.boss.phase == 2) {
            fillCircle(W / 2 + shakeX, 220 + shakeY, 170, 0x26D82032u);
            fillCircle(W / 2 + shakeX, 220 + shakeY, 90, 0x24FF4444u);
        }

        // Prie Dieu Gothic Altar
        drawSprite("env_prie_dieu", 0, W / 2 - 48 + par, int(FLOOR_Y) - 120 + shakeY, 96, 120, false, 0.82f);

        // Ambient Embers
        for (const auto& e : embers_) fillRect(int(e.x), int(e.y), int(e.size), int(e.size), (uint32_t(e.alpha * 180) << 24) | (th.accent & 0xFFFFFFu));

        // 3. Arena Walls, Iron Platforms, Flagstone Floor (Real Sprites)
        fillRect(0, 0, int(LEFT_WALL), H, 0xFF1B161Eu);
        fillRect(int(RIGHT_WALL), 0, W - int(RIGHT_WALL), H, 0xFF1B161Eu);
        fillRect(int(LEFT_WALL) - 4, 0, 4, int(FLOOR_Y), 0xFF6B5332u);
        fillRect(int(RIGHT_WALL), 0, 4, int(FLOOR_Y), 0xFF6B5332u);

        for (const auto& pl : PLATFORMS) {
            drawSprite("env_platform", 0, int(pl.x) + shakeX, int(pl.y) + shakeY, int(pl.w), 22);
        }
        for (int x = 0; x < W; x += 64) {
            drawSprite("env_floor_tile", 0, x + shakeX, int(FLOOR_Y) + shakeY, 64, 36);
            fillRect(x, int(FLOOR_Y) + 36, 64, H - int(FLOOR_Y) - 36, 0xFF120D14u);
        }

        // 4. Floor Hazards (Beams & Spikes)
        for (const auto& hz : sim.hazards) {
            int hx = int(hz.x) + shakeX, hy = int(hz.y) + shakeY;
            if (hz.warnTicks > 0) {
                fillRect(hx - int(hz.w * 0.5f), hy - int(hz.h), int(hz.w), int(hz.h), hz.isBeam ? 0x26FFD66Cu : 0x3CE03044u);
                drawLine(hx, hy, hx, hy - int(hz.h), hz.color, 3);
            } else if (hz.isBeam) {
                fillRect(hx - int(hz.w * 0.5f), hy - int(hz.h), int(hz.w), int(hz.h), (0xC8u << 24) | (hz.color & 0xFFFFFFu));
                fillRect(hx - int(hz.w * 0.22f), hy - int(hz.h), int(hz.w * 0.44f), int(hz.h), 0xEEFFF7D6u);
            } else {
                for (int dy = 0; dy < int(hz.h); dy += 2) {
                    float t = float(dy) / std::max(1.0f, hz.h);
                    int hw = std::max(2, int(hz.w * 0.5f * (1.0f - t)));
                    fillRect(hx - hw, hy - dy, hw * 2, 2, 0xFF8C1426u);
                    fillRect(hx - hw / 2, hy - dy, hw, 2, 0xFFFF4A5Eu);
                }
            }
        }

        // 5. Active Prayers
        for (const auto& pr : sim.prayersActive) {
            if (pr.prayerIdx == 0) {
                fillRect(int(pr.x) - 64 + shakeX, 40, 128, int(FLOOR_Y) - 40, 0x58FFE076u);
                fillRect(int(pr.x) - 24 + shakeX, 40, 48, int(FLOOR_Y) - 40, 0xD8FFF9D6u);
            } else if (pr.prayerIdx == 1) {
                int bx = int(pr.lastBoltX) + shakeX;
                for (int y = 40; y < int(FLOOR_Y); y += 44) {
                    int nx = bx + (((y * 19 + pr.timer * 7) % 34) - 17);
                    drawLine(bx, y, nx, y + 44, 0xFF92E6FFu, 5);
                    bx = nx;
                }
            }
        }

        // 6. Boss Sprite (Real 8-frame PNG sheet!)
        const auto& b = sim.boss;
        fillRect(int(b.x - b.w * 0.45f) + shakeX, int(FLOOR_Y) - 2 + shakeY, int(b.w * 0.9f), 8, 0x80000000u);
        if (b.phase == 2 && b.state != BS_DEAD) {
            fillCircle(int(b.x) + shakeX, int(b.y - b.h * 0.55f) + shakeY, int(b.w * 0.85f), 0x38E03448u);
        }
        int stOff = (b.state == BS_TELEGRAPH) ? 2 : (b.state == BS_ACTIVE ? 4 : (b.phase == 2 ? 6 : 0));
        int bFrame = stOff + ((b.animTick / 12) % 2);
        int bDrawY = int(b.y) - 156 + shakeY + (b.state == BS_STAGGERED ? 10 : 0);
        drawSprite(def.spriteKey, bFrame, int(b.x) - 84 + shakeX, bDrawY, 168, 168, b.facing < 0, b.state == BS_DEAD ? 0.4f : 1.0f, b.flashTimer > 0);

        if (b.state == BS_TELEGRAPH && b.parryable) {
            int gx = int(b.x) + b.facing * 24 + shakeX;
            int gy = int(b.y - b.h) - 18 + shakeY;
            drawLine(gx - 18, gy, gx + 18, gy, 0xFFFFE88Au, 3);
            drawLine(gx, gy - 18, gx, gy + 18, 0xFFFFE88Au, 3);
            fillCircle(gx, gy, 5, 0xFFFFF9D6u);
            drawText("PARRY [F]", gx, gy - 32, 0xFFFFE88Au, 2, true);
        }
        if (b.state == BS_STAGGERED) {
            strokeRect(int(b.x) - 34 + shakeX, int(b.y - b.h * 0.6f) - 34 + shakeY, 68, 68, 0xFFFFD86Bu, 2);
            drawText("EXECUTE [E]", int(b.x) + shakeX, int(b.y - b.h) - 34 + shakeY, 0xFFFFD86Bu, 2, true);
        }

        // 7. Player Afterimages + El Penitente de Ceniza (Real PNG Animated Sprites)
        const auto& p = sim.player;
        fillRect(int(p.x) - 20 + shakeX, int(FLOOR_Y) - 1 + shakeY, 40, 6, 0x7A000000u);
        for (const auto& img : p.afterimages) {
            drawSprite("player_dash", 0, int(img.x) - 48 + shakeX, int(img.y) - 88 + shakeY, 96, 96, img.facing < 0, img.alpha * 0.45f);
        }
        if (p.tientoTimer > 0) strokeRect(int(p.x) - 36 + shakeX, int(p.y) - 76 + shakeY, 72, 82, 0xFFFFD86Bu, 3);
        if (p.ruegoBloodPactTimer > 0) strokeRect(int(p.x) - 30 + shakeX, int(p.y) - 70 + shakeY, 60, 74, 0xCCFF2644u, 2);

        std::string pSheet = "player_idle";
        int pFrame = p.animTick / 10;
        if (p.state == PS_ATTACK) {
            pSheet = std::string("player_atk_") + WEAPONS[p.weaponIdx].id;
            float prog = 1.0f - float(p.attackTimer) / float(std::max(1, p.attackDuration));
            pFrame = std::min(3, int(prog * 4.0f));
        } else if (p.state == PS_RUN) { pSheet = "player_run"; pFrame = p.animTick / 6; }
        else if (p.state == PS_JUMP) pSheet = "player_jump";
        else if (p.state == PS_FALL || p.state == PS_DIVE) pSheet = "player_fall";
        else if (p.state == PS_DASH) pSheet = "player_dash";
        else if (p.state == PS_PARRY) pSheet = "player_parry";
        else if (p.state == PS_WALL) pSheet = "player_wall";
        else if (p.state == PS_HEAL) pSheet = "player_heal";

        float pAlpha = (p.invulnTimer > 0 && (p.animTick / 3) % 2 == 0 && p.state != PS_DASH) ? 0.55f : 1.0f;
        drawSprite(pSheet, pFrame, int(p.x) - 48 + shakeX, int(p.y) - 88 + shakeY, 96, 96, p.facing < 0, pAlpha, p.flashTimer > 0);

        if (p.weaponIdx == 2 && p.sarmientoHits >= 3) {
            int tier = p.sarmientoHits / 3;
            for (int i = 0; i < tier; i++) {
                float a = p.animTick * 0.14f + 6.2831853f * float(i) / float(tier);
                fillCircle(int(p.x + std::cos(a) * 28) + shakeX, int(p.y - 36 + std::sin(a) * 18) + shakeY, 4, 0xFF8CE6FFu);
            }
        }

        // 8. Weapon Slash Arcs
        for (const auto& sl : slashes_) {
            int sx = int(sl.x) + shakeX, sy = int(sl.y) + shakeY;
            if (sl.weaponIdx == 2) {
                drawLine(sx - sl.facing * 20, sy - 4, sx + sl.facing * 72, sy - 6, sl.color, 4);
                drawLine(sx - sl.facing * 12, sy + 6, sx + sl.facing * 64, sy + 4, 0xFFFFFFFFu, 2);
            } else {
                int rad = sl.weaponIdx == 0 ? 74 : 56;
                for (int k = -4; k <= 4; k++) {
                    float a1 = float(k) * 0.24f;
                    float a2 = float(k + 1) * 0.24f;
                    int x1 = sx + int(std::cos(a1) * rad) * sl.facing - sl.facing * 16;
                    int y1 = sy + int(std::sin(a1) * rad);
                    int x2 = sx + int(std::cos(a2) * rad) * sl.facing - sl.facing * 16;
                    int y2 = sy + int(std::sin(a2) * rad);
                    drawLine(x1, y1, x2, y2, sl.color, sl.weaponIdx == 0 ? 8 : 6);
                }
            }
        }

        // 9. Projectiles (Real PNG Sprites) & Shockwaves
        for (const auto& pr : sim.projectiles) {
            int sz = int(pr.radius * 3.1f);
            drawSprite(pr.spriteKey, 0, int(pr.x) - sz / 2 + shakeX, int(pr.y) - sz / 2 + shakeY, sz, sz, pr.vx < 0);
        }
        for (const auto& sw : sim.shockwaves) {
            int sx = int(sw.x) + shakeX, sy = int(sw.y) + shakeY;
            for (int dy = 0; dy < int(sw.h); dy += 2) {
                float u = float(dy) / sw.h;
                int hw = std::max(2, int(sw.w * 0.55f * (1.0f - u * u)));
                fillRect(sx - hw, sy - dy, hw * 2, 2, (0xDCu << 24) | (sw.color & 0xFFFFFFu));
                fillRect(sx - hw / 2, sy - dy, hw, 2, 0xEEFFF5CCu);
            }
        }

        // 10. Particles & Floating Damage Numbers
        for (const auto& pt : particles_) {
            uint32_t a = uint32_t(std::clamp(float(pt.life) / float(pt.maxLife), 0.0f, 1.0f) * 255.0f);
            fillRect(int(pt.x) + shakeX, int(pt.y) + shakeY, int(pt.size), int(pt.size), (a << 24) | (pt.color & 0xFFFFFFu));
        }
        for (const auto& ft : floatTexts_) {
            drawText(ft.text, int(ft.x) + shakeX, int(ft.y) + shakeY, ft.color, ft.scale, true);
        }

        // 11. Screen Impact Flash
        if (flashAlpha > 0.01f) {
            fillRect(0, 0, W, H, (uint32_t(flashAlpha * 75.0f) << 24) | (flashColor & 0xFFFFFFu));
        }

        // 12. Debug RL & Hitbox Overlay [G]
        if (showDebug) drawDebugOverlay(sim);

        // 13. Ornate Blasphemous-2 HUD
        if (showHud) drawHud(sim, autopilot);
    }

    void drawDebugOverlay(const GameSim& sim) {
        const auto& p = sim.player;
        const auto& b = sim.boss;
        strokeRect(int(p.x - p.w * 0.5f), int(p.y - p.h), int(p.w), int(p.h), 0xFF3CFF8Fu, 2);
        strokeRect(int(b.x - b.w * 0.5f), int(b.y - b.h), int(b.w), int(b.h), 0xFFFF6B4Au, 2);
        if (b.hitbox.valid) {
            const auto& hb = b.hitbox;
            fillRect(int(hb.x - hb.w * 0.5f), int(hb.y - hb.h * 0.5f), int(hb.w), int(hb.h), hb.parryable ? 0x44FFE060u : 0x44FF3040u);
            strokeRect(int(hb.x - hb.w * 0.5f), int(hb.y - hb.h * 0.5f), int(hb.w), int(hb.h), hb.parryable ? 0xFFFFE060u : 0xFFFF3040u, 2);
        }
        fillRect(W - 350, 16, 334, 96, 0xD20A080Eu);
        strokeRect(W - 350, 16, 334, 96, 0xFFA8843Cu, 2);
        drawText("TICK " + std::to_string(sim.tick) + " | BOSS ST=" + std::to_string(int(b.state)) + " T=" + std::to_string(b.stateTimer), W - 340, 26, 0xFFE8D8B0u, 1);
        drawText("PARRIES " + std::to_string(p.parriesLanded) + " | EXECS " + std::to_string(p.executionsLanded) + " | HITS " + std::to_string(p.hitsTaken), W - 340, 44, 0xFFE8D8B0u, 1);
        drawText("LEGAL RL ACTION MASK [18]:", W - 340, 62, 0xFFC99B42u, 1);
        auto mask = sim.getLegalActionMask();
        for (int i = 0; i < NUM_RL_ACTIONS; i++) {
            fillRect(W - 340 + i * 17, 78, 13, 18, mask[i] ? 0xFF44D67Cu : 0xFF3A2A34u);
        }
    }

    void drawHud(const GameSim& sim, bool autopilot) {
        const auto& p = sim.player;
        const auto& b = sim.boss;
        const auto& w = WEAPONS[p.weaponIdx];
        const auto& pr = PRAYERS[p.prayerIdx];

        // Top-left Gothic Player Panel
        fillRect(18, 14, 380, 114, 0xCC0E0A12u);
        strokeRect(18, 14, 380, 114, 0xFF9C7838u, 2);

        // HP Bar
        int hpW = int(236.0f * std::clamp(p.hp / p.maxHp, 0.0f, 1.0f));
        fillRect(30, 26, 236, 20, 0xFF240B10u);
        fillRect(30, 26, hpW, 20, 0xFFCC2436u);
        fillRect(30, 26, hpW, 4, 0xFFFF6B72u);
        strokeRect(30, 26, 236, 20, 0xFFC49844u, 2);
        drawText("VITAE " + std::to_string(int(std::ceil(p.hp))) + "/" + std::to_string(int(p.maxHp)), 38, 30, 0xFFF8EAD2u, 1);

        // Fervour Bar
        int fvW = int(206.0f * std::clamp(p.fervour / p.maxFervour, 0.0f, 1.0f));
        fillRect(30, 52, 206, 14, 0xFF0E1828u);
        fillRect(30, 52, fvW, 14, 0xFF3890D8u);
        strokeRect(30, 52, 206, 14, 0xFF7E6A40u, 1);
        drawText("FERVOUR " + std::to_string(int(p.fervour)), 36, 55, 0xFFD4E9FFu, 1);

        // Bile Flasks
        for (int i = 0; i < p.maxFlasks; i++) {
            drawSprite(i < p.flasks ? "ui_flask_full" : "ui_flask_empty", 0, 26 + i * 30, 72, 30, 30);
        }
        drawText("[R] " + std::string(pr.name), 30, 108, p.fervour >= pr.cost ? pr.color : 0xFF6E656Cu, 1);

        // Weapon Box
        drawSprite(std::string("ui_weapon_") + w.id, 0, 304, 22, 62, 62);
        strokeRect(300, 20, 70, 66, w.color, 2);
        drawText(w.name, 335, 92, w.accent, 1, true);
        std::string wStat = p.weaponIdx == 0 ? (p.veredictoIgnited ? "IGNITED!" : "[C] IGNITE")
                          : (p.weaponIdx == 1 ? (p.ruegoBloodPactTimer > 0 ? "BLOOD PACT" : "BLOOD " + std::to_string(int(p.ruegoBloodGauge)) + "%")
                                              : "VOLT T" + std::to_string(p.sarmientoHits / 3));
        drawText(wStat, 335, 108, 0xFFF0DEC0u, 1, true);

        if (autopilot) {
            fillRect(412, 18, 220, 28, 0xCC4E3714u);
            strokeRect(412, 18, 220, 28, 0xFFFFD86Bu, 2);
            drawText("AI TEACHER DEMO [T]", 522, 26, 0xFFFFE88Au, 1, true);
        }
        if (p.comboCount >= 2) {
            drawText(std::to_string(p.comboCount) + " HIT PENANCE", 26, 144, 0xFFFFD86Bu, 3);
        }

        // Bottom Ornate Boss HP + Poise Bar
        int barW = 740, barX = (W - barW) / 2, barY = H - 64;
        std::string bTitle = std::string(BOSS_ROSTER[b.defIndex].name) + (b.phase == 2 ? "  *  PHASE II" : "");
        drawText(bTitle, W / 2, barY - 22, b.phase == 2 ? 0xFFFF6464u : 0xFFF2D99Au, 2, true);
        int bhpW = int(float(barW) * std::clamp(b.hp / b.maxHp, 0.0f, 1.0f));
        fillRect(barX, barY, barW, 20, 0xFF18090Du);
        fillRect(barX, barY, bhpW, 20, b.phase == 2 ? 0xFFE02438u : 0xFFB81D2Cu);
        fillRect(barX, barY, bhpW, 4, 0xFFFF6A70u);
        strokeRect(barX, barY, barW, 20, 0xFFC49844u, 2);
        fillRect(barX + barW / 2 - 1, barY - 2, 2, 24, 0xFFFFD86Bu); // 50% Phase II notch

        // Poise / Stagger Bar
        int pw = int(float(barW - 120) * std::clamp(b.poise / b.maxPoise, 0.0f, 1.0f));
        fillRect(barX + 60, barY + 25, barW - 120, 8, 0xFF141118u);
        fillRect(barX + 60, barY + 25, pw, 8, b.state == BS_STAGGERED ? 0xFFFFF2A6u : 0xFFE6A832u);
        strokeRect(barX + 60, barY + 25, barW - 120, 8, 0xFF7C6230u, 1);

        // Minimal Bottom Controls Hint Strip
        drawText("[A/D] MOVE  [SPACE] JUMP  [J/LMB] ATK  [S+ATK] DIVE  [F/RMB] PARRY  [SHIFT] DASH  [1/2/3] WEAPON  [C] SPEC  [R] PRAYER  [H] HEAL  [E] EXEC  [ESC] MENU",
                 W / 2, H - 18, 0xFF9E8E7Au, 1, true, false);
    }

    void renderMenuOverlay(int mx, int my, const std::string ranks[6]) {
        buttons.clear();
        fillRect(0, 0, W, H, 0xB808050Au);
        int px = 140, py = 48, pw = 1000, ph = 624;
        fillRect(px, py, pw, ph, 0xEB100B12u);
        strokeRect(px, py, pw, ph, 0xFFC99B42u, 3);
        strokeRect(px + 6, py + 6, pw - 12, ph - 12, 0xFF5A421Eu, 1);

        drawText("CUSTODIA: PENITENCE OF ASH", W / 2, py + 28, 0xFFF3D586u, 4, true);
        drawText("NATIVE WINDOWS EDITION  *  3 SACRED WEAPONS  *  6 MULTI-PHASE BOSSES", W / 2, py + 72, 0xFFA8947Au, 2, true);

        // Primary Pilgrimage Button (id = 100)
        UiButtonRect bPilg{px + 120, py + 108, 420, 46, 100};
        buttons.push_back(bPilg);
        fillRect(bPilg.x, bPilg.y, bPilg.w, bPilg.h, bPilg.hovered(mx, my) ? 0xFFB82234u : 0xFF841624u);
        strokeRect(bPilg.x, bPilg.y, bPilg.w, bPilg.h, 0xFFF3D586u, 2);
        drawText("BEGIN PILGRIMAGE (ALL 6 BOSSES)", bPilg.x + bPilg.w / 2, bPilg.y + 16, 0xFFFFF2D6u, 2, true);

        // Live AI Teacher Demo Button (id = 101)
        UiButtonRect bDemo{px + 560, py + 108, 320, 46, 101};
        buttons.push_back(bDemo);
        fillRect(bDemo.x, bDemo.y, bDemo.w, bDemo.h, bDemo.hovered(mx, my) ? 0xFF4A3318u : 0xFF261A1Eu);
        strokeRect(bDemo.x, bDemo.y, bDemo.w, bDemo.h, 0xFFC99B42u, 2);
        drawText("WATCH AI BOSS DEMO", bDemo.x + bDemo.w / 2, bDemo.y + 16, 0xFFF3D586u, 2, true);

        drawText("OR SELECT ANY BOSS DIRECTLY (BOSS RUSH SANCTUM):", W / 2, py + 174, 0xFFC99B42u, 2, true);

        // 6 Boss Cards (ids 0..5)
        for (int i = 0; i < 6; i++) {
            int col = i % 3, row = i / 3;
            int cx = px + 34 + col * 316;
            int cy = py + 206 + row * 158;
            UiButtonRect card{cx, cy, 300, 144, i};
            buttons.push_back(card);
            bool hov = card.hovered(mx, my);
            fillRect(cx, cy, 300, 144, hov ? 0xFF2C1722u : 0xFF180F16u);
            strokeRect(cx, cy, 300, 144, hov ? 0xFFF3D586u : 0xFF6A4E24u, 2);
            drawSprite(BOSS_ROSTER[i].spriteKey, 0, cx + 6, cy + 28, 92, 92);
            std::string hdr = "PENANCE " + std::to_string(i + 1) + "/6" + (ranks[i].empty() ? "" : " [" + ranks[i] + "]");
            drawText(hdr, cx + 104, cy + 16, 0xFFE83B4Cu, 1);
            // Split long boss name cleanly so it never overflows the 300px card
            std::string bn = BOSS_ROSTER[i].name;
            auto comma = bn.find(',');
            std::string mainName = (comma != std::string::npos) ? bn.substr(0, comma) : bn;
            std::string subName = (comma != std::string::npos) ? bn.substr(comma + 2) : BOSS_ROSTER[i].epithet;
            int nameScale = (mainName.size() > 15) ? 1 : 2;
            drawText(mainName, cx + 104, cy + 36, 0xFFF3D586u, nameScale);
            drawText(subName, cx + 104, cy + (nameScale == 2 ? 60 : 54), 0xFFDFC8A6u, 1);
            drawText(BOSS_ROSTER[i].arenaName, cx + 104, cy + 84, 0xFF9E8E7Au, 1);
            drawText("HP " + std::to_string(int(BOSS_ROSTER[i].maxHp)) + (BOSS_ROSTER[i].flying ? " * AERIAL" : " * GROUND"), cx + 104, cy + 108, BOSS_ROSTER[i].theme.accent, 1);
        }

        // Weapon guide footer
        drawText("3 WEAPONS [1/2/3 OR Q]:  [1] VEREDICTO (FIRE FLAIL)  |  [2] RUEGO AL ALBA (PARRY+DIVE+BLOOD)  |  [3] SARMIENTO (LIGHTNING)", W / 2, py + 544, 0xFFE0CCA8u, 1, true);
        drawText("KEYS: A/D MOVE * SPACE JUMP/WALLJUMP * J/LMB ATTACK * F/RMB PARRY * SHIFT DASH * C SPECIAL * R PRAYER * H HEAL * E EXEC", W / 2, py + 572, 0xFFA8947Au, 1, true);
        drawText("DEBUG [G] HITBOX/RL MASK * AUDIO [M] MUTE * LIVE AI [T] * REPLAY VERIFIER AFTER FIGHT", W / 2, py + 594, 0xFF8EE6A8u, 1, true);
    }

    void renderResultOverlay(const GameSim& sim, bool campaignMode, uint32_t beadMask, int mx, int my, const std::string& rank) {
        buttons.clear();
        fillRect(0, 0, W, H, 0xC408050Au);
        int px = 220, py = 110, pw = 840, ph = 500;
        fillRect(px, py, pw, ph, 0xF0120B14u);
        strokeRect(px, py, pw, ph, 0xFFC99B42u, 3);

        bool won = sim.outcome == OUT_VICTORY;
        std::string title = won ? (std::string(BOSS_ROSTER[sim.bossIndex].name) + " VANQUISHED") : "EXEMPLARIS EXCOMUNICATIONIS";
        drawText(title, W / 2, py + 32, won ? 0xFFF3D586u : 0xFFE83B4Cu, 3, true);

        char statsBuf[256];
        std::snprintf(statsBuf, sizeof(statsBuf), "RANK: %s  *  TIME: %.1fS  *  PARRIES: %d  *  EXECS: %d  *  HITS TAKEN: %d",
                      rank.c_str(), float(sim.tick) / 60.0f, sim.player.parriesLanded, sim.player.executionsLanded, sim.player.hitsTaken);
        drawText(statsBuf, W / 2, py + 80, 0xFFEFE2C8u, 2, true);

        bool hasNext = campaignMode && won && sim.bossIndex < 5;
        int btnY = py + 390;
        if (hasNext) {
            drawText("CHOOSE A ROSARY BEAD AT THE PRIE DIEU ALTAR:", W / 2, py + 132, 0xFFF3D586u, 2, true);
            int slot = 0;
            for (int i = 0; i < 4; i++) {
                if (beadMask & (1u << i)) continue;
                int bx = px + 44 + (slot % 2) * 384;
                int by = py + 170 + (slot / 2) * 96;
                UiButtonRect br{bx, by, 368, 80, 210 + i};
                buttons.push_back(br);
                fillRect(bx, by, 368, 80, br.hovered(mx, my) ? 0xFF341824u : 0xFF1E121Cu);
                strokeRect(bx, by, 368, 80, br.hovered(mx, my) ? 0xFFF3D586u : 0xFFA8843Cu, 2);
                drawText(BEADS[i].name, bx + 16, by + 16, 0xFFF3D586u, 2);
                drawText(BEADS[i].desc, bx + 16, by + 46, 0xFFC9B79Cu, 1);
                slot++;
            }
        }

        // Action buttons: Next/Retry (200), Watch Replay (201), Sanctum Menu (202)
        UiButtonRect b1{px + 70, btnY, 220, 48, 200};
        UiButtonRect b2{px + 310, btnY, 220, 48, 201};
        UiButtonRect b3{px + 550, btnY, 220, 48, 202};
        buttons.push_back(b1); buttons.push_back(b2); buttons.push_back(b3);

        auto drawBtn = [&](const UiButtonRect& r, const std::string& lbl, bool primary) {
            fillRect(r.x, r.y, r.w, r.h, r.hovered(mx, my) ? (primary ? 0xFFB82234u : 0xFF3E262Eu) : (primary ? 0xFF821622u : 0xFF1F141Cu));
            strokeRect(r.x, r.y, r.w, r.h, primary ? 0xFFF3D586u : 0xFFA8843Cu, 2);
            drawText(lbl, r.x + r.w / 2, r.y + 17, 0xFFFFF2D6u, 2, true);
        };
        drawBtn(b1, hasNext ? "NEXT BOSS >>" : "RETRY FIGHT", true);
        drawBtn(b2, "WATCH REPLAY", false);
        drawBtn(b3, "SANCTUM MENU", false);
    }

    void renderReplayBar(int curTick, int totalTicks, bool playing) {
        fillRect(0, H - 44, W, 44, 0xE60C0810u);
        strokeRect(0, H - 44, W, 2, 0xFFC99B42u, 2);
        char buf[128];
        std::snprintf(buf, sizeof(buf), "REPLAY VERIFIER [%s]  TICK %d/%d (%.1fS)  |  [SPACE] PLAY/PAUSE  [LEFT/RIGHT] SCRUB  [G] HITBOX  [ESC] MENU",
                      playing ? "PLAYING" : "PAUSED", curTick, totalTicks, float(curTick) / 60.0f);
        drawText(buf, W / 2, H - 30, 0xFFF3D586u, 1, true);
        int pw = int(float(W - 80) * (totalTicks > 0 ? float(curTick) / float(totalTicks) : 0.0f));
        fillRect(40, H - 12, W - 80, 6, 0xFF281C24u);
        fillRect(40, H - 12, pw, 6, 0xFFF3D586u);
    }

    /** Save current 1280x720 BGRA framebuffer to an uncompressed 24-bit BMP for headless visual verification. */
    bool saveBmp(const std::string& path) const {
        std::ofstream f(path, std::ios::binary);
        if (!f) return false;
        const uint32_t rowStride = W * 3;
        const uint32_t imgSize = rowStride * H;
        const uint32_t fileSize = 54 + imgSize;
        uint8_t hdr[54] = {0};
        hdr[0] = 'B'; hdr[1] = 'M';
        auto put32 = [&](int off, uint32_t v) { hdr[off] = v & 255; hdr[off + 1] = (v >> 8) & 255; hdr[off + 2] = (v >> 16) & 255; hdr[off + 3] = (v >> 24) & 255; };
        put32(2, fileSize); put32(10, 54); put32(14, 40); put32(18, W); put32(22, H);
        hdr[26] = 1; hdr[28] = 24; put32(34, imgSize);
        f.write(reinterpret_cast<const char*>(hdr), 54);
        std::vector<uint8_t> row(rowStride);
        for (int y = H - 1; y >= 0; y--) {
            for (int x = 0; x < W; x++) {
                uint32_t px = fb[y * W + x];
                row[x * 3 + 0] = px & 0xFFu;
                row[x * 3 + 1] = (px >> 8) & 0xFFu;
                row[x * 3 + 2] = (px >> 16) & 0xFFu;
            }
            f.write(reinterpret_cast<const char*>(row.data()), rowStride);
        }
        return true;
    }

private:
    void burst(float x, float y, int count, uint32_t col, float spd) {
        static uint32_t prng = 0xCAFEBABEu;
        for (int i = 0; i < count; i++) {
            if (particles_.size() > 260) break;
            prng = prng * 1664525u + 1013904223u;
            float a = (float(prng & 0xFFFFu) / 65536.0f) * 6.2831853f;
            prng = prng * 1664525u + 1013904223u;
            float s = (0.3f + (float(prng & 0xFFFFu) / 65536.0f) * 0.7f) * spd;
            particles_.push_back({x, y, std::cos(a) * s, std::sin(a) * s - 40.0f, 3.0f + float(i % 4), col, 18 + (i % 18), 36});
        }
    }

    std::vector<Particle> particles_;
    std::vector<FloatText> floatTexts_;
    std::vector<SlashArc> slashes_;
    std::vector<Ember> embers_;
};

} // namespace custodia
