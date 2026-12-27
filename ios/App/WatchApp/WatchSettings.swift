import Foundation
import WatchConnectivity
import WatchCore

/// Settings synced from the iPhone (aircraftTimeDateBasis, maintTimerSelectedTz/TzMode,
/// maintToolCalculatorSettingsV1). Defaults apply until the iPhone sends them.
@MainActor
final class WatchSettings: NSObject, ObservableObject, WCSessionDelegate {
    private let store = UserDefaults.standard
    private let basis = WatchDateBasis(store: .standard)
    @Published private(set) var basisIsUTC: Bool
    @Published var tzIdentifier: String
    @Published var tzLabel: String
    @Published var nefMoiDays: Int  // -1 = cleared on the phone (shows "-"); the phone app starts at 240 again
    @Published var nefMoiName: String
    @Published var densityKgm3: Bool
    @Published var fuelType: String

    override init() {
        basisIsUTC = basis.isUTC
        tzIdentifier = store.string(forKey: "watch.tz") ?? "auto"
        tzLabel = store.string(forKey: "watch.tzLabel") ?? ""
        let days = store.object(forKey: "watch.nefMoiDays") as? Int ?? DueDate.nefMoiDefault
        nefMoiDays = (-1...9999).contains(days) ? days : DueDate.nefMoiDefault
        nefMoiName = store.string(forKey: "watch.nefMoiName") ?? "NEF·MOI"
        densityKgm3 = store.string(forKey: "watch.densityUnit") == "kgm3"
        let ft = store.string(forKey: "watch.fuelType") ?? "jeta"
        fuelType = Fuel.types[ft] == nil ? "jeta" : ft
        super.init()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    var localZone: TimeZone {
        tzIdentifier == "auto" ? .current : (TimeZone(identifier: tzIdentifier) ?? .current)
    }
    var basisZone: TimeZone { basisIsUTC ? TimeZone(identifier: "UTC")! : localZone }
    /// Automatic mode follows the watch even when the phone is offline.
    var localLabel: String {
        if tzIdentifier != "auto", !tzLabel.isEmpty { return tzLabel }
        if localZone.identifier == "Asia/Seoul" { return "KST" }
        let a = localZone.abbreviation() ?? ""
        return a.isEmpty || (a.hasPrefix("GMT") && a != "GMT") ? "LOCAL" : a
    }


    func selectBasis(utc: Bool) {
        basis.select(utc: utc)
        basisIsUTC = basis.isUTC
    }

    func apply(_ c: [String: Any]) {
        if let b = c["basis"] as? String {
            basis.receive(b, change: c["basisChange"] as? String)
            if basisIsUTC != basis.isUTC { basisIsUTC = basis.isUTC }
        }
        // Accept a label only together with its matching manual zone.
        if let t = c["tz"] as? String {
            if t == "auto" || TimeZone(identifier: t) != nil {
                tzIdentifier = t; store.set(t, forKey: "watch.tz")
                let label = c["tzLabel"] as? String ?? ""
                tzLabel = t != "auto" && label.count <= 12 ? label : ""
                store.set(tzLabel, forKey: "watch.tzLabel")
            }
        }
        if let u = c["densityUnit"] as? String, u == "gcm3" || u == "kgm3" { densityKgm3 = u == "kgm3"; store.set(u, forKey: "watch.densityUnit") }
        if let f = c["fuelType"] as? String, Fuel.types[f] != nil { fuelType = f; store.set(f, forKey: "watch.fuelType") }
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
