import Foundation

public enum Fuel {
    /// 1 US gal = 3.785411784 L, 1 lb = 0.45359237 kg (same as FUEL_DENSITY_FACTOR in lib/core.js).
    public static let factor = 3.785411784 / 0.45359237

    public static func pounds(fromGcm3 g: Double) -> String { fixed(g * factor, 2) }
    public static func gcm3(fromPounds lb: Double) -> String { fixed(lb / factor, 3) }
    /// Same as JS toGcm3 (n / 1000) then × factor.
    public static func pounds(fromKgm3 k: Double) -> String { fixed(k / 1000 * factor, 2) }
    /// Same as JS fromGcm3ToUnit(lb / factor, "kgm3"): × 1000, one decimal.
    public static func kgm3(fromPounds lb: Double) -> String { fixed(lb / factor * 1000, 1) }

    /// Same as FUEL_TYPES in lib/core.js (g/cm³ limits).
    public static let types: [String: (label: String, min: Double, max: Double)] = [
        "jeta": ("Jet A / A-1", 0.775, 0.840),
        "jetb": ("Jet B", 0.751, 0.802),
        "jp5": ("JP-5", 0.788, 0.845),
    ]
    /// Use the original input, even when a converted display rounds to the limit.
    public static func inRange(gcm3: Double, type: String) -> Bool {
        let r = types[type] ?? types["jeta"]!
        return gcm3 >= r.min && gcm3 <= r.max
    }

    /// Rounds the shortest decimal representation half-up (Decimal(Double) is not the exact binary value).
    /// Matches JS toFixed except on short-decimal ties such as 2.675; safe here because the factor
    /// products (g × factor, lb ÷ factor with Crown-rounded inputs) never land on such a tie,
    /// which the fuel fixtures confirm. Do not reuse for arbitrary values.
    private static func fixed(_ x: Double, _ digits: Int) -> String {
        var exact = Decimal(x), rounded = Decimal()
        NSDecimalRound(&rounded, &exact, digits, .plain)
        return String(format: "%.\(digits)f", NSDecimalNumber(decimal: rounded).doubleValue)
    }
}

/// Only an actual edit changes the source. Moving focus never round-trips a displayed value.
public enum FuelReading: Equatable {
    case metric(Double) // g/cm³, even when displayed in kg/m³
    case pounds(Double)

    public var density: Double {
        switch self {
        case .metric(let g): return g
        case .pounds(let lb): return lb / Fuel.factor
        }
    }

    public func metricText(kg: Bool) -> String {
        switch self {
        case .metric(let g): return kg ? String(format: "%.1f", g * 1000) : String(format: "%.3f", g)
        case .pounds(let lb): return kg ? Fuel.kgm3(fromPounds: lb) : Fuel.gcm3(fromPounds: lb)
        }
    }

    public var poundText: String {
        switch self {
        case .metric(let g): return Fuel.pounds(fromGcm3: g)
        case .pounds(let lb): return String(format: "%.2f", lb)
        }
    }
}
