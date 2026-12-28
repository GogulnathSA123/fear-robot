import type { DriveLink } from '../../lib/database.types';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
const GOOGLE_API_KEY = (import.meta.env.VITE_GOOGLE_API_KEY as string | undefined) || '';
const GOOGLE_FOLDER_ID = (import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID as string | undefined) || '';

export const isGoogleDrivePickerConfigured = Boolean(GOOGLE_CLIENT_ID && GOOGLE_API_KEY);

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

export async function openGoogleDrivePicker(): Promise<DriveLink[]> {
  if (!isGoogleDrivePickerConfigured) {
    throw new Error(
      'Google Drive Picker is not configured. Set VITE_GOOGLE_CLIENT_ID and VITE_GOOGLE_API_KEY in .env, or paste a Drive link directly.'
    );
  }

  await Promise.all([
    loadScript('https://apis.google.com/js/api.js'),
    loadScript('https://accounts.google.com/gsi/client'),
  ]);

  const g = window as unknown as {
    gapi: {
      load: (name: string, cb: () => void) => void;
    };
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
      picker: {
        PickerBuilder: new () => {
          setOAuthToken: (t: string) => unknown;
          setDeveloperKey: (k: string) => unknown;
          addView: (v: unknown) => unknown;
          setCallback: (cb: (data: Record<string, unknown>) => void) => unknown;
          build: () => { setVisible: (v: boolean) => void };
        };
        DocsView: new () => {
          setParent: (id: string) => unknown;
          setIncludeFolders: (v: boolean) => unknown;
        };
        Action: { PICKED: string; CANCEL: string };
      };
    };
  };

  await new Promise<void>((resolve) => g.gapi.load('picker', resolve));

  const accessToken = await new Promise<string>((resolve, reject) => {
    const client = g.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'https://www.googleapis.com/auth/drive.readonly',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google OAuth cancelled'));
        } else {
          resolve(resp.access_token);
        }
      },
    });
    client.requestAccessToken({ prompt: '' });
  });

  return new Promise<DriveLink[]>((resolve) => {
    const view = new g.google.picker.DocsView();
    view.setIncludeFolders(true);
    if (GOOGLE_FOLDER_ID) {
      view.setParent(GOOGLE_FOLDER_ID);
    }

    const builder = new g.google.picker.PickerBuilder();
    builder.setOAuthToken(accessToken);
    builder.setDeveloperKey(GOOGLE_API_KEY);
    builder.addView(view);
    builder.setCallback((data) => {
      if (data.action === g.google.picker.Action.PICKED) {
        const docs = (data.docs as Array<Record<string, string>> | undefined) ?? [];
        resolve(
          docs.map((d) => ({
            id: d.id,
            name: d.name,
            url: d.url || `https://drive.google.com/file/d/${d.id}/view`,
            mimeType: d.mimeType,
          }))
        );
      } else if (data.action === g.google.picker.Action.CANCEL) {
        resolve([]);
      }
    });
    builder.build().setVisible(true);
  });
}

export function normalizeDriveUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
