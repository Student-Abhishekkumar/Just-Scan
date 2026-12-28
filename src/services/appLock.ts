import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { getSetting, setSetting } from '@/db/database';

/**
 * The only place that handles the app lock.
 *
 * PIN is never stored directly: a random salt + SHA-256(salt+PIN)
 * digest live in SecureStore (Android Keystore-backed). The
 * enabled flag lives in the app SQLite settings table.
 * Biometrics use the device lock (fingerprint/face) via
 * expo-local-authentication and are optional on top of the PIN.
 */

const ENABLED_KEY = 'app_lock_enabled';
const SALT_KEY = 'app_lock_salt';
const HASH_KEY = 'app_lock_hash';

async function digest(salt: string, pin: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function isAppLockEnabled(): Promise<boolean> {
  return (await getSetting(ENABLED_KEY)) === '1';
}

export async function hasPinSet(): Promise<boolean> {
  return (await SecureStore.getItemAsync(HASH_KEY)) !== null;
}

export async function setPin(pin: string): Promise<void> {
  if (pin.length < 4) {
    throw new Error('PIN must be at least 4 digits.');
  }
  const salt = Crypto.randomUUID();
  const hash = await digest(salt, pin);
  await SecureStore.setItemAsync(SALT_KEY, salt);
  await SecureStore.setItemAsync(HASH_KEY, hash);
  await setSetting(ENABLED_KEY, '1');
}

export async function verifyPin(pin: string): Promise<boolean> {
  const salt = await SecureStore.getItemAsync(SALT_KEY);
  const stored = await SecureStore.getItemAsync(HASH_KEY);
  if (!salt || !stored) return false;
  return (await digest(salt, pin)) === stored;
}

export async function disableAppLock(): Promise<void> {
  await SecureStore.deleteItemAsync(SALT_KEY);
  await SecureStore.deleteItemAsync(HASH_KEY);
  await setSetting(ENABLED_KEY, '0');
}

export async function canUseBiometrics(): Promise<boolean> {
  try {
    const [hasHardware, isEnrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hasHardware && isEnrolled;
  } catch {
    return false;
  }
}

export async function authenticateBiometric(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Just Scan',
      fallbackLabel: 'Use PIN',
      cancelLabel: 'Cancel',
    });
    return result.success;
  } catch {
    return false;
  }
}
