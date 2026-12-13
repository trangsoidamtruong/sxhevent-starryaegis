// Background music controller (SFX disabled per user preference)

class SoundEngine {
  private muted = false;
  private bgm: HTMLAudioElement | null = null;
  private bgmSrc = '';
  private bgmUnlockAttached = false;

  public initBgm(src: string, volume = 0.55) {
    if (typeof window === 'undefined' || !src) return;
    if (!this.bgm || this.bgmSrc !== src) {
      if (this.bgm) {
        this.bgm.pause();
      }
      const audio = new Audio(src);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = volume;
      audio.muted = this.muted;
      this.bgm = audio;
      this.bgmSrc = src;
    }

    this.tryPlayBgm();
  }

  private tryPlayBgm() {
    if (!this.bgm || this.muted) return;
    if (!this.bgm.paused) return;

    const playPromise = this.bgm.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        this.attachBgmUnlock();
      });
    }
  }

  private attachBgmUnlock() {
    if (this.bgmUnlockAttached || typeof window === 'undefined') return;
    this.bgmUnlockAttached = true;

    const unlock = () => {
      if (this.bgm && !this.muted && this.bgm.paused) {
        this.bgm
          .play()
          .then(() => {
            detach();
          })
          .catch(() => {});
      } else {
        detach();
      }
    };

    const detach = () => {
      this.bgmUnlockAttached = false;
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('click', unlock, true);
    };

    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    window.addEventListener('click', unlock, { capture: true, passive: true });
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.bgm) {
      this.bgm.muted = muted;
      if (!muted) {
        this.tryPlayBgm();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playStep(_stepIndex: number) {}
  public playBacktrack() {}
  public playWisp() {}
  public playLotus() {}
  public playPortal() {}
  public playSwitch() {}
  public playBlocked() {}
  public playVictory() {}
}

export const soundEngine = new SoundEngine();
