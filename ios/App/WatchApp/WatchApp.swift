import SwiftUI
import WatchKit
import WatchCore

/// The 40 mm SE is the baseline for all watch typography.
func watchSize(_ base: CGFloat) -> CGFloat {
    base * WatchTypeScale.factor(width: WKInterfaceDevice.current().screenBounds.width)
}

@main
struct AircraftTimerWatchApp: App {
    @StateObject private var settings = WatchSettings()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var launching = true
    #if DEBUG && targetEnvironment(simulator)
    @State private var page = min(3, max(0, Int(ProcessInfo.processInfo.environment["TIMER_PREVIEW_PAGE"] ?? "0") ?? 0))
    #else
    @AppStorage("lastPage") private var page = 0 // reopen on the last page used
    #endif

    var body: some Scene {
        WindowGroup {
            TabView(selection: $page) {
                // Native paging alone owns horizontal swipes and stops at both ends.
                TimeView().tag(0)
                MelView().tag(1)
                NefMoiView().tag(2)
                FuelView(isActive: page == 3).tag(3)
            }
            .tabViewStyle(.page)
            .contentShape(Rectangle())
            .overlay(alignment: .topTrailing) { ClockBlock() }
            .overlay {
                if launching && !reduceMotion {
                    LaunchWordmark { launching = false }
                        .transition(.opacity)
                        .accessibilityHidden(true)
                }
            }
            .environmentObject(settings)
            .tint(Color.accentOrange)
        }
    }
}

/// Black block exactly behind the system clock (top right), fixed above the pages, so a title sliding
/// in from the next page passes under it instead of overlapping the time.
/// Runs from left of the clock (room for the yellow Low Power dot) to the screen edge.
/// Measured on 46mm (208pt wide) and 42mm (187pt): clock right edge at 91.7%, its width about 23%, glyph bottom at 12.4% of the height.
struct ClockBlock: View {
    var body: some View {
        GeometryReader { g in
            Color.watchSurface
                .frame(width: g.size.width * 0.313 + 20, height: g.size.height * 0.124 + 3)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
    }
}

extension Color {
    static let watchSurface = Color(white: 0.025)
    // Same approved bright orange as the phone (--accent-ink).
    static let accentOrange = Color(red: 0xE8 / 255, green: 0x64 / 255, blue: 0x2A / 255)
    static let onAccentOrange = Color(red: 0x24 / 255, green: 0x24 / 255, blue: 0x26 / 255)
    static let keyGray = Color(white: 0.2)
    /// Same red as the phone dark theme (--danger #FF6B6B): one red across the app.
    static let danger = Color(red: 0xFF / 255, green: 0x6B / 255, blue: 0x6B / 255)
}


// The four pages mount immediately. A tap dismisses the one-off animation without entering a hidden key.
private struct LaunchWordmark: View {
    let finish: () -> Void
    @State private var filling = false

    var body: some View {
        ZStack {
            Color.watchSurface.ignoresSafeArea()
            Image("Wordmark").resizable().scaledToFit().foregroundStyle(.gray.opacity(0.4))
                .overlay {
                    Image("Wordmark").resizable().scaledToFit().foregroundStyle(Color.accentOrange)
                        .mask {
                            GeometryReader { g in
                                VStack(alignment: .leading, spacing: 0) {
                                    ForEach([0, 1], id: \.self) { line in
                                        Rectangle()
                                            .frame(width: filling ? g.size.width : 0, height: g.size.height * (line == 0 ? 0.42 : 0.58))
                                            .animation(.timingCurve(0.4, 0, 0.4, 1, duration: 0.7).delay(Double(line) * 0.7), value: filling)
                                    }
                                }
                            }
                        }
                }
                .frame(width: 122)
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: finish)
        .task {
            filling = true
            do { try await Task.sleep(for: .milliseconds(1400)) } catch { return }
            withAnimation(.easeOut(duration: 0.12)) { finish() }
        }
    }
}
