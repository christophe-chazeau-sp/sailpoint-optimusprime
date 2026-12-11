import { inject, Injectable, signal } from '@angular/core';
import type { SailPointPluginSDK } from '@sailpoint/ui-plugin-sdk';
import { listTransforms } from './isc-client';
import { TenantSession } from './tenant-session';

type HostState = 'connecting' | 'connected' | 'failed';

/**
 * The App Shell answers a single handshake per frame, so the SDK must outlive a dev-server module
 * reload: a second instance would wait for an answer that never comes.
 */
const SDK_KEY = Symbol.for('@sailpoint/ui-plugin-sdk#singleton');

type GlobalWithSdk = typeof globalThis & { [SDK_KEY]?: SailPointPluginSDK };

/** Identity Security Cloud loads UI plugins in a frame; on its own, the app is the top window. */
function framed(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

/** Loaded on demand: the standalone app never needs it. */
async function pluginSdk(): Promise<SailPointPluginSDK | null> {
  const globalRef = globalThis as GlobalWithSdk;
  if (!globalRef[SDK_KEY]) {
    const { createSDK } = await import('@sailpoint/ui-plugin-sdk');
    try {
      // The app is styled for light mode only.
      globalRef[SDK_KEY] = createSDK({ syncColorScheme: false });
    } catch {
      // No App Shell origin to talk to: the frame is not Identity Security Cloud.
      return null;
    }
  }
  return globalRef[SDK_KEY];
}

/**
 * Connects to the tenant when Identity Security Cloud hosts the app as a UI plugin. The host hands
 * over the tenant and a token scoped to the plugin's `apiScopes`, acting as the signed-in user.
 */
@Injectable({ providedIn: 'root' })
export class PluginHost {
  private readonly session = inject(TenantSession);
  readonly state = signal<HostState | null>(null);
  readonly error = signal<string | null>(null);

  async connect(): Promise<void> {
    const sdk = framed() ? await pluginSdk() : null;
    if (!sdk) {
      return;
    }
    this.session.hosted.set(true);
    this.state.set('connecting');
    let apiBase: string;
    let token: string;
    try {
      const context = await sdk.getContext();
      apiBase = context.tenant.apiUrl.idn.replace(/\/+$/, '');
      token = await sdk.api.getToken();
    } catch {
      // Framed by something other than Identity Security Cloud: behave as the standalone app.
      this.session.hosted.set(false);
      this.state.set(null);
      return;
    }
    this.session.host(apiBase, token, () => sdk.api.getToken());
    this.state.set('connected');
    try {
      this.session.transforms.set(await listTransforms(apiBase, token, this.session.transport()));
    } catch (error) {
      this.state.set('failed');
      this.error.set(error instanceof Error ? error.message : 'The tenant could not be reached.');
    }
  }
}
