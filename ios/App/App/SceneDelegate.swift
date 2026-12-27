import UIKit
import Capacitor
import StoreKit
import WidgetKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = SafeAreaViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        if let item = connectionOptions.shortcutItem { open(item) }
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        completionHandler(open(shortcutItem))
    }

    // App icon long-press (Info.plist UIApplicationShortcutItems): passed to the page as an app URL, like Android's shortcuts.
    @discardableResult private func open(_ item: UIApplicationShortcutItem) -> Bool {
        guard let url = URL(string: "aircrafttimer://\(item.type)?t=\(Int(Date().timeIntervalSince1970 * 1000))") else { return false }
        return ApplicationDelegateProxy.shared.application(UIApplication.shared, open: url, options: [:])
    }

    // Widgets are drawn ahead of time, so after a flight LOCAL keeps the old zone until the next refresh. Opening the app refreshes it.
    func sceneDidBecomeActive(_ scene: UIScene) {
        WidgetCenter.shared.reloadAllTimelines()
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
    // The guide, sheets and menu dim the page; the bands beside the web view are native, so they are dimmed here to match.
    // alpha and shade (grey level 0-255) are those of the page's scrim colour.
    private var dimAlpha: CGFloat = 0
    func dim(alpha: CGFloat, shade: CGFloat, sideOnly: Bool) {
        // Turning the dim off always applies: the phone may have been folded or turned since it was turned on.
        if alpha > 0 && sideOnly && view.safeAreaInsets.top > max(view.safeAreaInsets.left, view.safeAreaInsets.right) { return }
        dimAlpha = alpha
        UIView.animate(withDuration: 0.2) {
            self.view.backgroundColor = alpha == 0 ? pageBackground : UIColor { traits in
                var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0
                pageBackground.resolvedColor(with: traits).getRed(&r, green: &g, blue: &b, alpha: nil)
                let mix = { (c: CGFloat) in c * (1 - alpha) + shade / 255 * alpha }
                return UIColor(red: mix(r), green: mix(g), blue: mix(b), alpha: 1)
            }
        }
        setNeedsStatusBarAppearanceUpdate()
    }
    // Only the guide's dark scrim needs light status bar text.
    override var preferredStatusBarStyle: UIStatusBarStyle { dimAlpha > 0.5 ? .lightContent : .default }

    // iPad and the unfolded iPhone Duo (669 pt short side) rotate; every other iPhone (440 pt or less, Duo cover 466 pt) stays portrait.
    // The screen is measured, not the view: a portrait-locked app on the unfolded Duo gets a narrow, pillarboxed view.
    private var largeScreen: Bool {
        if traitCollection.userInterfaceIdiom == .pad { return true }
        guard let size = view.window?.windowScene?.screen.bounds.size else { return false }
        return min(size.width, size.height) >= 600
    }
    private var wasLargeScreen = false
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        guard largeScreen else { return .portrait }
        return traitCollection.userInterfaceIdiom == .pad ? .all : .allButUpsideDown
    }

    // Folding or unfolding always resizes the view, so the allowed orientations are re-read here.
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard largeScreen != wasLargeScreen else { return }
        wasLargeScreen = largeScreen
        if #available(iOS 16.0, *) { setNeedsUpdateOfSupportedInterfaceOrientations() }
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        let baseTop = view.safeAreaInsets.top - additionalSafeAreaInsets.top
        // iPhone Mirroring can report only the small status inset despite showing the camera island.
        // Not on iPhone Duo: its cover keeps the camera and clock in a side inset, its inner screen is large.
        let islandPhone = !largeScreen && view.safeAreaInsets.left == 0 && view.safeAreaInsets.right == 0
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
        let top = bridge.view.topAnchor.constraint(equalTo: safeArea.topAnchor)
        if #available(iOS 26.0, *), traitCollection.userInterfaceIdiom == .pad {
            // In a resized iPad window the system's close/minimise buttons sit over the menu button, so start below them.
            top.priority = .defaultHigh
            let belowControls = view.layoutGuide(for: .safeArea(cornerAdaptation: .vertical))
            bridge.view.topAnchor.constraint(greaterThanOrEqualTo: belowControls.topAnchor).isActive = true
        }
        NSLayoutConstraint.activate([
            top,
            // Runs under the home indicator so bottom sheets reach the screen edge; the page pads itself with env(safe-area-inset-bottom).
            bridge.view.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            bridge.view.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
            bridge.view.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor)
        ])
        bridge.didMove(toParent: self)
    }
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
        bridge?.registerPluginInstance(ReviewPlugin())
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
        let alpha = min(1, max(0, call.getDouble("alpha") ?? 0)), shade = min(255, max(0, call.getDouble("shade") ?? 0))
        let sideOnly = call.getBool("sideOnly") ?? false
        DispatchQueue.main.async {
            (self.bridge?.viewController?.view.window?.rootViewController as? SafeAreaViewController)?
                .dim(alpha: alpha, shade: shade, sideOnly: sideOnly)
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

/// Apple's rating prompt. The web app decides when (src/review-prompt.js); iOS may still choose not to show it.
public class ReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ReviewPlugin"
    public let jsName = "Review"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise)
    ]

    @objc func request(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                if #available(iOS 16.0, *) { AppStore.requestReview(in: scene) }
                else { SKStoreReviewController.requestReview(in: scene) }
            }
            call.resolve()
        }
    }
}
