import XCTest
@testable import WatchCore

final class TimeCalcTests: XCTestCase {
    func testMatchesJavaScriptKeySequences() throws {
        for c in try Fixtures.load().time {
            var s = TimeCalcState()
            for ch in c.seq {
                let key: TimeKey
                switch ch {
                case "+": key = .plus
                case "-": key = .minus
                case "=": key = .equals
                case "⌫": key = .back
                case "C": key = .clear
                default: key = .digit(Int(String(ch))!)
                }
                s = TimeCalc.reduce(s, key)
            }
            let d = TimeCalc.display(s)
            XCTAssertEqual(d.main, c.main, c.seq)
            XCTAssertEqual(d.chain, c.chain, c.seq)
            XCTAssertEqual(d.isPlaceholder, c.placeholder, c.seq)
        }
    }

    /// Sums past Int32 must not trap on 32-bit watches (arm64_32).
    func testSumsBeyondInt32() {
        var s = TimeCalcState()
        for i in 0..<4 {
            for _ in 0..<9 { s = TimeCalc.reduce(s, .digit(9)) }
            s = TimeCalc.reduce(s, i == 3 ? .equals : .plus)
        }
        XCTAssertEqual(s.result, 2_400_000_156)
        XCTAssertEqual(TimeCalc.display(s).main, "40000002:36")
    }

    /// 01:45 − 23:30: −21:45, or 2:15 when the end is on the next day.
    func testNextDayReading() {
        func hint(_ keys: String) -> String? {
            TimeCalc.display(keys.reduce(TimeCalcState()) { TimeCalc.reduce($0, $1 == "-" ? .minus : $1 == "=" ? .equals : .digit($1.wholeNumberValue!)) }).nextDay
        }
        XCTAssertEqual(hint("145-2330="), "+24h 2:15")
        XCTAssertNil(hint("145-2330"))
        XCTAssertNil(hint("2330-145="))
        XCTAssertNil(hint("0-2400="))
    }
}
