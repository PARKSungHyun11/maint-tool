import SwiftUI
import WatchCore

struct TimeView: View {
    @State private var state = TimeCalcState()
    @State private var pop: Pop?      // last key pressed; kept after release so its bubble can shrink away
    @State private var popOn = false
    @State private var popAt = Date.distantPast   // when the current bubble appeared

    /// The pressed key's bubble. Drawn once over the whole keypad, so it always stays a full pill on top.
    struct Pop: Equatable { let label: String, style: KeyStyle, row: Int, col: Int, tall: Bool }

    var body: some View {
        let d = TimeCalc.display(state)
        let g = keyGap
        CalcScreen(title: "TIME", main: d.main, chain: d.chain, isPlaceholder: d.isPlaceholder, isNegative: d.isNegative, rows: 4) { w, h in
            HStack(alignment: .top, spacing: g) {
                VStack(spacing: g) {
                    ForEach(Array([[7, 8, 9], [4, 5, 6], [1, 2, 3]].enumerated()), id: \.offset) { r, row in
                        HStack(spacing: g) {
                            ForEach(Array(row.enumerated()), id: \.offset) { c, n in key("\(n)", .digit(n), w, h, at: (r, c)) }
                        }
                    }
                    HStack(spacing: g) {
                        key("AC", .clear, w, h, .outlined, at: (3, 0)); key("0", .digit(0), w, h, at: (3, 1)); key("⌫", .back, w, h, .accentText, at: (3, 2))
                    }
                }
                VStack(spacing: g) {
                    key("−", .minus, w, h, at: (0, 3)); key("+", .plus, w, h, at: (1, 3))
                    key("=", .equals, w, h, .filled, at: (2, 3), tall: true)
                }
            }
            .overlay(alignment: .topLeading) { bubble(w, h, g) }
        }
    }

    /// Grows once from the key to ~1.5x (ease-out, no bounce) and shrinks back on release. It keeps the keypad's
    /// outer edges like the system Calculator: top row grows down, bottom row up, edge columns inward.
    @ViewBuilder private func bubble(_ w: CGFloat, _ h: CGFloat, _ g: CGFloat) -> some View {
        if let p = pop {
            let kh = p.tall ? h * 2 + g : h
            KeyFace(label: p.label, width: w, height: kh, style: p.style, lit: true)
                .scaleEffect(popOn ? min(1.5, (kh + 18) / kh) : 1,
                             anchor: UnitPoint(x: p.col == 0 ? 0 : p.col == 3 ? 1 : 0.5,
                                               y: p.row == 0 ? 0 : p.row + (p.tall ? 1 : 0) == 3 ? 1 : 0.5))
                .opacity(popOn ? 1 : 0)
                .offset(x: CGFloat(p.col) * (w + g), y: CGFloat(p.row) * (h + g))
                .allowsHitTesting(false)
                .accessibilityHidden(true)
                .id(popAt)   // one view per press
        }
    }

    private func key(_ label: String, _ k: TimeKey, _ w: CGFloat, _ h: CGFloat, _ style: KeyStyle = .plain,
                     at: (Int, Int), tall: Bool = false) -> some View {
        CalcKey(label: label, width: w, height: tall ? h * 2 + keyGap : h, style: style, onPress: { down in
            if down {
                // Move the bubble to this key without animating, then grow it once on the next frame.
                // No animation here: a new press gets a fresh bubble instead of cross-fading the last key's.
                var t = Transaction(); t.disablesAnimations = true
                withTransaction(t) {
                    pop = Pop(label: label, style: style, row: at.0, col: at.1, tall: tall)
                    popOn = false
                    popAt = Date()
                }
                DispatchQueue.main.async { withAnimation(.easeOut(duration: 0.12)) { popOn = true } }
            } else if pop?.label == label {
                // A quick tap still shows the full bubble: keep it at least 0.15 s, then shrink.
                let shownAt = popAt
                let wait = max(0, 0.15 - Date().timeIntervalSince(shownAt))
                DispatchQueue.main.asyncAfter(deadline: .now() + wait) {
                    guard popAt == shownAt else { return }   // a newer key took the bubble
                    withAnimation(.easeOut(duration: 0.15)) { popOn = false }
                }
            }
        }) {
            state = TimeCalc.reduce(state, k)
        }
    }
}
