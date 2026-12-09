import SwiftUI
import WatchCore

@main
struct AircraftTimerWatchApp: App {
    @StateObject private var settings = WatchSettings()
    var body: some Scene {
        WindowGroup {
            TabView {
                TimeView()
                MelView()
                NefMoiView()
                FuelView()
            }
            .tabViewStyle(.page)
            .overlay(alignment: .topTrailing) { ClockBlock() }
            .environmentObject(settings)
            .tint(Color.accentOrange)
        }
    }
}

/// Black block exactly behind the system clock (top right), fixed above the pages, so a title sliding
/// in from the next page passes under it instead of overlapping the time.
/// Measured on 46mm (208pt wide) and 42mm (187pt): clock right edge at 91.7% of the width, glyph bottom at 12.4% of the height.
struct ClockBlock: View {
    var body: some View {
        GeometryReader { g in
            Color.black
                .frame(width: 50, height: g.size.height * 0.124 + 3)
                .padding(.trailing, g.size.width * 0.082 - 3)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
    }
}

extension Color {
    static let accentOrange = Color(red: 0xE8 / 255, green: 0x64 / 255, blue: 0x2A / 255)
    static let keyGray = Color(white: 0.2)
}

