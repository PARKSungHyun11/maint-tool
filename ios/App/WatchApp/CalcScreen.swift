import SwiftUI

/// Space between calculator keys.
let keyGap: CGFloat = 3

/// Layout of the TIME page: chain over the number (right-aligned), then a 4-column keypad
/// of `rows` rows in calculator-app proportions; leftover height stays above the keypad.
struct CalcScreen<Keys: View>: View {
    let title: String
    let main: String, chain: String, isPlaceholder: Bool, isNegative: Bool
    let rows: Int
    @ViewBuilder let keys: (_ w: CGFloat, _ h: CGFloat) -> Keys

    var body: some View {
        VStack(alignment: .trailing, spacing: 0) {
            Text(chain.isEmpty ? " " : chain).font(.system(size: 12)).foregroundStyle(.secondary)
                .lineLimit(1).truncationMode(.head)
            HStack(spacing: 0) {
                Spacer(minLength: 0)
                Text(main)
                    .font(.system(size: 29, weight: .medium).monospacedDigit())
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
        .padding(.top, -22)
        .padding(.horizontal, 6)
        .padding(.bottom, 14)
        .ignoresSafeArea(edges: .bottom)
        .screenTitle(title)
    }
}

/// Reports the button's pressed state; the key draws its own pop.
struct PressReporter: ButtonStyle {
    let onPress: (Bool) -> Void
    func makeBody(configuration c: Configuration) -> some View {
        c.label.onChange(of: c.isPressed) { _, p in onPress(p) }
    }
}

enum KeyStyle { case plain, accentText, outlined, filled }

/// One calculator key; ⌫ draws the delete symbol. It only reports press and release (`onPress`);
/// the enlarged bubble is drawn by the keypad in one layer above every key, so no neighbour can cut into it.
/// The tap also reports a press, because a paged watch app reports the pressed state late or not at all for quick taps.
struct CalcKey: View {
    let label: String
    let width: CGFloat, height: CGFloat
    var style: KeyStyle = .plain
    var onPress: (Bool) -> Void = { _ in }
    let action: () -> Void
    @State private var pressed = false
    @State private var flash = false

    var body: some View {
        Button {
            action()
            flash = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { flash = false }
        } label: {
            KeyFace(label: label, width: width, height: height, style: style)
                .contentShape(Rectangle().inset(by: -1))
        }
        .buttonStyle(PressReporter { if !$0 { pressed = false } })
        // Touch-down straight from the finger: a Button inside the paged TabView reports its pressed state
        // only after a short delay, which made the bubble lag behind the touch.
        .simultaneousGesture(DragGesture(minimumDistance: 0)
            .onChanged { _ in if !pressed { pressed = true } }
            .onEnded { _ in pressed = false })
        .onChange(of: pressed || flash) { _, p in onPress(p) }
        .accessibilityLabel(label == "⌫" ? "Delete" : label == "AC" ? "All clear" : label)
    }
}

/// A key's look; `lit` is the lighter fill of the pressed bubble.
struct KeyFace: View {
    let label: String
    let width: CGFloat, height: CGFloat
    var style: KeyStyle = .plain
    var lit = false

    var body: some View {
        let fill: Color = style == .filled ? (lit ? Color(red: 0.98, green: 0.55, blue: 0.33) : Color.accentOrange)
                                           : (lit ? Color(white: 0.54) : Color.keyGray)
        Group {
            if label == "⌫" { Image(systemName: "delete.left").font(.system(size: 18, weight: .medium)) }
            // − + = are thin glyphs, so they get a larger size; they sit on the math axis about 2pt
            // below the line centre, so they are lifted to the key's centre (measured on 46mm).
            else if "−+=".contains(label) { Text(label).font(.system(size: 25, weight: .medium)).offset(y: -1.9) }
            else { Text(label).font(.system(size: label.count > 1 ? 16 : 20, weight: .medium)) }
        }
        .foregroundStyle(style == .plain || lit && style != .filled ? Color.primary : style == .filled ? Color.white : Color.accentOrange)
        .frame(width: width, height: height)
        .background(fill, in: Capsule(style: .continuous))
        .overlay { if style == .outlined && !lit { Capsule(style: .continuous).strokeBorder(Color.accentOrange, lineWidth: 1.5) } }
    }
}
