import UIHandler from '../ui/ui.handler.js';
import CameraService from '../services/camera.service.js';
import DetectionService from '../services/detection.service.js';
import FunFactService from '../services/facts.service.js';
import { APP_CONFIG } from './config.js';
import { logError, createDelay } from './utils.js';

class RootFactsApp {
	constructor() {
		this.detector = new DetectionService();
		this.camera = new CameraService();
		this.funFactGenerator = new FunFactService();
		this.ui = new UIHandler();
		this.isRunning = false;
		this.currentLoopId = null;
		this.config = APP_CONFIG;
		this.currentFunFact = '';
		this.selectedTone = 'normal';
		this.lastDetectedClass = null;
		this.consecutiveDetections = 0;

		this.ui.disableButton();
		this.bindEvents();
		this.init();
		this.registerServiceWorker();
	}

	bindEvents() {
		this.ui.bindEvents({
			onToggleCamera: () => this.toggleCamera(),
			onCameraChange: () => {
				if (this.camera.isActive()) {
					const camSelect = document.getElementById('camera-select').value;
					this.camera.startCamera(camSelect);
				}
			},
			onFPSChange: (fps) => this.camera.setFPS(fps),
			onToneChange: (tone) => { this.selectedTone = tone; },
			onCopy: () => this.copyFunFact()
		});
	}
	
	async init() {
		try {
			this.ui.switchToState('loading');
			this.ui.updateHeaderStatus('Memuat model...', true);
			
			await Promise.all([
				this.detector.loadModel(),
				this.funFactGenerator.loadModel()
			]);

			this.ui.updateHeaderStatus('Siap', false);
			this.ui.switchToState('idle');
			this.ui.enableButton();

		} catch (error) {
			logError('Gagal menginisialisasi aplikasi', error);
			this.ui.updateHeaderStatus('Error', false);
			this.ui.showError(`Gagal menginisialisasi: ${error.message}`);
			this.ui.disableButton();
		}
	}

	registerServiceWorker() {
		if ('serviceWorker' in navigator) {
			window.addEventListener('load', () => {
				navigator.serviceWorker.register('/sw.js')
					.then(reg => console.log('Service Worker terdaftar!', reg))
					.catch(err => console.log('Service Worker gagal:', err));
			});
		}
	}

	async copyFunFact() {
		const text = this.ui.getFunFactText();
		if (text) {
			try {
				await navigator.clipboard.writeText(text);
				this.ui.setCopyButtonCopied();
				setTimeout(() => this.ui.resetCopyButton(), 2000);
			} catch (err) {
				logError('Gagal menyalin teks', err);
			}
		}
	}

	toggleCamera() {
		if (this.isRunning) {
			this.stopDetection();
		} else {
			this.startDetection();
		}
	}

	async startCamera() {
		const camSelect = document.getElementById('camera-select').value;
		await this.camera.startCamera(camSelect);
	}

	stopCamera() {
		this.camera.stopCamera();
	}

	async startDetection() {
		try {
			this.lastDetectedClass = null;
			this.consecutiveDetections = 0;
			
			await this.startCamera();
			this.isRunning = true;
			this.ui.updateCameraUI(true);
			this.ui.switchToState('idle'); 
			
			await createDelay(1000);
			
			if (this.isRunning) {
				this.detectLoop();
			}
		} catch (error) {
			this.ui.showError(error.message);
		}
	}

	stopDetection() {
		this.isRunning = false;
		if (this.currentLoopId) {
			cancelAnimationFrame(this.currentLoopId);
			this.currentLoopId = null;
		}
		this.stopCamera();
		this.ui.updateCameraUI(false);
	}

	async detectLoop() {
		if (!this.isRunning || !this.camera.isReady()) return;

		const startTimestamp = performance.now();

		if (this.detector.isLoaded()) {
			const video = this.camera.video;
			const canvas = this.camera.canvas;

			if (video.readyState >= 3 && video.videoWidth > 0 && video.videoHeight > 0) {
				canvas.width = video.videoWidth;
				canvas.height = video.videoHeight;
				const ctx = canvas.getContext('2d', { willReadFrequently: true });
				ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

				const result = await this.detector.predict(canvas);
				
				if (result && result.confidence >= this.config.detectionConfidenceThreshold) {
					
					if (this.lastDetectedClass === result.className) {
						this.consecutiveDetections++;
					} else {
						this.lastDetectedClass = result.className;
						this.consecutiveDetections = 1;
					}

					if (this.consecutiveDetections >= 5) {
						this.generateAndShowResults(result);
						this.stopDetection(); 
						return; 
					}
				} else {
					this.consecutiveDetections = 0;
				}
			}
		}

		const elapsed = performance.now() - startTimestamp;
		const delay = Math.max(0, (1000 / this.camera.fpsLimit) - elapsed);

		await createDelay(delay);
		this.currentLoopId = requestAnimationFrame(() => this.detectLoop());
	}

	async generateAndShowResults(detectionResult) {
		try {
			this.ui.showResults(detectionResult, null);
			
			const factResult = await this.funFactGenerator.generateFunFact(
				detectionResult.className, 
				this.selectedTone
			);
			
			this.ui.updateFunFactState('success', factResult);
		} catch (error) {
			logError('Gagal menampilkan hasil', error);
			this.ui.updateFunFactState('error');
		}
	}
}

document.addEventListener('DOMContentLoaded', () => {
	new RootFactsApp();
	if (typeof lucide !== 'undefined') {
		lucide.createIcons();
	}
});

export default RootFactsApp;