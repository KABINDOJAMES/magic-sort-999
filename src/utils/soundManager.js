// src/utils/soundManager.js
import { createAudioPlayer } from 'expo-audio';

const SOURCES = {
  waterPour: require('../../assets/sounds/water_pour.wav'),
  ballDrop: require('../../assets/sounds/ball_drop.wav'),
  lift: require('../../assets/sounds/tube_lift.wav'),
  complete: require('../../assets/sounds/tube_complete.wav'),
  win: require('../../assets/sounds/level_win.wav'),
};

class SoundManager {
  enabled = true;
  players = {};
  ballPool = [];
  ballIdx = 0;

  init() {
    if (this.players.waterPour) return;
    try {
      this.players.waterPour = createAudioPlayer(SOURCES.waterPour);
      this.players.lift = createAudioPlayer(SOURCES.lift);
      this.players.complete = createAudioPlayer(SOURCES.complete);
      this.players.win = createAudioPlayer(SOURCES.win);
      // Small pool so rapid sequential ball drops overlap cleanly
      this.ballPool = [0, 1, 2].map(() => createAudioPlayer(SOURCES.ballDrop));
    } catch {
      // Fail gracefully on unsupported environments
    }
  }

  setEnabled(value) {
    this.enabled = value;
    if (!value) this.stopWaterPour();
  }

  playLift() {
    this._replay(this.players.lift, 0.45);
  }

  playWaterPour(durationMs = 450) {
    const p = this.players.waterPour;
    if (!this.enabled || !p) return;
    try {
      p.volume = 0.72;
      p.seekTo(0);
      p.play();
      clearTimeout(this._pourTimer);
      this._pourTimer = setTimeout(() => this.stopWaterPour(), durationMs + 60);
    } catch {}
  }

  stopWaterPour() {
    clearTimeout(this._pourTimer);
    try {
      this.players.waterPour?.pause();
    } catch {}
  }

  playBallDrop(stepIndex = 0) {
    if (!this.enabled || !this.ballPool.length) return;
    const p = this.ballPool[this.ballIdx % this.ballPool.length];
    this.ballIdx += 1;
    // Slight rising loudness/emphasis per stacked ball
    const vol = Math.min(0.85, 0.55 + stepIndex * 0.08);
    this._replay(p, vol);
  }

  playComplete() {
    this._replay(this.players.complete, 0.7);
  }

  playWin() {
    this._replay(this.players.win, 0.8);
  }

  _replay(player, volume = 0.7) {
    if (!this.enabled || !player) return;
    try {
      player.volume = volume;
      player.seekTo(0);
      player.play();
    } catch {}
  }

  dispose() {
    clearTimeout(this._pourTimer);
    Object.values(this.players).forEach((p) => p?.remove?.());
    this.ballPool.forEach((p) => p?.remove?.());
    this.players = {};
    this.ballPool = [];
  }
}

export const soundManager = new SoundManager();