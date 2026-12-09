import SwiftUI
import WatchCore

struct TimeView: View {
    @State private var state = TimeCalcState()

    var body: some View {
        let d = TimeCalc.display(state)
        let g = CalcScreen<AnyView>.gap
        CalcScreen(title: "TIME", main: d.main, chain: d.chain, isPlaceholder: d.isPlaceholder, isNegative: d.isNegative, rows: 4) { w, h in
            HStack(alignment: .top, spacing: g) {
                VStack(spacing: g) {
                    ForEach([[7, 8, 9], [4, 5, 6], [1, 2, 3]], id: \.self) { row in
                        HStack(spacing: g) { ForEach(row, id: \.self) { n in key("\(n)", .digit(n), w, h) } }
                    }
                    HStack(spacing: g) { key("AC", .clear, w, h, .outlined); key("0", .digit(0), w, h); key("⌫", .back, w, h, .accentText) }
                }
                VStack(spacing: g) {
                    key("−", .minus, w, h); key("+", .plus, w, h)
                    key("=", .equals, w, h * 2 + g, .filled)
                }
            }
        }
    }

    private func key(_ label: String, _ k: TimeKey, _ w: CGFloat, _ h: CGFloat, _ style: KeyStyle = .plain) -> some View {
        CalcKey(label: label, width: w, height: h, style: style) { state = TimeCalc.reduce(state, k) }
    }
}
