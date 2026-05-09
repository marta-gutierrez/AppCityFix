import { Injectable } from '@angular/core';
import * as mobilenet from '@tensorflow-models/mobilenet';
import '@tensorflow/tfjs';

@Injectable({ providedIn: 'root' })
export class AiService {

  private modelPromise: Promise<any>;

  constructor() {
    this.modelPromise = mobilenet.load();
  }

  async classify(image: HTMLImageElement) {
    const model = await this.modelPromise;
    return await model.classify(image);
  }
}