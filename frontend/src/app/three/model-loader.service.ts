import { DOCUMENT, Injectable, OnDestroy, inject } from '@angular/core';
import { Object3D } from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

import { AssetsApiService } from '../core/api/assets-api.service';
import { AuthService } from '../core/auth/auth.service';

/**
 * Loads GLB / glTF models from the API with GLTFLoader.
 *
 * - Draco-compressed meshes are decoded by DRACOLoader. The decoder files are
 *   copied from three/examples/jsm/libs/draco/gltf to /draco/ at build time
 *   (see angular.json) so they are served by IIS next to the app.
 * - Meshopt-compressed files (gltfpack) are supported as well.
 * - Requests carry the bearer token because asset content is protected.
 */
@Injectable({ providedIn: 'root' })
export class ModelLoaderService implements OnDestroy {
  private readonly assets = inject(AssetsApiService);
  private readonly auth = inject(AuthService);
  private readonly draco = new DRACOLoader();

  constructor() {
    const base = inject(DOCUMENT).baseURI;
    this.draco.setDecoderPath(new URL('draco/', base).href);
    // Load the WASM decoder ahead of the first model so the first open is faster.
    this.draco.preload();
  }

  /**
   * Loads the model of an asset and returns its scene graph.
   * @param onProgress receives 0–100 while the file downloads (when the size is known).
   */
  async loadAsset(assetId: number, onProgress?: (percent: number) => void): Promise<Object3D> {
    const loader = new GLTFLoader();
    loader.setDRACOLoader(this.draco);
    loader.setMeshoptDecoder(MeshoptDecoder);
    const token = this.auth.token;
    if (token) {
      loader.setRequestHeader({ Authorization: `Bearer ${token}` });
    }

    const gltf = await loader.loadAsync(this.assets.contentUrl(assetId), (event) => {
      if (onProgress && event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    return gltf.scene;
  }

  ngOnDestroy(): void {
    this.draco.dispose();
  }
}
