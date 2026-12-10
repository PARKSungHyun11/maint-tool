import Foundation
import WatchConnectivity
import WatchCore

/// Settings synced from the iPhone (aircraftTimeDateBasis, maintTimerSelectedTz/TzMode,
/// maintToolCalculatorSettingsV1). Defaults apply until the iPhone sends them.
@MainActor
final class WatchSettings: NSObject, ObservableObject, WCSessionDelegate {
    private let store = UserDefaults.standard
    @Published var basisIsUTC: Bool
    @Published var tzIdentifier: String
    @Published var tzLabel: String
    @Published var nefMoiDays: Int  // -1 = cleared on the phone (shows "-"); the phone app starts at 240 again
    @Published var nefMoiName: String
    @Published var densityKgm3: Bool

    override init() {
        basisIsUTC = (store.string(forKey: "watch.basis") ?? "UTC") != "LOCAL"
        tzIdentifier = store.string(forKey: "watch.tz") ?? "auto"
        tzLabel = store.string(forKey: "watch.tzLabel") ?? ""
        let days = store.object(forKey: "watch.nefMoiDays") as? Int ?? DueDate.nefMoiDefault
        nefMoiDays = (-1...9999).contains(days) ? days : DueDate.nefMoiDefault
        nefMoiName = store.string(forKey: "watch.nefMoiName") ?? "NEF·MOI"
        densityKgm3 = store.string(forKey: "watch.densityUnit") == "kgm3"
        super.init()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    var localZone: TimeZone {
        tzIdentifier == "auto" ? .current : (TimeZone(identifier: tzIdentifier) ?? .current)
    }
    var basisZone: TimeZone { basisIsUTC ? TimeZone(identifier: "UTC")! : localZone }
    /// Phone's label once synced; before that the system abbreviation, or LOCAL where it is only "GMT+9"-style.
    var localLabel: String {
        if !tzLabel.isEmpty { return tzLabel }
        let a = localZone.abbreviation() ?? ""
        return a.isEmpty || (a.hasPrefix("GMT") && a != "GMT") ? "LOCAL" : a
    }

    /// Tapped on the watch; kept until the phone's own basis changes.
    func setBasis(utc: Bool) { basisIsUTC = utc; store.set(utc ? "UTC" : "LOCAL", forKey: "watch.basis") }

    func apply(_ c: [String: Any]) {
        // The same context is re-delivered on every launch: only a basis the phone actually changed
        // replaces what was picked on the watch.
        if let b = c["basis"] as? String, b != store.string(forKey: "watch.phoneBasis") {
            store.set(b, forKey: "watch.phoneBasis"); basisIsUTC = b != "LOCAL"; store.set(b, forKey: "watch.basis")
        }
        // The label belongs to the zone: drop both if the iPhone sent a zone this watch does not know.
        if let t = c["tz"] as? String {
            if t == "auto" || TimeZone(identifier: t) != nil {
                tzIdentifier = t; store.set(t, forKey: "watch.tz")
                if let l = c["tzLabel"] as? String { tzLabel = l; store.set(l, forKey: "watch.tzLabel") }
            }
        } else if let l = c["tzLabel"] as? String { tzLabel = l; store.set(l, forKey: "watch.tzLabel") }
        if let u = c["densityUnit"] as? String, u == "gcm3" || u == "kgm3" { densityKgm3 = u == "kgm3"; store.set(u, forKey: "watch.densityUnit") }
        if let d = c["nefMoiDays"] as? Int, (-1...9999).contains(d) { nefMoiDays = d; store.set(d, forKey: "watch.nefMoiDays") }
        if let n = c["nefMoiName"] as? String, !n.isEmpty, n.count <= 18 { nefMoiName = n; store.set(n, forKey: "watch.nefMoiName") }
    }

    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        let context = session.receivedApplicationContext
        Task { @MainActor in self.apply(context) }
    }
    nonisolated func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) {
        Task { @MainActor in self.apply(context) }
    }
}
