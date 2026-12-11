import XCTest
@testable import WatchCore

final class FuelTests: XCTestCase {
    func testMatchesJavaScript() throws {
        for c in try Fixtures.load().fuel {
            let v = Double(c.value)!
            let got: String
            switch c.from {
            case "gcm3": got = Fuel.pounds(fromGcm3: v)
            case "kgm3": got = Fuel.pounds(fromKgm3: v)
            case "lbsgal-kg": got = Fuel.kgm3(fromPounds: v)
            default: got = Fuel.gcm3(fromPounds: v)
            }
            XCTAssertEqual(got, c.expected, "\(c.from) \(c.value)")
        }
    }
    func testFuelTypeLimitsMatchJavaScript() {
        XCTAssertTrue(Fuel.inRange(gcm3: 0.775, type: "jeta"))
        XCTAssertTrue(Fuel.inRange(gcm3: 0.8404, type: "jeta"))
        XCTAssertFalse(Fuel.inRange(gcm3: 0.774, type: "jeta"))
        XCTAssertFalse(Fuel.inRange(gcm3: 0.841, type: "jeta"))
        XCTAssertFalse(Fuel.inRange(gcm3: 0.803, type: "jetb"))
        XCTAssertTrue(Fuel.inRange(gcm3: 0.845, type: "jp5"))
    }
    func testKnownValue() { XCTAssertEqual(Fuel.pounds(fromGcm3: 0.8), "6.68")
        XCTAssertEqual(Fuel.pounds(fromKgm3: 800), "6.68")
    }
}
