import SwiftUI
import WatchKit
import WatchCore

// Leave the bottom page indicator clear on the shorter SE and 42 mm displays.
private var compactDue: Bool { WKInterfaceDevice.current().screenBounds.height <= 223 }

/// START row shared by MEL and NEF·MOI. nil = TODAY (not saved, like the iPhone).
struct StartDateButton: View {
    @Binding var custom: CivilDate?
    @State private var picking = false
    @State private var picked = CivilDate(year: 2000, month: 1, day: 1)

    let start: CivilDate  // passed in from the TimelineView so the label refreshes after midnight
    let today: CivilDate

    var body: some View {
        Button { picked = start; picking = true } label: {
            // Keep START and due dates aligned.
            // "START ›" says the date can be changed.
            HStack(spacing: 3) {
                HStack(spacing: 2) {
                    Text("START").lineLimit(1).minimumScaleFactor(0.70)
                    Image(systemName: "chevron.right").font(.system(size: watchSize(12), weight: .semibold)).foregroundStyle(.white.opacity(0.7))
                }
                .frame(width: watchSize(51), alignment: .leading)
                dateColumn(DueDate.format(start))
            }
                .padding(.horizontal, compactDue ? 9 : 12)
                .font(.system(size: watchSize(15), weight: .medium).monospacedDigit())
                .foregroundStyle(.white)
                .frame(minHeight: compactDue ? 31 : 36)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .sheet(isPresented: $picking) {
            // No close X: TODAY and SET both close the sheet (SET without scrolling keeps the date).
            VStack(spacing: 6) {
                DateWheel(date: $picked).frame(maxHeight: .infinity).mask(centerFocusMask)
                // TODAY rolls the wheels back to today first, then closes once they have settled.
                SheetActions(secondary: "TODAY", secondaryDelay: picked == today ? 0 : 0.45,
                             onSecondary: { withAnimation(.easeInOut(duration: 0.35)) { picked = today }; custom = nil },
                             // Today's date stays TODAY; fixed, it would silently be yesterday after midnight.
                             onSet: { custom = picked == today ? nil : picked }, close: { picking = false })
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }
}

/// Day / month / year wheels in the app's own DD-MON-YYYY order, so the watch never shows the
/// device's month-first numeric order (12/9 vs 9/12). Edits the civil date directly: no time zone involved.
/// Own wheels instead of the system Picker: its rows are spaced so wide only three show.
struct DateWheel: View {
    @Binding var date: CivilDate
    @FocusState private var focus: Int?

    var body: some View {
        HStack(spacing: 3) {
            CrownWheel(range: 1...DueDate.daysInMonth(year: date.year, month: date.month), value: date.day,
                       label: { String(format: "%02d", $0) }, focus: $focus, id: 0) { set(day: $0) }
            CrownWheel(range: 1...12, value: date.month, label: { DueDate.months[$0 - 1] }, focus: $focus, id: 1) { set(month: $0) }
            CrownWheel(range: 2000...2100, value: date.year, label: { String($0) }, focus: $focus, id: 2) { set(year: $0) }
        }
        .padding(.horizontal, 4)
        .onAppear { focus = 0 }
    }

    /// A day past the end of the new month moves back to its last day (31 MAR -> FEB gives 28/29).
    private func set(year y: Int? = nil, month m: Int? = nil, day d: Int? = nil) {
        let year = y ?? date.year, month = m ?? date.month
        date = CivilDate(year: year, month: month, day: min(d ?? date.day, DueDate.daysInMonth(year: year, month: month)))
    }
}

/// One wheel: tight rows, turned by the Crown when selected (tap to select) or by dragging.
struct CrownWheel: View {
    let range: ClosedRange<Int>
    let value: Int
    let label: (Int) -> String
    var focus: FocusState<Int?>.Binding
    let id: Int
    let onChange: (Int) -> Void
    @State private var crown: Double     // wheel position in rows
    @State private var raw: Double       // Crown value: `crownScale` per row, so the Crown turns slowly
    @State private var dragFrom: Double?
    private let rowH: CGFloat = watchSize(20)
    private static let crownScale = 5.0  // Crown units per row: bigger = slower wheel

    init(range: ClosedRange<Int>, value: Int, label: @escaping (Int) -> String, focus: FocusState<Int?>.Binding, id: Int,
         onChange: @escaping (Int) -> Void) {
        self.range = range; self.value = value; self.label = label; self.focus = focus; self.id = id; self.onChange = onChange
        _crown = State(initialValue: Double(value))
        _raw = State(initialValue: Double(value) * Self.crownScale)
    }

    var body: some View {
        let lo = Double(range.lowerBound), hi = Double(range.upperBound)
        // Clamped: crown is 0 for the first frame, before onAppear seeds it (2000...6 would trap).
        let near = min(range.upperBound, max(range.lowerBound, Int(crown.rounded())))
        GeometryReader { g in
            ZStack {
                ForEach(max(range.lowerBound, near - 8)...min(range.upperBound, near + 8), id: \.self) { i in
                    // Size and brightness follow the distance to the centre line, so rows glide instead of jumping.
                    let t = max(0, 1 - abs(Double(i) - crown))
                    Text(label(i)).lineLimit(1).minimumScaleFactor(0.8)
                        .font(.system(size: watchSize(17), weight: .semibold).monospacedDigit())
                        .scaleEffect(0.875 + 0.125 * t)
                        .foregroundStyle(Color.white.opacity(0.5 + 0.5 * t))
                        .offset(y: CGFloat(Double(i) - crown) * rowH)
                }
            }
            .frame(width: g.size.width, height: g.size.height)
        }
        .dialBox(focused: focus.wrappedValue == id, idle: Color.white.opacity(0.75))
        .contentShape(Rectangle())
        .focusable().focusEffectDisabled().focused(focus, equals: id)
        // The wheel follows the Crown's continuous offset, then settles on the nearest row when the Crown stops.
        .digitalCrownRotation(detent: $raw, from: lo * Self.crownScale, through: hi * Self.crownScale, by: Self.crownScale,
                              sensitivity: .medium, isContinuous: false, isHapticFeedbackEnabled: false,
                              onChange: { e in
                                  // A short interactive spring fills in between Crown events, so the rows glide.
                                  guard dragFrom == nil else { return }
                                  withAnimation(.interactiveSpring(response: 0.14, dampingFraction: 0.9)) {
                                      crown = min(hi, max(lo, e.offset / Self.crownScale))
                                  }
                              },
                              onIdle: { if dragFrom == nil { withAnimation(.spring(response: 0.25, dampingFraction: 0.9)) { crown = crown.rounded() } } })
        .gesture(DragGesture(minimumDistance: 4)
            .onChanged { d in
                if dragFrom == nil { dragFrom = crown; focus.wrappedValue = id }
                crown = min(hi, max(lo, dragFrom! - Double(d.translation.height / rowH)))
            }
            .onEnded { _ in
                dragFrom = nil
                withAnimation(.easeOut(duration: 0.15)) { crown = crown.rounded() }
                raw = crown.rounded() * Self.crownScale
            })
        .onTapGesture { focus.wrappedValue = id }
        .onChange(of: crown) { _, c in
            let v = Int(c.rounded())
            if v != value, range.contains(v) { onChange(v); WKInterfaceDevice.current().play(.click) }
        }
        // Set from outside (TODAY, or the day clamped by a shorter month): roll to it.
        .onChange(of: value) { _, v in
            if Int(crown.rounded()) != v {
                raw = Double(v) * Self.crownScale
                withAnimation(.easeInOut(duration: 0.35)) { crown = Double(v) }
            }
        }
        .accessibilityElement().accessibilityLabel(["Day", "Month", "Year"][id]).accessibilityValue(label(value))
        .accessibilityAdjustableAction { dir in
            let v = value + (dir == .increment ? 1 : -1)
            if range.contains(v) { onChange(v) }
        }
    }
}

/// Category A / day count picker with the Digital Crown (0–9999). CLEAR returns the row to "Set".
struct DaysPicker: View {
    let title: String
    @Binding var days: Int?
    @Environment(\.dismiss) private var dismiss
    @State private var value: Double = 5 * DaysPicker.crownScale  // Crown value: `crownScale` per day
    private static let crownScale = 5.0  // bigger = slower
    private var shown: Int { Int((value / Self.crownScale).rounded()) }
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 10) {
            Text(title).font(.system(size: watchSize(16))).lineLimit(1).minimumScaleFactor(0.75).foregroundStyle(.secondary)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                // Box dial like the date wheel: the Crown turns the number only.
                Text(String(shown)).lineLimit(1).minimumScaleFactor(0.65).font(.system(size: watchSize(32), weight: .medium).monospacedDigit())
                    .frame(minWidth: 64).padding(.vertical, 2)
                    .background(Color.keyGray.opacity(0.6))
                    .dialBox(focused: focused, idle: .white)
                    .focusable().focused($focused)
                    .digitalCrownRotation($value, from: 0, through: 9999 * Self.crownScale, sensitivity: .high, isContinuous: false)
                Text("days").font(.system(size: watchSize(17), weight: .medium)).foregroundStyle(.secondary)
            }
            SheetActions(secondary: "CLEAR", onSecondary: { days = nil }, onSet: { days = shown }, close: { dismiss() })
        }
        .toolbar(.hidden, for: .navigationBar)  // the buttons close it; no X
        .onAppear { value = Double(days ?? 5) * Self.crownScale; focused = true }
    }
}

/// MEL and NEF·MOI page: time-basis pill, START, then the due rows for that start date.
/// The TimelineView moves TODAY on at midnight.
struct DueScreen<Rows: View>: View {
    let title: String
    var scrolls = false  // MEL's four rows can pass the bottom on 42mm; NEF·MOI's one row never does
    @ViewBuilder let rows: (CivilDate) -> Rows
    @EnvironmentObject private var settings: WatchSettings
    @State private var custom: CivilDate?
    @State private var utcFrame = CGRect.zero

    var body: some View {
        TimelineView(.everyMinute) { _ in
            let start = custom ?? DueDate.today(in: settings.basisZone)
            let content = VStack(spacing: 0) {
                // One card: UTC/LOCAL tabs on top, START below.
                VStack(spacing: 0) {
                    BasisHeader(utcFrame: $utcFrame)
                    StartDateButton(custom: $custom, start: start, today: DueDate.today(in: settings.basisZone))
                }
                .background(Color.accentOrange.opacity(0.32))
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .padding(.bottom, compactDue ? 3 : 6)
                rows(start)
            }
            .padding(.horizontal, 2)  // pills run to this edge, so the time-basis pill and START share their outer line
            Group {
                // D can scroll clear of the page dots.
                if scrolls { ScrollView { content.padding(.bottom, 16) } } else { VStack(spacing: 0) { content; Spacer() } }
            }
            .padding(.top, -16)  // pull the pill and START up into the empty band under the title row
        }
        .screenTitle(title, titleSize: 19.5)
        // The system title slot reaches down, invisibly, over the UTC tab and swallows its taps: take them above it.
        .overlay {
            GeometryReader { g in
                let origin = g.frame(in: .global).origin
                Color.clear.contentShape(Rectangle())
                    .frame(width: utcFrame.width, height: utcFrame.height)
                    .onTapGesture { settings.selectBasis(utc: true) }
                    .offset(x: utcFrame.minX - origin.x, y: utcFrame.minY - origin.y)
            }
            .ignoresSafeArea()
            .accessibilityHidden(true)
        }
    }
}

struct MelView: View {
    @AppStorage("melADays") private var aDays: Int?  // kept across restarts, like the phone
    @State private var editingA = false

    var body: some View {
        DueScreen(title: "MEL", scrolls: true) { start in
            Button { editingA = true } label: {
                dueRow("A", (aDays.map(plusDays) ?? "Set") + " ›", aDays.map { dueText($0, start) } ?? "-", daysColor: .accentOrange)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            ForEach(DueDate.melDays.sorted { $0.key < $1.key }, id: \.key) { cat in
                dueRow(cat.key, plusDays(cat.value), dueText(cat.value, start))
            }
        }
        .sheet(isPresented: $editingA) { DaysPicker(title: "CATEGORY A DAYS", days: $aDays) }
    }
}

struct NefMoiView: View {
    @EnvironmentObject private var settings: WatchSettings

    var body: some View {
        DueScreen(title: settings.nefMoiName) { start in
            let days = settings.nefMoiDays  // -1 = cleared on the phone
            dueRow("A", days < 0 ? "-" : plusDays(days), days < 0 ? "-" : dueText(days, start))
        }
    }
}

/// Time-basis tabs (UTC | local), two equal halves across the top of the START card; reflecting the basis
/// shared by MEL and NEF·MOI.
struct BasisHeader: View {
    @Binding var utcFrame: CGRect  // on screen, for the tap layer in DueScreen
    @EnvironmentObject private var settings: WatchSettings

    var body: some View {
        HStack(spacing: 0) {
            segment("UTC", utc: true)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { utcFrame = $0 }
            segment(settings.localLabel, utc: false)
        }
        .padding(.horizontal, 3)
        .background(Color.black.opacity(0.35))
        .font(.system(size: watchSize(12), weight: .semibold))
    }

    private func segment(_ text: String, utc: Bool) -> some View {
        let selected = settings.basisIsUTC == utc
        return Button {
            settings.selectBasis(utc: utc)
        } label: {
            Text(text).lineLimit(1).minimumScaleFactor(0.72)
                .foregroundStyle(selected ? Color.watchSurface : Color.white.opacity(0.78))
                .frame(maxWidth: .infinity, minHeight: compactDue ? 21 : 24)
                .background(selected ? Color.white : .clear, in: Capsule())
                .padding(.vertical, 3)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(utc ? "UTC" : "Local time, \(text)")
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

extension View {
    /// Page title in the system title slot beside the clock: same height on every page, never clipped by the corner.
    /// (watchOS keeps the system clock on screen; apps cannot hide it.)
    func screenTitle(_ title: String, titleSize: CGFloat = 18.5) -> some View {
        NavigationStack {
            background(Color.watchSurface.ignoresSafeArea()).toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Text(title).font(.system(size: watchSize(titleSize), weight: .semibold)).foregroundStyle(Color.accentOrange)
                        .lineLimit(1).minimumScaleFactor(0.7)
                        .frame(minWidth: 60, maxWidth: 94, alignment: .leading)  // the slot centres short titles otherwise; the cap keeps it clear of the clock block
                        .offset(y: -10)  // same baseline as the system clock
                }
            }
        }
    }
}

/// Bottom row of the watch sheets: a light secondary action (TODAY / CLEAR) and the orange SET; both close the sheet.
struct SheetActions: View {
    let secondary: String
    var secondaryDelay: Double = 0  // time for the secondary action to show (TODAY rolls the wheels) before closing
    let onSecondary: () -> Void
    let onSet: () -> Void
    let close: () -> Void
    var body: some View {
        HStack(spacing: 6) {
            SheetButton(title: secondary, prominent: false) {
                onSecondary()
                if secondaryDelay > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + secondaryDelay, execute: close) } else { close() }
            }
            SheetButton(title: "SET") { onSet(); close() }
        }
        .padding(.horizontal, 6)
    }
}

/// Orange sheet action, shorter than the system bordered button.
struct SheetButton: View {
    let title: String
    var prominent = true
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title).font(.system(size: watchSize(15), weight: .semibold)).lineLimit(1).minimumScaleFactor(0.8)
                .foregroundStyle(prominent ? Color.onAccentOrange : Color.accentOrange)
                .padding(.horizontal, 7).frame(maxWidth: .infinity, minHeight: 40)
                .background(prominent ? Color.accentOrange : Color.accentOrange.opacity(0.22), in: Capsule())
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

extension View {
    /// Box around a Crown dial (date wheels, day count): green outline while it holds the Crown.
    func dialBox(focused: Bool, idle: Color) -> some View {
        let box = RoundedRectangle(cornerRadius: 10, style: .continuous)
        return clipShape(box).overlay(box.strokeBorder(focused ? Color.green : idle, lineWidth: 1.5))
    }
}

/// Fades the wheel rows above and below the middle so the selected row reads as the choice.
let centerFocusMask = LinearGradient(stops: [
    .init(color: .black.opacity(0.3), location: 0), .init(color: .black.opacity(0.3), location: 0.2),
    .init(color: .black, location: 0.4), .init(color: .black, location: 0.6),
    .init(color: .black.opacity(0.3), location: 0.8), .init(color: .black.opacity(0.3), location: 1),
], startPoint: .top, endPoint: .bottom)

func plusDays(_ n: Int) -> String { "+\(n)d" }

/// DD-MON-YYYY of the day `n` calendar days after `start`.
func dueText(_ n: Int, _ start: CivilDate) -> String { DueDate.format(DueDate.adding(n, to: start)) }

/// Reserve the same width for START and intervals so long dates cannot hide either.
private func dateColumn(_ text: String) -> some View {
    Text(text)
        .font(.system(size: watchSize(15), weight: .medium).monospacedDigit())
        .fontWidth(compactDue ? .condensed : .standard)
        .lineLimit(1).minimumScaleFactor(0.68)
        .frame(maxWidth: .infinity, alignment: .trailing)
}

func dueRow(_ letter: String, _ days: String, _ date: String, daysColor: Color = .secondary) -> some View {
    HStack(spacing: 3) {
        HStack(spacing: 2) {
            Text(letter).font(.system(size: watchSize(20), weight: .bold)).foregroundStyle(Color.accentOrange)
                .frame(width: watchSize(16), alignment: .leading)
            Text(days).font(.system(size: watchSize(12))).foregroundStyle(daysColor)
                .lineLimit(1).minimumScaleFactor(0.6)
        }
        .frame(width: watchSize(51), alignment: .leading)
        dateColumn(date).foregroundStyle(date == "-" ? .secondary : .primary)
    }
    .frame(height: compactDue ? watchSize(22) : watchSize(24))
    .padding(.horizontal, compactDue ? 9 : 12)
}
