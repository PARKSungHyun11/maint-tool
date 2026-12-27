import Foundation

/// Nominal case size per native display width in points (not physical pixels).
/// Interpolate unknown widths, keeping the layout within the tested range.
public enum WatchTypeScale {
    public static func factor(width: CGFloat) -> CGFloat {
        let sizes: [(CGFloat, CGFloat)] = [(162,40), (176,44), (187,42), (198,45), (205,49), (208,46)]
        if let size = sizes.first(where: { $0.0 == width }) { return size.1 / 40 }
        return min(1.225, max(1, 1 + (width - 162) * 0.15 / 46))
    }
}
