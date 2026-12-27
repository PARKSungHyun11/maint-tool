import XCTest
import WatchCore

final class WatchTypeScaleTests: XCTestCase {
    func testCaseSizes() {
        for (width, mm) in [(162,40), (187,42), (176,44), (198,45), (208,46), (205,49)] {
            let scale = WatchTypeScale.factor(width: CGFloat(width))
            XCTAssertEqual(scale * 40, CGFloat(mm), accuracy: 0.001)
        }
        XCTAssertEqual(WatchTypeScale.factor(width: 162) * 22, 22)
        XCTAssertEqual(WatchTypeScale.factor(width: 208) * 16, 18.4, accuracy: 0.001)
    }
}
