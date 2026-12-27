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
    @State private var reading = FuelReading.metric(0.800)
    @State private var selected: Field = .metric
    @FocusState private var focus: Field?
    /// Card the user tapped: only that one shows the caret. The Crown is claimed on page open without a caret.
    @State private var tapped: Field?
    /// The Crown turns these raw values; the shown values are rounded from them. Without a `by` step the Crown moves
    /// smoothly instead of jumping several steps per notch, and the scale sets how far one turn goes:
    /// `metricScale` raw units per g/cm³, `poundScale` per lb/US gal (bigger = slower; g/cm³ 10× and lb 8× slower than 1.0.4 by owner request).
    private static let gramScale = 50.0
    private static let poundScale = 16.0
    @State private var crownM = 0.800 * FuelView.gramScale
    @State private var crownLb = 6.68 * FuelView.poundScale
    private var kg: Bool { settings.densityKgm3 }
    private var mText: String { reading.metricText(kg: kg) }
    private var lbText: String { reading.poundText }
    private var inLimit: Bool { Fuel.inRange(gcm3: reading.density, type: settings.fuelType) }
    private let lbRange = 4.18...8.34

    // Programmatic focus changes only seed the dials. Only a Crown write on a new
    // displayed step takes ownership of the conversion.
    private var metricDial: Binding<Double> {
        Binding(get: { crownM }, set: { raw in
            guard isActive, focus == .metric else { return }
            crownM = raw
            let grid = kg ? 10000.0 : 1000.0
            let g = (raw / Self.gramScale * grid).rounded() / grid
            let next = FuelReading.metric(g)
            guard next.metricText(kg: kg) != mText else { return }
            if floor(g * 100 + 1e-9) != floor(reading.density * 100 + 1e-9) {
                WKInterfaceDevice.current().play(.click)
            }
            reading = next
        })
    }

    private var poundDial: Binding<Double> {
        Binding(get: { crownLb }, set: { raw in
            guard isActive, focus == .pounds else { return }
            crownLb = raw
            let next = FuelReading.pounds((raw / Self.poundScale * 100).rounded() / 100)
            guard next.poundText != lbText else { return }
            reading = next
            WKInterfaceDevice.current().play(.click)
        })
    }

    var body: some View {
        VStack(spacing: 4) {
            // The Crown's own tick is off here: a click every 0.001 was too busy. The click comes when the
            // second decimal of g/cm³ changes (every 10 kg/m³), like the lb card's 0.01 step.
            card(kg ? "kg/m³" : "g/cm³", mText, field: .metric)
                .digitalCrownRotation(metricDial, from: 0.5 * Self.gramScale, through: Self.gramScale,
                                      sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: false)
            Image(systemName: "arrow.up.arrow.down").font(.system(size: watchSize(16), weight: .bold)).foregroundStyle(.primary)
            card("lb/US gal", lbText, field: .pounds)
                .digitalCrownRotation(poundDial, from: lbRange.lowerBound * Self.poundScale, through: lbRange.upperBound * Self.poundScale,
                                      sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: false)
            // Same check as the phone's Fuel tab, for the fuel type chosen on the phone.
            HStack(spacing: 3) {
                if !inLimit { Image(systemName: "exclamationmark.triangle.fill").font(.system(size: watchSize(12))) }
                Text(inLimit ? "IN RANGE" : "OUTSIDE").font(.system(size: watchSize(12), weight: .semibold))
                Text("· \(Fuel.types[settings.fuelType]?.label ?? "Jet A / A-1")").font(.system(size: watchSize(12))).lineLimit(1).minimumScaleFactor(0.7)
            }
            .lineLimit(1).minimumScaleFactor(0.75)
            .foregroundStyle(inLimit ? AnyShapeStyle(.secondary) : AnyShapeStyle(Color.danger))
            .padding(.top, 2)
            .accessibilityElement(children: .combine)
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
        .padding(.top, -8)
        .screenTitle("FUEL")
        .onAppear { syncCrown(); if isActive { focus = selected } }
        .onChange(of: isActive) { _, active in
            if active { syncCrown(); focus = selected } else { tapped = nil; focus = nil }
        }
        .onChange(of: focus) { _, now in
            guard let now, now != selected else { return }
            selected = now
            syncCrown()
        }
        .onChange(of: kg) { _, _ in syncCrown() }
    }

    private func syncCrown() {
        let metric = Double(mText).map { kg ? $0 / 1000 : $0 } ?? reading.density
        crownM = metric * Self.gramScale
        let lb = Double(lbText) ?? reading.density * Fuel.factor
        crownLb = min(lbRange.upperBound, max(lbRange.lowerBound, lb)) * Self.poundScale
    }

    private func card(_ unit: String, _ value: String, field: Field) -> some View {
        // Number left, unit right, both sitting on the same baseline.
        HStack(alignment: .firstTextBaseline, spacing: 2) {
            Text(value).font(.system(size: watchSize(27), weight: .medium).monospacedDigit()).lineLimit(1).minimumScaleFactor(0.6)
            // Blinking caret only after the card is tapped.
            if tapped == field && focus == field { Caret().alignmentGuide(.firstTextBaseline) { $0[.bottom] - 1 } }
            Spacer(minLength: 4)
            Text(unit).layoutPriority(1).font(.system(size: watchSize(12))).foregroundStyle(.secondary).lineLimit(1)
        }
        // Left inset matches the visible gap above and below the number.
        .frame(maxWidth: .infinity).padding(.vertical, 8).padding(.leading, 14).padding(.trailing, 10)
        // Both cards look the same; tapping one makes the Crown turn it.
        .background(Color(white: 0.2), in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.accentOrange, lineWidth: focus == field ? 2 : 1))
        .contentShape(RoundedRectangle(cornerRadius: 12))
        .focusable()
        .focusEffectDisabled()
        .focused($focus, equals: field)
        .onTapGesture { focus = field; tapped = field }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(unit))
        .accessibilityValue(Text(value))
        .accessibilityAddTraits(.isButton)
        .accessibilityAddTraits(selected == field ? .isSelected : [])
        .accessibilityAction { focus = field; tapped = field }
        .accessibilityAdjustableAction { direction in
            let delta: Double
            switch direction {
            case .increment: delta = 1
            case .decrement: delta = -1
            @unknown default: return
            }
            guard isActive else { return }
            focus = field
            selected = field
            tapped = field
            if field == .metric {
                let grid = kg ? 10000.0 : 1000.0
                let next = ((reading.density * grid).rounded() + delta) / grid
                reading = .metric(min(1, max(0.5, next)))
            } else {
                let next = (((Double(lbText) ?? 0) * 100).rounded() + delta) / 100
                reading = .pounds(min(lbRange.upperBound, max(lbRange.lowerBound, next)))
            }
            syncCrown()
        }
    }
}

/// Text-field style caret: orange bar that blinks while its card is selected.
private struct Caret: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var on = true
    var body: some View {
        RoundedRectangle(cornerRadius: 1).fill(Color.accentOrange)
            .frame(width: 2, height: 22)
            .opacity(on ? 1 : 0.15)
            .padding(.leading, -1)
            .onAppear { if reduceMotion { return }; withAnimation(.easeInOut(duration: 0.5).repeatForever()) { on = false } }
            .accessibilityHidden(true)
    }
}
