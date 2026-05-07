import { getCameraErrorMessage, logError } from "../core/utils.js";

class CameraService {
  constructor() {
    this.stream = null;
    this.video = null;
    this.canvas = null;
    this.fpsLimit = 30;

    this.initializeElements();
    this.init();
  }

  initializeElements() {
    this.video = document.getElementById("videoElement");
    this.canvas = document.getElementById("canvasElement");
  }

  async init() {
    await this.loadCameras();
  }

  async loadCameras() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch (error) {
      logError("Gagal memuat kamera", error);
      throw new Error(`Akses kamera gagal: ${error.message}`);
    }
  }

  async startCamera(facingMode = "environment") {
    this.stopCamera();
    try {
      const constraints = {
        video: {
          facingMode: facingMode,
        },
      };
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.video.srcObject = this.stream;

      return new Promise((resolve) => {
        this.video.onloadedmetadata = () => {
          resolve();
        };
      });
    } catch (error) {
      logError("Gagal memulai kamera", error);
      const errorMessage = getCameraErrorMessage(error);
      throw new Error(errorMessage);
    }
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
  }

  setFPS(fps) {
    this.fpsLimit = fps;
  }

  isActive() {
    return this.stream !== null && this.stream.active;
  }

  isReady() {
    return this.isActive() && this.video.readyState >= 2;
  }
}

export default CameraService;
