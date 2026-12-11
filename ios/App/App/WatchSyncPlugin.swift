import Capacitor
import WatchConnectivity

/// Sends the settings the watch shares with the phone. The latest context wins, and the
/// watch receives it the next time it wakes. A call before activation is sent once activation completes.
@objc(WatchSyncPlugin)
public class WatchSyncPlugin: CAPPlugin, CAPBridgedPlugin, WCSessionDelegate {
    public let identifier = "WatchSyncPlugin"
    public let jsName = "WatchSync"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
    ]
    private var pending: [String: Any]?

    public override func load() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    @objc func update(_ call: CAPPluginCall) {
        let ctx: [String: Any] = [
            "basis": call.getString("basis") == "LOCAL" ? "LOCAL" : "UTC",
            "tz": call.getString("tz") ?? "auto",
            "tzLabel": call.getString("tzLabel") ?? "",
            "nefMoiDays": call.getInt("nefMoiDays") ?? 240,  // -1 = cleared on the phone
            "nefMoiName": call.getString("nefMoiName") ?? "NEF·MOI",
            "densityUnit": call.getString("densityUnit") == "kgm3" ? "kgm3" : "gcm3",
            "fuelType": ["jeta", "jetb", "jp5"].contains(call.getString("fuelType") ?? "") ? call.getString("fuelType")! : "jeta",  // keys of FUEL_TYPES
        ]
        DispatchQueue.main.async { self.pending = ctx; self.flush() }  // pending is only touched on main
        call.resolve()
    }

    /// Whether a watch is paired and whether this app is on it (false until the session activates).
    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let s = WCSession.isSupported() ? WCSession.default : nil
            let ready = s?.activationState == .activated
            call.resolve(["paired": ready && s!.isPaired, "installed": ready && s!.isWatchAppInstalled])
        }
    }

    private func flush() {
        guard WCSession.isSupported(), let ctx = pending else { return }
        let s = WCSession.default
        guard s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
        if (try? s.updateApplicationContext(ctx)) != nil { pending = nil }  // keep it for the next try on failure
    }

    public func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { self.flush() }
    }
    /// The watch app is often installed after the phone already sent: send what is waiting.
    public func sessionWatchStateDidChange(_ session: WCSession) {
        DispatchQueue.main.async { self.flush() }
    }
    public func sessionDidBecomeInactive(_ session: WCSession) {}
    public func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }
}
