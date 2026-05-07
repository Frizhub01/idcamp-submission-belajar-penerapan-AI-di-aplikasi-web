import { logError } from '../core/utils.js';
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/transformers.min.js';

env.allowLocalModels = false; 
env.backends.onnx.logLevel = 'fatal';


class FunFactService {
	constructor() {
		this.generator = null;
		this.isModelLoaded = false;
		this.isGenerating = false;
		this.config = null;
		this.currentBackend = null;
	}

	async loadModel() {
		try {
			this.generator = await pipeline('text2text-generation', 'Xenova/LaMini-Flan-T5-77M', {
				dtype: 'q4'
			});
			this.isModelLoaded = true;
		} catch (error) {
			logError('Error loading Transformers.js model', error);
			throw new Error(`Failed to load FunFact model: ${error.message}`);
		}
	}

	async generateFunFact(vegetable, tone = 'normal') {
		if (!this.isModelLoaded || this.isGenerating) {
			throw new Error('Model belum siap atau sedang menghasilkan fakta');
		}

		if (!vegetable || typeof vegetable !== 'string') {
			throw new Error('Nama sayuran yang valid diperlukan');
		}

		this.isGenerating = true;
		try {
			const cleanVeggie = vegetable.replace(/[^a-zA-Z0-9\s]/g, '');
			
			let prompt = `Tell me a fun and unique fact about ${cleanVeggie} vegetable.`;
			if (tone === 'funny') {
				prompt = `Tell me a hilarious joke or a very funny fact about ${cleanVeggie} vegetable.`;
			} else if (tone === 'professional') {
				prompt = `Provide a scientific and nutritional fact about ${cleanVeggie}.`;
			} else if (tone === 'casual') {
				prompt = `Did you know something cool about ${cleanVeggie}? Tell me shortly.`;
			}

			const result = await this.generator(prompt, {
				max_new_tokens: 150,
				temperature: 0.7,
				top_p: 0.9,
				do_sample: true
			});

			return { funFact: result[0].generated_text };
		} catch (error) {
			logError('Error generating fun fact', error);
			throw new Error(`Failed to generate fun fact: ${error.message}`);
		} finally {
			this.isGenerating = false;
		}
	}

	isReady() {
		return this.isModelLoaded && !this.isGenerating;
	}
}

export default FunFactService;