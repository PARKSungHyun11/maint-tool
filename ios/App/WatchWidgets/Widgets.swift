import SwiftUI
import WidgetKit

// Watch face complications. Offline, no shared data: both read only the clock.

// Same bright orange as the phone and watch app.
private let accentOrange = Color(red: 0xE8 / 255, green: 0x64 / 255, blue: 0x2A / 255)

private let utc = TimeZone(identifier: "UTC")!

/// One entry per minute for two hours, renewed every hour: if watchOS renews late, the clock keeps running instead of freezing.
struct MinuteProvider: TimelineProvider {
    func placeholder(in context: Context) -> SimpleEntry { SimpleEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (SimpleEntry) -> Void) { completion(SimpleEntry(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<SimpleEntry>) -> Void) {
        let start = Calendar.current.dateInterval(of: .minute, for: .now)?.start ?? .now
        let entries = (0..<120).map { SimpleEntry(date: start.addingTimeInterval(Double($0) * 60)) }
        completion(Timeline(entries: entries, policy: .after(start.addingTimeInterval(3600))))
    }
}

struct SimpleEntry: TimelineEntry { let date: Date }

/// "08:35" in UTC, 24-hour, independent of the watch's locale.
func utcHHmm(_ date: Date) -> String {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = utc
    let c = cal.dateComponents([.hour, .minute], from: date)
    return String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
}

struct UTCClockView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SimpleEntry
    var body: some View {
        let time = utcHHmm(entry.date)
        switch family {
        case .accessoryInline:
            Text("UTC \(time)")
        case .accessoryCorner:
            // The corner centre is tiny: "UTC" there, the time on the curved label.
            Text("UTC")
                .font(.system(size: 14, weight: .bold, design: .rounded))
                .foregroundStyle(accentOrange).widgetAccentable()
                .widgetLabel { Text(time).monospacedDigit() }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 0) {
                Text("UTC").font(.headline).foregroundStyle(accentOrange).widgetAccentable()
                Text(time).font(.system(size: 30, weight: .semibold, design: .rounded)).monospacedDigit()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        default: // circular
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: -2) {
                    Text("UTC").font(.system(size: 11, weight: .bold)).foregroundStyle(accentOrange).widgetAccentable()
                    Text(time).font(.system(size: 15, weight: .semibold, design: .rounded)).monospacedDigit()
                        .minimumScaleFactor(0.7)
                }
            }
        }
    }
}

struct UTCClockWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "UTCClock", provider: MinuteProvider()) { entry in
            UTCClockView(entry: entry).containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("UTC")
        .description("Current UTC time.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
    }
}

/// Tap to open Aircraft Timer. Static: one entry, never refreshes.
struct LauncherProvider: TimelineProvider {
    func placeholder(in context: Context) -> SimpleEntry { SimpleEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (SimpleEntry) -> Void) { completion(SimpleEntry(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<SimpleEntry>) -> Void) {
        completion(Timeline(entries: [SimpleEntry(date: .now)], policy: .never))
    }
}

struct LauncherView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode
    /// Colour faces: the app icon, shrunk. Tinted faces turn any opaque image into one solid blob,
    /// so there the AIRCRAFT / TIMER lettering alone. Complication images must stay under ~81x81 px
    /// (larger ones render a blank slot).
    @ViewBuilder private var icon: some View {
        if mode == .fullColor {
            Image("Icon").resizable().scaledToFit().clipShape(Circle())
        } else {
            Image("Wordmark").resizable().scaledToFit().widgetAccentable()
        }
    }
    var body: some View {
        switch family {
        case .accessoryInline:
            Text("Aircraft Timer")
        case .accessoryCorner:
            icon.widgetLabel("A/C TIMER")
        default:
            ZStack {
                if mode != .fullColor { AccessoryWidgetBackground() }
                icon.padding(mode == .fullColor ? 0 : 6)
            }
        }
    }
}

struct LauncherWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Launcher", provider: LauncherProvider()) { _ in
            LauncherView().containerBackground(.clear, for: .widget)
        }
        .configurationDisplayName("Aircraft Timer")
        .description("Open Aircraft Timer.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline])
    }
}

@main
struct AircraftTimerWidgets: WidgetBundle {
    var body: some Widget {
        UTCClockWidget()
        LauncherWidget()
    }
}
