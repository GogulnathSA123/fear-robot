import type { DriveLink } from '../../lib/database.types';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) || '';
const GOOGLE_API_KEY = (import.meta.env.VITE_GOOGLE_API_KEY as string | undefined) || '';
const GOOGLE_FOLDER_ID = (import.meta.env.VITE_GOOGLE_DRIVE_FOLDER_ID as string | undefined) || '';

export const isGoogleDrivePickerConfigured = Boolean(GOOGLE_CLIENT_ID && GOOGLE_API_KEY);
export const isGoogleDriveUploadConfigured = Boolean(GOOGLE_CLIENT_ID);
export const FEAR_ROBOT_DRIVE_FOLDER_URL = GOOGLE_FOLDER_ID
  ? `https://drive.google.com/drive/folders/${GOOGLE_FOLDER_ID}`
  : null;

export function formatFearRobotDriveFilename(runTitle: string, originalName: string): string {
  const cleanTitle = runTitle
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 60);
  if (originalName.toLowerCase().startsWith('fear robot')) {
    return originalName;
  }
  return cleanTitle ? `FEAR Robot - ${cleanTitle} - ${originalName}` : `FEAR Robot - ${originalName}`;
}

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

async function requestGoogleAccessToken(scope: string): Promise<string> {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error(
      'Google Drive upload is not configured yet. Add VITE_GOOGLE_CLIENT_ID and VITE_GOOGLE_DRIVE_FOLDER_ID to .env / GitHub Actions Variables.'
    );
  }

  await loadScript('https://accounts.google.com/gsi/client');

  const g = window as unknown as {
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
    };
  };

  return new Promise<string>((resolve, reject) => {
    const client = g.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Google sign-in cancelled'));
        } else {
          resolve(resp.access_token);
        }
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function ensureFearRobotFolderId(accessToken: string): Promise<string> {
  if (GOOGLE_FOLDER_ID) return GOOGLE_FOLDER_ID;

  // Search for an existing "FEAR Robot" folder
  const q = encodeURIComponent(
    "name = 'FEAR Robot' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
  );
  const searchResp = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (searchResp.ok) {
    const json = (await searchResp.json()) as { files?: Array<{ id: string }> };
    if (json.files?.[0]?.id) return json.files[0].id;
  }

  // Otherwise create a "FEAR Robot" folder
  const createResp = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'FEAR Robot',
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (!createResp.ok) {
    throw new Error('Could not create FEAR Robot folder in Google Drive');
  }
  const created = (await createResp.json()) as { id: string };
  return created.id;
}

/**
 * Upload a simulation video/file directly into Gogulnath's shared "FEAR Robot" Google Drive folder,
 * automatically prefixed with "FEAR Robot - <Run Title> - <filename>".
 */
export async function uploadFileToFearRobotDrive(
  file: File,
  runTitle: string
): Promise<DriveLink> {
  const accessToken = await requestGoogleAccessToken('https://www.googleapis.com/auth/drive');
  const folderId = await ensureFearRobotFolderId(accessToken);
  const driveName = formatFearRobotDriveFilename(runTitle, file.name);

  const metadata = {
    name: driveName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const resp = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,mimeType',
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Google Drive upload failed (${resp.status}): ${text.slice(0, 140)}`);
  }

  const uploaded = (await resp.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
    mimeType?: string;
  };

  return {
    id: uploaded.id,
    name: uploaded.name || driveName,
    url: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    mimeType: uploaded.mimeType || file.type,
  };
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
    gapi: { load: (name: string, cb: () => void) => void };
    google: {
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
  const accessToken = await requestGoogleAccessToken('https://www.googleapis.com/auth/drive.readonly');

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
