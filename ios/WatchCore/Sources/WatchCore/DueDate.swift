import Foundation

public struct CivilDate: Equatable, Hashable {
    public let year: Int, month: Int, day: Int
    public init(year: Int, month: Int, day: Int) { self.year = year; self.month = month; self.day = day }
}

public enum DueDate {
    public static let melDays: [String: Int] = ["B": 3, "C": 10, "D": 120]
    public static let nefMoiDefault = 240
    public static let months = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"]
    /// Days in a Gregorian month (1-12).
    public static func daysInMonth(year: Int, month: Int) -> Int {
        if month == 2 { return (year % 4 == 0 && year % 100 != 0) || year % 400 == 0 ? 29 : 28 }
        return [4, 6, 9, 11].contains(month) ? 30 : 31
    }

    private static func gregorian(_ zone: TimeZone) -> Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = zone
        return c
    }
    private static let utc = gregorian(TimeZone(identifier: "UTC")!)

    /// Today's calendar date in the basis zone (UTC or the local zone).
    public static func today(in zone: TimeZone, now: Date = Date()) -> CivilDate {
        let p = gregorian(zone).dateComponents([.year, .month, .day], from: now)
        return CivilDate(year: p.year!, month: p.month!, day: p.day!)
    }

    /// Calendar-day addition. The deadline is 23:59 of the returned date in the basis zone.
    public static func adding(_ days: Int, to start: CivilDate) -> CivilDate {
        let base = utc.date(from: DateComponents(year: start.year, month: start.month, day: start.day))!
        let p = utc.dateComponents([.year, .month, .day], from: utc.date(byAdding: .day, value: days, to: base)!)
        return CivilDate(year: p.year!, month: p.month!, day: p.day!)
    }

    public static func format(_ d: CivilDate) -> String {
        String(format: "%02d-%@-%d", d.day, months[d.month - 1], d.year)
    }
}
