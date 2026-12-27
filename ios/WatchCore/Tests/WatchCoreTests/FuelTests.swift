import XCTest
@testable import WatchCore

final class FuelTests: XCTestCase {
    func testDisplayDoesNotRebaseOnRoundedConversion() {
        let reading = FuelReading.metric(0.800)
        XCTAssertEqual(reading.poundText, "6.68")
        XCTAssertEqual(reading.metricText(kg: true), "800.0")
        XCTAssertEqual(FuelReading.pounds(6.68).metricText(kg: true), "800.4")
        XCTAssertEqual(FuelReading.metric(0.500).poundText, "4.17")
        XCTAssertEqual(FuelReading.metric(1).poundText, "8.35")
        for step in 659...668 {
            let value = Double(step) / 100
            let source = FuelReading.pounds(value)
            XCTAssertEqual(source.metricText(kg: false), Fuel.gcm3(fromPounds: value))
            XCTAssertEqual(source.metricText(kg: true), Fuel.kgm3(fromPounds: value))
            XCTAssertEqual(Double(source.poundText), value)
        }
    }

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
        XCTAssertFalse(Fuel.inRange(gcm3: 0.8404, type: "jeta"))
        XCTAssertFalse(Fuel.inRange(gcm3: 0.774, type: "jeta"))
        XCTAssertFalse(Fuel.inRange(gcm3: 0.841, type: "jeta"))
        XCTAssertFalse(Fuel.inRange(gcm3: 0.803, type: "jetb"))
        XCTAssertTrue(Fuel.inRange(gcm3: 0.845, type: "jp5"))
    }
    func testRawLimitsAcrossUnits() {
        for (type, limits) in Fuel.types {
            for g in [limits.min - 0.0001, limits.min, limits.max, limits.max + 0.0001] {
                let source = FuelReading.metric(g)
                let inside = g == limits.min || g == limits.max
                for kg in [true, false] {
                    _ = source.metricText(kg: kg)
                    XCTAssertEqual(Fuel.inRange(gcm3: source.density, type: type), inside)
                }
                let lb = FuelReading.pounds(g * Fuel.factor)
                if !inside { XCTAssertFalse(Fuel.inRange(gcm3: lb.density, type: type)) }
            }
        }
    }
    func testKnownValue() { XCTAssertEqual(Fuel.pounds(fromGcm3: 0.8), "6.68")
        XCTAssertEqual(Fuel.pounds(fromKgm3: 800), "6.68")
    }
}
