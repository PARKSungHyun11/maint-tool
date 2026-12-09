import SwiftUI
import WatchCore

/// Turn the Crown on the selected card; the other card is converted from it (iPhone rule: convert from the last edited field).
/// One Crown value whose meaning follows the selected card, so the Crown never swaps bindings.
/// The metric card follows the phone's density unit (g/cm³ or kg/m³).
struct FuelView: View {
    @EnvironmentObject private var settings: WatchSettings
    @State private var value: Double = 0.800
    @State private var editingPounds = false
    @FocusState private var focused: Bool

    private var kg: Bool { settings.densityKgm3 }
    // Fuel rounding is only exact on these grids, so round before converting.
    private var mR: Double { kg ? (value * 10).rounded() / 10 : (value * 1000).rounded() / 1000 }
    private var lbR: Double { (value * 100).rounded() / 100 }
    private var mText: String {
        if editingPounds { return kg ? Fuel.kgm3(fromPounds: lbR) : Fuel.gcm3(fromPounds: lbR) }
        return String(format: kg ? "%.1f" : "%.3f", mR)
    }
    private var lbText: String {
        if editingPounds { return String(format: "%.2f", lbR) }
        return kg ? Fuel.pounds(fromKgm3: mR) : Fuel.pounds(fromGcm3: mR)
    }
    private var mRange: ClosedRange<Double> { kg ? 500.0...1000.0 : 0.500...1.000 }
    private let lbRange: ClosedRange<Double> = 4.00...8.40

    var body: some View {
        VStack(spacing: 4) {
            card(kg ? "kg/m³" : "g/cm³", mText) { switchTo(pounds: false) }
            Image(systemName: "arrow.up.arrow.down").font(.system(size: 14, weight: .bold)).foregroundStyle(.primary)
            card("lb/US gal", lbText) { switchTo(pounds: true) }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
        .padding(.top, 10)
        .screenTitle("FUEL DENSITY")
        .focusable().focused($focused)
        .digitalCrownRotation($value,
                              from: (editingPounds ? lbRange : mRange).lowerBound, through: (editingPounds ? lbRange : mRange).upperBound,
                              by: editingPounds ? 0.01 : (kg ? 0.1 : 0.001), sensitivity: .low, isContinuous: false)
        .onAppear {
            focused = true
            if !editingPounds, !mRange.contains(value) { value = kg ? 800.0 : 0.800 }  // first show with a saved kg/m³ unit
        }
        // The phone changed the unit: re-seed the Crown from the shown text so nothing jumps.
        .onChange(of: settings.densityKgm3) { _, nowKg in
            if !editingPounds { value = nowKg ? (value * 10000).rounded() / 10 : (value * 10).rounded() / 10000 }
        }
    }

    /// The newly selected card starts at the value it was showing.
    private func switchTo(pounds: Bool) {
        guard pounds != editingPounds else { focused = true; return }
        let shown = Double(pounds ? lbText : mText) ?? value
        let range = pounds ? lbRange : mRange
        value = min(range.upperBound, max(range.lowerBound, shown))
        editingPounds = pounds
        focused = true
    }

    private func card(_ unit: String, _ value: String, onTap: @escaping () -> Void) -> some View {
        Button(action: onTap) {
            // Number left, vertically centred; unit in the bottom-right corner.
            HStack(alignment: .center) {
                Text(value).font(.system(size: 26, weight: .medium).monospacedDigit()).lineLimit(1).minimumScaleFactor(0.6)
                Spacer(minLength: 4)
            }
            // Left inset matches the visible gap above and below the number.
            .frame(maxWidth: .infinity).padding(.vertical, 8).padding(.leading, 14).padding(.trailing, 8)
            .overlay(alignment: .bottomTrailing) { Text(unit).font(.system(size: 11)).foregroundStyle(.secondary).padding(6) }
            // Both cards look the same; tapping one makes the Crown turn it.
            .background(Color(white: 0.2), in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.accentOrange, lineWidth: 1))
        }
        .buttonStyle(.plain)
    }
}
