import { Injectable, signal } from '@angular/core';
import { browserTransport, directTransport, IscTransport, ListedTransform } from './isc-client';

export interface TenantConnection {
  apiBase: string;
  /** Kept in memory only, never stored. */
  token: string;
}

/**
 * The tenant the user last signed in to, shared by the connection strip, the transform list and
 * the identity preview.
 */
@Injectable({ providedIn: 'root' })
export class TenantSession {
  readonly connection = signal<TenantConnection | null>(null);
  /** The tenant's transforms, loaded when signing in. */
  readonly transforms = signal<ListedTransform[]>([]);
  /** Whether the sign-in form under the connection strip is shown. */
  readonly signInOpen = signal(false);
  /**
   * Set while Identity Security Cloud hosts the app as a UI plugin: the host owns the connection,
   * so there is nothing to sign in to or out of.
   */
  readonly hosted = signal(false);
  private renew: (() => Promise<string>) | null = null;

  transport(): IscTransport {
    return this.hosted() ? directTransport() : browserTransport();
  }

  /** Connects to the tenant hosting the plugin; `renew` returns a token that has not expired. */
  host(apiBase: string, token: string, renew: () => Promise<string>): void {
    this.renew = renew;
    this.connection.set({ apiBase, token });
  }

  /** The connection to call the tenant with, its plugin token renewed when it has expired. */
  async current(): Promise<TenantConnection | null> {
    const connection = this.connection();
    if (!connection || !this.renew) {
      return connection;
    }
    const token = await this.renew();
    if (token !== connection.token) {
      this.connection.set({ ...connection, token });
    }
    return { ...connection, token };
  }
}
