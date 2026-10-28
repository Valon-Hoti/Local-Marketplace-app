const fs = require('fs');
const path = require('path');

// 1. Patch react-native-gesture-handler exports
function patchGestureHandler() {
  const files = [
    path.join(__dirname, '..', 'node_modules', 'react-native-gesture-handler', 'src', 'index.ts'),
    path.join(__dirname, '..', 'node_modules', 'react-native-gesture-handler', 'lib', 'module', 'index.js'),
  ];

  for (const filePath of files) {
    if (!fs.existsSync(filePath)) continue;
    let content = fs.readFileSync(filePath, 'utf8');

    if (content.includes('LegacyText as Text')) {
      console.log(`[patch-gesture-handler] Already patched: ${filePath}`);
      continue;
    }

    content = content.replace(
      /export\s*\{\s*LegacyText\s*\}\s*from\s*['"]\.\/components\/Text['"];?/,
      "export { LegacyText, LegacyText as Text } from './components/Text';"
    );

    content = content.replace(
      /export\s*\{\s*default\s+as\s+LegacyPressable\s*\}\s*from\s*['"]\.\/components\/Pressable['"];?/,
      "export { default as LegacyPressable, default as Pressable } from './components/Pressable';"
    );

    content = content.replace(
      /LegacyTextInput\s*\}?\s*from\s*['"]\.\/components\/GestureComponents['"];?/,
      `LegacyTextInput,
  LegacyFlatList as FlatList,
  LegacyScrollView as ScrollView,
  LegacySwitch as Switch,
  LegacyTextInput as TextInput,
  LegacyDrawerLayoutAndroid as DrawerLayoutAndroid,
} from './components/GestureComponents';`
    );

    content = content.replace(
      /LegacyRectButton\s*\}?\s*from\s*['"]\.\/components\/GestureButtons['"];?/,
      `LegacyRectButton,
  LegacyBaseButton as BaseButton,
  LegacyBorderlessButton as BorderlessButton,
  LegacyRawButton as RawButton,
  LegacyRectButton as RectButton,
} from './components/GestureButtons';`
    );

    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`[patch-gesture-handler] Successfully patched: ${filePath}`);
  }
}

// 2. Patch react-native-gifted-chat to avoid keyboard-controller crash
function patchGiftedChat() {
  const giftedChatFile = path.join(__dirname, '..', 'node_modules', 'react-native-gifted-chat', 'lib', 'GiftedChat', 'index.js');
  if (fs.existsSync(giftedChatFile)) {
    let content = fs.readFileSync(giftedChatFile, 'utf8');
    if (content.includes("from 'react-native-keyboard-controller'")) {
      content = content.replace(
        /import\s*\{\s*KeyboardAvoidingView,\s*KeyboardProvider\s*\}\s*from\s*['"]react-native-keyboard-controller['"];?/,
        "import { View as KeyboardAvoidingView } from 'react-native';\nconst KeyboardProvider = ({ children }) => children;"
      );
      fs.writeFileSync(giftedChatFile, content, 'utf8');
      console.log(`[patch-gifted-chat] Successfully patched: ${giftedChatFile}`);
    } else {
      console.log(`[patch-gifted-chat] Already patched or clean: ${giftedChatFile}`);
    }
  }

  const messageImageFile = path.join(__dirname, '..', 'node_modules', 'react-native-gifted-chat', 'lib', 'MessageImage.js');
  if (fs.existsSync(messageImageFile)) {
    let content = fs.readFileSync(messageImageFile, 'utf8');
    if (content.includes("from 'react-native-keyboard-controller'")) {
      content = content.replace(
        /import\s*\{\s*OverKeyboardView\s*\}\s*from\s*['"]react-native-keyboard-controller['"];?/,
        "import { View as OverKeyboardView } from 'react-native';"
      );
      fs.writeFileSync(messageImageFile, content, 'utf8');
      console.log(`[patch-gifted-chat] Successfully patched: ${messageImageFile}`);
    }
  }
}

// 3. Patch react-native-keyboard-controller reanimated wrappers to be defensive
function patchKeyboardController() {
  const kbcFiles = [
    path.join(__dirname, '..', 'node_modules', 'react-native-keyboard-controller', 'src', 'reanimated.native.ts'),
    path.join(__dirname, '..', 'node_modules', 'react-native-keyboard-controller', 'lib', 'module', 'reanimated.native.js'),
    path.join(__dirname, '..', 'node_modules', 'react-native-keyboard-controller', 'lib', 'commonjs', 'reanimated.native.js'),
  ];

  for (const filePath of kbcFiles) {
    if (!fs.existsSync(filePath)) continue;
    let content = fs.readFileSync(filePath, 'utf8');

    if (content.includes('typeof useReanimatedDerivedValue ===')) {
      console.log(`[patch-keyboard-controller] Already patched: ${filePath}`);
      continue;
    }

    content = content.replace(
      /export\s+const\s+useDerivedValue\s*=\s*(?:updater\s*=>\s*useReanimatedDerivedValue\(updater\)|(?:\(updater\)\s*=>\s*useReanimatedDerivedValue\(updater\)));?/,
      'export const useDerivedValue = (updater) => (typeof useReanimatedDerivedValue === "function" ? useReanimatedDerivedValue(updater) : { value: typeof updater === "function" ? updater() : updater });'
    );

    content = content.replace(
      /export\s+const\s+useAnimatedStyle\s*=\s*(?:updater\s*=>\s*useReanimatedAnimatedStyle\(updater\)|(?:\(updater\)\s*=>\s*useReanimatedAnimatedStyle\(updater\)));?/,
      'export const useAnimatedStyle = (updater) => (typeof useReanimatedAnimatedStyle === "function" ? useReanimatedAnimatedStyle(updater) : () => (typeof updater === "function" ? updater() : {}));'
    );

    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`[patch-keyboard-controller] Successfully patched: ${filePath}`);
  }
}

// 4. Patch expo-notifications TopicSubscriptionModule.android.js for Expo Go SDK 53+
function patchExpoNotifications() {
  const notifFile = path.join(
    __dirname,
    '..',
    'node_modules',
    'expo-notifications',
    'build',
    'TopicSubscriptionModule.android.js'
  );
  if (!fs.existsSync(notifFile)) return;
  let content = fs.readFileSync(notifFile, 'utf8');
  if (content.includes('requireOptionalNativeModule')) {
    console.log(`[patch-expo-notifications] Already patched: ${notifFile}`);
    return;
  }

  content = `import { requireOptionalNativeModule } from 'expo';

const fallbackModule = {
  addListener: () => {},
  removeListeners: () => {},
  subscribeToTopicAsync: () => Promise.resolve(null),
  unsubscribeFromTopicAsync: () => Promise.resolve(null),
};

const nativeModule =
  typeof requireOptionalNativeModule === 'function'
    ? requireOptionalNativeModule('ExpoTopicSubscriptionModule')
    : null;

export default nativeModule ?? fallbackModule;
`;
  fs.writeFileSync(notifFile, content, 'utf8');
  console.log(`[patch-expo-notifications] Successfully patched: ${notifFile}`);
}

patchGestureHandler();
patchGiftedChat();
patchKeyboardController();
patchExpoNotifications();

