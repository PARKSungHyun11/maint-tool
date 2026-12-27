import SwiftUI
import WidgetKit

// iPhone Home Screen and Lock Screen clock: UTC and the device's local time. Offline, no shared data: it reads only the clock.

// Same bright orange as the app.
private let accentOrange = Color(red: 0xE8 / 255, green: 0x64 / 255, blue: 0x2A / 255)
private let utc = TimeZone(identifier: "UTC")!
private let months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]

struct ClockEntry: TimelineEntry { let date: Date }

/// One entry per minute for four hours, renewed every hour: if iOS renews late, the clock keeps running instead of freezing.
struct ClockProvider: TimelineProvider {
    func placeholder(in context: Context) -> ClockEntry { ClockEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (ClockEntry) -> Void) { completion(ClockEntry(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ClockEntry>) -> Void) {
        let start = Calendar.current.dateInterval(of: .minute, for: .now)?.start ?? .now
        completion(Timeline(entries: (0..<240).map { ClockEntry(date: start.addingTimeInterval(Double($0) * 60)) },
                            policy: .after(start.addingTimeInterval(3600))))
    }
}

/// "08:35" and "25-DEC" in the zone, 24-hour, independent of the phone's language and region.
private func clock(_ date: Date, _ zone: TimeZone) -> (time: String, day: String) {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = zone
    let c = calendar.dateComponents([.month, .day, .hour, .minute], from: date)
    return (String(format: "%02d:%02d", c.hour!, c.minute!), String(format: "%02d-%@", c.day!, months[c.month! - 1]))
}

struct ClockView: View {
    @Environment(\.widgetFamily) private var family
    let entry: ClockEntry

    var body: some View {
        let u = clock(entry.date, utc), l = clock(entry.date, .autoupdatingCurrent)
        switch family {
        case .accessoryInline:
            Text("UTC \(u.time)")
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: -1) {
                    Text("UTC").font(.system(size: 12, weight: .bold)).widgetAccentable()
                    Text(u.time).font(.system(size: 18, weight: .semibold)).monospacedDigit().minimumScaleFactor(0.7)
                }
            }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 0) {
                Text("UTC · \(u.day)").font(.headline).widgetAccentable()
                Text(u.time).font(.system(size: 32, weight: .semibold)).monospacedDigit()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        default: // Home Screen
            VStack(alignment: .leading, spacing: 0) {
                row("UTC", u, accentOrange)
                Spacer(minLength: 6)
                row("LOCAL", l, .secondary)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }

    private func row(_ label: String, _ t: (time: String, day: String), _ color: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text(label).foregroundStyle(color)
                Spacer()
                Text(t.day).foregroundStyle(.secondary)
            }
            .font(.system(size: 13, weight: .bold))
            Text(t.time).font(.system(size: 38, weight: .semibold)).monospacedDigit().minimumScaleFactor(0.7).lineLimit(1)
        }
    }
}

struct ClockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PhoneClock", provider: ClockProvider()) { entry in
            ClockView(entry: entry).containerBackground(.background, for: .widget)
        }
        .configurationDisplayName("UTC clock")
        .description("UTC and local time")
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct AircraftTimerPhoneWidgets: WidgetBundle {
    var body: some Widget { ClockWidget() }
}
