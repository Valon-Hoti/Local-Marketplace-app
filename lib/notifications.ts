import { Platform } from 'react-native';

let Notifications: any = null;

if (Platform.OS !== 'web') {
  try {
    // Dynamically require expo-notifications so that missing native modules in Expo Go
    // do not crash the app bundle or Expo Router route resolution.
    Notifications = require('expo-notifications');
    if (Notifications && typeof Notifications.setNotificationHandler === 'function') {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldPlaySound: true,
          shouldSetBadge: true,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
    }
  } catch (error) {
    console.warn('[Notifications] expo-notifications unavailable in current runtime:', error);
  }
}

export async function requestNotificationPermissions() {
  if (Platform.OS === 'web' || !Notifications?.requestPermissionsAsync) return;
  try {
    await Notifications.requestPermissionsAsync();
  } catch (error) {
    console.warn('[Notifications] requestPermissionsAsync error:', error);
  }
}

export async function sendLocalNotification(title: string, body: string) {
  if (Platform.OS === 'web' || !Notifications?.scheduleNotificationAsync) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
      },
      trigger: null,
    });
  } catch (error) {
    console.warn('[Notifications] scheduleNotificationAsync error:', error);
  }
}

export { Notifications };
