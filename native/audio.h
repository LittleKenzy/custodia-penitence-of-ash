#pragma once
/**
 * Native Windows WinMM (waveOut) real-time 44.1kHz stereo procedural dark-baroque audio engine.
 * Synthesizes gothic cathedral organ drone + crisp weapon swings, metallic parry clangs,
 * cathedral bell tolls, boss roars, lightning, and prayers with zero external sound files.
 */

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#include <mmsystem.h>

#include <atomic>
#include <cmath>
#include <cstdint>
#include <mutex>
#include <thread>
#include <vector>

#include "sim.h"

namespace custodia {

struct SynthVoice {
    int type = 0; // 0=sine, 1=saw, 2=tri, 3=noise
    float phase = 0.0f;
    float freq = 220.0f;
    float endFreq = 220.0f;
    float gain = 0.2f;
    float age = 0.0f;
    float dur = 0.15f;
};

class NativeAudio {
public:
    static constexpr int SAMPLE_RATE = 44100;
    static constexpr int BUF_FRAMES = 1024;
    static constexpr int NUM_BUFS = 3;

    bool init() {
        WAVEFORMATEX wf{};
        wf.wFormatTag = WAVE_FORMAT_PCM;
        wf.nChannels = 2;
        wf.nSamplesPerSec = SAMPLE_RATE;
        wf.wBitsPerSample = 16;
        wf.nBlockAlign = 4;
        wf.nAvgBytesPerSec = SAMPLE_RATE * 4;

        if (waveOutOpen(&hOut_, WAVE_MAPPER, &wf, 0, 0, CALLBACK_NULL) != MMSYSERR_NOERROR) {
            hOut_ = nullptr;
            return false;
        }

        for (int i = 0; i < NUM_BUFS; i++) {
            bufs_[i].assign(BUF_FRAMES * 2, 0);
            hdrs_[i] = WAVEHDR{};
            hdrs_[i].lpData = reinterpret_cast<LPSTR>(bufs_[i].data());
            hdrs_[i].dwBufferLength = DWORD(bufs_[i].size() * sizeof(int16_t));
            waveOutPrepareHeader(hOut_, &hdrs_[i], sizeof(WAVEHDR));
            hdrs_[i].dwFlags |= WHDR_DONE;
        }

        running_ = true;
        worker_ = std::thread([this]() { mixLoop(); });
        return true;
    }

    void shutdown() {
        running_ = false;
        if (worker_.joinable()) worker_.join();
        if (hOut_) {
            waveOutReset(hOut_);
            for (int i = 0; i < NUM_BUFS; i++) waveOutUnprepareHeader(hOut_, &hdrs_[i], sizeof(WAVEHDR));
            waveOutClose(hOut_);
            hOut_ = nullptr;
        }
    }

    ~NativeAudio() { shutdown(); }

    void setMuted(bool m) { muted_.store(m); }
    bool isMuted() const { return muted_.load(); }

    void playEvent(const SimEvent& ev) {
        if (!hOut_ || muted_.load()) return;
        std::lock_guard<std::mutex> lk(mtx_);
        auto add = [&](int type, float f0, float f1, float dur, float gain) {
            if (voices_.size() < 48) voices_.push_back(SynthVoice{type, 0.0f, f0, f1, gain, 0.0f, dur});
        };
        switch (ev.type) {
            case EV_SWING:
                if (ev.weaponIdx == 0) { add(1, 138, 52, 0.22f, 0.28f); add(3, 800, 300, 0.14f, 0.14f); }
                else if (ev.weaponIdx == 2) { add(2, 860, 340, 0.09f, 0.20f); add(3, 2400, 1200, 0.06f, 0.12f); }
                else { add(1, 290, 110, 0.13f, 0.22f); add(3, 1400, 600, 0.09f, 0.12f); }
                break;
            case EV_BOSS_HIT:
                add(1, 165, 58, 0.11f, 0.26f);
                add(3, 1200, 400, 0.07f, 0.16f);
                break;
            case EV_PARRY:
                add(2, 1320, 1180, 0.38f, 0.34f);
                add(0, 1980, 1940, 0.44f, 0.24f);
                add(1, 165, 55, 0.24f, 0.30f);
                break;
            case EV_TELEGRAPH:
                if (ev.flag) add(0, 1046, 1568, 0.15f, 0.18f);
                break;
            case EV_STAGGER:
            case EV_EXECUTION:
                add(0, 293.66f, 291.0f, 0.80f, 0.34f);
                add(2, 587.33f, 584.0f, 0.62f, 0.22f);
                add(1, 146.83f, 73.42f, 0.32f, 0.25f);
                break;
            case EV_PHASE2:
                add(1, 110.0f, 48.0f, 0.70f, 0.36f);
                add(3, 600.0f, 180.0f, 0.42f, 0.22f);
                break;
            case EV_PLAYER_HIT:
                add(1, 185, 48, 0.18f, 0.32f);
                add(3, 900, 300, 0.13f, 0.22f);
                break;
            case EV_DASH:
                add(3, 1800, 600, 0.11f, 0.14f);
                break;
            case EV_HEAL:
                add(0, 440, 660, 0.28f, 0.22f);
                add(2, 554, 880, 0.30f, 0.16f);
                break;
            case EV_PRAYER:
                add(2, 293.66f, 587.33f, 0.55f, 0.25f);
                add(0, 440.0f, 880.0f, 0.55f, 0.20f);
                break;
            case EV_LIGHTNING:
                add(3, 2800, 900, 0.12f, 0.20f);
                add(1, 720, 180, 0.10f, 0.16f);
                break;
            case EV_DIVE_SLAM:
            case EV_SHOCKWAVE:
            case EV_WALL_CRASH:
                add(1, 118, 36, 0.28f, 0.34f);
                add(3, 500, 120, 0.18f, 0.20f);
                break;
            case EV_VICTORY:
                add(2, 293.66f, 293.66f, 0.90f, 0.22f);
                add(0, 440.0f, 440.0f, 0.90f, 0.18f);
                add(0, 587.33f, 587.33f, 1.10f, 0.20f);
                break;
            default: break;
        }
    }

private:
    void mixLoop() {
        float droneP[3] = {0, 0, 0};
        const float droneF[3] = {73.42f, 110.0f, 155.56f}; // Spanish Phrygian cathedral chord
        uint32_t noiseRng = 0x12345678u;

        while (running_) {
            bool queuedAny = false;
            for (int b = 0; b < NUM_BUFS; b++) {
                if (!(hdrs_[b].dwFlags & WHDR_DONE)) continue;
                queuedAny = true;
                auto& dst = bufs_[b];

                std::vector<SynthVoice> local;
                {
                    std::lock_guard<std::mutex> lk(mtx_);
                    local = voices_;
                    // Advance voice ages by one buffer and prune expired
                    const float dtBuf = float(BUF_FRAMES) / float(SAMPLE_RATE);
                    for (int i = int(voices_.size()) - 1; i >= 0; i--) {
                        voices_[i].age += dtBuf;
                        if (voices_[i].age >= voices_[i].dur) voices_.erase(voices_.begin() + i);
                    }
                }

                const bool m = muted_.load();
                for (int i = 0; i < BUF_FRAMES; i++) {
                    float s = 0.0f;
                    if (!m) {
                        // Subtle dark pipe organ pad
                        for (int k = 0; k < 3; k++) {
                            droneP[k] += droneF[k] / float(SAMPLE_RATE);
                            if (droneP[k] >= 1.0f) droneP[k] -= 1.0f;
                            float w = (k == 0) ? (droneP[k] * 2.0f - 1.0f) : std::sin(droneP[k] * 6.2831853f);
                            s += w * 0.025f;
                        }
                        for (auto& v : local) {
                            float age = v.age + float(i) / float(SAMPLE_RATE);
                            if (age >= v.dur) continue;
                            float t = age / v.dur;
                            float env = (1.0f - t) * (1.0f - t);
                            float freq = v.freq + (v.endFreq - v.freq) * t;
                            v.phase += freq / float(SAMPLE_RATE);
                            if (v.phase >= 1.0f) v.phase -= std::floor(v.phase);

                            float smp = 0.0f;
                            if (v.type == 0) smp = std::sin(v.phase * 6.2831853f);
                            else if (v.type == 1) smp = v.phase * 2.0f - 1.0f;
                            else if (v.type == 2) smp = 1.0f - 4.0f * std::fabs(v.phase - 0.5f);
                            else {
                                noiseRng = noiseRng * 1664525u + 1013904223u;
                                smp = float(int32_t(noiseRng)) / 2147483648.0f;
                            }
                            s += smp * v.gain * env;
                        }
                    }
                    s = std::clamp(s, -0.92f, 0.92f);
                    int16_t pcm = int16_t(s * 28000.0f);
                    dst[i * 2] = pcm;
                    dst[i * 2 + 1] = pcm;
                }

                hdrs_[b].dwFlags &= ~WHDR_DONE;
                waveOutWrite(hOut_, &hdrs_[b], sizeof(WAVEHDR));
            }
            if (!queuedAny) Sleep(4);
        }
    }

    HWAVEOUT hOut_ = nullptr;
    std::vector<int16_t> bufs_[NUM_BUFS];
    WAVEHDR hdrs_[NUM_BUFS]{};
    std::vector<SynthVoice> voices_;
    std::mutex mtx_;
    std::thread worker_;
    std::atomic<bool> running_{false};
    std::atomic<bool> muted_{false};
};

} // namespace custodia
