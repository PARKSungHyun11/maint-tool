import SwiftUI

/// Space between calculator keys.
let keyGap: CGFloat = 3

/// Layout of the TIME page: chain over the number (right-aligned), then a 4-column keypad
/// of `rows` rows in calculator-app proportions; leftover height stays above the keypad.
struct CalcScreen<Keys: View>: View {
    let title: String
    let main: String, chain: String, isPlaceholder: Bool, isNegative: Bool
    let hint: String?  // small, left of the number
    let rows: Int
    @ViewBuilder let keys: (_ w: CGFloat, _ h: CGFloat) -> Keys

    var body: some View {
        VStack(alignment: .trailing, spacing: 0) {
            Text(chain.isEmpty ? " " : chain).font(.system(size: watchSize(13))).foregroundStyle(.secondary)
                .lineLimit(1).truncationMode(.head)
            HStack(spacing: 0) {
                if let hint { Text(hint).font(.system(size: watchSize(13), weight: .semibold).monospacedDigit()).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.7) }
                Spacer(minLength: 4)
                Text(main)
                    .font(.system(size: watchSize(30), weight: .medium).monospacedDigit())
                    .foregroundStyle(isPlaceholder ? AnyShapeStyle(.secondary) : isNegative ? AnyShapeStyle(Color.danger) : AnyShapeStyle(.primary))
                    .minimumScaleFactor(0.5).lineLimit(1).layoutPriority(1)
            }
            GeometryReader { geo in
                let g = keyGap, n = CGFloat(rows)
                let w = (geo.size.width - g * 3) / 4
                let h = min((geo.size.height - g * (n - 1)) / n, w * 0.95)
                VStack(spacing: 0) { Spacer(minLength: 0); keys(w, h) }
            }
        }
        // Side and bottom insets keep the corner keys clear of the rounded screen on 42/46mm;
        // the top pulls the display into the empty band under the title row to give the keys the height.
        .padding(.top, -24)
        .padding(.horizontal, 6)
        .padding(.bottom, 13)
        .ignoresSafeArea(edges: .bottom)
        .screenTitle(title)
    }
}

/// No touch-down effect: a horizontal pan can begin on any key.
private struct KeyButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label }
}

enum KeyStyle { case plain, accentText, outlined, filled }

struct CalcKey: View {
    let label: String
    let width: CGFloat, height: CGFloat
    var style: KeyStyle = .plain
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            KeyFace(label: label, width: width, height: height, style: style)
                .contentShape(Rectangle().inset(by: -1))
        }
        .buttonStyle(KeyButtonStyle())
        .accessibilityLabel(label == "⌫" ? "Delete" : label == "AC" ? "All clear" : label)
    }
}

/// Shared by the key and its scaled preview.
struct KeyFace: View {
    let label: String
    let width: CGFloat, height: CGFloat
    var style: KeyStyle = .plain


    var body: some View {
        let fill = style == .filled ? Color.accentOrange : Color.keyGray
        Group {
            if label == "⌫" { Image(systemName: "delete.left").font(.system(size: watchSize(20), weight: .medium)) }
            // − + = are thin glyphs, so they get a larger size; they sit on the math axis about 2pt
            // below the line centre, so they are lifted to the key's centre (measured on 46mm).
            else if "−+=".contains(label) { Text(label).font(.system(size: watchSize(27), weight: .medium)).offset(y: -watchSize(1.9)) }
            else { Text(label).font(.system(size: watchSize(label.count > 1 ? 18 : 22), weight: .medium)) }
        }
        .foregroundStyle(style == .plain ? Color.primary : style == .filled ? Color.onAccentOrange : Color.accentOrange)
        .lineLimit(1).minimumScaleFactor(0.9)
        .frame(width: width, height: height)
        .background(fill, in: Capsule(style: .continuous))
        .overlay { if style == .outlined { Capsule(style: .continuous).strokeBorder(Color.accentOrange, lineWidth: 1.5) } }
    }
}
