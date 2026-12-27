import Foundation

public enum TimeKey: Equatable { case digit(Int), plus, minus, equals, back, clear }
public enum TimeOp: Equatable { case plus, minus
    var symbol: String { self == .minus ? "−" : "+" } }

/// Port of timeCalcReducer in lib/core.js (without the unused sign key).
public struct TimeCalcState: Equatable {
    public var input = ""
    public var total: Int64? = nil
    public var op: TimeOp = .plus
    public var result: Int64? = nil
    public var terms: [String] = []
    public var expr = ""
    public var prev: [TimeCalcState] = []   // state before the last operator (0 or 1)
    public init() {}
}

public struct TimeDisplay: Equatable {
    public let main: String, chain: String, isPlaceholder: Bool, isNegative: Bool
    /// "+24h 2:15": the same result when the end time is on the next day (nextDayMinutes in lib/core.js).
    public var nextDay: String? = nil
}

public enum TimeCalc {
    private static let maxSafe: Int64 = 9_007_199_254_740_991   // Number.MAX_SAFE_INTEGER, as in JS

    public static func parseHHMM(_ input: String) -> Int64? {
        guard (1...9).contains(input.count), input.allSatisfy({ $0.isASCII && $0.isNumber }), let n = Int64(input), n >= 0 else { return nil }
        return (n / 100) * 60 + n % 100
    }
    public static func formatDuration(_ minutes: Int64) -> String {
        let n = abs(minutes)
        return "\(minutes < 0 ? "−" : "")\(n / 60):\(String(format: "%02d", Int(n % 60)))"
    }
    public static func formatTyped(_ input: String) -> String {
        let n = Int64(input) ?? 0
        return "\(n / 100):\(String(format: "%02d", Int(n % 100)))"
    }

    public static func reduce(_ s: TimeCalcState, _ key: TimeKey) -> TimeCalcState {
        switch key {
        case .clear: return TimeCalcState()
        case .digit(let d):
            let old = s.result != nil ? "" : s.input
            if old.count >= 9 { return s }
            var n = s
            n.input = (old == "0" ? "" : old) + String(d)
            n.result = nil
            return n
        case .back:
            if s.result != nil { return TimeCalcState() }
            if s.input.isEmpty, let p = s.prev.first { return p }
            var n = s; n.input = String(n.input.dropLast()); return n
        case .plus, .minus, .equals:
            let isEquals = key == .equals
            let op: TimeOp = key == .minus ? .minus : .plus
            if isEquals && s.result != nil { return s }
            let entry: Int64? = s.result ?? (s.input.isEmpty ? nil : parseHHMM(s.input))
            guard let entry else {
                if !isEquals {
                    guard s.total != nil else {
                        // A leading − starts from 0:00 so "− 30 =" gives −0:30.
                        if op == .minus { var n = TimeCalcState(); n.total = 0; n.op = .minus; n.terms = ["0:00", "−"]; n.prev = [s]; return n }
                        return s
                    }
                    var n = s; n.op = op; n.terms = Array(s.terms.dropLast()) + [op.symbol]; return n
                }
                guard let total = s.total else { return s }
                var n = TimeCalcState(); n.result = total; n.expr = s.terms.dropLast().joined(separator: " "); return n
            }
            let result = s.total.map { s.op == .minus ? $0 - entry : $0 + entry } ?? entry
            if abs(result) > maxSafe { return s }
            let chain = s.terms + [formatDuration(entry)]
            var n = TimeCalcState()
            if isEquals { n.result = result; n.expr = chain.joined(separator: " ") }
            else { n.total = result; n.op = op; n.terms = chain + [op.symbol]; n.prev = [s] }
            return n
        }
    }

    /// Same rules as src/time-calculator.jsx: after an operator the big number shows the running total.
    public static func display(_ s: TimeCalcState) -> TimeDisplay {
        let main: String
        var negative = false
        if let r = s.result { main = formatDuration(r); negative = r < 0 }
        else if !s.input.isEmpty { main = formatTyped(s.input) }
        else if let t = s.total { main = formatDuration(t); negative = t < 0 }
        else { main = "0:00" }
        let chain: String
        if s.total != nil { chain = s.terms.joined(separator: " ") }
        else if let r = s.result, !s.expr.isEmpty, s.expr != formatDuration(r) { chain = s.expr }
        else { chain = "" }
        let nextDay = s.result.flatMap { $0 < 0 && $0 > -1440 ? "+24h \(formatDuration($0 + 1440))" : nil }
        return TimeDisplay(main: main, chain: chain, isPlaceholder: s.input.isEmpty && s.result == nil && s.total == nil, isNegative: negative, nextDay: nextDay)
    }
}
