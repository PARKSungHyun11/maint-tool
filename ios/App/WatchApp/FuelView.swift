import SwiftUI
import WatchKit
import WatchCore

/// Turn the Crown on the selected card; the other card is converted from it (iPhone rule: convert from the last edited field).
/// Each card owns its own Crown binding with a fixed range and step. Sharing one binding and swapping its range
/// made watchOS swallow the first Crown turn after every card switch.
/// The metric card follows the phone's density unit (g/cm³ or kg/m³).
struct FuelView: View {
    private enum Field { case metric, pounds }

    /// True while this page is on screen. All pages load at launch, so the Crown is claimed when the page opens.
    var isActive = true
    @EnvironmentObject private var settings: WatchSettings
    @State private var metric: Double = 0.800
    @State private var pounds: Double = 6.68
    @State private var editingPounds = false
    @FocusState private var focus: Field?
    /// Card the user tapped: only that one shows the caret. The Crown is claimed on page open without a caret.
    @State private var tapped: Field?
    /// The Crown turns these raw values; the shown values are rounded from them. Without a `by` step the Crown moves
    /// smoothly instead of jumping several steps per notch, and the scale sets how far one turn goes:
    /// `metricScale` raw units per g/cm³, `poundScale` per lb/US gal (bigger = slower; g/cm³ 10× and lb 8× slower than 1.0.4 by owner request).
    @State private var crownM: Double = 0.800 * 40
    @State private var crownLb: Double = 6.68 * 16
    private var metricScale: Double { kg ? 50.0 / 1000 : 50.0 }
    private let poundScale = 16.0

    private var kg: Bool { settings.densityKgm3 }
    // Fuel rounding is only exact on these grids, so round before converting.
    private var mR: Double { onMetricGrid(metric) }
    /// 0.001 g/cm³ or 0.1 kg/m³.
    private func onMetricGrid(_ v: Double) -> Double { kg ? (v * 10).rounded() / 10 : (v * 1000).rounded() / 1000 }
    private var lbR: Double { (pounds * 100).rounded() / 100 }
    private var mText: String {
        if editingPounds { return kg ? Fuel.kgm3(fromPounds: lbR) : Fuel.gcm3(fromPounds: lbR) }
        return String(format: kg ? "%.1f" : "%.3f", mR)
    }
    private var lbText: String {
        if editingPounds { return String(format: "%.2f", lbR) }
        return kg ? Fuel.pounds(fromKgm3: mR) : Fuel.pounds(fromGcm3: mR)
    }
    private var mRange: ClosedRange<Double> { kg ? 500.0...1000.0 : 0.500...1.000 }
    /// Kept inside what the metric card can show (0.500–1.000 g/cm³ = 4.17–8.35 lb): a wider lb range was
    /// cut back when switching cards (8.40 lb became 8.35).
    private let lbRange: ClosedRange<Double> = 4.18...8.34
    /// Density being shown, in g/cm³, for the fuel-type limit check.
    private var gcm3: Double { editingPounds ? lbR / Fuel.factor : (kg ? mR / 1000 : mR) }
    private var inLimit: Bool { Fuel.inRange(gcm3: gcm3, type: settings.fuelType) }

    var body: some View {
        VStack(spacing: 4) {
            // The Crown's own tick is off here: a click every 0.001 was too busy. The click comes when the
            // second decimal of g/cm³ changes (every 10 kg/m³), like the lb card's 0.01 step.
            card(kg ? "kg/m³" : "g/cm³", mText, field: .metric)
                .digitalCrownRotation($crownM, from: mRange.lowerBound * metricScale, through: mRange.upperBound * metricScale,
                                      sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: false)
            Image(systemName: "arrow.up.arrow.down").font(.system(size: 15, weight: .bold)).foregroundStyle(.primary)
            card("lb/US gal", lbText, field: .pounds)
                .digitalCrownRotation($crownLb, from: lbRange.lowerBound * poundScale, through: lbRange.upperBound * poundScale,
                                      sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: false)
            // Same check as the phone's Fuel tab, for the fuel type chosen on the phone.
            HStack(spacing: 3) {
                if !inLimit { Image(systemName: "exclamationmark.triangle.fill").font(.system(size: 11)) }
                Text(inLimit ? "NORMAL" : "LIMIT OVER").font(.system(size: 12, weight: .semibold))
                Text("· \(Fuel.types[settings.fuelType]?.label ?? "Jet A / A-1")").font(.system(size: 12)).lineLimit(1).minimumScaleFactor(0.7)
            }
            .foregroundStyle(inLimit ? AnyShapeStyle(.secondary) : AnyShapeStyle(Color.danger))
            .padding(.top, 2)
            .accessibilityElement(children: .combine)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
        .padding(.top, 10)
        .screenTitle("FUEL")
        .onAppear {
            if !mRange.contains(metric) { metric = kg ? 800.0 : 0.800 }  // first show with a saved kg/m³ unit
            if isActive { focus = editingPounds ? .pounds : .metric }
            syncCrown()
        }
        // Crown → value, on the 0.001 g/cm³ (0.1 kg/m³) and 0.01 lb grids.
        .onChange(of: crownM) { _, raw in metric = onMetricGrid(raw / metricScale) }
        .onChange(of: crownLb) { _, raw in pounds = (raw / poundScale * 100).rounded() / 100 }
        .onChange(of: lbR) { _, _ in if focus == .pounds { WKInterfaceDevice.current().play(.click) } }
        .onChange(of: kg ? Int((mR / 10).rounded(.down)) : Int((mR * 100 + 1e-9).rounded(.down))) { _, _ in
            if focus == .metric { WKInterfaceDevice.current().play(.click) }
        }
        .onChange(of: isActive) { _, active in
            if active { focus = editingPounds ? .pounds : .metric } else { tapped = nil }
        }
        // Whichever card holds the Crown is the one being edited.
        .onChange(of: focus) { _, now in
            guard let now else { return }
            let toPounds = now == .pounds
            guard toPounds != editingPounds else { return }
            // The newly selected card starts at the value it was showing, so nothing jumps.
            if toPounds { pounds = clamp(Double(lbText) ?? pounds, lbRange) }
            else { metric = clamp(Double(mText) ?? metric, mRange) }
            editingPounds = toPounds
            syncCrown()
        }
        // The phone changed the unit: convert the metric value so nothing jumps.
        .onChange(of: settings.densityKgm3) { _, nowKg in
            metric = nowKg ? (metric * 10000).rounded() / 10 : (metric * 10).rounded() / 10000
            syncCrown()
        }
    }

    /// Puts the Crown where the shown values are, after they were set some other way.
    private func syncCrown() { crownM = metric * metricScale; crownLb = pounds * poundScale }

    private func clamp(_ v: Double, _ r: ClosedRange<Double>) -> Double { min(r.upperBound, max(r.lowerBound, v)) }

    private func card(_ unit: String, _ value: String, field: Field) -> some View {
        // Number left, unit right, both sitting on the same baseline.
        HStack(alignment: .firstTextBaseline) {
            Text(value).font(.system(size: 27, weight: .medium).monospacedDigit()).lineLimit(1).minimumScaleFactor(0.6)
            // Blinking caret only after the card is tapped.
            if tapped == field && focus == field { Caret().alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 } }
            Spacer(minLength: 4)
            Text(unit).font(.system(size: 12)).foregroundStyle(.secondary).lineLimit(1)
        }
        // Left inset matches the visible gap above and below the number.
        .frame(maxWidth: .infinity).padding(.vertical, 8).padding(.leading, 14).padding(.trailing, 10)
        // Both cards look the same; tapping one makes the Crown turn it.
        .background(Color(white: 0.2), in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.accentOrange, lineWidth: 1))
        .contentShape(RoundedRectangle(cornerRadius: 12))
        .focusable()
        .focusEffectDisabled()
        .focused($focus, equals: field)
        .onTapGesture { focus = field; tapped = field }
        .accessibilityAddTraits(.isButton)
    }
}

/// Text-field style caret: orange bar that blinks while its card is selected.
private struct Caret: View {
    @State private var on = true
    var body: some View {
        RoundedRectangle(cornerRadius: 1).fill(Color.accentOrange)
            .frame(width: 2, height: 22)
            .opacity(on ? 1 : 0.15)
            .padding(.leading, -6)
            .onAppear { withAnimation(.easeInOut(duration: 0.5).repeatForever()) { on = false } }
            .accessibilityHidden(true)
    }
}
