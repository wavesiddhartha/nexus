/**
 * AudioRecorder
 * Records voice messages using expo-av.
 * Files stored locally, transferred P2P via WebRTC DataChannel.
 */
import { Audio, AVPlaybackStatus } from 'expo-av';
import * as FileSystem from 'expo-file-system';

export interface RecordingResult {
  uri: string;
  duration: number;    // ms
  size: number;        // bytes
  waveform: number[];  // normalized amplitudes 0-1 (20 samples)
}

class AudioRecorderService {
  private recording: Audio.Recording | null = null;
  private sound: Audio.Sound | null = null;
  private isRecording = false;

  async requestPermission(): Promise<boolean> {
    const { granted } = await Audio.requestPermissionsAsync();
    return granted;
  }

  async startRecording(): Promise<boolean> {
    if (this.isRecording) return false;
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      this.recording = recording;
      this.isRecording = true;
      return true;
    } catch (e) {
      console.error('[Audio] Start recording error:', e);
      return false;
    }
  }

  async stopRecording(): Promise<RecordingResult | null> {
    if (!this.recording || !this.isRecording) return null;
    try {
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      const status = await this.recording.getStatusAsync();
      this.recording = null;
      this.isRecording = false;

      if (!uri) return null;

      const info = await FileSystem.getInfoAsync(uri, { size: true });
      const size = (info as any).size ?? 0;
      const duration = (status as any).durationMillis ?? 0;

      // Generate mock waveform (in production: use actual amplitude data)
      const waveform = Array.from({ length: 20 }, () => 0.2 + Math.random() * 0.8);

      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });

      return { uri, duration, size, waveform };
    } catch (e) {
      console.error('[Audio] Stop recording error:', e);
      return null;
    }
  }

  async cancelRecording(): Promise<void> {
    if (!this.recording) return;
    try {
      await this.recording.stopAndUnloadAsync();
      const uri = this.recording.getURI();
      if (uri) await FileSystem.deleteAsync(uri, { idempotent: true });
    } catch {}
    this.recording = null;
    this.isRecording = false;
  }

  async playAudio(
    uri: string,
    onProgress: (positionMs: number, durationMs: number) => void,
    onFinish: () => void
  ): Promise<void> {
    await this.stopPlayback();
    const { sound } = await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: true },
      (status: AVPlaybackStatus) => {
        if (!status.isLoaded) return;
        onProgress(status.positionMillis, status.durationMillis ?? 0);
        if (status.didJustFinish) {
          onFinish();
          this.sound = null;
        }
      }
    );
    this.sound = sound;
  }

  async stopPlayback(): Promise<void> {
    if (this.sound) {
      await this.sound.stopAsync();
      await this.sound.unloadAsync();
      this.sound = null;
    }
  }

  async pausePlayback(): Promise<void> {
    await this.sound?.pauseAsync();
  }

  async resumePlayback(): Promise<void> {
    await this.sound?.playAsync();
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  formatDuration(ms: number): string {
    const totalSecs = Math.floor(ms / 1000);
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}

export default new AudioRecorderService();
