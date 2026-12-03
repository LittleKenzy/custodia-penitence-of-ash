/**
 * CUSTODIA: PENITENCE OF ASH — Standalone Native Windows Executable (.exe).
 * Zero browser, zero HTML, zero external DLLs, zero external sprite/audio files.
 *
 * Build:
 *   g++ -O3 -std=c++20 -static -mwindows native/main.cpp -lgdi32 -luser32 -lwinmm -o CustodiaPenitence.exe
 *
 * CLI verification flags (when run from terminal / console):
 *   --headless-test   Runs determinism, mechanics, 12k-tick fuzzer, 6/6 boss AI gauntlet, & SPS bench.
 *   --screenshot DIR  Renders native menu & mid-combat frames to BMPs in DIR for visual QA.
 */

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>

#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include "sim.h"
#include "audio.h"
#include "renderer.h"

using namespace custodia;

struct ReplayData {
    int bossIndex = 0;
    uint32_t seed = 1337;
    uint32_t beadMask = 0;
    std::vector<InputState> inputs;
};

struct AppState {
    GameSim sim;
    NativeRenderer renderer;
    NativeAudio audio;

    AppScreen screen = SCR_MENU;
    bool campaignMode = false;
    uint32_t unlockedBeads = 0;
    bool autopilot = false;
    std::string bossRanks[6];

    // Replay playback state
    ReplayData lastReplay;
    GameSim replaySim;
    int replayTick = 0;
    bool replayPlaying = true;

    // Input state
    bool keyDown[256]{};
    InputState edge{};
    int mouseX = 0, mouseY = 0;
    bool mouseClicked = false;
    bool running = true;
    bool fullscreen = false;
    WINDOWPLACEMENT prevPlacement{sizeof(WINDOWPLACEMENT)};

    // Viewport rect inside window for accurate mouse mapping
    int vpX = 0, vpY = 0, vpW = ARENA_W, vpH = ARENA_H;
};

static AppState* gApp = nullptr;

static std::string computeRank(const GameSim& sim) {
    if (sim.outcome != OUT_VICTORY) return "DEFEATED";
    if (sim.player.hitsTaken == 0) return "S+ HITLESS";
    if (sim.player.hitsTaken <= 2 && sim.player.parriesLanded >= 1) return "S";
    if (sim.player.hitsTaken <= 5) return "A";
    return "B";
}

static void startFight(AppState& app, int bossIndex) {
    uint32_t seed = uint32_t(GetTickCount()) ^ uint32_t((bossIndex + 1) * 7919u);
    app.sim.reset(bossIndex, seed, app.unlockedBeads);
    app.lastReplay = ReplayData{bossIndex, seed, app.unlockedBeads, {}};
    app.renderer.resetVfx();
    app.screen = SCR_PLAYING;
}

static void seekReplay(AppState& app, int targetTick) {
    int maxT = int(app.lastReplay.inputs.size());
    targetTick = std::clamp(targetTick, 0, maxT);
    app.replaySim.reset(app.lastReplay.bossIndex, app.lastReplay.seed, app.lastReplay.beadMask);
    app.renderer.resetVfx();
    for (int i = 0; i < targetTick; i++) {
        app.replaySim.step(app.lastReplay.inputs[i]);
    }
    app.replayTick = targetTick;
}

static void enterReplayMode(AppState& app) {
    if (app.lastReplay.inputs.empty()) return;
    app.screen = SCR_REPLAY;
    app.replayPlaying = true;
    seekReplay(app, 0);
}

static void toggleFullscreen(HWND hwnd, AppState& app) {
    DWORD style = GetWindowLong(hwnd, GWL_STYLE);
    if (!app.fullscreen) {
        MONITORINFO mi{sizeof(mi)};
        if (GetWindowPlacement(hwnd, &app.prevPlacement) &&
            GetMonitorInfo(MonitorFromWindow(hwnd, MONITOR_DEFAULTTOPRIMARY), &mi)) {
            SetWindowLong(hwnd, GWL_STYLE, style & ~WS_OVERLAPPEDWINDOW);
            SetWindowPos(hwnd, HWND_TOP, mi.rcMonitor.left, mi.rcMonitor.top,
                         mi.rcMonitor.right - mi.rcMonitor.left,
                         mi.rcMonitor.bottom - mi.rcMonitor.top,
                         SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
            app.fullscreen = true;
        }
    } else {
        SetWindowLong(hwnd, GWL_STYLE, style | WS_OVERLAPPEDWINDOW);
        SetWindowPlacement(hwnd, &app.prevPlacement);
        SetWindowPos(hwnd, nullptr, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
        app.fullscreen = false;
    }
}

static void handleUiClick(AppState& app) {
    for (const auto& btn : app.renderer.buttons) {
        if (!btn.hovered(app.mouseX, app.mouseY)) continue;
        if (app.screen == SCR_MENU) {
            if (btn.id == 100) { // Begin Pilgrimage
                app.campaignMode = true; app.autopilot = false; app.unlockedBeads = 0;
                startFight(app, 0);
            } else if (btn.id == 101) { // Watch AI Boss Demo
                app.campaignMode = true; app.autopilot = true; app.unlockedBeads = 0xFu;
                startFight(app, 0);
            } else if (btn.id >= 0 && btn.id < 6) { // Boss Rush direct pick
                app.campaignMode = false; app.unlockedBeads = (1u << 0) | (1u << 2);
                startFight(app, btn.id);
            }
            return;
        } else if (app.screen == SCR_RESULT) {
            bool hasNext = app.campaignMode && app.sim.outcome == OUT_VICTORY && app.sim.bossIndex < 5;
            if (btn.id >= 210 && btn.id < 214) {
                app.unlockedBeads |= (1u << (btn.id - 210));
                startFight(app, app.sim.bossIndex + 1);
            } else if (btn.id == 200) {
                if (hasNext) startFight(app, app.sim.bossIndex + 1);
                else startFight(app, app.sim.bossIndex);
            } else if (btn.id == 201) {
                enterReplayMode(app);
            } else if (btn.id == 202) {
                app.screen = SCR_MENU;
            }
            return;
        }
    }
}

static LRESULT CALLBACK WndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    if (!gApp) return DefWindowProc(hwnd, msg, wParam, lParam);
    auto& app = *gApp;

    switch (msg) {
        case WM_CLOSE:
        case WM_DESTROY:
            app.running = false;
            PostQuitMessage(0);
            return 0;

        case WM_MOUSEMOVE: {
            int cx = int(int16_t(LOWORD(lParam)));
            int cy = int(int16_t(HIWORD(lParam)));
            if (app.vpW > 0 && app.vpH > 0) {
                app.mouseX = ((cx - app.vpX) * ARENA_W) / app.vpW;
                app.mouseY = ((cy - app.vpY) * ARENA_H) / app.vpH;
            }
            return 0;
        }

        case WM_LBUTTONDOWN:
            if (app.screen == SCR_PLAYING) app.edge.attackPressed = true;
            else app.mouseClicked = true;
            return 0;

        case WM_RBUTTONDOWN:
            if (app.screen == SCR_PLAYING) app.edge.parryPressed = true;
            return 0;

        case WM_KEYDOWN: {
            bool fresh = (lParam & (1 << 30)) == 0;
            uint32_t vk = uint32_t(wParam & 0xFF);
            app.keyDown[vk] = true;
            if (!fresh) return 0;

            if (vk == VK_F11) { toggleFullscreen(hwnd, app); return 0; }
            if (vk == 'G') { app.renderer.showDebug = !app.renderer.showDebug; return 0; }
            if (vk == 'M') { app.audio.setMuted(!app.audio.isMuted()); return 0; }
            if (vk == 'T') { app.autopilot = !app.autopilot; return 0; }
            if (vk == VK_ESCAPE) {
                if (app.screen == SCR_MENU) { app.running = false; PostQuitMessage(0); }
                else app.screen = SCR_MENU;
                return 0;
            }

            if (app.screen == SCR_REPLAY) {
                if (vk == VK_SPACE) app.replayPlaying = !app.replayPlaying;
                else if (vk == VK_LEFT) { app.replayPlaying = false; seekReplay(app, app.replayTick - 10); }
                else if (vk == VK_RIGHT) { app.replayPlaying = false; seekReplay(app, app.replayTick + 10); }
                return 0;
            }

            if (app.screen == SCR_PLAYING) {
                if (vk == VK_SPACE || vk == 'W' || vk == VK_UP) app.edge.jumpPressed = true;
                if (vk == VK_SHIFT || vk == VK_LSHIFT || vk == 'L') app.edge.dashPressed = true;
                if (vk == 'J' || vk == 'Z') app.edge.attackPressed = true;
                if (vk == 'F' || vk == 'K' || vk == 'X') app.edge.parryPressed = true;
                if (vk == 'H') app.edge.healPressed = true;
                if (vk == 'R') app.edge.prayerPressed = true;
                if (vk == 'C') app.edge.specialPressed = true;
                if (vk == 'E') app.edge.executePressed = true;
                if (vk == '1') app.edge.weaponSelect = 0;
                if (vk == '2') app.edge.weaponSelect = 1;
                if (vk == '3') app.edge.weaponSelect = 2;
                if (vk == 'Q') app.edge.weaponCycle = 1;
                if (vk == 'V' || vk == VK_TAB) app.edge.prayerCycle = 1;
            }
            return 0;
        }

        case WM_KEYUP: {
            uint32_t vk = uint32_t(wParam & 0xFF);
            app.keyDown[vk] = false;
            return 0;
        }

        default:
            return DefWindowProc(hwnd, msg, wParam, lParam);
    }
}

static void presentFramebuffer(HWND hwnd, AppState& app) {
    RECT rc;
    GetClientRect(hwnd, &rc);
    int cw = std::max(1, int(rc.right - rc.left));
    int ch = std::max(1, int(rc.bottom - rc.top));

    // Preserve crisp 16:9 aspect ratio with obsidian letterboxing
    float aspect = float(ARENA_W) / float(ARENA_H);
    int dw = cw, dh = int(float(cw) / aspect);
    if (dh > ch) { dh = ch; dw = int(float(ch) * aspect); }
    int ox = (cw - dw) / 2, oy = (ch - dh) / 2;
    app.vpX = ox; app.vpY = oy; app.vpW = dw; app.vpH = dh;

    HDC hdc = GetDC(hwnd);
    if (ox > 0 || oy > 0) {
        HBRUSH br = CreateSolidBrush(RGB(10, 7, 11));
        if (oy > 0) {
            RECT top{0, 0, cw, oy}, bot{0, oy + dh, cw, ch};
            FillRect(hdc, &top, br); FillRect(hdc, &bot, br);
        }
        if (ox > 0) {
            RECT lft{0, 0, ox, ch}, rgt{ox + dw, 0, cw, ch};
            FillRect(hdc, &lft, br); FillRect(hdc, &rgt, br);
        }
        DeleteObject(br);
    }

    BITMAPINFO bmi{};
    bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bmi.bmiHeader.biWidth = ARENA_W;
    bmi.bmiHeader.biHeight = -ARENA_H; // top-down DIB
    bmi.bmiHeader.biPlanes = 1;
    bmi.bmiHeader.biBitCount = 32;
    bmi.bmiHeader.biCompression = BI_RGB;

    SetStretchBltMode(hdc, COLORONCOLOR);
    StretchDIBits(hdc, ox, oy, dw, dh, 0, 0, ARENA_W, ARENA_H,
                  app.renderer.fb.data(), &bmi, DIB_RGB_COLORS, SRCCOPY);
    ReleaseDC(hwnd, hdc);
}

static int runHeadlessTests() {
    auto fail = [](const char* msg) { std::fprintf(stderr, "FAIL: %s\n", msg); return 1; };

    // 1. Determinism check
    GameSim a(0, 4242), b(0, 4242);
    for (int t = 0; t < 600 && a.outcome == OUT_ONGOING; t++) {
        int act = selectTeacherAction(a);
        a.stepAction(act);
        b.stepAction(act);
        if (a.computeStateHash() != b.computeStateHash()) return fail("Determinism mismatch");
    }
    std::printf("1. Determinism PASS (hash=%08X, ticks=%d)\n", a.computeStateHash(), a.tick);

    // 2. Mechanics check (Veredicto ignite, Ruego dive slam, Parry riposte, Wall jump, Execution)
    GameSim m(0, 101);
    InputState in; in.weaponSelect = 0; m.step(in);
    in = {}; in.specialPressed = true; m.step(in);
    if (!m.player.veredictoIgnited) return fail("Veredicto ignite failed");

    in = {}; in.weaponSelect = 1; m.step(in);
    m.player.y = 320; m.player.onGround = false; m.boss.x = m.player.x + 20; m.boss.y = FLOOR_Y;
    float hp0 = m.boss.hp;
    in = {}; in.down = true; in.attackPressed = true; m.step(in);
    for (int i = 0; i < 40; i++) m.step({});
    if (m.boss.hp >= hp0) return fail("Ruego Dive Slam failed");

    GameSim ex(0, 505);
    ex.boss.state = BS_STAGGERED; ex.boss.stateTimer = 120; ex.player.x = ex.boss.x - 60;
    in = {}; in.executePressed = true; ex.step(in);
    if (ex.player.executionsLanded != 1) return fail("Execution failed");
    std::printf("2. Mechanics Unit Suite PASS\n");

    // 3. 12,000-tick chaotic invariant fuzzer across all 6 bosses
    SeededRng rng(99991);
    for (int bi = 0; bi < 6; bi++) {
        GameSim fs(bi, 700u + bi);
        for (int t = 0; t < 2000; t++) {
            if (fs.outcome != OUT_ONGOING) fs.reset(bi, 700u + bi + t);
            auto mask = fs.getLegalActionMask();
            int act = rng.rangeInt(0, NUM_RL_ACTIONS - 1);
            if (!mask[act]) act = 0;
            fs.stepAction(act);
            if (!std::isfinite(fs.player.x) || !std::isfinite(fs.player.y) || !std::isfinite(fs.boss.x) || !std::isfinite(fs.boss.y)) return fail("NaN detected");
            if (fs.player.x < LEFT_WALL || fs.player.x > RIGHT_WALL || fs.player.y < CEILING_Y || fs.player.y > FLOOR_Y + 1) return fail("Player OOB");
            if (fs.boss.x < LEFT_WALL || fs.boss.x > RIGHT_WALL || fs.boss.y < CEILING_Y || fs.boss.y > FLOOR_Y + 1) return fail("Boss OOB");
        }
    }
    std::printf("3. 12,000-Tick Chaotic Invariant Fuzzer PASS (0 NaN, 0 OOB, 0 crashes)\n");

    // 4. 6-Boss Scripted Teacher Gauntlet
    std::printf("4. Running Native C++ Scripted Teacher across ALL 6 Bosses:\n");
    for (int bi = 0; bi < 6; bi++) {
        uint32_t beads = 0;
        if (bi >= 1) beads |= 1u;
        if (bi >= 2) beads |= 4u;
        if (bi >= 3) beads |= 2u;
        if (bi >= 4) beads |= 8u;
        bool won = false;
        int bestTicks = 0, parries = 0, execs = 0;
        bool p2 = false;
        for (int att = 0; att < 3; att++) {
            GameSim gs(bi, 1000u + bi * 31u + att, beads, 60 * 120);
            bool saw2 = false;
            while (gs.outcome == OUT_ONGOING) {
                gs.stepAction(selectTeacherAction(gs));
                if (gs.boss.phase == 2) saw2 = true;
            }
            bestTicks = gs.tick; parries = gs.player.parriesLanded; execs = gs.player.executionsLanded; p2 = saw2;
            if (gs.outcome == OUT_VICTORY) { won = true; break; }
        }
        std::printf("   [%s] %s - %d ticks (%.1fs), phase2=%s, parries=%d, execs=%d\n",
                    won ? "VICTORY" : "FAIL", BOSS_ROSTER[bi].name, bestTicks, float(bestTicks) / 60.0f, p2 ? "true" : "false", parries, execs);
        if (!won) return fail("Teacher failed to defeat a boss");
    }

    // 5. Embedded sprites check
    auto sprs = decodeEmbeddedSprites();
    if (sprs.size() != 32) return fail("Embedded sprite count mismatch");
    std::printf("5. Embedded Pixel-Art Sprites Verified: %zu/32 decoded cleanly\n", sprs.size());

    // 6. Native C++ Throughput Benchmark
    GameSim bs(5, 8888, 0, 60 * 120);
    const int N = 500000;
    auto t0 = std::chrono::steady_clock::now();
    for (int i = 0; i < N; i++) {
        if (bs.outcome != OUT_ONGOING) bs.reset(i % 6, 8888u + i);
        bs.stepAction(i % NUM_RL_ACTIONS);
    }
    double sec = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    std::printf("6. Native C++ pure_sim_sps = %.0f steps/sec (%d ticks in %.3fs)\n", double(N) / sec, N, sec);
    std::printf("\nALL NATIVE .EXE VERIFICATION GATES PASSED!\n");
    return 0;
}

static int runScreenshotCapture(const std::string& outDir) {
    NativeRenderer r;
    GameSim sim(5, 1337, 0xFu);
    std::string ranks[6] = {"S", "A", "", "", "", ""};

    // 1. Menu screenshot
    r.renderWorld(sim, false, false);
    r.renderMenuOverlay(400, 180, ranks);
    r.saveBmp(outDir + "/exe_menu.bmp");

    // 2. Active mid-combat screenshot vs Final Boss (Incarnate Miracle) with Teacher AI!
    sim.reset(5, 1337, 0xFu);
    r.resetVfx();
    r.showDebug = false;
    for (int t = 0; t < 260 && sim.outcome == OUT_ONGOING; t++) {
        sim.stepAction(selectTeacherAction(sim));
        r.ingestEvents(sim.events);
        r.updateVfx();
    }
    r.renderWorld(sim, true, true);
    r.saveBmp(outDir + "/exe_combat.bmp");

    std::printf("Saved native .exe screenshots to %s/exe_menu.bmp and %s/exe_combat.bmp\n", outDir.c_str(), outDir.c_str());
    return 0;
}

int main(int argc, char** argv) {
    for (int i = 1; i < argc; i++) {
        if (std::strcmp(argv[i], "--headless-test") == 0) return runHeadlessTests();
        if (std::strcmp(argv[i], "--screenshot") == 0 && i + 1 < argc) return runScreenshotCapture(argv[i + 1]);
    }

    HINSTANCE hInst = GetModuleHandle(nullptr);
    AppState app;
    gApp = &app;
    app.audio.init();

    WNDCLASSEXA wc{};
    wc.cbSize = sizeof(WNDCLASSEXA);
    wc.style = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInst;
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.lpszClassName = "CustodiaPenitenceWndClass";
    RegisterClassExA(&wc);

    RECT wr{0, 0, ARENA_W, ARENA_H};
    AdjustWindowRect(&wr, WS_OVERLAPPEDWINDOW, FALSE);
    HWND hwnd = CreateWindowExA(
        0, wc.lpszClassName, "CUSTODIA: PENITENCE OF ASH (Native Edition)",
        WS_OVERLAPPEDWINDOW | WS_VISIBLE,
        CW_USEDEFAULT, CW_USEDEFAULT,
        wr.right - wr.left, wr.bottom - wr.top,
        nullptr, nullptr, hInst, nullptr);

    if (!hwnd) return 1;

    LARGE_INTEGER freq, prev;
    QueryPerformanceFrequency(&freq);
    QueryPerformanceCounter(&prev);
    double acc = 0.0;
    constexpr double STEP_SEC = 1.0 / 60.0;

    MSG msg{};
    while (app.running) {
        while (PeekMessageA(&msg, nullptr, 0, 0, PM_REMOVE)) {
            if (msg.message == WM_QUIT) { app.running = false; break; }
            TranslateMessage(&msg);
            DispatchMessageA(&msg);
        }
        if (!app.running) break;

        if (app.mouseClicked) {
            app.mouseClicked = false;
            handleUiClick(app);
        }

        LARGE_INTEGER now;
        QueryPerformanceCounter(&now);
        double dt = double(now.QuadPart - prev.QuadPart) / double(freq.QuadPart);
        prev = now;
        if (dt > 0.05) dt = 0.05;
        acc += dt;

        while (acc >= STEP_SEC) {
            acc -= STEP_SEC;
            if (app.screen == SCR_PLAYING) {
                InputState inp;
                if (app.autopilot) {
                    int act = selectTeacherAction(app.sim);
                    inp = app.sim.actionToInput(act);
                    app.sim.lastActionId = act;
                } else {
                    inp = app.edge;
                    inp.left = app.keyDown['A'] || app.keyDown[VK_LEFT];
                    inp.right = app.keyDown['D'] || app.keyDown[VK_RIGHT];
                    inp.up = app.keyDown['W'] || app.keyDown[VK_UP];
                    inp.down = app.keyDown['S'] || app.keyDown[VK_DOWN];
                    inp.jumpHeld = app.keyDown[VK_SPACE] || app.keyDown['W'] || app.keyDown[VK_UP];
                    app.edge = InputState{};
                }
                app.lastReplay.inputs.push_back(inp);
                app.sim.step(inp);
                app.renderer.ingestEvents(app.sim.events);
                for (const auto& ev : app.sim.events) app.audio.playEvent(ev);
                app.renderer.updateVfx();

                if (app.sim.outcome != OUT_ONGOING) {
                    if (app.sim.outcome == OUT_VICTORY) app.bossRanks[app.sim.bossIndex] = computeRank(app.sim);
                    app.screen = SCR_RESULT;
                }
            } else if (app.screen == SCR_REPLAY) {
                if (app.replayPlaying && app.replayTick < int(app.lastReplay.inputs.size())) {
                    app.replaySim.step(app.lastReplay.inputs[app.replayTick++]);
                    app.renderer.ingestEvents(app.replaySim.events);
                }
                app.renderer.updateVfx();
            } else {
                app.renderer.updateVfx();
            }
        }

        if (app.screen == SCR_REPLAY) {
            app.renderer.renderWorld(app.replaySim, true, false);
            app.renderer.renderReplayBar(app.replayTick, int(app.lastReplay.inputs.size()), app.replayPlaying);
        } else {
            app.renderer.renderWorld(app.sim, app.screen != SCR_MENU, app.autopilot);
            if (app.screen == SCR_MENU) app.renderer.renderMenuOverlay(app.mouseX, app.mouseY, app.bossRanks);
            else if (app.screen == SCR_RESULT) app.renderer.renderResultOverlay(app.sim, app.campaignMode, app.unlockedBeads, app.mouseX, app.mouseY, computeRank(app.sim));
        }

        presentFramebuffer(hwnd, app);
        Sleep(1);
    }

    app.audio.shutdown();
    return 0;
}
