import { auth } from '../firebase';
import { isOwnerAdmin } from '../utils/admin';
import type { Mt5BridgeConfig, Mt5BridgeStatus } from '../types/trading';
import type { Mt5TradeSyncCommandInput } from '../utils/mt5SyncDiff';

async function getOwnerAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user || !isOwnerAdmin(user)) {
    throw new Error('Accesso MT5 e download file EA (.mq5) riservati esclusivamente al fondatore.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function safeJsonResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  const text = await res.text().catch(() => '');
  let parsed: Record<string, unknown> | null = null;
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // Non-JSON body (e.g. "Service Unavailable")
    }
  }
  if (!res.ok) {
    const errMsg =
      (parsed && typeof parsed.error === 'string' && parsed.error) ||
      (text && text.length < 200 ? text : '') ||
      fallbackMsg;
    throw new Error(errMsg);
  }
  if (!parsed) {
    throw new Error(fallbackMsg);
  }
  return parsed as T;
}

export async function fetchMt5BridgeStatus(): Promise<Mt5BridgeStatus> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/status', {
    method: 'GET',
    headers,
    cache: 'no-store',
  });
  return safeJsonResponse<Mt5BridgeStatus>(res, `Errore MT5 status (${res.status})`);
}

export async function updateMt5BridgeConfig(
  patch: Partial<Mt5BridgeConfig>
): Promise<Mt5BridgeStatus> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/config', {
    method: 'POST',
    headers,
    body: JSON.stringify(patch),
  });
  return safeJsonResponse<Mt5BridgeStatus>(res, `Errore salvataggio config MT5 (${res.status})`);
}

export async function generateMt5BridgeToken(): Promise<{
  token: string;
  expiresAtIso?: string;
  cloudSaved?: boolean;
  status: Mt5BridgeStatus;
}> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/token', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    token?: string;
    expiresAtIso?: string;
    cloudSaved?: boolean;
    status?: Mt5BridgeStatus;
  };
  if (!res.ok || !json.token || !json.status) {
    throw new Error(json.error || `Errore generazione token MT5 (${res.status})`);
  }
  return {
    token: json.token,
    expiresAtIso: json.expiresAtIso,
    cloudSaved: json.cloudSaved,
    status: json.status,
  };
}

export async function revokeMt5BridgeToken(): Promise<{
  revoked: boolean;
  cloudSaved?: boolean;
  status: Mt5BridgeStatus;
}> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/token/revoke', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    revoked?: boolean;
    cloudSaved?: boolean;
    status?: Mt5BridgeStatus;
  };
  if (!res.ok || !json.status) {
    throw new Error(json.error || `Errore revoca token MT5 (${res.status})`);
  }
  return {
    revoked: Boolean(json.revoked),
    cloudSaved: json.cloudSaved,
    status: json.status,
  };
}

export async function enqueueMt5Commands(
  commands: Mt5TradeSyncCommandInput[]
): Promise<{ queuedCount: number; status: Mt5BridgeStatus }> {
  if (commands.length === 0) {
    return {
      queuedCount: 0,
      status: await fetchMt5BridgeStatus(),
    };
  }
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/commands/enqueue', {
    method: 'POST',
    headers,
    body: JSON.stringify({ commands }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Errore invio ordini MT5 (${res.status})`);
  }
  return (await res.json()) as { queuedCount: number; status: Mt5BridgeStatus };
}

export async function clearMt5CommandQueue(): Promise<{
  clearedCount: number;
  status: Mt5BridgeStatus;
}> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/commands/clear', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Errore svuotamento coda MT5 (${res.status})`);
  }
  return (await res.json()) as { clearedCount: number; status: Mt5BridgeStatus };
}

export async function syncMetaApiNow(): Promise<Mt5BridgeStatus> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/metaapi/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Errore sincronizzazione MetaApi (${res.status})`);
  }
  return (await res.json()) as Mt5BridgeStatus;
}

export async function downloadMt5EaScript(): Promise<void> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/ea-download', {
    method: 'GET',
    headers,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Impossibile scaricare EA MQL5 (${res.status})`);
  }
  const scriptText = await res.text();
  const blob = new Blob([scriptText], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'APMTradingLab_MT5_Bridge.mq5');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function adoptIncomingMt5Token(): Promise<{
  token: string;
  expiresAtIso?: string;
  cloudSaved?: boolean;
  status: Mt5BridgeStatus;
}> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/token/adopt-incoming', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    token?: string;
    expiresAtIso?: string;
    cloudSaved?: boolean;
    status?: Mt5BridgeStatus;
  };
  if (!res.ok || !json.token || !json.status) {
    throw new Error(json.error || `Errore accettazione token MT5 (${res.status})`);
  }
  return {
    token: json.token,
    expiresAtIso: json.expiresAtIso,
    cloudSaved: json.cloudSaved,
    status: json.status,
  };
}

export async function setManualMt5Token(
  token: string
): Promise<{
  token: string;
  expiresAtIso?: string;
  cloudSaved?: boolean;
  status: Mt5BridgeStatus;
}> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/token/set-manual', {
    method: 'POST',
    headers,
    body: JSON.stringify({ token }),
  });
  const json = (await res.json().catch(() => ({}))) as {
    error?: string;
    token?: string;
    expiresAtIso?: string;
    cloudSaved?: boolean;
    status?: Mt5BridgeStatus;
  };
  if (!res.ok || !json.token || !json.status) {
    throw new Error(json.error || `Errore salvataggio token MT5 (${res.status})`);
  }
  return {
    token: json.token,
    expiresAtIso: json.expiresAtIso,
    cloudSaved: json.cloudSaved,
    status: json.status,
  };
}

export async function verifyMt5BridgeToken(
  token: string
): Promise<{
  valid: boolean;
  tokenConfigured: boolean;
  tokenSource: string;
  activePreview?: string;
  receivedPreview?: string;
}> {
  const headers = await getOwnerAuthHeaders();
  const res = await fetch('/api/mt5/verify-token', {
    method: 'POST',
    headers,
    body: JSON.stringify({ token }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `Errore verifica token MT5 (${res.status})`);
  }
  return (await res.json()) as {
    valid: boolean;
    tokenConfigured: boolean;
    tokenSource: string;
    activePreview?: string;
    receivedPreview?: string;
  };
}


