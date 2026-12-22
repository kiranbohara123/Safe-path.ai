export class AudioThreatDetector {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private microphone: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;
  private isListening = false;
  private animationFrameId: number | null = null;
  
  private threatThreshold = 180; // Out of 255 (simulated loud noise threshold)
  private consecutiveThreatFrames = 0;
  private requiredConsecutiveFrames = 15; // Roughly 0.25 seconds at 60fps

  public async startListening(onThreatDetected: (threatLevel: number) => void, onWarning: () => void): Promise<boolean> {
    if (this.isListening) return true;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;

      this.microphone = this.audioContext.createMediaStreamSource(this.stream);
      this.microphone.connect(this.analyser);
      
      this.isListening = true;
      this.processAudio(onThreatDetected, onWarning);
      return true;
    } catch (err) {
      console.error('Audio Threat Detector: Microphone access denied or unavailable', err);
      return false;
    }
  }

  public stopListening() {
    this.isListening = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.microphone) {
      this.microphone.disconnect();
      this.microphone = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    this.consecutiveThreatFrames = 0;
  }

  private processAudio = (onThreatDetected: (threatLevel: number) => void, onWarning: () => void) => {
    if (!this.isListening || !this.analyser) return;

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(dataArray);

    // Calculate average volume
    let sum = 0;
    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i];
    }
    const averageVolume = sum / bufferLength;

    // Detect high volume spike (simulate scream/crash)
    if (averageVolume > this.threatThreshold) {
      this.consecutiveThreatFrames++;
      
      if (this.consecutiveThreatFrames === Math.floor(this.requiredConsecutiveFrames / 2)) {
        // Halfway to triggering, fire a warning
        onWarning();
      }

      if (this.consecutiveThreatFrames >= this.requiredConsecutiveFrames) {
        onThreatDetected(averageVolume);
        this.consecutiveThreatFrames = 0; // Reset after triggering to avoid spam
      }
    } else {
      // Decay consecutive frames if volume drops
      if (this.consecutiveThreatFrames > 0) {
        this.consecutiveThreatFrames--;
      }
    }

    this.animationFrameId = requestAnimationFrame(() => this.processAudio(onThreatDetected, onWarning));
  };
}
