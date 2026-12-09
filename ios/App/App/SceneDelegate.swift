import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = SafeAreaViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// Keep the entire web viewport outside the camera cutout, including during keyboard shifts.
final class SafeAreaViewController: UIViewController {
    // The first-run guide dims the page; the band above the web view is native, so it is dimmed here to match.
    var dimmed = false {
        didSet {
            view.backgroundColor = dimmed ? dimmedBackground : pageBackground
            setNeedsStatusBarAppearanceUpdate()
        }
    }
    override var preferredStatusBarStyle: UIStatusBarStyle { dimmed ? .lightContent : .default }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        let baseTop = view.safeAreaInsets.top - additionalSafeAreaInsets.top
        // iPhone Mirroring can report only the small status inset despite showing the camera island.
        let islandPhone = UIDevice.current.userInterfaceIdiom == .phone
            && view.bounds.height > view.bounds.width && view.safeAreaInsets.bottom > 0
        let extraTop = islandPhone ? max(0, 59 - baseTop) : 0
        if additionalSafeAreaInsets.top != extraTop {
            additionalSafeAreaInsets.top = extraTop
        }
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // Matches the app page colour so the safe-area band above the web view does not show as a strip.
        view.backgroundColor = pageBackground
        let bridge = AppBridgeViewController()
        addChild(bridge)
        view.addSubview(bridge.view)
        bridge.view.translatesAutoresizingMaskIntoConstraints = false
        let safeArea = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            bridge.view.topAnchor.constraint(equalTo: safeArea.topAnchor),
            // Runs under the home indicator so bottom sheets reach the screen edge; the page pads itself with env(safe-area-inset-bottom).
            bridge.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            bridge.view.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
            bridge.view.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor)
        ])
        bridge.didMove(toParent: self)
    }
}

// The page colour under the guide's rgba(0,0,0,.72) backdrop.
let dimmedBackground = UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 5.0 / 255.0, green: 5.0 / 255.0, blue: 6.0 / 255.0, alpha: 1)
        : UIColor(red: 68.0 / 255.0, green: 68.0 / 255.0, blue: 68.0 / 255.0, alpha: 1)
}

// App page colour (index.html --page-bg): light #F4F4F2, dark #161618.
let pageBackground = UIColor { traits in
    traits.userInterfaceStyle == .dark
        ? UIColor(red: 22.0 / 255.0, green: 22.0 / 255.0, blue: 24.0 / 255.0, alpha: 1)
        : UIColor(red: 244.0 / 255.0, green: 244.0 / 255.0, blue: 242.0 / 255.0, alpha: 1)
}

final class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppearancePlugin())
        bridge?.registerPluginInstance(WatchSyncPlugin())
        // capacitor.config.json backgroundColor is light-only; use the theme colour so a dark device never flashes light before the page paints.
        webView?.isOpaque = false
        webView?.backgroundColor = pageBackground
        webView?.scrollView.backgroundColor = pageBackground
    }
}

// Lets the in-app Appearance setting (Auto / Light / Dark) drive the native status bar and safe-area band colours.
@objc(AppearancePlugin)
public class AppearancePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppearancePlugin"
    public let jsName = "Appearance"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "dim", returnType: CAPPluginReturnPromise)
    ]

    @objc func dim(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            (self.bridge?.viewController?.view.window?.rootViewController as? SafeAreaViewController)?.dimmed = on
            call.resolve()
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        let style = call.getString("style")
        DispatchQueue.main.async {
            self.bridge?.viewController?.view.window?.overrideUserInterfaceStyle =
                style == "dark" ? .dark : style == "light" ? .light : .unspecified
            call.resolve()
        }
    }
}
