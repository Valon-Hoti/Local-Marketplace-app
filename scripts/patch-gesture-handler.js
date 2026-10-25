const fs = require('fs');
const path = require('path');

const srcPath = path.join(__dirname, '..', 'node_modules', 'react-native-gesture-handler', 'src', 'index.ts');
const modulePath = path.join(__dirname, '..', 'node_modules', 'react-native-gesture-handler', 'lib', 'module', 'index.js');

function patchFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');

  // Check if already patched
  if (content.includes('LegacyText as Text')) {
    console.log(`[patch-gesture-handler] Already patched: ${filePath}`);
    return;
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

patchFile(srcPath);
patchFile(modulePath);
