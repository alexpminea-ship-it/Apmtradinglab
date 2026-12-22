import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type { PartnerBroker } from '../types/trading';
import { isOwnerAdmin } from '../utils/admin';
import {
  buildPublicSiteConfigPayload,
  sanitizePublicSiteConfigDoc,
  type PublicSiteConfigSnapshot,
} from '../utils/publicSiteConfig';
import { saveSocialLinks, type SocialLinksConfig } from '../utils/socialLinks';
import { savePartnerBrokers } from '../utils/storage';

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

/**
 * Real-time subscription to `/app_config/public_site` so every visitor,
 * friend, and the Owner immediately see the exact same Social Links,
 * Signal Room tagline, and Official Partner Broker settings.
 */
export function subscribePublicSiteConfig(
  onUpdate: (snapshot: PublicSiteConfigSnapshot) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'app_config/public_site';
  const ref = doc(db, 'app_config', 'public_site');

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const normalized = sanitizePublicSiteConfigDoc(data, toIsoString(data.updatedAt));
      saveSocialLinks(normalized.socialLinks);
      savePartnerBrokers(normalized.partners);
      onUpdate(normalized);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
      if (error.message.toLowerCase().includes('permission')) {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Non-fatal fallback to cached/default config
        }
      }
    }
  );
}

export async function savePublicSiteConfig(input: {
  socialLinks: SocialLinksConfig;
  partners: PartnerBroker[];
}): Promise<PublicSiteConfigSnapshot> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized: only verified owner can update public site settings.');
  }

  const updatedBy = (auth.currentUser?.email ?? 'alex.p.minea@gmail.com')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const path = 'app_config/public_site';
  const payload = buildPublicSiteConfigPayload({
    socialLinks: input.socialLinks,
    partners: input.partners,
    updatedBy,
  });

  try {
    await setDoc(doc(db, 'app_config', 'public_site'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  const normalized = sanitizePublicSiteConfigDoc(
    payload as unknown as Record<string, unknown>,
    new Date().toISOString()
  );
  saveSocialLinks(normalized.socialLinks);
  savePartnerBrokers(normalized.partners);
  return normalized;
}
