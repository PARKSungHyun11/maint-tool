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
