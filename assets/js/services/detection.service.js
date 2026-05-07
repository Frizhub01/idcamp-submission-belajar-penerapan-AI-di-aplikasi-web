import { logError, isWebGPUSupported } from '../core/utils.js';

class DetectionService {
	constructor() {
		this.model = null;
		this.labels = [];
		this.config = null;
	}

	async loadModel(onProgressCallback) {
		try {
			if (isWebGPUSupported()) {
				await tf.setBackend('webgpu');
			} else {
				await tf.setBackend('webgl');
			}
			await tf.ready();

			this.model = await tf.loadLayersModel('./model/model.json', {
				onProgress: (fraction) => {
					if (onProgressCallback) onProgressCallback(Math.round(fraction * 100));
				}
			});

			const response = await fetch('./model/metadata.json');
			const metadata = await response.json();
			if (metadata && metadata.labels) {
				this.labels = metadata.labels;
			}
		} catch (error) {
			logError('Failed to load model', error);
			throw new Error(`Failed to load model: ${error.message}`);
		}
	}

	async predict(imageElement) {
		if (!this.model) return null;
		try {
			return tf.tidy(() => {
				let tensor = tf.browser.fromPixels(imageElement)
					.resizeNearestNeighbor([224, 224])
					.toFloat()
					.expandDims();
				
				tensor = tensor.div(tf.scalar(255.0));

				const predictions = this.model.predict(tensor);
				const scores = predictions.dataSync();
				const maxScoreIndex = scores.indexOf(Math.max(...scores));

				return {
					className: this.labels[maxScoreIndex] || 'Sayuran',
					confidence: Math.round(scores[maxScoreIndex] * 100),
					isValid: true
				};
			});
		} catch (error) {
			logError('Prediction error', error);
			throw new Error(`Prediksi gagal: ${error.message}`);
		}
	}

	isLoaded() {
		return this.model !== null;
	}
}

export default DetectionService;