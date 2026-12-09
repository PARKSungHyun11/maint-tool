import SwiftUI
import WatchCore

/// START row shared by MEL and NEF·MOI. nil = TODAY (not saved, like the iPhone).
struct StartDateButton: View {
    @Binding var custom: CivilDate?
    @State private var picking = false
    @State private var picked = Date()

    let start: CivilDate  // passed in from the TimelineView so the label refreshes after midnight

    var body: some View {
        Button { picked = noon(of: start); picking = true } label: {
            // Text keeps the row columns (START over the letters, date over the dates); the pill reaches 8pt past them.
            HStack { Text("START"); Spacer(); Text(DueDate.format(start)) }
                .font(.system(size: 13, weight: .medium).monospacedDigit())
                .foregroundStyle(.white)
                .frame(minHeight: 34)
                .background(Capsule().fill(Color.accentOrange.opacity(0.32)).padding(.horizontal, -8))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .sheet(isPresented: $picking) {
            // No close X: TODAY and SET both close the sheet (SET without scrolling keeps the date).
            VStack(spacing: 6) {
                DatePicker("Start date", selection: $picked, displayedComponents: .date).labelsHidden()
                    .frame(maxHeight: .infinity)
                    .mask(centerFocusMask)
                HStack(spacing: 6) {
                    SheetButton(title: "TODAY", prominent: false) { custom = nil; picking = false }.fixedSize(horizontal: true, vertical: false)
                    SheetButton(title: "SET") { custom = DueDate.today(in: .current, now: picked); picking = false }
                }
                .padding(.horizontal, 6)
            }
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    /// The wheel runs in the device's own time zone (no environment overrides), so seed it with
    /// device-local noon of the start date and read the day back the same way (DueDate.today in
    /// .current): the date shown on the wheel is exactly the civil date stored for the basis zone.
    /// Gregorian so a Buddhist or Japanese device calendar still yields Gregorian y/m/d for the same day.
    private func noon(of d: CivilDate) -> Date {
        var cal = Calendar(identifier: .gregorian); cal.timeZone = .current
        return cal.date(from: DateComponents(year: d.year, month: d.month, day: d.day, hour: 12))!
    }
}

/// Category A / day count picker with the Digital Crown (0–9999).
struct DaysPicker: View {
    let title: String
    @Binding var days: Int?
    @Environment(\.dismiss) private var dismiss
    @State private var value: Double = 5
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 10) {
            Text(title).font(.caption2).foregroundStyle(.secondary)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                // Box dial like the date wheel: the Crown turns the number only.
                Text("\(Int(value))").font(.system(size: 30, weight: .medium).monospacedDigit())
                    .frame(minWidth: 64).padding(.vertical, 2)
                    .background(Color.keyGray.opacity(0.6), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(focused ? Color.green : Color.white, lineWidth: 1.5))
                    .focusable().focused($focused)
                    .digitalCrownRotation($value, from: 0, through: 9999, by: 1, sensitivity: .high, isContinuous: false)
                Text("days").font(.system(size: 15, weight: .medium)).foregroundStyle(.secondary)
            }
            SheetButton(title: "SET") { days = Int(value); dismiss() }.padding(.horizontal, 14)
        }
        .toolbar(.hidden, for: .navigationBar)  // SET closes it; no X
        .onAppear { value = Double(days ?? 5); focused = true }
    }
}

struct MelView: View {
    @EnvironmentObject private var settings: WatchSettings
    @State private var custom: CivilDate?
    @State private var aDays: Int?
    @State private var editingA = false

    var body: some View {
        TimelineView(.everyMinute) { _ in
        let start = custom ?? DueDate.today(in: settings.basisZone)
        ScrollView {
            VStack(spacing: 0) {
                BasisHeader()
                StartDateButton(custom: $custom, start: start).startSpacing()
                Button { editingA = true } label: { dueRow("A", (aDays.map(plusDays) ?? "set") + " ›", aDays.map { dueText($0, start) } ?? "-", daysColor: .accentOrange).contentShape(Rectangle()) }
                    .buttonStyle(.plain)
                ForEach(DueDate.melDays.sorted { $0.key < $1.key }, id: \.key) { cat in
                    dueRow(cat.key, plusDays(cat.value), dueText(cat.value, start))
                }
            }
            .padding(.horizontal, 10)
        }
        .padding(.top, -16)  // pull the pill and START up into the empty band under the title row
        }
        .sheet(isPresented: $editingA) { DaysPicker(title: "CATEGORY A DAYS", days: $aDays) }
        .screenTitle("MEL")
    }
}

struct NefMoiView: View {
    @EnvironmentObject private var settings: WatchSettings
    @State private var custom: CivilDate?

    var body: some View {
        TimelineView(.everyMinute) { _ in
        let start = custom ?? DueDate.today(in: settings.basisZone)
        VStack(spacing: 0) {
            BasisHeader()
            StartDateButton(custom: $custom, start: start).startSpacing()
            dueRow("A", plusDays(settings.nefMoiDays), dueText(settings.nefMoiDays, start))
            Spacer()
        }
        .padding(.horizontal, 10)
        .padding(.top, -16)
        }
        .screenTitle(settings.nefMoiName)
    }
}

/// Time-basis pill (UTC | local), right-aligned; the tap sets the basis shared by MEL and NEF·MOI.
struct BasisHeader: View {
    @EnvironmentObject private var settings: WatchSettings

    var body: some View {
        HStack(spacing: 4) {
            Spacer(minLength: 2)
            HStack(spacing: 0) {
                seg("UTC", settings.basisIsUTC) { settings.setBasis(utc: true) }
                seg(settings.localLabel, !settings.basisIsUTC) { settings.setBasis(utc: false) }
            }
            .background(Capsule().fill(Color.keyGray.opacity(0.6)))
        }
        .font(.system(size: 11, weight: .semibold))
    }

    private func seg(_ text: String, _ on: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(text).lineLimit(1).fixedSize()
                .foregroundStyle(on ? Color.watchSurface : Color.secondary)
                .padding(.horizontal, 7).frame(minWidth: 44, minHeight: 22)
                .background(on ? Color.white : .clear, in: Capsule())
                .contentShape(Rectangle().inset(by: -7))  // larger tap area; the drawn pill stays 22pt tall
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

extension View {
    /// Page title in the system title slot beside the clock: same height on every page, never clipped by the corner.
    /// (watchOS keeps the system clock on screen; apps cannot hide it.)
    func screenTitle(_ title: String) -> some View {
        NavigationStack {
            background(Color.watchSurface.ignoresSafeArea()).toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Text(title).font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.accentOrange)
                        .lineLimit(1).minimumScaleFactor(0.7)
                        .frame(minWidth: 60, alignment: .leading)  // the slot centres short titles otherwise
                        .offset(y: -9.5)  // same baseline as the system clock
                }
            }
        }
    }
}

/// Orange sheet action, shorter than the system bordered button.
struct SheetButton: View {
    let title: String
    var prominent = true
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title).font(.system(size: 15, weight: .semibold))
                .foregroundStyle(prominent ? Color.white : Color.accentOrange)
                .padding(.horizontal, 12).frame(maxWidth: prominent ? .infinity : nil, minHeight: 38)
                .background(prominent ? Color.accentOrange : Color.accentOrange.opacity(0.22), in: Capsule())
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// Fades the wheel rows above and below the middle so the selected row reads as the choice.
let centerFocusMask = LinearGradient(stops: [
    .init(color: .black.opacity(0.3), location: 0), .init(color: .black.opacity(0.3), location: 0.2),
    .init(color: .black, location: 0.4), .init(color: .black, location: 0.6),
    .init(color: .black.opacity(0.3), location: 0.8), .init(color: .black.opacity(0.3), location: 1),
], startPoint: .top, endPoint: .bottom)

extension View {
    /// Gap from the time-basis pill above START, and from START to the A row.
    func startSpacing() -> some View { padding(.top, 9).padding(.bottom, 2) }
}

func plusDays(_ n: Int) -> String { "+\(n)d" }

/// DD-MON-YYYY of the day `n` calendar days after `start`.
func dueText(_ n: Int, _ start: CivilDate) -> String { DueDate.format(DueDate.adding(n, to: start)) }

func dueRow(_ letter: String, _ days: String, _ date: String, daysColor: Color = .secondary) -> some View {
    HStack {
        Text(letter).font(.system(size: 15, weight: .bold)).foregroundStyle(Color.accentOrange).frame(width: 18, alignment: .leading)
        Text(days).font(.system(size: 11)).foregroundStyle(daysColor)
        Spacer()
        Text(date).font(.system(size: 13, weight: .medium).monospacedDigit()).foregroundStyle(date == "-" ? .secondary : .primary)
    }
    .frame(minHeight: 32)  // every A–D row the same height
}
