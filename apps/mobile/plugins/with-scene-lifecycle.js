/**
 * Ciclo de vida por escenas (UIScene) en iOS.
 *
 * iPadOS/iOS 27 cierra al abrir las apps que no adoptaron escenas
 * (_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption → EXC_BREAKPOINT).
 * Apple rechazó así BUGUIA 1.0.4 (17) en un iPad Air con iPadOS 27.2.1; esta app usa la misma plantilla.
 *
 * Expo 57 ya trae la escena (`ExpoAppSceneDelegate`, clase Obj-C `EXExpoAppSceneDelegate`), pero la
 * plantilla de prebuild todavía arranca React Native desde el AppDelegate. Este plugin:
 *   1. declara la escena en Info.plist,
 *   2. hace que el AppDelegate cumpla `ExpoReactNativeFactoryProvider`,
 *   3. quita del AppDelegate la ventana y el arranque de React Native (los hace la escena).
 * Si la plantilla cambia y no encuentra el texto esperado, falla el prebuild en vez de compilar algo a medias.
 */
const { withAppDelegate, withInfoPlist } = require('@expo/config-plugins');

const SCENE_DELEGATE = 'EXExpoAppSceneDelegate';

const CLASS_LINE = 'class AppDelegate: ExpoAppDelegate {';
const CLASS_LINE_NEW = 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {';

// Bloque de la plantilla de Expo 57 que crea la ventana y arranca React Native en el AppDelegate.
const WINDOW_BLOCK = /\n#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\(\n[\s\S]*?\n#endif\n/;
const WINDOW_NOTE = '\n    // La ventana y el arranque de React Native los hace EXExpoAppSceneDelegate (plugins/with-scene-lifecycle.js).\n';

function patchAppDelegate(src) {
  if (src.includes(CLASS_LINE_NEW)) return src; // ya aplicado
  if (!src.includes(CLASS_LINE)) {
    throw new Error('with-scene-lifecycle: no se encontró la declaración de AppDelegate de la plantilla de Expo 57.');
  }
  if (!WINDOW_BLOCK.test(src)) {
    throw new Error('with-scene-lifecycle: no se encontró el bloque que crea la ventana en el AppDelegate.');
  }
  return src.replace(CLASS_LINE, CLASS_LINE_NEW).replace(WINDOW_BLOCK, WINDOW_NOTE);
}

function withSceneLifecycle(config) {
  config = withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          { UISceneConfigurationName: 'Default Configuration', UISceneDelegateClassName: SCENE_DELEGATE },
        ],
      },
    };
    return cfg;
  });
  config = withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('with-scene-lifecycle: se esperaba un AppDelegate en Swift.');
    }
    cfg.modResults.contents = patchAppDelegate(cfg.modResults.contents);
    return cfg;
  });
  return config;
}

module.exports = withSceneLifecycle;
module.exports.patchAppDelegate = patchAppDelegate;
