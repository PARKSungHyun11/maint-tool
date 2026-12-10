import XCTest
@testable import WatchCore

struct Fixtures: Decodable {
    struct Due: Decodable { let date: String?; let now: String?; let zone: String; let basis: String; let days: Int; let expected: String }
    let due: [Due]
    struct Time: Decodable { let seq: String; let main: String; let chain: String; let placeholder: Bool }
    let time: [Time]
    struct Fuel: Decodable { let from: String; let value: String; let expected: String }
    let fuel: [Fuel]
    static func load() throws -> Fixtures {
        let url = try XCTUnwrap(Bundle.module.url(forResource: "core-parity", withExtension: "json", subdirectory: "Fixtures"))
        return try JSONDecoder().decode(Fixtures.self, from: Data(contentsOf: url))
    }
}

final class DueDateTests: XCTestCase {
    func testMatchesJavaScriptForEveryFixture() throws {
        let iso = ISO8601DateFormatter()
        var failures: [String] = []
        let fixtures = try Fixtures.load()
        XCTAssertEqual(fixtures.due.count, 5520)
        for c in fixtures.due {
            let zone = c.basis == "UTC" ? TimeZone(identifier: "UTC")! : TimeZone(identifier: c.zone)!
            let start: CivilDate
            if let date = c.date {
                let p = date.split(separator: "-").map { Int($0)! }
                start = CivilDate(year: p[0], month: p[1], day: p[2])
            } else {
                start = DueDate.today(in: zone, now: iso.date(from: c.now!)!)
            }
            let got = DueDate.format(DueDate.adding(c.days, to: start))
            if got != c.expected { failures.append("\(c) → \(got)") }
        }
        XCTAssertTrue(failures.isEmpty, failures.prefix(5).joined(separator: "\n"))
    }

    func testDaysInMonth() {
        XCTAssertEqual(DueDate.daysInMonth(year: 2026, month: 2), 28)
        XCTAssertEqual(DueDate.daysInMonth(year: 2028, month: 2), 29)
        XCTAssertEqual(DueDate.daysInMonth(year: 2100, month: 2), 28)
        XCTAssertEqual(DueDate.daysInMonth(year: 2000, month: 2), 29)
        XCTAssertEqual(DueDate.daysInMonth(year: 2026, month: 4), 30)
        XCTAssertEqual(DueDate.daysInMonth(year: 2026, month: 12), 31)
    }

    func testFormat() {
        XCTAssertEqual(DueDate.format(CivilDate(year: 2026, month: 12, day: 8)), "08-DEC-2026")
    }
}
