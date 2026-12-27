import Foundation

/// Local changes survive repeated phone snapshots. A changed phone basis wins.
public struct WatchDateBasis {
    private let store: UserDefaults
    private let selection = "watch.basis"
    private let lastPhone = "watch.phoneBasis"

    public init(store: UserDefaults) {
        self.store = store
        // Before watch editing existed, the saved value was always the phone's value.
        if store.string(forKey: lastPhone) == nil, let saved = store.string(forKey: selection) {
            store.set(saved, forKey: lastPhone)
        }
    }

    public var isUTC: Bool { store.string(forKey: selection) != "LOCAL" }

    public func select(utc: Bool) {
        store.set(utc ? "UTC" : "LOCAL", forKey: selection)
        if store.string(forKey: lastPhone) == nil { store.set("UTC", forKey: lastPhone) }
    }

    public func receive(_ basis: String, change: String? = nil) {
        guard basis == "UTC" || basis == "LOCAL" else { return }
        let event = change.flatMap { UUID(uuidString: $0)?.uuidString }
        let changed = event != nil && event != store.string(forKey: "watch.phoneChange")
        guard changed || basis != store.string(forKey: lastPhone) else { return }
        if let event { store.set(event, forKey: "watch.phoneChange") }
        store.set(basis, forKey: lastPhone)
        select(utc: basis == "UTC")
    }
}
