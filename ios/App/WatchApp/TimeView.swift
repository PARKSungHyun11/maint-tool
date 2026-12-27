import SwiftUI
import WatchCore

struct TimeView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var state = TimeCalcState()
    @State private var pop: Pop?

    // Each confirmed tap owns its preview, even for repeated digits.
    struct Pop: Identifiable {
        let id = UUID()
        let label: String, style: KeyStyle, row: Int, col: Int, tall: Bool
    }

    var body: some View {
        let d = TimeCalc.display(state)
        let g = keyGap
        CalcScreen(title: "TIME", main: d.main, chain: d.chain, isPlaceholder: d.isPlaceholder, isNegative: d.isNegative, hint: d.nextDay, rows: 4) { w, h in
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
            .onDisappear { pop = nil }
        }
    }

    @ViewBuilder private func bubble(_ w: CGFloat, _ h: CGFloat, _ g: CGFloat) -> some View {
        if let p = pop {
            let kh = p.tall ? h * 2 + g : h
            let anchor = UnitPoint(x: p.col == 0 ? 0 : p.col == 3 ? 1 : 0.5,
                                   y: p.row == 0 ? 0 : p.tall || p.row == 3 ? 1 : 0.5)
            KeyFace(label: p.label, width: w, height: kh, style: p.style)
                .scaleEffect(reduceMotion ? 1 : min(1.5, (kh + 18) / kh), anchor: anchor)
                .offset(x: CGFloat(p.col) * (w + g), y: CGFloat(p.row) * (h + g))
                .allowsHitTesting(false)
                .accessibilityHidden(true)
                .task(id: p.id) {
                    do { try await Task.sleep(for: .milliseconds(105)) } catch { return }
                    if pop?.id == p.id { pop = nil }
                }
        }
    }

    private func key(_ label: String, _ k: TimeKey, _ w: CGFloat, _ h: CGFloat, _ style: KeyStyle = .plain,
                     at: (Int, Int), tall: Bool = false) -> some View {
        CalcKey(label: label, width: w, height: tall ? h * 2 + keyGap : h, style: style) {
            state = TimeCalc.reduce(state, k)
            pop = Pop(label: label, style: style, row: at.0, col: at.1, tall: tall)
        }
    }
}
