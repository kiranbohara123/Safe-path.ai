/**
 * SafePath AI — Media Safety Service
 * 
 * Manages consent-based camera/microphone recording using MediaRecorder,
 * splitting into small chunks and uploading them to the backend.
 */

import { DEVIATION_CONFIG } from './routeDeviationConfig';

export interface MediaServiceStatus {
  isRecording: boolean;
  hasVideoPermission: boolean;
  hasAudioPermission: boolean;
  videoUnavailable: boolean;
  audioUnavailable: boolean;
  chunksSent: number;
  lastError: string | null;
}

export class MediaSafetyService {
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private sessionId: string | null = null;
  private authToken: string | null = null;
  private sequenceNumber = 0;
  private status: MediaServiceStatus = {
    isRecording: false,
    hasVideoPermission: false,
    hasAudioPermission: false,
    videoUnavailable: false,
    audioUnavailable: false,
    chunksSent: 0,
    lastError: null,
  };
  private onStatusChange: ((status: MediaServiceStatus) => void) | null = null;
  private currentLocation: { latitude: number; longitude: number } | null = null;

  constructor(onStatusChange?: (status: MediaServiceStatus) => void) {
    if (onStatusChange) {
      this.onStatusChange = onStatusChange;
    }
  }

  private updateStatus(partial: Partial<MediaServiceStatus>) {
    this.status = { ...this.status, ...partial };
    this.onStatusChange?.(this.status);
  }

  getStatus(): MediaServiceStatus {
    return { ...this.status };
  }

  setLocation(lat: number, lng: number) {
    this.currentLocation = { latitude: lat, longitude: lng };
  }

  /**
   * Start recording with explicit user consent.
   * Does NOT start silently — requires browser permission prompt.
   */
  async startRecording(
    sessionId: string,
    authToken: string,
    options: { video: boolean; audio: boolean }
  ): Promise<boolean> {
    this.sessionId = sessionId;
    this.authToken = authToken;
    this.sequenceNumber = 0;

    try {
      const constraints: MediaStreamConstraints = {};

      if (options.video) {
        constraints.video = { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } };
      }
      if (options.audio) {
        constraints.audio = true;
      }

      if (!constraints.video && !constraints.audio) {
        this.updateStatus({ lastError: 'No media type requested' });
        return false;
      }

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);

      this.updateStatus({
        hasVideoPermission: options.video && this.stream.getVideoTracks().length > 0,
        hasAudioPermission: options.audio && this.stream.getAudioTracks().length > 0,
        videoUnavailable: options.video && this.stream.getVideoTracks().length === 0,
        audioUnavailable: options.audio && this.stream.getAudioTracks().length === 0,
      });

      // Determine MIME type
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : 'video/mp4';

      this.mediaRecorder = new MediaRecorder(this.stream, { mimeType });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.uploadChunk(event.data);
        }
      };

      this.mediaRecorder.onerror = () => {
        this.updateStatus({ lastError: 'MediaRecorder error', isRecording: false });
      };

      this.mediaRecorder.start(DEVIATION_CONFIG.MEDIA_CHUNK_DURATION_MS);
      this.updateStatus({ isRecording: true, lastError: null });

      return true;
    } catch (error: any) {
      const message = error?.name === 'NotAllowedError'
        ? 'Camera/microphone permission denied'
        : error?.name === 'NotFoundError'
          ? 'Camera/microphone not found'
          : `Media access failed: ${error?.message || 'Unknown error'}`;

      this.updateStatus({
        isRecording: false,
        lastError: message,
        videoUnavailable: options.video,
        audioUnavailable: options.audio,
      });

      return false;
    }
  }

  /**
   * Upload a single chunk to the backend via REST API.
   */
  private async uploadChunk(blob: Blob, retryCount = 0): Promise<void> {
    if (!this.sessionId || !this.authToken) return;

    const formData = new FormData();
    formData.append('media', blob, `chunk-${this.sequenceNumber}.webm`);
    formData.append('sequenceNumber', String(this.sequenceNumber));
    formData.append('mediaType', blob.type.startsWith('audio') ? 'audio' : 'video');

    if (this.currentLocation) {
      formData.append('latitude', String(this.currentLocation.latitude));
      formData.append('longitude', String(this.currentLocation.longitude));
    }

    const currentSeq = this.sequenceNumber;
    this.sequenceNumber++;

    try {
      const apiBase = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5000';
      const response = await fetch(
        `${apiBase}/api/v1/safety/session/${this.sessionId}/media-chunk`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.authToken}`,
          },
          body: formData,
        }
      );

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.status}`);
      }

      this.updateStatus({ chunksSent: this.status.chunksSent + 1, lastError: null });
    } catch (error: any) {
      if (retryCount < DEVIATION_CONFIG.MEDIA_UPLOAD_MAX_RETRIES) {
        // Retry with exponential backoff
        setTimeout(() => {
          this.uploadChunk(blob, retryCount + 1);
        }, 1000 * Math.pow(2, retryCount));
      } else {
        this.updateStatus({
          lastError: `Media upload failed after ${DEVIATION_CONFIG.MEDIA_UPLOAD_MAX_RETRIES} retries (chunk ${currentSeq})`,
        });
      }
    }
  }

  /**
   * Stop recording and clean up all resources.
   */
  stopRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {}
    }
    this.mediaRecorder = null;

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    this.updateStatus({
      isRecording: false,
      hasVideoPermission: false,
      hasAudioPermission: false,
    });
  }

  /**
   * Fully destroy the service and release resources.
   */
  destroy(): void {
    this.stopRecording();
    this.onStatusChange = null;
    this.sessionId = null;
    this.authToken = null;
  }
}
