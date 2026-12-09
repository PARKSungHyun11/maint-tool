import SwiftUI

/// Shared layout of the TIME and REGULAR pages: chain over the number (right-aligned), then a 4-column keypad
/// of `rows` rows in calculator-app proportions; leftover height stays above the keypad.
struct CalcScreen<Keys: View>: View {
    let title: String
    let main: String, chain: String, isPlaceholder: Bool, isNegative: Bool
    let rows: Int
    @ViewBuilder let keys: (_ w: CGFloat, _ h: CGFloat) -> Keys
    static var gap: CGFloat { 3 }

    var body: some View {
        VStack(alignment: .trailing, spacing: 0) {
            Text(chain.isEmpty ? " " : chain).font(.system(size: 11)).foregroundStyle(.secondary)
                .lineLimit(1).truncationMode(.head)
            HStack(spacing: 0) {
                Spacer(minLength: 0)
                Text(main)
                    .font(.system(size: 28, weight: .medium).monospacedDigit())
                    .foregroundStyle(isPlaceholder ? AnyShapeStyle(.secondary) : isNegative ? AnyShapeStyle(Color.red) : AnyShapeStyle(.primary))
                    .minimumScaleFactor(0.5).lineLimit(1).layoutPriority(1)
            }
            GeometryReader { geo in
                let g = Self.gap, n = CGFloat(rows)
                let w = (geo.size.width - g * 3) / 4
                let h = min((geo.size.height - g * (n - 1)) / n, w * 0.95)
                VStack(spacing: 0) { Spacer(minLength: 0); keys(w, h) }
            }
        }
        // Side and bottom insets keep the corner keys clear of the rounded screen on 42/46mm;
        // the top pulls the display into the empty band under the title row to give the keys the height.
        .padding(.top, -22)
        .padding(.horizontal, 6)
        .padding(.bottom, 14)
        .ignoresSafeArea(edges: .bottom)
        .screenTitle(title)
    }
}

enum KeyStyle { case plain, accentText, outlined, filled }

/// One calculator key; ⌫ draws the delete symbol.
struct CalcKey: View {
    let label: String
    let width: CGFloat, height: CGFloat
    var style: KeyStyle = .plain
    let action: () -> Void

    var body: some View {
        let r = height * 0.5
        Button(action: action) {
            Group {
                if label == "⌫" { Image(systemName: "delete.left").font(.system(size: 15, weight: .medium)) }
                else { Text(label).font(.system(size: label.count > 1 ? 13 : 17, weight: .medium)) }
            }
            .foregroundStyle(style == .plain ? Color.primary : style == .filled ? Color.white : Color.accentOrange)
            .frame(width: width, height: height)
            .background(style == .filled ? Color.accentOrange : Color.keyGray, in: RoundedRectangle(cornerRadius: r, style: .continuous))
            .overlay { if style == .outlined { RoundedRectangle(cornerRadius: r, style: .continuous).strokeBorder(Color.accentOrange, lineWidth: 1.5) } }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label == "⌫" ? "Delete" : label == "AC" ? "All clear" : label)
    }
}
