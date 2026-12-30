import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

export async function initNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#070b14' });
  } catch {
    // Ignore on platforms where StatusBar API is unavailable
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if splash screen already hidden
  }
}

export function hapticTap(): void {
  if (!hapticsEnabled || !Capacitor.isNativePlatform()) return;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function hapticEat(): void {
  if (!hapticsEnabled || !Capacitor.isNativePlatform()) return;
  Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
}

export function hapticHeavy(): void {
  if (!hapticsEnabled || !Capacitor.isNativePlatform()) return;
  Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
}

export function hapticSuccess(): void {
  if (!hapticsEnabled || !Capacitor.isNativePlatform()) return;
  Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

export function hapticError(): void {
  if (!hapticsEnabled || !Capacitor.isNativePlatform()) return;
  Haptics.notification({ type: NotificationType.Error }).catch(() => {});
}
