import XCTest
import WatchCore

final class WatchDateBasisTests: XCTestCase {
    func testWatchSelectionSurvivesReconnectAndNewPhoneSettingsWin() throws {
        let name = "WatchBasisTests." + UUID().uuidString
        let store = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { store.removePersistentDomain(forName: name) }
        store.set("UTC", forKey: "watch.basis")
        let basis = WatchDateBasis(store: store)
        basis.select(utc: false)
        let restarted = WatchDateBasis(store: store)
        restarted.receive("UTC")
        XCTAssertFalse(restarted.isUTC)
        restarted.receive("LOCAL")
        restarted.receive("UTC")
        XCTAssertTrue(restarted.isUTC)
        restarted.select(utc: false)
        restarted.receive("invalid")
        XCTAssertFalse(restarted.isUTC)
    }

    func testFirstTapAndMidnightBoundary() throws {
        let name = "WatchBasisTests." + UUID().uuidString
        let store = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { store.removePersistentDomain(forName: name) }
        let basis = WatchDateBasis(store: store)
        let now = try XCTUnwrap(ISO8601DateFormatter().date(from: "2026-12-11T16:00:00Z"))
        let local = try XCTUnwrap(TimeZone(identifier: "Asia/Seoul"))
        func day() -> CivilDate {
            DueDate.today(in: basis.isUTC ? TimeZone(secondsFromGMT: 0)! : local, now: now)
        }
        XCTAssertEqual(day().day, 11)
        basis.select(utc: false)
        basis.receive("UTC")
        XCTAssertEqual(day().day, 12)
        XCTAssertEqual(DueDate.adding(3, to: day()).day, 15)
        basis.select(utc: true)
        XCTAssertEqual(DueDate.adding(3, to: day()).day, 14)
    }
}

extension WatchDateBasisTests {
    func testPhoneRoundTripWhileDisconnectedAndRepeatedSnapshot() throws {
        let name = "WatchBasisTests." + UUID().uuidString
        let store = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { store.removePersistentDomain(forName: name) }
        let basis = WatchDateBasis(store: store)
        basis.receive("UTC")
        basis.select(utc: false)
        let event = UUID().uuidString
        basis.receive("UTC", change: event)
        XCTAssertTrue(basis.isUTC)
        basis.select(utc: false)
        let restarted = WatchDateBasis(store: store)
        restarted.receive("UTC", change: event)
        XCTAssertFalse(restarted.isUTC)
        restarted.receive("UTC", change: UUID().uuidString)
        XCTAssertTrue(restarted.isUTC)
    }
}
